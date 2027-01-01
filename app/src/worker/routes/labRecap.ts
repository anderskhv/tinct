/**
 * POST /api/lab-recap — the "so far" summary under the library recap.
 *
 * The client names the reader's exact place (book, edition, chapter,
 * paragraph, finished or not, and optionally the previous chapter when it
 * belongs to the same sitting). The Worker fetches the chapter text itself
 * through the static asset binding — the client never sends text — cuts it
 * at the reader's paragraph, and asks the companion model for ~90 plain
 * declarative words that never go beyond that point.
 *
 * Summaries are cached in the Cloudflare Cache API for 30 days, keyed by
 * book/edition/chapter/scope/paragraph-bucket (see `recapSummary.ts`), so
 * nearby positions and repeat visits cost nothing; under the same key in the
 * durable shared store (lib/sharedAiCards.ts, R2), so a summary written in one
 * datacenter, or evicted, is never written again. No account is required —
 * the lab's anonymous free-action rule is enforced by the client, as for
 * `/api/lab-chat` — and each IP is rate-limited like the lab chat.
 */
import { COMPANION_MODEL, RECAP_FAST_MODEL, RECAP_FAST_REQUEST } from '../../companionModel'
import {
  LAB_RECAP_ROUTE,
  RECAP_CACHE_TTL_SECONDS,
  RECAP_MAX_PARAGRAPH_INDEX,
  RECAP_PROMPT_VERSION,
  RECAP_BRIEF_MIN_NARRATIVE_WORDS,
  isUsableRecapSummary,
  recapCacheKey,
  recapCoverageThrough,
  recapNarrativeWords,
  type LabRecapCoverage,
  type LabRecapRequest,
  type LabRecapResponse,
} from '../../recapSummary'
import { createBookRetrieval, parseBookRef, type AssetsBinding, type BookRetrieval, type ChapterText } from '../lib/bookRetrieval'
import { aiRestingBody, createSpendTally, estimateAiCostMicros, gateSharedAiGeneration, providerRestingCause, type HoldGuestSpend } from '../lib/aiSpend'
import { allowanceUsedBody } from '../lib/aiAllowance'
import { jsonResponse } from '../lib/responses'
import { bookAssets } from './publicBooks'
import { RECAP_ENTRY_INSTRUCTION, RECAP_ENTRY_TOOL_PAYLOAD, readRecapEntry } from '../lib/recapEntry'
import { createAiMeter, ledgerGuestKey, type LedgerEnv } from '../lib/aiUsage'
import { parseAiRequestPrefs } from '../../aiSettings'
import { readSharedCard, sharedCardPath, sharedCardStore, writeSharedCard, type SharedCardStore } from '../lib/sharedAiCards'
import { languagePackage } from '../../i18n/languages'
import { replyLanguageKey, replyLanguageLine, resolveReplyLanguage, type ReplyLanguage, type ReplyLanguageChoice } from '../../companion/replyLanguage'

export type LabRecapEnv = LedgerEnv & {
  ANTHROPIC_API_KEY?: string
  RATE_LIMIT?: KVNamespace
  ASSETS?: AssetsBinding
  /** Added (`pd-`) books' editions live here (publicBooks.ts bookAssets). */
  PUBLIC_BOOKS?: R2Bucket
  AUDIO_BUCKET?: R2Bucket
}

type CheckRateLimit = (key: string, kv?: KVNamespace, maxRequests?: number) => Promise<boolean>

/** The subset of the Cache API the route uses; injectable for tests. */
export interface RecapCache {
  match(request: Request): Promise<Response | undefined>
  put(request: Request, response: Response): Promise<void>
}

export interface LabRecapDeps {
  prepared?: (request: LabRecapRequest) => Promise<LabRecapResponse | null>
  cache?: RecapCache | null
  /** The durable shared store (lib/sharedAiCards.ts); defaults to AUDIO_BUCKET. */
  store?: SharedCardStore | null
  /** Anthropic transport; defaults to fetch. */
  fetchAnthropic?: (payload: Record<string, unknown>, apiKey: string) => Promise<Response>
  createRetrieval?: typeof createBookRetrieval
  /** Daily ceiling for signed-out AI: a hold settled to the call's real cost. Absent = refused (fail closed). */
  holdGuestSpend?: HoldGuestSpend
  /** Who to bill in the cost ledger when the request carries a session. Runs in the background write. */
  resolveUser?: (request: Request) => Promise<string | null>
  /** The AI allowance (lib/aiAllowance.ts): false refuses generation for a signed-in reader whose allowance is used up. */
  allowsAi?: (request: Request) => Promise<boolean>
}

export const RECAP_MAX_TOKENS = 300
/** Roughly 4K tokens: two long chapters at most reach it, and then the middle is elided. */
export const RECAP_MAX_PASSAGE_CHARS = 16_000
const MAX_BODY_BYTES = 4_096
const MAX_TITLE_CHARS = 120
/** Requests per minute per IP; the summary is one call per library visit, so this is generous. */
export const RECAP_RATE_LIMIT_PER_MINUTE = 6

export const RECAP_SYSTEM_PROMPT = [
  'You write the short "so far" line a returning reader sees before they continue a book.',
  'Summarise what has happened in the passage below in about 90 words, never more than 110, as one paragraph of plain declarative English in the present tense.',
  'Use only the passage. Do not go beyond it: no later events, no outcomes, no foreshadowing, and nothing you know about this book from elsewhere. The passage ends exactly where the reader stopped.',
  'For non-narrative text (proverbs, letters, essays, laws) state the main points made so far instead of events.',
  'No praise, no interpretation, no advice, no preamble, no headings, no bullet points, and no quotation marks around the answer.',
].join('\n')

/**
 * Catch me up's entry for the chapter in progress: the same rules, about 40
 * words, answered through the structured entry tool so an empty passage is an
 * empty entry rather than a request for more text.
 */
export const RECAP_BRIEF_SYSTEM_PROMPT = `${RECAP_SYSTEM_PROMPT
  .replace('in about 90 words, never more than 110, as one paragraph', 'in two short sentences, at most 40 words in all,')}\n${RECAP_ENTRY_INSTRUCTION}`
/** Room for the 40-word entry and its tool call: a cut-off call is no entry (labCatchUp.ts CATCH_UP_MAX_TOKENS). */
export const RECAP_BRIEF_MAX_TOKENS = 400

/**
 * The prompt for a summary in `reply`'s language: unchanged for English on an English edition; otherwise "plain
 * declarative English" names the language, and the reply-language line follows (companion/replyLanguage.ts).
 */
export function recapSystemPrompt(brief: boolean, reply?: ReplyLanguage): string {
  const base = brief ? RECAP_BRIEF_SYSTEM_PROMPT : RECAP_SYSTEM_PROMPT
  const line = replyLanguageLine(reply)
  if (!line || !reply) return base
  return `${base.replace('plain declarative English', `plain declarative ${languagePackage(reply.code).englishName}`)}\n${line}`
}

function labGuestIp(request: Request): string {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'lab-guest'
}

export type ParsedRecapRequest = Required<Pick<LabRecapRequest, 'bookId' | 'editionKey' | 'chapterNumber' | 'paragraphIndex' | 'completed'>> & {
  previousChapterNumber: number | null
  bookTitle: string | null
  brief: boolean
  /** The reader's Sprog when it names a language (`ai.replyLanguage`); absent for Følg bogen. */
  replyLanguage?: Exclude<ReplyLanguageChoice, 'book'>
}

/** Validate the body; malformed input is a 400, never a model call. */
export function parseRecapRequest(raw: unknown): ParsedRecapRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const book = parseBookRef({ bookId: value.bookId, editionKey: value.editionKey, chapterNumber: value.chapterNumber })
  if (!book || book.chapterNumber === undefined) return null
  const paragraphIndex = value.paragraphIndex
  if (typeof paragraphIndex !== 'number' || !Number.isInteger(paragraphIndex) || paragraphIndex < 0 || paragraphIndex > RECAP_MAX_PARAGRAPH_INDEX) return null
  const completed = value.completed === true
  const previous = value.previousChapterNumber
  const previousChapterNumber = typeof previous === 'number' && Number.isInteger(previous) && previous >= 1 && previous === book.chapterNumber - 1 ? previous : null
  const bookTitle = typeof value.bookTitle === 'string' && value.bookTitle.trim() ? value.bookTitle.trim().slice(0, MAX_TITLE_CHARS) : null
  const replyLanguage = parseAiRequestPrefs(value.ai)?.replyLanguage
  return { bookId: book.bookId, editionKey: book.editionKey, chapterNumber: book.chapterNumber, paragraphIndex, completed, previousChapterNumber, bookTitle, brief: value.brief === true, ...(replyLanguage ? { replyLanguage } : {}) }
}

function cleanParagraph(text: string): string {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Keep the opening and the most recent part when a passage is too long; the model is told the middle is missing. */
export function elidePassage(text: string, maxChars = RECAP_MAX_PASSAGE_CHARS): string {
  if (text.length <= maxChars) return text
  const marker = '\n\n[… a middle part of the passage is left out …]\n\n'
  const headChars = Math.floor((maxChars - marker.length) * 0.4)
  const tailChars = maxChars - marker.length - headChars
  return `${text.slice(0, headChars).trimEnd()}${marker}${text.slice(text.length - tailChars).trimStart()}`
}

/** The text the model sees: the previous chapter whole (when in scope), then this chapter through the reader's paragraph. */
export function buildRecapPassage(input: {
  chapter: ChapterText
  throughParagraph: number
  previous: ChapterText | null
}): string {
  const parts: string[] = []
  if (input.previous) {
    parts.push(`${input.previous.title}\n\n${input.previous.paragraphs.map(cleanParagraph).filter(Boolean).join('\n\n')}`)
  }
  const current = input.chapter.paragraphs.slice(0, input.throughParagraph + 1).map(cleanParagraph).filter(Boolean).join('\n\n')
  parts.push(`${input.chapter.title}\n\n${current}`)
  return elidePassage(parts.join('\n\n'))
}

function userMessage(input: { parsed: ParsedRecapRequest; chapter: ChapterText; coverage: LabRecapCoverage; passage: string }): string {
  const { parsed, chapter, coverage, passage } = input
  const where = parsed.bookTitle ? `${parsed.bookTitle}, ${chapter.title}` : chapter.title
  const status = coverage.complete
    ? `The reader finished ${chapter.title}.`
    : `The reader stopped part-way through ${chapter.title}; the passage ends where they stopped.`
  const scope = coverage.fromChapterNumber !== null ? ' The passage also includes the chapter before it, which the reader finished in the same sitting.' : ''
  return `Location: ${where}. ${status}${scope}\n\nPassage:\n\n${passage}\n\nWrite the "so far" summary.`
}

async function defaultFetchAnthropic(payload: Record<string, unknown>, apiKey: string): Promise<Response> {
  return fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(payload),
  })
}

function defaultCache(): RecapCache | null {
  const store = (globalThis as { caches?: { default?: RecapCache } }).caches?.default
  return store ?? null
}

function cacheRequest(origin: string, key: string): Request {
  return new Request(`${origin}/__lab-recap/${key}`)
}

type AnthropicMessage = {
  content?: Array<{ type?: string; text?: string; name?: string; input?: unknown }>
  stop_reason?: string
  model?: string
  usage?: { input_tokens?: number; output_tokens?: number }
}

export async function handleLabRecap(
  request: Request,
  env: LabRecapEnv,
  ctx: ExecutionContext,
  checkRateLimit: CheckRateLimit,
  deps: LabRecapDeps = {},
): Promise<Response> {
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  const apiKey = env.ANTHROPIC_API_KEY
  if (!apiKey || !env.ASSETS) return jsonResponse({ error: 'Service unavailable' }, 503, request)
  const contentLength = parseInt(request.headers.get('content-length') || '0', 10)
  if (contentLength > MAX_BODY_BYTES) return jsonResponse({ error: 'Request too large' }, 413, request)

  let parsed: ParsedRecapRequest | null
  try {
    parsed = parseRecapRequest(await request.json())
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400, request)
  }
  if (!parsed) return jsonResponse({ error: 'Invalid recap request' }, 400, request)

  const allowed = await checkRateLimit(`lab-recap:${labGuestIp(request)}`, env.RATE_LIMIT, RECAP_RATE_LIMIT_PER_MINUTE)
  if (!allowed) return jsonResponse({ error: 'Rate limit exceeded. Try again in a minute.' }, 429, request)

  const origin = new URL(request.url).origin
  const retrieval: BookRetrieval = (deps.createRetrieval ?? createBookRetrieval)({
    assets: bookAssets(env),
    origin,
    book: { bookId: parsed.bookId, editionKey: parsed.editionKey, chapterNumber: parsed.chapterNumber },
  })
  const chapter = await retrieval.chapterText(parsed.chapterNumber)
  if (!chapter || chapter.paragraphs.length === 0) return jsonResponse({ error: 'Chapter not available' }, 404, request)
  const previous = parsed.previousChapterNumber !== null ? await retrieval.chapterText(parsed.previousChapterNumber) : null

  const paragraphCount = chapter.paragraphs.length
  const throughParagraph = recapCoverageThrough({ paragraphIndex: parsed.paragraphIndex, paragraphCount, completed: parsed.completed })
  const coverage: LabRecapCoverage = {
    chapterNumber: parsed.chapterNumber,
    throughParagraph,
    paragraphCount,
    complete: throughParagraph >= paragraphCount - 1,
    fromChapterNumber: previous ? previous.number : null,
  }
  const key = recapCacheKey({
    bookId: parsed.bookId,
    editionKey: parsed.editionKey,
    chapterNumber: parsed.chapterNumber,
    paragraphIndex: parsed.paragraphIndex,
    paragraphCount,
    completed: coverage.complete,
    previousChapterNumber: coverage.fromChapterNumber,
    brief: parsed.brief,
    replyLanguage: parsed.replyLanguage,
  })
  // The summary's language: the reader's Sprog, else the edition's on the allowlist.
  const reply = resolveReplyLanguage(parsed.bookId, parsed.editionKey, parsed.replyLanguage)
  const emptyEntry = (model: string) => jsonResponse({
    summary: '', empty: true, coverage, model, version: RECAP_PROMPT_VERSION, cached: false,
  } satisfies LabRecapResponse, 200, request)
  // Catch me up's entry for the chapter in progress needs a few sentences of
  // narrative. Below that (a heading, an address, a date) there is nothing to
  // summarise: no model call, which would only ask for more text, and no cache
  // write. The client skips such an entry itself; this covers older clients.
  if (parsed.brief && recapNarrativeWords([
    ...(previous?.paragraphs ?? []),
    ...chapter.paragraphs.slice(0, throughParagraph + 1),
  ]) < RECAP_BRIEF_MIN_NARRATIVE_WORDS) return emptyEntry(RECAP_FAST_MODEL)
  // Prepared recaps are the 90-word "so far"; a brief entry is never one of them. They are English, written for
  // English editions only (recapPreparation.ts), so a summary in another language never takes one.
  if (deps.prepared && !parsed.brief && !replyLanguageKey(reply)) {
    try {
      const ready = await deps.prepared({ ...parsed, previousChapterNumber: parsed.previousChapterNumber ?? undefined, bookTitle: parsed.bookTitle ?? undefined })
      if (ready && ready.version === RECAP_PROMPT_VERSION && ready.coverage.throughParagraph <= throughParagraph && isUsableRecapSummary(ready.summary)) return jsonResponse({ ...ready, cached: true },200,request)
    } catch { /* Optional preparation must never block the foreground fallback. */ }
  }
  const cache = deps.cache === undefined ? defaultCache() : deps.cache
  const cacheKey = cacheRequest(origin, key)
  if (cache) {
    try {
      const hit = await cache.match(cacheKey)
      if (hit) {
        const stored = await hit.json() as LabRecapResponse
        // An entry that is not a summary is skipped and replaced below.
        if (isUsableRecapSummary(stored?.summary)) return jsonResponse({ ...stored, cached: true }, 200, request)
      }
    } catch { /* a cache failure is never a user-facing failure */ }
  }
  const cacheEntry = (payload: LabRecapResponse) => new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${RECAP_CACHE_TTL_SECONDS}` },
  })
  // The durable store: a summary written for any reader, in any datacenter.
  const store = deps.store === undefined ? sharedCardStore(env) : deps.store
  const storePath = sharedCardPath('recap', key)
  const kept = await readSharedCard(store, storePath) as LabRecapResponse | null
  if (kept && isUsableRecapSummary(kept.summary)) {
    if (cache) ctx.waitUntil(cache.put(cacheKey, cacheEntry(kept)).catch(() => {}))
    return jsonResponse({ ...kept, cached: true }, 200, request)
  }

  const passage = buildRecapPassage({ chapter, throughParagraph, previous })
  const content = userMessage({ parsed, chapter, coverage, passage })
  const system = recapSystemPrompt(parsed.brief, reply)
  const model = parsed.brief ? RECAP_FAST_MODEL : COMPANION_MODEL
  const maxTokens = parsed.brief ? RECAP_BRIEF_MAX_TOKENS : RECAP_MAX_TOKENS
  const estimate = estimateAiCostMicros({ inputChars: system.length + content.length, maxTokens })
  // Cached and prepared entries above cost nothing and are always served. A signed-in reader draws on their own
  // allowance only; a guest holds on the guest ceiling (aiSpend.ts gateSharedAiGeneration).
  const gate = await gateSharedAiGeneration(request, deps, estimate)
  if (!gate.ok) return 'allowanceUsed' in gate ? jsonResponse(allowanceUsedBody(), 402, request) : jsonResponse(aiRestingBody(gate.cause), 503, request)
  const held = gate
  // Keep only what the call really cost (the meter's own prices); a failure that metered nothing gives it all back.
  const spent = createSpendTally()
  const meter = createAiMeter(env, ctx, { userId: gate.userId, guest: ledgerGuestKey(request) },
    { feature: 'recap', bookId: parsed.bookId, model, onCostUsd: spent.add })
  try {
    const response = await (deps.fetchAnthropic ?? defaultFetchAnthropic)({
      model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content }],
      ...(parsed.brief ? { ...RECAP_FAST_REQUEST, ...RECAP_ENTRY_TOOL_PAYLOAD } : { output_config: { effort: 'low' as const } }),
    }, apiKey)
    if (!response.ok) {
      if (response.status === 402 || response.status === 429) return jsonResponse(aiRestingBody(providerRestingCause(response.status)), 503, request)
      return jsonResponse({ error: 'Summary unavailable' }, 502, request)
    }
    const message = await response.json() as AnthropicMessage
    meter.anthropic(message.usage)
    const entry = readRecapEntry(message)
    if (entry.kind === 'none') return jsonResponse({ error: 'Summary unavailable' }, 502, request)
    console.log(JSON.stringify({
      event: 'lab_recap_usage',
      route: LAB_RECAP_ROUTE,
      input_tokens: message.usage?.input_tokens ?? 0,
      output_tokens: message.usage?.output_tokens ?? 0,
    }))
    if (entry.kind === 'empty') return emptyEntry(typeof message.model === 'string' && message.model ? message.model : model)
    const payload: LabRecapResponse = {
      summary: entry.summary,
      coverage,
      model: typeof message.model === 'string' && message.model ? message.model : model,
      version: RECAP_PROMPT_VERSION,
      cached: false,
    }
    if (cache) ctx.waitUntil(cache.put(cacheKey, cacheEntry(payload)).catch(() => {}))
    writeSharedCard(store, ctx, storePath, payload)
    return jsonResponse(payload, 200, request)
  } catch {
    return jsonResponse({ error: 'Summary unavailable' }, 502, request)
  } finally {
    ctx.waitUntil(held.hold.settle(spent.micros()))
  }
}
