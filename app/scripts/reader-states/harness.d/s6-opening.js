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

  // Welcome back (F051–F053): a guest who read here on an earlier day. The device's reading memory
  // (app/src/readingMemory/sessions.ts parseReadingMemory) keeps sessions as a map by id with `v`; harness.js writes
  // them as a list, which the reader reads as no memory at all. Write the same session in the stored form.
  if (H.state.lastReadAt) {
    try {
      var at = Date.parse(H.state.lastReadAt)
      var id = 'state-page-session'
      var sessions = {}
      sessions[id] = { id: id, seq: 1, deviceId: 'state-page-device', owner: null, state: 'progressed',
        anchor: { bookId: H.fixture.book, editionKey: H.resolved.edition || H.fixture.edition || 'original-en', chapterNumber: H.resolved.chapter || 1,
          chapterLabel: 'Chapter ' + (H.resolved.chapter || 1), page: 1, totalPages: 1, paragraphIndex: 0, wordIndex: 0,
          range: { startParagraphIndex: 0, startWordIndex: 0, startCharOffset: 0, endParagraphIndex: 0, endWordIndex: 1, endCharOffset: 4, firstWords: 'It', lastWords: 'was' } },
        startedAt: at, lastActiveAt: at, endedAt: at, completedAt: null }
      localStorage.setItem('tinct:reading-memory', JSON.stringify({ v: 1, sessions: sessions, updatedAt: at }))
    } catch (e) { /* no welcome back then */ }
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
    // With the switches on, the reader warms the leaderboard: an empty board, as the Worker answers a new reader.
    H.route(function (request) {
      var p = request.url.pathname
      if (p !== '/api/social/board' && p !== '/api/social/rank') return undefined
      return H.json(200, { tab: 'friends', window: { start: '2026-12-01', end: '2026-12-07' }, refreshedAt: null, total: 0, me: null, meShown: false, friends: 0, everyoneOpen: false, entries: [] })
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
