import { RateLimitUnavailableError } from '../lib/rateLimit'
import { CHECK_GUEST_KEY, WARM_GUEST_KEY, ledgerGuestKey, narrationCostUsd, recordAiUsage, requestGuestKey, type AiIdentity, type LedgerEnv } from '../lib/aiUsage'
import { bibleBookTransition } from '../../narration/bookTransition'
import { chapterAnnouncementText, houseStyleTitles, type AnnouncedChapter } from '../../narration/chapterAnnouncement'
import { editionHold, TEMPORARY_HOLD_NOTICE } from '../../data/editionAvailability'
import { isEditionWithheld } from '../../data/withheldEditions'
import { keepMaking, NARRATION_LEASE_MS, NARRATION_WRITE_LEASE_MS } from '../lib/narrationLease'
import { verifyReleaseWarmRequest } from '../../narration/narrationReleaseAuth'
import { grokWordSegments, type GrokTimingEnvelope } from '../../narration/grokTimestamps'
import { estimatedNarrationSeconds, listenTrialSlot, returnListenTrial, takeListenTrial, LISTEN_TRIAL_USED_CODE, type ListenTrialSlot } from '../lib/listenTrial'
import type { UsageEnv } from '../lib/rateLimit'
/**
 * Fish Audio narration pilot — Worker routes.
 *
 *   GET  /api/narration/voices   public   pilot configuration and curated voices
 *   GET  /api/narration/chapter  public   which paragraphs of a chapter are cached for a voice
 *   POST /api/narration/ensure   signed-in  make 1–3 paragraphs playable (cache hit or generate);
 *                                signed out: five minutes a day, recorded or made on demand
 *                                (Grok voices Ara and Helios; lib/listenTrial.ts)
 *   POST /api/narration/warm     admin token  same as ensure, for pre-generating chapters
 *   GET  /api/narration/usage    admin    generation accounting and ceilings
 *
 * Paragraphs are synthesised as sentence groups ("chunks") of at most 300
 * characters so the first audio of an uncached paragraph is seconds away, not
 * the whole paragraph's generation. `mode: 'next'` generates exactly one
 * missing chunk and returns; the reader loops it ahead of playback.
 *
 * Audio bytes themselves are served by the existing `/api/audio-file` route
 * from `narration/fish/blob/{hash}.mp3`. The Fish API key only ever lives in
 * the Worker secret `FISH_AUDIO_API_KEY`; it is never logged or echoed.
 *
 * Cache layout (R2, bucket `tinct-audio`):
 *   narration/fish/blob/{hash}.mp3              one chunk's recording
 *   narration/fish/blob/{hash}.json             NarrationBlobMeta (chunk text, timings, provenance)
 *   narration/fish/map/{book}/{edition}/ch{N}/{voiceKey}/p{i}.json   NarrationMapEntry (ready chunks, in order)
 * A map entry is rewritten after each chunk's audio and meta validated, so a
 * reader that finds a chunk listed always finds a complete recording behind
 * it. The map entry carries the text hash of the paragraph it was recorded
 * from; the reader and this route both recompute that hash from the live
 * text, so a changed paragraph simply stops matching and is regenerated.
 */

import { loadPremiumAccess } from '../lib/aiAllowance'
import { corsHeaders, jsonResponse } from '../lib/responses'
import { supabaseGet, type SupabaseEnv } from '../lib/supabase'
import {
  DEFAULT_NARRATION_SETTINGS,
  NARRATION_CACHE_VERSION,
  NARRATION_CHUNKER_VERSION,
  NARRATION_MAX_PARAGRAPHS_PER_REQUEST,
  NARRATION_PILOT_SCOPE,
  NARRATION_PROVIDER,
  absoluteSegments,
  chunkNarrationTokens,
  isGuestNarrationVoice,
  isPilotScope,
  narrationLanguage,
  narrationAudioPath,
  narrationBlobKeys,
  narrationChunkTextCandidates,
  narrationMapKey,
  narrationMapPrefix,
  narrationTextForParagraph,
  narrationTokens,
  mp3DurationSeconds,
  paragraphWordsFromChunks,
  parseFishTimestampSse,
  sha256Hex,
  utf8ByteLength,
  validateNarrationAsset,
  type AlignedWord,
  type NarrationBlobMeta,
  type NarrationChunk,
  type NarrationChunkCandidate,
  type NarrationMapEntry,
  type NarrationSynthesisSettings,
  type NarrationProvider,
  type NarrationLanguage,
  type TimingSegment,
  type TokenAlignmentStats,
} from '../../narration/narrationCore'
import { usesRetainedBella } from '../../narration/bellaRetention'
import { editionChapter, publicEditionChapter } from './publicBooks'
import { USER_BOOK_PREFIX } from '../../lab/userBook/userBookId'
import { isPublicBookId } from '../../../public/lab/public-books.js'

export type NarrationEnv = SupabaseEnv & UsageEnv & {
  FISH_AUDIO_API_KEY?: string
  GOOGLE_TTS_API_KEY?: string
  XAI_API_KEY?: string
  NARRATION_GROK_BASE_URL?: string
  NARRATION_COORDINATOR?: DurableObjectNamespace<import('../narrationCoordinator').NarrationCoordinator>
  /** '1' switches the pilot routes on; anything else answers "not configured". */
  NARRATION_PILOT?: string
  NARRATION_PROVIDER?: string
  NARRATION_MODEL?: string
  NARRATION_VOICE_A_ID?: string
  NARRATION_VOICE_A_LABEL?: string
  NARRATION_VOICE_B_ID?: string
  NARRATION_VOICE_B_LABEL?: string
  /** Spending ceilings in UTF-8 text bytes sent to the provider. */
  NARRATION_DAILY_BYTES?: string
  /** The background warm runs' own daily ceiling (default: the readers'). */
  NARRATION_WARM_DAILY_BYTES?: string
  NARRATION_MONTHLY_BYTES?: string
  /** Override for tests and mocks; production uses the Fish API origin. */
  NARRATION_FISH_BASE_URL?: string
  NARRATION_GOOGLE_BASE_URL?: string
  /** Secret for the warm route (pre-generation from a script), never a var. */
  NARRATION_ADMIN_TOKEN?: string
  RATE_LIMIT?: KVNamespace
  AUDIO_BUCKET?: R2Bucket
  /** Added public-domain books (`pd-*`): their text lives here, not in static assets (publicBooks.ts). */
  PUBLIC_BOOKS?: R2Bucket
  ASSETS?: { fetch: (request: Request) => Promise<Response> }
  /** "1" turns read-aloud of readers' own books on (routes/ownBookNarration.ts). Absent or anything else: off. */
  OWN_BOOK_NARRATION?: string
  OWN_BOOK_NARRATION_MONTHLY_USD?: string
  OWN_BOOK_NARRATION_GLOBAL_MONTHLY_USD?: string
  /** Private bucket of readers' own files; own-book narration is stored there, never in AUDIO_BUCKET. */
  USER_BOOKS?: R2Bucket
  AI_LEDGER_SALT?: string
}

/** Key for own-book audio link signatures (domain-separated inside ownBookNarration.ts). */
export function ownNarrationUrlSecret(env: NarrationEnv): string | null {
  return env.AI_LEDGER_SALT || env.SUPABASE_SERVICE_ROLE_KEY || null
}

/**
 * Whether readers' own books can be read aloud on this deployment. The reader
 * shows Listen for an own book only when /api/narration/voices says so.
 */
export function ownBookNarrationAvailable(env: NarrationEnv): boolean {
  if (env.OWN_BOOK_NARRATION !== '1') return false
  const config = narrationConfig(env)
  return config.enabled && config.provider === 'grok'
    && Boolean(env.XAI_API_KEY && env.USER_BOOKS && env.NARRATION_COORDINATOR && ownNarrationUrlSecret(env))
}

export interface NarrationDeps {
  /** Verified by the router, never accepted from request JSON. */
  warmAuthorized?: boolean
  verifyUser: (env: NarrationEnv, request: Request) => Promise<{ id: string; email: string } | null>
  verifySiteAdmin: (env: NarrationEnv, request: Request) => Promise<boolean>
  checkRateLimit: (key: string, kv?: KVNamespace, maxRequests?: number) => Promise<boolean>
  fetchImpl?: typeof fetch
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}

export const FISH_API_BASE_URL = 'https://api.fish.audio'
export const GOOGLE_TTS_BASE_URL = 'https://texttospeech.googleapis.com'
export const NARRATION_DEFAULT_MODEL = 's2.1-pro'
export const GOOGLE_NARRATION_MODEL = 'google-tts-v1beta1'
export const NARRATION_DEFAULT_DAILY_BYTES = 2_000_000   // ≈ $30 / day at $15 per M bytes
export const NARRATION_DEFAULT_MONTHLY_BYTES = 10_000_000 // ≈ $150 / month
export const NARRATION_ENSURE_RATE_PER_MINUTE = 60
const LOCK_TTL_SECONDS = 120
const LOCK_WAIT_MS = 20_000
const LOCK_POLL_MS = 750
/** A sentence group answers in seconds; a stalled one is retried, not waited on. */
const PROVIDER_TIMEOUT_MS = 25_000
const PROVIDER_RETRY_DELAYS_MS = [400, 1200]
const BREAKER_OPEN_MS = 60_000
const BREAKER_FAILURES = 3
const REQUEST_TIME_BUDGET_MS = 55_000

export interface NarrationVoice {
  key: string
  id: string
  label: string
  persona?: 'female' | 'male'
}

export interface NarrationConfig {
  enabled: boolean
  reason?: 'pilot_off' | 'missing_api_key' | 'missing_voices' | 'missing_bucket'
  provider: NarrationProvider
  model: string
  voices: NarrationVoice[]
  settings: NarrationSynthesisSettings
  dailyBytes: number
  warmDailyBytes: number
  monthlyBytes: number
  baseUrl: string
}

export function narrationConfig(env: NarrationEnv): NarrationConfig {
  const provider: NarrationProvider = env.NARRATION_PROVIDER === 'grok' ? 'grok' : env.NARRATION_PROVIDER === 'google' ? 'google' : 'fish'
  const voices: NarrationVoice[] = []
  if (provider === 'grok') {
    voices.push(
      { key: 'f', id: 'ara', label: 'Ara', persona: 'female' },
      { key: 'm', id: 'helios', label: 'Helios', persona: 'male' },
      { key: 'orion', id: 'orion', label: 'Orion', persona: 'male' },
      { key: 'eve', id: 'eve', label: 'Eve', persona: 'female' },
    )
  } else if (provider === 'google') {
    voices.push(
      { key: 'f', id: 'en-US-Wavenet-F', label: 'Female', persona: 'female' },
      { key: 'm', id: 'en-US-Wavenet-J', label: 'Male', persona: 'male' },
    )
  } else {
    if (env.NARRATION_VOICE_A_ID) voices.push({ key: 'a', id: env.NARRATION_VOICE_A_ID, label: env.NARRATION_VOICE_A_LABEL || 'Voice A' })
    if (env.NARRATION_VOICE_B_ID) voices.push({ key: 'b', id: env.NARRATION_VOICE_B_ID, label: env.NARRATION_VOICE_B_LABEL || 'Voice B' })
  }
  const base = {
    provider,
    model: provider === 'grok' ? 'grok-tts-v1' : provider === 'google' ? GOOGLE_NARRATION_MODEL : (env.NARRATION_MODEL || NARRATION_DEFAULT_MODEL),
    voices,
    settings: DEFAULT_NARRATION_SETTINGS,
    dailyBytes: positiveInt(env.NARRATION_DAILY_BYTES, NARRATION_DEFAULT_DAILY_BYTES),
    warmDailyBytes: positiveInt(env.NARRATION_WARM_DAILY_BYTES, positiveInt(env.NARRATION_DAILY_BYTES, NARRATION_DEFAULT_DAILY_BYTES)),
    monthlyBytes: positiveInt(env.NARRATION_MONTHLY_BYTES, NARRATION_DEFAULT_MONTHLY_BYTES),
    baseUrl: provider === 'grok' ? (env.NARRATION_GROK_BASE_URL || 'https://api.x.ai') : provider === 'google' ? (env.NARRATION_GOOGLE_BASE_URL || GOOGLE_TTS_BASE_URL) : (env.NARRATION_FISH_BASE_URL || FISH_API_BASE_URL),
  }
  if (env.NARRATION_PILOT !== '1') return { ...base, enabled: false, reason: 'pilot_off' }
  if (provider === 'grok' ? !env.XAI_API_KEY : provider === 'google' ? !env.GOOGLE_TTS_API_KEY : !env.FISH_AUDIO_API_KEY) return { ...base, enabled: false, reason: 'missing_api_key' }
  if (voices.length === 0) return { ...base, enabled: false, reason: 'missing_voices' }
  if (!env.AUDIO_BUCKET) return { ...base, enabled: false, reason: 'missing_bucket' }
  return { ...base, enabled: true }
}

/** Constant-time string comparison for the warm token. */
function tokensMatch(given: string, expected: string): boolean {
  if (given.length !== expected.length || expected.length < 16) return false
  let diff = 0
  for (let i = 0; i < expected.length; i += 1) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i)
  return diff === 0
}

function isWarmCaller(request: Request, env: NarrationEnv): boolean {
  const token = request.headers.get('x-narration-admin') || ''
  return Boolean(env.NARRATION_ADMIN_TOKEN) && tokensMatch(token, env.NARRATION_ADMIN_TOKEN as string)
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback
}

// ===== Router =====

export async function handleNarration(request: Request, env: NarrationEnv, ctx: ExecutionContext, deps: NarrationDeps): Promise<Response> {
  try {
    return await routeNarration(request, env, ctx, deps)
  } catch (error) {
    if (!(error instanceof RateLimitUnavailableError)) throw error
    return jsonResponse({ error: 'Narration temporarily unavailable. Please try again.', reason: 'rate_limit_unavailable' }, 503, request)
  }
}

async function routeNarration(request: Request, env: NarrationEnv, ctx: ExecutionContext, deps: NarrationDeps): Promise<Response> {
  const url = new URL(request.url)
  const warmAuthorized = isWarmCaller(request, env) || await verifyReleaseWarmRequest(request, env.XAI_API_KEY, (deps.now || Date.now)())
  deps = { ...deps, warmAuthorized }
  // Admin-only prepopulation can verify Grok before the public provider cutover.
  if (request.headers.get('x-narration-provider') === 'grok' && warmAuthorized) env = { ...env, NARRATION_PROVIDER: 'grok' }
  const sub = url.pathname.replace(/^\/api\/narration\/?/, '')
  switch (sub) {
    case 'voices': return handleVoices(request, env)
    case 'chapter': return handleChapter(request, env, deps)
    case 'ensure': return keepMaking(ctx, hold => handleEnsure(request, env, ctx, deps, 'reader', hold))
    case 'prepare': return new Response(null, { status: 204 }) // Opening/browsing must never synthesize.
    case 'warm': return handleEnsure(request, env, ctx, deps, 'warm')
    case 'listen': return handleListen(request, env, ctx, deps)
    case 'usage': return handleUsage(request, env, deps)
    default: return jsonResponse({ error: 'Not found' }, 404, request)
  }
}

/** The most listening one report may claim: a batch is about five minutes of playback (usageReport.ts). */
export const NARRATION_LISTEN_MAX_SECONDS = 300

/**
 * POST /api/narration/listen {bookId, seconds}: the reader reports listened
 * time in batches, so the ledger shows who listens even when every recording
 * came from cache. Signed-in readers are billed by account, others by hashed
 * IP. Always cheap: one rate-limit check and a background ledger write.
 */
async function handleListen(request: Request, env: NarrationEnv, ctx: ExecutionContext, deps: NarrationDeps): Promise<Response> {
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  if (parseInt(request.headers.get('content-length') || '0', 10) > 1024) return jsonResponse({ error: 'Request too large' }, 413, request)
  let body: { bookId?: unknown; seconds?: unknown }
  try { body = await request.json() as typeof body } catch { return jsonResponse({ error: 'Invalid JSON' }, 400, request) }
  const raw = typeof body?.seconds === 'number' ? body.seconds : NaN
  if (!Number.isFinite(raw) || raw <= 0) return jsonResponse({ error: 'Invalid seconds' }, 400, request)
  const bookId = typeof body.bookId === 'string' && /^[a-z0-9-]{1,64}$/.test(body.bookId) ? body.bookId : null
  const user = request.headers.get('authorization') ? await deps.verifyUser(env, request) : null
  const ledger: AiIdentity = { userId: user?.id ?? null, guest: ledgerGuestKey(request) }
  if (!await deps.checkRateLimit(`narration-listen:${user?.id ?? requestGuestKey(request)}`, env.RATE_LIMIT, 30)) return jsonResponse({ error: 'Rate limit exceeded' }, 429, request)
  recordAiUsage(env as LedgerEnv, ctx, ledger, {
    feature: 'narration_listen', provider: 'xai', model: narrationConfig(env).model,
    seconds: Math.min(raw, NARRATION_LISTEN_MAX_SECONDS), book_id: bookId, cost_usd: 0,
  })
  return new Response(null, { status: 204, headers: corsHeaders(request) })
}

function publicConfig(config: NarrationConfig) {
  return {
    enabled: config.enabled,
    reason: config.reason,
    provider: config.provider,
    model: config.model,
    voices: config.voices.map(voice => ({ key: voice.key, label: voice.label, persona: voice.persona })),
    settings: config.settings,
    scope: NARRATION_PILOT_SCOPE,
    cacheVersion: NARRATION_CACHE_VERSION,
    chunker: NARRATION_CHUNKER_VERSION,
  }
}

async function handleVoices(request: Request, env: NarrationEnv): Promise<Response> {
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  const config = narrationConfig(env)
  const info = publicConfig(config)
  const voices = await Promise.all(config.voices.map(async voice => ({
    key: voice.key, label: voice.label, persona: voice.persona,
    cacheIdentity: await sha256Hex(JSON.stringify([
      NARRATION_CACHE_VERSION, NARRATION_CHUNKER_VERSION,
      config.provider, config.model, voice.id, config.settings,
    ])),
  })))
  const response = jsonResponse({ ...info, voices, ownBooks: ownBookNarrationAvailable(env) }, 200, request)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

// ===== Edition text =====

interface ChapterText {
  paragraphs: string[]
  /**
   * A Modern English chapter of an added book whose modern text is not
   * written yet: the reader shows the original words and swaps the modern
   * text in place when it lands, so these words are about to change under
   * the listener. Never narrated (see modernPendingResponse).
   */
  modernPending?: boolean
}

/**
 * The chapter's paragraphs exactly as the reader shows them. Registry books
 * come from static assets; added public-domain books (`pd-*`) from the
 * public-books store that `/data/editions/pd-…` serves the reader from.
 */
/**
 * A book's chapter titles in house style, kept for the isolate's life: a long
 * list (The Histories, 1,525 chapters) takes tens of milliseconds to read.
 */
const houseTitlesKept = new Map<string, Array<string | null>>()
function keptHouseTitles(key: string, chapters: AnnouncedChapter[], language: string): Array<string | null> {
  const kept = houseTitlesKept.get(key)
  if (kept && kept.length === chapters.length) return kept
  const titles = houseStyleTitles(chapters, language)
  houseTitlesKept.set(key, titles)
  while (houseTitlesKept.size > 16) houseTitlesKept.delete(houseTitlesKept.keys().next().value!)
  return titles
}

/** The words announcing `chapter`, built from the book's own chapter list (never from the request). */
function announcementParagraphs(bookId: string, editionKey: string, chapters: Array<AnnouncedChapter & { paragraphs?: unknown }>, chapter: number, listKey: string | null, afterBookTransition = false): ChapterText | null {
  const language = narrationLanguage(bookId, editionKey) ?? 'en'
  const entry = chapters.find(item => item.number === chapter)
  const first = Array.isArray(entry?.paragraphs) && typeof entry.paragraphs[0] === 'string' ? entry.paragraphs[0] : ''
  const text = chapterAnnouncementText({
    bookId, chapters, chapter, language, firstParagraph: first, afterBookTransition,
    houseTitles: listKey ? keptHouseTitles(`${listKey}/${language}`, chapters, language) : undefined,
  })
  return text ? { paragraphs: [text] } : null
}

async function loadChapterParagraphs(request: Request, env: NarrationEnv, bookId: string, editionKey: string, chapter: number, transitionTo?: number, announcement: false | { afterBookTransition: boolean } = false): Promise<ChapterText | null> {
  let entry: { paragraphs?: unknown } | null
  if (isPublicBookId(bookId)) {
    // Book transitions are biblical-book cues; an added book has none.
    if (transitionTo !== undefined) return null
    const added = await publicEditionChapter(env, bookId, editionKey, chapter)
    if (!added) return null
    if (added.modernPending) return { paragraphs: [], modernPending: true }
    // An added book's chapter is read alone: its own title, in house style.
    if (announcement) return announcementParagraphs(bookId, editionKey, [added], chapter, null)
    entry = added
  } else {
    if (!env.ASSETS) return null
    const asset = await env.ASSETS.fetch(new Request(new URL(`/data/editions/${bookId}-${editionKey}.json`, request.url)))
    if (!asset.ok) return null
    let data: { chapters?: Array<{ number?: number; title?: string; paragraphs?: string[] }> }
    try { data = await asset.json() as typeof data } catch { return null }
    const chapters = data.chapters || []
    if (announcement) return announcementParagraphs(bookId, editionKey, chapters, chapter, `${bookId}/${editionKey}`, announcement.afterBookTransition)
    if (transitionTo !== undefined) {
      const cue = bibleBookTransition(bookId, chapters, chapter)
      return cue && cue.nextChapter === transitionTo ? { paragraphs: [cue.text] } : null
    }
    entry = editionChapter(chapters, chapter)
  }
  if (!entry || !Array.isArray(entry.paragraphs)) return null
  const paragraphs = (entry.paragraphs as unknown[]).map(item => (typeof item === 'string' ? item : ''))
  return { paragraphs }
}

/** A reader's own uploaded book: never sent to the speech provider (read-aloud for own books is not approved). */
const isPrivateBook = (bookId: string) => bookId.startsWith(USER_BOOK_PREFIX)

function modernPendingResponse(request: Request): Response {
  return jsonResponse({ error: 'Modern English text not ready', reason: 'modern_pending' }, 409, request)
}

function parseScope(url: URL): { bookId: string; editionKey: string; chapter: number; voiceKey: string } | null {
  const bookId = url.searchParams.get('bookId') || ''
  const editionKey = url.searchParams.get('editionKey') || ''
  const chapter = Number(url.searchParams.get('chapter'))
  const voiceKey = url.searchParams.get('voice') || ''
  if (!/^[a-z0-9-]{1,64}$/.test(bookId) || !/^[a-z0-9-]{1,32}$/.test(editionKey)) return null
  if (!Number.isInteger(chapter) || chapter < 1) return null
  if (!/^[a-z]{1,16}$/.test(voiceKey)) return null
  return { bookId, editionKey, chapter, voiceKey }
}

// ===== Storage helpers =====

/** One retry on a thrown R2 read: a transient error must not read as "missing". */
async function withOneRetry<T>(read: () => Promise<T>): Promise<T> {
  try { return await read() } catch { return read() }
}

async function readJsonObject<T>(bucket: R2Bucket, key: string): Promise<T | null> {
  const object = await withOneRetry(() => bucket.get(key))
  if (!object) return null
  try { return await object.json() as T } catch { return null }
}

function validMapEntry(entry: NarrationMapEntry | null): NarrationMapEntry | null {
  if (!entry || entry.version !== NARRATION_CACHE_VERSION || entry.chunker !== NARRATION_CHUNKER_VERSION) return null
  if (typeof entry.textHash !== 'string' || !Array.isArray(entry.chunks) || typeof entry.chunkCount !== 'number') return null
  return entry
}

async function readMapEntry(bucket: R2Bucket, key: string): Promise<NarrationMapEntry | null> {
  return validMapEntry(await readJsonObject<NarrationMapEntry>(bucket, key))
}

/**
 * Write a paragraph's map without losing another request's chunks. Two
 * ensure requests for one paragraph run side by side (the reader's
 * look-ahead and its playback round); a plain read-merge-put let the later
 * put drop the chunk the earlier one had just listed (2026-09-25: 17
 * Confessions paragraphs listed as incomplete with every chunk made), and
 * readers saw it as not ready. Each attempt merges into the map as last read
 * and is written only if nobody wrote in between (R2 etag condition);
 * otherwise it reads again and re-merges.
 */
export async function publishNarrationMap(
  bucket: R2Bucket,
  key: string,
  build: (existing: NarrationMapEntry | null) => NarrationMapEntry,
  attempts = 4,
): Promise<NarrationMapEntry> {
  let entry: NarrationMapEntry | null = null
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const object = await withOneRetry(() => bucket.get(key))
    let existing: NarrationMapEntry | null = null
    if (object) { try { existing = validMapEntry(await object.json() as NarrationMapEntry) } catch { existing = null } }
    entry = build(existing)
    const body = JSON.stringify(entry)
    const options: R2PutOptions = { httpMetadata: { contentType: 'application/json' } }
    const etag = object && typeof (object as { etag?: unknown }).etag === 'string' ? (object as { etag: string }).etag : null
    // With a map to replace, only replace that version; if another request
    // wrote since our read, merge into theirs. A paragraph's first map has no
    // version to condition on: two creators at the same moment can still
    // race there (rare: it needs two groups of one new paragraph made side by
    // side), and a later ensure re-lists the missing chunk by probe.
    const written = await bucket.put(key, body, etag ? { ...options, onlyIf: { etagMatches: etag } } : options)
    if (etag && written === null) continue
    return entry
  }
  return entry!
}

interface ReadyChunk {
  index: number
  hash: string
  wordFrom: number
  wordTo: number
  duration: number
  words: AlignedWord[] | null
  alignment: TokenAlignmentStats
  timingsUsable: boolean
  audioBytes: number
}

interface ParagraphState {
  textHash: string
  chunks: NarrationChunk[]
  /** Ready chunks, a prefix of `chunks` in order. */
  ready: ReadyChunk[]
}

/**
 * The ready prefix of a paragraph's chunks: each listed chunk's meta and
 * audio must agree with the live text hash, the chunk layout and each other.
 * The first chunk that fails ends the prefix; nothing past it is trusted.
 */
/**
 * Recording candidates for every chunk of a paragraph, computed once per
 * request: today's identity first, then the pre-dash-rules recording where
 * the rules changed the chunk's spoken text (narrationChunkTextCandidates).
 */
async function chunkIdentities(chunks: NarrationChunk[], provider: NarrationProvider, model: string, voiceId: string, settings: NarrationSynthesisSettings, language: NarrationLanguage): Promise<NarrationChunkCandidate[][]> {
  return Promise.all(chunks.map(chunk => narrationChunkTextCandidates(chunk, { provider, model, voiceId, settings, language })))
}

/** The candidate a listed recording is, if any: only then is the listing trusted. */
function listedCandidate(candidates: NarrationChunkCandidate[] | undefined, hash: string): NarrationChunkCandidate | undefined {
  return candidates?.find(candidate => candidate.hash === hash)
}

/** The chunk as a given candidate recording was made: same words and range, that candidate's text. */
function chunkAsRecorded(chunk: NarrationChunk, candidate: NarrationChunkCandidate): NarrationChunk {
  return candidate.text === chunk.text ? chunk : { ...chunk, text: candidate.text }
}

/**
 * One listed recording, only if its meta and audio agree with the live text
 * hash, the chunk layout and each other. Null means missing or torn.
 */
async function readReadyChunk(bucket: R2Bucket, provider: NarrationProvider, position: number, expected: NarrationChunk, listedHash: string, _textHash: string): Promise<ReadyChunk | null> {
  const keys = narrationBlobKeys(listedHash, provider)
  const [meta, head] = await Promise.all([readJsonObject<NarrationBlobMeta>(bucket, keys.meta), withOneRetry(() => bucket.head(keys.audio))])
  if (!meta || !head || meta.version !== NARRATION_CACHE_VERSION || meta.provider !== provider || meta.hash !== listedHash) return null
  // Blob identity is provider/model/voice/settings/chunk text, not paragraph
  // position. This is what lets unchanged chunks survive a local text edit
  // and lets identical text share audio across books and editions.
  if (meta.text !== expected.text || !(meta.duration > 0) || !meta.timingsUsable || !Array.isArray(meta.words) || head.size !== meta.audioBytes || head.size < 800) return null
  return {
    index: position,
    hash: meta.hash,
    wordFrom: expected.wordFrom,
    wordTo: expected.wordTo,
    duration: meta.duration,
    words: meta.timingsUsable && Array.isArray(meta.words) ? meta.words : null,
    alignment: meta.alignment,
    timingsUsable: meta.timingsUsable,
    audioBytes: meta.audioBytes,
  }
}

function mapEntryMatches(entry: NarrationMapEntry | null, textHash: string, chunkCount: number, voiceId: string, model: string): entry is NarrationMapEntry {
  return !!entry && entry.textHash === textHash && entry.chunkCount === chunkCount && entry.voiceId === voiceId && entry.model === model
}

async function readParagraphState(bucket: R2Bucket, provider: NarrationProvider, mapKey: string, textHash: string, chunks: NarrationChunk[], voiceId: string, model: string, settings: NarrationSynthesisSettings, language: NarrationLanguage, identities?: NarrationChunkCandidate[][]): Promise<ParagraphState> {
  const state: ParagraphState = { textHash, chunks, ready: [] }
  const entry = await readMapEntry(bucket, mapKey)
  if (!mapEntryMatches(entry, textHash, chunks.length, voiceId, model)) return state
  const hashes = identities ?? await chunkIdentities(chunks, provider, model, voiceId, settings, language)
  // Every listed chunk is validated side by side (2026-10-20: one chunk after
  // another made a cached three-paragraph ensure 1.4–15 s in production and
  // failed the post-deploy check). The bucket bounds how many run at once.
  const validated = await Promise.all(entry.chunks.map(listed => {
    const position = listed.index
    const expected = chunks[position]
    const candidate = listedCandidate(hashes[position], listed.hash)
    if (!expected || !candidate || listed.wordFrom !== expected.wordFrom || listed.wordTo !== expected.wordTo) return null
    return readReadyChunk(bucket, provider, position, chunkAsRecorded(expected, candidate), listed.hash, textHash)
  }))
  for (const ready of validated) if (ready) state.ready.push(ready)
  state.ready.sort((a, b) => a.index - b.index)
  return state
}

/** R2 calls one request keeps in flight: a Worker opens at most six connections at once. */
const R2_CONCURRENCY = 6

interface StorageTiming { calls: number; busyMs: number }

/**
 * A per-request view of the bucket that keeps at most `limit` calls in flight
 * and records how many it made and how long any was outstanding, for the
 * Server-Timing header. Behaviour is otherwise the bucket's own.
 */
export function meteredBucket(bucket: R2Bucket, limit = R2_CONCURRENCY, clock: () => number = Date.now): { bucket: R2Bucket; timing: StorageTiming } {
  const timing: StorageTiming = { calls: 0, busyMs: 0 }
  let active = 0
  let busySince = 0
  const waiting: Array<() => void> = []
  const run = async <T>(call: () => Promise<T>): Promise<T> => {
    // A released slot is handed straight to the next waiter, so `active` only counts real calls.
    if (active >= limit) await new Promise<void>(resolve => waiting.push(resolve))
    else { if (active === 0) busySince = clock(); active += 1 }
    timing.calls += 1
    try { return await call() } finally {
      const next = waiting.shift()
      if (next) next()
      else { active -= 1; if (active === 0) timing.busyMs += clock() - busySince }
    }
  }
  const view = {
    get: (key: string, options?: R2GetOptions) => run(() => bucket.get(key, options)),
    head: (key: string) => run(() => bucket.head(key)),
    put: (key: string, value: Parameters<R2Bucket['put']>[1], options?: R2PutOptions) => run(() => bucket.put(key, value, options)),
    list: (options?: R2ListOptions) => run(() => bucket.list(options)),
    delete: (keys: string | string[]) => run(() => bucket.delete(keys)),
  }
  return { bucket: view as unknown as R2Bucket, timing }
}

/**
 * The chunk list to write into the map: our validated prefix, extended by
 * whatever the existing entry already lists beyond it as long as each listed
 * recording is the one today's text, voice and settings would produce. A
 * transient miss while validating one chunk must never drop the chunks after
 * it: readers validate on read and regenerate only the chunk that fails.
 */
function listedChunksForMap(existing: NarrationMapEntry | null, ready: ReadyChunk[], chunks: NarrationChunk[], identities: NarrationChunkCandidate[][], textHash: string, voiceId: string, model: string): NarrationMapEntry['chunks'] {
  const listed = new Map(ready.map(item => [item.index, { index: item.index, hash: item.hash, wordFrom: item.wordFrom, wordTo: item.wordTo }]))
  if (mapEntryMatches(existing, textHash, chunks.length, voiceId, model)) {
    for (const entry of existing.chunks) {
      const expected = chunks[entry.index]
      if (expected && listedCandidate(identities[entry.index], entry.hash) && entry.wordFrom === expected.wordFrom && entry.wordTo === expected.wordTo && !listed.has(entry.index)) listed.set(entry.index, entry)
    }
  }
  return [...listed.values()].sort((a, b) => a.index - b.index)
}

function chunkPayload(chunk: NarrationChunk, ready: ReadyChunk | undefined, provider: NarrationProvider) {
  if (!ready) return { index: chunk.index, wordFrom: chunk.wordFrom, wordTo: chunk.wordTo, ready: false as const }
  return {
    index: chunk.index,
    wordFrom: chunk.wordFrom,
    wordTo: chunk.wordTo,
    ready: true as const,
    hash: ready.hash,
    audioPath: narrationAudioPath(ready.hash, provider),
    url: `/api/audio-file?path=${encodeURIComponent(narrationAudioPath(ready.hash, provider))}`,
    duration: ready.duration,
    words: ready.words,
    alignment: ready.alignment,
    timingsUsable: ready.timingsUsable,
  }
}

/** Listing payload from the map alone: what is recorded, not re-validated. */
function listedParagraphPayload(paragraph: number, textHash: string, chunks: NarrationChunk[], listed: NarrationMapEntry['chunks'], provider: NarrationProvider) {
  const complete = chunks.length > 0 && listed.length === chunks.length
  return {
    paragraph,
    status: complete ? 'ready' as const : listed.length > 0 ? 'partial' as const : 'pending' as const,
    textHash,
    chunkCount: chunks.length,
    readyChunks: listed.length,
    listedOnly: true,
    chunks: chunks.map((chunk, position) => {
      const entry = listed.find(item => item.index === position)
      if (!entry) return { index: chunk.index, wordFrom: chunk.wordFrom, wordTo: chunk.wordTo, ready: false as const }
      return {
        index: chunk.index, wordFrom: chunk.wordFrom, wordTo: chunk.wordTo, ready: true as const, hash: entry.hash,
        audioPath: narrationAudioPath(entry.hash, provider), url: `/api/audio-file?path=${encodeURIComponent(narrationAudioPath(entry.hash, provider))}`,
      }
    }),
  }
}

/** Reader-facing description of a paragraph: its chunk layout and which chunks are playable. */
function paragraphPayload(paragraph: number, state: ParagraphState, provider: NarrationProvider, extra: Record<string, unknown> = {}) {
  const complete = state.chunks.length > 0 && state.ready.length === state.chunks.length
  const status = complete ? 'ready' as const : state.ready.length > 0 ? 'partial' as const : 'pending' as const
  const merged = complete
    ? paragraphWordsFromChunks([...state.ready].sort((a, b) => a.index - b.index).map(chunk => ({ words: chunk.words ?? [], duration: chunk.duration })))
    : null
  const allTimed = complete && state.ready.every(chunk => chunk.timingsUsable && chunk.words)
  return {
    paragraph,
    status,
    textHash: state.textHash,
    chunkCount: state.chunks.length,
    readyChunks: state.ready.length,
    chunks: state.chunks.map(chunk => chunkPayload(chunk, state.ready.find(item => item.index === chunk.index), provider)),
    duration: merged?.duration,
    words: allTimed && merged ? merged.words : null,
    timingsUsable: allTimed,
    ...extra,
  }
}

// ===== GET /api/narration/chapter =====

async function handleChapter(request: Request, env: NarrationEnv, deps: NarrationDeps): Promise<Response> {
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  const config = narrationConfig(env)
  const scope = parseScope(new URL(request.url))
  if (!scope) return jsonResponse({ error: 'Invalid scope' }, 400, request)
  if (editionHold(scope.bookId, scope.editionKey)) return heldNarrationResponse(request)
  // Listing costs an edition parse, a prefix list and one R2 read per
  // paragraph, so it is throttled per address like the patch endpoint.
  const clientIP = request.headers.get('cf-connecting-ip') || 'unknown'
  if (!deps.warmAuthorized && !await deps.checkRateLimit(`narration-chapter:${clientIP}`, env.RATE_LIMIT, 20)) {
    return jsonResponse({ error: 'Rate limit exceeded' }, 429, request)
  }
  if (!config.enabled || !env.AUDIO_BUCKET) return jsonResponse({ ...publicConfig(config), paragraphs: [] }, 200, request)
  if (isPrivateBook(scope.bookId) || !isPilotScope(scope.bookId, scope.editionKey, scope.chapter)) return jsonResponse({ error: 'Outside the pilot scope' }, 403, request)
  const language = narrationLanguage(scope.bookId, scope.editionKey)
  if (!language || !providerSpeaks(config.provider, language)) return jsonResponse({ error: 'Outside the pilot scope' }, 403, request)
  const voice = config.voices.find(item => item.key === scope.voiceKey)
  if (!voice) return jsonResponse({ error: 'Unknown voice' }, 400, request)
  const text = await loadChapterParagraphs(request, env, scope.bookId, scope.editionKey, scope.chapter)
  if (!text) return jsonResponse({ error: 'Chapter text unavailable' }, 404, request)
  if (text.modernPending) return modernPendingResponse(request)

  const bucket = env.AUDIO_BUCKET
  const listed = await bucket.list({ prefix: narrationMapPrefix(scope.bookId, scope.editionKey, scope.chapter, voice.key, config.provider) })
  const present = new Set(listed.objects.map((object: { key: string }) => object.key))
  const paragraphs = await Promise.all(text.paragraphs.map(async (raw, index) => {
    const tokens = narrationTokens(raw)
    const chunks = chunkNarrationTokens(tokens, undefined, language)
    const textHash = await sha256Hex(tokens.join(' '))
    const mapKey = narrationMapKey(scope.bookId, scope.editionKey, scope.chapter, voice.key, index, config.provider)
    if (!present.has(mapKey)) return { paragraph: index, status: 'missing' as const, textHash, chunkCount: chunks.length, readyChunks: 0 }
    // The listing reports what the map records for today's text, voice and
    // settings; it does not open every blob (a 430-paragraph chapter would
    // exceed the Worker's subrequest budget). The ensure path validates the
    // audio and metadata of each chunk before anything plays.
    const identities = await chunkIdentities(chunks, config.provider, config.model, voice.id, config.settings, language)
    const entry = await readMapEntry(bucket, mapKey)
    const listedChunks = listedChunksForMap(entry, [], chunks, identities, textHash, voice.id, config.model)
    if (listedChunks.length === 0) return { paragraph: index, status: 'stale' as const, textHash, chunkCount: chunks.length, readyChunks: 0 }
    return listedParagraphPayload(index, textHash, chunks, listedChunks, config.provider)
  }))
  const response = jsonResponse({
    bookId: scope.bookId,
    editionKey: scope.editionKey,
    chapter: scope.chapter,
    voice: voice.key,
    model: config.model,
    paragraphs,
  }, 200, request)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

// ===== Usage accounting, ceilings, breaker =====

interface UsageCounters {
  bytes: number
  requests: number
  generated: number
  failed: number
  cacheHits: number
  providerMs: number
}

const EMPTY_USAGE: UsageCounters = { bytes: 0, requests: 0, generated: 0, failed: 0, cacheHits: 0, providerMs: 0 }

/**
 * Readers and the background warm runs each have their own daily counter, so a warm run can never use up the
 * readers' day (Anders, 19 Nov 2026: a run hit the shared ceiling and readers saw "Daily narration limit
 * reached"). The month is one counter for both: it bounds total spend.
 */
type UsagePool = 'reader' | 'warm'
function usageKeys(now: number, pool: UsagePool = 'reader'): { day: string; month: string } {
  const date = new Date(now)
  const day = date.toISOString().slice(0, 10)
  return { day: `narration:usage:${pool}-day:${day}`, month: `narration:usage:month:${day.slice(0, 7)}` }
}

async function readUsage(kv: KVNamespace | undefined, key: string): Promise<UsageCounters> {
  if (!kv) return { ...EMPTY_USAGE }
  try {
    const stored = await kv.get<Partial<UsageCounters>>(key, 'json')
    return { ...EMPTY_USAGE, ...(stored || {}) }
  } catch {
    return { ...EMPTY_USAGE }
  }
}

async function addUsage(kv: KVNamespace | undefined, now: number, delta: Partial<UsageCounters>, pool: UsagePool): Promise<void> {
  if (!kv) return
  const keys = usageKeys(now, pool)
  for (const [key, ttl] of [[keys.day, 3 * 86400], [keys.month, 40 * 86400]] as const) {
    try {
      const current = await readUsage(kv, key)
      const next: UsageCounters = { ...current }
      for (const field of Object.keys(EMPTY_USAGE) as Array<keyof UsageCounters>) {
        next[field] = current[field] + (delta[field] ?? 0)
      }
      await kv.put(key, JSON.stringify(next), { expirationTtl: ttl })
    } catch { /* accounting is best effort; ceilings stay conservative */ }
  }
}

interface Breaker { failures: number; openUntil: number }

async function readBreaker(kv: KVNamespace | undefined): Promise<Breaker> {
  if (!kv) return { failures: 0, openUntil: 0 }
  try { return { failures: 0, openUntil: 0, ...((await kv.get<Partial<Breaker>>('narration:breaker', 'json')) || {}) } } catch { return { failures: 0, openUntil: 0 } }
}

async function recordProviderOutcome(kv: KVNamespace | undefined, now: number, ok: boolean): Promise<void> {
  if (!kv) return
  try {
    if (ok) { await kv.delete('narration:breaker'); return }
    const current = await readBreaker(kv)
    const failures = current.failures + 1
    const openUntil = failures >= BREAKER_FAILURES ? now + BREAKER_OPEN_MS : 0
    await kv.put('narration:breaker', JSON.stringify({ failures, openUntil }), { expirationTtl: 600 })
  } catch { /* best effort */ }
}

async function handleUsage(request: Request, env: NarrationEnv, deps: NarrationDeps): Promise<Response> {
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  if (!deps.warmAuthorized && !await deps.verifySiteAdmin(env, request)) return jsonResponse({ error: 'Forbidden' }, 403, request)
  const config = narrationConfig(env)
  const now = (deps.now || Date.now)()
  const keys = usageKeys(now)
  const [day, warmDay, month, breaker] = await Promise.all([readUsage(env.RATE_LIMIT, keys.day), readUsage(env.RATE_LIMIT, usageKeys(now, 'warm').day), readUsage(env.RATE_LIMIT, keys.month), readBreaker(env.RATE_LIMIT)])
  return jsonResponse({
    ...publicConfig(config),
    ceilings: { dailyBytes: config.dailyBytes, warmDailyBytes: config.warmDailyBytes, monthlyBytes: config.monthlyBytes },
    day, warmDay, month,
    reservations: config.provider === 'grok' && env.NARRATION_COORDINATOR
      ? await env.NARRATION_COORDINATOR.getByName('budget:' + new Date(now).toISOString().slice(0, 7)).usage() : undefined,
    breaker: { failures: breaker.failures, open: breaker.openUntil > now, openUntil: breaker.openUntil || null },
    accounting: { unit: 'utf8_text_bytes', note: 'Operational ceiling only; verify provider billing against the account statement.' },
  }, 200, request)
}

// ===== Provider =====

export interface NarrationSynthesisResult {
  audio: Uint8Array
  segments: TimingSegment[]
  reportedDuration: number
  timingsSource: 'with-timestamp' | 'ssml-mark' | 'grok-grapheme' | 'none'
  attempts: number
  providerMs: number
}

export class NarrationProviderError extends Error {
  constructor(message: string, readonly code: 'provider_auth' | 'provider_payment' | 'provider_unavailable' | 'provider_rejected' | 'provider_empty' | 'storage_failed' | 'budget_exhausted' | 'lease_lost', readonly status?: number) {
    super(message)
  }
}

function fishRequestBody(text: string, voiceId: string, settings: NarrationSynthesisSettings): string {
  return JSON.stringify({
    text,
    reference_id: voiceId,
    format: settings.format,
    mp3_bitrate: settings.mp3Bitrate,
    latency: settings.latency,
    normalize: settings.normalize,
    temperature: settings.temperature,
    top_p: settings.topP,
    prosody: { speed: settings.speed },
    chunk_length: settings.chunkLength,
  })
}

/**
 * A fetch whose deadline covers the whole exchange, body included: a
 * provider that answers headers promptly and then stalls mid-stream must not
 * hold a Worker request (and its lock) open indefinitely. `release()` must
 * be called once the body has been consumed.
 */
function fetchWithDeadline(fetchImpl: typeof fetch, input: string, init: RequestInit, timeoutMs: number): { response: Promise<Response>; release: () => void } {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const response = fetchImpl(input, { ...init, signal: controller.signal })
  return { response, release: () => clearTimeout(timer) }
}

/**
 * One paragraph through Fish, timestamps first. Retries are bounded (two
 * backoffs) and only for overload / network failures; authentication, payment
 * and validation errors surface immediately so a misconfiguration cannot turn
 * into a retry storm. If the timestamp endpoint is unavailable on the account
 * the plain endpoint is used once and the result carries no timings.
 */
export async function synthesizeWithFish(input: {
  apiKey: string
  baseUrl: string
  model: string
  voiceId: string
  text: string
  settings: NarrationSynthesisSettings
  fetchImpl: typeof fetch
  sleep: (ms: number) => Promise<void>
  now: () => number
  /** No attempt starts if it could not finish before this time. */
  deadlineAt?: number
}): Promise<NarrationSynthesisResult> {
  const startedAt = input.now()
  const headers = {
    Authorization: `Bearer ${input.apiKey}`,
    model: input.model,
    'Content-Type': 'application/json',
  }
  const body = fishRequestBody(input.text, input.voiceId, input.settings)
  let attempts = 0
  let lastError: NarrationProviderError | null = null
  let endpoint: 'with-timestamp' | 'none' = 'with-timestamp'
  for (let attempt = 0; attempt <= PROVIDER_RETRY_DELAYS_MS.length; attempt += 1) {
    if (attempt > 0) await input.sleep(PROVIDER_RETRY_DELAYS_MS[attempt - 1])
    if (input.deadlineAt != null && input.now() + PROVIDER_TIMEOUT_MS > input.deadlineAt && attempts > 0) break
    attempts += 1
    const exchange = fetchWithDeadline(
      input.fetchImpl,
      endpoint === 'with-timestamp' ? `${input.baseUrl}/v1/tts/stream/with-timestamp` : `${input.baseUrl}/v1/tts`,
      { method: 'POST', headers: { ...headers, Accept: endpoint === 'with-timestamp' ? 'text/event-stream' : 'audio/mpeg' }, body },
      PROVIDER_TIMEOUT_MS,
    )
    try {
      let response: Response
      try {
        response = await exchange.response
      } catch (error) {
        lastError = new NarrationProviderError(`network: ${(error as Error)?.name || 'error'}`, 'provider_unavailable')
        continue
      }
      if (response.status === 401 || response.status === 403) throw new NarrationProviderError('Fish rejected the API key', 'provider_auth', response.status)
      if (response.status === 402) throw new NarrationProviderError('Fish account has no credit', 'provider_payment', response.status)
      if ((response.status === 404 || response.status === 405 || response.status === 501) && endpoint === 'with-timestamp') {
        endpoint = 'none'
        attempt -= 1 // the fallback endpoint gets a fresh attempt budget
        continue
      }
      if (response.status === 429 || response.status >= 500) {
        lastError = new NarrationProviderError(`Fish answered ${response.status}`, 'provider_unavailable', response.status)
        continue
      }
      if (!response.ok) throw new NarrationProviderError(`Fish answered ${response.status}`, 'provider_rejected', response.status)

      let bodyText: string | null = null
      let bodyBytes: Uint8Array | null = null
      try {
        if (endpoint === 'with-timestamp') bodyText = await response.text()
        else bodyBytes = new Uint8Array(await response.arrayBuffer())
      } catch (error) {
        // The deadline fired mid-stream or the connection dropped: retryable.
        lastError = new NarrationProviderError(`stream: ${(error as Error)?.name || 'error'}`, 'provider_unavailable')
        continue
      }
      if (bodyText != null) {
        const stream = parseFishTimestampSse(bodyText)
        if (stream.audio.length === 0) throw new NarrationProviderError('Fish returned no audio', 'provider_empty', response.status)
        const absolute = absoluteSegments(stream.snapshots)
        return { audio: stream.audio, segments: absolute.segments, reportedDuration: absolute.duration, timingsSource: 'with-timestamp', attempts, providerMs: input.now() - startedAt }
      }
      const audio = bodyBytes as Uint8Array
      if (audio.length === 0) throw new NarrationProviderError('Fish returned no audio', 'provider_empty', response.status)
      return { audio, segments: [], reportedDuration: 0, timingsSource: 'none', attempts, providerMs: input.now() - startedAt }
    } finally {
      exchange.release()
    }
  }
  throw lastError || new NarrationProviderError('Fish unavailable', 'provider_unavailable')
}

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

/** Google synthesis with a mark immediately before every spoken token. */
export async function synthesizeWithGoogle(input: {
  apiKey: string
  baseUrl: string
  voiceId: string
  text: string
  fetchImpl: typeof fetch
  sleep: (ms: number) => Promise<void>
  now: () => number
  deadlineAt?: number
}): Promise<NarrationSynthesisResult> {
  const startedAt = input.now()
  const tokens = input.text.split(' ').filter(Boolean)
  const ssml = `<speak>${tokens.map((token, index) => `<mark name="w${index}"/>${xmlEscape(token)}`).join(' ')}</speak>`
  const body = JSON.stringify({
    input: { ssml },
    voice: { languageCode: 'en-US', name: input.voiceId },
    audioConfig: { audioEncoding: 'MP3' },
    enableTimePointing: ['SSML_MARK'],
  })
  let attempts = 0
  let lastError: NarrationProviderError | null = null
  for (let attempt = 0; attempt <= PROVIDER_RETRY_DELAYS_MS.length; attempt += 1) {
    if (attempt > 0) await input.sleep(PROVIDER_RETRY_DELAYS_MS[attempt - 1])
    if (input.deadlineAt != null && input.now() + PROVIDER_TIMEOUT_MS > input.deadlineAt && attempts > 0) break
    attempts += 1
    const exchange = fetchWithDeadline(input.fetchImpl, `${input.baseUrl}/v1beta1/text:synthesize?key=${encodeURIComponent(input.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    }, PROVIDER_TIMEOUT_MS)
    try {
      let response: Response
      try { response = await exchange.response } catch (error) {
        lastError = new NarrationProviderError(`network: ${(error as Error)?.name || 'error'}`, 'provider_unavailable')
        continue
      }
      if (response.status === 401 || response.status === 403) throw new NarrationProviderError('Google rejected the API key or voice', 'provider_auth', response.status)
      if (response.status === 429 || response.status >= 500) {
        lastError = new NarrationProviderError(`Google answered ${response.status}`, 'provider_unavailable', response.status)
        continue
      }
      if (!response.ok) throw new NarrationProviderError(`Google answered ${response.status}`, 'provider_rejected', response.status)
      const payload = await response.json() as { audioContent?: string; timepoints?: Array<{ markName?: string; timeSeconds?: number }> }
      if (!payload.audioContent) throw new NarrationProviderError('Google returned no audio', 'provider_empty', response.status)
      const audio = decodeBase64(payload.audioContent)
      const duration = mp3DurationSeconds(audio) ?? 0
      const marks = new Map<number, number>()
      for (const point of payload.timepoints || []) {
        const match = /^w(\d+)$/.exec(point.markName || '')
        if (match && typeof point.timeSeconds === 'number' && Number.isFinite(point.timeSeconds)) marks.set(Number(match[1]), point.timeSeconds)
      }
      const segments: TimingSegment[] = tokens.flatMap((token, index) => {
        const start = marks.get(index)
        if (start == null) return []
        const end = marks.get(index + 1) ?? duration
        return [{ text: token, start, end: Math.max(start, end) }]
      })
      return { audio, segments, reportedDuration: duration, timingsSource: 'ssml-mark', attempts, providerMs: input.now() - startedAt }
    } finally {
      exchange.release()
    }
  }
  throw lastError || new NarrationProviderError('Google unavailable', 'provider_unavailable')
}


/** Every paid attempt reserves its maximum text cost before sending bytes. */
/**
 * Only Grok narrates Danish: Google is asked for an en-US voice and Fish
 * guesses the language from the text, so a Danish edition stays outside
 * their scope.
 */
export function providerSpeaks(provider: NarrationProvider, language: NarrationLanguage): boolean {
  return language === 'en' || provider === 'grok'
}

export async function synthesizeWithGrok(input: {
  apiKey: string; baseUrl: string; voiceId: string; text: string
  /** The edition's spoken language (narrationLanguage); English when absent (own books). */
  language?: NarrationLanguage
  settings: NarrationSynthesisSettings; fetchImpl: typeof fetch
  sleep: (ms: number) => Promise<void>; now: () => number; deadlineAt?: number
  reserve: () => Promise<boolean>
}): Promise<NarrationSynthesisResult> {
  const startedAt = input.now()
  let attempts = 0
  let lastError: NarrationProviderError | null = null
  for (let attempt = 0; attempt <= PROVIDER_RETRY_DELAYS_MS.length; attempt++) {
    if (attempt) await input.sleep(PROVIDER_RETRY_DELAYS_MS[attempt - 1])
    if (attempt && input.deadlineAt != null && input.now() + PROVIDER_TIMEOUT_MS > input.deadlineAt) break
    if (!await input.reserve()) throw new NarrationProviderError('Narration ceiling reached', 'budget_exhausted')
    attempts++
    const exchange = fetchWithDeadline(input.fetchImpl, input.baseUrl + '/v1/tts', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + input.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: input.text, voice_id: input.voiceId, language: input.language ?? 'en',
        with_timestamps: true, text_normalization: input.settings.normalize, speed: input.settings.speed,
        output_format: { codec: 'mp3', sample_rate: 24000, bit_rate: input.settings.mp3Bitrate * 1000 } }),
    }, PROVIDER_TIMEOUT_MS)
    try {
      let response: Response
      try { response = await exchange.response } catch {
        lastError = new NarrationProviderError('Grok network timeout', 'provider_unavailable')
        continue
      }
      if (response.status === 401 || response.status === 403) throw new NarrationProviderError('Grok authentication failed', 'provider_auth', response.status)
      if (response.status === 402) throw new NarrationProviderError('Grok account credit unavailable', 'provider_payment', response.status)
      if (response.status === 429 || response.status >= 500) {
        await response.body?.cancel()
        lastError = new NarrationProviderError('Grok temporarily unavailable', 'provider_unavailable', response.status)
        continue
      }
      if (!response.ok) throw new NarrationProviderError('Grok rejected synthesis', 'provider_rejected', response.status)
      let payload: GrokTimingEnvelope
      try { payload = await response.json() as GrokTimingEnvelope } catch {
        lastError = new NarrationProviderError('Grok incomplete response', 'provider_unavailable')
        continue
      }
      if (typeof payload.audio !== 'string' || !payload.audio || payload.audio.length > 8_000_000) throw new NarrationProviderError('Grok audio missing or oversized', 'provider_empty')
      let segments: TimingSegment[]
      try { segments = grokWordSegments(payload, input.text) } catch { throw new NarrationProviderError('Grok timestamps do not match', 'provider_rejected') }
      return { audio: decodeBase64(payload.audio), segments, reportedDuration: payload.duration,
        timingsSource: 'grok-grapheme', attempts, providerMs: input.now() - startedAt }
    } finally { exchange.release() }
  }
  throw lastError || new NarrationProviderError('Grok unavailable', 'provider_unavailable')
}

// ===== POST /api/narration/ensure (and /warm) =====

interface EnsureRequestBody {
  /**
   * 'book-transition': the Bible's "You have completed …" line after `chapter`.
   * 'chapter-announcement': "Chapter 1. Loomings." before `chapter`. Both are
   * spoken navigation, built here from the book's own chapter list.
   */
  kind?: 'book-transition' | 'chapter-announcement'
  /** 'chapter-announcement' only: the Bible's between-books line has just been said ("Chapter 1." then follows). */
  after?: 'book-transition'
  nextChapter?: number
  bookId?: string
  editionKey?: string
  chapter?: number
  voice?: string
  paragraphs?: Array<{ index?: number; textHash?: string; fromChunk?: number }>
  /** 'next': generate at most one missing chunk, then answer. 'all': everything missing, within the time budget. */
  mode?: 'next' | 'all' | 'cache'
  /** Initial speculative target. The Worker stops after reaching this much ready audio. */
  targetSeconds?: number
}

type EnsureParagraphResult =
  | ReturnType<typeof paragraphPayload>
  | { paragraph: number; status: 'text_mismatch'; textHash: string }
  | { paragraph: number; status: 'failed'; textHash: string; reason: string; retryAfterMs?: number; detail?: string }

async function handleEnsure(request: Request, env: NarrationEnv, ctx: ExecutionContext, deps: NarrationDeps, caller: 'reader' | 'prepare' | 'warm', hold?: () => void): Promise<Response> {
  const handlerStartedAt = Date.now()
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  if (caller === 'warm' && !deps.warmAuthorized) return jsonResponse({ error: 'Forbidden' }, 403, request)
  const config = narrationConfig(env)
  if (config.provider === 'grok' && !env.NARRATION_COORDINATOR) return jsonResponse({ error: 'Narration coordinator unavailable' }, 503, request)
  if (!config.enabled || !env.AUDIO_BUCKET || (config.provider === 'grok' ? !env.XAI_API_KEY : config.provider === 'google' ? !env.GOOGLE_TTS_API_KEY : !env.FISH_AUDIO_API_KEY)) {
    return jsonResponse({ error: 'Narration pilot is not configured', reason: config.reason }, 503, request)
  }
  let userId: string
  let guest = false
  // Cost ledger owner: the signed-in reader, else the hashed IP key, or "warm".
  let ledger: AiIdentity = { guest: WARM_GUEST_KEY }
  // Audiobooks are Premium (Anders, 24 Dec 2026), the free month included. Read beside the chapter's text, so listening waits no longer.
  let premium: Promise<boolean | null> | null = null
  if (caller === 'warm') {
    userId = 'warm'
  } else {
    const user = await deps.verifyUser(env, request)
    if (caller === 'reader' && !user) {
      // A guest's listening trial is Grok's guest voices only (lib/listenTrial.ts).
      if (config.provider !== 'grok') return jsonResponse({ error: 'Sign in to prepare narration' }, 401, request)
      guest = true
    }
    if (caller === 'prepare' && user?.email.trim().toLowerCase() === 'ahvelplund@fastmail.com') {
      return new Response(null, { status: 204 })
    }
    if (caller === 'reader' && user) premium = loadPremiumAccess(env, user.id, new Date((deps.now || Date.now)()))
    userId = user?.id || `guest:${request.headers.get('cf-connecting-ip') || 'unknown'}`
    ledger = { userId: user?.id ?? null, guest: ledgerGuestKey(request) }
  }

  let body: EnsureRequestBody
  try { body = await request.json() as EnsureRequestBody } catch { return jsonResponse({ error: 'Invalid JSON' }, 400, request) }
  const bookTransition = body.kind === 'book-transition'
  const announcement = body.kind === 'chapter-announcement'
  if (body.kind !== undefined && !bookTransition && !announcement) return jsonResponse({ error: 'Unknown narration kind' }, 400, request)
  if (bookTransition && (caller !== 'reader' || config.provider !== 'grok' || !Number.isInteger(body.nextChapter) || Number(body.nextChapter) < 1)) {
    return jsonResponse({ error: 'Invalid book transition' }, 400, request)
  }
  // One recording, the announcement itself (paragraph 0), asked for by the reader while it listens.
  if (announcement && (caller !== 'reader' || config.provider !== 'grok' || !Array.isArray(body.paragraphs) || body.paragraphs.length !== 1 || body.paragraphs[0]?.index !== 0
    || (body.after !== undefined && body.after !== 'book-transition'))) {
    return jsonResponse({ error: 'Invalid chapter announcement' }, 400, request)
  }
  const bookId = typeof body.bookId === 'string' ? body.bookId : ''
  const editionKey = typeof body.editionKey === 'string' ? body.editionKey : ''
  const chapter = typeof body.chapter === 'number' ? body.chapter : NaN
  const voiceKey = typeof body.voice === 'string' ? body.voice : ''
  const mode: 'next' | 'all' | 'cache' = body.mode === 'cache' ? 'cache' : body.mode === 'all' ? 'all' : 'next'
  const targetSeconds = caller === 'prepare'
    ? Math.max(30, Math.min(60, Number(body.targetSeconds) || 45))
    : Number.POSITIVE_INFINITY
  if (!/^[a-z0-9-]{1,64}$/.test(bookId) || !/^[a-z0-9-]{1,32}$/.test(editionKey) || !Number.isInteger(chapter) || chapter < 1) {
    return jsonResponse({ error: 'Invalid scope' }, 400, request)
  }
  if (editionHold(bookId, editionKey)) return heldNarrationResponse(request)
  if (isPrivateBook(bookId) || isEditionWithheld(bookId, editionKey) || !isPilotScope(bookId, editionKey, chapter)) return jsonResponse({ error: 'Outside the narration scope' }, 403, request)
  // The spoken language comes from the edition on the server's allowlist, never from the request.
  const language = narrationLanguage(bookId, editionKey)
  if (!language || !providerSpeaks(config.provider, language)) return jsonResponse({ error: 'Outside the narration scope' }, 403, request)
  const voice = config.voices.find(item => item.key === voiceKey)
  if (!voice) return jsonResponse({ error: 'Unknown voice' }, 400, request)
  // Guests hear Ara and Helios only; Orion and Eve need an account, recorded or not.
  if (guest && !isGuestNarrationVoice(voice.key)) {
    return jsonResponse({ error: 'Sign in to prepare narration', reason: 'account_voice' }, 401, request)
  }
  if (caller === 'prepare' && usesRetainedBella(bookId, editionKey, voice.persona ?? 'female')) {
    return new Response(null, { status: 204 })
  }
  const requested = Array.isArray(body.paragraphs) ? body.paragraphs : []
  const maxParagraphs = caller === 'prepare' ? 8 : NARRATION_MAX_PARAGRAPHS_PER_REQUEST
  if (requested.length === 0 || requested.length > maxParagraphs) {
    return jsonResponse({ error: `Request 1–${maxParagraphs} paragraphs` }, 400, request)
  }
  const requestLimit = caller === 'prepare' ? 8 : NARRATION_ENSURE_RATE_PER_MINUTE
  if (caller !== 'warm' && !await deps.checkRateLimit(`narration:${caller}:${userId}`, env.RATE_LIMIT, requestLimit)) {
    return jsonResponse({ error: 'Rate limit exceeded' }, 429, request)
  }

  const textStartedAt = Date.now()
  const text = await loadChapterParagraphs(request, env, bookId, editionKey, chapter, bookTransition ? body.nextChapter : undefined, announcement && { afterBookTransition: body.after === 'book-transition' })
  const textMs = Date.now() - textStartedAt
  // Only a plan that was read refuses: an unreadable one never stops a paying reader's book.
  if (await premium === false) return jsonResponse({ error: 'Premium required', reason: 'premium_required' }, 402, request)
  if (!text) return jsonResponse({ error: bookTransition ? 'Book transition unavailable' : announcement ? 'Nothing to announce' : 'Chapter text unavailable', ...(announcement ? { reason: 'no_announcement' } : {}) }, 404, request)
  if (text.modernPending) return modernPendingResponse(request)

  const now = deps.now || Date.now
  const sleep = deps.sleep || ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)))
  const fetchImpl = deps.fetchImpl || fetch
  const metered = meteredBucket(env.AUDIO_BUCKET)
  const bucket = metered.bucket
  const kv = env.RATE_LIMIT
  let providerMs = 0
  const requestStartedAt = now()
  const results: EnsureParagraphResult[] = []
  let generatedThisRequest = 0
  let generationDone = mode === 'cache'
  let preparedDuration = 0
  let cachedChars = 0
  // One accounting write per request: concurrent read-modify-writes of the
  // same KV counters would lose increments.
  const usageDelta: UsageCounters = { ...EMPTY_USAGE }
  const pool: UsagePool = caller === 'warm' ? 'warm' : 'reader'
  const dailyLimit = pool === 'warm' ? config.warmDailyBytes : config.dailyBytes
  const bump = (delta: Partial<UsageCounters>) => {
    for (const field of Object.keys(EMPTY_USAGE) as Array<keyof UsageCounters>) usageDelta[field] += delta[field] ?? 0
  }

  // What is already recorded is read for every requested paragraph at once
  // (reads only: nothing is generated here). Generation below still runs one
  // paragraph after another, in request order, exactly as before.
  const cacheStartedAt = Date.now()
  const prepared = await Promise.all(requested.map(async item => {
    const index = typeof item.index === 'number' ? item.index : -1
    if (!Number.isInteger(index) || index < 0 || index >= text.paragraphs.length) {
      return { result: { paragraph: index, status: 'failed', textHash: '', reason: 'unknown_paragraph' } as EnsureParagraphResult }
    }
    const tokens = narrationTokens(text.paragraphs[index])
    const chunks = chunkNarrationTokens(tokens, undefined, language)
    const textHash = await sha256Hex(tokens.join(' '))
    const fromChunk = Number.isInteger(item.fromChunk) && Number(item.fromChunk) >= 0 && Number(item.fromChunk) < chunks.length ? Number(item.fromChunk) : 0
    if (typeof item.textHash === 'string' && item.textHash !== textHash) {
      return { result: { paragraph: index, status: 'text_mismatch', textHash } as EnsureParagraphResult }
    }
    if (chunks.length === 0) {
      return { result: { paragraph: index, status: 'failed', textHash, reason: 'empty_paragraph' } as EnsureParagraphResult }
    }
    // Announcements must never replace a source paragraph's map or appear in its listing.
    // A chapter announcement is listed by its words: "Chapter 1." is one recording per language and voice, whichever book.
    const mapKey = bookTransition
      ? `narration/grok/announcements/v1/${bookId}/${editionKey}/ch${chapter}/${voice.key}/to${body.nextChapter}.json`
      : announcement
        ? `narration/grok/announcements/chapter/v1/${language}/${voice.key}/${textHash}.json`
        : narrationMapKey(bookId, editionKey, chapter, voice.key, index, config.provider)
    const identities = await chunkIdentities(chunks, config.provider, config.model, voice.id, config.settings, language)
    const state = await readParagraphState(bucket, config.provider, mapKey, textHash, chunks, voice.id, config.model, config.settings, language, identities)
    return { index, chunks, textHash, fromChunk, mapKey, identities, state }
  }))
  const cacheMs = Date.now() - cacheStartedAt

  // A guest's listening trial (lib/listenTrial.ts): recordings handed out count
  // against today's slot for this hashed IP as they are served; narration to be
  // made is reserved below, before the provider is called.
  let guestSlot: ListenTrialSlot | null = null
  let guestTrialUsed = false
  if (guest) {
    guestSlot = await listenTrialSlot(env, { ip: requestGuestKey(request), check: ledgerGuestKey(request) === CHECK_GUEST_KEY, day: new Date(now()).toISOString().slice(0, 10) })
    const served = guestServedSeconds(prepared)
    if (served > 0 && !await takeListenTrial(env, guestSlot, served)) {
      return jsonResponse({ error: 'Sign in to prepare narration', code: LISTEN_TRIAL_USED_CODE }, 401, request)
    }
  }

  for (const paragraph of prepared) {
    if ('result' in paragraph) { results.push(paragraph.result); continue }
    const { index, chunks, textHash, fromChunk, mapKey, identities, state } = paragraph
    preparedDuration += state.ready.reduce((sum, ready) => sum + ready.duration, 0)
    if (preparedDuration >= targetSeconds) generationDone = true
    const countedReady = new Set(state.ready.map(item => item.index))
    const countNewReadyDuration = () => {
      preparedDuration += state.ready.filter(item => !countedReady.has(item.index)).reduce((sum, ready) => sum + ready.duration, 0)
      state.ready.forEach(item => countedReady.add(item.index))
      if (preparedDuration >= targetSeconds) generationDone = true
    }
    if (state.ready.length > 0) {
      bump({ requests: 1, cacheHits: 1 })
      for (const ready of state.ready) cachedChars += chunks.find(item => item.index === ready.index)?.text.length ?? 0
    }
    let failure: EnsureParagraphResult | null = null
    const extra: Record<string, unknown> = {}
    let adoptedByProbe = 0
    const writeMap = async () => {
      // Never shorten the map: keep every chunk the existing entry lists
      // beyond our prefix whose identity still matches today's text.
      const written = await publishNarrationMap(bucket, mapKey, existing => {
        const listed = listedChunksForMap(existing, state.ready, chunks, identities, textHash, voice.id, config.model)
        return {
          version: NARRATION_CACHE_VERSION,
          textHash,
          chunker: NARRATION_CHUNKER_VERSION,
          chunkCount: chunks.length,
          voiceKey: voice.key,
          voiceId: voice.id,
          model: config.model,
          bookId, editionKey, chapter, paragraphIndex: index,
          chunks: listed,
          complete: listed.length === chunks.length,
          publishedAt: new Date(now()).toISOString(),
        }
      })
      return written.chunks
    }

    while (state.ready.length < chunks.length && !generationDone && !failure) {
      if (now() - requestStartedAt > REQUEST_TIME_BUDGET_MS) { generationDone = true; break }
      const chunk = chunks.find(item => item.index >= fromChunk && !state.ready.some(ready => ready.index === item.index))
      if (!chunk) break
      // New recordings are always made from today's spoken text.
      const identity = { hash: identities[chunk.index][0].hash }

      // The map is an index, not the truth: keys are content-addressed, so
      // probe the recording itself before paying for a synthesis. A map that
      // lags its last write, or a miss while validating the prefix, would
      // otherwise cost a synthesis of a chunk that already exists. The
      // pre-dash-rules recording is probed only when today's is missing.
      let present: ReadyChunk | null = null
      for (const candidate of identities[chunk.index]) {
        present = await readReadyChunk(bucket, config.provider, chunk.index, chunkAsRecorded(chunk, candidate), candidate.hash, textHash)
        if (present) break
      }
      if (present) {
        state.ready.push(present)
        adoptedByProbe += 1
        countNewReadyDuration()
        continue
      }

      // Someone else may be generating this exact chunk right now.
      const lockKey = `narration:lock:${identity.hash}`
      // Grok's lease is the coordinator's claim below; the KV lock is the other providers'.
      let locked = false
      if (config.provider !== 'grok') { try { locked = !!(kv && await kv.get(lockKey)) } catch { locked = false } }
      if (locked) {
        const arrived = await waitForChunk(bucket, config.provider, mapKey, state, voice.id, config.model, config.settings, language, now, sleep)
        if (arrived) { extra.waited = true; countNewReadyDuration(); if (mode === 'next') generationDone = true; continue }
        extra.retryAfterMs = 1500
        break
      }

      const keys = usageKeys(now(), pool)
      // Breaker and ceilings are read side by side: three KV reads, one round trip.
      const [breaker, day, month] = await Promise.all([readBreaker(kv), readUsage(kv, keys.day), readUsage(kv, keys.month)])
      if (breaker.openUntil > now()) {
        failure = { paragraph: index, status: 'failed', textHash, reason: 'provider_unavailable', retryAfterMs: breaker.openUntil - now() }
        break
      }
      const textBytes = utf8ByteLength(chunk.text)
      if (day.bytes + usageDelta.bytes + textBytes > dailyLimit || month.bytes + usageDelta.bytes + textBytes > config.monthlyBytes) {
        failure = { paragraph: index, status: 'failed', textHash, reason: 'budget_exhausted', retryAfterMs: msUntilNextUtcDay(now()) }
        bump({ requests: 1, failed: 1 })
        break
      }

      // A guest's sentence group is reserved against today's trial at its
      // estimated length before anything is paid for, strictly within the
      // ceiling; the global ceilings above and the per-chunk budget
      // reservation below apply to it as to anyone's.
      let guestReserved = 0
      if (guestSlot) {
        const estimate = estimatedNarrationSeconds(chunk.text)
        if (!await takeListenTrial(env, guestSlot, estimate, { strict: true })) {
          guestTrialUsed = true
          generationDone = true
          break
        }
        guestReserved = estimate
      }
      const giveBackGuest = async () => {
        if (guestSlot && guestReserved > 0) await returnListenTrial(env, guestSlot, guestReserved)
        guestReserved = 0
      }

      const lockToken = `${now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      if (config.provider === 'grok') {
        // Strongly consistent per-identity lease: fail closed, never pay twice.
        hold?.()
        const claimed = await env.NARRATION_COORDINATOR!.getByName('chunk:' + identity.hash).claim(lockToken, NARRATION_LEASE_MS)
        if (!claimed) { await giveBackGuest(); extra.retryAfterMs = 1000; break }
        // A previous holder may have published between our probe and claim.
        const arrived = await readReadyChunk(bucket, config.provider, chunk.index, chunk, identity.hash, textHash)
        if (arrived) {
          state.ready.push(arrived); adoptedByProbe++
          await env.NARRATION_COORDINATOR!.getByName('chunk:' + identity.hash).release(lockToken)
          continue
        }
      } else {
        try { await kv?.put(lockKey, JSON.stringify({ token: lockToken, at: now(), by: userId.slice(0, 8) }), { expirationTtl: LOCK_TTL_SECONDS }) } catch { /* legacy pilot */ }
      }
      const generationStartedAt = now()
      try {
        const synthesis = config.provider === 'grok'
          ? await synthesizeWithGrok({
            apiKey: env.XAI_API_KEY as string, baseUrl: config.baseUrl, voiceId: voice.id,
            text: chunk.text, language, settings: config.settings, fetchImpl, sleep, now,
            deadlineAt: requestStartedAt + REQUEST_TIME_BUDGET_MS + PROVIDER_TIMEOUT_MS,
            reserve: async () => {
              const coordinator = env.NARRATION_COORDINATOR
              if (!coordinator) return false
              const today = new Date(now()).toISOString().slice(0, 10)
              // The pool's own day first, then the shared month; a refused month gives the day back.
              const poolDay = coordinator.getByName(`budget-${pool}-day:${today.slice(0, 7)}`)
              if (!await poolDay.reserve(today, textBytes, dailyLimit, Number.MAX_SAFE_INTEGER)) return false
              const month = coordinator.getByName('budget:' + today.slice(0, 7))
              if (!await month.reserve(today, textBytes, config.monthlyBytes, config.monthlyBytes)) {
                await poolDay.refund(today, textBytes)
                return false
              }
              // Last before paying: a reservation that took long may have outlived the lease.
              if (await coordinator.getByName('chunk:' + identity.hash).renew(lockToken, NARRATION_LEASE_MS).catch(() => false)) return true
              await Promise.all([poolDay.refund(today, textBytes), month.refund(today, textBytes)])
              throw new NarrationProviderError('Another maker has this group', 'lease_lost')
            },
          })
          : config.provider === 'google'
          ? await synthesizeWithGoogle({
            apiKey: env.GOOGLE_TTS_API_KEY as string, baseUrl: config.baseUrl, voiceId: voice.id,
            text: chunk.text, fetchImpl, sleep, now,
            deadlineAt: requestStartedAt + REQUEST_TIME_BUDGET_MS + PROVIDER_TIMEOUT_MS,
          })
          : await synthesizeWithFish({
            apiKey: env.FISH_AUDIO_API_KEY as string, baseUrl: config.baseUrl, model: config.model, voiceId: voice.id,
            text: chunk.text, settings: config.settings, fetchImpl, sleep, now,
            deadlineAt: requestStartedAt + REQUEST_TIME_BUDGET_MS + PROVIDER_TIMEOUT_MS,
          })
        // The provider has billed these characters whether or not validation passes.
        if (config.provider === 'grok') {
          await env.NARRATION_COORDINATOR!.getByName('chunk:' + identity.hash).renew(lockToken, NARRATION_WRITE_LEASE_MS).catch(() => false)
          recordAiUsage(env as LedgerEnv, ctx, ledger, {
            feature: 'narration_generate', provider: 'xai', model: config.model, chars: chunk.text.length,
            cache_hit: false, book_id: bookId, cost_usd: narrationCostUsd(chunk.text.length),
          })
        }
        const validation = validateNarrationAsset({ text: chunk.text, audio: synthesis.audio, reportedDuration: synthesis.reportedDuration, segments: synthesis.segments })
        // The guest's reservation, settled to the recording's real length.
        if (guestSlot && guestReserved > 0 && Number.isFinite(validation.duration) && validation.duration > 0) {
          const actual = Math.max(1, Math.ceil(validation.duration))
          if (actual < guestReserved) await returnListenTrial(env, guestSlot, guestReserved - actual)
          else if (actual > guestReserved) await takeListenTrial(env, guestSlot, actual - guestReserved)
          guestReserved = actual
        }
        providerMs += synthesis.providerMs ?? 0
        await recordProviderOutcome(kv, now(), true)
        if (!validation.ok || !validation.timingsUsable) {
          const reasons = validation.timingsUsable ? validation.reasons : [...validation.reasons, 'timings_incomplete']
          failure = { paragraph: index, status: 'failed', textHash, reason: 'validation_failed', detail: `chunk ${chunk.index}: ${reasons.join(',')} (${validation.duration}s of audio for ${chunk.text.length} chars)` }
          bump({ requests: 1, failed: 1, bytes: textBytes, providerMs: synthesis.providerMs })
          break
        }
        const generationMs = now() - generationStartedAt
        const meta: NarrationBlobMeta = {
          version: NARRATION_CACHE_VERSION,
          provider: config.provider,
          model: config.model,
          voiceId: voice.id,
          voiceKey: voice.key,
          settings: config.settings,
          ...(language === 'en' ? {} : { language }),
          hash: identity.hash,
          textHash,
          text: chunk.text,
          bookId, editionKey, chapter, paragraphIndex: index,
          chunkIndex: chunk.index,
          chunkCount: chunks.length,
          wordFrom: chunk.wordFrom,
          wordTo: chunk.wordTo,
          createdAt: new Date(now()).toISOString(),
          audioBytes: synthesis.audio.length,
          textBytes,
          duration: validation.duration,
          measuredDuration: validation.measuredDuration,
          words: validation.words,
          alignment: validation.alignment,
          timingsUsable: validation.timingsUsable,
          providerSegments: synthesis.segments,
          generationMs,
        }
        const blobKeys = narrationBlobKeys(identity.hash, config.provider)
        // Keys are content-addressed, so a second rendering of the same chunk
        // would overwrite the first and could tear its audio/meta pair. If
        // another generator finished this chunk while we synthesised it, keep
        // theirs and write nothing.
        const finished = await readReadyChunk(bucket, config.provider, chunk.index, chunk, identity.hash, textHash)
        if (finished) {
          state.ready.push(finished)
          extra.raced = true
        } else {
          // Both land before the map lists the chunk; a reader validates the pair, so their order does not matter.
          await Promise.all([
            bucket.put(blobKeys.audio, synthesis.audio, { httpMetadata: { contentType: 'audio/mpeg' } }),
            bucket.put(blobKeys.meta, JSON.stringify(meta), { httpMetadata: { contentType: 'application/json' } }),
          ])
          state.ready.push({
            index: chunk.index, hash: identity.hash, wordFrom: chunk.wordFrom, wordTo: chunk.wordTo,
            duration: validation.duration, words: validation.words, alignment: validation.alignment,
            timingsUsable: validation.timingsUsable, audioBytes: synthesis.audio.length,
          })
        }
        await writeMap()
        // Each seek may fill a non-prefix chunk; merge by its stable index.
        state.ready.sort((a, b) => a.index - b.index)
        generatedThisRequest += 1
        countNewReadyDuration()
        bump({ requests: 1, generated: 1, bytes: textBytes, providerMs: synthesis.providerMs })
        extra.source = 'generated'
        extra.generationMs = (typeof extra.generationMs === 'number' ? extra.generationMs : 0) + generationMs
        extra.attempts = synthesis.attempts
        extra.timingsSource = synthesis.timingsSource
        if (mode === 'next') generationDone = true
      } catch (error) {
        const fail = error instanceof NarrationProviderError ? error : new NarrationProviderError(String((error as Error)?.message || error), 'storage_failed')
        // Nothing was made for the guest: the reserved seconds go back.
        await giveBackGuest()
        // Another maker has it: its recording is waited for, as when the claim is refused.
        if (fail.code === 'lease_lost') { extra.retryAfterMs = 1000; break }
        // Only the provider being down (network failure, 5xx) counts toward
        // the breaker; our own storage errors, rejections and 429s do not.
        const providerDown = fail.code === 'provider_unavailable' && (fail.status === undefined || fail.status >= 500)
        if (providerDown) await recordProviderOutcome(kv, now(), false)
        bump({ requests: 1, failed: 1 })
        failure = {
          paragraph: index, status: 'failed', textHash, reason: fail.code,
          retryAfterMs: fail.code === 'provider_unavailable' ? 3000 : undefined,
          detail: `chunk ${chunk.index}`,
        }
        if (fail.code === 'provider_auth' || fail.code === 'provider_payment') generationDone = true
      } finally {
        // Release only a lock this request took; a lock another generator has
        // since written (after ours expired) stays in place.
        try {
          if (config.provider === 'grok') await env.NARRATION_COORDINATOR!.getByName('chunk:' + identity.hash).release(lockToken)
          else {
            const held = kv ? await kv.get<{ token?: string }>(lockKey, 'json') : null
            if (held?.token === lockToken) await kv?.delete(lockKey)
          }
        } catch { /* lock expires on its own */ }
      }
    }

    // Recordings adopted by probe alone are not yet in the map; list them so
    // the listing and the next request stop treating them as missing.
    if (adoptedByProbe > 0) {
      extra.probed = adoptedByProbe
      try { await writeMap() } catch { /* the next generation rewrites the map */ }
    }

    // A failure on a later chunk still leaves the ready prefix playable.
    if (failure && state.ready.length === 0) results.push(failure)
    else results.push(paragraphPayload(index, state, config.provider, failure ? { ...extra, failure: { reason: (failure as { reason: string }).reason, detail: (failure as { detail?: string }).detail, retryAfterMs: (failure as { retryAfterMs?: number }).retryAfterMs } } : extra))
    if (failure && (failure as { reason: string }).reason === 'provider_auth') break
    if (failure && (failure as { reason: string }).reason === 'provider_payment') break
  }

  const guestTarget = requested[0]
  const guestResult = results.find(result => result.paragraph === guestTarget?.index)
  const guestChunk = Number.isInteger(guestTarget?.fromChunk) ? Number(guestTarget.fromChunk) : 0
  // Today's trial ran out before the sentence group the guest needs was made: the account sheet.
  if (guest && guestTrialUsed && !(guestResult && 'chunks' in guestResult && guestResult.chunks.some(chunk => chunk.index === guestChunk && chunk.ready))) {
    return jsonResponse({ error: 'Sign in to prepare narration', code: LISTEN_TRIAL_USED_CODE }, 401, request)
  }
  if (usageDelta.requests > 0) ctx.waitUntil(addUsage(kv, now(), usageDelta, pool))
  // One free row per request that served recordings from the cache.
  if (cachedChars > 0 && caller === 'reader' && config.provider === 'grok') {
    recordAiUsage(env as LedgerEnv, ctx, ledger, {
      feature: 'narration_generate', provider: 'xai', model: config.model, chars: cachedChars,
      cache_hit: true, book_id: bookId, cost_usd: 0,
    })
  }
  const response = jsonResponse({
    bookId, editionKey, chapter, voice: voice.key, model: config.model, mode,
    paragraphs: results,
    generated: generatedThisRequest,
  }, 200, request)
  // Where the time went: text load, the cached-state read, all R2 calls, synthesis.
  response.headers.set('Server-Timing', [
    `text;dur=${textMs}`,
    `cache;dur=${cacheMs}`,
    `r2;dur=${metered.timing.busyMs};desc="${metered.timing.calls} calls"`,
    `synth;dur=${Math.round(providerMs)};desc="${generatedThisRequest} generated"`,
    `total;dur=${Date.now() - handlerStartedAt}`,
  ].join(', '))
  return response
}

/**
 * Seconds of recordings a guest's answer hands out: each requested paragraph's
 * ready sentence groups from the one asked for onwards (the reader asks only
 * for paragraphs it does not hold yet, so each is counted about once).
 */
function guestServedSeconds(
  prepared: Array<{ result: EnsureParagraphResult } | { fromChunk: number; state: ParagraphState }>,
): number {
  let seconds = 0
  for (const paragraph of prepared) {
    if ('result' in paragraph) continue
    for (const ready of paragraph.state.ready) {
      if (ready.index >= paragraph.fromChunk && Number.isFinite(ready.duration) && ready.duration > 0) seconds += ready.duration
    }
  }
  return seconds
}

async function waitForChunk(
  bucket: R2Bucket,
  provider: NarrationProvider,
  mapKey: string,
  state: ParagraphState,
  voiceId: string,
  model: string,
  settings: NarrationSynthesisSettings,
  language: NarrationLanguage,
  now: () => number,
  sleep: (ms: number) => Promise<void>,
): Promise<boolean> {
  const deadline = now() + LOCK_WAIT_MS
  const wanted = state.ready.length
  while (now() < deadline) {
    await sleep(LOCK_POLL_MS)
    // One read per poll; only a map that lists more than we have is worth
    // validating chunk by chunk (each poll of a long paragraph would
    // otherwise cost dozens of subrequests).
    const entry = await readMapEntry(bucket, mapKey)
    if (!entry || entry.chunks.length <= wanted) continue
    const fresh = await readParagraphState(bucket, provider, mapKey, state.textHash, state.chunks, voiceId, model, settings, language)
    if (fresh.ready.length > wanted) {
      state.ready.splice(0, state.ready.length, ...fresh.ready)
      return true
    }
  }
  return false
}

function msUntilNextUtcDay(now: number): number {
  const next = new Date(now)
  next.setUTCHours(24, 0, 0, 0)
  return Math.max(1000, next.getTime() - now)
}

export const narrationInternalsForTest = { usageKeys, readUsage, sha256Hex }

function heldNarrationResponse(request: Request): Response {
  const response = jsonResponse({ error: 'Edition temporarily unavailable', message: TEMPORARY_HOLD_NOTICE }, 503, request)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
