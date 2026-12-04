package app.tinct.reader;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/**
 * 1.12c: what tinct.app is asked for, and what the WebView is answered. A raw "@" drew a 307, and a 3xx status made
 * WebResourceResponse throw, which closed the app on launch (1.4 to 1.11, reproduced in the emulator acceptance run).
 */
public class NativeBooksStoreTest {
    @Test
    public void anAtSignIsPercentEncodedSoTinctAppDoesNotRedirect() {
        assertEquals("/covers/v2/anna-karenina%402x.webp", NativeBooksStore.urlPath("/covers/v2/anna-karenina@2x.webp"));
        assertEquals("/lab/library_2/assets/thumbs/the-odyssey-480.webp", NativeBooksStore.urlPath("/lab/library_2/assets/thumbs/the-odyssey-480.webp"));
        assertEquals("/data/figures/a%20b%C3%A9.png", NativeBooksStore.urlPath("/data/figures/a bé.png"));
    }

    @Test
    public void aRedirectOrImpossibleStatusIsServedAs502() {
        for (int redirect : new int[] { 300, 301, 302, 303, 304, 307, 308, 399 }) assertEquals(502, NativeBooksStore.servableStatus(redirect));
        assertEquals(502, NativeBooksStore.servableStatus(-1));
        assertEquals(502, NativeBooksStore.servableStatus(600));
        for (int kept : new int[] { 200, 204, 404, 410, 500, 503 }) assertEquals(kept, NativeBooksStore.servableStatus(kept));
    }
}
