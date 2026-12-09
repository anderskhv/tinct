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

  // A shared passage (F098, F101): production's /q/{id} page links to the reader with the passage's edition and first
  // word (app/src/worker/routes/share.ts readerHref: book, edition, chapter, paragraph, word, share). harness.js writes
  // the link without `edition` and `word`, so the reader opened the book's default edition (Modern English) instead
  // of the shared one. The address gets the two parameters the Worker's link carries.
  if (H.state.link && H.state.link.share) {
    try {
      var address = new URL(location.href)
      if (address.searchParams.get('share') && !address.searchParams.has('edition')) {
        address.searchParams.set('edition', H.fixture.edition || 'original-en')
        address.searchParams.set('word', String(H.state.link.share.fromWord || 0))
        history.replaceState(history.state, '', address.pathname + '?' + address.searchParams.toString() + address.hash)
      }
    } catch (e) { /* the link opens as harness.js wrote it */ }
  }

  // A late place (F042, F043; Q-S6-08): the account answers `delay` ms after the reader has stopped waiting for it and
  // shown this device's place. harness.js counts the delay from the request, which the head script sends before the
  // bundle runs, so on a busy machine the reader could still be waiting when the answer came and nothing would be
  // late. The state page holds the answer until the reader has stopped waiting ("finding your place…" shows, or the
  // reader root has settled without data-position-resolving), then runs harness.js's delay, so the frame is the same on any machine. The reader's
  // own timing is unchanged; a delay of 0 is answered at once, as before.
  var cloud = H.state.cloudPlace
  if (cloud && typeof cloud.delay === 'number' && cloud.delay > 0 && typeof MutationObserver !== 'undefined') {
    var settled = function () {
      var root = document.querySelector('.lab[data-new-reader]')
      if (document.querySelector('[data-testid="nr-notice"][data-notice="finding-place"]')) return true
      return !!root && root.getAttribute('data-position-resolving') !== 'true' && !!document.querySelector('[data-testid="nr-text"]')
    }
    var whenSettled = function () {
      return new Promise(function (resolve) {
        if (settled()) return resolve()
        var observer = new MutationObserver(function () { if (settled()) { observer.disconnect(); resolve() } })
        observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-position-resolving', 'data-testid', 'data-notice'] })
      })
    }
    var routed = window.fetch
    window.fetch = function (input, init) {
      var url
      try { url = new URL(typeof input === 'string' ? input : input.url, location.href) } catch (e) { return routed.apply(this, arguments) }
      var method = String((init && init.method) || (typeof input === 'object' && input.method) || 'GET').toUpperCase()
      if (url.pathname !== '/api/lab-position' || method !== 'GET') return routed.apply(this, arguments)
      var self = this, args = arguments
      return whenSettled().then(function () { return routed.apply(self, args) })
    }
  }

  // A first opening from the library (F002–F016, F271): the library's hand-off (readerDestination, labReaderHandoff.ts)
  // always names the first chapter's first word and asks for the account's latest place (`resumeLatest`); harness.js
  // writes only `firstOpening`, which the reader reads as a locked hand-off that never consults the account. The
  // hand-off gets the two fields the library writes, so the title page is reached as a reader reaches it.
  try {
    var firstKey = 'tinct:lab-reader-handoff'
    var first = JSON.parse(sessionStorage.getItem(firstKey) || 'null')
    if (first && first.kind === 'open-reader' && first.firstOpening === true && !first.savedPlace) {
      first.savedPlace = { bookId: first.bookId, chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 }
      first.resumeLatest = true
      sessionStorage.setItem(firstKey, JSON.stringify(first))
    }
  } catch (e) { /* the title page opens as harness.js wrote it */ }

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
