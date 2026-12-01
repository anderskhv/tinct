package app.tinct.reader;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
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
}
