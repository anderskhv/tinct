/**
 * "Add to Tinct": public-domain books from the Add-a-book catalogue become
 * shared Tinct books, readable by everyone.
 *
 *   GET  /api/public-books                       the index (catalogue entries of every added book)
 *   GET  /api/public-books/{bookId}              one book: registry-like `book` + catalogue `entry`
 *   GET  /api/public-books/{bookId}/cover        its painted cover, once one exists
 *   POST /api/public-books/import                { workId } → exists | convert (signed in)
 *   GET  /api/public-books/import/{bookId}/source  the downloaded EPUB, for conversion (signed in)
 *   POST /api/public-books/import/{bookId}/commit  { chapters } → imported (signed in)
 *   GET  /api/public-books/import/access         { canAdd } for the signed-in caller
 *   GET  /data/editions/{bookId}-{editionKey}.json the edition text, like any registry edition
 *   …/{bookId}/modern-en[/checkout|/priority]     the paid Modern English edition (publicBookModern.ts)
 *
 * Why two steps: the edition must come from the reader's own converter
 * (lab/userBook/epubEdition.ts), which needs a DOM the Worker does not have.
 * So the Worker downloads the EPUB itself (allowlisted hosts only, size and
 * time limits), the browser converts that exact file and sends the chapters
 * back, and the Worker publishes only text it finds in the downloaded EPUB
 * (lib/epubSource.ts). Title, author and source come from the catalogue on
 * the server, never from the browser.
 *
 * Who may add: a signed-in account that is subscribed or within its 30-day
 * trial (lib/aiAllowance.ts hasPremiumAccess); others get 402 before anything is
 * counted or downloaded. Reading added books needs no account.
 *
 * Abuse limits: per account per day and a global daily ceiling; the same work
 * is one import (its id is derived from the work id, and an existing book is
 * returned as is); a short lock lets only one import of a work run at a time.
 * An import that downloads nothing gives its daily counts and its lock back.
 *
 * Storage: R2 `public-books/` in PUBLIC_BOOKS when bound, else the existing
 * public AUDIO_BUCKET. Public books hold no personal data: who added a book is
 * not stored. The daily counters are short-lived coordinator windows (24 h).
 */
import { corsHeaders } from '../lib/responses'
import { isValidUUID } from '../lib/security'
import type { CheckRateLimit } from '../lib/rateLimit'
import { sniffBookType } from './userBooks'
import { epubSourceLetters, verifyEditionAgainstSource, type EditionChapterInput, type EditionParagraphKind } from '../lib/epubSource'
import { isPlayText } from '../../lab/labVerseLines'
import { lookupCatalogueWork } from '../lib/publicBookCatalogue'
import { anthropicShelfChooser, classifyWork, placementFor, type Classification, type ShelfChooser } from '../lib/publicBookClassify'
import { backfillCoverJobs, coverContentType, coverObjectKey, paintingSpineTone, processCoverJobs, queueCoverJob, type CoverFetch } from '../lib/publicBookCovers'
import {
  WORK_ID,
  allowedSourceUrl,
  displayTitle,
  gutenbergMirrorUrl,
  importEditions,
  importableWork,
  isPublicBookId,
  personName,
  publicBookId,
  publishedYear,
  sourceName,
  type CatalogueWork,
  type ImportEdition,
  type PublicPlacement,
} from '../../../public/lab/public-books.js'
import { normalizeChapterTitles } from '../../../public/lab/chapter-title.js'
import { dropPrintedContents } from '../../../public/lab/printed-contents.js'
import type { Book, Edition } from '../../types'
import { WIKISOURCE_TIMEOUT_MS, WikisourceError, wikisourceEpub, wikisourcePages } from '../lib/wikisourceEpub'
import { handleModernEdition, modernEditionChapter, serveModernEdition, type ModernDeps, type ModernEnv } from './publicBookModern'
import { REGISTRY_SLUGS, listSlugPointers, reservePublicBookSlug } from '../lib/publicBookSlugs'
import { planPublicBookSlugs, usablePublicBookSlug, type PublicBookSlugPlan } from '../../../public/lab/public-books.js'

export const PREFIX = 'public-books/'
export const INDEX_KEY = PREFIX + 'index.json'
export const MAX_EPUB_BYTES = 25 * 1024 * 1024
export const MAX_COMMIT_BYTES = 15 * 1024 * 1024
export const DOWNLOAD_TIMEOUT_MS = 45_000
export const MAX_REDIRECTS = 3
export const IMPORTS_PER_DAY = 10
export const IMPORTS_PER_DAY_ALL = 300
export const REQUESTS_PER_MINUTE = 20
/** 402 body for a signed-in account that is neither subscribed nor in its trial (here and routes/userBooks.ts). */
export const PREMIUM_REQUIRED = 'premium_required'
export const LOCK_MS = 10 * 60_000
export const LIMITS = { chapters: 3000, paragraphsPerChapter: 20_000, paragraphChars: 60_000, titleChars: 200, totalParagraphs: 200_000 }

export type PublicBooksEnv = {
  PUBLIC_BOOKS?: R2Bucket
  AUDIO_BUCKET?: R2Bucket
  ASSETS: { fetch: (request: Request) => Promise<Response> }
  ANTHROPIC_API_KEY?: string
  XAI_API_KEY?: string
  /** "1" lets a model place books the rules cannot (production only). */
  PUBLIC_BOOK_AI_CLASSIFY?: string
  /** "1" queues a painted cover for every added book (production only). */
  PUBLIC_BOOK_PAINTED_COVERS?: string
}

type VerifiedUser = { id: string; email?: string }

export interface PublicBooksDeps {
  verifyUser: (request: Request) => Promise<VerifiedUser | null>
  checkRateLimit: CheckRateLimit
  /** Counts one import against a daily window; false once the window is full. */
  countDaily: (key: string, limit: number) => Promise<boolean>
  /** Gives back one count from a daily window, for an import that downloaded nothing. */
  uncountDaily?: (key: string) => Promise<void>
  /** True for the first caller in a LOCK_MS window for this book. */
  acquireLock: (bookId: string) => Promise<boolean>
  /** Ends this book's lock early, after an import that downloaded nothing (so Add can be tried again). */
  releaseLock?: (bookId: string) => Promise<void>
  /** Premium or in the 30-day trial (lib/aiAllowance.ts loadPremiumAccess); null when unknown. Adding is Premium only. */
  premiumAccess: (userId: string) => Promise<boolean | null>
  fetchSource?: typeof fetch
  chooser?: ShelfChooser | null
  coverFetch?: CoverFetch
  waitUntil?: (promise: Promise<unknown>) => void
  now?: () => Date
  /** Overrides for the Modern English routes (tests: generator, Stripe, customer). */
  modern?: Partial<ModernDeps>
}

export interface PublicCatalogueEntry {
  id: string
  title: string
  author: string
  summary: string
  blurb: string
  displayYear: string
  wordCount: number | null
  /** `spine`: the painting's spine tone, set with `art` once a painting exists (lib/publicBookCovers.ts). */
  cover: { kind: 'generated'; background: string; accent: string; spine?: string }
  art: { src: string; srcSet: string } | null
  paper: true
  shelfIds: string[]
  houseIds: string[]
  placement: PublicPlacement[]
  topics: string[]
  form: string
  era: string | null
  year: number | null
  editions: Array<Record<string, unknown>>
  defaultEditionKey: string
  defaultCompareEditionKey: null
  availability: { cover: boolean; chapterText: boolean; audio: boolean; compare: boolean; optionalPreface: boolean }
  readingStructure: { totalParagraphs: number; chapters: Array<{ number: number; title: string; paragraphCount: number }> }
  discoveryAvailable: true
  catalogueIndex: number
  public: { workId: string; source: string; sourceName: string; sourceUrl: string | null; licence: string; addedAt: string }
  /** The book's link, /read/<slug> (lib/publicBookSlugs.ts): set once when it is added (or by the backfill), never changed. */
  slug?: string
}

export interface StoredMeta { version: 1; book: Book; entry: PublicCatalogueEntry; editionKey: string; sha256: string; classification: Classification; verification: { checked: number; removed: number; renamed: number } }

export const bucketOf = (env: Pick<PublicBooksEnv, 'PUBLIC_BOOKS' | 'AUDIO_BUCKET'>) => env.PUBLIC_BOOKS ?? env.AUDIO_BUCKET ?? null
export const metaKey = (bookId: string) => `${PREFIX}${bookId}/meta.json`
export const editionObjectKey = (bookId: string, editionKey: string) => `${PREFIX}${bookId}/${editionKey}.json`
const coverKey = coverObjectKey
const stagingKey = (bookId: string) => `${PREFIX}staging/${bookId}.epub`

function headers(request: Request, extra: Record<string, string> = {}): Record<string, string> {
  return { ...corsHeaders(request), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra }
}
function reply(data: unknown, status: number, request: Request, cache?: string): Response {
  return Response.json(data, { status, headers: headers(request, cache ? { 'Cache-Control': cache } : {}) })
}

export async function readJson<T>(bucket: R2Bucket, key: string): Promise<T | null> {
  const object = await bucket.get(key)
  if (!object) return null
  try { return JSON.parse(await new Response(object.body).text()) as T } catch { return null }
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

/** The edition key: the text as published, in its language (`original-en`). */
export function publicEditionKey(work: Pick<CatalogueWork, 'language'>): string {
  const language = (work.language || []).find(code => /^[a-z]{2}$/.test(code)) || 'en'
  return `original-${language}`
}

// ===== Download =====

export class ImportError extends Error {
  status: number
  code: string
  /** The library was down or throttling (5xx, 429, a network error or the time limit), not refusing the file. */
  transient: boolean
  /** The library's IMPORT_SOURCES key, for `source_down`. */
  source?: string
  constructor(status: number, code: string, options: { transient?: boolean; source?: string } = {}) {
    super(code)
    this.status = status
    this.code = code
    this.transient = options.transient ?? false
    if (options.source) this.source = options.source
  }
}

/** The EPUB from an allowlisted host: every redirect re-checked, size and time bounded. */
export async function downloadEpub(source: string, url: string, fetchImpl: typeof fetch = fetch): Promise<Uint8Array> {
  const signal = AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)
  let current = url
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!allowedSourceUrl(source, current)) throw new ImportError(422, 'source_not_allowed')
    let response: Response | null = null
    // One retry, a second later, for a network error, 429 or 5xx (libraries throttle briefly).
    for (let attempt = 0; attempt < 2 && !response; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 1000))
      try {
        const answer = await fetchImpl(current, { redirect: 'manual', signal, headers: { 'User-Agent': 'Tinct (https://tinct.app; public-domain import)', Accept: 'application/epub+zip,*/*;q=0.5' } })
        if ((answer.status === 429 || answer.status >= 500) && attempt === 0) { await answer.body?.cancel().catch(() => {}); continue }
        response = answer
      } catch {
        if (signal.aborted || attempt === 1) throw new ImportError(502, 'source_unavailable', { transient: true })
      }
    }
    if (!response) throw new ImportError(502, 'source_unavailable', { transient: true })
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location')
      await response.body?.cancel().catch(() => {})
      if (!location) throw new ImportError(502, 'source_unavailable')
      current = new URL(location, current).toString()
      continue
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel().catch(() => {})
      throw new ImportError(502, 'source_unavailable', { transient: response.status === 429 || response.status >= 500 })
    }
    const declared = Number(response.headers.get('content-length') || '')
    if (Number.isFinite(declared) && declared > MAX_EPUB_BYTES) { await response.body.cancel().catch(() => {}); throw new ImportError(413, 'source_too_large') }
    const reader = response.body.getReader()
    const parts: Uint8Array[] = []
    let total = 0
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > MAX_EPUB_BYTES) { await reader.cancel().catch(() => {}); throw new ImportError(413, 'source_too_large') }
        parts.push(value)
      }
    } catch (error) {
      if (error instanceof ImportError) throw error
      // The connection dropped or the time limit ran out mid-file.
      throw new ImportError(502, 'source_unavailable', { transient: true })
    }
    const bytes = new Uint8Array(total)
    let at = 0
    for (const part of parts) { bytes.set(part, at); at += part.byteLength }
    if (sniffBookType(bytes) !== 'epub') throw botChallenge(bytes) ? new ImportError(503, 'source_blocked') : new ImportError(422, 'not_epub')
    return bytes
  }
  throw new ImportError(502, 'source_unavailable')
}

/**
 * A library's bot check instead of the book (ws-export's Anubis "Making sure you're
 * not a bot!", QA 2026-10-08, or a similar interstitial). Detected so the import
 * says so (`source_blocked`); it is never answered or worked around.
 */
export function botChallenge(bytes: Uint8Array): boolean {
  const head = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 64 * 1024))
  if (!/<html|<!doctype/i.test(head)) return false
  return /anubis|making sure you(?:'|’|&#39;|&#x27;)re not a bot|cf-challenge|challenge-platform|just a moment\.\.\.|checking your browser/i.test(head)
}

/** The EPUB of one import edition (importEditions): a library's file, or a Wikisource work built from its API. */
export async function downloadEdition(work: Pick<CatalogueWork, 'title' | 'authors'>, edition: ImportEdition, fetchImpl: typeof fetch = fetch): Promise<Uint8Array> {
  if (edition.wikisource) {
    const signal = AbortSignal.timeout(WIKISOURCE_TIMEOUT_MS)
    try {
      const pages = await wikisourcePages(edition.wikisource, { fetchImpl, signal, maxBytes: MAX_EPUB_BYTES })
      const author = (work.authors || []).map(person => person.name).filter(Boolean).join(', ')
      const bytes = await wikisourceEpub({ title: work.title, author, lang: edition.wikisource.lang, sourceUrl: edition.sourceUrl || '' }, pages)
      if (bytes.byteLength > MAX_EPUB_BYTES) throw new ImportError(413, 'source_too_large')
      return bytes
    } catch (error) {
      if (error instanceof ImportError) throw error
      if (error instanceof WikisourceError && error.code === 'source_too_large') throw new ImportError(413, 'source_too_large')
      throw new ImportError(502, 'source_unavailable')
    }
  }
  let failure: ImportError = new ImportError(502, 'source_unavailable')
  // A file too large (a book of many pictures): the library's next file for it (Gutenberg's no-images EPUB).
  for (const url of edition.epubUrls) {
    try { return await downloadWithMirror(edition.source, url, fetchImpl) } catch (error) {
      failure = error instanceof ImportError ? error : new ImportError(502, 'source_unavailable')
      // The library is down (its mirror too, where it has one): said as such, naming the library.
      if (failure.transient) throw new ImportError(503, 'source_down', { transient: true, source: edition.source })
      if (failure.code !== 'source_too_large') throw failure
    }
  }
  throw failure
}

/**
 * One library file; for a Gutenberg file when www.gutenberg.org is down or throttling, the same
 * file from PGLAF's official mirror (gutenbergMirrorUrl), under the same allowlist, size and
 * time limits. A missing or failing mirror copy leaves the library's own failure (it is down);
 * anything the mirror's file itself is refused for (too large, not an EPUB) is that refusal.
 */
async function downloadWithMirror(source: string, url: string, fetchImpl: typeof fetch): Promise<Uint8Array> {
  try { return await downloadEpub(source, url, fetchImpl) } catch (error) {
    const mirror = source === 'Gutenberg' && error instanceof ImportError && error.transient ? gutenbergMirrorUrl(url) : null
    if (!mirror) throw error
    try { return await downloadEpub(source, mirror, fetchImpl) } catch (mirrorError) {
      if (mirrorError instanceof ImportError && mirrorError.code !== 'source_unavailable') throw mirrorError
      throw error
    }
  }
}

/**
 * The first import edition that downloads, most preferred first (Gutenberg before another
 * library's copy of a Gutenberg work). When none does, the first edition's failure, unless a
 * later one was refused as too large (a size limit is what the reader can be told about).
 */
export async function downloadWork(work: CatalogueWork, fetchImpl: typeof fetch = fetch): Promise<{ bytes: Uint8Array; edition: ImportEdition }> {
  const editions = importEditions(work)
  let failure: ImportError | null = null
  for (const edition of editions) {
    try { return { bytes: await downloadEdition(work, edition, fetchImpl), edition } } catch (error) {
      const next = error instanceof ImportError ? error : new ImportError(502, 'source_unavailable')
      if (!failure || next.code === 'source_too_large') failure = next
    }
  }
  throw failure ?? new ImportError(422, 'not_importable')
}

// ===== The uploaded conversion =====

const CHAPTER_AUTHOR_CHARS = 120

/**
 * Writing by several authors: a chapter names its own writer, or the catalogue
 * credits three or more people, "Various", or an editor. A chapter without a
 * byline is then by an unnamed writer, never the book's credit (EditionData.collection).
 */
export function publicCollection(work: Pick<CatalogueWork, 'authors'>, chapters: EditionChapterInput[]): boolean {
  const names = (work.authors || []).map(person => person.name?.trim()).filter(Boolean) as string[]
  return chapters.some(chapter => chapter.author) || names.length >= 3
    || names.some(name => /^various( authors)?$/i.test(name) || /\(eds?\.?\)$|,\s*eds?\.?$|\beditor\b/i.test(name))
}

const PARAGRAPH_KINDS = new Set<EditionParagraphKind>(['heading', 'label', 'item', 'subtitle', 'byline', 'line'])
/** A picture's place in the text (labFigures.ts): an added book shows no pictures, so it is not text. */
const FIGURE_TOKEN = /^\uFFFC\S*$/

/**
 * A play whose speeches open on their speaker ("NORA. Hide the Christmas Tree…"),
 * the way Tinct's own plays are set (EditionData.speakers; lab/labVerseLines.ts isPlayText).
 */
export function publicSpeakers(chapters: Array<{ paragraphs: string[] }>): boolean {
  return isPlayText(chapters.flatMap(chapter => chapter.paragraphs))
}

/** The chapters the browser sent, if they have the converter's shape and fit the limits. */
export function parseChapters(value: unknown): EditionChapterInput[] | null {
  const chapters = (value as { chapters?: unknown } | null)?.chapters
  if (!Array.isArray(chapters) || chapters.length === 0 || chapters.length > LIMITS.chapters) return null
  let total = 0
  const out: EditionChapterInput[] = []
  for (const chapter of chapters) {
    const c = chapter as { title?: unknown; paragraphs?: unknown; author?: unknown; kinds?: unknown }
    if (typeof c?.title !== 'string' || !Array.isArray(c.paragraphs) || c.paragraphs.length > LIMITS.paragraphsPerChapter) return null
    if (c.paragraphs.some(p => typeof p !== 'string' || p.length > LIMITS.paragraphChars)) return null
    total += c.paragraphs.length
    if (total > LIMITS.totalParagraphs) return null
    // Text only: the reader renders paragraphs as text, but nothing tag-like is kept either way.
    // A chapter's own writer (an essay collection's byline): a short name, checked against the source like titles.
    const author = typeof c.author === 'string' ? c.author.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAPTER_AUTHOR_CHARS) : ''
    // What each paragraph is (verse lines, a poem's title), when the converter says: one of the reader's kinds, in step.
    const sent = Array.isArray(c.kinds) && c.kinds.length === c.paragraphs.length
      && c.kinds.every(kind => kind === null || PARAGRAPH_KINDS.has(kind as EditionParagraphKind)) ? c.kinds as Array<EditionParagraphKind | null> : null
    const paragraphs: string[] = []
    const kinds: Array<EditionParagraphKind | null> = []
    ;(c.paragraphs as string[]).forEach((p, index) => {
      // A picture's place (an older converter sent them): no picture is published, so neither is its place.
      if (FIGURE_TOKEN.test(p)) return
      paragraphs.push(p.replace(/[<>]/g, ''))
      kinds.push(sent?.[index] ?? null)
    })
    if (!paragraphs.length) continue
    out.push({ number: out.length + 1, title: c.title.replace(/[<>]/g, '').slice(0, LIMITS.titleChars), paragraphs, ...(sent && kinds.some(Boolean) ? { kinds } : {}), ...(author ? { author } : {}) })
  }
  return out
}

async function readCappedText(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') || '')
  if (Number.isFinite(declared) && declared > limit) return null
  if (!request.body) return ''
  const reader = request.body.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > limit) { await reader.cancel().catch(() => {}); return null }
    parts.push(value)
  }
  const bytes = new Uint8Array(total)
  let at = 0
  for (const part of parts) { bytes.set(part, at); at += part.byteLength }
  return new TextDecoder().decode(bytes)
}

// ===== Records =====

const TONES = ['#2c2417', '#1f2a24', '#2a1f2b', '#1d2633', '#33241c', '#24291b']
function tone(id: string): string {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return TONES[h % TONES.length]
}

/** As Tinct's own books write an era: a composition year is approximate before 1500 ("c. 60 AD", "c. 4 BC", "c. 1200"). */
function displayYear(year: number | null): string {
  if (year === null || year === 0) return ''
  if (year < 0) return `c. ${-year} BC`
  if (year < 1000) return `c. ${year} AD`
  if (year < 1500) return `c. ${year}`
  return String(year)
}

const wordsIn = (paragraphs: string[]) => paragraphs.reduce((sum, p) => sum + p.split(/\s+/).filter(Boolean).length, 0)

/** The work as downloaded: its edition is the library the staged EPUB came from (prepare's customMetadata). */
export function stagedWork(work: CatalogueWork, staged: Record<string, string> | undefined): CatalogueWork {
  const source = staged?.source
  if (!source) {
    // Staged before the source was recorded: the edition Add downloads first.
    const first = importEditions(work)[0]
    return first ? { ...work, editions: [{ source: first.source, sourceUrl: first.sourceUrl, epubUrl: first.epubUrls[0] ?? null, licence: first.licence }] } : work
  }
  return { ...work, editions: [{ source, sourceUrl: staged.sourceUrl || null, epubUrl: null, licence: staged.licence || undefined }] }
}

/** Registry `Book` and library catalogue entry for an added work. */
export function publicRecords(input: {
  bookId: string; work: CatalogueWork; chapters: EditionChapterInput[]; classification: Classification; addedAt: string; catalogueIndex: number
}): { book: Book; entry: PublicCatalogueEntry; editionKey: string } {
  const { bookId, work, chapters, classification } = input
  const edition = work.editions[0]
  const editionKey = publicEditionKey(work)
  const language = editionKey.slice('original-'.length) as Edition['language']
  // Names, title and year as Tinct shows them (public-books.js): Gutenberg's spelled-out initials
  // folded in, a sentence-case English title in title case, and only a first-publication year
  // that can be one (classification.year may be an estimate from the author's dates: era and shelf only).
  const author = (work.authors || []).map(person => personName(person.name)).filter(Boolean).join(', ') || 'Anonymous'
  const translator = (work.translators || []).map(person => personName(person.name)).filter(Boolean).join(', ') || undefined
  const title = displayTitle(work.title, work.language)
  const year = publishedYear(work)
  const wordCount = chapters.reduce((sum, chapter) => sum + wordsIn(chapter.paragraphs), 0)
  const library = sourceName(edition.source)
  const licence = edition.licence && edition.licence !== 'PD' ? edition.licence : 'Public domain'
  // Attribution, as the source licence asks (CC BY-SA for Wikisource and Bibebook).
  const summary = licence === 'Public domain' ? `Public-domain text from ${library}.` : `Text from ${library}, ${licence}.`
  const label = translator ? `Translated by ${translator}` : 'Original'
  const bookEdition: Edition = { key: editionKey, language, style: 'original', label, aligned: false, hasAudio: false, ...(translator ? { translator } : {}), ...(year !== null ? { year } : {}) }
  const background = tone(bookId)
  const book: Book = { id: bookId, title, author, description: summary, ...(year !== null ? { year } : {}), wordCount, coverColor: background, coverAccent: '#e9dfc4', editions: [bookEdition] }
  const placement = placementFor(classification.shelfIds)
  const readingStructure = { totalParagraphs: chapters.reduce((sum, c) => sum + c.paragraphs.length, 0), chapters: chapters.map(c => ({ number: c.number, title: c.title, paragraphCount: c.paragraphs.length })) }
  const entry: PublicCatalogueEntry = {
    id: bookId,
    title,
    author,
    summary,
    blurb: summary,
    displayYear: displayYear(year),
    wordCount,
    cover: { kind: 'generated', background, accent: '#e9dfc4' },
    art: null,
    paper: true,
    shelfIds: classification.shelfIds,
    houseIds: classification.houseIds,
    placement,
    topics: [classification.form, classification.era, ...placement.flatMap(p => [p.shelfTitle, p.houseTitle])].filter((x): x is string => !!x),
    form: classification.form,
    era: classification.era,
    year,
    editions: [{
      key: editionKey, language, style: 'original', label, translator: translator ?? null, year, aligned: false,
      group: 'human', provenance: translator ? 'human-translation' : 'published-edition',
      provenanceLabel: translator ? `Human translation by ${translator}` : 'Published public-domain edition',
      availability: { chapterText: true, audio: false, compare: false }, discoveryAvailable: true,
      wordCount, readingStructure,
    }],
    defaultEditionKey: editionKey,
    defaultCompareEditionKey: null,
    availability: { cover: true, chapterText: true, audio: false, compare: false, optionalPreface: false },
    readingStructure,
    discoveryAvailable: true,
    catalogueIndex: input.catalogueIndex,
    public: { workId: work.id, source: edition.source, sourceName: library, sourceUrl: edition.sourceUrl ?? null, licence, addedAt: input.addedAt },
  }
  return { book, entry, editionKey }
}

/** Add or replace one entry in the index, with R2's conditional put so concurrent imports never drop each other. */
export async function upsertIndexEntry(bucket: R2Bucket, entry: PublicCatalogueEntry): Promise<void> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await bucket.get(INDEX_KEY)
    const index = current ? JSON.parse(await new Response(current.body).text()) as { version: 1; books: PublicCatalogueEntry[] } : { version: 1 as const, books: [] }
    const books = index.books.filter(book => book.id !== entry.id)
    books.push(entry)
    const body = JSON.stringify({ version: 1, books })
    const put = await bucket.put(INDEX_KEY, body, {
      httpMetadata: { contentType: 'application/json' },
      onlyIf: current ? { etagMatches: current.etag } : { etagDoesNotMatch: '*' },
    })
    if (put) return
  }
  throw new Error('index update contended')
}

// ===== Handlers =====

async function serveIndex(request: Request, bucket: R2Bucket): Promise<Response> {
  const index = await readJson<{ books?: PublicCatalogueEntry[] }>(bucket, INDEX_KEY)
  return reply({ books: index?.books ?? [] }, 200, request, 'public, max-age=60')
}

/**
 * An added book's original, paired with its Modern English (2026-10-12). The import publishes the
 * original alone and unaligned; the Modern English is then written paragraph by paragraph from
 * that original (publicBookModern.ts), so once it exists the two line up and Compare pairs them.
 * Read-time, so books added before this rule pair too.
 */
export function pairedWithModern<T extends { book: { editions: Array<{ key: string; style?: string; aligned?: boolean }> }; entry: { editions?: Array<{ key: string; group?: string; style?: string; aligned?: boolean }> } }>(meta: T): T {
  if (!meta.book.editions.some(edition => edition.key === 'modern-en')) return meta
  const pair = <E extends { key: string; style?: string; group?: string; aligned?: boolean }>(edition: E): E =>
    edition.key !== 'modern-en' && (edition.style === 'original' || edition.group === 'original') && edition.aligned === false ? { ...edition, aligned: true } : edition
  return { ...meta, book: { ...meta.book, editions: meta.book.editions.map(pair) }, entry: { ...meta.entry, ...(meta.entry.editions ? { editions: meta.entry.editions.map(pair) } : {}) } }
}

async function serveBook(request: Request, bucket: R2Bucket, bookId: string): Promise<Response> {
  const stored = await readJson<StoredMeta>(bucket, metaKey(bookId))
  if (!stored) return reply({ error: 'Not found' }, 404, request)
  const meta = pairedWithModern(stored)
  return reply({ book: meta.book, entry: meta.entry }, 200, request, 'public, max-age=60')
}

async function serveCover(request: Request, bucket: R2Bucket, bookId: string): Promise<Response> {
  const object = await bucket.get(coverKey(bookId))
  if (!object) return reply({ error: 'Not found' }, 404, request)
  return new Response(object.body, { status: 200, headers: headers(request, { 'Content-Type': object.httpMetadata?.contentType || 'image/jpeg', 'Cache-Control': 'public, max-age=86400' }) })
}

async function prepare(request: Request, env: PublicBooksEnv, bucket: R2Bucket, user: VerifiedUser, deps: PublicBooksDeps): Promise<Response> {
  const body = await readCappedText(request, 4096)
  let workId = ''
  try { workId = String((JSON.parse(body || '{}') as { workId?: unknown }).workId ?? '') } catch { /* below */ }
  if (!WORK_ID.test(workId)) return reply({ error: 'bad_request' }, 400, request)
  const bookId = publicBookId(workId)!
  const existing = await readJson<StoredMeta>(bucket, metaKey(bookId))
  if (existing) return reply({ status: 'exists', bookId, book: existing.book, entry: existing.entry }, 200, request)
  let work: CatalogueWork | null
  try { work = await lookupCatalogueWork(env.ASSETS, new URL(request.url).origin, workId) } catch { return reply({ error: 'catalogue_unavailable' }, 503, request) }
  if (!work) return reply({ error: 'not_found' }, 404, request)
  if (!importableWork(work)) return reply({ error: 'not_importable' }, 422, request)
  // A staged download of this work (a conversion still to come) is reused.
  if (await bucket.head(stagingKey(bookId))) return reply({ status: 'convert', bookId, source: `/api/public-books/import/${bookId}/source` }, 200, request)
  // The daily limits are checked (and counted) before anything is downloaded, so they still stop
  // abuse; an add that downloads nothing gives its counts back, so a library being down never
  // spends a reader's allowance (Anders, 2026-11-26). The per-minute rate limit still applies.
  const accountDay = `public-book-day:${user.id}`
  const allDay = 'public-book-day:all'
  const uncount = async (keys: string[]) => { for (const key of keys) await deps.uncountDaily?.(key).catch(() => {}) }
  if (!await deps.countDaily(accountDay, IMPORTS_PER_DAY)) return reply({ error: 'daily_limit', limit: IMPORTS_PER_DAY }, 429, request)
  if (!await deps.countDaily(allDay, IMPORTS_PER_DAY_ALL)) { await uncount([accountDay]); return reply({ error: 'daily_limit' }, 429, request) }
  if (!await deps.acquireLock(bookId)) { await uncount([accountDay, allDay]); return reply({ error: 'in_progress' }, 409, request) }
  let bytes: Uint8Array
  let edition: ImportEdition
  try {
    ({ bytes, edition } = await downloadWork(work, deps.fetchSource))
  } catch (error) {
    const failure = error instanceof ImportError ? error : new ImportError(502, 'source_unavailable')
    await uncount([accountDay, allDay])
    await deps.releaseLock?.(bookId).catch(() => {})
    const source = failure.code === 'source_down' && failure.source ? { source: sourceName(failure.source) } : {}
    return reply({ error: failure.code, ...source }, failure.status, request)
  }
  await bucket.put(stagingKey(bookId), bytes, {
    httpMetadata: { contentType: 'application/epub+zip' },
    // The library the text came from, so the book credits that one (not the catalogue's first edition).
    customMetadata: { workId, sha256: await sha256Hex(bytes), fetchedAt: (deps.now?.() ?? new Date()).toISOString(), source: edition.source, sourceUrl: edition.sourceUrl || '', licence: edition.licence || '' },
  })
  return reply({ status: 'convert', bookId, source: `/api/public-books/import/${bookId}/source` }, 200, request)
}

async function staged(request: Request, bucket: R2Bucket, bookId: string): Promise<Response> {
  const object = await bucket.get(stagingKey(bookId))
  if (!object) return reply({ error: 'not_prepared' }, 409, request)
  return new Response(object.body, { status: 200, headers: headers(request, { 'Content-Type': 'application/epub+zip', 'Content-Length': String(object.size) }) })
}

async function commit(request: Request, env: PublicBooksEnv, bucket: R2Bucket, bookId: string, deps: PublicBooksDeps, ctxWaitUntil?: (p: Promise<unknown>) => void): Promise<Response> {
  const existing = await readJson<StoredMeta>(bucket, metaKey(bookId))
  if (existing) return reply({ status: 'exists', bookId, book: existing.book, entry: existing.entry }, 200, request)
  const stagedObject = await bucket.get(stagingKey(bookId))
  if (!stagedObject) return reply({ error: 'not_prepared' }, 409, request)
  const workId = stagedObject.customMetadata?.workId || ''
  const sourceBytes = new Uint8Array(await new Response(stagedObject.body).arrayBuffer())
  if (publicBookId(workId) !== bookId) return reply({ error: 'not_prepared' }, 409, request)
  const text = await readCappedText(request, MAX_COMMIT_BYTES)
  if (text === null) return reply({ error: 'too_large', maxBytes: MAX_COMMIT_BYTES }, 413, request)
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { return reply({ error: 'bad_request' }, 400, request) }
  const chapters = parseChapters(parsed)
  if (!chapters) return reply({ error: 'bad_edition' }, 422, request)
  let source: string
  try { source = await epubSourceLetters(sourceBytes) } catch { return reply({ error: 'not_epub' }, 422, request) }
  const checked = verifyEditionAgainstSource(chapters, source)
  if (!checked) return reply({ error: 'edition_mismatch' }, 422, request)
  let work: CatalogueWork | null
  try { work = await lookupCatalogueWork(env.ASSETS, new URL(request.url).origin, workId) } catch { return reply({ error: 'catalogue_unavailable' }, 503, request) }
  if (!work || !importableWork(work)) return reply({ error: 'not_importable' }, 422, request)
  const chooser = deps.chooser !== undefined ? deps.chooser : env.PUBLIC_BOOK_AI_CLASSIFY === '1' && env.ANTHROPIC_API_KEY ? anthropicShelfChooser(env.ANTHROPIC_API_KEY) : null
  const classification = await classifyWork(work, chooser)
  const addedAt = (deps.now?.() ?? new Date()).toISOString()
  const index = await readJson<{ books?: unknown[] }>(bucket, INDEX_KEY)
  // Titles were checked as the EPUB writes them; they are published in house style
  // ("CHAPTER I—M. MYRIEL" -> "Chapter 1 — M. Myriel", public/lab/chapter-title.js), read
  // together so a heading's shared boilerplate is left out. The book's printed contents
  // ("CONTENTS / PAGE / Of Providence 1 …") is not published: the converter leaves it out,
  // and an older converter's upload is held to the same rule (public/lab/printed-contents.js).
  const verified = { ...checked, chapters: normalizeChapterTitles(dropPrintedContents(checked.chapters), { language: publicEditionKey(work).slice('original-'.length) }) }
  const { book, entry, editionKey } = publicRecords({ bookId, work: stagedWork(work, stagedObject.customMetadata), chapters: verified.chapters, classification, addedAt, catalogueIndex: 100_000 + (index?.books?.length ?? 0) })
  // Its readable link, from the catalogue title as added; a book without one is still read by its id (the backfill gives it one).
  try { entry.slug = await reservePublicBookSlug(bucket, { id: bookId, title: book.title, author: book.author }) } catch { /* /read/<id> still opens it */ }
  const editionData = { chapters: verified.chapters, ...(publicCollection(work, verified.chapters) ? { collection: true } : {}), ...(publicSpeakers(verified.chapters) ? { speakers: true } : {}) }
  await bucket.put(editionObjectKey(bookId, editionKey), JSON.stringify(editionData), { httpMetadata: { contentType: 'application/json' } })
  const meta: StoredMeta = { version: 1, book, entry, editionKey, sha256: stagedObject.customMetadata?.sha256 || '', classification, verification: { checked: verified.checkedParagraphs, removed: verified.removedParagraphs, renamed: verified.renamedChapters } }
  await bucket.put(metaKey(bookId), JSON.stringify(meta), { httpMetadata: { contentType: 'application/json' } })
  await upsertIndexEntry(bucket, entry)
  await bucket.delete(stagingKey(bookId))
  if (env.PUBLIC_BOOK_PAINTED_COVERS === '1' && env.XAI_API_KEY) {
    await queueCoverJob(bucket, { bookId, title: book.title, author: book.author, year: classification.year })
    ctxWaitUntil?.(runPublicCoverJobs(env, { limit: 1, fetchImpl: deps.coverFetch }).catch(() => {}))
  }
  return reply({ status: 'imported', bookId, book, entry }, 201, request)
}

/** Per-run limit for cover jobs (and for the backfill that queues them). */
export const COVER_RUN_LIMIT = 5
/** A dark neutral spine for a painting whose edge could not be read (it suits any of the series' paintings). */
export const PAINTED_SPINE_FALLBACK = '#26241f'

/**
 * Paint queued covers (switch and key required). Stores the bytes and points the
 * book at them, with the painting's spine tone. With `backfill`, first queues a
 * job for added books that have neither a painting nor a job (books added while
 * the switch was off). `budgetMs` stops starting new paintings after that long.
 */
export async function runPublicCoverJobs(
  env: PublicBooksEnv,
  options: { limit: number; fetchImpl?: CoverFetch; backfill?: boolean; budgetMs?: number; now?: () => number; spineTone?: (bytes: Uint8Array) => Promise<string | null> },
): Promise<{ painted: number; failed: number; queued: string[] } | null> {
  const bucket = bucketOf(env)
  if (env.PUBLIC_BOOK_PAINTED_COVERS !== '1' || !env.XAI_API_KEY || !bucket) return null
  const now = options.now ?? Date.now
  const deadline = options.budgetMs !== undefined ? now() + options.budgetMs : undefined
  const spineTone = options.spineTone ?? paintingSpineTone
  /** Points the book at its stored painting, with the painting's spine tone. */
  const link = async (bookId: string, bytes: Uint8Array) => {
    const src = `/api/public-books/${bookId}/cover`
    const spine = (await spineTone(bytes).catch(() => null)) ?? PAINTED_SPINE_FALLBACK
    // Conditional, like the Modern English grant's own meta update, so neither drops the other's change.
    for (let attempt = 0; attempt < 5; attempt++) {
      const object = await bucket.get(metaKey(bookId))
      if (!object) return
      const meta = JSON.parse(await new Response(object.body).text()) as StoredMeta
      meta.entry = { ...meta.entry, art: { src, srcSet: `${src} 1x` }, cover: { ...meta.entry.cover, background: spine, spine } }
      meta.book = { ...meta.book, coverColor: spine }
      const put = await bucket.put(metaKey(bookId), JSON.stringify(meta), { httpMetadata: { contentType: 'application/json' }, onlyIf: { etagMatches: object.etag } })
      if (put) { await upsertIndexEntry(bucket, meta.entry); return }
    }
    throw new Error('meta update contended')
  }
  let queued: string[] = []
  if (options.backfill) {
    const index = await readJson<{ books?: PublicCatalogueEntry[] }>(bucket, INDEX_KEY)
    const books = (index?.books ?? []).map(entry => ({ id: entry.id, title: entry.title, author: entry.author, year: entry.year ?? null, art: entry.art }))
    queued = await backfillCoverJobs(bucket, books, {
      limit: options.limit,
      isAdded: isPublicBookId,
      now: new Date(now()),
      relink: async bookId => {
        const stored = await bucket.get(coverKey(bookId))
        if (stored) await link(bookId, new Uint8Array(await new Response(stored.body).arrayBuffer()))
      },
    })
  }
  const result = await processCoverJobs(bucket, {
    apiKey: env.XAI_API_KEY,
    limit: options.limit,
    fetchImpl: options.fetchImpl,
    now,
    deadline,
    onPainted: async (bookId, bytes) => {
      await bucket.put(coverKey(bookId), bytes, { httpMetadata: { contentType: coverContentType(bytes) } })
      await link(bookId, bytes)
    },
  })
  return { ...result, queued }
}

// ===== Readable links: the backfill (Anders, 9 Dec 2026) =====

export type SlugBackfillRow = Omit<PublicBookSlugPlan, 'status'> & { status: PublicBookSlugPlan['status'] | 'assigned' | 'failed' }
export interface SlugBackfillResult { apply: boolean; books: SlugBackfillRow[] }

/** Gives one added book its slug, unless it has one: pointer first, then its record (conditional), then the index. */
async function assignSlug(bucket: R2Bucket, bookId: string): Promise<SlugBackfillRow> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const object = await bucket.get(metaKey(bookId))
    if (!object) return { id: bookId, title: '', slug: null, status: 'failed' }
    const meta = JSON.parse(await new Response(object.body).text()) as StoredMeta
    const row = { id: bookId, title: meta.entry.title }
    // Set before (an import, or an earlier run): never changed; the index is brought in line.
    if (usablePublicBookSlug(meta.entry.slug)) { await upsertIndexEntry(bucket, meta.entry); return { ...row, slug: meta.entry.slug, status: 'kept' } }
    const slug = await reservePublicBookSlug(bucket, { id: bookId, title: meta.entry.title, author: meta.entry.author })
    meta.entry = { ...meta.entry, slug }
    const put = await bucket.put(metaKey(bookId), JSON.stringify(meta), { httpMetadata: { contentType: 'application/json' }, onlyIf: { etagMatches: object.etag } })
    if (put) { await upsertIndexEntry(bucket, meta.entry); return { ...row, slug, status: 'assigned' } }
  }
  throw new Error('meta update contended')
}

/**
 * Gives every added book without a slug its readable link, oldest first (the earlier book keeps
 * the plain title). `apply: false` is the dry run: it writes nothing and answers what a run would
 * do. Safe to run twice: a book with a slug keeps it, a run cut short takes its own pointers up
 * again, and every record write is conditional, so a concurrent import or cover update is kept.
 */
export async function backfillPublicBookSlugs(bucket: R2Bucket, options: { apply: boolean }): Promise<SlugBackfillResult> {
  const index = await readJson<{ books?: PublicCatalogueEntry[] }>(bucket, INDEX_KEY)
  const taken: Array<[string, string]> = [...REGISTRY_SLUGS].map(slug => [slug, ''])
  for (const [slug, bookId] of await listSlugPointers(bucket)) taken.push([slug, bookId])
  const plan = planPublicBookSlugs(index?.books ?? [], taken)
  if (!options.apply) return { apply: false, books: plan }
  const books: SlugBackfillRow[] = []
  for (const row of plan) {
    if (row.status === 'kept') { books.push(row); continue }
    books.push(await assignSlug(bucket, row.id).catch((): SlugBackfillRow => ({ ...row, slug: null, status: 'failed' })))
  }
  return { apply: true, books }
}

/** POST /api/admin/public-book-slugs { apply?: true }: the backfill, site admins only; a dry run unless `apply` is true. */
export async function handleAdminPublicBookSlugs(request: Request, env: PublicBooksEnv, verifySiteAdmin: (env: PublicBooksEnv, request: Request) => Promise<boolean>): Promise<Response> {
  if (request.method !== 'POST') return reply({ error: 'Method not allowed' }, 405, request)
  if (!await verifySiteAdmin(env, request).catch(() => false)) return reply({ error: 'Forbidden' }, 403, request)
  const bucket = bucketOf(env)
  if (!bucket) return reply({ error: 'Not configured' }, 503, request)
  let apply = false
  try { apply = (JSON.parse((await readCappedText(request, 1024)) || '{}') as { apply?: unknown }).apply === true } catch { return reply({ error: 'bad_request' }, 400, request) }
  return reply(await backfillPublicBookSlugs(bucket, { apply }), 200, request)
}

/** `/data/editions/pd-…-original-xx.json`: an added book's edition, served like a registry edition. */
export async function handlePublicEditionData(request: Request, env: PublicBooksEnv): Promise<Response | null> {
  const match = new URL(request.url).pathname.match(/^\/data\/editions\/(pd-[a-z0-9-]+?)-(original-[a-z]{2}|modern-en)\.json$/)
  if (!match || !isPublicBookId(match[1])) return null
  if (match[2] === 'modern-en') return serveModernEdition(request, env as ModernEnv, match[1])
  const bucket = bucketOf(env)
  if (!bucket) return reply({ error: 'Not configured' }, 503, request)
  const object = await bucket.get(editionObjectKey(match[1], match[2]))
  if (!object) return reply({ error: 'Not found' }, 404, request)
  return new Response(object.body, { status: 200, headers: headers(request, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300' }) })
}

/**
 * The asset binding as the Worker's own book routes see it: an added book's
 * edition (`/data/editions/pd-…`) comes from R2 through
 * handlePublicEditionData, exactly as the reader loads it; everything else
 * from the static assets. `env.ASSETS.fetch` alone never reaches a Worker
 * route, so server-side readers of book text (Primer and chapter notes,
 * Recap, Catch me up, Prepare, the companion's read_chapter / find_in_book)
 * take their binding from here, or an added book has no text for them.
 */
export function bookAssets(env: Pick<PublicBooksEnv, 'PUBLIC_BOOKS' | 'AUDIO_BUCKET'> & { ASSETS?: PublicBooksEnv['ASSETS'] }): PublicBooksEnv['ASSETS'] {
  return {
    fetch: async (request: Request) => {
      if (new URL(request.url).pathname.startsWith('/data/editions/pd-')) {
        const edition = await handlePublicEditionData(new Request(request.url), env as PublicBooksEnv)
        if (edition) return edition
      }
      if (!env.ASSETS) return new Response('Not found', { status: 404 })
      return env.ASSETS.fetch(request)
    },
  }
}

type EditionChapter = { number: number; title: string; paragraphs: string[] }

/** A chapter of an edition file by number, as narration has always picked it (the n-th entry if no number matches). */
export function editionChapter<T extends { number?: number }>(chapters: T[] | undefined, chapterNumber: number): T | null {
  if (!Array.isArray(chapters)) return null
  return chapters.find(item => item.number === chapterNumber) ?? chapters[chapterNumber - 1] ?? null
}

/**
 * One chapter of an added book, read from the same objects
 * handlePublicEditionData serves, so narration's paragraphs and their indices
 * are the reader's. `modernPending`: a Modern English chapter still served in
 * its original text. Null for anything the data route would not serve.
 */
export async function publicEditionChapter(env: Pick<PublicBooksEnv, 'PUBLIC_BOOKS' | 'AUDIO_BUCKET'>, bookId: string, editionKey: string, chapterNumber: number, now?: number): Promise<(EditionChapter & { modernPending: boolean }) | null> {
  if (!isPublicBookId(bookId)) return null
  if (editionKey === 'modern-en') {
    const chapter = await modernEditionChapter(env, bookId, chapterNumber, now)
    return chapter ? { number: chapter.number, title: chapter.title, paragraphs: chapter.paragraphs, modernPending: chapter.pending } : null
  }
  if (!/^original-[a-z]{2}$/.test(editionKey)) return null
  const bucket = bucketOf(env)
  if (!bucket) return null
  const edition = await readJson<{ chapters?: EditionChapter[] }>(bucket, editionObjectKey(bookId, editionKey))
  const chapter = editionChapter(edition?.chapters, chapterNumber)
  return chapter ? { ...chapter, modernPending: false } : null
}

export async function handlePublicBooks(request: Request, env: PublicBooksEnv, deps: PublicBooksDeps): Promise<Response> {
  const path = new URL(request.url).pathname.slice('/api/public-books'.length).replace(/\/$/, '')
  const bucket = bucketOf(env)
  if (!bucket) return reply({ error: 'Not configured' }, 503, request)
  const parts = path.split('/').filter(Boolean)

  if (request.method === 'GET' && parts.length === 0) return serveIndex(request, bucket)
  if (request.method === 'GET' && parts.length === 1 && isPublicBookId(parts[0])) return serveBook(request, bucket, parts[0])
  if (request.method === 'GET' && parts.length === 2 && parts[1] === 'cover' && isPublicBookId(parts[0])) return serveCover(request, bucket, parts[0])
  if (parts.length >= 2 && parts[1] === 'modern-en' && isPublicBookId(parts[0])) {
    return handleModernEdition(request, env as ModernEnv, parts[0], parts.slice(2), {
      verifyUser: deps.verifyUser, checkRateLimit: deps.checkRateLimit, waitUntil: deps.waitUntil, premiumAccess: deps.premiumAccess, ...deps.modern,
    })
  }
  if (parts[0] !== 'import') return reply({ error: 'Not found' }, 404, request)

  const isPrepare = parts.length === 1 && request.method === 'POST'
  const isSource = parts.length === 3 && parts[2] === 'source' && request.method === 'GET' && isPublicBookId(parts[1])
  const isCommit = parts.length === 3 && parts[2] === 'commit' && request.method === 'POST' && isPublicBookId(parts[1])
  const isAccess = parts.length === 2 && parts[1] === 'access' && request.method === 'GET'
  if (!isPrepare && !isSource && !isCommit && !isAccess) return reply({ error: 'Not found' }, 404, request)
  const user = await deps.verifyUser(request)
  if (!user || !isValidUUID(user.id)) return reply({ error: 'Unauthorized' }, 401, request)
  if (!await deps.checkRateLimit(`public-books:${user.id}`, undefined, REQUESTS_PER_MINUTE)) return reply({ error: 'rate_limited' }, 429, request)
  // Adding books is Premium (or the 30-day trial): checked before any count, lock or download.
  const premium = await deps.premiumAccess(user.id).catch(() => null)
  if (isAccess) return premium === null ? reply({ error: 'unavailable' }, 503, request) : reply({ canAdd: premium }, 200, request)
  if (premium === null) return reply({ error: 'unavailable' }, 503, request)
  if (!premium) return reply({ error: PREMIUM_REQUIRED }, 402, request)
  if (isPrepare) return prepare(request, env, bucket, user, deps)
  if (isSource) return staged(request, bucket, parts[1])
  return commit(request, env, bucket, parts[1], deps, deps.waitUntil)
}
