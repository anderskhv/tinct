package app.tinct.reader;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** The e-reader status bar follows the paper: black with light icons on Night, white with dark icons otherwise. */
public class TinctStatusBarPluginTest {
    @Test
    public void nightIsBlackWithLightIcons() {
        assertEquals(0xFF000000, TinctStatusBarPlugin.paperColor("night"));
        assertTrue(TinctStatusBarPlugin.lightIcons("night"));
    }

    @Test
    public void lightPaperIsWhiteWithDarkIcons() {
        assertEquals(0xFFFFFFFF, TinctStatusBarPlugin.paperColor("light"));
        assertFalse(TinctStatusBarPlugin.lightIcons("light"));
    }

    /** 1.12: a window that refuses the bar colour must not throw on the UI thread, where it would close the app. */
    @Test
    public void aFailingApplyIsCaughtAndDescribed() {
        String failure = TinctStatusBarPlugin.attempt(() -> { throw new IllegalStateException("window refused"); });
        assertTrue(failure.contains("IllegalStateException: window refused"));
        String error = TinctStatusBarPlugin.attempt(() -> { throw new NoSuchMethodError("setStatusBarColor"); });
        assertTrue(error.contains("NoSuchMethodError: setStatusBarColor"));
    }

    @Test
    public void aCompletedApplyReportsNothing() {
        assertNull(TinctStatusBarPlugin.attempt(() -> {}));
        assertNull(TinctStatusBarPlugin.attempt(() -> TinctStatusBarPlugin.apply(null, "night")));
    }
}
