/*
 * State page harness add-on for slice S4 (../harness.js, "Slice add-ons"). Only slice S4 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 *
 * What it adds (STATE-PAGE.md § 3 keys `ai` and `chat`; the canned files are canned/ai/*.json and canned/chat/*.json):
 * - the earlier chat of `state.chat` in the book's local chat row, where production reads it (labChatHistory.ts,
 *   `tinct:chat-history:<bookId>`), after any saved AI cards harness.js put there from the fixture's marks;
 * - production's JSON shapes for the AI routes that are not a stream: `/api/lab-chapter-notes` (primer and summary:
 *   `{ beats, kind, chapterNumber, through, source }`, chapterNotes.ts), `/api/lab-catch-up` (one entry per request:
 *   `{ summary, unitId, title, chapters, complete, version, source }`, catchUp.ts) and `/api/lab-recap` (nothing to
 *   recap in the frames: the current chapter's part is only "you are here");
 * - the dictionary shard that holds the defined word (`/data/dict/<letter>.json`) on a define frame.
 * Waiting, streaming and failing answers are left to harness.js (aiAnswer), which already plays every mode.
 * No request leaves the page.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var state = H.state || {}
  var R = H.resolved || {}
  var ai = state.ai || null
  var book = H.fixture && H.fixture.book

  // ---- earlier chat: the book's local chat row ---------------------------------------------------------------------
  if (R.chat && Array.isArray(R.chat.conversations) && book) {
    var key = 'tinct:chat-history:' + book
    var rows = []
    try { rows = JSON.parse(window.localStorage.getItem(key) || '[]') || [] } catch (e) { rows = [] }
    if (!Array.isArray(rows)) rows = []
    window.localStorage.setItem(key, JSON.stringify(R.chat.conversations.concat(rows)))
  }

  function parse(body) {
    try { return JSON.parse(body || '{}') || {} } catch (e) { return {} }
  }
  // Only a finished answer gets a JSON body here; every other mode is harness.js's.
  var done = ai && (ai.mode === 'done' || ai.mode === undefined)

  H.route(function (request) {
    var p = request.url.pathname
    if (!done || !R.ai) return undefined

    if (p === '/api/lab-chapter-notes' && (ai.kind === 'primer' || ai.kind === 'summary')) {
      var req = parse(request.body)
      var beats = Array.isArray(R.ai.beats) ? R.ai.beats.map(function (b) { return Array.isArray(b.items) ? { title: b.title, text: b.text, items: b.items } : { title: b.title, text: b.text } }) : null
      if (!beats || !beats.length) return H.json(502, { error: 'Notes unavailable' })
      return H.json(200, { beats: beats, kind: req.kind || (ai.kind === 'primer' ? 'primer' : 'end'), chapterNumber: req.chapterNumber || 1, through: null, source: 'cache' })
    }

    if (p === '/api/lab-catch-up' && ai.kind === 'catch-up') {
      var entryReq = parse(request.body)
      // Production names the unit, not its chapters (catchUp.ts: "ch-4", "chs-2-3"; QUESTIONS.md Q-S4-10).
      var wanted = Array.isArray(entryReq.chapters) ? entryReq.chapters : []
      var unit = /^ch-(\d+)$/.exec(entryReq.unitId || '') || /^chs-(\d+)-(\d+)$/.exec(entryReq.unitId || '')
      if (!wanted.length && unit) { for (var n = Number(unit[1]); n <= Number(unit[2] || unit[1]); n++) wanted.push(n) }
      var entries = (R.ai.entries || []).filter(function (e) { return wanted.indexOf(e.chapter) >= 0 })
      if (!entries.length) return H.json(200, { empty: true })
      return H.json(200, {
        summary: entries.map(function (e) { return e.summary }).join(' '),
        unitId: entryReq.unitId || ('chapter-' + entries[0].chapter),
        title: entries.length === 1 ? entries[0].title : entries[0].title + ' – ' + entries[entries.length - 1].title,
        chapters: entries.map(function (e) { return e.chapter }),
        complete: true,
        version: 'state-page',
        source: 'static',
      })
    }

    if (p === '/api/lab-recap' && ai.kind === 'catch-up') return H.json(200, { empty: true })

    if (ai.kind === 'define' && /^\/data\/dict\/[a-z]\.json$/.test(p) && R.ai.dictionary) {
      var letter = p.charAt(p.length - 6)
      var shard = {}
      Object.keys(R.ai.dictionary).forEach(function (word) { if (word.charAt(0).toLowerCase() === letter) shard[word] = R.ai.dictionary[word] })
      return H.json(200, shard)
    }
    return undefined
  })
})()
