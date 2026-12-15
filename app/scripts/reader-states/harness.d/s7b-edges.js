/*
 * State page harness add-on for slice S7, part S7b (../harness.js, "Slice add-ons"). Only S7b edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 *
 * What S7b adds:
 * - A route that fails a whole edition file (`/data/editions/<edition>.json`, F273). The build serves editions in
 *   chapter files and packs under `/data/editions-chapters/<edition>/` (QUESTIONS.md Q-005), so the reader never asks
 *   for the whole file and the route would match nothing: the edition's packs and chapter files fail with the same
 *   answer, which is what "the edition file fails to load" means for the build; its manifest (the list of chapters)
 *   still comes, so the bar can name the chapter as the frame draws it (QUESTIONS.md Q-S7b-03).
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var state = H.state || {}
  var routes = state.routes || {}
  var failed = {}
  Object.keys(routes).forEach(function (key) {
    var match = /^\/data\/editions\/([^/]+)\.json$/.exec(key)
    if (match && typeof routes[key] === 'number' && routes[key] >= 400) failed[match[1]] = routes[key]
  })
  // A route that fails one chapter file (F274; S1's add-on points that chapter's manifest entry at its own file): the
  // reader also keeps a whole copy of the edition (`/data/editions/<edition>.json`, read in the background), which would
  // hand the chapter over all the same. That copy is answered as missing, so the chapter is read from its own file.
  var chapterRouted = {}
  Object.keys(routes).forEach(function (key) {
    var match = /^\/data\/editions-chapters\/([^/]+)\/ch\d{4}\.json$/.exec(key)
    if (match) chapterRouted[match[1]] = true
  })
  if (Object.keys(chapterRouted).length) {
    H.route(function (request) {
      var path = request.url && request.url.pathname
      var match = path && /^\/data\/editions\/([^/]+)\.json$/.exec(path)
      if (!match || !chapterRouted[match[1]]) return undefined
      return H.json(404, { error: 'state page: the whole edition is not served for this state' })
    })
  }
  if (Object.keys(failed).length) {
    H.route(function (request) {
      var path = request.url && request.url.pathname
      var match = path && /^\/data\/editions-chapters\/([^/]+)\//.exec(path)
      if (!match || !failed[match[1]]) return undefined
      // The manifest (the list of chapters) still comes: the frame's bar names the chapter the reader is in.
      if (/\/manifest\.json$/.test(path)) return undefined
      return H.json(failed[match[1]], { error: 'state page: this edition fails to load' })
    })
  }
})()
