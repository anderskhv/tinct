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
