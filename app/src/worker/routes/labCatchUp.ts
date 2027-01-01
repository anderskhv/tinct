/**
 * POST /api/lab-catch-up — one entry of the reader's "Catch me up" timeline.
 *
 * Modelled on `/api/lab-recap`. The client names only the book, the edition,
 * the unit (a biblical book, a part, a chapter; see `catchUp.ts`) and, for
 * the unit the reader is still in, the last chapter to cover. The Worker
 * derives the units from the edition's own manifest, fetches the text itself
 * through the static asset binding — the client never sends text — and asks
 * the companion model for one sentence (a chapter) or two (a group), held to
 * that limit by `enforceCatchUpLength`.
 *
 * A passed unit's recap is the same for every reader, so the lookup is:
 *   1. a pre-written static file for the edition (`catchUpStaticPath`), when
 *      one ships — none does yet; a missing file is a quiet miss;
 *   2. the Cloudflare Cache API, keyed by book/edition/unit/through/prompt
 *      version, for 30 days (per datacenter, evictable);
 *   3. the durable shared store (lib/sharedAiCards.ts, R2) under the same key,
 *      global and kept: an entry is written once for every reader;
 *   4. generation, written to both, which alone is rate-limited per IP and reserved against
 *      the signed-out daily AI ceiling, exactly as `/api/lab-recap`.
 */
import { RECAP_FAST_MODEL, RECAP_FAST_REQUEST } from '../../companionModel'
import {
  CATCH_UP_BLOCK_LIMIT,
  CATCH_UP_CACHE_TTL_SECONDS,
  CATCH_UP_CHAPTER_LIMIT,
  CATCH_UP_PROMPT_VERSION,
  CATCH_UP_ROUTE,
  CATCH_UP_UNIT_ID_PATTERN,
  catchUpCacheKey,
  catchUpCrossesParts,
  catchUpStaticKey,
  catchUpStaticPath,
  catchUpFindUnit,
  catchUpUnits,
  type CatchUpResponse,
  type CatchUpStoredResponse,
  type CatchUpBookFile,
  catchUpBookKey,
  type CatchUpUnit,
} from '../../catchUp'
import type { Section } from '../../types'
import { createBookRetrieval, parseBookRef, type AssetsBinding, type BookRetrieval, type ChapterText } from '../lib/bookRetrieval'
import { aiRestingBody, createSpendTally, estimateAiCostMicros, gateSharedAiGeneration, providerRestingCause, type HoldGuestSpend } from '../lib/aiSpend'
import { allowanceUsedBody } from '../lib/aiAllowance'
import { jsonResponse } from '../lib/responses'
import { anthropicCostUsd, createAiMeter, ledgerGuestKey, type LedgerEnv } from '../lib/aiUsage'
import { LAB_ASK_CHECKED_SPECIFICS_RULE, LAB_RECAP_GROUNDING_RULE } from '../../companion/labAskPrompt'
import { RECAP_ENTRY_INSTRUCTION, RECAP_ENTRY_TOOL_PAYLOAD, readRecapEntry } from '../lib/recapEntry'
import { isUsableRecapSummary } from '../../recapSummary'
import { describeEntryLimit, entryFits, entrySentences, entryWordCount, trimEntryToLimit, type EntryLimit } from '../lib/entryLength'
import { sampleCatchUpText } from '../../ownCatchUp'
import type { RecapCache } from './labRecap'
import { bookAssets } from './publicBooks'
import { readSharedCard, sharedCardPath, sharedCardStore, writeSharedCard, type SharedCardStore } from '../lib/sharedAiCards'
import { loadPremadeSummaries } from '../lib/premadeSummaries'
import { premadeSummaryEntry } from '../../premadeSummaries'
import { parseAiRequestPrefs } from '../../aiSettings'
import { replyLanguageLine, resolveReplyLanguage, type ReplyLanguage, type ReplyLanguageChoice } from '../../companion/replyLanguage'

export { CATCH_UP_BLOCK_LIMIT, CATCH_UP_CHAPTER_LIMIT }

export type LabCatchUpEnv = LedgerEnv & {
  ANTHROPIC_API_KEY?: string
  RATE_LIMIT?: KVNamespace
  ASSETS?: AssetsBinding
  /** Added (`pd-`) books' editions live here (publicBooks.ts bookAssets). */
  PUBLIC_BOOKS?: R2Bucket
  AUDIO_BUCKET?: R2Bucket
}

type CheckRateLimit = (key: string, kv?: KVNamespace, maxRequests?: number) => Promise<boolean>

export interface LabCatchUpDeps {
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

/**
 * Room for the entry, not its length (the limits: CATCH_UP_CHAPTER_LIMIT, CATCH_UP_BLOCK_LIMIT). A cut-off call is no entry at all: 160 and 240 cut off every try of
 * 2 Maccabees 8 and of 2 Maccabees 1–6, so Catch me up showed only Retry, which cut off again (Anders's ledger,
 * 2 Nov 2026: 160/160 and 240/240 output tokens). So an overlong answer must still arrive whole, to be shortened
 * (`enforceCatchUpLength`); these leave room for about 200 and 280 words, several times the limit, plus the tool call.
 */
export const CATCH_UP_MAX_TOKENS = 300
export const CATCH_UP_BLOCK_MAX_TOKENS = 400
/** The corrective call rewrites a draft of at most CATCH_UP_BLOCK_MAX_TOKENS into the limit: room for that, and the tool call. */
export const CATCH_UP_SHORTEN_MAX_TOKENS = 200
/**
 * How long the corrective call may hold an entry back. Past this the reader gets the draft cut at a sentence end
 * now, and the rewrite, when it arrives, replaces it in the cache for the next reader (Anders, 4 Nov 2026: the first
 * entry must not come last).
 */
export const CATCH_UP_SHORTEN_BUDGET_MS = 2_000
/** About 8K tokens of source per entry; long units are sampled evenly across their chapters. */
export const CATCH_UP_MAX_PASSAGE_CHARS = 32_000
/** Every request, cached or not: a long timeline is many cheap lookups. */
export const CATCH_UP_LOOKUP_RATE_LIMIT_PER_MINUTE = 120
/** Requests that reach the model, per IP per minute. */
export const CATCH_UP_GENERATE_RATE_LIMIT_PER_MINUTE = 12
const MAX_BODY_BYTES = 4_096
const MAX_TITLE_CHARS = 120
const MAX_CHAPTER_NUMBER = 10_000

const CATCH_UP_RULES = [
  // The chat's grounding (#520), for a recap: what the span shows, never an outcome it does not.
  LAB_RECAP_GROUNDING_RULE,
  LAB_ASK_CHECKED_SPECIFICS_RULE,
  'Use only the passage. Do not go beyond it: no later events, no outcomes, no foreshadowing, and nothing you know about this book from elsewhere. The passage ends where the reader has read to.',
  'A long passage is sampled: parts of each chapter are left out. Cover the whole span evenly, not only its opening.',
  'For non-narrative text (proverbs, letters, essays, laws, poems) state the main points instead of events.',
  'No praise, no interpretation, no advice, no preamble, no headings, no bullet points, and no quotation marks around the answer.',
  RECAP_ENTRY_INSTRUCTION,
]

/**
 * A group of several chapters (`catchUpPlan`): a part, or a run of chapters
 * inside one, in one entry.
 */
export const CATCH_UP_BLOCK_SYSTEM_PROMPT = [
  'You write one entry in a "catch me up" timeline that a returning reader scrolls before they continue a book: one compact recap of a group of consecutive chapters. The chapters before and after these get entries of their own.',
  `Summarise the passage below in ${describeEntryLimit(CATCH_UP_BLOCK_LIMIT)}, short plain declarative sentences in the present tense: the main people and the one or two turns that matter for what follows. Do not go chapter by chapter and do not list episodes; leave out everything else.`,
  ...CATCH_UP_RULES,
].join('\n')

export const CATCH_UP_SYSTEM_PROMPT = [
  'You write one entry in a "catch me up" timeline that a returning reader scrolls before they continue a book.',
  `Summarise the passage below in ${describeEntryLimit(CATCH_UP_CHAPTER_LIMIT)}, a short plain declarative sentence in the present tense: who does what, and the turn that matters.`,
  ...CATCH_UP_RULES,
].join('\n')

/** The corrective call: the overlong draft only (never the passage again), so it is cheap and adds nothing new. */
export const CATCH_UP_SHORTEN_SYSTEM_PROMPT = [
  'You shorten one entry in a "catch me up" timeline that a returning reader scrolls before they continue a book. The entry is over its length limit.',
  'Rewrite it within the limit you are given: keep the main people and the one or two turns that matter most, and drop everything else. Plain declarative sentences in the present tense.',
  'Use only the entry. Add nothing that is not in it: no new events, names or outcomes.',
  'No praise, no interpretation, no advice, no preamble, no headings, no bullet points, and no quotation marks around the answer.',
  RECAP_ENTRY_INSTRUCTION,
].join('\n')

function labGuestIp(request: Request): string {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || 'lab-guest'
}

export interface ParsedCatchUpRequest {
  bookId: string
  editionKey: string
  unitId: string
  throughChapter: number | null
  bookTitle: string | null
  /** The reader's chapter: no coverage at or after it is ever served. Null from an older client. */
  placeChapter: number | null
  /** The reader's Sprog when it names a language (`ai.replyLanguage`); absent for Følg bogen. */
  replyLanguage?: Exclude<ReplyLanguageChoice, 'book'>
}

/** Validate the body; malformed input is a 400, never a fetch or a model call. */
export function parseCatchUpRequest(raw: unknown): ParsedCatchUpRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const book = parseBookRef({ bookId: value.bookId, editionKey: value.editionKey })
  if (!book) return null
  if (typeof value.unitId !== 'string' || !CATCH_UP_UNIT_ID_PATTERN.test(value.unitId)) return null
  const through = value.throughChapter
  if (through !== undefined && through !== null
    && (typeof through !== 'number' || !Number.isInteger(through) || through < 1 || through > MAX_CHAPTER_NUMBER)) return null
  const place = value.placeChapter
  if (place !== undefined && place !== null
    && (typeof place !== 'number' || !Number.isInteger(place) || place < 1 || place > MAX_CHAPTER_NUMBER)) return null
  const bookTitle = typeof value.bookTitle === 'string' && value.bookTitle.trim() ? value.bookTitle.trim().slice(0, MAX_TITLE_CHARS) : null
  const replyLanguage = parseAiRequestPrefs(value.ai)?.replyLanguage
  return {
    bookId: book.bookId, editionKey: book.editionKey, unitId: value.unitId, throughChapter: typeof through === 'number' ? through : null, bookTitle,
    placeChapter: typeof place === 'number' ? place : null,
    ...(replyLanguage ? { replyLanguage } : {}),
  }
}

/** A catch-up prompt with the reply-language line after it, when the entry is not English on an English edition. */
export function catchUpSystem(base: string, reply: ReplyLanguage): string {
  const language = replyLanguageLine(reply)
  return language ? `${base}\n${language}` : base
}

/**
 * The chapters an entry covers: the whole unit, or — for the unit the reader
 * is in — its chapters up to and including `throughChapter`. Null when the
 * through chapter is not in the unit.
 */
export function catchUpCoverage(unit: CatchUpUnit, throughChapter: number | null): { chapters: number[]; complete: boolean } | null {
  if (throughChapter === null) return { chapters: unit.chapters, complete: true }
  const at = unit.chapters.indexOf(throughChapter)
  if (at < 0) return null
  return { chapters: unit.chapters.slice(0, at + 1), complete: at === unit.chapters.length - 1 }
}

/**
 * Whether every covered chapter comes before the reader's chapter, in the
 * edition's reading order. No place (an older client) is not refused; an
 * unknown place is.
 */
export function catchUpWithinPlace(chapters: ReadonlyArray<{ number: number }>, covered: readonly number[], placeChapter: number | null): boolean {
  if (placeChapter === null) return true
  const order = new Map(chapters.map((chapter, index) => [chapter.number, index]))
  const place = order.get(placeChapter)
  if (place === undefined) return false
  return covered.every(n => { const at = order.get(n); return at !== undefined && at < place })
}

function cleanParagraph(text: string): string {
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

/** The text the model sees: every covered chapter, each given an even share of the budget. */
export function buildCatchUpPassage(chapters: ChapterText[], maxChars = CATCH_UP_MAX_PASSAGE_CHARS): string {
  if (!chapters.length) return ''
  const share = Math.max(200, Math.floor(maxChars / chapters.length) - 40)
  return chapters
    .map(chapter => `${chapter.title}\n\n${sampleCatchUpText(chapter.paragraphs.map(cleanParagraph).filter(Boolean).join('\n\n'), share)}`)
    .join('\n\n')
}

async function defaultFetchAnthropic(payload: Record<string, unknown>, apiKey: string): Promise<Response> {
  return fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(payload),
  })
}

function defaultCache(): RecapCache | null {
  return (globalThis as { caches?: { default?: RecapCache } }).caches?.default ?? null
}

type AnthropicMessage = {
  content?: Array<{ type?: string; text?: string; name?: string; input?: unknown }>
  stop_reason?: string
  model?: string
  usage?: { input_tokens?: number; output_tokens?: number }
}

/**
 * A pre-written recap, when the edition ships a static file:
 * `{ "version": 1, "units": { "<unitId>" | "<unitId>@<chapter>": { "summary": "…" } } }`.
 * Any failure is a miss.
 */
async function staticUnits(assets: AssetsBinding, origin: string, bookId: string, editionKey: string): Promise<Record<string, { summary?: unknown }> | null> {
  try {
    const response = await assets.fetch(new Request(new URL(catchUpStaticPath(bookId, editionKey), origin)))
    if (!response.ok) return null
    const data = await response.json() as { units?: Record<string, { summary?: unknown }> } | null
    return data?.units ?? null
  } catch {
    return null
  }
}

function staticSummaryOf(units: Record<string, { summary?: unknown }> | null, key: string): string | null {
  const summary = units?.[key]?.summary
  return isUsableRecapSummary(summary) ? summary.trim() : null
}

async function staticSummary(assets: AssetsBinding, origin: string, parsed: ParsedCatchUpRequest): Promise<string | null> {
  return staticSummaryOf(await staticUnits(assets, origin, parsed.bookId, parsed.editionKey), catchUpStaticKey(parsed))
}

export interface EnforcedEntry {
  /** What this reader is shown now. */
  summary: string
  /** What is cached for the next reader: the same, or a rewrite that arrived after CATCH_UP_SHORTEN_BUDGET_MS. */
  settled: Promise<string>
  /** `fits`: untouched. `rewritten`: the corrective call's answer. `trimmed`: whole sentences of the draft. `late`: trimmed now, the rewrite cached. */
  outcome: 'fits' | 'rewritten' | 'trimmed' | 'late'
}

/**
 * Hold an entry to its limit. Within it, the answer is untouched (no extra call: the common case costs nothing).
 * Over it, ONE corrective call gets the draft (not the passage) with its length and the limit; an answer still over
 * is cut to whole sentences (`trimEntryToLimit`), as is the draft when that call fails, is refused by the spend
 * ceiling, or takes longer than the budget (its answer then only updates the cache).
 */
export async function enforceCatchUpLength(input: {
  summary: string
  limit: EntryLimit
  /** "2 Maccabees, 2 Maccabees 1 – 2 Maccabees 8": context for the rewrite. */
  where: string
  send: (payload: Record<string, unknown>) => Promise<Response>
  meter?: (usage: AnthropicMessage['usage']) => void
  /** The rewrite's own hold on the guest ceiling, settled to the rewrite's real cost (`costMicros`). */
  reserve?: HoldGuestSpend
  costMicros?: (usage: AnthropicMessage['usage']) => number
  budgetMs?: number
  /** The entry's language (replyLanguage.ts): the rewrite keeps it. */
  reply?: ReplyLanguage
}): Promise<EnforcedEntry> {
  const { summary, limit } = input
  if (entryFits(summary, limit)) return { summary, settled: Promise.resolve(summary), outcome: 'fits' }
  const trimmed = trimEntryToLimit(summary, limit)
  const content = `Location: ${input.where}.\n\nThe entry below is ${entryWordCount(summary)} words in ${entrySentences(summary).length} sentences. `
    + `The limit is ${describeEntryLimit(limit)}. Rewrite it within the limit.\n\nEntry:\n\n${summary}`
  const shortenSystem = input.reply ? catchUpSystem(CATCH_UP_SHORTEN_SYSTEM_PROMPT, input.reply) : CATCH_UP_SHORTEN_SYSTEM_PROMPT
  const estimate = estimateAiCostMicros({ inputChars: shortenSystem.length + content.length, maxTokens: CATCH_UP_SHORTEN_MAX_TOKENS })
  const held = input.reserve ? await input.reserve(estimate).catch(() => null) : null
  if (!held) return { summary: trimmed, settled: Promise.resolve(trimmed), outcome: 'trimmed' }
  let spentMicros = 0
  const rewrite = (async (): Promise<{ summary: string; rewritten: boolean }> => {
    try {
      const response = await input.send({
        model: RECAP_FAST_MODEL,
        max_tokens: CATCH_UP_SHORTEN_MAX_TOKENS,
        system: shortenSystem,
        messages: [{ role: 'user', content }],
        ...RECAP_FAST_REQUEST,
        ...RECAP_ENTRY_TOOL_PAYLOAD,
      })
      if (!response.ok) return { summary: trimmed, rewritten: false }
      const message = await response.json() as AnthropicMessage
      input.meter?.(message.usage)
      spentMicros = input.costMicros?.(message.usage) ?? estimate
      const entry = readRecapEntry(message)
      if (entry.kind !== 'summary') return { summary: trimmed, rewritten: false }
      return entryFits(entry.summary, limit) ? { summary: entry.summary, rewritten: true } : { summary: trimEntryToLimit(entry.summary, limit), rewritten: false }
    } catch {
      return { summary: trimmed, rewritten: false }
    } finally {
      await held.settle(spentMicros)
    }
  })()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), input.budgetMs ?? CATCH_UP_SHORTEN_BUDGET_MS) })
  const first = await Promise.race([rewrite, late])
  clearTimeout(timer)
  if (first) return { summary: first.summary, settled: Promise.resolve(first.summary), outcome: first.rewritten ? 'rewritten' : 'trimmed' }
  return { summary: trimmed, settled: rewrite.then(result => result.summary), outcome: 'late' }
}

/** At most this many entries in one book's file of written entries; past it new entries stay in their own objects. */
export const CATCH_UP_BOOK_FILE_MAX = 4_000

export interface ParsedStoredCatchUpRequest {
  bookId: string
  editionKey: string
  bookTitle: string | null
  placeChapter: number | null
  replyLanguage?: Exclude<ReplyLanguageChoice, 'book'>
}

/** `{ stored: true }` with the book, edition, and optionally the place and Sprog: the entries already written. */
export function parseStoredCatchUpRequest(raw: unknown): ParsedStoredCatchUpRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  if (value.stored !== true) return null
  const single = parseCatchUpRequest({ ...value, unitId: 'ch-1', throughChapter: undefined })
  if (!single) return null
  return {
    bookId: single.bookId, editionKey: single.editionKey, bookTitle: single.bookTitle, placeChapter: single.placeChapter,
    ...(single.replyLanguage ? { replyLanguage: single.replyLanguage } : {}),
  }
}

/** The entries of a book's file (`catch-up-book`), or none. */
function bookFileEntries(raw: unknown): Record<string, string> {
  const file = raw as Partial<CatchUpBookFile> | null
  return file && file.version === CATCH_UP_PROMPT_VERSION && file.entries && typeof file.entries === 'object' ? file.entries : {}
}

/** Adds one whole unit's entry to the book's file in the background (an etag-checked update, retried). */
function addToBookFile(store: SharedCardStore | null, ctx: ExecutionContext, path: string, unitId: string, summary: string | Promise<string>): void {
  if (!store) return
  ctx.waitUntil(Promise.resolve(summary).then(text => store.update(path, current => {
    const entries = bookFileEntries(current)
    if (entries[unitId] === text || (!(unitId in entries) && Object.keys(entries).length >= CATCH_UP_BOOK_FILE_MAX)) return null
    return { version: CATCH_UP_PROMPT_VERSION, entries: { ...entries, [unitId]: text } } satisfies CatchUpBookFile
  })).catch(() => {}))
}

/**
 * The whole book's Summary asks first for every entry already written (Anders, 9 Dec 2026: "Better store them and
 * load them"), in ONE request however long the book: the pre-made file shipped with the edition
 * (premadeSummaries.ts), the older pre-written file, and the book's file in the shared store (`catch-up-book`, one
 * R2 read). Never the model, never the spend ceiling. The sheet then generates only the missing entries the reader
 * can see, a few at a time. Each entry found passes the same guards as one entry: a known unit, no group across a
 * part, nothing at or past the reader's place. Whole units only.
 */
export async function handleStoredCatchUp(
  request: Request,
  env: LabCatchUpEnv,
  checkRateLimit: CheckRateLimit,
  raw: unknown,
  deps: LabCatchUpDeps = {},
): Promise<Response> {
  const parsed = parseStoredCatchUpRequest(raw)
  if (!parsed) return jsonResponse({ error: 'Invalid catch-up request' }, 400, request)
  if (!await checkRateLimit(`lab-catch-up:${labGuestIp(request)}`, env.RATE_LIMIT, CATCH_UP_LOOKUP_RATE_LIMIT_PER_MINUTE)) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again in a minute.' }, 429, request)
  }
  const origin = new URL(request.url).origin
  const retrieval: BookRetrieval = (deps.createRetrieval ?? createBookRetrieval)({
    assets: bookAssets(env),
    origin,
    book: { bookId: parsed.bookId, editionKey: parsed.editionKey },
  })
  const index = await retrieval.editionIndex()
  if (!index || index.chapters.length === 0) return jsonResponse({ error: 'Edition not available' }, 404, request)
  const units = catchUpUnits({ title: parsed.bookTitle ?? parsed.bookId, chapters: index.chapters, sections: index.sections as Section[] | undefined, bible: parsed.bookId === 'bible' })
  const reply = resolveReplyLanguage(parsed.bookId, parsed.editionKey, parsed.replyLanguage)
  const store = deps.store === undefined ? sharedCardStore(env) : deps.store
  const [premade, prewritten, kept] = await Promise.all([
    loadPremadeSummaries(env.ASSETS, origin, parsed.bookId, parsed.editionKey, reply),
    // The older pre-written file is in the edition's language, so it serves only entries in that language.
    reply.code === reply.edition && env.ASSETS ? staticUnits(env.ASSETS, origin, parsed.bookId, parsed.editionKey) : Promise.resolve(null),
    readSharedCard(store, sharedCardPath('catch-up-book', catchUpBookKey(parsed))),
  ])
  const candidates = new Map<string, string>()
  for (const [unitId, text] of Object.entries(bookFileEntries(kept))) if (isUsableRecapSummary(text)) candidates.set(unitId, text.trim())
  for (const unitId of Object.keys(prewritten ?? {})) {
    const text = staticSummaryOf(prewritten, unitId)
    if (text && !unitId.includes('@')) candidates.set(unitId, text)
  }
  for (const unitId of Object.keys(premade?.summary ?? {})) {
    const text = premadeSummaryEntry(premade, unitId)
    if (text) candidates.set(unitId, text)
  }
  const entries: Record<string, string> = {}
  for (const [unitId, text] of candidates) {
    const unit = catchUpFindUnit(units, index.chapters, unitId)
    if (!unit) continue
    if (unit.kind === 'range' && catchUpCrossesParts(units, unit.chapters)) continue
    if (!catchUpWithinPlace(index.chapters, unit.chapters, parsed.placeChapter)) continue
    entries[unitId] = text
  }
  return jsonResponse({ entries, version: CATCH_UP_PROMPT_VERSION } satisfies CatchUpStoredResponse, 200, request)
}

export async function handleLabCatchUp(
  request: Request,
  env: LabCatchUpEnv,
  ctx: ExecutionContext,
  checkRateLimit: CheckRateLimit,
  deps: LabCatchUpDeps = {},
): Promise<Response> {
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  const apiKey = env.ANTHROPIC_API_KEY
  if (!apiKey || !env.ASSETS) return jsonResponse({ error: 'Service unavailable' }, 503, request)
  const contentLength = parseInt(request.headers.get('content-length') || '0', 10)
  if (contentLength > MAX_BODY_BYTES) return jsonResponse({ error: 'Request too large' }, 413, request)

  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400, request)
  }
  if (raw && typeof raw === 'object' && (raw as { stored?: unknown }).stored === true) return handleStoredCatchUp(request, env, checkRateLimit, raw, deps)
  const parsed = parseCatchUpRequest(raw)
  if (!parsed) return jsonResponse({ error: 'Invalid catch-up request' }, 400, request)

  const ip = labGuestIp(request)
  if (!await checkRateLimit(`lab-catch-up:${ip}`, env.RATE_LIMIT, CATCH_UP_LOOKUP_RATE_LIMIT_PER_MINUTE)) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again in a minute.' }, 429, request)
  }

  const origin = new URL(request.url).origin
  const retrieval: BookRetrieval = (deps.createRetrieval ?? createBookRetrieval)({
    assets: bookAssets(env),
    origin,
    book: { bookId: parsed.bookId, editionKey: parsed.editionKey },
  })
  const index = await retrieval.editionIndex()
  if (!index || index.chapters.length === 0) return jsonResponse({ error: 'Edition not available' }, 404, request)
  const units = catchUpUnits({ title: parsed.bookTitle ?? parsed.bookId, chapters: index.chapters, sections: index.sections as Section[] | undefined, bible: parsed.bookId === 'bible' })
  // A biblical book, a part, a chapter unit, or one chapter inside a part (`ch-<n>`).
  const unit = catchUpFindUnit(units, index.chapters, parsed.unitId)
  if (!unit) return jsonResponse({ error: 'Unknown unit' }, 400, request)
  const coverage = catchUpCoverage(unit, parsed.throughChapter)
  if (!coverage) return jsonResponse({ error: 'Chapter not in unit' }, 400, request)
  // A group never crosses a part, book or volume (catchUpPlan): every part has its own entry.
  if (unit.kind === 'range' && catchUpCrossesParts(units, unit.chapters)) return jsonResponse({ error: 'Range crosses a part' }, 400, request)
  // Hard guard: nothing at or after the reader's chapter, from the model, the cache or a prepared file.
  if (!catchUpWithinPlace(index.chapters, coverage.chapters, parsed.placeChapter)) return jsonResponse({ error: 'Beyond the reader\'s place' }, 400, request)
  // A through chapter that ends the unit is the whole unit: one entry, one cache key.
  const throughChapter = coverage.complete ? null : parsed.throughChapter
  const respond = (summary: string, source: CatchUpResponse['source'], empty = false) => jsonResponse({
    summary, unitId: unit.id, title: unit.title, chapters: coverage.chapters, complete: coverage.complete, version: CATCH_UP_PROMPT_VERSION, source,
    ...(empty ? { empty: true } : {}),
  } satisfies CatchUpResponse, 200, request)

  // The entry's language: the reader's Sprog, else the edition's on the allowlist. A pre-written file is in the
  // edition's language, so it serves only an entry in that language.
  const reply = resolveReplyLanguage(parsed.bookId, parsed.editionKey, parsed.replyLanguage)
  // Pre-made with the edition (premadeSummaries.ts), whole units only; then the older pre-written file.
  const premade = throughChapter === null ? premadeSummaryEntry(await loadPremadeSummaries(env.ASSETS, origin, parsed.bookId, parsed.editionKey, reply), unit.id) : null
  if (premade) return respond(premade, 'static')
  const prewritten = reply.code === reply.edition ? await staticSummary(env.ASSETS, origin, { ...parsed, throughChapter }) : null
  if (prewritten) return respond(prewritten, 'static')

  const cache = deps.cache === undefined ? defaultCache() : deps.cache
  const key = catchUpCacheKey({ ...parsed, throughChapter })
  const cacheKey = new Request(`${origin}/__lab-catch-up/${key}`)
  const cacheEntry = (summary: string) => new Response(JSON.stringify({ summary }), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${CATCH_UP_CACHE_TTL_SECONDS}` },
  })
  if (cache) {
    try {
      const hit = await cache.match(cacheKey)
      if (hit) {
        const stored = await hit.json() as { summary?: unknown }
        // An entry that is not a summary is skipped and replaced below.
        if (isUsableRecapSummary(stored?.summary)) return respond(stored.summary, 'cache')
      }
    } catch { /* a cache failure is never a user-facing failure */ }
  }
  // The durable store: an entry any reader's request wrote, in any datacenter, is never written again.
  const store = deps.store === undefined ? sharedCardStore(env) : deps.store
  const storePath = sharedCardPath('catch-up', key)
  // The book's file (whole units): what the whole book's Summary reads in one request.
  const bookPath = throughChapter === null ? sharedCardPath('catch-up-book', catchUpBookKey(parsed)) : null
  const kept = await readSharedCard(store, storePath) as { summary?: unknown } | null
  if (isUsableRecapSummary(kept?.summary)) {
    if (cache) ctx.waitUntil(cache.put(cacheKey, cacheEntry(kept.summary)).catch(() => {}))
    // An entry the book's file lost to a concurrent writer goes back in (a no-op when it is there).
    if (bookPath) addToBookFile(store, ctx, bookPath, unit.id, kept.summary.trim())
    return respond(kept.summary, 'store')
  }

  if (!await checkRateLimit(`lab-catch-up-model:${ip}`, env.RATE_LIMIT, CATCH_UP_GENERATE_RATE_LIMIT_PER_MINUTE)) {
    return jsonResponse({ error: 'Rate limit exceeded. Try again in a minute.' }, 429, request)
  }
  const texts = (await retrieval.chaptersText(coverage.chapters)).filter((chapter): chapter is ChapterText => !!chapter && chapter.paragraphs.length > 0)
  if (!texts.length) return jsonResponse({ error: 'Chapter not available' }, 404, request)
  const passage = buildCatchUpPassage(texts)
  const where = parsed.bookTitle ? `${parsed.bookTitle}, ${unit.title}` : unit.title
  const status = coverage.complete
    ? `The reader has read all of ${unit.title}.`
    : `The reader is part-way through ${unit.title}; the passage ends with the last chapter they finished.`
  const content = `Location: ${where}. ${status}\n\nPassage:\n\n${passage}\n\nWrite the catch-up entry.`
  const block = coverage.chapters.length > 1
  const system = catchUpSystem(block ? CATCH_UP_BLOCK_SYSTEM_PROMPT : CATCH_UP_SYSTEM_PROMPT, reply)
  const maxTokens = block ? CATCH_UP_BLOCK_MAX_TOKENS : CATCH_UP_MAX_TOKENS
  const estimate = estimateAiCostMicros({ inputChars: system.length + content.length, maxTokens })
  // Cached and prepared entries above cost nothing and are always served. A signed-in reader draws on their own
  // allowance only; a guest holds on the guest ceiling (aiSpend.ts gateSharedAiGeneration).
  const gate = await gateSharedAiGeneration(request, deps, estimate)
  if (!gate.ok) return 'allowanceUsed' in gate ? jsonResponse(allowanceUsedBody(), 402, request) : jsonResponse(aiRestingBody(gate.cause), 503, request)
  const held = gate
  // Keep only what the call really cost (the meter's own prices); a failure that metered nothing gives it all back.
  const spent = createSpendTally()
  const meter = createAiMeter(env, ctx, { userId: gate.userId, guest: ledgerGuestKey(request) },
    { feature: 'catch_up', bookId: parsed.bookId, model: RECAP_FAST_MODEL, onCostUsd: spent.add })
  let entryMicros = 0
  try {
    const response = await (deps.fetchAnthropic ?? defaultFetchAnthropic)({
      model: RECAP_FAST_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content }],
      ...RECAP_FAST_REQUEST,
      ...RECAP_ENTRY_TOOL_PAYLOAD,
    }, apiKey)
    if (!response.ok) {
      if (response.status === 402 || response.status === 429) return jsonResponse(aiRestingBody(providerRestingCause(response.status)), 503, request)
      return jsonResponse({ error: 'Summary unavailable' }, 502, request)
    }
    const message = await response.json() as AnthropicMessage
    meter.anthropic(message.usage)
    // The entry's own cost: a corrective rewrite below meters too, but settles its own hold.
    entryMicros = spent.micros()
    const entry = readRecapEntry(message)
    if (entry.kind === 'none') return jsonResponse({ error: 'Summary unavailable' }, 502, request)
    console.log(JSON.stringify({
      event: 'lab_catch_up_usage',
      route: CATCH_UP_ROUTE,
      input_tokens: message.usage?.input_tokens ?? 0,
      output_tokens: message.usage?.output_tokens ?? 0,
    }))
    // Nothing to summarise: no entry, and nothing cached that could keep reappearing.
    if (entry.kind === 'empty') return respond('', 'model', true)
    const send = (payload: Record<string, unknown>) => (deps.fetchAnthropic ?? defaultFetchAnthropic)(payload, apiKey)
    const enforced = await enforceCatchUpLength({
      summary: entry.summary,
      limit: block ? CATCH_UP_BLOCK_LIMIT : CATCH_UP_CHAPTER_LIMIT,
      where,
      send,
      meter: usage => meter.anthropic(usage),
      reserve: gate.extraHold,
      costMicros: usage => Math.ceil(anthropicCostUsd(RECAP_FAST_MODEL, usage ?? {}) * 1_000_000),
      reply,
    })
    if (enforced.outcome !== 'fits') {
      // Lengths only, never the text.
      console.log(JSON.stringify({ event: 'lab_catch_up_shortened', route: CATCH_UP_ROUTE, outcome: enforced.outcome, words: entryWordCount(entry.summary) }))
    }
    const summary = enforced.summary
    if (cache) ctx.waitUntil(enforced.settled.then(settled => cache.put(cacheKey, cacheEntry(settled))).catch(() => {}))
    writeSharedCard(store, ctx, storePath, enforced.settled.then(settled => ({ summary: settled })))
    if (bookPath) addToBookFile(store, ctx, bookPath, unit.id, enforced.settled)
    return respond(summary, 'model')
  } catch {
    return jsonResponse({ error: 'Summary unavailable' }, 502, request)
  } finally {
    ctx.waitUntil(held.hold.settle(entryMicros))
  }
}
