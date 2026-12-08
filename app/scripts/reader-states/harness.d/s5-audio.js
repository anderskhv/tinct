/*
 * State page harness add-on for slice S5 (../harness.js, "Slice add-ons"). Only slice S5 edits this file.
 * Runs in the page after harness.js, before the reader. Register canned routes with
 * window.__tinctStateHarness.route(function (request) { ... }); return undefined to pass.
 *
 * What it adds for the audio states (STATE-PAGE.md § 3 `audio`, § 4 "Word timings"):
 *
 * 1. The narration answer, clip by clip. Every sentence group (chunk) of every paragraph gets its own address
 *    (`/__state/audio/silence.wav?nrclip=<n>`) and its own place on one chapter clock, so the media stub knows which
 *    clip an element plays. The words are timed as § 4 says (every word the same length, the chapter's duration over
 *    its words); production's narration does not read the chapter title, so the clock starts with a lead of silence
 *    as long as the title's words, and the word at `at` still starts at `time`, and the chapter still lasts `duration`.
 * 2. The media clock. harness.js gives every element a clock that never moves. Here an element that plays a clip runs
 *    at once to the fixture's moment: a clip that ends before `time` plays to its end (its `ended` fires, so the
 *    reader goes on to the next clip as it does in production), and the clip that holds `time` stops there and stays
 *    playing. So the reader shows the word at `at` as the current one, every word before it as read, and the
 *    chapter time `time`, through its own code. `status: "paused"` then presses the ribbon's pause, as a reader would.
 *    `status: "ended"` plays every clip to its end. `status: "loading"` keeps harness.js's media that never becomes
 *    playable.
 * 3. A guest's five free minutes used today (F248, F249), the speed of `audio.speed`, and the narration failures.
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var audio = H.state.audio
  if (!audio) return
  var R = H.resolved || {}

  // The speed the fixture names (`audio.speed`): production keeps it in the reader's preferences (labPrefs.ts audioSpeed).
  if (typeof audio.speed === 'number') {
    try {
      var stored = JSON.parse(window.localStorage.getItem('tinct-lab-prefs') || '{}') || {}
      stored.audioSpeed = audio.speed
      window.localStorage.setItem('tinct-lab-prefs', JSON.stringify(stored))
    } catch (e) { /* storage refused */ }
  }

  // A guest's five free minutes are used today (F248, F249). Production keeps the count on the device
  // (app/src/lab/labListenTrial.ts: LAB_LISTEN_TRIAL_KEY, the UTC day, LISTEN_TRIAL_SECONDS = 300). The clock is the
  // harness's frozen one, so the day matches the reader's.
  if (audio.status === 'trial-ended') {
    try {
      window.localStorage.setItem('tinct:lab-listen-trial', JSON.stringify({ day: new Date(Date.now()).toISOString().slice(0, 10), seconds: 300 }))
    } catch (e) { /* storage refused: the reader then starts the trial; the frame fails visibly */ }
  }

  // A narration failure after some words were read (F262 budget_exhausted, F263 text_mismatch, F264 start_failed:
  // `audio.at` is set). Answer the paragraphs the reader asks for with production's not-ready shape
  // (app/src/lab/labNarration.ts NarrationParagraphNotReady): text_mismatch as its own status, every other reason as
  // `failed` with the reason. No word is then spoken, so there is neither trail nor wash (the frames assert no wash; the
  // trail is book text, ERRATA F266, F267, F270). `stalled` (F265) is the media watchdog's, below.
  if (audio.status === 'error' && audio.error && audio.error !== 'stalled' && audio.at) {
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
    return
  }
  if (audio.status === 'error') return

  // ---- 1. One chapter clock, clip by clip --------------------------------------------------------------------------
  var words = R.audioWords
  if (!words || !words.paragraphs || !words.paragraphs.length) return
  var titleCount = (words.title || []).length
  var paragraphWords = 0
  words.paragraphs.forEach(function (list) { paragraphWords += list.length })
  var wordCount = titleCount + paragraphWords
  var duration = typeof audio.duration === 'number' ? audio.duration : 60
  // Before the word at `at` and after it, every word is as long as the others on its side: the word at `at` starts at
  // `time` and the chapter lasts `duration` (production's narration reads no title). Without `at`, every word of the
  // chapter is as long (duration over the words with the title's), after a lead as long as the title's words.
  var lead = 0, lengthBefore = 0, lengthAfter = 0, atIndex = -1
  if (audio.at && !audio.at.title && typeof audio.time === 'number') {
    atIndex = 0
    for (var p = 0; p < audio.at.paragraph && p < words.paragraphs.length; p++) atIndex += words.paragraphs[p].length
    atIndex += audio.at.word || 0
    lengthBefore = atIndex > 0 ? audio.time / atIndex : 0
    lengthAfter = (duration - audio.time) / Math.max(1, paragraphWords - atIndex)
  } else {
    lengthBefore = lengthAfter = duration / Math.max(1, wordCount)
    lead = titleCount * lengthBefore
    atIndex = 0
  }
  function wordStart(n) { return n < atIndex ? n * lengthBefore : lead + atIndex * lengthBefore + (n - atIndex) * lengthAfter }
  // `at` with no `time` (F233): the voice is at that word, at the time the even clock gives it.
  var atWithoutTime = 0
  if (audio.at && !audio.at.title && typeof audio.time !== 'number') {
    for (var q = 0; q < audio.at.paragraph && q < words.paragraphs.length; q++) atWithoutTime += words.paragraphs[q].length
    atWithoutTime = wordStart(atWithoutTime + (audio.at.word || 0)) + lengthAfter / 2
  }
  var CLIPS = []
  var byChunk = {}
  var counted = 0
  words.paragraphs.forEach(function (list, index) {
    var groups = words.groups && words.groups[index] && words.groups[index].length ? words.groups[index] : [[0, list.length]]
    groups.forEach(function (group, chunk) {
      var from = group[0], to = group[1]
      var base = counted + from
      var start = CLIPS.length ? CLIPS[CLIPS.length - 1].start + CLIPS[CLIPS.length - 1].duration : 0
      var timed = []
      for (var w = from; w < to; w++) timed.push({ text: list[w], start: wordStart(base + w - from) - start, end: wordStart(base + w - from + 1) - start })
      var end = wordStart(base + (to - from))
      var clip = { key: CLIPS.length, paragraph: index, chunk: chunk, wordFrom: from, wordTo: to, start: start, duration: Math.max(0.05, end - start), words: timed }
      CLIPS.push(clip)
      byChunk[index + ':' + chunk] = clip
    })
    counted += list.length
  })
  var TARGET = audio.status === 'ended' ? Infinity : typeof audio.time === 'number' ? audio.time : atWithoutTime
  if (audio.status === 'playing' && typeof audio.time === 'number' && audio.time >= duration - 0.001) TARGET = Infinity

  function clipAnswer(index, textHash) {
    var list = words.paragraphs[index]
    if (!list) return { paragraph: index, status: 'ready', textHash: textHash || '', chunkCount: 1, readyChunks: 1, chunks: [{ index: 0, wordFrom: 0, wordTo: 0, ready: true, hash: 'nr-empty-' + index, url: '/__state/audio/silence.wav?nrclip=none', duration: 0.05, words: [] }], duration: 0.05, words: [], timingsUsable: true, source: 'cache' }
    var chunks = []
    var all = []
    var paragraphStart = null
    for (var c = 0; byChunk[index + ':' + c]; c++) {
      var clip = byChunk[index + ':' + c]
      if (paragraphStart === null) paragraphStart = clip.start
      chunks.push({ index: c, wordFrom: clip.wordFrom, wordTo: clip.wordTo, ready: true, hash: 'nr-' + index + '-' + c, url: '/__state/audio/silence.wav?nrclip=' + clip.key,
        duration: clip.duration, words: clip.words.map(function (w) { return { text: w.text, start: w.start, end: w.end } }) })
      clip.words.forEach(function (w) { all.push({ text: w.text, start: w.start + clip.start - paragraphStart, end: w.end + clip.start - paragraphStart }) })
    }
    var last = chunks.length ? byChunk[index + ':' + (chunks.length - 1)] : null
    return { paragraph: index, status: 'ready', textHash: textHash || '', chunkCount: chunks.length, readyChunks: chunks.length, chunks: chunks,
      duration: last ? last.start + last.duration - paragraphStart : 0.05, words: all, timingsUsable: true, source: 'cache' }
  }
  if (audio.status !== 'trial-ended') {
    H.route(function (request) {
      var path = request.url.pathname
      if (!/^\/api\/(narration\/ensure|narration\/listen|narration\/own\/ensure)$/.test(path)) return undefined
      var body = {}
      try { body = JSON.parse(request.body || '{}') } catch (e) { body = {} }
      var asked = Array.isArray(body.paragraphs) ? body.paragraphs : []
      var answer = asked.map(function (para) { return clipAnswer(para.index, para.textHash) })
      // Every other paragraph of the chapter comes with it, so the reader knows every clip's real length and the
      // chapter's total is not an estimate (DATA.md § 4: "the frames show the plain total because their fixtures have
      // every clip's real length"). Its text hash is production's: SHA-256 of the narration text (narrationCore.ts).
      if (hashes) words.paragraphs.forEach(function (list, index) {
        if (asked.some(function (para) { return para.index === index })) return
        answer.push(clipAnswer(index, hashes[index]))
      })
      return H.json(200, { paragraphs: answer })
    })
  }
  var hashes = null
  try {
    Promise.all(words.paragraphs.map(function (list) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(list.join(' '))).then(function (buffer) {
        return Array.prototype.map.call(new Uint8Array(buffer), function (b) { return (b < 16 ? '0' : '') + b.toString(16) }).join('')
      })
    })).then(function (list) { hashes = list }, function () { hashes = null })
  } catch (e) { hashes = null }

  // Each clip's file is canned silence; its length in bytes names the clip, so a downloaded copy (a blob: address) is
  // still known: silence plus <key + 1> bytes.
  var nativeFetch = window.fetch
  var silence = null
  window.fetch = function (input, init) {
    var text = typeof input === 'string' ? input : input && input.url ? input.url : String(input)
    var match = /\/__state\/audio\/silence\.wav\?nrclip=(\d+)/.exec(text)
    if (!match) return nativeFetch.apply(this, arguments)
    var key = Number(match[1])
    var bytes = silence ? Promise.resolve(silence) : nativeFetch('/__state/audio/silence.wav').then(function (res) { return res.arrayBuffer() }).then(function (buffer) { silence = buffer; return buffer })
    return bytes.then(function (buffer) {
      var body = new Uint8Array(buffer.byteLength + key + 1)
      body.set(new Uint8Array(buffer), 0)
      return new Response(body, { status: 200, headers: { 'content-type': 'audio/wav', 'content-length': String(body.byteLength) } })
    })
  }
  var blobClip = {}
  var nativeCreate = URL.createObjectURL
  if (typeof nativeCreate === 'function') {
    URL.createObjectURL = function (object) {
      var url = nativeCreate.apply(URL, arguments)
      try {
        if (object && typeof object.size === 'number' && silence && object.size > silence.byteLength) blobClip[url] = CLIPS[object.size - silence.byteLength - 1] || null
      } catch (e) { /* not a clip */ }
      return url
    }
  }
  function clipOf(el) {
    var src = ''
    try { src = String(el.currentSrc || el.src || el.getAttribute('src') || '') } catch (e) { src = '' }
    var m = /nrclip=(\d+)/.exec(src)
    if (m) return CLIPS[Number(m[1])] || null
    if (src.indexOf('blob:') === 0) return blobClip[src.split('#')[0]] || null
    return null
  }

  // ---- 2. The media clock -------------------------------------------------------------------------------------------
  if (audio.status === 'loading') return
  var proto = window.HTMLMediaElement && window.HTMLMediaElement.prototype
  if (!proto) return
  var fire = function (el, type) { try { el.dispatchEvent(new Event(type)) } catch (e) { /* detached */ } }
  var stateOf = function (el) {
    if (!el.__nr) el.__nr = { paused: true, time: 0, rate: 1, ended: false }
    return el.__nr
  }
  var define = function (name, getter, setter) {
    try { Object.defineProperty(proto, name, { configurable: true, get: getter, set: setter }) } catch (e) { /* read-only */ }
  }
  define('currentTime', function () { return stateOf(this).time }, function (value) {
    var st = stateOf(this)
    st.time = Number(value) || 0
    st.ended = false
    fire(this, 'timeupdate')
  })
  define('ended', function () { return stateOf(this).ended })
  // Native autoplay would really play the second of canned silence and fire its own `ended` a second later.
  define('autoplay', function () { return Boolean(stateOf(this).autoplay) }, function (value) { stateOf(this).autoplay = Boolean(value) })
  define('duration', function () { var clip = clipOf(this); return clip ? clip.duration : duration })
  // The element never really plays: the browser's own media events (it still loads the second of canned silence and
  // reports `loadedmetadata`, `canplay`, `ended` …) would move the clock the reader set. Only this clock's events,
  // which are not trusted, reach the reader's listeners.
  var wrapped = new WeakMap()
  var nativeAdd = proto.addEventListener, nativeRemove = proto.removeEventListener
  var wrap = function (listener) {
    if (typeof listener !== 'function') return listener
    var w = wrapped.get(listener)
    if (!w) { w = function (event) { if (event && event.isTrusted && event.type !== 'error') return; return listener.apply(this, arguments) }; wrapped.set(listener, w) }
    return w
  }
  proto.addEventListener = function (type, listener, options) { return nativeAdd.call(this, type, wrap(listener), options) }
  proto.removeEventListener = function (type, listener, options) { return nativeRemove.call(this, type, wrap(listener), options) }
  var paused = false
  // A microtask, not a timer: the reader runs through the clips before the moment within one task, as fast as it can.
  var later = function (fn) { Promise.resolve().then(fn) }
  proto.play = function () {
    var el = this
    var st = stateOf(el)
    st.paused = false
    st.ended = false
    var src = String(el.src || '')
    later(function () {
      if (st.paused || String(el.src || '') !== src) return
      fire(el, 'play')
      fire(el, 'canplay')
      fire(el, 'playing')
      var clip = clipOf(el)
      console.log('[nr] play ' + String(el.src).slice(-12) + ' clip=' + (clip && clip.key) + ' p=' + (clip && clip.paragraph) + ' start=' + (clip && clip.start.toFixed(2)) + ' dur=' + (clip && clip.duration.toFixed(2)) + ' t=' + st.time + ' T=' + TARGET + ' at=' + performance.now().toFixed(0))
      if (!clip) return
      var local = TARGET - clip.start
      if (local >= clip.duration - 0.0005) {
        // The fixture's moment lies after this clip: it plays to its end.
        st.time = clip.duration
        fire(el, 'timeupdate')
        later(function () {
          if (st.paused || String(el.src || '') !== src) return
          st.ended = true
          st.paused = true
          fire(el, 'pause')
          fire(el, 'ended')
        })
        return
      }
      // The clip that holds the moment: it stops there and stays playing (the fake clock does not move).
      if (local > st.time) st.time = local
      fire(el, 'timeupdate')
      // A real element's clock moves; production's watchdog calls a clock that stands for 1.8 s a stall
      // (useLabListen.ts NARRATION_STALL_MS). It creeps 0.06 s every 1.4 s: the shown second and the current word stay.
      if (!st.creep) st.creep = window.setInterval(function () {
        if (st.paused || st.ended || String(el.src || '') !== src) { window.clearInterval(st.creep); st.creep = 0; return }
        st.time += 0.06
        fire(el, 'timeupdate')
      }, 1400)
      if (audio.status === 'paused' && !paused) {
        paused = true
        // The reader paused here: the ribbon's own pause, as a reader presses it.
        // After the reader has drawn the voice playing (two frames), so the press reads as a pause.
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          var button = document.querySelector('[data-testid="nr-ribbon-play"]') || document.querySelector('[data-testid="lab-hearing-pause"]')
          if (button) button.click()
        }) })
      }
    })
    return Promise.resolve()
  }
  proto.pause = function () {
    var el = this
    var st = stateOf(el)
    if (st.paused) return
    st.paused = true
    later(function () { fire(el, 'pause') })
  }
})()
