/*
 * State page harness add-on for slice S6 (../harness.js, "Slice add-ons"). Only slice S6 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return

  // Returning (F037–F047): the library opens a book already begun with "Continue", which hands over the place with
  // `resumeLatest` (app/src/lab/labReaderHandoff.ts modernReturnHandoff, the library's Continue), so the reader waits
  // for the account's place (R-053). harness.js writes the device's place without it; a fixture with an account place
  // is a return from the library, so the hand-off says so.
  if (H.state.cloudPlace && !H.state.link) {
    try {
      var handoffKey = 'tinct:lab-reader-handoff'
      var handoff = JSON.parse(sessionStorage.getItem(handoffKey) || 'null')
      if (handoff && handoff.savedPlace && !handoff.startAtSavedPlace) {
        handoff.resumeLatest = true
        sessionStorage.setItem(handoffKey, JSON.stringify(handoff))
      }
    } catch (e) { /* the place still opens, without the account's */ }
  }

  // The End (F301–F303): production's Worker marks the reader's page with the social switches, which the finished
  // card's share needs (app/src/social/friendsClient.ts socialFriendsOn). The state page's own page has no Worker, so
  // a fixture that gives reading time (only The End's) gets the two marks the Worker would put there.
  if (H.state.readingTime) {
    ;['tinct-social', 'tinct-friends'].forEach(function (name) {
      var meta = document.createElement('meta')
      meta.setAttribute('name', name)
      meta.setAttribute('content', '1')
      document.head.appendChild(meta)
    })
  }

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
