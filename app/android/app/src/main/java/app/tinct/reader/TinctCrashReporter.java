package app.tinct.reader;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlertDialog;
import android.app.ApplicationExitInfo;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.util.Log;
import android.webkit.WebView;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * Review builds only (BuildConfig.CRASH_REPORTS; off in release): why the app closed, kept on the device and shown at
 * the next launch with a Copy button (Dec 2026: e-ink APKs 1.4 to 1.11 closed on a Boox right after opening, with no
 * way to read logcat there). Three sources, each appended to one private file:
 *  - an uncaught Java exception on any thread (stack trace), before Android's own handler ends the process;
 *  - the WebView renderer going away (MainActivity's onRenderProcessGone), which is handled so the app survives;
 *  - Android's own record of the last process exit (API 30+), for deaths Java never sees: a native crash, the
 *    low-memory killer, an ANR.
 * No network, no dependency: the report leaves the device only when the reader copies it.
 */
final class TinctCrashReporter {
    private static final String TAG = "TinctCrash";
    private static final String FILE = "tinct-crash-report.txt";
    private static final String PREFS = "tinct-crash-reporter";
    private static final String LAST_EXIT = "lastExitSeen";
    private static final int MAX_BYTES = 64 * 1024;

    private TinctCrashReporter() {}

    static boolean enabled() {
        return BuildConfig.CRASH_REPORTS;
    }

    /** Records an uncaught exception, then hands it on to Android's handler (which ends the process as before). */
    static void install(Context context) {
        if (!enabled()) return;
        final Context app = context.getApplicationContext();
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        if (previous instanceof Handler) return;
        Thread.setDefaultUncaughtExceptionHandler(new Handler(app, previous));
    }

    private static final class Handler implements Thread.UncaughtExceptionHandler {
        private final Context app;
        private final Thread.UncaughtExceptionHandler previous;

        Handler(Context app, Thread.UncaughtExceptionHandler previous) {
            this.app = app;
            this.previous = previous;
        }

        @Override
        public void uncaughtException(Thread thread, Throwable error) {
            try {
                record(app, "Uncaught exception on thread \"" + thread.getName() + "\"", stackTrace(error));
            } catch (Throwable ignored) {}
            if (previous != null) previous.uncaughtException(thread, error);
        }
    }

    static String stackTrace(Throwable error) {
        StringWriter out = new StringWriter();
        error.printStackTrace(new PrintWriter(out));
        return out.toString();
    }

    /** One entry: a heading, the time, the device and the detail. Never throws. */
    static void record(Context context, String heading, String detail) {
        if (!enabled()) return;
        try {
            String entry = entry(heading, timestamp(System.currentTimeMillis()), deviceInfo(context), detail);
            Log.e(TAG, entry);
            File file = new File(context.getApplicationContext().getFilesDir(), FILE);
            if (file.length() > MAX_BYTES) return; // the first entries are the ones that explain the rest
            try (FileOutputStream out = new FileOutputStream(file, true)) {
                out.write(entry.getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            }
        } catch (Throwable error) {
            Log.e(TAG, "Could not record a crash report", error);
        }
    }

    static String entry(String heading, String time, String device, String detail) {
        return "== " + heading + "\n" + "time: " + time + "\n" + device + (detail == null || detail.isEmpty() ? "" : detail.trim() + "\n") + "\n";
    }

    static String timestamp(long millis) {
        return new SimpleDateFormat("yyyy-MM-dd HH:mm:ss Z", Locale.ROOT).format(new Date(millis));
    }

    static String deviceInfo(Context context) {
        StringBuilder out = new StringBuilder();
        out.append("app: ").append(BuildConfig.APPLICATION_ID).append(' ').append(BuildConfig.VERSION_NAME)
            .append(" (").append(BuildConfig.VERSION_CODE).append(")\n");
        out.append("device: ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL)
            .append(" (").append(Build.DEVICE).append(", ").append(Build.BRAND).append(")\n");
        out.append("android: ").append(Build.VERSION.RELEASE).append(" (API ").append(Build.VERSION.SDK_INT).append(")\n");
        out.append("webview: ").append(webViewPackage()).append('\n');
        try {
            ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
            manager.getMemoryInfo(memory);
            out.append("memory: class ").append(manager.getMemoryClass()).append(" MB, large ")
                .append(manager.getLargeMemoryClass()).append(" MB, device ").append(memory.totalMem / (1024 * 1024))
                .append(" MB, free ").append(memory.availMem / (1024 * 1024)).append(" MB, low-RAM ")
                .append(manager.isLowRamDevice()).append(", low now ").append(memory.lowMemory).append('\n');
        } catch (Throwable ignored) {}
        return out.toString();
    }

    static String webViewPackage() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                PackageInfo info = WebView.getCurrentWebViewPackage();
                if (info != null) return info.packageName + " " + info.versionName;
            }
        } catch (Throwable ignored) {}
        return "unknown";
    }

    /**
     * Android's record of how the app's last process ended (API 30+), when it was not the reader closing it or the
     * app restarting itself. Read once per exit: the newest one seen is remembered.
     */
    static void recordLastExit(Context context) {
        if (!enabled() || Build.VERSION.SDK_INT < 30) return;
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            long seen = prefs.getLong(LAST_EXIT, 0);
            ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            List<ApplicationExitInfo> exits = manager.getHistoricalProcessExitReasons(context.getPackageName(), 0, 5);
            long newest = seen;
            // Oldest first, so the report reads in order.
            for (int i = exits.size() - 1; i >= 0; i--) {
                ApplicationExitInfo exit = exits.get(i);
                if (exit.getTimestamp() <= seen) continue;
                newest = Math.max(newest, exit.getTimestamp());
                if (!worthReporting(exit.getReason(), context.getPackageName().equals(exit.getProcessName()), exit.getDescription())) continue;
                StringBuilder detail = new StringBuilder();
                detail.append("process: ").append(exit.getProcessName()).append('\n');
                detail.append("ended: ").append(timestamp(exit.getTimestamp())).append('\n');
                detail.append("reason: ").append(reasonName(exit.getReason())).append(", status ").append(exit.getStatus())
                    .append(", importance ").append(exit.getImportance()).append('\n');
                detail.append("memory at exit: pss ").append(exit.getPss() / 1024).append(" MB, rss ")
                    .append(exit.getRss() / 1024).append(" MB\n");
                if (exit.getDescription() != null) detail.append("description: ").append(exit.getDescription()).append('\n');
                // An ANR's trace is text; a native crash's is a binary tombstone, left out.
                if (exit.getReason() == ApplicationExitInfo.REASON_ANR) detail.append(head(exit.getTraceInputStream(), 4096));
                record(context, "Previous run ended: " + reasonName(exit.getReason()), detail.toString());
            }
            if (newest != seen) prefs.edit().putLong(LAST_EXIT, newest).commit();
        } catch (Throwable error) {
            Log.e(TAG, "Could not read the last exit", error);
        }
    }

    /**
     * Whether an exit explains a closed app. The app's own process: anything but a normal stop (the reader or the
     * system closing it, an update, the app's own restart). Another of its processes (the WebView renderer, which
     * Android retires as "isolated not needed" whenever the app stops): only a crash, ANR or low-memory kill.
     */
    static boolean worthReporting(int reason, boolean mainProcess, String description) {
        if (!mainProcess) return reason == 3 || reason == 4 || reason == 5 || reason == 6; // LOW_MEMORY, CRASH, CRASH_NATIVE, ANR
        if (description != null && description.contains("isolated not needed")) return false;
        // REASON_EXIT_SELF 1, USER_REQUESTED 10, USER_STOPPED 11, PACKAGE_STATE_CHANGE 15, PACKAGE_UPDATED 16.
        return reason != 1 && reason != 10 && reason != 11 && reason != 15 && reason != 16;
    }

    static String reasonName(int reason) {
        switch (reason) {
            case 0: return "unknown";
            case 1: return "exit self";
            case 2: return "signaled";
            case 3: return "low memory (killed by Android)";
            case 4: return "Java crash";
            case 5: return "native crash";
            case 6: return "not responding (ANR)";
            case 7: return "initialization failure";
            case 8: return "permission change";
            case 9: return "excessive resource use";
            case 10: return "user requested";
            case 11: return "user stopped";
            case 12: return "dependency died";
            case 13: return "other";
            case 14: return "freezer";
            case 15: return "package state change";
            case 16: return "package updated";
            default: return "reason " + reason;
        }
    }

    private static String head(InputStream in, int limit) {
        if (in == null) return "";
        try (InputStream stream = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[1024];
            int read;
            while (out.size() < limit && (read = stream.read(buffer)) > 0) out.write(buffer, 0, Math.min(read, limit - out.size()));
            return out.toString("UTF-8") + "\n";
        } catch (Throwable ignored) {
            return "";
        }
    }

    static String pending(Context context) {
        File file = new File(context.getApplicationContext().getFilesDir(), FILE);
        if (!file.exists() || file.length() == 0) return null;
        try (FileInputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            int read;
            while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
            return out.toString("UTF-8");
        } catch (Throwable error) {
            return "The crash report could not be read: " + error;
        }
    }

    static void clear(Context context) {
        //noinspection ResultOfMethodCallIgnored
        new File(context.getApplicationContext().getFilesDir(), FILE).delete();
    }

    /**
     * Shows a pending report with Copy and Close; either clears it. `restart` (after the renderer went away) relaunches
     * the app once the dialog is closed. Returns whether a dialog was shown.
     */
    static boolean showPending(final Activity activity, final boolean restart) {
        if (!enabled() || activity == null || activity.isFinishing()) return false;
        final String report = pending(activity);
        if (report == null) {
            if (restart) restartApp(activity);
            return false;
        }
        try {
            TextView text = new TextView(activity);
            text.setText(report);
            text.setTextIsSelectable(true);
            text.setTextSize(12);
            int pad = (int) (16 * activity.getResources().getDisplayMetrics().density);
            text.setPadding(pad, pad / 2, pad, pad / 2);
            ScrollView scroll = new ScrollView(activity);
            scroll.addView(text);
            new AlertDialog.Builder(activity)
                .setTitle(restart ? "Tinct's page engine stopped" : "Tinct closed last time")
                .setView(scroll)
                .setCancelable(false)
                .setPositiveButton("Copy", (dialog, which) -> {
                    try {
                        ClipboardManager clipboard = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
                        clipboard.setPrimaryClip(ClipData.newPlainText("Tinct crash report", report));
                        Toast.makeText(activity, "Report copied", Toast.LENGTH_SHORT).show();
                    } catch (Throwable ignored) {}
                })
                .setNegativeButton("Close", null)
                .setOnDismissListener(dialog -> {
                    clear(activity);
                    if (restart) restartApp(activity);
                })
                .show();
            return true;
        } catch (Throwable error) {
            Log.e(TAG, "Could not show the crash report", error);
            if (restart) restartApp(activity);
            return false;
        }
    }

    /** A dead renderer cannot be reused: start the app afresh in a new process (recorded as exit self, not reported). */
    static void restartApp(Activity activity) {
        try {
            Intent intent = activity.getPackageManager().getLaunchIntentForPackage(activity.getPackageName());
            if (intent != null) {
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                activity.startActivity(intent);
            }
        } catch (Throwable ignored) {}
        activity.finish();
        System.exit(0);
    }
}
