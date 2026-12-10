/*
 * State page harness add-on for slice S3 (../harness.js, "Slice add-ons"). Only slice S3 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return

  // ---- Marks seeded as a reader's own (STATE-PAGE.md § 3, marks) ------------------------------------------------
  // Production's highlight store deletes one-word gold highlights the first time a device reads it
  // (labHighlights.ts removeLegacyTapHighlights, the old tap-to-save bug), unless the device has done that clean-up
  // already: `tinct-lab-highlights-tap-cleanup-v1` is set on every device that read its store since. The state page
  // seeds a reader whose store is past that clean-up, so a fixture's one-word gold marks stay (F137, F138: the set
  // moby-301-entries). QUESTIONS: progress/S3-questions.md Q-S3-12.
  try {
    if (window.localStorage.getItem('tinct-lab-highlights') !== null) window.localStorage.setItem('tinct-lab-highlights-tap-cleanup-v1', '1')
  } catch (e) { /* storage blocked: production's clean-up runs */ }
})()
