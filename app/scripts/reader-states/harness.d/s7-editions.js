/*
 * State page harness add-on for slice S7 (../harness.js, "Slice add-ons"). Only slice S7 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 *
 * What S7 adds (prepared before S7's reader code, so it touches only the harness):
 * - A chat thread (state.chat, a canned chat/*.json with `conversations`) is put in the per-book local mirror
 *   `tinct:chat-history:{bookId}` (app/src/lab/labChatHistory.ts), after any saved AI cards harness.js put there.
 *   Frame F309 (the chat on the keyboard) opens it from the t menu.
 * - Quiz me for an uploaded PDF (F335-F337): the companion asks twice, once for the questions (intent `quiz`, answered
 *   by harness.js from ai/default-quiz.json `text`) and once per typed answer (intent `quiz_check`). The second is
 *   answered here from the canned file's `checks`, by state.quiz.verdict, or `right` once the quiz is done.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var state = H.state || {}
  var R = H.resolved || {}
  var F = H.fixture || {}

  // ---- A reader's own book (STATE-PAGE.md § 4; QUESTIONS.md Q-006): Add a book's store, the address ----------------
  // The book is put in Add a book's IndexedDB store (app/src/lab/userBook/userBookStore.ts, database tinct-addbook,
  // store books) as this device keeps a PDF: `pdf:<hex>`, owned by the state page's reader. A book with a Tinct text
  // (canned text set) keeps it converted, with the reader's choice "text" (pdfEditions.ts), so it opens as a Tinct
  // book. The address names it as production does: /reader?userBook=<hex>.
  var OWN_HEX = { 'symposium': '5e7e0000a1b2c3d4e5f60001', 'survey-1911': '5e7e0000a1b2c3d4e5f60002', 'field-notes-2026': '5e7e0000a1b2c3d4e5f60003', 'field-notes': '5e7e0000a1b2c3d4e5f60004' }
  var OWNER = '00000000-0000-4000-8000-00000000aa01'
  var ownName = typeof F.book === 'string' && F.book.indexOf('own:') === 0 ? F.book.slice(4) : null
  var own = ownName && R.own ? R.own[ownName] : null
  if (own && OWN_HEX[ownName]) {
    var hex = OWN_HEX[ownName]
    H.ownHex = hex
    try {
      var url = new URL(window.location.href)
      url.searchParams.set('userBook', hex)
      history.replaceState(history.state, '', url.pathname + '?' + url.searchParams.toString() + url.hash)
    } catch (e) { /* the address stays */ }
    var pages = own.pages || 24
    var record = { key: 'pdf:' + hex, kind: 'pdf', owner: OWNER, name: ownName + '.pdf', title: own.title, author: own.author || '', pages: pages }
    var text = R.ownText
    if (text && Array.isArray(text.paragraphs)) {
      record.edition = { format: 'tinct-user-edition-v1', source: 'pdf', converter: 8, title: own.title, author: own.author || '', language: 'en',
        chapters: [{ number: text.chapter || 1, title: text.title || (own.sections && own.sections[0]) || own.title,
          paragraphs: text.paragraphs, kinds: [], links: [], figures: [], pages: text.paragraphs.map(function (_, i) { return 1 + Math.floor(i / 2) }) }] }
      record.layout = { default: 'text' }
      record.scan = { v: 1, pages: pages, textPages: pages, layout: { default: 'text' } }
      window.localStorage.setItem('tinct-addbook:edition:' + hex, JSON.stringify(F.edition === 'pages' ? 'pages' : 'text'))
    } else if (own.scan) {
      record.layout = { default: 'pages-only' }
      record.scan = { v: 1, pages: pages, textPages: 0, layout: { default: 'pages-only' }, nav: 'pages', entries: [] }
    } else {
      record.scan = { v: 1, pages: pages, nav: 'pages', entries: [] }
    }
    // A PDF caught while it converts (F330, `"stage": "scanning"`): the book's file is a one-page PDF made here, and
    // the converter's page scan (Add a book's js/pdf-scan.js, TinctPdfScan) is stood in for by one that never ends, so
    // production's conversion reports "Checking the text and chapters…" and stays there, as a still of a motion does.
    if (own.stage === 'scanning') {
      var pdf = '%PDF-1.4\n1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj\n2 0 obj <</Type/Pages/Kids[3 0 R]/Count 1>> endobj\n' +
        '3 0 obj <</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>> endobj\ntrailer <</Root 1 0 R>>\n%%EOF\n'
      var bytes = new Uint8Array(pdf.length)
      for (var b = 0; b < pdf.length; b++) bytes[b] = pdf.charCodeAt(b)
      record.bytes = bytes.buffer
      record.layout = { default: 'text' }
      window.TinctPdfScan = { current: function () { return false }, scan: function () { return new Promise(function () {}) } }
      // pdf.js reads the file as it would (one page), but the viewer that opens first and closes as the conversion starts
      // takes pdf.js's shared worker down with it, which leaves the conversion's read waiting for ever. On this state
      // only, a read answers at once with the file's page count, and a page is never drawn.
      var realPdfjs
      try {
        Object.defineProperty(window, 'pdfjsLib', {
          configurable: true,
          get: function () { return realPdfjs },
          set: function (lib) {
            realPdfjs = lib
            if (!lib || typeof lib.getDocument !== 'function') return
            var getDocument = function () {
              var doc = { numPages: pages, getPage: function () { return new Promise(function () {}) }, getOutline: function () { return Promise.resolve(null) },
                getMetadata: function () { return Promise.resolve({ info: {} }) }, destroy: function () { return Promise.resolve() } }
              return { promise: Promise.resolve(doc), destroy: function () { return Promise.resolve() }, onProgress: null, onPassword: null }
            }
            realPdfjs = new Proxy(lib, { get: function (target, key) { return key === 'getDocument' ? getDocument : target[key] } })
          },
        })
      } catch (e) { /* pdf.js reads the file */ }
    }
    // A scan the reader asked to make a Tinct book (F331), or a PDF being made one (F330): production's own address for
    // the conversion, `convert=1` (UserBookReader autoConvert), opens the pages and starts it at once.
    if ((own.textError || own.stage) && F.edition !== 'pages') {
      try {
        var converting = new URL(window.location.href)
        converting.searchParams.set('convert', '1')
        history.replaceState(history.state, '', converting.pathname + '?' + converting.searchParams.toString() + converting.hash)
      } catch (e) { /* the address stays */ }
    }
    if (F.edition === 'pages') window.localStorage.setItem('tinct-addbook:edition:' + hex, JSON.stringify('pages'))
    H.ownRecord = record
    try {
      var open = window.indexedDB.open('tinct-addbook', 1)
      open.onupgradeneeded = function () { if (!open.result.objectStoreNames.contains('books')) open.result.createObjectStore('books', { keyPath: 'key' }) }
      open.onsuccess = function () {
        var db = open.result
        try {
          var tx = db.transaction('books', 'readwrite')
          tx.objectStore('books').put(record)
          tx.oncomplete = function () { db.close() }
        } catch (e) { db.close() }
      }
    } catch (e) { /* no IndexedDB */ }
  }

  // ---- Chat thread in the local mirror ----------------------------------------------------------------------------
  var chat = R.chat
  if (chat && Array.isArray(chat.conversations) && chat.conversations.length) {
    var bookId = chat.conversations[0].bookId
    var key = 'tinct:chat-history:' + bookId
    var have = []
    try { have = JSON.parse(window.localStorage.getItem(key) || '[]') || [] } catch (e) { have = [] }
    if (!Array.isArray(have)) have = []
    var ids = {}
    have.forEach(function (row) { if (row && row.id) ids[row.id] = true })
    chat.conversations.forEach(function (row) { if (!ids[row.id]) have.push(row) })
    window.localStorage.setItem(key, JSON.stringify(have))
  }

  // ---- Quiz me: the marking of a typed answer ---------------------------------------------------------------------
  function stream(text) {
    var body = 'data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: text } }) + '\n\n' +
      'data: {"type":"message_stop"}\n\n'
    return { status: 200, headers: { 'content-type': 'text/event-stream' }, body: body }
  }
  var quiz = state.quiz
  var canned = R.ai
  if (quiz && canned && canned.checks) {
    H.route(function (request) {
      var path = request.url && request.url.pathname
      if (path !== '/api/lab-chat' && path !== '/api/chat') return undefined
      if (typeof request.body !== 'string' || request.body.indexOf('"quiz_check"') < 0) return undefined
      var verdict = quiz.verdict || 'right'
      var check = canned.checks[verdict] || canned.checks.right
      return stream(JSON.stringify(check))
    })
  }
})()
