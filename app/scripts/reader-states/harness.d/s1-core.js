/*
 * State page harness add-on for slice S1 (../harness.js, "Slice add-ons"). Only slice S1 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var F = H.fixture || {}
  var state = H.state || {}
  // `place.page` alone (STATE-PAGE.md § 3): a page index with no word. The hand-off then carries no paragraph, so the
  // reader opens that page (LabApp's restorePageRef) instead of the page that holds paragraph 0.
  var place = state.place || {}
  if (typeof place.page === 'number' && place.page > 0 && place.paragraph === undefined && place.word === undefined) {
    try {
      var handoff = JSON.parse(window.sessionStorage.getItem('tinct:lab-reader-handoff') || 'null')
      if (handoff && handoff.savedPlace) {
        delete handoff.savedPlace.paragraphIndex
        delete handoff.savedPlace.wordIndex
        window.sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
      }
    } catch (e) { /* no hand-off */ }
  }
  // A frame drawn with another book's cloth (DATA.md § 2, `state.cloth`). The book object reads the fixture's cloth
  // before the book's own (newReader/core/styles.css, "The cloth"); the reader root sets its own --nr-cloth-* from
  // the book, so the harness's value on <html> would be shadowed there.
  if (state.cloth && state.cloth.top && state.cloth.bottom) {
    document.documentElement.style.setProperty('--nr-fixture-cloth-top', state.cloth.top)
    document.documentElement.style.setProperty('--nr-fixture-cloth-bottom', state.cloth.bottom)
  }
})()
