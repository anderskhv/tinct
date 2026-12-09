import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../types'
import type { GrokVoiceSessionController } from '../voice/GrokVoiceSessionController'
import { IDLE_VOICE_SNAPSHOT, type VoiceAudioEngine, type VoiceUiSnapshot } from '../voice/session'
import type { AssistantPace } from '../lab/labAsk'
import { nearbyParagraphWindow } from '../voice/context'
import { holdScreenWakeLock } from '../lab/wakeLock'
import { trackFunnel } from '../utils/funnel'
import { requestTalkMicrophone, talkFailedDiagnostics, VOICE_MICROPHONE_TIMEOUT_MS, watchMicrophonePermission, type PendingMicrophone } from '../voice/microphoneRequest'
import type { AudioPlaybackAnchor, AudioPlaybackPause, VoiceApplicationToolHandler, VoiceLatencySample, VoiceReaderContext, VoiceReaderProfile, VoiceSessionMode } from '../voice/types'

type VoiceControllerModule = typeof import('../voice/GrokVoiceSessionController')
let controllerModule: Promise<VoiceControllerModule> | null = null

/**
 * The Talk session code (the Grok realtime controller), fetched on first use
 * rather than with the reader: a reader who never talks never downloads it.
 * The reader warms it once its first page is up (the `warm` option).
 */
export function loadVoiceSessionController(): Promise<VoiceControllerModule> {
  controllerModule ??= import('../voice/GrokVoiceSessionController').catch((error) => {
    controllerModule = null
    throw error
  })
  return controllerModule
}

let voiceMessageId = 0
function nextVoiceMessageId() {
  return `voice_${Date.now()}_${++voiceMessageId}`
}

export interface UseVoiceSessionOptions {
  authToken: string | null
  isAnonymous: boolean
  /** Lab reader / library guest path. Production App.tsx leaves this unset. */
  labGuest?: boolean
  bookId: string
  bookTitle: string
  bookAuthor: string
  /** An essay collection or anthology: who wrote the current chapter (companion/authorship.ts). */
  authorship?: VoiceReaderContext['authorship']
  editionKey?: string
  editionLabel?: string
  chapterNumber: number
  chapterTitle: string
  readingObjective?: string
  chapterParagraphs: string[]
  paragraphIndex: number
  pageNumber?: number
  totalPages?: number
  visibleText: string
  readerProfile?: VoiceReaderProfile
  isAudioPlaying: boolean
  pausePlayback: () => AudioPlaybackPause | null
  resumePlayback: (anchor: AudioPlaybackAnchor, playAudio?: boolean) => void
  recordMessage: (message: ChatMessage, chapterNumber: number, paragraphIndex?: number) => void
  appendLocalMessage: (message: ChatMessage) => void
  onNeedAuth: () => void
  onInsufficientBalance: () => void
  onUsage?: () => void
  onBeforeUserTurn?: () => boolean
  /** A signed-out guest's Talk trial (VoiceSessionCallbacks.onGuestTrial). */
  onGuestTrial?: (event: 'started' | 'ended' | 'refused') => void
  onEndConversation?: () => void
  mode?: VoiceSessionMode
  /** Replaces the whole Tinct prompt (the library assistant). The reader leaves this unset. */
  instructions?: string
  /** Reference material (data, not instructions) for the reader's position and recent conversation. */
  reference?: string
  tools?: readonly unknown[]
  /** Production-owned functions appended to the base voice controls. */
  applicationTools?: readonly unknown[]
  onApplicationTool?: VoiceApplicationToolHandler
  /** Clears session-scoped application state such as the voice undo stack. */
  onSessionStart?: () => void
  /** Lab reader only. */
  setPlaybackSpeed?: (rate: number) => void
  skipPlayback?: VoiceAudioEngine['skipPlayback']
  assistantPace?: AssistantPace
  /** Talk's saved speaking speed, applied when the session starts. */
  assistantSpeed?: number
  onSetAssistantPace?: (pace: AssistantPace) => void
  voicePersona?: 'female' | 'male'
  /**
   * Load the session code now (default). The reader passes false until its
   * first page is on screen; Start loads it on demand either way.
   */
  warm?: boolean
}

export function useVoiceSession(options: UseVoiceSessionOptions) {
  const [ui, setUi] = useState<VoiceUiSnapshot>(IDLE_VOICE_SNAPSHOT)
  const [latencySamples, setLatencySamples] = useState<VoiceLatencySample[]>([])
  const optionsRef = useRef(options)
  optionsRef.current = options
  const controllerRef = useRef<GrokVoiceSessionController | null>(null)

  // An AudioContext made in a tap that came before the session code loaded.
  const earlyContextRef = useRef<AudioContext | null>(null)
  // The microphone asked for in the reader's tap, waiting for `start` to take it.
  // Bumped by stop(): a start still loading Talk's code then does not go on.
  const startRequestRef = useRef(0)
  const primedMicrophoneRef = useRef<{ microphone: PendingMicrophone; timer: ReturnType<typeof setTimeout> } | null>(null)
  const disposedRef = useRef(false)
  const buildContextRef = useRef<() => VoiceReaderContext>(() => { throw new Error('unreachable') })

  const createController = useCallback((Controller: VoiceControllerModule['GrokVoiceSessionController']) => {
    const controller = new Controller({
      onSnapshot: setUi,
      onBeforeUserTurn: () => optionsRef.current.onBeforeUserTurn?.() ?? true,
      onTurn: (role, text, meta) => {
        const opts = optionsRef.current
        const message: ChatMessage = {
          id: nextVoiceMessageId(),
          role,
          content: text,
          timestamp: Date.now(),
          bookId: opts.bookId,
          chapterNumber: opts.chapterNumber,
          paragraphIndex: opts.paragraphIndex,
          isComplete: meta?.cancelled ? false : true,
          source: 'voice',
        }
        opts.appendLocalMessage(message)
        opts.recordMessage(message, opts.chapterNumber, opts.paragraphIndex)
      },
      onNeedAuth: () => optionsRef.current.onNeedAuth(),
      onGuestTrial: (event) => optionsRef.current.onGuestTrial?.(event),
      onInsufficientBalance: () => optionsRef.current.onInsufficientBalance(),
      onUsage: () => optionsRef.current.onUsage?.(),
      onEndRequested: () => optionsRef.current.onEndConversation?.(),
      onLatency: (sample) => {
        setLatencySamples(previous => {
          const next = [...previous, sample].slice(-20)
          if (typeof window !== 'undefined') {
            ;(window as Window & { __tinctVoiceDebug?: unknown }).__tinctVoiceDebug = {
              model: sample.model,
              samples: next,
            }
          }
          return next
        })
      },
      onSetAssistantPace: (pace) => optionsRef.current.onSetAssistantPace?.(pace),
      onApplicationTool: (name, args, callId) => {
        const handler = optionsRef.current.onApplicationTool
        if (!handler) {
          return {
            output: { ok: false, error: 'application_tool_unavailable' },
            responseInstructions: 'Briefly say that control is not available here. Do not claim it worked.',
          }
        }
        return handler(name, args, callId)
      },
    })
    controllerRef.current = controller
    if (earlyContextRef.current) {
      controller.adoptLabAudioContext(earlyContextRef.current)
      earlyContextRef.current = null
    }
    const opts = optionsRef.current
    controller.updateContext(buildContextRef.current(), opts.reference, opts.instructions)
    const debugHost = window as Window & { __tinctVoiceCapture?: () => unknown }
    debugHost.__tinctVoiceCapture = () => controller.getCaptureDiagnostics()
    return controller
  }, [])

  /** The session controller, loading its code first when this is its first use. */
  const ensureController = useCallback(async (): Promise<GrokVoiceSessionController | null> => {
    if (controllerRef.current) return controllerRef.current
    const { GrokVoiceSessionController: Controller } = await loadVoiceSessionController()
    if (disposedRef.current) return null
    return controllerRef.current ?? createController(Controller)
  }, [createController])

  const warm = options.warm !== false
  useEffect(() => {
    if (!warm || controllerRef.current) return
    void ensureController().catch(() => {})
  }, [warm, ensureController])

  useEffect(() => {
    disposedRef.current = false
    // The microphone permission, read now so a Talk tap knows a saved denial
    // without awaiting anything before getUserMedia (microphoneRequest.ts).
    watchMicrophonePermission()
    return () => {
      disposedRef.current = true
      const debugHost = window as Window & { __tinctVoiceCapture?: () => unknown }
      delete debugHost.__tinctVoiceCapture
      controllerRef.current?.dispose()
      controllerRef.current = null
      void earlyContextRef.current?.close().catch(() => {})
      earlyContextRef.current = null
      const primed = primedMicrophoneRef.current
      primedMicrophoneRef.current = null
      if (primed) { clearTimeout(primed.timer); primed.microphone.cancel() }
    }
  }, [])

  // The phone must not auto-lock during Talk: iOS stops a web page's microphone
  // while locked. Held for exactly as long as the session is active.
  useEffect(() => {
    if (!ui.isActive) return
    const hold = holdScreenWakeLock()
    return () => hold.release()
  }, [ui.isActive])

  const buildContext = useCallback((): VoiceReaderContext => {
    const opts = optionsRef.current
    const current = opts.chapterParagraphs[opts.paragraphIndex] || ''
    return {
      bookId: opts.bookId,
      bookTitle: opts.bookTitle,
      bookAuthor: opts.bookAuthor,
      ...(opts.authorship ? { authorship: opts.authorship } : {}),
      editionKey: opts.editionKey,
      editionLabel: opts.editionLabel,
      chapterNumber: opts.chapterNumber,
      chapterLabel: opts.chapterTitle,
      paragraphIndex: opts.paragraphIndex,
      pageNumber: opts.pageNumber,
      totalPages: opts.totalPages,
      readingAngle: opts.readingObjective,
      currentParagraph: current,
      nearbyParagraphs: nearbyParagraphWindow(opts.chapterParagraphs, opts.paragraphIndex),
      visibleText: opts.visibleText,
      readerProfile: opts.readerProfile,
    }
  }, [])
  buildContextRef.current = buildContext

  useEffect(() => {
    controllerRef.current?.updateContext(buildContext(), options.reference, options.instructions)
  }, [
    buildContext,
    options.bookId,
    options.editionKey,
    options.editionLabel,
    options.chapterNumber,
    options.chapterTitle,
    options.paragraphIndex,
    options.pageNumber,
    options.totalPages,
    options.readingObjective,
    options.chapterParagraphs,
    options.visibleText,
    options.instructions,
    options.reference,
    options.readerProfile,
  ])

  // Must run inside the reader's tap (iOS unlocks audio only there). Before
  // the session code has loaded, the context is made here and handed over.
  const unlockAudio = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.unlockLabAudioContext()
      return
    }
    if (typeof AudioContext === 'undefined') return
    try {
      if (!earlyContextRef.current || earlyContextRef.current.state === 'closed') earlyContextRef.current = new AudioContext()
      if (earlyContextRef.current.state !== 'running') void earlyContextRef.current.resume().catch(() => {})
    } catch { /* The controller makes its own on start. */ }
  }, [])

  const takePrimedMicrophone = useCallback((): PendingMicrophone | null => {
    const primed = primedMicrophoneRef.current
    primedMicrophoneRef.current = null
    if (!primed) return null
    clearTimeout(primed.timer)
    return primed.microphone
  }, [])

  /**
   * A tap that asked for the microphone and then did not start Talk lets it
   * go. `closed`: the reader ended Talk with the prompt still unanswered,
   * counted like the session's own cancellation (fixed codes only).
   */
  const releasePrimed = useCallback((closed = false) => {
    const microphone = takePrimedMicrophone()
    if (!microphone) return
    if (closed && !microphone.settled) trackFunnel('talk_failed', { stage: 'setup_mic', reason: 'cancelled', ...talkFailedDiagnostics(microphone, microphone.requestedAt) })
    microphone.cancel()
  }, [takePrimedMicrophone])

  /**
   * Must run inside the reader's tap, before any await: asks for the
   * microphone (WebKit grants a prompt-free retry and a reused permission only
   * to a request made in the gesture) and unlocks audio. `start` takes the
   * request; one nobody takes is let go when the request would have timed out.
   */
  const prime = useCallback(() => {
    if (controllerRef.current?.getSnapshot().isActive) return
    if (!primedMicrophoneRef.current) {
      const microphone = requestTalkMicrophone()
      const timer = setTimeout(() => {
        if (primedMicrophoneRef.current?.microphone !== microphone) return
        primedMicrophoneRef.current = null
        microphone.cancel()
      }, VOICE_MICROPHONE_TIMEOUT_MS)
      primedMicrophoneRef.current = { microphone, timer }
    }
    // After the audio session is play-and-record, so the context is made in it.
    unlockAudio()
  }, [unlockAudio])

  const start = useCallback(async (overrides?: { authToken?: string | null; greeting?: string }) => {
    const opts = optionsRef.current
    opts.onSessionStart?.()
    const authToken = overrides?.authToken !== undefined ? overrides.authToken : opts.authToken
    // Synchronous: a tap that calls start asks for the microphone in the tap
    // itself, before Talk's code (a separate chunk on a first tap) loads.
    prime()
    const microphone = takePrimedMicrophone()
    const startRequest = ++startRequestRef.current
    const controller = await ensureController().catch(() => null)
    // Stopped while Talk's code was loading: the reader closed Talk, so the
    // microphone is let go and no session starts.
    if (startRequest !== startRequestRef.current) {
      if (microphone && !microphone.settled) trackFunnel('talk_failed', { stage: 'setup_mic', reason: 'cancelled', ...talkFailedDiagnostics(microphone, microphone.requestedAt) })
      microphone?.cancel()
      return controller?.getSnapshot() ?? IDLE_VOICE_SNAPSHOT
    }
    if (!controller) { microphone?.cancel(); return IDLE_VOICE_SNAPSHOT }
    await controller.start({
      authToken,
      greeting: overrides?.greeting,
      isAnonymous: !authToken,
      labGuest: opts.labGuest === true,
      context: buildContext(),
      wasPlaying: opts.isAudioPlaying,
      audio: {
        pausePlayback: opts.pausePlayback,
        resumePlayback: opts.resumePlayback,
        setPlaybackSpeed: opts.setPlaybackSpeed,
        skipPlayback: opts.skipPlayback,
      },
      mode: opts.mode ?? 'conversation',
      instructions: opts.instructions,
      reference: opts.reference,
      tools: opts.tools,
      applicationTools: opts.applicationTools,
      assistantPace: opts.assistantPace,
      assistantSpeed: opts.assistantSpeed,
      voicePersona: opts.voicePersona,
      ...(microphone ? { microphone } : {}),
    })
    return controller.getSnapshot()
  }, [buildContext, ensureController, prime, takePrimedMicrophone])

  const stop = useCallback(() => {
    startRequestRef.current++
    controllerRef.current?.stop()
  }, [])

  const handleVoiceButton = useCallback(() => {
    const controller = controllerRef.current
    if (!controller || !controller.getSnapshot().isActive) {
      start()
      return
    }
    controller.explicitResume()
  }, [start])

  const explicitResume = useCallback(() => {
    controllerRef.current?.explicitResume()
  }, [])

  const statusLabel = (() => {
    if (ui.error) return ui.error
    switch (ui.state) {
      case 'listening':
        return 'Listening…'
      case 'answering':
        return 'Answering…'
      case 'resume_pending':
        return `Continuing in ${ui.resumeInSeconds ?? 3}…`
      case 'conversation_idle':
        return 'Still here — ask another, or go back to the book.'
      default:
        return null
    }
  })()

  return {
    state: ui.state,
    activity: ui.activity,
    /** Transport only, reported apart from microphone and assistant activity. */
    connection: ui.connection,
    micMuted: ui.micMuted,
    setMicMuted: (muted: boolean) => {
      controllerRef.current?.setMicMuted(muted)
    },
    /** Real loudness of the assistant's playback, or null when no tap exists. */
    getAssistantLevel: () => controllerRef.current?.getAssistantLevel() ?? null,
    isActive: ui.isActive,
    error: ui.error,
    /** Which microphone failure `error` is, when the start failed there (VoiceUiSnapshot.microphoneFailure). */
    microphoneFailure: ui.microphoneFailure,
    resumeInSeconds: ui.resumeInSeconds,
    userSpeechStarted: ui.userSpeechStarted,
    latencySamples,
    statusLabel,
    start,
    unlockAudio,
    prime,
    releasePrimed,
    stop,
    handleVoiceButton,
    explicitResume,
    setAssistantPace: (pace: AssistantPace) => {
      controllerRef.current?.setAssistantPace(pace)
    },
    setAssistantSpeed: (speed: number) => {
      controllerRef.current?.setAssistantSpeed(speed)
    },
  }
}
