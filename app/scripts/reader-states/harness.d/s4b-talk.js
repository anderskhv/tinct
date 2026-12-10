/*
 * State page harness add-on for slice S4 part b: Talk and dictation (STATE-PAGE.md § 3 key `talk`, § 4 "WebSocket",
 * "getUserMedia"). Runs in the page after harness.js and s4-ai.js, before the reader. Nothing here reaches a network:
 * every voice session, socket and recording is scripted in the page.
 *
 * Talk follows `state.talk` with production's own protocol (app/src/voice/GrokVoiceSessionController.ts), so the
 * reader's real session code runs and only the far end is played here:
 * - `/api/voice-session` and `/api/lab-voice-session` answer a single-use secret, or, for `status: "trial-ended"`,
 *   production's refusal of a guest's used trial (`code: "talk_trial_used"`);
 * - the realtime socket (production's xAI address, or a guest's relay) opens and answers `session.created`, then
 *   `session.updated` to the client's `session.update`; what follows depends on the status: `connecting` never
 *   answers, `listening` stops there, `thinking` sends the reader's speech start and stop, `speaking` starts an answer
 *   whose audio never ends, `error` fails the session with `caption` (production shows it as the call's reason).
 *   With `heard`, `caption` and `tool` (F203): the reader's words, the voice's words with the tool call, and, once the
 *   reader's client has answered the tool, a second answer that is speaking when the picture is taken.
 * - the audio graph the session builds (production's capture and playback) gets the few nodes harness.js's silent
 *   AudioContext lacks: a script processor that hands the session silent frames, and buffers that never finish.
 * Dictation: a MediaRecorder that starts at once and, when stopped, hands over one small clip, so production's
 * recording path (useLabDictation.ts) runs to `/api/dictation`, which harness.js answers (or holds, per `routes`).
 */
(function () {
  'use strict'
  var H = window.__tinctStateHarness
  if (!H) return
  var state = H.state || {}
  var talk = state.talk || null
  var later = window.setTimeout.bind(window)

  // ---- The voice session's secret --------------------------------------------------------------------------------
  H.route(function (request) {
    var p = request.url.pathname
    if (p !== '/api/voice-session' && p !== '/api/lab-voice-session') return undefined
    if (!talk) return undefined
    if (talk.status === 'trial-ended') return H.json(429, { error: 'Talk trial used', code: 'talk_trial_used' })
    return H.json(200, { value: 'state-page-secret', model: 'state-page-voice', expires_at: Math.floor(Date.now() / 1000) + 600 })
  })

  // ---- Chat waiting with wait lines (F195): the stream sends its status lines, then holds open ----------------------
  // harness.js answers a waiting chat with nothing at all; STATE-PAGE.md § 3 (`ai.status`) says the lines come first.
  var ai = state.ai || null
  H.route(function (request) {
    if (!ai || ai.mode !== 'waiting' || !Array.isArray(ai.status) || !ai.status.length) return undefined
    if (!/^\/api\/(lab-chat|chat)$/.test(request.url.pathname)) return undefined
    return { stream: true, text: '', thenFail: false }
  })

  // ---- The realtime socket ---------------------------------------------------------------------------------------
  var BaseSocket = window.WebSocket
  function isTalk(url) { return !!talk && (/^wss:\/\/api\.x\.ai\//.test(url) || /voice/.test(url)) }

  function TalkSocket(url) {
    var self = this
    this.url = String(url); this.readyState = 0; this.binaryType = 'blob'; this.bufferedAmount = 0; this.protocol = ''; this.extensions = ''
    this._listeners = {}
    this._answered = false
    later(function () {
      self.readyState = 1
      self._fire('open', {})
      if (talk.status === 'connecting') return
      self._message({ type: 'session.created', session: {} })
    }, 0)
  }
  TalkSocket.CONNECTING = 0; TalkSocket.OPEN = 1; TalkSocket.CLOSING = 2; TalkSocket.CLOSED = 3
  TalkSocket.prototype.addEventListener = function (type, fn) { (this._listeners[type] = this._listeners[type] || []).push(fn) }
  TalkSocket.prototype.removeEventListener = function (type, fn) { var list = this._listeners[type] || []; var i = list.indexOf(fn); if (i >= 0) list.splice(i, 1) }
  TalkSocket.prototype._fire = function (type, extra) {
    var event = { type: type, target: this, currentTarget: this }
    for (var k in extra || {}) event[k] = extra[k]
    var handler = this['on' + type]
    if (typeof handler === 'function') handler.call(this, event)
    ;(this._listeners[type] || []).slice().forEach(function (fn) { fn.call(this, event) }, this)
  }
  TalkSocket.prototype._message = function (data) {
    if (this.readyState !== 1) return
    this._fire('message', { data: JSON.stringify(data) })
  }
  TalkSocket.prototype.close = function () {
    if (this.readyState === 3) return
    this.readyState = 3
    this._fire('close', { code: 1000, reason: '', wasClean: true })
  }
  TalkSocket.prototype.send = function (raw) {
    var self = this
    var data
    try { data = JSON.parse(String(raw)) } catch (e) { return }
    if (data.type === 'session.update' && !this._ready) {
      this._ready = true
      later(function () { self._message({ type: 'session.updated', session: {} }); later(function () { self._play() }, 30) }, 0)
      return
    }
    // The reader's client answered the tool (F203): the voice speaks on, and the picture is taken while it does.
    if (data.type === 'conversation.item.create' && data.item && data.item.type === 'function_call_output' && !this._answered) {
      this._answered = true
      later(function () { self._speak('r2') }, 60)
    }
  }
  TalkSocket.prototype._speak = function (id) {
    this._message({ type: 'response.created', response: { id: id } })
    // 2 samples of silence, PCM16 little endian: enough for production to schedule playback and say "Speaking".
    this._message({ type: 'response.output_audio.delta', response_id: id, delta: 'AAAAAA==' })
  }
  TalkSocket.prototype._play = function () {
    var status = talk.status
    if (status === 'error') {
      // The call was live, then dropped: production's failure with the fixture's reason.
      var self = this
      later(function () { self._message({ type: "error", error: { message: talk.caption || "Voice connection lost. Reconnect to continue." } }) }, 0)
      return
    }
    if (talk.heard || talk.tool) {
      if (talk.heard) this._message({ type: 'conversation.item.input_audio_transcription.completed', transcript: talk.heard })
      this._message({ type: 'response.created', response: { id: 'r1' } })
      if (talk.caption) this._message({ type: 'response.output_audio_transcript.delta', response_id: 'r1', delta: talk.caption })
      if (talk.tool) this._message({ type: 'response.function_call_arguments.done', response_id: 'r1', name: talk.tool, call_id: 'state-page-call', arguments: '{}' })
      this._message({ type: 'response.done', response: { id: 'r1', status: 'completed' } })
      if (!talk.tool && status === 'speaking') this._speak('r2')
      return
    }
    if (status === 'thinking') {
      this._message({ type: 'input_audio_buffer.speech_started' })
      this._message({ type: 'input_audio_buffer.speech_stopped' })
      return
    }
    if (status === 'speaking') this._speak('r1')
  }

  function Socket(url, protocols) {
    if (isTalk(String(url))) return new TalkSocket(url)
    return new BaseSocket(url, protocols)
  }
  Socket.CONNECTING = 0; Socket.OPEN = 1; Socket.CLOSING = 2; Socket.CLOSED = 3
  window.WebSocket = Socket

  // ---- The audio graph Talk builds on harness.js's silent AudioContext --------------------------------------------
  var Context = window.AudioContext
  if (Context && Context.prototype) {
    var node = function () { return { connect: function () {}, disconnect: function () {}, gain: { value: 0, setValueAtTime: function () {} }, start: function () {}, stop: function () {} } }
    if (!Context.prototype.createScriptProcessor) {
      Context.prototype.createScriptProcessor = function (size) {
        var processor = node()
        var frames = new Float32Array(size || 2048)
        // Silent frames keep production's capture watchdog content (it ends a call whose microphone went quiet).
        var tick = window.setInterval(function () {
          if (typeof processor.onaudioprocess === 'function') processor.onaudioprocess({ inputBuffer: { getChannelData: function () { return frames } } })
        }, 100)
        processor.disconnect = function () { window.clearInterval(tick) }
        return processor
      }
    }
    if (!Context.prototype.createBuffer) {
      Context.prototype.createBuffer = function (channels, length, rate) {
        var data = new Float32Array(length || 1)
        return { duration: (length || 1) / (rate || 24000), length: length || 1, numberOfChannels: channels || 1, sampleRate: rate || 24000, getChannelData: function () { return data } }
      }
    }
    // The orb reads the answer's loudness from the analyser (silence here).
    var analyser = Context.prototype.createAnalyser
    Context.prototype.createAnalyser = function () {
      var made = analyser ? analyser.call(this) : node()
      if (!made.getByteTimeDomainData) made.getByteTimeDomainData = function (array) { if (array && array.fill) array.fill(128) }
      if (!made.getFloatTimeDomainData) made.getFloatTimeDomainData = function (array) { if (array && array.fill) array.fill(0) }
      if (!made.getByteFrequencyData) made.getByteFrequencyData = function (array) { if (array && array.fill) array.fill(0) }
      if (made.fftSize === undefined) made.fftSize = 2048
      if (made.frequencyBinCount === undefined) made.frequencyBinCount = 1024
      return made
    }
    // A played answer never finishes here: production says "Speaking" while it plays.
    var source = Context.prototype.createBufferSource
    Context.prototype.createBufferSource = function () { var made = source ? source.call(this) : node(); made.buffer = null; return made }
  }

  // ---- Dictation: a recorder that records nothing and hands over one small clip ------------------------------------
  function Recorder(stream, options) {
    this.stream = stream; this.mimeType = (options && options.mimeType) || 'audio/webm'; this.state = 'inactive'
    this.ondataavailable = null; this.onstop = null; this.onstart = null; this.onerror = null
  }
  Recorder.isTypeSupported = function (type) { return /webm|mp4|ogg/.test(String(type)) }
  Recorder.prototype.start = function () {
    var self = this
    this.state = 'recording'
    later(function () { if (typeof self.onstart === 'function') self.onstart({}) }, 0)
  }
  Recorder.prototype.stop = function () {
    var self = this
    if (this.state === 'inactive') return
    this.state = 'inactive'
    later(function () {
      if (typeof self.ondataavailable === 'function') self.ondataavailable({ data: new Blob(['state-page'], { type: self.mimeType }) })
      if (typeof self.onstop === 'function') self.onstop({})
    }, 0)
  }
  Recorder.prototype.addEventListener = function () {}
  Recorder.prototype.removeEventListener = function () {}
  window.MediaRecorder = Recorder
})()
