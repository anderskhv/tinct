/*
 * State page harness add-on for slice S5 (../harness.js, "Slice add-ons"). Only slice S5 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var audio = H.state.audio
  if (!audio) return

  // A guest's five free minutes are used today (F248, F249). Production keeps the count on the device
  // (app/src/lab/labListenTrial.ts: LAB_LISTEN_TRIAL_KEY, the UTC day, LISTEN_TRIAL_SECONDS = 300). The clock is the
  // harness's frozen one, so the day matches the reader's.
  if (audio.status === 'trial-ended') {
    try {
      window.localStorage.setItem('tinct:lab-listen-trial', JSON.stringify({ day: new Date(Date.now()).toISOString().slice(0, 10), seconds: 300 }))
    } catch (e) { /* storage refused: the reader then starts the trial; the frame fails visibly */ }
  }

  // A narration failure after some words were read (F262 budget_exhausted, F263 text_mismatch, F264 start_failed,
  // F265 stalled: `audio.at` is set). harness.js answers these routes with ready clips whenever `at` is given, so the
  // failure never comes. Answer the paragraphs the reader asks for with production's not-ready shape
  // (app/src/lab/labNarration.ts NarrationParagraphNotReady): text_mismatch as its own status, every other reason
  // as `failed` with the reason. The words before `at` are then not in the trail; ERRATA (F266, F267, F270) measures
  // the trail as 1 to 2 of 255 of a book-text region's mean colour, inside the tolerance.
  // Check on the first run of F265: production names a stall from the media watchdog (useLabListen.ts:2054,
  // reason 'stalled'); if a `failed` paragraph with reason 'stalled' does not reach `listen.narration.reason`, stall
  // the media element instead (fire 'stalled' on the playing element after its first timeupdate).
  if (audio.status === 'error' && audio.error && audio.at) {
    H.route(function (request) {
      var p = request.url.pathname
      if (!/^\/api\/(narration\/ensure|narration\/listen|narration\/own\/ensure)$/.test(p)) return undefined
      var body = {}
      try { body = JSON.parse(request.body || '{}') } catch (e) { body = {} }
      var asked = Array.isArray(body.paragraphs) ? body.paragraphs : []
      return H.json(200, { paragraphs: asked.map(function (para) {
        if (audio.error === 'text_mismatch') return { paragraph: para.index, status: 'text_mismatch', textHash: para.textHash || '', reason: 'text_mismatch' }
        return { paragraph: para.index, status: 'failed', textHash: para.textHash || '', reason: audio.error }
      }) })
    })
  }
})()
