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
  // The book's stored generation on the account (a 32-hex file id), so its owner-proven marks and cards can be read.
  var OWN_FILE_ID = '5ea7e0000000000000000000000000a1'

  /** A plain PDF of `count` pages (Letter, Times 11 pt), the paragraphs set in order, each page numbered at its foot. */
  function makePdf(count, paragraphs, title) {
    var ascii = function (s) {
      return String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[—–]/g, '--').replace(/…/g, '...')
        .replace(/[^\x20-\x7e]/g, '').replace(/([\\()])/g, '\\$1')
    }
    var lines = []
    paragraphs.forEach(function (paragraph) {
      var words = String(paragraph).split(/\s+/), line = '   '
      words.forEach(function (word) {
        if ((line + ' ' + word).length > 92) { lines.push(line); line = word } else line = line ? line + ' ' + word : word
      })
      if (line) lines.push(line)
      lines.push('')
    })
    var perPage = 46
    var objects = ['<</Type/Catalog/Pages 2 0 R>>', '', '<</Type/Font/Subtype/Type1/BaseFont/Times-Roman>>']
    var kids = []
    for (var p = 0; p < count; p++) {
      var body = 'BT /F1 11 Tf 14 TL 72 720 Td\n'
      // The text runs on through the pages and starts again when it runs out (a book longer than its canned text).
      var start = lines.length ? (p * perPage) % lines.length : 0
      var slice = lines.slice(start, start + perPage)
      if (p === 0 && title) body += '(' + ascii(title).toUpperCase() + ') Tj T* T*\n'
      slice.forEach(function (line) { body += '(' + ascii(line) + ') Tj T*\n' })
      body += 'ET\nBT /F1 10 Tf 300 40 Td (' + (p + 1) + ') Tj ET\n'
      objects.push('<</Length ' + body.length + '>>\nstream\n' + body + 'endstream')
      var contentId = objects.length
      objects.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R>>>>/Contents ' + contentId + ' 0 R>>')
      kids.push(objects.length + ' 0 R')
    }
    objects[1] = '<</Type/Pages/Kids[' + kids.join(' ') + ']/Count ' + count + '>>'
    var out = '%PDF-1.4\n', offsets = []
    objects.forEach(function (object, index) { offsets.push(out.length); out += (index + 1) + ' 0 obj\n' + object + '\nendobj\n' })
    var xref = out.length
    out += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n'
    offsets.forEach(function (offset) { out += String(offset).padStart(10, '0') + ' 00000 n \n' })
    out += 'trailer\n<</Size ' + (objects.length + 1) + '/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF\n'
    var bytes = new Uint8Array(out.length)
    for (var i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff
    return bytes.buffer
  }
  var ownName = typeof F.book === 'string' && F.book.indexOf('own:') === 0 ? F.book.slice(4) : null
  var own = ownName && R.own ? R.own[ownName] : null
  if (own && OWN_HEX[ownName]) {
    var hex = OWN_HEX[ownName]
    H.ownHex = hex
    // The fixture's marks (F332, F333), seeded by harness.js under the fixture's name `own:<name>`: the reader names
    // an own book `userbook-<hex>` and its English text `own-en` (userBook/ownTextMarksSync.ts), so its highlights,
    // notes and AI cards are stored under those names.
    try {
      var ownId = 'userbook-' + hex
      var ownEdition = function (key) { return !key || key === 'text' || key === 'pages' ? 'own-en' : key }
      var storedMarks = JSON.parse(window.localStorage.getItem('tinct-lab-highlights') || '[]')
      if (storedMarks.length) {
        // An own book's mark ids are at least four characters (ownTextMarksSync.ts), so the fixture's `m2` is kept as `mark-m2`.
        var rekeyed = storedMarks.map(function (row) { return row.bookId === F.book ? Object.assign({}, row, { id: String(row.id).length < 4 ? 'mark-' + row.id : row.id, bookId: ownId, editionKey: ownEdition(row.editionKey) }) : row })
        window.localStorage.setItem('tinct-lab-highlights', JSON.stringify(rekeyed))
        // The owner's backup of the book's marks, which production compares with the store before it shows them
        // (ownTextMarksSync.ts ownTextMarksBelongTo).
        window.localStorage.setItem('tinct-addbook:text-marks-local:' + OWNER + ':' + hex, JSON.stringify(rekeyed.filter(function (row) { return row.bookId === ownId })))
        // The account's copy of this book's marks, for the book's stored generation (record.cloudId below): production
        // shows an own book's marks only from that owner-proven store (ownTextMarksSync.ts canonical; Q-S7-36).
        var markKeys = ['id', 'groupId', 'groupText', 'bookId', 'editionKey', 'chapterNumber', 'paragraphIndex', 'fromWord', 'endParagraphIndex', 'toWord', 'color', 'note', 'text', 'kept', 'updatedAt', 'kind', 'cardPlace']
        var canonicalMarks = rekeyed.filter(function (row) { return row.bookId === ownId }).map(function (row) {
          var out = {}; markKeys.forEach(function (k) { if (row[k] !== undefined) out[k] = row[k] }); return out
        })
        window.localStorage.setItem('tinct-addbook:text-marks-canonical:' + OWNER + ':' + hex + ':' + OWN_FILE_ID, JSON.stringify({ marks: canonicalMarks, items: [], rev: 0, dirty: false }))
      }
      var storedCards = window.localStorage.getItem('tinct:chat-history:' + F.book)
      if (storedCards) {
        var cardList = JSON.parse(storedCards).map(function (card) {
          var inner = card.card ? Object.assign({}, card.card, { anchor: card.card.anchor ? Object.assign({}, card.card.anchor, { editionKey: ownEdition(card.card.anchor.editionKey) }) : card.card.anchor }) : card.card
          return Object.assign({}, card, { bookId: ownId, card: inner, messages: (card.messages || []).map(function (message) { return Object.assign({}, message, { bookId: ownId }) }) })
        })
        window.localStorage.setItem('tinct:chat-history:' + ownId, JSON.stringify(cardList))
        window.localStorage.setItem('tinct-addbook:text-cards-canonical:' + OWNER + ':' + hex + ':' + OWN_FILE_ID, JSON.stringify({ conversations: cardList, items: [], rev: 0, dirty: false }))
        window.localStorage.removeItem('tinct:chat-history:' + F.book)
      }
    } catch (e) { /* the marks stay where harness.js put them */ }
    // The original pages keep their own marks and cards, by page and region (userBook/usePdfOriginalServices.ts), and
    // production's notes column beside the pages shows them (SourceMarginRail; F333). The fixture names its marks by
    // the text's paragraphs; these are the same words where the canned PDF draws them (measured on the built pages).
    if (F.edition === 'pages' && Array.isArray(state.marks)) {
      try {
        var PDF_PLACES = {
          'Agathon won the prize with his first tragedy': { page: 13, rect: [0.3676, 0.4851, 0.3174, 0.0151] },
          'the tale of love was on this wise': { page: 14, rect: [0.3195, 0.2376, 0.2306, 0.0151] }
        }
        var at = 1796634000000, pdfMarks = [], pdfCards = []
        state.marks.forEach(function (mark, index) {
          var place = PDF_PLACES[mark.anchor]
          if (!place) return
          var id = 'pdf' + String(mark.id).toLowerCase().replace(/[^0-9a-z]/g, '')
          if (mark.kind === 'note') pdfMarks.push({ id: id, page: place.page, rects: [place.rect], text: mark.anchor, color: mark.color || 'gold', at: at + index, note: mark.note, withNote: true })
          else pdfCards.push({ id: id, kind: mark.ai || 'explain', page: place.page, rects: [[place.page].concat(place.rect)], text: mark.anchor, turns: [{ role: 'assistant', content: mark.answer || '' }], at: at + index })
        })
        var pdfKey = function (name) { return 'tinct-addbook:pdf-original-' + name + ':' + OWNER + ':' + OWN_FILE_ID + ':' + hex }
        window.localStorage.setItem(pdfKey('marks'), JSON.stringify({ items: pdfMarks, rev: 0, dirty: false }))
        window.localStorage.setItem(pdfKey('cards'), JSON.stringify({ items: pdfCards, rev: 0, dirty: false }))
      } catch (e) { /* the pages open without them */ }
    }
    try {
      var url = new URL(window.location.href)
      url.searchParams.set('userBook', hex)
      history.replaceState(history.state, '', url.pathname + '?' + url.searchParams.toString() + url.hash)
      // `layoutChoice` (harness.js, STATE-PAGE.md § 3): the reader names an own book `userbook-<hex>`, so a stored
      // layout is kept under that name.
      var choice = url.searchParams.get('layoutChoice')
      if (choice === 'margin' || choice === 'two-page' || choice === 'compare') {
        var layouts = {}
        layouts['userbook-' + hex] = choice
        window.localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify(layouts))
      }
    } catch (e) { /* the address stays */ }
    var pages = own.pages || 24
    var record = { key: 'pdf:' + hex, kind: 'pdf', owner: OWNER, name: ownName + '.pdf', title: own.title, author: own.author || '', pages: pages, cloudId: OWN_FILE_ID }
    var text = R.ownText
    if (text && Array.isArray(text.paragraphs)) {
      record.edition = { format: 'tinct-user-edition-v1', source: 'pdf', converter: 8, title: own.title, author: own.author || '', language: 'en',
        chapters: [{ number: text.chapter || 1, title: text.title || (own.sections && own.sections[0]) || own.title,
          paragraphs: text.paragraphs, kinds: [], links: [], figures: [], pages: text.paragraphs.map(function (_, i) { return 1 + Math.floor(i / 2) }) }] }
      record.layout = { default: 'text' }
      record.scan = { v: 1, pages: pages, textPages: pages, layout: { default: 'text' } }
      // `ownEdition=untold` (STATE-PAGE.md § 3): a reader who never chose the PDF's edition on this device.
      var untold = false
      try { untold = new URL(window.location.href).searchParams.get('ownEdition') === 'untold' } catch (e) { untold = false }
      if (!untold) window.localStorage.setItem('tinct-addbook:edition:' + hex, JSON.stringify(F.edition === 'pages' ? 'pages' : 'text'))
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
    if (F.edition === 'pages') {
      window.localStorage.setItem('tinct-addbook:edition:' + hex, JSON.stringify('pages'))
      // The original pages (F333, F334): the book's file is a PDF made here, its pages set with the book's Tinct text
      // where it has one (canned text set), so production's viewer draws real pages with a text layer. The page the
      // reader is on is the canned book's page, else the fixture's place, given as production's own address (`page`).
      if (!record.bytes) record.bytes = makePdf(pages, text && Array.isArray(text.paragraphs) ? text.paragraphs : [], own.title)
      // A PDF with a Tinct text names its chapters on the pages too, as Add a book's scan keeps them (`scan.entries`):
      // the canned book's one section from page 1.
      if (record.edition && own.sections && own.sections.length) {
        record.scan.nav = 'contents'
        record.scan.entries = own.sections.map(function (label, index) { return { id: 's' + (index + 1), label: label, page: 1 + index, kind: 'chapter' } })
      }
      // The fixture's place is a page index (STATE-PAGE.md § 3); the address names the page from 1.
      var atPage = own.page || (state.place && typeof state.place.page === 'number' ? state.place.page + 1 : 1)
      try {
        var paged = new URL(window.location.href)
        paged.searchParams.set('page', String(atPage))
        history.replaceState(history.state, '', paged.pathname + '?' + paged.searchParams.toString() + paged.hash)
      } catch (e) { /* the stored place stands */ }
    }
    H.ownRecord = record
    // The account lists the book with its stored generation, so production reads the original pages' own marks and
    // cards for it (userBook/usePdfOriginalServices.ts: a successful account listing is authoritative).
    H.accountBooks = [{ id: OWN_FILE_ID, type: 'pdf', sha256: (hex + '0'.repeat(64)).slice(0, 64), name: record.name, title: own.title, author: own.author || '', createdAt: '2026-12-01T00:00:00Z' }]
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
  var checksAnswered = 0
  if (quiz && canned && canned.checks) {
    H.route(function (request) {
      var path = request.url && request.url.pathname
      if (path !== '/api/lab-chat' && path !== '/api/chat') return undefined
      if (typeof request.body !== 'string' || request.body.indexOf('"quiz_check"') < 0) return undefined
      // The answers before the frame's question are right; the frame's question takes its verdict (F336: nearly).
      // A finished quiz (F337, "2 of 3 right"): right, nearly, right.
      var nth = checksAnswered++
      var verdict = quiz.done ? ['right', 'nearly', 'right'][Math.min(nth, 2)] : nth + 1 < (quiz.question || 1) ? 'right' : (quiz.verdict || 'right')
      var check = canned.checks[verdict] || canned.checks.right
      return stream(JSON.stringify(check))
    })
    // S7-4 (prep-S7.md): no fixture step types the answers, so the harness answers the questions before the frame's,
    // and the frame's own with the frame's words, once the card has its first question.
    var answers = ['He goes to sea.', 'Passengers get seasick.', 'A great white phantom.']
    var target = quiz.done ? (quiz.of || 3) : (quiz.question || 1) - (quiz.verdict ? 0 : 1)
    if (target > 0) {
      var typeInto = function (field, text) {
        var setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
        setter.call(field, text)
        field.dispatchEvent(new Event('input', { bubbles: true }))
      }
      var answered = 0
      var step = function () {
        var card = document.querySelector('[data-testid="nr-card"][data-kind="quiz"]')
        if (!card) return window.setTimeout(step, 100)
        var field = card.querySelector('textarea')
        var next = card.querySelector('[data-testid="nr-quiz-action"][data-action="next"]')
        if (answered < target && field && !field.disabled && !card.querySelector('[data-testid="nr-quiz-verdict"]')) {
          typeInto(field, answers[answered] || answers[0])
          answered++
          window.setTimeout(function () {
            var send = card.querySelector('[data-button="send"]')
            if (send) send.click()
            window.setTimeout(step, 150)
          }, 50)
          return
        }
        if (answered < target && next) { next.click(); return window.setTimeout(step, 150) }
        if (answered < target) return window.setTimeout(step, 100)
      }
      window.setTimeout(step, 100)
    }
  }
})()
