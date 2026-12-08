/*
 * State page harness add-on for slice S2 (../harness.js, "Slice add-ons"). Only slice S2 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return

  // ---- state.offlineBooks (STATE-PAGE.md § 3): books saved for offline reading ----------------------------------
  // F145 (reading now, offline), F161, F162, F165 (Book settings: "Available offline ✓ Remove").
  // Production reads the record `tinct:offline-books` (app/src/lab/labOfflineBook.ts, RECORD_KEY) and counts a book
  // as saved only when the record's version is this build's version (offlineBookSaved). The build version exists only
  // inside the bundle; the new reader prints it on the reader root as data-build (LabApp.tsx, lab-root). So the record
  // is written when it is first read, from that attribute, and never before the reader has drawn its root.
  // ---- state.progressMode's default (STATE-PAGE.md § 3: "chapter") for a book opened as an added copy ----------------
  // F167: the fixture opens Moby-Dick as an added copy (modernOffer). Production's default progress mode for a book it
  // has no word count for is the book's; the fixture states no progressMode, so the default of the state page holds.
  if (H.state && !H.state.progressMode && (H.state.modernOffer || H.state.modernWait) && H.fixture && H.fixture.book) {
    try {
      var modes = JSON.parse(window.localStorage.getItem('tinct:reader-progress-mode') || '{}') || {}
      modes['pd-nr-' + H.fixture.book] = 'chapter'
      window.localStorage.setItem('tinct:reader-progress-mode', JSON.stringify(modes))
    } catch (e) { /* storage blocked: production's default stands */ }
  }

  // ---- state.routes['/api/lab-chat-history'] (F131: "Cloud history is unavailable") ----------------------------------
  // Production keeps the account's chats in the versioned user_data rows (labChatHistory.ts createLabChatHistoryCloud,
  // key "chat-history:<book>"); /api/lab-chat-history is only the legacy copy it migrates from. A fixture that fails the
  // chat history route therefore fails the account's chat rows too, which is what production calls unavailable.
  var chatRule = H.state && H.state.routes && H.state.routes['/api/lab-chat-history']
  if (chatRule !== undefined && chatRule !== null) {
    H.route(function (request) {
      var url = request.url
      if (url.pathname !== '/rest/v1/user_data' || String(request.method || 'GET').toUpperCase() !== 'GET') return undefined
      if (decodeURIComponent(url.search).indexOf('chat-history:') < 0) return undefined
      return H.json(typeof chatRule === 'number' ? chatRule : 500, { message: 'unavailable' })
    })
  }

  // ---- state.allowance (F158): the Worker's answer says the allowance is switched on --------------------------------
  // labAiAllowance.ts parseAiAllowance reads an allowance only with `enabled: true`, as the Worker sends it.
  var allowance = H.state && H.state.allowance
  if (allowance) {
    H.route(function (request) {
      if (request.url.pathname !== '/api/ai-allowance') return undefined
      return H.json(200, { enabled: true, usedFraction: allowance.usedFraction, monthUsedFraction: allowance.usedFraction,
        topUpLeftFraction: allowance.hasTopUp ? 0.5 : null, state: allowance.state, resetsAt: allowance.resetsAt || '2027-01-01T00:00:00Z',
        hasTopUp: Boolean(allowance.hasTopUp), hasAllowance: true, topUps: ['chat_pack_200', 'top_up_10'] })
    })
  }

  var offline = H.state && H.state.offlineBooks
  if (!Array.isArray(offline) || !offline.length) return
  var RECORD_KEY = 'tinct:offline-books'
  var store = window.localStorage
  var editions = ['original-en', 'modern-en']
  if (H.fixture && H.fixture.edition && editions.indexOf(H.fixture.edition) < 0) editions.push(H.fixture.edition)

  function buildVersion() {
    var root = document.querySelector('[data-testid="lab-root"][data-build]')
    return root ? root.getAttribute('data-build') : null
  }
  function withRecords(raw) {
    var version = buildVersion()
    if (!version) return raw
    var records
    try { records = JSON.parse(raw || '{}') || {} } catch (e) { records = {} }
    var changed = false
    offline.forEach(function (bookId) {
      var record = records[bookId]
      if (record && record.version === version) return
      records[bookId] = { editions: editions.slice(), version: version, files: 1, savedAt: Date.now() }
      changed = true
    })
    if (!changed) return raw
    var text = JSON.stringify(records)
    store.setItem(RECORD_KEY, text)
    return text
  }
  var wrapped = new Proxy(store, {
    get: function (target, prop) {
      if (prop === 'getItem') {
        return function (key) {
          var value = target.getItem(key)
          return String(key) === RECORD_KEY ? withRecords(value) : value
        }
      }
      var value = target[prop]
      return typeof value === 'function' ? value.bind(target) : value
    },
    set: function (target, prop, value) { target[prop] = value; return true },
    deleteProperty: function (target, prop) { delete target[prop]; return true },
    has: function (target, prop) { return prop in target },
    ownKeys: function (target) { return Reflect.ownKeys(target) },
    getOwnPropertyDescriptor: function (target, prop) { return Reflect.getOwnPropertyDescriptor(target, prop) },
  })
  try { Object.defineProperty(window, 'localStorage', { value: wrapped, configurable: true }) } catch (e) { /* keep the plain store */ }
})()
