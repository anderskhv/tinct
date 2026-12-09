import { acquireBrowserAudioSession } from '../utils/browserAudioSession'
import type { LanguageCode } from '../i18n/languages'
import type { ReaderCopyRow } from '../i18n/readerCopy'
import { TALK_MICROPHONE_COPY, type TalkMicrophoneCopyKey } from '../i18n/talkMicrophoneCopy'
import { LAB_AUDIO_CONSTRAINTS } from './types'

/**
 * Talk's microphone request, made in the reader's tap.
 *
 * WebKit marks a getUserMedia call as gesture-privileged only while the tap's
 * user gesture is still being processed (MediaDevices::computeUserGesturePriviledge
 * reads UserGestureIndicator). A request made after a network await (the lazily
 * loaded Talk code on a first tap, a Supabase session refresh) is not, and
 * Safari then auto-denies it without a prompt once a request on the page was
 * denied, and will not reuse an older grant after capture has been idle. So
 * the request starts here, synchronously, and the session awaits its result.
 *
 * A saved denial (8 Dec 2026: five taps in four seconds on one macOS Chrome,
 * each refused at once) is known before the tap: the Permissions API is read
 * in the background (watchMicrophonePermission), and a tap reads the answer
 * synchronously. 'denied' skips getUserMedia and shows the steps for the
 * reader's browser; 'prompt', 'granted' or no answer asks in the tap as before.
 *
 * This file stays small and outside the lazily loaded voice chunk on purpose.
 */

export const VOICE_MICROPHONE_TIMEOUT_MS = 30_000

export type MicrophoneFailure = 'denied' | 'missing' | 'busy' | 'constraints' | 'audio_session' | 'timeout' | 'unavailable' | 'unknown'

const MICROPHONE_FAILURES: readonly MicrophoneFailure[] = ['denied', 'missing', 'busy', 'constraints', 'audio_session', 'timeout', 'unavailable', 'unknown']

/** Whose steps a blocked microphone gets: the browsers Talk's failures came from, and everyone else. */
export type MicrophoneHelpBrowser = 'chrome' | 'safari_ios' | 'safari_mac' | 'other'

/**
 * The reader's browser, for the steps to unblock the microphone. Chrome on a
 * computer or Android (not Edge, Opera or Samsung Internet, whose menus
 * differ); Safari on iPhone or iPad (an iPad asks for the desktop site, so a
 * Mac with touch is an iPad); Safari on a Mac. Chrome and Firefox on iOS are
 * WebKit with menus of their own: generic.
 */
export function microphoneHelpBrowser(
  userAgent = typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string' ? navigator.userAgent : '',
  maxTouchPoints = typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0,
): MicrophoneHelpBrowser {
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  const safari = /Version\/[\d.]+.*Safari\//.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium|Edg\//.test(userAgent)
  if (ios) return safari ? 'safari_ios' : 'other'
  if (safari && /Macintosh/.test(userAgent)) return 'safari_mac'
  if (/(?:Chrome|Chromium)\/\d/.test(userAgent) && !/Edg\/|EdgA\/|OPR\/|SamsungBrowser|YaBrowser|Vivaldi/.test(userAgent)) return 'chrome'
  return 'other'
}

const FAILURE_COPY: Record<Exclude<MicrophoneFailure, 'denied'>, TalkMicrophoneCopyKey> = {
  missing: 'talk.mic.missing',
  busy: 'talk.mic.busy',
  constraints: 'talk.mic.constraints',
  audio_session: 'talk.mic.audioSession',
  timeout: 'talk.mic.timeout',
  unavailable: 'talk.mic.unavailable',
  unknown: 'talk.mic.unknown',
}
const DENIED_COPY: Record<MicrophoneHelpBrowser, TalkMicrophoneCopyKey> = {
  chrome: 'talk.mic.deniedChrome',
  safari_ios: 'talk.mic.deniedSafariIos',
  safari_mac: 'talk.mic.deniedSafariMac',
  other: 'talk.mic.denied',
}

/**
 * What happened, the next step, and typing as the way on, in the reader's
 * language (i18n/talkMicrophoneCopy.ts). A blocked microphone names the steps
 * for the reader's browser. Shown on the device only.
 */
export function microphoneFailureMessage(failure: MicrophoneFailure, lang: LanguageCode = 'en', browser: MicrophoneHelpBrowser = microphoneHelpBrowser()): string {
  const row: ReaderCopyRow = TALK_MICROPHONE_COPY[failure === 'denied' ? DENIED_COPY[browser] : FAILURE_COPY[failure]]
  return row[lang as Exclude<LanguageCode, 'en'>] ?? row.en
}

/** The English lines, with the generic steps for a blocked microphone. */
export const MICROPHONE_MESSAGES = Object.fromEntries(
  MICROPHONE_FAILURES.map(failure => [failure, microphoneFailureMessage(failure, 'en', 'other')]),
) as Record<MicrophoneFailure, string>

/**
 * The microphone permission as the Permissions API reported it before the
 * request: `unsupported` when the browser has no such query for the
 * microphone (Firefox, older Safari), it threw, or it had not answered yet.
 */
export type MicrophonePermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported'

// The browser's live PermissionStatus: its `state` follows the site setting.
let permissionStatus: { readonly state: string } | null = null
let permissionQuery: Promise<void> | null = null

/**
 * Read the microphone permission in the background, so the next tap knows it
 * without waiting. Never prompts and never runs before getUserMedia in a tap.
 * Called when Talk mounts and again after every request, so a stale answer
 * is corrected by the next tap.
 */
export function watchMicrophonePermission(): void {
  if (permissionQuery) return
  try {
    const permissions = typeof navigator !== 'undefined' ? navigator.permissions : undefined
    if (!permissions || typeof permissions.query !== 'function') return
    permissionQuery = Promise.resolve(permissions.query({ name: 'microphone' as PermissionName }))
      .then(status => { permissionStatus = status ?? null }, () => { permissionStatus = null })
      .finally(() => { permissionQuery = null })
  } catch {
    permissionStatus = null
    permissionQuery = null
  }
}

/** The microphone permission now, read synchronously (watchMicrophonePermission). */
export function microphonePermissionState(): MicrophonePermissionState {
  let state: unknown
  try { state = permissionStatus?.state } catch { state = undefined }
  return state === 'granted' || state === 'prompt' || state === 'denied' ? state : 'unsupported'
}

/** Tests only: forget the permission read so far. */
export function resetMicrophonePermissionForTests(): void {
  permissionStatus = null
  permissionQuery = null
}

/** How soon the failure came: a saved denial answers at once, a prompt the reader answers takes longer. */
export type TalkFailMsBucket = '<500ms' | '>=500ms'

/** talk_failed's two diagnostic codes (9 Dec 2026). Fixed codes: never text, never anything about the reader. */
export interface TalkFailedDiagnostics {
  permission_state: MicrophonePermissionState
  fail_ms_bucket: TalkFailMsBucket
}

export function talkFailMsBucket(ms: number): TalkFailMsBucket {
  return ms < 500 ? '<500ms' : '>=500ms'
}

/**
 * talk_failed's codes: the permission read before the microphone request, and
 * the time from that request to the failure (`failedAt`; for the microphone
 * step, the moment the browser answered). With no request made yet, the
 * permission now and the time since `startedAt`.
 */
export function talkFailedDiagnostics(
  microphone: Pick<PendingMicrophone, 'permissionState' | 'requestedAt'> | null | undefined,
  startedAt: number,
  failedAt = Date.now(),
): TalkFailedDiagnostics {
  return {
    permission_state: microphone ? microphone.permissionState : microphonePermissionState(),
    fail_ms_bucket: talkFailMsBucket(failedAt - (microphone ? microphone.requestedAt : startedAt)),
  }
}

/**
 * Why the microphone step failed, as a fixed code for `talk_failed.reason`:
 * the browser's error name from a closed list, or what Tinct saw. Never text.
 */
export type MicrophoneFailureReason =
  | 'NotAllowedError' | 'NotFoundError' | 'NotReadableError' | 'OverconstrainedError' | 'AbortError'
  | 'SecurityError' | 'InvalidStateError' | 'TypeError' | 'timeout' | 'cancelled' | 'unavailable' | 'other'

const REPORTED_ERROR_NAMES = new Set<string>(['NotAllowedError', 'NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError', 'SecurityError', 'InvalidStateError', 'TypeError'])

export function microphoneFailureReason(error: unknown): MicrophoneFailureReason {
  if (error instanceof MicrophoneRequestError) {
    if (error.failure === 'timeout') return 'timeout'
    if (error.failure === 'unavailable') return 'unavailable'
    return error.errorName && REPORTED_ERROR_NAMES.has(error.errorName) ? error.errorName as MicrophoneFailureReason : 'other'
  }
  if (error instanceof MicrophoneCancelledError) return 'cancelled'
  return 'other'
}

/** The start ended (the reader closed Talk) before the microphone answered. */
export class MicrophoneCancelledError extends Error {
  constructor() { super('Voice setup cancelled.'); this.name = 'MicrophoneCancelledError' }
}

export class MicrophoneRequestError extends Error {
  constructor(readonly failure: MicrophoneFailure, readonly errorName?: string) {
    super(microphoneFailureMessage(failure))
    this.name = 'MicrophoneRequestError'
  }
}

/** getUserMedia's DOMException names, mapped to the reader's next step. */
export function microphoneFailureFor(error: unknown): MicrophoneFailure {
  const name = error && typeof error === 'object' && typeof (error as { name?: unknown }).name === 'string' ? (error as { name: string }).name : ''
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'denied'
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'missing'
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'busy'
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'constraints'
    // WebKit rejects capture while the page's audio session category is not
    // play-and-record (MediaDevices.cpp, categoryOverride check).
    case 'InvalidStateError':
      return 'audio_session'
    default:
      return 'unknown'
  }
}

export interface PendingMicrophone {
  /** Resolves with the stream, or rejects with a MicrophoneRequestError (or a cancellation). */
  readonly stream: Promise<MediaStream>
  /** Ends the request: a stream that arrives later is stopped, the audio session is let go. Idempotent. */
  cancel: () => void
  /** Lets go of the play-and-record audio session this request holds. Idempotent. */
  releaseAudioSession: () => void
  /** True once the browser answered, the request timed out or it was cancelled. */
  readonly settled: boolean
  /** The permission the Permissions API reported before the request (talk_failed.permission_state). */
  readonly permissionState: MicrophonePermissionState
  /** When the request was made, and when it settled (null until then): talk_failed.fail_ms_bucket. */
  readonly requestedAt: number
  readonly settledAt: number | null
}

/** A request that failed before reaching the browser: no audio session was taken. */
function failedRequest(error: MicrophoneRequestError, permissionState: MicrophonePermissionState, requestedAt: number): PendingMicrophone {
  const stream = Promise.reject(error)
  stream.catch(() => {})
  return { stream, cancel: () => {}, releaseAudioSession: () => {}, settled: true, permissionState, requestedAt, settledAt: requestedAt }
}

export function microphoneSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
}

/**
 * Ask for the microphone now. Call it synchronously inside the reader's tap.
 * The audio session is set to play-and-record first: WebKit refuses audio
 * capture while a page's category override is anything else (narration sets
 * 'playback'), so it must not wait for the grant.
 */
export function requestTalkMicrophone(timeoutMs = VOICE_MICROPHONE_TIMEOUT_MS): PendingMicrophone {
  const requestedAt = Date.now()
  // Synchronous: the answer read before this tap. Awaiting a query here would
  // take getUserMedia out of the gesture in WebKit.
  const permissionState = microphonePermissionState()
  if (!microphoneSupported()) return failedRequest(new MicrophoneRequestError('unavailable'), permissionState, requestedAt)
  // A saved denial: getUserMedia would be refused at once, on every tap. Read
  // again in the background, so a reader who has just allowed it is asked.
  if (permissionState === 'denied') {
    watchMicrophonePermission()
    return failedRequest(new MicrophoneRequestError('denied', 'NotAllowedError'), permissionState, requestedAt)
  }
  const releaseAudioSession = acquireBrowserAudioSession('play-and-record')
  let settled = false
  let settledAt: number | null = null
  let cancelled = false
  let granted: MediaStream | null = null
  let resolveStream!: (stream: MediaStream) => void
  let rejectStream!: (error: Error) => void
  const stream = new Promise<MediaStream>((resolve, reject) => { resolveStream = resolve; rejectStream = reject })
  // A request nobody ends up awaiting must not surface as an unhandled rejection.
  stream.catch(() => {})
  const stopTracks = (media: MediaStream | undefined | null) => media?.getTracks().forEach(track => track.stop())
  const finish = (error?: Error, media?: MediaStream) => {
    if (settled) { stopTracks(media); return }
    settled = true
    settledAt = Date.now()
    clearTimeout(timer)
    if (error) { releaseAudioSession(); rejectStream(error) }
    else { granted = media!; resolveStream(media!) }
  }
  const timer = setTimeout(() => finish(new MicrophoneRequestError('timeout')), timeoutMs)
  try {
    navigator.mediaDevices.getUserMedia({ audio: { ...LAB_AUDIO_CONSTRAINTS } })
      .then(media => finish(undefined, media), error => finish(new MicrophoneRequestError(microphoneFailureFor(error), (error as { name?: string })?.name)))
  } catch (error) {
    finish(new MicrophoneRequestError(microphoneFailureFor(error), (error as { name?: string })?.name))
  }
  // After getUserMedia, never before it: the next tap reads a fresh answer.
  watchMicrophonePermission()
  return {
    stream,
    releaseAudioSession,
    permissionState,
    requestedAt,
    get settled() { return settled },
    get settledAt() { return settledAt },
    cancel: () => {
      if (cancelled) return
      cancelled = true
      finish(new MicrophoneCancelledError())
      stopTracks(granted)
      granted = null
      releaseAudioSession()
    },
  }
}
