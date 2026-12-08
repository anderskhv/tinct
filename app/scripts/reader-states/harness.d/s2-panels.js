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
