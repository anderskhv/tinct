package app.tinct.reader;

import android.app.Activity;
import android.graphics.Color;
import android.view.View;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * On an e-reader the status bar follows the page's paper (display-profile.js posts it): black with light icons on
 * Night, white with dark icons on every light paper. Before 1.4 it stayed white over a black Night page.
 *
 * The bar colour is set where Android still honours it (below Android 15); the window's own background is set too,
 * so under edge-to-edge, where the bar is transparent, the same colour shows through it. Icon colour goes through
 * WindowInsetsControllerCompat. No dependency beyond androidx.core, which AppCompat already brings.
 */
@CapacitorPlugin(name = "TinctStatusBar")
public class TinctStatusBarPlugin extends Plugin {

    /** The two panel papers and their colours (display-profile.css: #000 Night, #fff light). */
    static int paperColor(String paper) {
        return "night".equals(paper) ? Color.BLACK : Color.WHITE;
    }

    static boolean lightIcons(String paper) {
        return "night".equals(paper);
    }

    @PluginMethod
    public void setPaper(PluginCall call) {
        final String paper = call.getString("paper", "light");
        if (!"night".equals(paper) && !"light".equals(paper)) {
            call.reject("Unknown paper");
            return;
        }
        final Activity activity = getActivity();
        if (activity == null) {
            call.reject("No activity");
            return;
        }
        activity.runOnUiThread(() -> {
            apply(activity.getWindow(), paper);
            call.resolve();
        });
    }

    @SuppressWarnings("deprecation")
    static void apply(Window window, String paper) {
        if (window == null) return;
        final int color = paperColor(paper);
        final View decor = window.getDecorView();
        window.setStatusBarColor(color);
        decor.setBackgroundColor(color);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
        // "Light status bars" means dark icons, for a light bar.
        controller.setAppearanceLightStatusBars(!lightIcons(paper));
    }
}
