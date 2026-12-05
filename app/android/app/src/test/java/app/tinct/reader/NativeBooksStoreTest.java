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

    /** 1.13: a downloading book's verified files are read from the device before the whole book is activated. */
    @Test
    public void aVerifiedFileOfADownloadIsServedBeforeActivationButNeverOverAnInstalledCopy() throws Exception {
        java.io.File dir = java.nio.file.Files.createTempDirectory("tinct-staged").toFile();
        java.io.File staged = new java.io.File(dir, "pack-0001.json");
        java.nio.file.Files.write(staged.toPath(), "{}".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        java.io.File installed = new java.io.File(dir, "installed.json");
        java.util.Map<String, java.io.File> active = new java.util.HashMap<>(), downloading = new java.util.HashMap<>();
        String path = "/data/editions-chapters/fear-and-trembling-original-en/pack-0001.json";
        assertEquals(null, NativeBooksStore.servedFile(active, downloading, path));
        downloading.put(path, staged);
        assertEquals(staged, NativeBooksStore.servedFile(active, downloading, path));
        active.put(path, installed);
        assertEquals(installed, NativeBooksStore.servedFile(active, downloading, path));
        // A staged file moved away (the pack renamed into place) is not served; tinct.app answers instead.
        active.clear();
        staged.delete();
        assertEquals(null, NativeBooksStore.servedFile(active, downloading, path));
    }
}
