import { apiUrl } from '../utils/apiUrl'
import { MicrophoneRequestError, microphoneFailureReason, requestTalkMicrophone, talkFailedDiagnostics, VOICE_MICROPHONE_TIMEOUT_MS, type MicrophoneFailureReason, type PendingMicrophone } from './microphoneRequest'
import { ASSISTANT_PACE_SPEED, clampTalkSpeed, isLabPlaybackSkip, parseAssistantPace, parseSetPlaybackSpeedArguments, type AssistantPace } from '../lab/labAsk'
import { LAB_COPY } from '../lab/labCopy'
import { VOICE_TOOLS } from './context'
import { GROK_AUDIO_RATE, GROK_REALTIME_URL, GROK_VOICE_MODEL, buildGrokReaderReference, buildGrokVoiceInstructions, grokVoiceFor } from './grokConfig'
import { IDLE_VOICE_SNAPSHOT, type StartVoiceSessionInput, type VoiceSessionCallbacks, type VoiceUiSnapshot } from './session'
import { type AudioPlaybackAnchor, type VoiceReaderContext } from './types'
import { isBenignRealtimeError } from './v2/voiceV2'
import { reportTalkSeconds } from '../utils/usageReport'
import { trackFunnel } from '../utils/funnel'
import { internalTrafficHeaders } from '../utils/internalTraffic'

export type GrokEvent = {
  type: string
  delta?: string
  transcript?: string
  name?: string
  call_id?: string
  arguments?: string
  response_id?: string
  item_id?: string
  error?: { message?: string; code?: string }
  response?: { id?: string; status?: string }
}

type ToolCall = { name: string; callId: string; arguments: string }

/** Minimal transport seam so the protocol can be exercised without a socket. */
export interface GrokSocket {
  readyState: number
  send: (data: string) => void
  close: () => void
}

/** Audio chunks are sent every ~100 ms; the worklet yields 128-frame blocks. */
const SEND_INTERVAL_MS = 100
/** Rejoin the output stream a little ahead of now so scheduling stays gap-free. */
const PLAYBACK_LEAD_SECONDS = 0.05
/** Reader movement is common; one prompt refresh per short window is enough. */
const CONTEXT_UPDATE_DEBOUNCE_MS = 400
const CONNECT_TIMEOUT_MS = 15_000
export const VOICE_REQUEST_TIMEOUT_MS = 12_000
export { VOICE_MICROPHONE_TIMEOUT_MS }
/** A dropped connection while setting up (a car's mobile network) is tried again once, with a fresh secret. */
export const VOICE_CONNECT_ATTEMPTS = 2
const VOICE_CONNECT_RETRY_DELAY_MS = 1_000

/** `/api/voice-session`, or a guest's `/api/lab-voice-session` (a relay ticket and its limit). */
type VoiceSessionReply = { value?: string; model?: string; error?: string; code?: string; cause?: string; relay?: string; max_seconds?: number }

/** A setup failure worth one more try: the network or the provider, not the reader's account. */
class RetryableVoiceSetupError extends Error {}
/** Today's guest Talk trial is used: the host shows the account sheet, not an error. */
class GuestTrialRefusedError extends Error {}

/** The Worker's refusal code for a used guest trial (worker/lib/talkTrial.ts). */
export const TALK_TRIAL_USED_CODE = 'talk_trial_used'
/** The close code the Worker's relay sends when a guest trial's time is up. */
export const TALK_TRIAL_CLOSE_CODE = 4000

/** `wss://` for a same-origin (or API_BASE) path. */
function relaySocketUrl(path: string, model: string): string {
  const base = apiUrl(path)
  const origin = typeof location !== 'undefined' ? location.href : 'https://tinct.app/'
  const url = new URL(base, origin)
  url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:'
  url.searchParams.set('model', model)
  return url.toString()
}

/**
 * The setup step a Talk start failed in, counted as `talk_failed.stage`:
 * microphone permission/stream, the Web Audio graph, the single-use session
 * token from Tinct, or the provider socket until the session is ready.
 */
export type VoiceSetupStage = 'setup_mic' | 'setup_audio_context' | 'setup_token' | 'setup_socket'
export type VoiceFailStage = 'sign_in' | 'microphone' | 'connection' | 'request' | VoiceSetupStage
export const LOOKUP_ACKNOWLEDGEMENT_DELAY_MS = 1_500
/**
 * What the app has Grok say while a lookup runs long. Short and plain, taken in
 * turn so it does not repeat: never about thinking, never about the question.
 */
export const LOOKUP_ACKNOWLEDGEMENTS = ['One moment.', 'Just a second.', 'One second.', 'Looking that up.', 'Just a moment.'] as const
export const LOOKUP_ACKNOWLEDGEMENT = LOOKUP_ACKNOWLEDGEMENTS[0]
const LOOKUP_ACKNOWLEDGEMENT_TIMEOUT_MS = 5_000
/** Grok has fanned out up to 999 parallel lookups in one turn; run only this many per tool. */
export const MAX_CALLS_PER_TOOL_PER_TURN = 8
const ACKNOWLEDGED_LOOKUP_TOOLS = new Set(['search_reading_sources', 'search_personal_reading_history', 'get_book_passage'])
/** How long the app waits for a spoken playback confirmation before acting anyway. */
export const PLAYBACK_CONFIRMATION_TIMEOUT_MS = 4_000
/** How long the app lets Talk's own speech finish before starting the audiobook anyway. */
export const PLAYBACK_DRAIN_TIMEOUT_MS = 10_000

/** Tools that move or start the audiobook: said aloud first, then done. */
export function isPlaybackControlTool(name: string): boolean {
  return name === 'resume_audiobook' || isLabPlaybackSkip(name)
}

/**
 * The one line the app has Grok say when it called a playback tool without
 * saying anything first. Short and literal, so the reader knows what is about
 * to happen before the audiobook takes the speaker.
 */
export function playbackConfirmationFor(name: string, chapterLabel?: string): string {
  const chapter = (chapterLabel || '').trim()
  switch (name) {
    case 'restart_chapter': return chapter ? `Restarting ${chapter}.` : 'Restarting the chapter.'
    case 'next_chapter': return 'On to the next chapter.'
    case 'previous_chapter': return 'Back to the previous chapter.'
    case 'next_paragraph': return 'Skipping ahead a paragraph.'
    case 'previous_paragraph': return 'Going back a paragraph.'
    default: return 'Back to the book.'
  }
}
const EARLY_CAPTURE_MAX_SECONDS = 15

const CAPTURE_WORKLET = `class TinctPcmCapture extends AudioWorkletProcessor {
  process(inputs) { const channel = inputs[0] && inputs[0][0]; if (channel) this.port.postMessage(channel.slice(0)); return true }
}
registerProcessor('tinct-pcm-capture', TinctPcmCapture)`

function idle(): VoiceUiSnapshot {
  return { ...IDLE_VOICE_SNAPSHOT }
}

function toolName(tool: unknown): string | null {
  return tool && typeof tool === 'object' && typeof (tool as { name?: unknown }).name === 'string' ? (tool as { name: string }).name : null
}

/** Linear resample between the device rate and the provider rate. */
export function resampleFloat(input: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return input
  const length = Math.max(1, Math.round(input.length * toRate / fromRate))
  const output = new Float32Array(length)
  const step = fromRate / toRate
  for (let i = 0; i < length; i++) {
    const position = i * step
    const index = Math.floor(position)
    const next = Math.min(input.length - 1, index + 1)
    const fraction = position - index
    output[i] = input[index] * (1 - fraction) + input[next] * fraction
  }
  return output
}

export function floatToPcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2)
  const view = new DataView(bytes.buffer)
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true)
  }
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

export function pcm16Base64ToFloat(base64: string): Float32Array {
  const binary = atob(base64)
  const samples = new Float32Array(Math.floor(binary.length / 2))
  for (let i = 0; i < samples.length; i++) {
    const value = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8)
    samples[i] = (value >= 0x8000 ? value - 0x10000 : value) / 0x8000
  }
  return samples
}

/**
 * Grok native speech-to-speech over one WebSocket. The browser streams PCM16
 * from the microphone, the model listens, reasons and speaks itself, and
 * spoken audio is scheduled straight into an AudioContext. No transcription
 * hop, no second model, no separate TTS.
 */
export class GrokVoiceSessionController {
  private ui = idle()
  private input: StartVoiceSessionInput | null = null
  private socket: GrokSocket | null = null
  private setupAbort: AbortController | null = null
  private cancelMicrophone: (() => void) | null = null
  /** This start's microphone request: talk_failed's permission_state and fail_ms_bucket. */
  private microphone: PendingMicrophone | null = null
  /** fail() is ending the session: its own event is the record, not a cancellation. */
  private failing = false
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private captureNode: AudioWorkletNode | ScriptProcessorNode | null = null
  private captureSource: MediaStreamAudioSourceNode | null = null
  private captureSink: GainNode | null = null
  private captureModule: Promise<void> | null = null
  private lastCaptureAt = 0
  private sentAudioChunks = 0
  private outputGain: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private pendingCapture: Float32Array[] = []
  private pendingCaptureLength = 0
  private sendTimer: ReturnType<typeof setInterval> | null = null
  private sources = new Set<AudioBufferSourceNode>()
  private playhead = 0
  private generation = 0
  private ready = false
  private stopping = false
  /** When the provider session became ready: the start of billable connected time. */
  private connectedAt: number | null = null
  private readonly handlePageHide = () => this.reportConnected()
  private anchor: AudioPlaybackAnchor | null = null
  private instructions = ''
  private contextTimer: ReturnType<typeof setTimeout> | null = null
  private response: { id: string; text: string; stale: boolean; audioStarted: boolean; calls: ToolCall[]; done: boolean } | null = null
  /** A finished answer still being played out. Recorded when it ends or is interrupted. */
  private spoken: { text: string } | null = null
  private handledCalls = new Set<string>()
  private toolQueue: Promise<void> = Promise.resolve()
  private speechStoppedAt = 0
  private turnNumber = 0
  private startedAt = 0
  private visibilityListening = false
  private releaseAudioSession: (() => void) | null = null
  private lookupAcknowledgement: { resolve: () => void } | null = null
  /** A forced playback confirmation that has been sent and not yet fully generated. */
  private playbackConfirmation: { resolve: () => void } | null = null
  /** The socket opened for setup closed or errored before the session was ready. */
  private setupSocketFailed = false
  /** The setup step in progress, reported as the failure stage when a start fails. */
  private setupStage: VoiceSetupStage = 'setup_mic'
  private acknowledgementsSaid = 0
  /** Tool rounds still running: the answer to the reader's turn has not come yet. */
  private toolRoundsInFlight = 0
  /** A tool result was sent with response.create and that response has not started. */
  private followUpPending = false
  /** Between the provider's speech_started and speech_stopped: the reader has the floor. */
  private readerSpeaking = false
  /** A guest trial's length in seconds (the Worker's relay enforces it too); null signed in. */
  private trialSeconds: number | null = null
  private trialTimer: ReturnType<typeof setTimeout> | null = null

  private readonly handleVisibilityChange = () => {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible' || !this.ui.isActive) return
    // WebKit can suspend the capture graph while an iPhone is locked. Do not
    // let the first resumed watchdog tick tear down an otherwise live session;
    // give the graph a fresh interval to resume and produce frames.
    this.lastCaptureAt = Date.now()
    this.unlockLabAudioContext()
  }

  constructor(private callbacks: VoiceSessionCallbacks) {}

  getSnapshot(): VoiceUiSnapshot { return this.ui }

  private emit(update: Partial<VoiceUiSnapshot>) {
    this.ui = { ...this.ui, ...update }
    this.callbacks.onSnapshot(this.ui)
  }

  private send(event: Record<string, unknown>) {
    if (this.socket && this.socket.readyState === 1) this.socket.send(JSON.stringify(event))
  }

  /** The prompt for the current reader position. Reference text stays apart from instructions. */
  private buildInstructions(context: VoiceReaderContext, input = this.input): string {
    if (!input) return ''
    if (input.instructions) return input.instructions
    return buildGrokVoiceInstructions(input.reference ?? buildGrokReaderReference(context))
  }

  private sessionTools(input: StartVoiceSessionInput): unknown[] {
    const functions = [...(input.tools ?? [...VOICE_TOOLS, ...(input.applicationTools ?? [])])]
    return input.enableSearch === false ? functions : [...functions, { type: 'web_search' }]
  }

  unlockLabAudioContext(): void {
    if (typeof AudioContext === 'undefined') return
    if (!this.context || this.context.state === 'closed') {
      this.captureModule = null
      this.outputGain = null
      this.analyser = null
      try { this.context = new AudioContext() } catch { return }
    }
    if (this.context.state !== 'running' && this.context.state !== 'closed') void this.context.resume().catch(() => {})
  }

  /**
   * An AudioContext the hook created and resumed in the reader's tap before
   * this controller's code had loaded (useVoiceSession loads it lazily). It
   * takes the place `unlockLabAudioContext` would have made in that tap.
   */
  adoptLabAudioContext(context: AudioContext): void {
    if (this.context && this.context.state !== 'closed') {
      if (context !== this.context) void context.close().catch(() => {})
      return
    }
    this.captureModule = null
    this.outputGain = null
    this.analyser = null
    this.context = context
  }

  getAssistantLevel(): number | null {
    if (!this.analyser) return null
    const data = new Uint8Array(this.analyser.fftSize)
    this.analyser.getByteTimeDomainData(data)
    return Math.sqrt(data.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / data.length)
  }

  setMicMuted(muted: boolean): void {
    this.pendingCapture = []
    this.pendingCaptureLength = 0
    this.send({ type: 'input_audio_buffer.clear' })
    this.stream?.getAudioTracks().forEach(track => { track.enabled = !muted })
    if (!muted) this.unlockLabAudioContext()
    this.emit({ micMuted: muted })
  }

  setAssistantPace(pace: AssistantPace): void {
    this.setAssistantSpeed(ASSISTANT_PACE_SPEED[pace])
  }

  /** Talk's speaking speed, live: always inside xAI's documented 0.7-1.5. */
  setAssistantSpeed(speed: number): void {
    if (this.input) this.input.assistantSpeed = clampTalkSpeed(speed)
    this.send({ type: 'session.update', session: { audio: { output: { speed: clampTalkSpeed(speed) } } } })
  }

  /** Reader movement refreshes the prompt in place; the conversation is kept. */
  updateContext(context: VoiceReaderContext, reference?: string, instructions?: string): void {
    if (!this.input) return
    if (this.input.context.bookId !== context.bookId) { this.stop(); return }
    this.input.context = context
    if (reference !== undefined) this.input.reference = reference
    if (instructions !== undefined) this.input.instructions = instructions
    if (!this.ready) return
    if (this.contextTimer) clearTimeout(this.contextTimer)
    this.contextTimer = setTimeout(() => {
      this.contextTimer = null
      this.publishInstructions()
    }, CONTEXT_UPDATE_DEBOUNCE_MS)
  }

  private publishInstructions(): void {
    if (!this.input || !this.ready) return
    const next = this.buildInstructions(this.input.context)
    if (next === this.instructions) return
    this.instructions = next
    this.send({ type: 'session.update', session: { instructions: next } })
  }

  /**
   * talk_failed's fixed codes, the ones every Talk failure carries: the
   * permission read before the microphone request and how soon after it the
   * failure came (for the microphone step, when the browser answered).
   */
  private failureDiagnostics(stage: VoiceFailStage) {
    const microphone = this.microphone
    const failedAt = stage === 'setup_mic' ? microphone?.settledAt ?? Date.now() : Date.now()
    return talkFailedDiagnostics(microphone, this.startedAt, failedAt)
  }

  /**
   * `stage`, `reason` (the microphone step's browser error name or timeout,
   * setup_mic only), `permission_state` and `fail_ms_bucket` are fixed codes
   * counted in the funnel; the message never leaves the device.
   * `microphoneFailure` lets the reader's surface word a microphone failure in
   * the reader's language and offer typing instead.
   */
  private fail(message: string, stage: VoiceFailStage, reason?: MicrophoneFailureReason, microphoneFailure: VoiceUiSnapshot['microphoneFailure'] = null) {
    trackFunnel('talk_failed', { stage, ...(reason ? { reason } : {}), ...this.failureDiagnostics(stage) })
    this.failing = true
    try { this.stop() } finally { this.failing = false }
    this.emit({ error: message, microphoneFailure, connection: 'disconnected' })
  }

  async start(input: StartVoiceSessionInput): Promise<void> {
    // A microphone asked for in the reader's tap belongs to this start from here on.
    if (this.ui.isActive) { input.microphone?.cancel(); return }
    this.stop()
    const generation = this.generation
    this.startedAt = Date.now()
    const { microphone: earlyMicrophone, ...rest } = input
    this.input = { ...rest }
    if (earlyMicrophone) {
      this.microphone = earlyMicrophone
      this.cancelMicrophone = earlyMicrophone.cancel
      this.releaseAudioSession = earlyMicrophone.releaseAudioSession
    }
    this.anchor = input.audio.pausePlayback()?.anchor ?? null
    this.emit({ isActive: true, state: 'reading', activity: 'connecting', connection: 'connecting', mode: input.mode ?? 'conversation', error: null })
    if (!input.labGuest && !input.authToken) {
      this.fail('Sign in to ask by voice.', 'sign_in')
      this.callbacks.onNeedAuth?.()
      return
    }
    const current = () => generation === this.generation
    this.setupStage = 'setup_mic'
    try {
      // Do not mint a billable single-use provider session until microphone
      // permission has actually succeeded.
      const stream = await this.requestMicrophone(earlyMicrophone)
      if (!current()) { stream.getTracks().forEach(track => track.stop()); return }
      this.stream = stream
      for (const track of stream.getAudioTracks()) track.onended = () => {
        if (current() && this.ui.isActive) this.fail('Microphone disconnected. Reconnect to continue.', 'microphone')
      }
      // Capture immediately after permission succeeds. Until session.updated,
      // flushCapture retains a bounded local buffer; this preserves a first
      // statement spoken while the ephemeral token and socket are connecting.
      this.setupStage = 'setup_audio_context'
      if (typeof AudioContext !== 'undefined') this.startCapture()
      for (let attempt = 1; ; attempt += 1) {
        try {
          await this.connect(input, generation)
          break
        } catch (error) {
          if (!current()) return
          if (!(error instanceof RetryableVoiceSetupError) || attempt >= VOICE_CONNECT_ATTEMPTS) throw error
          this.closeSetupSocket()
          await new Promise(resolve => setTimeout(resolve, VOICE_CONNECT_RETRY_DELAY_MS))
          if (!current()) return
        }
      }
      if (!current()) return
      this.callbacks.onUsage?.()
      this.callbacks.onLatency?.({ kind: 'session_setup', at: Date.now(), sessionSetupMs: Date.now() - this.startedAt, model: GROK_VOICE_MODEL })
    } catch (error) {
      if (!current()) return
      if (error instanceof GuestTrialRefusedError) {
        this.stop()
        this.callbacks.onGuestTrial?.('refused')
        return
      }
      const stage = this.setupStage
      this.fail(error instanceof Error ? error.message : 'Could not start voice.', stage,
        stage === 'setup_mic' ? microphoneFailureReason(error) : undefined,
        stage === 'setup_mic' && error instanceof MicrophoneRequestError ? error.failure : null)
    }
  }

  /** The guest trial's two minutes are up: end the call like a normal end, then tell the host. */
  private endGuestTrial(generation: number): void {
    if (generation !== this.generation || !this.ui.isActive) return
    this.stop()
    this.callbacks.onGuestTrial?.('ended')
  }

  /**
   * The microphone asked for in the reader's tap, or (a start outside a tap:
   * Reconnect, tests) asked for now. Permission can outlive a cancelled start;
   * the request stops any late stream itself.
   */
  private requestMicrophone(early?: StartVoiceSessionInput['microphone']): Promise<MediaStream> {
    const microphone = early ?? requestTalkMicrophone()
    this.microphone = microphone
    this.cancelMicrophone = microphone.cancel
    this.releaseAudioSession = microphone.releaseAudioSession
    const settled = () => { if (this.cancelMicrophone === microphone.cancel) this.cancelMicrophone = null }
    return microphone.stream.then(stream => { settled(); return stream }, error => { settled(); throw error })
  }

  /** Bound both the HTTP request and its body, before the socket timeout starts. */
  private async requestSession(input: StartVoiceSessionInput): Promise<{ response: Response; data: VoiceSessionReply }> {
    const abort = new AbortController()
    this.setupAbort = abort
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; abort.abort() }, VOICE_REQUEST_TIMEOUT_MS)
    let removeAbortListener = () => {}
    try {
      const cancelled = new Promise<never>((_resolve, reject) => {
        const onAbort = () => reject(new Error('Voice setup cancelled.'))
        abort.signal.addEventListener('abort', onAbort, { once: true })
        removeAbortListener = () => abort.signal.removeEventListener('abort', onAbort)
      })
      const request = (async () => {
        const response = await fetch(apiUrl(input.labGuest && !input.authToken ? '/api/lab-voice-session' : '/api/voice-session'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...internalTrafficHeaders(), ...(input.authToken ? { Authorization: `Bearer ${input.authToken}` } : {}) },
          body: '{}',
          signal: abort.signal,
        })
        const data = await response.json().catch(() => ({})) as VoiceSessionReply
        return { response, data }
      })()
      return await Promise.race([request, cancelled])
    } catch {
      throw new RetryableVoiceSetupError(timedOut
        ? 'Voice setup timed out. Please try again, or type your question.'
        : 'Voice could not reach Tinct. Check your connection and try again.')
    } finally {
      clearTimeout(timer)
      removeAbortListener()
      if (this.setupAbort === abort) this.setupAbort = null
    }
  }

  /** One setup attempt: mint a single-use secret, open the socket, wait for the session. */
  private async connect(input: StartVoiceSessionInput, generation: number): Promise<void> {
    this.setupStage = 'setup_token'
    const { response, data } = await this.requestSession(input)
    if (generation !== this.generation) return
    if (!response.ok || !data.value) {
      if (data.code === TALK_TRIAL_USED_CODE) throw new GuestTrialRefusedError(data.error || 'Talk trial used')
      if (response.status === 401) this.callbacks.onNeedAuth?.()
      if (response.status === 402) this.callbacks.onInsufficientBalance?.()
      // A spent guest day says sign in; a provider limit is calm (both final for this attempt).
      if (data.code === 'ai_resting') throw new Error(data.cause === 'guest_ceiling' ? LAB_COPY.guestAiUsedUp : LAB_COPY.aiResting)
      const message = data.error || 'Voice could not start. Please try again.'
      // The account's own limits are final; the provider or the network may recover.
      throw response.status >= 500 || response.status === 408 ? new RetryableVoiceSetupError(message) : new Error(message)
    }
    this.setupSocketFailed = false
    this.setupStage = 'setup_socket'
    // A guest's trial: the session runs through Tinct's relay, which ends it at max_seconds.
    const relay = typeof data.relay === 'string' && data.relay.startsWith('/api/') ? data.relay : null
    if (relay && this.trialSeconds === null) this.callbacks.onGuestTrial?.('started')
    this.trialSeconds = relay && typeof data.max_seconds === 'number' && data.max_seconds > 0 ? data.max_seconds : null
    const socket = this.openSocket(data.value, data.model || GROK_VOICE_MODEL, relay)
    this.socket = socket
    await this.awaitReady(generation)
  }

  /** Drop a socket that failed during setup without ending the session being set up. */
  private closeSetupSocket(): void {
    const socket = this.socket
    this.socket = null
    this.setupSocketFailed = false
    try { socket?.close() } catch { /* already closed */ }
  }

  private openSocket(secret: string, model: string, relay: string | null = null): WebSocket {
    const generation = this.generation
    const socket = relay
      ? new WebSocket(relaySocketUrl(relay, model), [`tinct-ticket.${secret}`])
      : new WebSocket(`${GROK_REALTIME_URL}?model=${encodeURIComponent(model)}`, [`xai-client-secret.${secret}`])
    socket.addEventListener('message', event => {
      if (generation !== this.generation) return
      try { this.handleEvent(JSON.parse(String(event.data)) as GrokEvent) } catch { /* Ignore malformed frames. */ }
    })
    const lost = (event?: Event) => {
      if (generation !== this.generation || !this.ui.isActive || this.stopping || socket !== this.socket) return
      // The relay closed a guest trial at its limit: a graceful end, not a lost connection.
      if (relay && (event as CloseEvent | undefined)?.code === TALK_TRIAL_CLOSE_CODE) { this.endGuestTrial(generation); return }
      // Before the session is ready this is a setup failure the start loop may retry.
      if (!this.ready) { this.setupSocketFailed = true; return }
      this.fail('Voice connection lost. Reconnect to continue.', 'connection')
    }
    socket.addEventListener('close', lost)
    socket.addEventListener('error', lost)
    return socket
  }

  private awaitReady(generation: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const started = Date.now()
      const poll = () => {
        if (generation !== this.generation) { resolve(); return }
        if (this.ready) { resolve(); return }
        if (this.ui.error) { reject(new Error(this.ui.error)); return }
        if (this.setupSocketFailed) { reject(new RetryableVoiceSetupError('Voice connection lost. Reconnect to continue.')); return }
        if (Date.now() - started > CONNECT_TIMEOUT_MS) { reject(new RetryableVoiceSetupError('Voice did not connect. Please try again.')); return }
        setTimeout(poll, 50)
      }
      poll()
    })
  }

  /** Exposed for deterministic protocol regression tests. */
  handleEvent(event: GrokEvent): void {
    const input = this.input
    if (!input) return
    // A cancellation can arrive after the next response has already started.
    // It must never clear that response or mix its audio/transcript with it.
    const responseId = event.response_id ?? event.response?.id
    if (event.type !== 'response.created' && event.type.startsWith('response.') &&
      responseId && this.response?.id && responseId !== this.response.id) return
    switch (event.type) {
      case 'session.created': {
        this.instructions = this.buildInstructions(input.context)
        this.send({
          type: 'session.update',
          session: {
            voice: grokVoiceFor(input.voicePersona ?? 'male'),
            instructions: this.instructions,
            turn_detection: { type: 'server_vad' },
            tools: this.sessionTools(input),
            audio: {
              input: { format: { type: 'audio/pcm', rate: GROK_AUDIO_RATE } },
              output: { format: { type: 'audio/pcm', rate: GROK_AUDIO_RATE }, ...(input.assistantSpeed != null ? { speed: clampTalkSpeed(input.assistantSpeed) } : input.assistantPace ? { speed: ASSISTANT_PACE_SPEED[input.assistantPace] } : {}) },
            },
          },
        })
        return
      }
      case 'session.updated': {
        if (this.ready) return
        this.ready = true
        this.connectedAt = Date.now()
        if (this.trialSeconds !== null) {
          const generation = this.generation
          this.trialTimer = setTimeout(() => this.endGuestTrial(generation), this.trialSeconds * 1000)
        }
        if (typeof window !== 'undefined') window.addEventListener('pagehide', this.handlePageHide)
        try { if (!this.captureSource) this.startCapture() }
        catch (error) { this.fail(error instanceof Error ? error.message : 'Microphone capture could not start. Reconnect to continue.', 'microphone'); return }
        this.emit({ connection: 'connected', activity: 'listening', state: 'listening' })
        if (input.greeting) {
          this.send({ type: 'response.create', response: { instructions: `The reader opened this conversation to prepare for the book. Say this opening line now, once: ${JSON.stringify(input.greeting)} Then wait for the reader. Keep the introduction spoiler-free unless asked otherwise.` } })
        }
        return
      }
      case 'input_audio_buffer.speech_started': {
        if (!this.ui.userSpeechStarted && this.callbacks.onBeforeUserTurn?.() === false) { this.stop(); return }
        this.turnNumber++
        this.readerSpeaking = true
        this.interruptAssistant()
        this.emit({ userSpeechStarted: true, activity: 'listening', state: 'listening' })
        return
      }
      case 'input_audio_buffer.speech_stopped': {
        this.speechStoppedAt = Date.now()
        this.readerSpeaking = false
        this.emit({ activity: 'preparing_answer', state: 'answering' })
        return
      }
      case 'conversation.item.input_audio_transcription.completed': {
        const text = (event.transcript || '').replace(/�/g, '').trim()
        if (/[\p{L}\p{N}]/u.test(text)) this.callbacks.onTurn('user', text)
        return
      }
      case 'response.created': {
        this.response = { id: event.response?.id || '', text: '', stale: false, audioStarted: false, calls: [], done: false }
        this.followUpPending = false
        if (this.ui.activity === 'listening') this.emit({ activity: 'preparing_answer', state: 'answering' })
        return
      }
      case 'response.output_audio.delta':
      case 'response.audio.delta': {
        const response = this.response
        if (!response || response.stale || !event.delta) return
        if (!response.audioStarted) {
          response.audioStarted = true
          if (this.speechStoppedAt) {
            this.callbacks.onLatency?.({ kind: 'turn', at: Date.now(), turnNumber: this.turnNumber, speechStoppedToFirstAudioMs: Date.now() - this.speechStoppedAt, model: GROK_VOICE_MODEL })
            this.speechStoppedAt = 0
          }
        }
        this.schedulePlayback(event.delta)
        return
      }
      case 'response.output_audio_transcript.delta':
      case 'response.audio_transcript.delta':
      case 'response.text.delta': {
        if (this.response && !this.response.stale) this.response.text += event.delta || ''
        return
      }
      case 'response.function_call_arguments.done': {
        if (!event.name || !event.call_id) return
        const known = [...(input.tools ?? [...VOICE_TOOLS, ...(input.applicationTools ?? [])])].some(tool => toolName(tool) === event.name)
        // Provider-side tools such as web_search finish on the server; only application functions run here.
        if (!known && event.name !== 'end_voice_session' && event.name !== 'resume_audiobook' && event.name !== 'hold_voice_session') return
        this.response?.calls.push({ name: event.name, callId: event.call_id, arguments: event.arguments || '{}' })
        return
      }
      case 'response.done': {
        const response = this.response
        if (!response) return
        response.done = true
        const cancelled = event.response?.status === 'cancelled' || response.stale
        const text = response.text.replace(/�/g, '').trim()
        const spoken = /[\p{L}\p{N}]/u.test(text)
        if (spoken && (cancelled || this.sources.size === 0)) this.callbacks.onTurn('assistant', text, cancelled ? { cancelled: true } : undefined)
        else if (spoken) this.spoken = { text }
        if (!cancelled && response.calls.length) this.runToolCalls(response.calls, spoken || response.audioStarted)
        this.response = null
        if (this.playbackConfirmation) {
          const confirmation = this.playbackConfirmation
          this.playbackConfirmation = null
          confirmation.resolve()
        }
        if (this.lookupAcknowledgement) {
          const acknowledgement = this.lookupAcknowledgement
          this.lookupAcknowledgement = null
          acknowledgement.resolve()
        }
        this.settleAfterAudio()
        return
      }
      case 'error': {
        if (isBenignRealtimeError(event.error?.message)) return
        this.fail(event.error?.message || 'Voice could not complete that request. Reconnect to continue.', 'request')
        return
      }
      default:
        return
    }
  }

  /** The reader spoke over the assistant: stop what is playing and drop the rest of that answer. */
  private interruptAssistant(): void {
    const response = this.response
    if (response && !response.done) {
      response.stale = true
      this.send({ type: 'response.cancel' })
    } else if (response && this.sources.size) {
      response.stale = true
    }
    if (this.sources.size) {
      this.stopPlayback()
      if (this.spoken) {
        // The answer had finished generating but the reader cut it off: keep what was said as interrupted.
        this.callbacks.onTurn('assistant', this.spoken.text, { cancelled: true })
        this.spoken = null
      }
      if (response) {
        const text = response.text.replace(/�/g, '').trim()
        if (/[\p{L}\p{N}]/u.test(text)) this.callbacks.onTurn('assistant', text, { cancelled: true })
        response.text = ''
        if (response.done) this.response = null
      }
    }
  }

  /**
   * Before a playback tool acts, the reader hears what is about to happen and
   * the companion finishes speaking. Without this the audiobook either started
   * with no word of warning (a bare tool call) or cut the confirmation off
   * mid-word, because the tool ran when the answer finished *generating*, not
   * when it finished *playing*, and starting playback stops Talk's audio.
   */
  private async confirmPlaybackControl(call: ToolCall, spoken: boolean, generation: number): Promise<void> {
    if (!spoken && generation === this.generation && this.ui.isActive) {
      const heard = new Promise<void>(resolve => { this.playbackConfirmation = { resolve } })
      this.send({ type: 'conversation.item.create', item: {
        type: 'force_message', role: 'assistant', interruptible: true,
        content: [{ type: 'output_text', text: playbackConfirmationFor(call.name, this.input?.context.chapterLabel) }],
      } })
      let timer: ReturnType<typeof setTimeout> | undefined
      await Promise.race([heard, new Promise<void>(resolve => { timer = setTimeout(resolve, PLAYBACK_CONFIRMATION_TIMEOUT_MS) })])
      clearTimeout(timer)
      this.playbackConfirmation = null
    }
    await this.untilSpeechDrained(generation)
  }

  /** Resolves once nothing of Talk's is generating or still playing (bounded). */
  private untilSpeechDrained(generation: number): Promise<void> {
    const started = Date.now()
    return new Promise(resolve => {
      const poll = () => {
        if (generation !== this.generation) { resolve(); return }
        const generating = Boolean(this.response && !this.response.done)
        if ((!generating && this.sources.size === 0) || Date.now() - started > PLAYBACK_DRAIN_TIMEOUT_MS) { resolve(); return }
        setTimeout(poll, 50)
      }
      poll()
    })
  }

  private runToolCalls(calls: ToolCall[], spokeFirst = false): void {
    const generation = this.generation
    // "Take me back to the book" often arrives with a goodbye too. The resume carries the
    // reader's place, so it must run before anything that ends the session.
    const ordered = [...calls].sort((a, b) => Number(b.name === 'resume_audiobook') - Number(a.name === 'resume_audiobook'))
    this.toolRoundsInFlight++
    this.toolQueue = this.toolQueue.then(async () => {
      let hasOutput = false
      let confirmed = false
      const guidance: string[] = []
      const perTool = new Map<string, number>()
      for (const call of ordered) {
        if (generation !== this.generation) return
        if (this.handledCalls.has(call.callId)) continue
        this.handledCalls.add(call.callId)
        const count = (perTool.get(call.name) ?? 0) + 1
        perTool.set(call.name, count)
        if (count > MAX_CALLS_PER_TOOL_PER_TURN) {
          hasOutput = true
          this.send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: call.callId, output: JSON.stringify({ ok: false, reason: 'skipped_too_many_parallel_calls' }) } })
          continue
        }
        if (isPlaybackControlTool(call.name) && !confirmed) {
          confirmed = true
          await this.confirmPlaybackControl(call, spokeFirst, generation)
          if (generation !== this.generation) return
        }
        let acknowledgementWait: Promise<void> | null = null
        const acknowledgementTimer = ACKNOWLEDGED_LOOKUP_TOOLS.has(call.name) ? setTimeout(() => {
          if (generation !== this.generation || !this.ui.isActive) return
          acknowledgementWait = new Promise<void>(resolve => { this.lookupAcknowledgement = { resolve } })
          const text = LOOKUP_ACKNOWLEDGEMENTS[this.acknowledgementsSaid++ % LOOKUP_ACKNOWLEDGEMENTS.length]
          this.send({ type: 'conversation.item.create', item: {
            type: 'force_message', role: 'assistant', interruptible: true,
            content: [{ type: 'output_text', text }],
          } })
        }, LOOKUP_ACKNOWLEDGEMENT_DELAY_MS) : null
        let result: { output: unknown; responseInstructions?: string }
        try { result = await this.runTool(call) } catch { result = { output: { ok: false, error: 'The action could not be completed.' } } }
        if (acknowledgementTimer) clearTimeout(acknowledgementTimer)
        if (acknowledgementWait) {
          await Promise.race([
            acknowledgementWait,
            new Promise<void>(resolve => setTimeout(resolve, LOOKUP_ACKNOWLEDGEMENT_TIMEOUT_MS)),
          ])
        }
        if (generation !== this.generation) return
        if (result.output === undefined) continue
        this.send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: call.callId, output: JSON.stringify(result.output) } })
        // A move already confirmed aloud needs no second spoken answer: keep listening.
        if (confirmed && isLabPlaybackSkip(call.name)) continue
        hasOutput = true
        if (result.responseInstructions) guidance.push(result.responseInstructions)
      }
      // Answer once, with the whole lookup batch. Responding after the first
      // result can start an answer that the remaining evidence contradicts.
      if (hasOutput && generation === this.generation) {
        this.followUpPending = true
        const instructions = [...new Set(guidance)].join('\n\n')
        this.send({ type: 'response.create', ...(instructions ? { response: { instructions: this.withSessionInstructions(instructions) } } : {}) })
      }
    }).catch(() => { /* Individual tool failures return a result above. */ }).finally(() => {
      if (generation !== this.generation) return
      this.toolRoundsInFlight = Math.max(0, this.toolRoundsInFlight - 1)
      this.settleAfterAudio()
    })
  }

  /**
   * Per-response instructions replace the session prompt for that response, so a
   * tool follow-up keeps Tinct's prompt and reference and adds its guidance last.
   */
  private withSessionInstructions(guidance: string): string {
    return this.instructions ? `${this.instructions}\n\nFor this response: ${guidance}` : guidance
  }

  private async runTool(call: ToolCall): Promise<{ output: unknown; responseInstructions?: string }> {
    const input = this.input
    if (!input) return { output: { ok: false, error: 'Session ended' } }
    let args: Record<string, unknown> = {}
    try { args = JSON.parse(call.arguments || '{}') as Record<string, unknown> } catch { args = {} }
    // Session-ending controls return nothing: there is no session left to continue.
    if (call.name === 'resume_audiobook') { this.explicitResume(typeof args.play_audio === 'boolean' ? args.play_audio : undefined); return { output: undefined } }
    if (call.name === 'end_voice_session') { this.stop(); this.callbacks.onEndRequested?.(); return { output: undefined } }
    if (call.name === 'hold_voice_session') return { output: { ok: true }, responseInstructions: 'Stay in the conversation and listen. Do not resume the book.' }
    if (call.name === 'set_playback_speed') {
      const rate = parseSetPlaybackSpeedArguments(call.arguments)
      if (rate == null || !input.audio.setPlaybackSpeed) return { output: { ok: false } }
      input.audio.setPlaybackSpeed(rate)
      return { output: { ok: true, rate }, responseInstructions: 'Confirm the new audiobook speed in one short sentence.' }
    }
    if (call.name === 'set_assistant_pace') {
      const pace = parseAssistantPace(call.arguments)
      if (!pace) return { output: { ok: false } }
      this.setAssistantPace(pace)
      this.callbacks.onSetAssistantPace?.(pace)
      return { output: { ok: true, pace } }
    }
    if (isLabPlaybackSkip(call.name)) {
      if (!input.audio.skipPlayback) return { output: { ok: false } }
      const outcome = await input.audio.skipPlayback(call.name)
      if (this.input === input && outcome?.resumePlayback) { this.explicitResume(); return { output: undefined } }
      return { output: { ok: true, outcome }, responseInstructions: 'Confirm the move in one short sentence and keep listening.' }
    }
    const allowed = [...(input.tools ?? input.applicationTools ?? [])].some(tool => toolName(tool) === call.name)
    if (!allowed || !this.callbacks.onApplicationTool) return { output: { ok: false, error: 'Unknown control' } }
    const result = await this.callbacks.onApplicationTool(call.name, args, call.callId)
    return { output: result.output, responseInstructions: result.responseInstructions }
  }

  explicitResume(playAudio?: boolean): void {
    const input = this.input
    const context = input?.context
    const anchor = this.anchor ?? (context ? {
      bookId: context.bookId ?? '',
      editionKey: context.editionKey ?? '',
      chapterNumber: context.chapterNumber ?? 1,
      paragraphIndex: context.paragraphIndex ?? 0,
      paragraphNumber: (context.paragraphIndex ?? 0) + 1,
      offsetSeconds: 0,
    } : null)
    this.stop()
    if (input && anchor) input.audio.resumePlayback(anchor, playAudio)
  }

  // ----- microphone capture -----

  private startCapture(): void {
    const stream = this.stream
    if (!stream || typeof AudioContext === 'undefined') throw new Error('Microphone capture is unavailable. Reconnect to continue.')
    this.unlockLabAudioContext()
    const context = this.context
    if (!context) throw new Error('Audio could not start. Reconnect to continue.')
    const generation = this.generation
    const current = () => generation === this.generation
    const source = context.createMediaStreamSource(stream)
    this.captureSource = source
    this.lastCaptureAt = Date.now()
    this.sentAudioChunks = 0
    if (typeof document !== 'undefined' && !this.visibilityListening) {
      document.addEventListener('visibilitychange', this.handleVisibilityChange)
      this.visibilityListening = true
    }
    const onChunk = (chunk: Float32Array) => {
      if (!current()) return
      this.lastCaptureAt = Date.now()
      if (this.ui.micMuted) return
      this.pendingCapture.push(resampleFloat(chunk, context.sampleRate, GROK_AUDIO_RATE))
      this.pendingCaptureLength += this.pendingCapture[this.pendingCapture.length - 1].length
      const maximum = GROK_AUDIO_RATE * EARLY_CAPTURE_MAX_SECONDS
      while (this.pendingCaptureLength > maximum && this.pendingCapture.length > 1) {
        this.pendingCaptureLength -= this.pendingCapture.shift()!.length
      }
      // Delivery follows captured frames even if background timers are
      // throttled. The interval still flushes a final, shorter batch.
      if (this.pendingCaptureLength >= GROK_AUDIO_RATE * SEND_INTERVAL_MS / 1000) this.flushCapture()
    }
    // Keep the microphone graph connected to an inaudible destination. A
    // zero-output worklet is not a reliable continuously rendered graph.
    const sink = context.createGain()
    sink.gain.value = 0
    sink.connect(context.destination)
    this.captureSink = sink
    const fallback = () => {
      if (!current()) return
      try { this.startScriptCapture(context, source, sink, onChunk) }
      catch { this.fail('Microphone capture could not start. Reconnect to continue.', 'microphone') }
    }
    if (typeof AudioWorkletNode !== 'undefined' && context.audioWorklet && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
      if (!this.captureModule) {
        const url = URL.createObjectURL(new Blob([CAPTURE_WORKLET], { type: 'application/javascript' }))
        this.captureModule = context.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url))
      }
      void this.captureModule.then(() => {
        if (!current()) return
        const node = new AudioWorkletNode(context, 'tinct-pcm-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1 })
        node.port.onmessage = message => onChunk(message.data as Float32Array)
        node.onprocessorerror = () => { if (current()) this.fail('Microphone capture stopped. Reconnect to continue.', 'microphone') }
        source.connect(node)
        node.connect(sink)
        this.captureNode = node
      }).catch(fallback)
    } else fallback()
    if (!current()) return
    this.sendTimer = setInterval(() => {
      if (!current()) return
      // A hidden-page gap is not proof that capture died. Only the watchdog
      // is visibility-gated; captured audio must still reach the conversation.
      const visible = typeof document === 'undefined' || document.visibilityState !== 'hidden'
      if (visible && context.state !== 'running') void context.resume().catch(() => {})
      if (visible && Date.now() - this.lastCaptureAt > 5000) {
        this.fail('Microphone audio stopped reaching the conversation. Reconnect to continue.', 'microphone')
        return
      }
      this.flushCapture()
    }, SEND_INTERVAL_MS)
  }

  private startScriptCapture(context: AudioContext, source: MediaStreamAudioSourceNode, sink: GainNode, onChunk: (chunk: Float32Array) => void): void {
    if (typeof context.createScriptProcessor !== 'function') throw new Error('Audio capture unavailable')
    const node = context.createScriptProcessor(2048, 1, 1)
    node.onaudioprocess = event => onChunk(event.inputBuffer.getChannelData(0).slice(0))
    source.connect(node)
    node.connect(sink)
    this.captureNode = node
  }

  /** Counts and device state only; never audio, text or credentials. */
  getCaptureDiagnostics() {
    return { context: this.context?.state ?? 'absent', track: this.stream?.getAudioTracks()[0]?.readyState ?? 'absent',
      framesAgoMs: this.lastCaptureAt ? Date.now() - this.lastCaptureAt : null,
      sentChunks: this.sentAudioChunks, socket: this.socket?.readyState ?? null }
  }

  private flushCapture(): void {
    if (!this.pendingCaptureLength || !this.ready || this.socket?.readyState !== 1) return
    const merged = new Float32Array(this.pendingCaptureLength)
    let offset = 0
    for (const chunk of this.pendingCapture) { merged.set(chunk, offset); offset += chunk.length }
    this.pendingCapture = []
    this.pendingCaptureLength = 0
    if (!this.ui.micMuted) {
      this.send({ type: 'input_audio_buffer.append', audio: floatToPcm16Base64(merged) })
      this.sentAudioChunks++
    }
  }

  // ----- assistant playback -----

  private schedulePlayback(base64: string): void {
    const context = this.context
    if (!context) return
    const samples = pcm16Base64ToFloat(base64)
    if (!samples.length) return
    if (!this.outputGain) {
      this.outputGain = context.createGain()
      this.analyser = context.createAnalyser()
      this.outputGain.connect(this.analyser)
      this.analyser.connect(context.destination)
    }
    const buffer = context.createBuffer(1, samples.length, GROK_AUDIO_RATE)
    buffer.getChannelData(0).set(samples)
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(this.outputGain)
    const startAt = Math.max(this.playhead, context.currentTime + PLAYBACK_LEAD_SECONDS)
    source.start(startAt)
    this.playhead = startAt + buffer.duration
    this.sources.add(source)
    source.onended = () => this.onSourceEnded(source)
    if (this.ui.activity !== 'speaking') this.emit({ activity: 'speaking', state: 'answering' })
  }

  /** The last scheduled buffer finished: the answer has actually been heard. */
  private onSourceEnded(source: AudioBufferSourceNode): void {
    this.sources.delete(source)
    if (this.sources.size !== 0 || !this.ui.isActive) return
    // A holding phrase played and the answer is still being made (a web search in the same response).
    if (this.response && !this.response.done) { if (this.ui.activity === 'speaking') this.emit({ activity: 'preparing_answer', state: 'answering' }); return }
    if (this.spoken) { this.callbacks.onTurn('assistant', this.spoken.text); this.spoken = null }
    this.settleAfterAudio()
  }

  /**
   * Nothing is playing. Listening only when the reader's turn has been answered;
   * while a lookup runs or its answer has not started, the assistant is still
   * preparing it, even after a holding phrase.
   */
  private settleAfterAudio(): void {
    if (this.sources.size !== 0 || !this.ui.isActive || this.readerSpeaking) return
    if (this.response && !this.response.done) return
    if (this.toolRoundsInFlight > 0 || this.followUpPending) {
      if (this.ui.activity !== 'preparing_answer') this.emit({ activity: 'preparing_answer', state: 'answering' })
      return
    }
    if (this.ui.activity !== 'listening') this.emit({ activity: 'listening', state: 'listening' })
  }

  private stopPlayback(): void {
    for (const source of this.sources) {
      source.onended = null
      try { source.stop() } catch { /* already ended */ }
    }
    this.sources.clear()
    this.playhead = 0
    if (this.ui.isActive && this.ui.activity === 'speaking') this.emit({ activity: 'listening', state: 'listening' })
  }

  /** Report connected seconds once (session end or page hide) for the cost ledger. */
  private reportConnected(): void {
    if (this.connectedAt === null) return
    const seconds = (Date.now() - this.connectedAt) / 1000
    this.connectedAt = null
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', this.handlePageHide)
    reportTalkSeconds({ seconds, authToken: this.input?.authToken, bookId: this.input?.context?.bookId })
  }

  stop(): void {
    // Closed while the microphone prompt was still unanswered: counted, so a
    // start that ends silently is visible next to the failures.
    if (this.cancelMicrophone && this.ui.isActive && !this.failing) trackFunnel('talk_failed', { stage: 'setup_mic', reason: 'cancelled', ...talkFailedDiagnostics(this.microphone, this.startedAt) })
    this.microphone = null
    this.reportConnected()
    this.stopping = true
    this.generation++
    this.setupAbort?.abort()
    this.setupAbort = null
    this.cancelMicrophone?.()
    this.cancelMicrophone = null
    this.ready = false
    if (this.contextTimer) { clearTimeout(this.contextTimer); this.contextTimer = null }
    if (this.trialTimer) { clearTimeout(this.trialTimer); this.trialTimer = null }
    this.trialSeconds = null
    if (this.sendTimer) { clearInterval(this.sendTimer); this.sendTimer = null }
    if (typeof document !== 'undefined' && this.visibilityListening) {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange)
      this.visibilityListening = false
    }
    this.pendingCapture = []
    this.pendingCaptureLength = 0
    this.stopPlayback()
    if (this.spoken) { this.callbacks.onTurn('assistant', this.spoken.text, { cancelled: true }); this.spoken = null }
    const response = this.response
    if (response) {
      const text = response.text.replace(/�/g, '').trim()
      if (/[\p{L}\p{N}]/u.test(text)) this.callbacks.onTurn('assistant', text, { cancelled: !response.done })
    }
    this.response = null
    if (this.captureNode && 'port' in this.captureNode) { this.captureNode.port.onmessage = null; this.captureNode.port.close() }
    if (this.captureNode && 'onaudioprocess' in this.captureNode) this.captureNode.onaudioprocess = null
    try { this.captureSink?.disconnect() } catch { /* ignore */ }
    this.captureSink = null
    try { this.captureNode?.disconnect() } catch { /* ignore */ }
    try { this.captureSource?.disconnect() } catch { /* ignore */ }
    this.captureNode = null
    this.captureSource = null
    this.stream?.getTracks().forEach(track => { track.onended = null; track.stop() })
    this.stream = null
    this.releaseAudioSession?.()
    this.releaseAudioSession = null
    try { this.socket?.close() } catch { /* ignore */ }
    this.socket = null
    this.instructions = ''
    this.handledCalls.clear()
    if (this.lookupAcknowledgement) {
      this.lookupAcknowledgement.resolve()
      this.lookupAcknowledgement = null
    }
    if (this.playbackConfirmation) {
      this.playbackConfirmation.resolve()
      this.playbackConfirmation = null
    }
    this.toolQueue = Promise.resolve()
    this.setupSocketFailed = false
    this.toolRoundsInFlight = 0
    this.followUpPending = false
    this.readerSpeaking = false
    this.acknowledgementsSaid = 0
    this.turnNumber = 0
    this.speechStoppedAt = 0
    this.input = null
    this.anchor = null
    this.stopping = false
    this.ui = idle()
    this.callbacks.onSnapshot(this.ui)
  }

  dispose(): void {
    this.stop()
    try { void this.context?.close() } catch { /* ignore */ }
    this.context = null
    this.outputGain = null
    this.analyser = null
  }
}
