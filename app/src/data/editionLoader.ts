import { isNativeCapacitor } from '../utils/nativePlatform'
import type { Chapter, EditionData, EditionKey } from '../types'
import { apiUrl } from '../utils/apiUrl'
import { perfMark, perfMeasure } from '../utils/perf'
import { CHAPTER_SHARDED_EDITION_IDS } from './editionShardRegistry'
import { editionPatchesPath, editionShardManifestUrl, editionShardUrl, editionWholeUrl } from './editionUrls'
import { editionBuildVersion, editionVersionsNow, editionVersionsReady } from './editionVersions'
import { chapterFileOf, chapterFromFile, isChapterManifestFormat, legacyChapterFile } from './chapterPacks'

const cache = new Map<string, EditionData>()
const inFlight = new Map<string, Promise<EditionData>>()
const manifestCache = new Map<string, ChapterShardManifest>()
/** A chapter shard's text and the structure that travels beside it (kinds, links, figures). */
type ChapterShard = Pick<Chapter, 'paragraphs' | 'kinds' | 'links' | 'figures'>
const chapterShardCache = new Map<string, ChapterShard>()
/**
 * Chapter files in flight or fetched. A pack holds several chapters, so one
 * request serves the reading window and the page turns after it. Bounded;
 * the chapters taken from them stay in chapterShardCache.
 */
const chapterFileCache = new Map<string, Promise<unknown>>()
const CHAPTER_FILE_CACHE_LIMIT = 24

function chapterShardOf(chapter: { paragraphs: string[]; kinds?: unknown; links?: unknown; figures?: unknown }): ChapterShard {
  const shard: ChapterShard = { paragraphs: chapter.paragraphs }
  if (Array.isArray(chapter.kinds)) shard.kinds = chapter.kinds as Chapter['kinds']
  if (Array.isArray(chapter.links)) shard.links = chapter.links as Chapter['links']
  if (Array.isArray(chapter.figures)) shard.figures = chapter.figures as Chapter['figures']
  return shard
}
const PATCH_WAIT_MS = 350
let nativeWholeEditions: Promise<Set<string>> | null = null
async function hasNativeWholeCopy(bookId: string, editionKey: EditionKey): Promise<boolean> {
  if (!isNativeCapacitor()) return false
  // Generated only after every retained whole-book paragraph matches its shards.
  // An absent manifest preserves the previous loader behavior.
  nativeWholeEditions ??= fetch('/native-edition-storage.json').then(async response => {
    if (!response.ok) return new Set<string>()
    const value = await response.json()
    return new Set<string>(Array.isArray(value.wholeEditions) ? value.wholeEditions.filter((id: unknown) => typeof id === 'string') : [])
  }).catch(() => new Set<string>())
  return (await nativeWholeEditions).has(bookId + '-' + editionKey)
}

interface EditionPatch {
  chapter_number: number
  paragraph_index: number
  patched_text: string
}

interface ChapterShardManifest {
  /** v1 names each chapter's own file (`path`); v2 the pack that holds it (`pack`, src/data/chapterPacks.ts). */
  format: 'tinct-edition-chapters-v1' | 'tinct-edition-chapters-v2'
  bookId: string
  editionKey: EditionKey
  chapters: Array<{
    number: number
    title: string
    section?: string
    path?: string
    pack?: string
    paragraphCount?: number
    /** Recorded by scripts/split-edition-chapters.cjs since 14 Oct 2026; older manifests omit it. */
    wordCount?: number
  }>
  sections?: EditionData['sections']
}

const CHAPTER_SHARDED_EDITIONS = new Set<string>(CHAPTER_SHARDED_EDITION_IDS)

/** Supported post-install books use the same manifest/window loader. */
export function registerNativeChapterShards(ids: string[]): void {
  for (const id of ids) if (/^[a-z0-9-]+$/.test(id)) CHAPTER_SHARDED_EDITIONS.add(id)
}

export function chapterShardedEditionsEnabled(): boolean {
  if (import.meta.env.VITE_CHAPTER_SHARDED_EDITIONS === 'true') return true
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem('tinct:chapter-sharded-full-editions') === '1'
  } catch {
    return false
  }
}

export function isChapterShardedEdition(bookId: string, editionKey: EditionKey): boolean {
  return CHAPTER_SHARDED_EDITIONS.has(`${bookId}-${editionKey}`)
}

/**
 * The address of a whole-book file: under its content tag once the build's map
 * has arrived (editionVersions.ts), else the build version. The loaders below
 * wait for the map first, so they ask for the address the head script preloaded.
 */
export function editionDataUrl(bookId: string, editionKey: EditionKey): string {
  return editionWholeUrl(bookId, editionKey, editionBuildVersion(), editionVersionsNow())
}

export function editionChapterShardManifestUrl(bookId: string, editionKey: EditionKey): string {
  return editionShardManifestUrl(bookId, editionKey, editionBuildVersion(), editionVersionsNow())
}

/**
 * Each chapter manifest's pack tags (`fileVersions`, scripts/chapter-packs.ts),
 * by edition, kept from the manifests read: a chapter file is asked for under
 * its own content tag. A file a manifest does not tag keeps the build version.
 */
const manifestFileVersions = new Map<string, unknown>()

/** Keep the pack tags of a manifest another loader read itself (the Bible's, labSource.ts). */
export function noteEditionManifest(bookId: string, editionKey: string, manifest: unknown): void {
  const versions = (manifest as { fileVersions?: unknown } | null)?.fileVersions
  if (versions && typeof versions === 'object') manifestFileVersions.set(`${bookId}-${editionKey}`, manifest)
}

function chapterShardWindowEnabled(bookId: string, editionKey: EditionKey): boolean {
  if (!isChapterShardedEdition(bookId, editionKey)) return false
  if (typeof window === 'undefined') return true
  try {
    return localStorage.getItem('tinct:chapter-sharded-editions') !== '0'
  } catch {
    return true
  }
}

export function isEditionWindowed(data: EditionData | null | undefined): boolean {
  return data?.windowed?.complete === false
}

/**
 * The new reader never asks for live text corrections: they were retired on 18 Nov 2026 and the route answers an empty
 * list, so the request only cost every edition load a wait of up to PATCH_WAIT_MS (speed pass, 10 Dec 2026). The old
 * reader is frozen (10 Dec 2026) and keeps its request exactly. The switch is read from the page (`data-new-reader` on
 * <html>, set by the head script and main.tsx before the first render).
 */
function editionPatchesSkipped(): boolean {
  try {
    return typeof document !== 'undefined' && document.documentElement.getAttribute('data-new-reader') === '1'
  } catch {
    return false
  }
}

async function fetchEditionPatches(bookId: string, editionKey: EditionKey): Promise<EditionPatch[]> {
  // A downloaded edition is a verified revision; do not mix live paragraph
  // patches into its pinned text and annotation coordinates.
  if (isNativeCapacitor()) return []
  try {
    const res = await fetch(apiUrl(editionPatchesPath(bookId, editionKey)))
    if (!res.ok) return []
    return await res.json() as EditionPatch[]
  } catch {
    return [] // never break reading if patches fail
  }
}

/**
 * Validate that loaded edition data is structurally sound. Returns true
 * only when there is at least one chapter with at least one paragraph —
 * matching what the rest of the app needs to render anything useful.
 *
 * The chapters===0 case has been a real source of silent corruption
 * (poisoned service-worker cache, mid-flight load, partial save). We
 * treat it as a hard failure so the loader can self-heal or surface it.
 */
function isEditionValid(data: unknown): data is EditionData {
  if (!data || typeof data !== 'object') return false
  const d = data as { chapters?: unknown }
  if (!Array.isArray(d.chapters)) return false
  if (d.chapters.length === 0) return false
  if (!d.chapters.some(ch => {
    const paragraphs = (ch as { paragraphs?: unknown } | undefined)?.paragraphs
    return Array.isArray(paragraphs) && paragraphs.length > 0
  })) return false
  return true
}

function isChapterShardManifest(data: unknown, bookId: string, editionKey: EditionKey): data is ChapterShardManifest {
  if (!data || typeof data !== 'object') return false
  const d = data as Partial<ChapterShardManifest>
  return (
    isChapterManifestFormat(d.format) &&
    d.bookId === bookId &&
    d.editionKey === editionKey &&
    Array.isArray(d.chapters) &&
    d.chapters.length > 0 &&
    d.chapters.every(ch => (
      ch &&
      typeof ch.number === 'number' &&
      typeof ch.title === 'string' &&
      (typeof ch.path === 'string' || typeof ch.pack === 'string')
    ))
  )
}

async function fetchJson(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(url, init)
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return response.json()
}

async function loadChapterShardManifest(
  bookId: string,
  editionKey: EditionKey,
  opts: { bypassCache?: boolean } = {},
): Promise<ChapterShardManifest> {
  const cacheKey = `${bookId}-${editionKey}`
  if (!opts.bypassCache && manifestCache.has(cacheKey)) {
    return manifestCache.get(cacheKey)!
  }
  // The build's map, awaited only while it is still on its way: once known, the request starts in this same turn.
  const ready = opts.bypassCache ? null : editionVersionsReady()
  const versions = ready instanceof Promise ? await ready : ready
  const manifestUrl = opts.bypassCache
    ? `/data/editions-chapters/${bookId}-${editionKey}/manifest.json?fresh=1`
    : editionShardManifestUrl(bookId, editionKey, editionBuildVersion(), versions)
  const fetchInit: RequestInit = opts.bypassCache ? { cache: 'no-store' } : {}
  const manifestData = await fetchJson(manifestUrl, fetchInit)
  if (!isChapterShardManifest(manifestData, bookId, editionKey)) {
    throw new Error(`Edition ${bookId}-${editionKey} chapter manifest is malformed`)
  }
  if (!opts.bypassCache) {
    manifestCache.set(cacheKey, manifestData)
  }
  noteEditionManifest(bookId, editionKey, manifestData)
  return manifestData
}

async function loadChapterShard(
  bookId: string,
  editionKey: EditionKey,
  entry: ChapterShardManifest['chapters'][number],
  opts: { bypassCache?: boolean } = {},
): Promise<ChapterShard> {
  const cacheKey = `${bookId}-${editionKey}-ch${entry.number}`
  if (!opts.bypassCache && chapterShardCache.has(cacheKey)) {
    return chapterShardCache.get(cacheKey)!
  }
  const shard = chapterShardOf(await readChapterEntry(bookId, editionKey, entry, !!opts.bypassCache))
  if (!opts.bypassCache) {
    chapterShardCache.set(cacheKey, shard)
  }
  return shard
}

/**
 * One chapter file (a pack or a v1 chapter file), fetched once for every
 * chapter it holds. A failed fetch is forgotten, so the next read asks again.
 */
function fetchChapterFile(bookId: string, editionKey: string, file: string, bypassCache: boolean): Promise<unknown> {
  if (bypassCache) return fetchJson(`/data/editions-chapters/${bookId}-${editionKey}/${file}?fresh=1`, { cache: 'no-store' })
  const key = `${bookId}-${editionKey}/${file}`
  const cached = chapterFileCache.get(key)
  if (cached) {
    // Most recently used last.
    chapterFileCache.delete(key)
    chapterFileCache.set(key, cached)
    return cached
  }
  const pending = fetchJson(editionShardUrl(bookId, editionKey, file, editionBuildVersion(), manifestFileVersions.get(`${bookId}-${editionKey}`)), {})
  chapterFileCache.set(key, pending)
  pending.catch(() => { if (chapterFileCache.get(key) === pending) chapterFileCache.delete(key) })
  while (chapterFileCache.size > CHAPTER_FILE_CACHE_LIMIT) {
    chapterFileCache.delete(chapterFileCache.keys().next().value as string)
  }
  return pending
}

type ChapterShardData = { paragraphs: string[]; kinds?: unknown; links?: unknown; figures?: unknown }

function isChapterShardData(value: unknown): value is ChapterShardData {
  return !!value && typeof value === 'object' && Array.isArray((value as { paragraphs?: unknown }).paragraphs)
}

/**
 * A chapter's text from the file its manifest names. A pack that cannot be
 * read falls back to the chapter's own v1 file: a reader who saved the book
 * offline before packs existed keeps those in the service worker's cache,
 * and an interrupted re-save can leave the new manifest before every pack.
 */
async function readChapterEntry(
  bookId: string,
  editionKey: string,
  entry: { number: number; path?: string; pack?: string },
  bypassCache: boolean,
): Promise<ChapterShardData> {
  const file = chapterFileOf(entry)
  const malformed = new Error(`Edition ${bookId}-${editionKey} chapter ${entry.number} is malformed`)
  try {
    const chapter = chapterFromFile(await fetchChapterFile(bookId, editionKey, file, bypassCache), entry.number)
    if (isChapterShardData(chapter)) return chapter
    throw malformed
  } catch (err) {
    const legacy = legacyChapterFile(entry.number)
    if (file === legacy) throw err
    const chapter = chapterFromFile(await fetchChapterFile(bookId, editionKey, legacy, bypassCache).catch(() => null), entry.number)
    if (isChapterShardData(chapter)) return chapter
    throw err
  }
}

/**
 * One chapter's file contents for a manifest entry of this edition, for
 * loaders that read the manifest themselves (the Bible's, labSource.ts).
 * Shares the pack cache with the window loader. Throws when it cannot be read.
 */
export function readEditionChapterEntry(
  bookId: string,
  editionKey: string,
  entry: { number: number; path?: string; pack?: string },
): Promise<ChapterShardData> {
  return readChapterEntry(bookId, editionKey, entry, false)
}

async function loadChapterShardedEdition(
  bookId: string,
  editionKey: EditionKey,
  opts: { bypassCache?: boolean } = {},
): Promise<EditionData> {
  const manifestData = await loadChapterShardManifest(bookId, editionKey, opts)
  const chapters = await Promise.all(manifestData.chapters.map(async (entry) => ({
    number: entry.number,
    title: entry.title,
    section: entry.section,
    paragraphCount: entry.paragraphCount,
    ...await loadChapterShard(bookId, editionKey, entry, opts),
  })))
  return {
    chapters,
    sections: manifestData.sections,
  }
}

export async function loadEditionWindow(
  bookId: string,
  editionKey: EditionKey,
  centerChapter: number,
  opts: { bypassCache?: boolean } = {},
): Promise<EditionData> {
  const cacheKey = `${bookId}-${editionKey}`
  if (await hasNativeWholeCopy(bookId, editionKey) || !chapterShardWindowEnabled(bookId, editionKey)) {
    return loadEdition(bookId, editionKey, opts)
  }

  // Patches travel beside the text. Requested only once the chapters had
  // arrived, their bounded wait (PATCH_WAIT_MS) was added to every window load.
  const patchesPromise = editionPatchesSkipped() ? null : fetchEditionPatches(bookId, editionKey)
  try {
    const manifestData = await loadChapterShardManifest(bookId, editionKey, opts)
    const requested = new Set([centerChapter - 1, centerChapter, centerChapter + 1])
    const entriesByNumber = new Map(manifestData.chapters.map(entry => [entry.number, entry]))
    const loadedChapters = [...requested]
      .filter(chapterNumber => entriesByNumber.has(chapterNumber))
      .sort((a, b) => a - b)

    if (loadedChapters.length === 0) {
      return loadEdition(bookId, editionKey, { ...opts, forceWholeBook: true })
    }

    const paragraphsByChapter = new Map<number, ChapterShard>()
    await Promise.all(loadedChapters.map(async (chapterNumber) => {
      const entry = entriesByNumber.get(chapterNumber)!
      paragraphsByChapter.set(chapterNumber, await loadChapterShard(bookId, editionKey, entry, opts))
    }))

    const data: EditionData = {
      chapters: manifestData.chapters.map(entry => ({
        number: entry.number,
        title: entry.title,
        section: entry.section,
        paragraphCount: entry.paragraphCount,
        ...(typeof entry.wordCount === 'number' ? { wordCount: entry.wordCount } : {}),
        ...(paragraphsByChapter.get(entry.number) ?? { paragraphs: [] }),
      })),
      sections: manifestData.sections,
      windowed: {
        complete: false,
        centerChapter,
        loadedChapters,
      },
    }

    if (!isEditionValid(data)) {
      throw new Error(`Edition ${cacheKey} chapter window is malformed`)
    }

    return applyEditionPatches(cacheKey, data, patchesPromise, false)
  } catch (err) {
    if (opts.bypassCache) throw err
    console.warn(`[editionLoader] Chapter-window load failed for ${cacheKey}, falling back to whole-book JSON`, err)
    return loadEdition(bookId, editionKey, { ...opts, forceWholeBook: true })
  }
}

/**
 * Lazy-load an edition's data.
 *
 * - In-memory cache for instant switching across the session.
 * - If the cached or fetched payload fails the integrity check, we retry
 *   exactly once with a service-worker-bypass query (`?fresh=1`). This
 *   self-heals the common failure mode where a poisoned SW cache returns
 *   a partial or empty payload that the user can otherwise never escape
 *   from. If the fresh fetch ALSO fails the check, we throw — callers
 *   are expected to surface this to the UI rather than render an empty
 *   reader.
 */
export async function loadEdition(
  bookId: string,
  editionKey: EditionKey,
  opts: { bypassCache?: boolean; forceWholeBook?: boolean } = {},
): Promise<EditionData> {
  const cacheKey = `${bookId}-${editionKey}`

  if (!opts.bypassCache && cache.has(cacheKey)) {
    return cache.get(cacheKey)!
  }

  if (!opts.bypassCache && inFlight.has(cacheKey)) {
    return inFlight.get(cacheKey)!
  }

  const pending = loadEditionUncached(bookId, editionKey, opts)
  if (!opts.bypassCache) {
    inFlight.set(cacheKey, pending)
    pending.then(
      () => inFlight.delete(cacheKey),
      () => inFlight.delete(cacheKey),
    )
  }
  return pending
}

async function loadEditionUncached(
  bookId: string,
  editionKey: EditionKey,
  opts: { bypassCache?: boolean; forceWholeBook?: boolean } = {},
): Promise<EditionData> {
  const cacheKey = `${bookId}-${editionKey}`
  const useChapterShards = !(await hasNativeWholeCopy(bookId, editionKey)) && !opts.forceWholeBook && chapterShardedEditionsEnabled() && CHAPTER_SHARDED_EDITIONS.has(cacheKey)

  const fetchInit: RequestInit = opts.bypassCache ? { cache: 'no-store' } : {}

  let response: Response
  let patches: EditionPatch[] = []
  perfMark('fetch-start')
  const patchesPromise = editionPatchesSkipped() ? null : fetchEditionPatches(bookId, editionKey)
  if (useChapterShards) {
    try {
      const sharded = await loadChapterShardedEdition(bookId, editionKey, opts)
      perfMark('fetch-end')
      perfMeasure('fetch', 'fetch-start', 'fetch-end')
      perfMark('parse-end')
      perfMeasure('parse', 'fetch-end', 'parse-end')
      return applyEditionPatches(cacheKey, sharded, patchesPromise, true)
    } catch (err) {
      if (opts.bypassCache) throw err
      console.warn(`[editionLoader] Chapter-sharded load failed for ${cacheKey}, falling back to whole-book JSON`, err)
    }
  }
  // The file's content tag (or the build version when the build's map names
  // none): a republished file always has a new address, so no layer that keeps
  // it long (browser, service worker, CDN) can serve the old text. Skipped on
  // the bypassCache path, which takes a `cache: 'no-store'` route.
  const ready = opts.bypassCache ? null : editionVersionsReady()
  const versions = ready instanceof Promise ? await ready : ready
  const url = opts.bypassCache
    ? `/data/editions/${bookId}-${editionKey}.json?fresh=1`
    : editionWholeUrl(bookId, editionKey, editionBuildVersion(), versions)
  try {
    response = await fetch(url, fetchInit)
    perfMark('fetch-end')
    perfMeasure('fetch', 'fetch-start', 'fetch-end')
  } catch (err) {
    if (!opts.bypassCache) {
      console.warn(`[editionLoader] Network error for ${cacheKey}, retrying with cache bypass`, err)
      return loadEdition(bookId, editionKey, { bypassCache: true })
    }
    throw new Error(`Failed to fetch edition ${cacheKey}: ${(err as Error).message}`)
  }

  if (!response.ok) {
    if (!opts.bypassCache) {
      console.warn(`[editionLoader] HTTP ${response.status} for ${cacheKey}, retrying with cache bypass`)
      return loadEdition(bookId, editionKey, { bypassCache: true })
    }
    throw new Error(`Edition ${cacheKey} returned HTTP ${response.status}`)
  }

  let data: unknown
  try {
    data = await response.json()
    perfMark('parse-end')
    perfMeasure('parse', 'fetch-end', 'parse-end')
  } catch (err) {
    if (!opts.bypassCache) {
      console.warn(`[editionLoader] JSON parse failure for ${cacheKey}, retrying with cache bypass`, err)
      return loadEdition(bookId, editionKey, { bypassCache: true })
    }
    throw new Error(`Edition ${cacheKey} returned invalid JSON: ${(err as Error).message}`)
  }

  if (!isEditionValid(data)) {
    if (!opts.bypassCache) {
      console.warn(`[editionLoader] ${cacheKey} failed integrity check (got ${(data as { chapters?: unknown[] })?.chapters?.length ?? 0} chapters), retrying with cache bypass`)
      return loadEdition(bookId, editionKey, { bypassCache: true })
    }
    throw new Error(`Edition ${cacheKey} is malformed: missing or empty chapters`)
  }

  return applyEditionPatches(cacheKey, data, patchesPromise, true)
}

async function applyEditionPatches(
  cacheKey: string,
  data: EditionData,
  patchesPromise: Promise<EditionPatch[]> | null,
  updateCache: boolean,
): Promise<EditionData> {
  let patches: EditionPatch[] = []
  if (patchesPromise) try {
    const patchResult = await Promise.race([
      patchesPromise,
      new Promise<null>(resolve => setTimeout(() => resolve(null), PATCH_WAIT_MS)),
    ])
    if (patchResult) patches = patchResult
  } catch {
    patches = []
  }

  // Apply any server-confirmed patches (with safety check)
  for (const patch of patches) {
    const ch = data.chapters[patch.chapter_number - 1]
    if (ch && patch.paragraph_index < ch.paragraphs.length) {
      const original = ch.paragraphs[patch.paragraph_index]
      // Safety: skip patches that are less than 50% of original length
      // These are likely truncated fragments from Claude, not full paragraphs
      if (patch.patched_text.length >= original.length * 0.5) {
        ch.paragraphs[patch.paragraph_index] = patch.patched_text
      } else {
        console.warn(`[editionLoader] Skipped truncated patch for ch${patch.chapter_number} p${patch.paragraph_index}: ${patch.patched_text.length} chars vs ${original.length} original`)
      }
    }
  }

  if (updateCache) {
    cache.set(cacheKey, data)
  }
  return data
}

/** Force a fresh reload, bypassing both the in-memory and SW cache. */
export async function reloadEdition(bookId: string, editionKey: EditionKey): Promise<EditionData> {
  const cacheKey = `${bookId}-${editionKey}`
  cache.delete(cacheKey)
  manifestCache.delete(cacheKey)
  for (const key of chapterShardCache.keys()) {
    if (key.startsWith(`${cacheKey}-ch`)) chapterShardCache.delete(key)
  }
  for (const key of chapterFileCache.keys()) {
    if (key.startsWith(`${cacheKey}/`)) chapterFileCache.delete(key)
  }
  return loadEdition(bookId, editionKey, { bypassCache: true })
}

/** Pre-warm the cache for an edition (e.g. for split view) */
export function preloadEdition(bookId: string, editionKey: EditionKey): void {
  loadEdition(bookId, editionKey).catch(() => {
    // Silent preload failure is OK
  })
}

/** Check if an edition is already cached */
export function isEditionCached(bookId: string, editionKey: EditionKey): boolean {
  return cache.has(`${bookId}-${editionKey}`)
}

/** The resume gate needs chapter identity, not a complete reading window. */
export async function loadEditionChapterList(bookId: string, editionKey: EditionKey): Promise<Array<{ number: number; title: string }>> {
  if (!(await hasNativeWholeCopy(bookId, editionKey)) && chapterShardWindowEnabled(bookId, editionKey)) {
    return (await loadChapterShardManifest(bookId, editionKey)).chapters
  }
  return (await loadEdition(bookId, editionKey)).chapters
}
