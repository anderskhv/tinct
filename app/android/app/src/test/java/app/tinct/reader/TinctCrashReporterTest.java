package app.tinct.reader;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** Review-build crash reports (1.12): which exits are reported, and how an entry reads. */
public class TinctCrashReporterTest {
    @Test
    public void onlyTheReviewBuildRecords() {
        // testDebugUnitTest runs against the review (debug) build, where reports are on.
        assertTrue(TinctCrashReporter.enabled());
    }

    @Test
    public void crashesAndKillsAreReportedNormalExitsAreNot() {
        for (int crash : new int[] { 0, 2, 3, 4, 5, 6, 7, 9, 12, 13 }) assertTrue(TinctCrashReporter.worthReporting(crash, true, null));
        // Exit self (the app's own restart), the reader closing it, an update.
        for (int normal : new int[] { 1, 10, 11, 15, 16 }) assertFalse(TinctCrashReporter.worthReporting(normal, true, null));
        // The WebView renderer retired after the app stopped (seen on every relaunch in the emulator run) is not a crash;
        // the renderer crashing or being killed for memory is.
        assertFalse(TinctCrashReporter.worthReporting(13, false, "[ISOLATED NOT NEEDED] isolated not needed"));
        assertFalse(TinctCrashReporter.worthReporting(13, true, "[ISOLATED NOT NEEDED] isolated not needed"));
        for (int crash : new int[] { 3, 4, 5, 6 }) assertTrue(TinctCrashReporter.worthReporting(crash, false, null));
        assertEquals("native crash", TinctCrashReporter.reasonName(5));
        assertEquals("low memory (killed by Android)", TinctCrashReporter.reasonName(3));
    }

    @Test
    public void anEntryHasItsHeadingTimeDeviceAndDetail() {
        String entry = TinctCrashReporter.entry("WebView renderer gone (didCrash=true)", "2026-12-04 10:00:00 +0100", "device: ONYX Go7\n", "didCrash: true\n");
        assertEquals("== WebView renderer gone (didCrash=true)\ntime: 2026-12-04 10:00:00 +0100\ndevice: ONYX Go7\ndidCrash: true\n\n", entry);
    }

    @Test
    public void aStackTraceNamesTheException() {
        assertTrue(TinctCrashReporter.stackTrace(new IllegalStateException("boom")).startsWith("java.lang.IllegalStateException: boom"));
    }
}
