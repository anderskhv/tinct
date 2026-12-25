/*
 * The state page's harness (docs/design/reader-redesign/build/STATE-PAGE.md § 1–4).
 *
 * serve.mjs (and the dev server) put this script, inline, first in <head> of /reader?state=<id>, after
 * window.__tinctFixture. It runs before the reader's boot script and bundle. It reads the fixture, replaces
 * storage, the network, media, the clock and a few device APIs, fills storage from the fixture, lets the
 * reader boot and marks the page ready (data-state-ready="true") or failed (data-state-error).
 *
 * The reader never reads the fixture. Everything works from outside: storage, network, media, clock.
 * No request leaves the page: a request with no canned answer is refused like a network error and its URL is
 * recorded in window.__tinctStates.blocked. This file is outside src/ and public/, so it never reaches dist.
 */
(function () {
  'use strict'
  var F = window.__tinctFixture
  if (!F || typeof F !== 'object') return
  var html = document.documentElement
  var R = F.resolved || {}
  var state = F.state || {}
  var S = window.__tinctStates = { fixture: F, blocked: [], positionWrites: [], copied: [], shared: [], printed: 0, opened: [], requests: [], sent: [] }
  var NATIVE = {
    fetch: window.fetch ? window.fetch.bind(window) : null,
    XHR: window.XMLHttpRequest,
    setTimeout: window.setTimeout.bind(window),
    setInterval: window.setInterval.bind(window),
    raf: window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function (cb) { return setTimeout(cb, 16) },
    Date: window.Date,
  }
  function fail(message) {
    if (!html.hasAttribute('data-state-error')) html.setAttribute('data-state-error', String(message).slice(0, 300))
  }
  function clone(value) { return value === undefined ? value : JSON.parse(JSON.stringify(value)) }

  // ---- Address overrides for whole-set runs (STATE-PAGE.md § 3, "Address overrides") ----------------------------
  var address
  try { address = new URL(location.href) } catch (e) { address = null }
  var overrides = address ? address.searchParams : new URLSearchParams('')
  if (overrides.get('theme') && /^(book|light|white|dark)$/.test(overrides.get('theme'))) F.theme = overrides.get('theme')
  if (overrides.get('eink') === '1') state.eink = true
  var textSize = overrides.get('textSize')
  if (Array.isArray(F.problems) && F.problems.length) fail(F.problems[0])

  // ---- The board: not an app screen ---------------------------------------------------------------------------
  if (F.layout === 'board') {
    html.setAttribute('data-state-ready', 'true')
    return
  }

  var LAYOUT = F.layout
  var PHONE = LAYOUT === 'phone' || LAYOUT === 'phone-sideways'
  var BOOK = F.book
  var OWN = typeof BOOK === 'string' && BOOK.indexOf('own:') === 0
  var EDITION = R.edition || F.edition || 'original-en'
  var CHAPTER = R.chapter || 1
  var ACCOUNT = state.account || 'premium'
  var SIGNED_IN = ACCOUNT !== 'guest'
  var USER_ID = '00000000-0000-4000-8000-00000000aa01'
  var TOKEN = 'state-page-token'
  var NOW_ISO = state.now || '2026-12-07T10:00:00Z'
  var NOW = NATIVE.Date.parse(NOW_ISO)
  var SUPABASE = (window.__tinctHarness && window.__tinctHarness.supabase) || ''
  var SUPABASE_HOST = ''
  try { SUPABASE_HOST = SUPABASE ? new URL(SUPABASE).host : '' } catch (e) { SUPABASE_HOST = '' }
  var SESSION_KEY = SUPABASE_HOST ? 'sb-' + SUPABASE_HOST.split('.')[0] + '-auth-token' : 'sb-state-auth-token'
  var ADDED = state.modernWait || state.modernOffer ? 'pd-nr-' + BOOK : null
  var OPEN_BOOK = ADDED || BOOK

  // ---- The clock (§ 4): Date fixed at state.now; timers and animation frames stay real ---------------------------
  ;(function installClock() {
    var RealDate = NATIVE.Date
    function FixedDate() {
      var args = Array.prototype.slice.call(arguments)
      if (!(this instanceof FixedDate)) return new RealDate(NOW).toString()
      if (!args.length) return new RealDate(NOW)
      return new (Function.prototype.bind.apply(RealDate, [null].concat(args)))()
    }
    FixedDate.prototype = RealDate.prototype
    FixedDate.now = function () { return NOW }
    FixedDate.parse = RealDate.parse
    FixedDate.UTC = RealDate.UTC
    try { Object.defineProperty(FixedDate, 'name', { value: 'Date' }) } catch (e) { /* cosmetic */ }
    window.Date = FixedDate
  })()

  // ---- Storage in memory (§ 4) --------------------------------------------------------------------------------
  function memoryStorage() {
    var map = new Map()
    var api = {
      get length() { return map.size },
      key: function (index) { var keys = Array.from(map.keys()); return index >= 0 && index < keys.length ? keys[index] : null },
      getItem: function (key) { key = String(key); return map.has(key) ? map.get(key) : null },
      setItem: function (key, value) { map.set(String(key), String(value)) },
      removeItem: function (key) { map.delete(String(key)) },
      clear: function () { map.clear() },
    }
    return new Proxy(api, {
      get: function (target, prop) {
        if (prop in target) { var value = target[prop]; return typeof value === 'function' ? value.bind(target) : value }
        return typeof prop === 'string' && map.has(prop) ? map.get(prop) : undefined
      },
      set: function (target, prop, value) { if (prop in target) return false; map.set(String(prop), String(value)); return true },
      deleteProperty: function (target, prop) { map.delete(String(prop)); return true },
      has: function (target, prop) { return prop in target || map.has(String(prop)) },
      ownKeys: function () { return Array.from(map.keys()) },
      getOwnPropertyDescriptor: function (target, prop) {
        return map.has(String(prop)) ? { value: map.get(String(prop)), writable: true, enumerable: true, configurable: true } : undefined
      },
    })
  }
  var local = memoryStorage()
  var session = memoryStorage()
  try {
    Object.defineProperty(window, 'localStorage', { value: local, configurable: true })
    Object.defineProperty(window, 'sessionStorage', { value: session, configurable: true })
  } catch (e) {
    fail('storage could not be replaced')
    return
  }
  try {
    if (window.indexedDB) {
      window.indexedDB.deleteDatabase('tinct-addbook')
      window.indexedDB.deleteDatabase('tinct-addbook-covers')
    }
  } catch (e) { /* no IndexedDB */ }

  // ---- Fill storage from the fixture (§ 3) ---------------------------------------------------------------------
  function setJson(store, key, value) { store.setItem(key, JSON.stringify(value)) }
  var DEVICE = 'state-page-device'
  local.setItem('tinct-lab-device-id', DEVICE)
  local.setItem('tinct:new-reader', state.newReader === false ? '0' : '1')

  // Who is reading: a fake Supabase session (as app/scripts/check-follow-request-t-dot.mjs makes one).
  var USER = { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'state-page@test.tinct.app', email_confirmed_at: '2026-01-01T00:00:00Z',
    app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: { full_name: 'State Page' }, created_at: '2026-01-01T00:00:00Z', updated_at: NOW_ISO }
  function sessionObject() {
    var expires = Math.floor(NOW / 1000) + 360000
    return { access_token: TOKEN, refresh_token: 'state-page-refresh', token_type: 'bearer', expires_in: 360000, expires_at: expires, user: USER }
  }
  if (SIGNED_IN) setJson(local, SESSION_KEY, sessionObject())

  // Preferences (labPrefs.ts): a flat (V1) record, which the reader reads into both of its profiles.
  var prefs = {}
  var theme = F.theme || 'book'
  if (theme === 'white') { prefs.theme = 'light'; prefs.paper = 'white' } else prefs.theme = theme
  prefs.primaryEdition = EDITION || 'original-en'
  if (state.compareWith) { prefs.compareEdition = state.compareWith; prefs.compareOpen = LAYOUT === 'compare'; prefs.compareChosen = true }
  var p = state.prefs || {}
  for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) prefs[k] = p[k]
  if (p.fontSize !== undefined) prefs.fontSizeExplicit = true
  if (textSize === 'smallest') { prefs.fontSize = 0.8; prefs.fontSizeExplicit = true }
  if (textSize === 'largest') { prefs.fontSize = 2.2; prefs.fontSizeExplicit = true }
  if (!state.firstVisit) {
    prefs.seenOnce = { 'intro:device': true }
    prefs.seenOnce['intro:account:' + USER_ID] = true
    local.setItem('tinct:selection-actions-used', '1')
  }
  setJson(local, 'tinct-lab-prefs', prefs)
  if (state.eink) local.setItem('tinct:display-profile', 'eink')
  if (state.progressMode) { var mode = {}; mode[OPEN_BOOK] = state.progressMode; setJson(local, 'tinct:reader-progress-mode', mode) }
  if (typeof state.guestAiActions === 'number') local.setItem('tinct:lab-ai-actions', String(state.guestAiActions))

  // The place: the library's hand-off (labReaderHandoff.ts), as app/scripts/check-reader-panels.mjs writes it.
  var place = state.place || {}
  var firstOpening = Boolean(place.front) || (!state.place && Array.isArray(state.steps) && state.steps.length && state.steps[0].do === 'wait' && /nr-title-page/.test(state.steps[0].for || ''))
  if (!OWN && !state.link && !state.freeMode) {
    var handoff = { kind: 'open-reader', bookId: OPEN_BOOK, primaryEditionKey: EDITION }
    if (firstOpening) handoff.firstOpening = true
    else handoff.savedPlace = { bookId: OPEN_BOOK, chapterNumber: CHAPTER, paragraphIndex: place.paragraph || 0, wordIndex: place.word || 0, page: place.page || 0 }
    setJson(session, 'tinct:lab-reader-handoff', handoff)
  }

  // The position record (labPosition.ts): this device's place, finished chapters, other books begun.
  function bookPlace(bookId, chapterNumber, paragraphIndex, at, device) {
    return { bookId: bookId, headerBook: bookId, chapterNumber: chapterNumber, sequentialChapter: chapterNumber, paragraphIndex: paragraphIndex || 0, wordIndex: 0,
      pageIndex: 0, primaryEditionKey: bookId === OPEN_BOOK ? EDITION : 'original-en', readerMode: 'read', updatedAt: at, deviceId: device, rev: 1 }
  }
  var cloud = state.cloudPlace
  var cloudAt = cloud && cloud.at ? NATIVE.Date.parse(cloud.at) : NOW
  var deviceAt = cloud ? cloudAt - 86400000 : NOW - 60000
  var positionState = { books: {}, finished: {}, owner: SIGNED_IN ? USER_ID : null, hidden: {}, lastSettledBookId: null, lastSettledAt: 0, updatedAt: deviceAt, deviceId: DEVICE }
  var wantsRecord = Boolean(cloud || state.finished || R.otherBooks)
  // The Bible's places are kept per biblical book (labPosition.ts placeFromChapterRef): the key is biblicalBookId of
  // the chapter's title ("Psalms 23" -> "psalms"), chapterNumber the chapter within that book, sequentialChapter the
  // edition's chapter. A fixture names a Bible chapter by that title.
  function biblicalPin(title, sequentialChapter, paragraphIndex, at, device) {
    var match = OPEN_BOOK === 'bible' && typeof title === 'string' && title.trim().match(/^(.*\S)\s+(\d+)$/)
    if (!match) return null
    var id = match[1].toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    var pin = bookPlace(id, Number(match[2]), paragraphIndex, at, device)
    pin.headerBook = match[1]
    pin.sequentialChapter = sequentialChapter
    pin.primaryEditionKey = EDITION
    return pin
  }
  if (cloud && !OWN) {
    var devicePin = biblicalPin(F.chapter, CHAPTER, place.paragraph || 0, deviceAt, DEVICE)
    var deviceKey = devicePin ? devicePin.bookId : OPEN_BOOK
    positionState.books[deviceKey] = devicePin || bookPlace(OPEN_BOOK, CHAPTER, place.paragraph || 0, deviceAt, DEVICE)
    positionState.lastSettledBookId = deviceKey
    positionState.lastSettledAt = deviceAt
  }
  if (Array.isArray(state.finished)) {
    var done = []
    state.finished.forEach(function (entry) {
      if (Array.isArray(entry)) { for (var n = entry[0]; n <= entry[1]; n++) done.push(n) } else done.push(entry)
    })
    positionState.finished[OPEN_BOOK] = done.sort(function (a, b) { return a - b })
  }
  ;(R.otherBooks || []).forEach(function (other, index) {
    if (other.book.indexOf('own:') === 0) return
    positionState.books[other.book] = bookPlace(other.book, other.chapterNumber || 1, other.paragraph || 0, NOW - 3600000 * (index + 2), DEVICE)
  })
  if (wantsRecord) setJson(local, 'tinct-lab-position', positionState)

  // Highlights and notes (labHighlights.ts) and saved AI cards (labChatHistory.ts), from the fixture's marks.
  var marks = R.marks || []
  var highlights = []
  var cards = []
  marks.forEach(function (mark, index) {
    var chapterNumber = mark.chapter || CHAPTER
    var range = mark.words || { fromWord: 0, toWord: 1 }
    var at = NOW - 3600000 + index * 1000
    if (mark.kind === 'highlight' || mark.kind === 'note') {
      var row = { id: mark.id, bookId: OPEN_BOOK, editionKey: mark.edition || EDITION, chapterNumber: chapterNumber, paragraphIndex: mark.paragraph,
        fromWord: range.fromWord, endParagraphIndex: mark.toParagraph !== undefined ? mark.toParagraph : mark.paragraph, toWord: range.toWord,
        color: mark.color || 'gold', text: mark.anchor, updatedAt: at }
      if (mark.kind === 'note') row.note = mark.note || ''
      highlights.push(row)
    } else if (mark.kind === 'ai') {
      var anchor = { editionKey: mark.edition || EDITION, chapterNumber: chapterNumber, paragraphIndex: mark.paragraph, fromWord: range.fromWord,
        endParagraphIndex: mark.toParagraph !== undefined ? mark.toParagraph : mark.paragraph, toWord: range.toWord }
      var messages = [{ id: mark.id + '-q', role: 'user', content: mark.anchor, timestamp: at, bookId: OPEN_BOOK, chapterNumber: chapterNumber, paragraphIndex: mark.paragraph }]
      if (mark.answer) messages.push({ id: mark.id + '-a', role: 'assistant', content: mark.answer, timestamp: at + 500, bookId: OPEN_BOOK, chapterNumber: chapterNumber, paragraphIndex: mark.paragraph, isComplete: true })
      cards.push({ id: 'mc_' + mark.id, bookId: OPEN_BOOK, chapterNumber: chapterNumber, paragraphIndex: mark.paragraph, startTimestamp: at, endTimestamp: at + 500,
        messages: messages, preview: mark.anchor, card: { id: mark.id, kind: mark.ai, chapterNumber: chapterNumber, anchor: anchor, text: mark.anchor, at: at, u: at } })
    }
  })
  if (highlights.length) setJson(local, 'tinct-lab-highlights', highlights)
  if (cards.length) setJson(local, 'tinct:chat-history:' + OPEN_BOOK, cards)

  // A guest who read here before (labSavePlace.ts, readingMemory/deviceStore.ts).
  if (state.lastReadAt) {
    var last = NATIVE.Date.parse(state.lastReadAt)
    setJson(local, 'tinct:reading-memory', { version: 1, sessions: [{ id: 'state-page-session', bookId: OPEN_BOOK, startedAt: last, lastActiveAt: last, chapterNumber: CHAPTER }] })
    setJson(local, 'tinct:lab-save-place', { returnDay: state.lastReadAt.slice(0, 10) })
  }

  // ---- The address (§ 3, "Layouts") ---------------------------------------------------------------------------
  if (address) {
    var params = address.searchParams
    params.set('sharedReader', '1')
    // `layoutChoice` (§ 3, "Address overrides"): a desktop fixture opened with no `view=` link, as a reader who never
    // chose a layout (`none`) or who stored one for the book. The reader then decides the layout itself.
    var CHOICE = overrides.get('layoutChoice')
    var CHOSEN = /^(none|margin|two-page|compare)$/.test(CHOICE || '') && (LAYOUT === 'spread' || LAYOUT === 'margin' || LAYOUT === 'compare')
    if (CHOSEN) {
      params.set('layout', 'desktop')
      if (CHOICE !== 'none') setJson(local, 'tinct:reader-desktop-layout', (function () { var stored = {}; stored[OPEN_BOOK] = CHOICE; return stored })())
    }
    else if (LAYOUT === 'spread' || LAYOUT === 'one-pane' || LAYOUT === 'tablet-flat') { params.set('layout', 'desktop'); params.set('view', 'two-page') }
    else if (LAYOUT === 'margin') { params.set('layout', 'desktop'); params.set('view', 'margin') }
    else if (LAYOUT === 'compare') { params.set('layout', 'desktop'); params.set('view', 'compare') }
    else if (LAYOUT === 'tablet-upright') params.set('layout', 'desktop')
    else if (PHONE) params.set('layout', 'phone')
    if (state.freeMode) { params.set('book', BOOK); params.set('mode', 'free'); if (F.edition) params.set('edition', F.edition) }
    var hash = address.hash
    if (state.link && state.link.scene) {
      params.set('book', BOOK); params.set('chapter', String(CHAPTER)); params.set('edition', EDITION)
      hash = '#scene=' + state.link.scene + '&sel=' + state.link.sel
    }
    if (state.link && state.link.share) {
      params.set('book', BOOK); params.set('chapter', String(CHAPTER)); params.set('paragraph', String(state.link.share.paragraph)); params.set('share', 'share22')
    }
    try { history.replaceState(history.state, '', address.pathname + '?' + params.toString() + hash) } catch (e) { fail('the address could not be set') }
  }

  // ---- Display pin (§ 2, "The display pin") and safe area ----------------------------------------------------------
  if (state.pagination) window.__nrDisplayPin = clone(state.pagination)
  var safeTop = typeof state.safeAreaTop === 'number' ? state.safeAreaTop : LAYOUT === 'phone' ? 50 : 0
  html.style.setProperty('--nr-safe-top', safeTop + 'px')
  if (!state.hyphenation) {
    var hyph = document.createElement('style')
    hyph.setAttribute('data-state-page', 'hyphenation')
    // Slide copies are inert and deliberately stripped of test ids. Apply
    // this fixture's typography to both sides of the page turn as well.
    hyph.textContent = ':is([data-testid="nr-text"], .nr-slide-page .lab-hearing-stage), :is([data-testid="nr-text"], .nr-slide-page .lab-hearing-stage) * { -webkit-hyphens: manual !important; hyphens: manual !important; }'
    document.head.appendChild(hyph)
  }
  // The frames draw the margin reader on a flat desk under even light. Since 24 Dec 2026 the desk has a pool of light
  // and the paper curves away at its sides (delight/scrollMode.css; ERRATA.md). The state page puts the light out, so
  // the frames go on holding everything else there to the pixel; check-new-reader-scroll-design.mjs holds the light (`lit=1`).
  var unlit = document.createElement('style')
  unlit.setAttribute('data-state-page', 'unlit')
  unlit.textContent = '.lab[data-nr-layout="margin"][data-nr-scroll="1"] { --nr-desk-light: var(--nr-room-margin) !important; --nr-lit-left: .20 !important; --nr-lit-right: 0 !important; --nr-lit-curve: 0 !important; }'
    + ' .lab[data-nr-layout="margin"][data-nr-scroll="1"][data-theme="dark"] { --nr-lit-left: .42 !important; }'
  if (overrides.get('lit') !== '1') document.head.appendChild(unlit)
  // The old reader's desktop dock is a composited layer (a backdrop blur, moved by a transform); Chromium rasters it
  // a little differently from one take to the next under load, and the right edge of its ▶ moved by a few levels in
  // some takes of O09 (the old-reader baseline, COMPARE.md § 8). The state page draws the old dock flat, in the same
  // place, so every take is the same; the reader itself is unchanged.
  // The dock also changes for a moment after it mounts (the ▶ turns to ❚❚, the progress line learns the duration).
  // Whether Chromium had rastered the dock before those changes or after depends on the machine's load, and a change
  // painted over an earlier raster draws the ▶'s rounded edge a few levels apart. So once the dock has been still for
  // 250 ms the state page repaints all of it (a transparent outline, toggled): the last raster is always the same.
  if (state.newReader === false && state.audio) {
    var dock = document.createElement('style')
    dock.setAttribute('data-state-page', 'old-dock')
    dock.textContent = '.lab-desktop-audio-dock { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; }'
      + ' .lab[data-chrome-version="v2"][data-desktop-paging="true"] .lab-desktop-audio-dock { transform: none !important; left: calc(50% - min(290px, 50% - 40px)) !important; }'
      + ' .lab-desktop-audio-dock[data-state-repaint="1"] { outline: 1px solid transparent !important; }'
      + ' .lab-desktop-audio-dock[data-state-repaint="2"] { outline: 2px solid transparent !important; }'
    document.head.appendChild(dock)
    var dockStill = 0
    var repaintDock = function () {
      var node = document.querySelector('.lab-desktop-audio-dock')
      if (node) node.setAttribute('data-state-repaint', node.getAttribute('data-state-repaint') === '1' ? '2' : '1')
    }
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i]
        if (m.type === 'attributes' && m.attributeName === 'data-state-repaint') continue
        var el = m.target.nodeType === 1 ? m.target : m.target.parentElement
        var hit = el && el.closest && el.closest('.lab-desktop-audio-dock')
        if (!hit && m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length && !hit; j++) {
            var added = m.addedNodes[j]
            hit = added.nodeType === 1 && (added.matches('.lab-desktop-audio-dock') || added.querySelector('.lab-desktop-audio-dock'))
          }
        }
        if (hit) { clearTimeout(dockStill); dockStill = setTimeout(repaintDock, 250); return }
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
  }

  // ---- Network (§ 4): one router for fetch, XMLHttpRequest, beacons and sockets -------------------------------------
  var OFFLINE = state.network === 'offline'
  var ROUTES = state.routes || {}
  function routeRule(pathname) {
    if (Object.prototype.hasOwnProperty.call(ROUTES, pathname)) return ROUTES[pathname]
    for (var key in ROUTES) if (key.charAt(key.length - 1) === '/' && pathname.indexOf(key) === 0) return ROUTES[key]
    return undefined
  }
  function json(status, body, headers) {
    var h = { 'content-type': 'application/json' }
    for (var k in headers || {}) h[k] = headers[k]
    return { status: status, headers: h, body: body === undefined ? '' : JSON.stringify(body) }
  }
  function empty(status) { return { status: status || 204, headers: {}, body: '' } }
  var NEVER = { never: true }
  var REFUSED = { refused: true }

  function sse(text, kind) {
    var lines = []
    ;((R.aiStatus || (state.ai && state.ai.status)) || []).forEach(function (line) {
      lines.push('event: status\ndata: ' + JSON.stringify({ type: 'tinct_status', text: line }) + '\n\n')
    })
    lines.push('data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: text } }) + '\n\n')
    lines.push('data: {"type":"message_stop"}\n\n')
    return { status: 200, headers: { 'content-type': 'text/event-stream' }, body: lines.join('') }
  }
  function aiText(kind) {
    var canned = R.ai
    if (canned && typeof canned.text === 'string') return canned.text
    if (canned && typeof canned.answer === 'string') return canned.answer
    return 'A short answer from the state page.'
  }
  function aiAnswer(path, body) {
    var ai = state.ai
    if (!ai) return sse(aiText('default'))
    if (ai.mode === 'waiting') return NEVER
    if (ai.mode === 'error') {
      if (ai.error === 'offline') return REFUSED
      if (ai.error === 'allowance') return json(402, { error: 'allowance_used', code: 'allowance_used' })
      if (ai.error === 'guest-limit') return json(429, { error: 'guest_limit', code: 'guest_limit' })
      if (ai.error === 'busy') return { status: 200, headers: { 'content-type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ type: 'error', error: { type: 'rate_limit_error', message: 'busy' } }) + '\n\n' }
      if (ai.error === 'overloaded') return { status: 200, headers: { 'content-type': 'text/event-stream' }, body: 'data: ' + JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'overloaded' } }) + '\n\n' }
      return json(500, { error: 'server' })
    }
    var text = aiText(ai.kind)
    if (ai.mode === 'streaming') return { stream: true, text: text.slice(0, ai.chars || 0) }
    if (ai.mode === 'interrupted') return { stream: true, text: text.slice(0, ai.chars || 0), thenFail: true }
    return sse(text)
  }

  function profileRow() {
    var premium = ACCOUNT === 'premium'
    return { id: USER_ID, email: USER.email, display_name: 'State Page', subscription_status: premium ? 'active' : null,
      subscription_period_end: premium ? '2027-12-07T00:00:00Z' : null, lifetime: false, created_at: '2026-01-01T00:00:00Z' }
  }

  function supabaseAnswer(url, method, body, headers) {
    var p = url.pathname
    if (p === '/auth/v1/user') return SIGNED_IN ? json(200, USER) : json(401, { message: 'not signed in' })
    if (p === '/auth/v1/token') return SIGNED_IN ? json(200, sessionObject()) : json(400, { error: 'invalid_grant' })
    if (p === '/auth/v1/logout') return empty(204)
    if (p.indexOf('/auth/v1/') === 0) return json(200, {})
    if (p === '/rest/v1/rpc/commit_user_data') {
      var rule = routeRule(p)
      if (rule !== undefined) return ruleAnswer(rule)
      var b = {}
      try { b = JSON.parse(body || '{}') } catch (e) { b = {} }
      var rev = (typeof b.p_expected_rev === 'number' ? b.p_expected_rev : 0) + 1
      return json(200, [{ key: b.p_key, value: b.p_value === undefined ? null : b.p_value, rev: rev, updated_at: NOW_ISO, applied: true, conflict: false }])
    }
    if (p.indexOf('/rest/v1/rpc/') === 0) return json(200, null)
    if (p === '/rest/v1/profiles') {
      var single = /vnd\.pgrst\.object/.test(String(headers.accept || headers.Accept || ''))
      if (!SIGNED_IN) return single ? json(406, { code: 'PGRST116', message: 'no rows' }) : json(200, [])
      return json(200, single ? profileRow() : [profileRow()])
    }
    if (p.indexOf('/rest/v1/') === 0) {
      if (method !== 'GET' && method !== 'HEAD') return json(201, [])
      var one = /vnd\.pgrst\.object/.test(String(headers.accept || headers.Accept || ''))
      return one ? json(406, { code: 'PGRST116', message: 'no rows' }) : json(200, [], { 'content-range': '*/0' })
    }
    if (p.indexOf('/storage/v1/') === 0) return json(404, { error: 'not found' })
    if (p.indexOf('/functions/v1/') === 0) return json(404, { error: 'not found' })
    return undefined
  }

  function ruleAnswer(rule) {
    if (rule === 'hang') return NEVER
    if (rule === 'offline') return REFUSED
    if (typeof rule === 'number') return json(rule, { error: 'state page: route fails with ' + rule })
    return undefined
  }

  function cloudPosition() {
    if (!cloud || !SIGNED_IN) return json(200, null)
    var chapterNumber = R.cloudChapter || (typeof cloud.chapter === 'number' ? cloud.chapter : CHAPTER)
    var record = { books: {}, finished: positionState.finished, owner: USER_ID, hidden: {}, lastSettledBookId: OPEN_BOOK, lastSettledAt: cloudAt, updatedAt: cloudAt, deviceId: 'state-page-' + (cloud.device || 'phone') }
    record.books[OPEN_BOOK] = bookPlace(OPEN_BOOK, chapterNumber, cloud.paragraph || 0, cloudAt, record.deviceId)
    // The Bible's places are kept per biblical book (see biblicalPin); a record keyed "bible" is one production never
    // sends, and the reader found no account place in it (F047).
    var cloudPin = biblicalPin(cloud.chapter, chapterNumber, cloud.paragraph || 0, cloudAt, record.deviceId)
    if (cloudPin) {
      record.books = {}
      record.books[cloudPin.bookId] = cloudPin
      record.lastSettledBookId = cloudPin.bookId
    }
    return json(200, record)
  }

  // Word timings (§ 4): every word of the chapter (title, then each paragraph) the same length, the list shifted so
  // the word at state.audio.at starts at state.audio.time. Each paragraph is one clip of canned silence.
  var timeline = (function () {
    var audio = state.audio
    var words = R.audioWords
    if (!audio || !words) return null
    var all = []
    words.title.forEach(function (w, i) { all.push({ paragraph: -1, word: i, text: w }) })
    words.paragraphs.forEach(function (list, p) { list.forEach(function (w, i) { all.push({ paragraph: p, word: i, text: w }) }) })
    if (!all.length) return null
    var duration = typeof audio.duration === 'number' ? audio.duration : 60
    var length = duration / all.length
    var shift = 0
    if (audio.at) {
      var at = audio.at
      var index = -1
      for (var i = 0; i < all.length; i++) {
        if (at.title ? all[i].paragraph === -1 && all[i].word === at.word : all[i].paragraph === at.paragraph && all[i].word === at.word) { index = i; break }
      }
      if (index >= 0) shift = (typeof audio.time === 'number' ? audio.time : 0) - index * length
    }
    all.forEach(function (w, i) { w.start = Math.max(0, i * length + shift); w.end = Math.max(w.start, (i + 1) * length + shift) })
    return { all: all, length: length }
  })()
  function paragraphClip(index, textHash) {
    var words = timeline ? timeline.all.filter(function (w) { return w.paragraph === index }) : []
    var start = words.length ? words[0].start : 0
    var end = words.length ? words[words.length - 1].end : 1
    var groups = R.audioWords && R.audioWords.groups && R.audioWords.groups[index] ? R.audioWords.groups[index] : [[0, words.length]]
    var chunks = groups.map(function (group, i) {
      var part = words.slice(group[0], group[1])
      var from = part.length ? part[0].start : start
      var to = part.length ? part[part.length - 1].end : from
      return { index: i, wordFrom: group[0], wordTo: group[1], ready: true, hash: 'state-page-' + index + '-' + i, url: '/__state/audio/silence.wav',
        duration: Math.max(0.05, to - from), words: part.map(function (w) { return { text: w.text, start: w.start - from, end: w.end - from } }) }
    })
    var local = words.map(function (w) { return { text: w.text, start: w.start - start, end: w.end - start } })
    return { paragraph: index, status: 'ready', textHash: textHash || '', chunkCount: chunks.length, readyChunks: chunks.length, chunks: chunks,
      duration: Math.max(0.05, end - start), words: local, timingsUsable: true, source: 'cache' }
  }
  function narrationAnswer(body) {
    var request = {}
    try { request = JSON.parse(body || '{}') } catch (e) { request = {} }
    var paragraphs = Array.isArray(request.paragraphs) ? request.paragraphs : []
    return json(200, { paragraphs: paragraphs.map(function (p) { return paragraphClip(p.index, p.textHash) }) })
  }

  // ---- Slice add-ons (harness.d/<slice>.js, put in the page after this file) -----------------------------------
  // Each slice adds its own canned routes and after-boot steps in its own file, so slices built side by side never
  // edit the same lines here. A route handler gets { url, method, body, headers } and returns an answer
  // (json(...), empty(...), H.NEVER, H.REFUSED, 'pass') or undefined to leave the request to the routes below.
  var H = window.__tinctStateHarness = {
    fixture: F, state: state, resolved: R, states: S, routes: [], json: json, empty: empty, NEVER: NEVER, REFUSED: REFUSED,
    route: function (handler) { H.routes.push(handler) },
  }

  /** The canned answer for a request, or undefined when there is none (the request is then refused). */
  function answer(url, method, body, headers) {
    for (var a = 0; a < H.routes.length; a++) {
      var added = H.routes[a]({ url: url, method: method, body: body, headers: headers })
      if (added !== undefined) return added
    }
    var p = url.pathname
    var sameOrigin = url.origin === location.origin
    if (!sameOrigin) {
      if (SUPABASE_HOST && url.host === SUPABASE_HOST) {
        if (OFFLINE) return REFUSED
        return supabaseAnswer(url, method, body, headers)
      }
      return undefined
    }
    if (p.indexOf('/__state/') === 0) return 'pass'
    var rule = routeRule(p)
    if (rule !== undefined) return ruleAnswer(rule)
    // Offline, the app's own files (book text, covers, the library's data) still come, as the reader's offline
    // copy serves them on a device; every route, Supabase and every other host fails as a network error.
    if (p.indexOf('/api/') !== 0 && p.indexOf('/auth/') !== 0) return 'pass'
    if (OFFLINE) return REFUSED
    // ---- /api/ ----
    if (p === '/api/lab-position') {
      if (method === 'GET') {
        if (cloud && cloud.delay === 'hang') return NEVER
        var answerNow = cloudPosition()
        if (cloud && typeof cloud.delay === 'number' && cloud.delay > 0) answerNow.delay = cloud.delay
        return answerNow
      }
      try { S.positionWrites.push(JSON.parse(body || 'null')) } catch (e) { S.positionWrites.push(body) }
      return empty(204)
    }
    if (p === '/api/profile') return SIGNED_IN ? json(200, { enabled: true, available: true, profile: null }) : json(401, { error: 'Authentication required' })
    if (p.indexOf('/api/profile/') === 0 || p.indexOf('/api/profiles/') === 0) return json(404, { error: 'not found' })
    if (p === '/api/subscription-info') {
      if (!SIGNED_IN) return json(401, { error: 'Authentication required' })
      var pr = profileRow()
      return json(200, { subscription_status: pr.subscription_status, subscription_period_end: pr.subscription_period_end, lifetime: false, intervals: ['month', 'year'] })
    }
    if (p === '/api/ai-allowance') {
      var a = state.allowance || { usedFraction: 0.2, state: 'ok', hasTopUp: false }
      return json(200, { usedFraction: a.usedFraction, monthUsedFraction: a.usedFraction, topUpLeftFraction: a.hasTopUp ? 0.5 : null, state: a.state,
        resetsAt: a.resetsAt || '2027-01-01T00:00:00Z', hasTopUp: Boolean(a.hasTopUp), hasAllowance: ACCOUNT !== 'guest', topUps: ['chat_pack_200', 'top_up_10'] })
    }
    // An add-on may list the reader's own books on the account (H.accountBooks; the S7 add-on lists its own PDF).
    if (p === '/api/user-books' || p.indexOf('/api/user-books/') === 0) return json(200, p === '/api/user-books/places' ? { places: [] } : { books: p === '/api/user-books' && H.accountBooks ? H.accountBooks : [] })
    if (p === '/api/edition-patches') return json(200, [])
    if (ADDED && p === '/api/public-books/' + ADDED) return json(200, R.added ? { book: R.added.record, entry: R.added.entry } : { book: addedRecord() })
    if (ADDED && p === '/api/public-books/' + ADDED + '/modern-en') return json(200, modernStatus())
    if (ADDED && p === '/api/public-books/' + ADDED + '/modern-en/priority') return json(200, modernStatus())
    if (p === '/api/public-books') return json(200, { books: [] })
    if (/^\/api\/public-books\/[^/]+\/modern-en$/.test(p)) return json(200, { state: 'complete', chapters: {}, offer: null })
    if (p.indexOf('/api/public-books/') === 0) return json(404, { error: 'not found' })
    if (p.indexOf('/api/social/') === 0) {
      var n = state.followRequests || 0
      var requests = []
      for (var i = 0; i < n; i++) requests.push({ handle: 'reader' + (i + 1), name: 'Reader ' + (i + 1), link: 'tinct.app/@reader' + (i + 1), picture: { src: null, pos: '50% 50%', cover: false, private: false, initial: 'R' }, relation: 'follower', book: null, seen: false })
      if (method !== 'GET') return json(200, { ok: true })
      return json(200, { followingYou: requests, alsoReading: [], requests: requests, blocked: [], link: 'tinct.app/@statepage', everyoneOpen: false })
    }
    if (/^\/api\/(lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap)$/.test(p)) return aiAnswer(p, body)
    if (p === '/api/lab-chat-history') return json(200, R.chat || { conversations: [] })
    if (p === '/api/narration/voices') return json(200, { enabled: true, voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }, { key: 'orion', label: 'Orion', persona: 'male' }, { key: 'eve', label: 'Eve', persona: 'female' }] })
    if (/^\/api\/(narration\/ensure|narration\/listen|narration\/own\/ensure|audio-manifest)$/.test(p)) {
      var audio = state.audio || {}
      if (audio.status === 'error' && audio.unavailable) return json(200, { ok: false, status: 'unavailable', reason: audio.unavailable })
      if (audio.status === 'error' && audio.error && !audio.at) return json(audio.error === 'budget_exhausted' ? 429 : 500, { error: audio.error, code: audio.error })
      if (p === '/api/audio-manifest') return json(404, { error: 'not found' })
      return narrationAnswer(body)
    }
    if (p === '/api/audio-file') return 'silence'
    if (/^\/api\/(lab-voice-session|voice-session|lab-voice-relay)$/.test(p)) {
      if (state.talk && state.talk.status === 'trial-ended') return json(429, { error: 'trial_ended', code: 'trial_ended' })
      return json(200, { ok: true, url: 'wss://state-page.invalid/voice', token: 'state-page-voice', expiresAt: NOW + 600000 })
    }
    if (p === '/api/dictation') return json(200, { text: '' })
    if (p === '/api/reading-time' || p === '/api/reading-time/status') return json(200, { rows: state.readingTime || [], enabled: true })
    if (p.indexOf('/api/reading-time/') === 0) return empty(204)
    if (p.indexOf('/api/share/') === 0 && method === 'GET') {
      if (!state.link || !state.link.share) return json(404, { error: 'not found' })
      var share = state.link.share
      return json(200, { bookId: BOOK, editionKey: EDITION, chapterNumber: CHAPTER, paragraphIndex: share.paragraph, fromWord: share.fromWord || 0,
        endParagraphIndex: share.paragraph, toWord: share.toWord || 1, text: share.anchor })
    }
    if (p === '/api/share') return json(200, { id: 'share22', url: location.origin + '/q/share22' })
    if (p === '/api/events' || p === '/api/events/batch') return empty(204)
    if (p === '/api/create-checkout' || p === '/api/create-portal') { S.opened.push(p); return json(200, { url: 'https://checkout.state-page.invalid/session' }) }
    if (p === '/api/recap-preparation') return SIGNED_IN ? json(200, { ok: true, route: 'state-page', summaries: [] }) : json(401, { error: 'Unauthorized' })
    if (p === '/api/voice-usage') return json(200, { usedSeconds: 0, limitSeconds: 600 })
    if (p === '/api/auth/google/config') return json(200, { enabled: false })
    return undefined
  }

  function addedRecord() {
    var meta = { 'moby-dick': ['Moby-Dick', 'Herman Melville', 1851], 'great-expectations': ['Great Expectations', 'Charles Dickens', 1861] }[BOOK] || [BOOK, '', 1900]
    var editions = [{ key: 'original-en', language: 'en', style: 'original', label: 'Original (' + meta[2] + ')', year: meta[2], aligned: !state.modernOffer, hasAudio: false }]
    if (state.modernWait) editions.push({ key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: false })
    return { id: ADDED, title: meta[0], author: meta[1], year: meta[2], editions: editions }
  }
  function modernStatus() {
    if (state.modernOffer) return { state: 'none', chapters: {}, offer: { tier: 1, cents: state.modernOffer.cents } }
    var w = state.modernWait
    var chapters = {}
    chapters[CHAPTER] = 'preparing'
    var live = w.done === w.total ? [[0, w.total]] : [[w.total - w.done, w.total]]
    var seconds = null
    if (w.estimate) {
      if (/^Under a minute/.test(w.estimate)) seconds = 30
      else if (/^About a minute/.test(w.estimate)) seconds = 60
      else { var m = /^About (\d+) minutes/.exec(w.estimate); seconds = m ? 60 * Number(m[1]) : null }
    }
    var progress = { chapters: {}, wordsPerMinute: 1 }
    progress.chapters[CHAPTER] = { done: w.done, total: w.total, ranges: live, startsIn: w.estimate ? 0 : null, eta: seconds }
    return { state: 'paid', chapters: chapters, offer: null, progress: progress }
  }

  // An added copy reads the library book's files (§ 3, "A book whose Modern English is sold").
  function rewritePath(url) {
    if (!ADDED) return url
    var p = url.pathname
    if ((p.indexOf('/data/') === 0 || p.indexOf('/covers/') === 0) && p.indexOf(ADDED) >= 0) {
      var copy = new URL(url.href)
      copy.pathname = p.split(ADDED).join(BOOK)
      return copy
    }
    return url
  }
  function addedModernFile(url) {
    return Boolean(ADDED && state.modernWait && url.pathname === '/data/editions/' + ADDED + '-modern-en.json')
  }

  function headersObject(h) {
    var out = {}
    if (!h) return out
    try {
      if (typeof h.forEach === 'function') { h.forEach(function (value, key) { out[String(key).toLowerCase()] = value }); return out }
    } catch (e) { /* fall through */ }
    for (var k in h) out[String(k).toLowerCase()] = h[k]
    return out
  }

  function delay(ms) { return new Promise(function (resolve) { NATIVE.setTimeout(resolve, ms) }) }
  function never(signal) {
    return new Promise(function (_resolve, reject) {
      if (signal) {
        if (signal.aborted) return reject(new DOMException('The operation was aborted.', 'AbortError'))
        signal.addEventListener('abort', function () { reject(new DOMException('The operation was aborted.', 'AbortError')) })
      }
    })
  }
  function blocked(url) {
    S.blocked.push(String(url).slice(0, 300))
    return Promise.reject(new TypeError('Failed to fetch (state page: no canned answer)'))
  }

  function streamResponse(text, thenFail) {
    var encoder = new TextEncoder()
    var body = new ReadableStream({
      start: function (controller) {
        ;((state.ai && state.ai.status) || []).forEach(function (line) {
          controller.enqueue(encoder.encode('event: status\ndata: ' + JSON.stringify({ type: 'tinct_status', text: line }) + '\n\n'))
        })
        if (text) controller.enqueue(encoder.encode('data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: text } }) + '\n\n'))
        if (thenFail) {
          var err = state.ai && state.ai.error
          if (err === 'busy' || err === 'overloaded') {
            controller.enqueue(encoder.encode('data: ' + JSON.stringify({ type: 'error', error: { type: err === 'busy' ? 'rate_limit_error' : 'overloaded_error' } }) + '\n\n'))
            controller.close()
          } else NATIVE.setTimeout(function () { controller.error(new TypeError('network error')) }, 50)
        }
        // A streaming answer holds the stream open.
      },
    })
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })
  }

  function silenceResponse() {
    return NATIVE.fetch('/__state/audio/silence.wav')
  }

  var realFetch = NATIVE.fetch
  function routedFetch(input, init) {
    var request = null
    var urlText = typeof input === 'string' ? input : input && input.url ? input.url : String(input)
    try { if (typeof Request !== 'undefined' && input instanceof Request) request = input } catch (e) { request = null }
    var method = String((init && init.method) || (request && request.method) || 'GET').toUpperCase()
    var url
    try { url = new URL(urlText, location.href) } catch (e) { return blocked(urlText) }
    if (url.protocol === 'data:' || url.protocol === 'blob:') return realFetch(input, init)
    var headers = headersObject((init && init.headers) || (request && request.headers))
    var signal = (init && init.signal) || (request && request.signal) || null
    var bodyPromise = init && init.body !== undefined && init.body !== null ? Promise.resolve(typeof init.body === 'string' ? init.body : '')
      : request && method !== 'GET' && method !== 'HEAD' ? request.clone().text().catch(function () { return '' }) : Promise.resolve('')
    return bodyPromise.then(function (body) {
      S.requests.push(method + ' ' + url.pathname)
      if (method !== 'GET' && method !== 'HEAD' && url.pathname.indexOf('/api/') === 0 && url.pathname !== '/api/lab-position') S.sent.push({ path: url.pathname, body: String(body).slice(0, 2000) })
      var result = answer(url, method, body, headers)
      if (result === undefined) return blocked(url.href)
      if (result === REFUSED) return Promise.reject(new TypeError('Failed to fetch'))
      if (result === NEVER) return never(signal)
      if (result === 'silence') return silenceResponse()
      if (result === 'pass') {
        if (addedModernFile(url)) {
          var library = new URL(url.href)
          library.pathname = '/data/editions/' + BOOK + '-modern-en.json'
          library.search = ''
          return realFetch(library.href).then(function (res) { return res.json() }).then(function (data) {
            var written = {}
            var chapters = {}
            chapters[CHAPTER] = 'preparing'
            var w = state.modernWait
            written[CHAPTER] = w.done === w.total ? [] : [[w.total - w.done, w.total]]
            data.modern = { complete: false, chapters: chapters, written: written }
            return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } })
          })
        }
        var target = rewritePath(url)
        if (target !== url) return realFetch(target.href, init && { method: init.method, headers: init.headers, signal: init.signal })
        return realFetch(input, init)
      }
      if (result.stream) return streamResponse(result.text, result.thenFail)
      var respond = function () { return new Response(result.body, { status: result.status, headers: result.headers }) }
      return result.delay ? delay(result.delay).then(respond) : respond()
    })
  }
  window.fetch = routedFetch

  // XMLHttpRequest: the same router, through fetch.
  function FakeXHR() {
    this.readyState = 0; this.status = 0; this.statusText = ''; this.responseText = ''; this.response = null; this.responseType = ''
    this.onreadystatechange = null; this.onload = null; this.onerror = null; this.onloadend = null; this.ontimeout = null; this.onabort = null
    this._headers = {}; this._listeners = {}; this._responseHeaders = {}; this.withCredentials = false; this.timeout = 0
    this.upload = { addEventListener: function () {}, removeEventListener: function () {} }
  }
  FakeXHR.UNSENT = 0; FakeXHR.OPENED = 1; FakeXHR.HEADERS_RECEIVED = 2; FakeXHR.LOADING = 3; FakeXHR.DONE = 4
  FakeXHR.prototype.open = function (method, url) { this._method = method; this._url = url; this.readyState = 1; this._fire('readystatechange') }
  FakeXHR.prototype.setRequestHeader = function (name, value) { this._headers[name] = value }
  FakeXHR.prototype.getResponseHeader = function (name) { return this._responseHeaders[String(name).toLowerCase()] || null }
  FakeXHR.prototype.getAllResponseHeaders = function () { var out = ''; for (var k in this._responseHeaders) out += k + ': ' + this._responseHeaders[k] + '\r\n'; return out }
  FakeXHR.prototype.overrideMimeType = function () {}
  FakeXHR.prototype.abort = function () { this._aborted = true; this._fire('abort'); this._fire('loadend') }
  FakeXHR.prototype.addEventListener = function (type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn) }
  FakeXHR.prototype.removeEventListener = function (type, fn) { var list = this._listeners[type] || []; var i = list.indexOf(fn); if (i >= 0) list.splice(i, 1) }
  FakeXHR.prototype._fire = function (type) {
    var event = { type: type, target: this, currentTarget: this }
    var handler = this['on' + type]
    if (typeof handler === 'function') handler.call(this, event)
    ;(this._listeners[type] || []).slice().forEach(function (fn) { fn.call(this, event) }, this)
  }
  FakeXHR.prototype.send = function (body) {
    var self = this
    routedFetch(this._url, { method: this._method, headers: this._headers, body: typeof body === 'string' ? body : undefined }).then(function (res) {
      res.headers.forEach(function (value, key) { self._responseHeaders[key] = value })
      self.status = res.status; self.statusText = res.statusText; self.readyState = 2; self._fire('readystatechange')
      var read = self.responseType === 'arraybuffer' ? res.arrayBuffer() : self.responseType === 'blob' ? res.blob() : res.text()
      return read.then(function (data) {
        if (self._aborted) return
        if (self.responseType === 'json') { try { self.response = JSON.parse(data) } catch (e) { self.response = null } }
        else { self.response = data }
        if (typeof data === 'string') self.responseText = data
        self.readyState = 4; self._fire('readystatechange'); self._fire('load'); self._fire('loadend')
      })
    }).catch(function () {
      if (self._aborted) return
      self.readyState = 4; self.status = 0; self._fire('readystatechange'); self._fire('error'); self._fire('loadend')
    })
  }
  window.XMLHttpRequest = FakeXHR

  // Beacons: analytics and reading-time beats are answered here and never sent.
  try { Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: function () { return true } }) } catch (e) { /* none */ }

  // WebSocket and EventSource: Talk's relay is scripted (S4); anything else is refused and recorded.
  function FakeSocket(url) {
    var self = this
    this.url = String(url); this.readyState = 0; this.binaryType = 'blob'; this.bufferedAmount = 0; this.protocol = ''; this.extensions = ''
    this._listeners = {}
    var talk = /voice/.test(this.url) && state.talk
    if (!talk) S.blocked.push(this.url.slice(0, 300))
    NATIVE.setTimeout(function () {
      if (talk && state.talk.status !== 'error') { self.readyState = 1; self._fire('open', {}) }
      else { self.readyState = 3; self._fire('error', {}); self._fire('close', { code: 1006, reason: 'state page', wasClean: false }) }
    }, 0)
  }
  FakeSocket.CONNECTING = 0; FakeSocket.OPEN = 1; FakeSocket.CLOSING = 2; FakeSocket.CLOSED = 3
  FakeSocket.prototype.send = function () {}
  FakeSocket.prototype.close = function () { if (this.readyState === 3) return; this.readyState = 3; this._fire('close', { code: 1000, reason: '', wasClean: true }) }
  FakeSocket.prototype.addEventListener = function (type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn) }
  FakeSocket.prototype.removeEventListener = function (type, fn) { var list = this._listeners[type] || []; var i = list.indexOf(fn); if (i >= 0) list.splice(i, 1) }
  FakeSocket.prototype._fire = function (type, extra) {
    var event = { type: type, target: this, currentTarget: this }
    for (var k in extra || {}) event[k] = extra[k]
    var handler = this['on' + type]
    if (typeof handler === 'function') handler.call(this, event)
    ;(this._listeners[type] || []).slice().forEach(function (fn) { fn.call(this, event) }, this)
  }
  window.WebSocket = FakeSocket
  function FakeEventSource(url) { FakeSocket.call(this, url) }
  FakeEventSource.prototype = Object.create(FakeSocket.prototype)
  window.EventSource = FakeEventSource

  // ---- Media (§ 4): a silent fake clock per element ------------------------------------------------------------
  ;(function installMedia() {
    var audio = state.audio || {}
    var proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype
    if (!proto) return
    var stateOf = function (el) {
      if (!el.__nr) el.__nr = { paused: true, time: typeof audio.time === 'number' ? audio.time : 0, rate: 1, ended: false }
      return el.__nr
    }
    var fire = function (el, type) { try { el.dispatchEvent(new Event(type)) } catch (e) { /* detached */ } }
    var define = function (name, getter, setter) {
      try { Object.defineProperty(proto, name, { configurable: true, get: getter, set: setter }) } catch (e) { /* read-only in this engine */ }
    }
    define('paused', function () { return stateOf(this).paused })
    define('ended', function () { return stateOf(this).ended })
    define('currentTime', function () { return stateOf(this).time }, function (value) { stateOf(this).time = Number(value) || 0; fire(this, 'timeupdate') })
    define('duration', function () { return typeof audio.duration === 'number' ? audio.duration : 60 })
    define('playbackRate', function () { return stateOf(this).rate }, function (value) { stateOf(this).rate = Number(value) || 1; fire(this, 'ratechange') })
    define('readyState', function () { return audio.status === 'loading' ? 0 : 4 })
    define('muted', function () { return true }, function () {})
    define('volume', function () { return 0 }, function () {})
    // The browser's own media events (the canned silence still loads, and reports `loadedmetadata`, `canplay`, … when
    // its file arrives) would reach the reader at a moment no state fixes, and move the clock the reader set: the
    // voice then stood on the first word in some takes and at `time` in others (O09, the old-reader baseline). Only
    // this clock's events, which are not trusted, reach the reader's listeners; a real `error` still does.
    var nativeAdd = proto.addEventListener, nativeRemove = proto.removeEventListener
    var wrapped = new WeakMap()
    var only = function (listener) {
      if (typeof listener !== 'function') return listener
      var w = wrapped.get(listener)
      if (!w) { w = function (event) { if (event && event.isTrusted && event.type !== 'error') return; return listener.apply(this, arguments) }; wrapped.set(listener, w) }
      return w
    }
    proto.addEventListener = function (type, listener, options) { return nativeAdd.call(this, type, only(listener), options) }
    proto.removeEventListener = function (type, listener, options) { return nativeRemove.call(this, type, only(listener), options) }
    proto.play = function () {
      var el = this
      var st = stateOf(el)
      st.paused = false
      // A playing state stands at `time`: the first play of an element starts there, whatever the reader set before
      // (the browser's own media events no longer move it, above), so every take shows the same word and the same
      // progress (O09, the old-reader baseline of COMPARE.md § 8).
      if (audio.status === 'playing' && typeof audio.time === 'number' && !st.held) { st.held = true; st.time = audio.time }
      NATIVE.setTimeout(function () { fire(el, 'play'); if (audio.status !== 'loading') { fire(el, 'canplay'); fire(el, 'playing') } }, 0)
      return Promise.resolve()
    }
    proto.pause = function () { var el = this; stateOf(el).paused = true; NATIVE.setTimeout(function () { fire(el, 'pause') }, 0) }
    proto.load = function () { var el = this; NATIVE.setTimeout(function () { if (audio.status !== 'loading') { fire(el, 'loadedmetadata'); fire(el, 'canplay') } }, 0) }
    if (window.AudioContext || window.webkitAudioContext) {
      var FakeContext = function () {
        this.state = 'running'; this.currentTime = 0; this.sampleRate = 44100; this.destination = {}
      }
      var node = function () { return { connect: function () {}, disconnect: function () {}, gain: { value: 0, setValueAtTime: function () {} }, start: function () {}, stop: function () {} } }
      FakeContext.prototype.resume = function () { return Promise.resolve() }
      FakeContext.prototype.suspend = function () { return Promise.resolve() }
      FakeContext.prototype.close = function () { return Promise.resolve() }
      FakeContext.prototype.createGain = node
      FakeContext.prototype.createMediaElementSource = node
      FakeContext.prototype.createMediaStreamSource = node
      FakeContext.prototype.createBufferSource = node
      FakeContext.prototype.createAnalyser = function () { var n = node(); n.getByteFrequencyData = function () {}; n.getFloatTimeDomainData = function () {}; n.fftSize = 2048; return n }
      FakeContext.prototype.decodeAudioData = function () { return Promise.resolve({ duration: 1, length: 1, numberOfChannels: 1, sampleRate: 44100, getChannelData: function () { return new Float32Array(1) } }) }
      FakeContext.prototype.addEventListener = function () {}
      window.AudioContext = FakeContext
      window.webkitAudioContext = FakeContext
    }
  })()

  // ---- Device APIs (§ 4) ----------------------------------------------------------------------------------------
  try {
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {} })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: function () {
      if (state.talk && state.talk.status === 'mic-denied') return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'))
      return Promise.resolve(typeof MediaStream !== 'undefined' ? new MediaStream() : { getTracks: function () { return [] }, getAudioTracks: function () { return [] } })
    } })
  } catch (e) { /* no media devices */ }
  try {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: function (text) { S.copied.push(String(text)); return Promise.resolve() },
      write: function () { S.copied.push('[item]'); return Promise.resolve() },
      readText: function () { return Promise.resolve('') },
    } })
  } catch (e) { /* none */ }
  try { Object.defineProperty(navigator, 'share', { configurable: true, value: function (data) { S.shared.push(data || {}); return Promise.resolve() } }) } catch (e) { /* none */ }
  try { Object.defineProperty(navigator, 'canShare', { configurable: true, value: function () { return true } }) } catch (e) { /* none */ }
  try {
    var fakeRegistration = { update: function () { return Promise.resolve() }, unregister: function () { return Promise.resolve(true) }, addEventListener: function () {}, installing: null, waiting: null, active: null }
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: {
      register: function () { return Promise.resolve(fakeRegistration) }, getRegistration: function () { return Promise.resolve(undefined) },
      getRegistrations: function () { return Promise.resolve([]) }, ready: new Promise(function () {}), controller: null,
      addEventListener: function () {}, removeEventListener: function () {},
    } })
  } catch (e) { /* none */ }
  try { Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return !OFFLINE } }) } catch (e) { /* none */ }
  window.print = function () { S.printed += 1 }
  window.open = function (url) { S.opened.push(String(url)); return null }
  try {
    var assign = Location.prototype.assign
    Location.prototype.assign = function (url) {
      try { if (new URL(url, location.href).origin !== location.origin) { S.opened.push(String(url)); return } } catch (e) { /* relative */ }
      return assign.call(this, url)
    }
  } catch (e) { /* cannot wrap */ }

  // ---- Talk and cloth after boot ---------------------------------------------------------------------------------
  if (state.cloth) {
    html.style.setProperty('--nr-cloth-top', state.cloth.top)
    html.style.setProperty('--nr-cloth-bottom', state.cloth.bottom)
  }

  // ---- The ready signal (§ 4, "The ready signal") ----------------------------------------------------------------
  var started = NATIVE.Date.now()
  var dataRoute = Object.keys(ROUTES).some(function (key) { return key.indexOf('/data/') === 0 })
  function imagesDecoded() {
    var images = Array.prototype.slice.call(document.images || [])
    var w = window.innerWidth, h = window.innerHeight
    return Promise.all(images.filter(function (img) {
      var r = img.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < h && r.left < w
    }).map(function (img) { return img.decode ? img.decode().catch(function () {}) : null }))
  }
  function twoFrames() { return new Promise(function (resolve) { NATIVE.raf(function () { NATIVE.raf(function () { resolve() }) }) }) }
  function finish() {
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()
    return fonts.then(imagesDecoded).then(twoFrames).then(function () {
      if (!html.hasAttribute('data-state-error')) html.setAttribute('data-state-ready', 'true')
    })
  }
  function poll() {
    if (html.hasAttribute('data-state-error') || html.hasAttribute('data-state-ready')) return
    var root = document.querySelector('[data-testid="lab-root"]')
    var loadError = document.querySelector('[data-testid="lab-reader-load-error"]')
    if (loadError) {
      if (dataRoute) { finish(); return }
      fail('the reader showed its load-error state')
      return
    }
    // The new reader asks for its marking (slice S3) once the reader is ready; the state is ready when it has come.
    // Scroll mode (leather book step 5) mounts after the reader is ready and may unroll the sheet on arrival (about 2 s,
    // drawn frame by frame): the state is the reader at rest, so it waits for Scroll mode to be up and the unroll done.
    // While the reader is still finding its place behind the veil (data-nr-veil; ready through nrFindingReady), Scroll
    // mode has not mounted yet (it waits for the page to be laid out at the place). Such a fixture is a frame of the veil
    // by design (spec/MOTION.md M-04: F037, F039, F040 are the "waiting" frames of "Finding your place…").
    var scrollSettled = !root || root.getAttribute('data-nr-scroll-sheet') !== '1' || root.getAttribute('data-nr-veil') === 'true' || (root.getAttribute('data-nr-scroll') === '1' && !root.hasAttribute('data-nr-scroll-open'))
    if (F.layout === 'library' ? document.readyState === 'complete' : root && root.getAttribute('data-reader-ready') === 'true' && html.getAttribute('data-nr-marking') !== 'loading' && scrollSettled) { finish(); return }
    if (NATIVE.Date.now() - started > 20000) { fail('20 seconds passed without the reader being ready'); return }
    NATIVE.setTimeout(poll, 50)
  }
  NATIVE.setTimeout(poll, 50)
})()
