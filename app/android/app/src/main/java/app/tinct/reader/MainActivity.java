package app.tinct.reader;

import android.os.Build;
import android.os.Bundle;
import android.view.ActionMode;
import android.view.KeyEvent;
import android.view.Menu;
import android.view.MenuItem;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Review builds: the WebView renderer went away and its view was destroyed; nothing may touch it again. */
    private boolean rendererGone = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Review builds only (TinctCrashReporter.enabled): keep why the app closed, and show it at the next launch.
        TinctCrashReporter.install(this);
        registerPlugin(HomeRolePlugin.class);
        registerPlugin(NativeAuthStoragePlugin.class);
        registerPlugin(NativeBooksPlugin.class);
        registerPlugin(NativeMediaSessionPlugin.class);
        registerPlugin(TinctStatusBarPlugin.class);
        super.onCreate(savedInstanceState);

        // Suppress the Android system selection action mode (Copy / Share /
        // Select all / Web search) on text long-press, so our custom Tinct
        // selection popup (highlight colors, note, define, issue) can show
        // unobstructed. We provide an empty action-mode callback that
        // accepts the action mode (so selection still works — text still
        // becomes selectable, selectionchange fires, our JS handler runs)
        // but clears all menu items so no system bar appears.
        ActionMode.Callback emptyActionMode = new ActionMode.Callback() {
            @Override
            public boolean onCreateActionMode(ActionMode mode, Menu menu) {
                menu.clear();
                return true;
            }
            @Override
            public boolean onPrepareActionMode(ActionMode mode, Menu menu) {
                menu.clear();
                return false;
            }
            @Override
            public boolean onActionItemClicked(ActionMode mode, MenuItem item) {
                return false;
            }
            @Override
            public void onDestroyActionMode(ActionMode mode) {}
        };
        WebView webView = getBridge().getWebView();
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // Book files, covers and library images (NativeBooksStore.REMOTE_PREFIXES): a downloaded book's own
                // copy first; else the bundled file (remote answers null and Capacitor serves it); else tinct.app.
                if ("https".equals(request.getUrl().getScheme()) && "localhost".equals(request.getUrl().getHost())
                    && "GET".equals(request.getMethod()) && NativeBooksStore.servesRemotely(request.getUrl().getPath())) {
                    // Anything thrown here is re-thrown on the UI thread and closes the app: a file that cannot be
                    // served falls through to the bundled assets (a missing image) instead.
                    try {
                        NativeBooksStore store = NativeBooksStore.get(getApplicationContext());
                        WebResourceResponse cached = store.asset(request.getUrl().getPath());
                        if (cached != null) return cached;
                        // A book not on this device yet reads from tinct.app while it downloads (nativeBooks.ts);
                        // library images the APK leaves out arrive the same way and are kept for offline use.
                        WebResourceResponse remote = store.remote(request.getUrl().getPath());
                        if (remote != null) return remote;
                    } catch (Throwable error) {
                        android.util.Log.e("TinctBooks", "Could not serve " + request.getUrl().getPath(), error);
                        TinctCrashReporter.record(MainActivity.this, "Could not serve " + request.getUrl().getPath() + " (handled)",
                            TinctCrashReporter.stackTrace(error));
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            /**
             * Review builds: a WebView renderer that crashes or is killed for memory would otherwise take the whole
             * app with it (WebView's default when this returns false). Record it, drop the dead view, show the
             * report and relaunch once it is closed. Release builds keep Capacitor's behaviour.
             */
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (!TinctCrashReporter.enabled()) return super.onRenderProcessGone(view, detail);
                String url = null;
                try { url = view.getUrl(); } catch (Throwable ignored) {}
                TinctCrashReporter.record(MainActivity.this, "WebView renderer gone (didCrash=" + detail.didCrash() + ")",
                    "didCrash: " + detail.didCrash() + " (false: Android killed it, usually for memory)\n"
                    + "rendererPriorityAtExit: " + detail.rendererPriorityAtExit() + "\n"
                    + "page: " + url);
                rendererGone = true;
                try { super.onRenderProcessGone(view, detail); } catch (Throwable ignored) {}
                try {
                    if (view.getParent() instanceof ViewGroup) ((ViewGroup) view.getParent()).removeView(view);
                    view.destroy();
                } catch (Throwable ignored) {}
                TinctCrashReporter.showPending(MainActivity.this, true);
                return true;
            }
        });
        // WebView doesn't expose setCustomSelectionActionModeCallback as a
        // public method (it's on TextView), but the underlying View has the
        // selection-toolbar plumbing reachable via reflection. With this
        // installed, text selection still works (our JS popup fires on
        // selectionchange), but the system Copy / Share / Select all / Web
        // search toolbar is empty and most Android skins suppress it.
        try {
            webView.getClass()
                .getMethod("setCustomSelectionActionModeCallback", ActionMode.Callback.class)
                .invoke(webView, emptyActionMode);
        } catch (Exception ignored) {}

        // On a known e-reader the pages start in e-ink unless the reader chose otherwise (display-profile.js,
        // readerBoot.ts read this marker only when no display choice is saved).
        if (isEreader()) {
            String agent = webView.getSettings().getUserAgentString();
            if (agent != null && !agent.contains("TinctEink/")) webView.getSettings().setUserAgentString(agent + " TinctEink/1");
        }

        // Keep Capacitor's BridgeWebChromeClient: it completes the original
        // microphone request after Android permission is granted, and owns
        // file selection, JavaScript dialogs and other bridge behavior.

        // Review builds: why the last run ended, if Android recorded a crash, then any report waiting to be read.
        if (TinctCrashReporter.enabled()) {
            TinctCrashReporter.recordLastExit(this);
            getWindow().getDecorView().post(() -> TinctCrashReporter.showPending(this, false));
        }
    }

    /** E-readers by maker (Build.MANUFACTURER / BRAND): Boox is ONYX. */
    private static final String[] EREADER_MAKERS = { "onyx", "boox", "pocketbook", "kobo", "tolino", "bigme", "meebook", "boyue", "likebook", "ratta", "inkbook", "mobiscribe" };
    static boolean isEreader() {
        String maker = (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(java.util.Locale.ROOT);
        for (String name : EREADER_MAKERS) if (maker.contains(name)) return true;
        return false;
    }

    /**
     * In the reader, page keys turn pages, and so do the volume keys unless the voice is playing (Anders, 30 Nov 2026:
     * e-readers such as the Boox Go 7 and page-turn remotes send either). Elsewhere, and while listening, volume stays
     * volume.
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        final int code = event.getKeyCode();
        final boolean volumeKey = code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN;
        if (rendererGone) return super.dispatchKeyEvent(event);
        final WebView view = getBridge() == null ? null : getBridge().getWebView();
        final String url = view == null ? null : view.getUrl();
        final boolean reader = url != null && (url.contains("/reader") || url.contains("/lab/phone"));
        final boolean pageKey = code == KeyEvent.KEYCODE_PAGE_UP || code == KeyEvent.KEYCODE_PAGE_DOWN
            || (volumeKey && !NativeNarrationService.isPlaying());
        if (pageKey && reader) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                String key = code == KeyEvent.KEYCODE_PAGE_UP || code == KeyEvent.KEYCODE_VOLUME_UP ? "PageUp" : "PageDown";
                view.evaluateJavascript(
                    "(document.activeElement||document.body).dispatchEvent(new KeyboardEvent('keydown',{key:'"
                    + key + "',bubbles:true,cancelable:true}))", null);
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }
}
