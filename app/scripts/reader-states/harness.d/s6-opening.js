/*
 * State page harness add-on for slice S6 (../harness.js, "Slice add-ons"). Only slice S6 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return

  // A shared passage (F098, F101): production's share record names the passage by word indices, the end exclusive
  // (/api/share/<id>, app/src/lab/LabApp.tsx:2857). fixtures.d/s6-opening.mjs counts them from the fixture's
  // character offsets, so the whole passage is painted, not its first word only.
  var share = H.state.link && H.state.link.share
  var words = H.resolved.shareWords
  if (share && words) {
    H.route(function (request) {
      var p = request.url.pathname
      if (p.indexOf('/api/share/') !== 0 || request.method !== 'GET') return undefined
      return H.json(200, {
        bookId: H.fixture.book, editionKey: H.resolved.edition || H.fixture.edition || 'original-en', chapterNumber: H.resolved.chapter || 1,
        paragraphIndex: share.paragraph, fromWord: words.fromWord, endParagraphIndex: share.paragraph, toWord: words.toWord, text: share.anchor,
      })
    })
  }
})()
