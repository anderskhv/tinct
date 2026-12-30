import { usesRetainedBella } from '../narration/bellaRetention'
/**
 * Provider-neutral English narration — reader side.
 *
 * Opt-in only. `?narration=fish` on a reader route turns the pilot on for this
 * device (persisted in the lab prefs so it survives reloads and edition
 * switches); `?narration=off` turns it off. With the pilot on, Odyssey Book 1
 * in either English edition is narrated on demand by the Worker
 * (`/api/narration/*`) instead of the Kokoro recordings. Everything else in
 * the reader is untouched. See docs/fish-audio-pilot-2026-09-18.md.
 */

import { apiUrl } from '../utils/apiUrl'
import { isGuestNarrationVoice, isPilotScope, narrationTextForParagraph, sha256Hex, type AlignedWord, type TokenAlignmentStats } from '../narration/narrationCore'
import type { LabPrefs } from './labPrefs'
import { internalTrafficHeaders } from '../utils/internalTraffic'
import { markListenTrialUsed } from './labListenTrial'

/** The Worker's refusal once a signed-out reader's five minutes today are used (worker/lib/listenTrial.ts). */
export const LISTEN_TRIAL_USED_CODE = 'listen_trial_used'

export type NarrationPilotFlag = 'fish' | 'off' | null

/** The query flag, read once per page load. */
export function narrationPilotFlag(search: string | undefined): NarrationPilotFlag {
  if (!search) return null
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const value = params.get('narration')?.trim().toLowerCase()
  if (value === 'fish') return 'fish'
  if (value === 'off' || value === '0') return 'off'
  return null
}

/** Prefs after applying a query flag: the flag wins, otherwise prefs stand. */
export function applyNarrationPilotFlag(prefs: LabPrefs, flag: NarrationPilotFlag): LabPrefs {
  if (flag === 'fish' && prefs.narrationProvider !== 'fish') return { ...prefs, narrationProvider: 'fish' }
  if (flag === 'off' && prefs.narrationProvider) return { ...prefs, narrationProvider: null }
  return prefs
}

export interface NarrationVoiceOption {
  /** Opaque identity of the exact current synthesis configuration, supplied by the server. */
  cacheIdentity?: string
  key: string
  label: string
  persona?: 'female' | 'male'
}

export interface NarrationPilotInfo {
  /** Local startup state; never copied from the server response. */
  loading?: boolean
  enabled: boolean
  reason?: string
  provider?: string
  model?: string
  voices: NarrationVoiceOption[]
  /** The server reads readers' own books aloud (OWN_BOOK_NARRATION). Listen shows for an own book only then. */
  ownBooks?: boolean
}

/** Until configuration is known, English playback must not select legacy audio. */
export function initialNarrationPilotInfo(): NarrationPilotInfo {
  return { enabled: false, provider: 'grok', voices: [], loading: true }
}

/** True when the reader opted in and the current text is inside the narration scope (featured books, English editions). */
export function narrationPilotApplies(prefs: LabPrefs, bookId: string, editionKey: string, chapter: number, provider?: string): boolean {
  return isPilotScope(bookId, editionKey, chapter) && (provider === 'grok' || !usesRetainedBella(bookId, editionKey, prefs.voicePersona))
}

/** The voices a reader can narrate with: a signed-out reader gets Ara and Helios only, when the server offers them. */
export function readerNarrationVoices(voices: NarrationVoiceOption[], signedIn: boolean): NarrationVoiceOption[] {
  if (signedIn) return voices
  const guestVoices = voices.filter(voice => isGuestNarrationVoice(voice.key))
  return guestVoices.length > 0 ? guestVoices : voices
}

/**
 * The voice to narrate with: the stored choice when the server still offers it, else the first voice.
 * A signed-out reader whose stored voice needs an account (Orion, Eve) hears
 * the guest voice of the same persona; the stored choice itself is untouched.
 */
export function resolveNarrationVoice(prefs: LabPrefs, allVoices: NarrationVoiceOption[], options: { signedIn?: boolean } = {}): string | null {
  const voices = readerNarrationVoices(allVoices, options.signedIn !== false)
  if (voices.length === 0) return null
  const persona = allVoices.find(voice => voice.key === prefs.audiobookVoice)?.persona ?? prefs.voicePersona
  return voices.find(voice => voice.key === prefs.audiobookVoice)?.key
    ?? voices.find(voice => voice.persona === persona)?.key
    ?? voices.find(voice => voice.key === (persona === 'female' ? 'f' : 'm'))?.key
    // The preferred voice is not offered: narrate in the first one rather than
    // reporting audio as unavailable.
    ?? voices[0].key
}

export async function fetchNarrationPilotInfo(fetchImpl: typeof fetch = fetch): Promise<NarrationPilotInfo> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10_000)
  try {
    const response = await fetchImpl(apiUrl('/api/narration/voices'), { cache: 'no-store', headers: internalTrafficHeaders(), signal: controller.signal })
    if (!response.ok) return { enabled: false, provider: 'grok', reason: `http_${response.status}`, voices: [] }
    const json = await response.json() as Partial<NarrationPilotInfo>
    return {
      enabled: json.enabled === true,
      reason: typeof json.reason === 'string' ? json.reason : undefined,
      provider: typeof json.provider === 'string' ? json.provider : undefined,
      model: typeof json.model === 'string' ? json.model : undefined,
      ...(json.ownBooks === true ? { ownBooks: true } : {}),
      voices: Array.isArray(json.voices)
        ? json.voices.filter(voice => voice && typeof voice.key === 'string' && typeof voice.label === 'string')
        : [],
    }
  } catch {
    return { enabled: false, provider: 'grok', reason: controller.signal.aborted ? 'timeout' : 'network', voices: [] }
  } finally {
    clearTimeout(timer)
  }
}

/** One sentence group of a paragraph: playable when `ready`. */
export interface NarrationChunkResult {
  index: number
  wordFrom: number
  wordTo: number
  ready: boolean
  hash?: string
  url?: string
  duration?: number
  /** Chunk-local word timings, one per token in `[wordFrom, wordTo)`. */
  words?: AlignedWord[] | null
  alignment?: TokenAlignmentStats
  timingsUsable?: boolean
}

/**
 * A paragraph's narration state. `ready` means every chunk is playable;
 * `partial` means a playable prefix exists; `pending` means nothing yet.
 */
export interface NarrationParagraphState {
  paragraph: number
  status: 'ready' | 'partial' | 'pending'
  textHash: string
  chunkCount: number
  readyChunks: number
  chunks: NarrationChunkResult[]
  /** Whole-paragraph duration and absolute words, present once complete and fully timed. */
  duration?: number
  words?: AlignedWord[] | null
  timingsUsable?: boolean
  source?: 'cache' | 'generated'
  generationMs?: number
  retryAfterMs?: number
  /** A later chunk failed; the ready prefix stays playable. */
  failure?: { reason: string; detail?: string; retryAfterMs?: number }
}

export interface NarrationParagraphNotReady {
  paragraph: number
  status: 'failed' | 'text_mismatch'
  textHash?: string
  reason?: string
  retryAfterMs?: number
  detail?: string
}

export type NarrationParagraphResult = NarrationParagraphState | NarrationParagraphNotReady

export interface NarrationEnsureRequest {
  /**
   * Trusted navigation UI; the server derives its words from edition metadata. 'chapter-announcement' asks for
   * paragraph 0 only, the words said before `chapter` ("Chapter 1. Loomings.").
   */
  kind?: 'book-transition' | 'chapter-announcement'
  /** 'chapter-announcement' only: the Bible's between-books line has just been said. */
  after?: 'book-transition'
  nextChapter?: number
  bookId: string
  editionKey: string
  chapter: number
  voice: string
  /** Text is optional for prefetching another chapter; when given, its hash guards against stale audio. */
  paragraphs: Array<{ index: number; text?: string; fromChunk?: number }>
  /** 'next' (default): one missing chunk, then answer. 'all': everything missing within the Worker's time budget. */
  mode?: 'next' | 'all'
}

/** The Worker may wait up to ~55 s on a busy provider; past this the request is abandoned here rather than left hanging. */
export const NARRATION_ENSURE_TIMEOUT_MS = 70_000

export class NarrationEnsureError extends Error {
  constructor(message: string, readonly code: 'unauthenticated' | 'not_configured' | 'rate_limited' | 'modern_pending' | 'network' | 'http' | 'own_book_limit' | 'own_book_unavailable' | 'own_book_premium', readonly status?: number) {
    super(message)
  }
}

/**
 * One ensure request from start to end: the reader's cancellation and the deadline hold until the answer has been read,
 * not only until its headers are here. A request cancelled before it is sent is not sent.
 */
async function ensureExchange<T>(outer: AbortSignal | undefined, exchange: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const cancelled = () => new DOMException('The request was cancelled', 'AbortError')
  if (outer?.aborted) throw cancelled()
  const deadline = new AbortController()
  const timer = setTimeout(() => deadline.abort(), NARRATION_ENSURE_TIMEOUT_MS)
  const onCancel = () => deadline.abort()
  outer?.addEventListener('abort', onCancel, { once: true })
  const ended = new Promise<never>((_resolve, reject) => { deadline.signal.addEventListener('abort', () => reject(cancelled()), { once: true }) })
  try {
    return await Promise.race([exchange(deadline.signal), ended])
  } catch (error) {
    if (outer?.aborted) throw cancelled()
    if (error instanceof NarrationEnsureError) throw error
    throw new NarrationEnsureError((error as Error)?.name === 'AbortError' ? 'timeout' : 'network', 'network')
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', onCancel)
  }
}

/**
 * Ask the Worker to make paragraphs playable. The reader sends the hash of the
 * words it displays; the Worker refuses anything that does not match the text
 * it derives itself, so a stale recording can never be handed back.
 */
export async function ensureNarration(
  request: NarrationEnsureRequest,
  options: { signal?: AbortSignal; authToken?: string | null; fetchImpl?: typeof fetch } = {},
): Promise<NarrationParagraphResult[]> {
  const fetchImpl = options.fetchImpl || fetch
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...internalTrafficHeaders() }
  if (options.authToken) headers.Authorization = `Bearer ${options.authToken}`
  return ensureExchange(options.signal, async (signal) => {
    const paragraphs = await Promise.all(request.paragraphs.map(async item => (
      typeof item.text === 'string'
        ? { index: item.index, fromChunk: item.fromChunk, textHash: await sha256Hex(narrationTextForParagraph(item.text)) }
        : { index: item.index, fromChunk: item.fromChunk }
    )))
    if (signal.aborted) throw new DOMException('The request was cancelled', 'AbortError')
    const response = await fetchImpl(apiUrl('/api/narration/ensure'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ kind: request.kind, after: request.after, nextChapter: request.nextChapter, bookId: request.bookId, editionKey: request.editionKey, chapter: request.chapter, voice: request.voice, paragraphs, mode: request.mode ?? 'next' }),
      signal,
    })
    if (response.status === 401) {
      // Today's listening trial is used: this device's mark says so too, so the next Play opens the sheet at once.
      const code = await Promise.resolve().then(() => response.json()).then((body: { code?: unknown }) => body?.code, () => undefined)
      if (code === LISTEN_TRIAL_USED_CODE) markListenTrialUsed()
      throw new NarrationEnsureError('Sign in to prepare narration', 'unauthenticated', 401)
    }
    // Audiobooks are Premium (Anders, 24 Dec 2026): as for an own book, the reader says so.
    if (response.status === 402) throw new NarrationEnsureError('Premium required', 'own_book_premium', 402)
    if (response.status === 503) {
      const reason = await response.json().then((body: { reason?: unknown }) => body?.reason, () => undefined)
      if (reason === 'rate_limit_unavailable') throw new NarrationEnsureError('Narration temporarily unavailable', 'http', 503)
      throw new NarrationEnsureError('Narration pilot is not configured', 'not_configured', 503)
    }
    if (response.status === 429) throw new NarrationEnsureError('Too many requests', 'rate_limited', 429)
    if (response.status === 409) {
      // A Modern English chapter still shown in its original text: its words are about to be replaced.
      const reason = await response.json().then((body: { reason?: unknown }) => body?.reason, () => undefined)
      if (reason === 'modern_pending') throw new NarrationEnsureError('Modern English text not ready', 'modern_pending', 409)
    }
    if (!response.ok) throw new NarrationEnsureError(`HTTP ${response.status}`, 'http', response.status)
    const json = await response.json() as { paragraphs?: NarrationParagraphResult[] }
    return Array.isArray(json.paragraphs) ? json.paragraphs : []
  })
}

export interface OwnNarrationEnsureRequest {
  /** The own book's hex (from `userbook-{hex}`): sent to the own-book route only. */
  bookHex: string
  voice: string
  /** The chapter's paragraphs as this device converted them: the server has no copy of the text. */
  paragraphs: Array<{ index: number; text: string; fromChunk?: number }>
  mode?: 'next' | 'all'
  /**
   * Instead of `paragraphs`: the announcement before this chapter. The server builds its words from the chapter's
   * number and title, and says only the number where the chapter's opening words already give the title.
   */
  announce?: { number: number; title: string; opening: string }
}

/**
 * Own-book counterpart of ensureNarration: the paragraphs' text goes with the
 * request (the Worker checks the account owns the book), and the recordings
 * come back as private, signed links.
 */
export async function ensureOwnNarration(
  request: OwnNarrationEnsureRequest,
  options: { signal?: AbortSignal; authToken?: string | null; fetchImpl?: typeof fetch } = {},
): Promise<NarrationParagraphResult[]> {
  const fetchImpl = options.fetchImpl || fetch
  if (!options.authToken) throw new NarrationEnsureError('Sign in to prepare narration', 'unauthenticated', 401)
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Authorization: `Bearer ${options.authToken}`, ...internalTrafficHeaders() }
  return ensureExchange(options.signal, async (signal) => {
    const response = await fetchImpl(apiUrl('/api/narration/own/ensure'), {
      method: 'POST',
      headers,
      body: JSON.stringify(request.announce
        ? { book: request.bookHex, voice: request.voice, kind: 'chapter-announcement', chapter: { number: request.announce.number, title: request.announce.title }, opening: request.announce.opening, mode: request.mode ?? 'next' }
        : { book: request.bookHex, voice: request.voice, paragraphs: request.paragraphs, mode: request.mode ?? 'next' }),
      signal,
    })
    if (response.status === 401) throw new NarrationEnsureError('Sign in to prepare narration', 'unauthenticated', 401)
    if (response.status === 429) {
      const reason = await response.json().then((body: { reason?: unknown }) => body?.reason, () => undefined)
      if (reason === 'own_book_cap' || reason === 'own_book_pool') throw new NarrationEnsureError('Narration limit reached', 'own_book_limit', 429)
      throw new NarrationEnsureError('Too many requests', 'rate_limited', 429)
    }
    // Audiobooks are Premium (trial included): the reader opens the account sheet with its Premium offer.
    if (response.status === 402) throw new NarrationEnsureError('Premium required', 'own_book_premium', 402)
    if (response.status === 403 || response.status === 404) throw new NarrationEnsureError('Narration unavailable for this book', 'own_book_unavailable', response.status)
    if (response.status === 503) throw new NarrationEnsureError('Narration pilot is not configured', 'not_configured', 503)
    if (!response.ok) throw new NarrationEnsureError(`HTTP ${response.status}`, 'http', response.status)
    const json = await response.json() as { paragraphs?: NarrationParagraphResult[] }
    return Array.isArray(json.paragraphs) ? json.paragraphs : []
  })
}

/** The existing narration-unavailable copy, reused for an own book over its limit or not in the account. */
export const OWN_BOOK_NARRATION_UNAVAILABLE = 'Audio is temporarily unavailable for this edition. You can keep reading.'

/** Reader-facing copy for a failed preparation. */
export function narrationFailureMessage(reason: string | undefined): string {
  switch (reason) {
    case 'budget_exhausted': return 'The narration budget for today is used up. You can keep reading.'
    case 'provider_unavailable': return 'The narrator is busy right now. Try again in a moment.'
    case 'provider_auth':
    case 'provider_payment':
    case 'not_configured': return 'Narration is not set up on this server yet.'
    case 'unauthenticated': return 'Sign in to hear this chapter narrated.'
    case 'text_mismatch': return 'This passage changed since the page was opened. Reload to hear it narrated.'
    case 'unavailable': return 'This passage has no narration yet. Try again.'
    case 'validation_failed': return 'The narration came back damaged and was not saved. Try again.'
    case 'rate_limited': return 'Too many narration requests. Wait a moment and try again.'
    case 'playback': return 'Tap to play'
    case 'modern_pending': return 'This chapter can be narrated once its Modern English text is ready.'
    case 'own_book_limit':
    case 'own_book_cap':
    case 'own_book_pool':
    case 'own_book_unavailable': return OWN_BOOK_NARRATION_UNAVAILABLE
    default: return 'Narration could not be prepared. Try again.'
  }
}
