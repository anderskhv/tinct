/*
 * State page harness add-on for slice S7 (../harness.js, "Slice add-ons"). Only slice S7 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
})()
