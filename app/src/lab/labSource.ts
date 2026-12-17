import { registerLoadedChapter } from './labPoetry'
import { leadingPreface, noteChapterEdition } from './labEditionSwitch'
import { bibleEditionHasChapter } from '../data/bibleEditionChapters'
import { setsNewlineVerse, type Edition, type Section, type ThreadCharacter } from '../types'
import { openNativeBook } from '../utils/nativeBooks'
import { ensurePublicBook, isPublicBookId } from '../utils/publicBooks'
import { loadPublicModernEdition, modernChapterPending, modernChapterWritten, MODERN_EDITION_KEY } from './labModernEdition'
import { getBook } from '../data/bookRegistry'
import { migrateWithheldEdition } from '../data/withheldEditions'
import { loadEditionWindow, loadEditionChapterList, noteEditionManifest, readEditionChapterEntry } from '../data/editionLoader'
import { editionShardManifestUrl } from '../data/editionUrls'
import { dataFileVersion, editionBuildVersion, loadEditionVersions } from '../data/editionVersions'
import { followParagraphFromManifest, type FollowParagraph, type ManifestParagraph } from './labFollow'
import { labAudioManifestUrl, type LabAudioTitleClip } from './labListen'
import { hasRecordedAudio } from '../data/audioAvailability'
import { bookHasThreads } from '../data/threadsAvailability'
import { LAB_COPY } from './labCopy'
import { loadVerseLines, registerVerseLines, registerNewlineVerseLines, registerShakespeareSpeakers, isPlayText, isPlayBook, notePlayBook } from './labVerseLines'
import { registerChapterStructure, registerArgument } from './labParagraphStyle'
import { bookFigures, type LabFigure } from './labFigures'
import { isUserBookId } from './userBook/userBookId'
import { loadUserBookSource } from './userBook/userBookSource'
import { houseStyleChapters, houseStyleSource } from './labChapterTitles'

export const LAB_BOOK_ID = 'bible'
// New Bible readers start in the Berean Standard Bible; saved places keep their own edition.
export const LAB_EDITION_KEY = 'bsb-en'
export const LAB_COMPARE_EDITION_KEY = 'web-en'

export interface LabCastMember {
  id: string
  name: string
  epithet: string
  introduction: string
}

export interface LabMark {
  id: string
  paragraphIndex: number
  text: string
}

export interface LabChapter {
  number: number
  title: string
  path?: string
  wordCount?: number
  /** Bible chapters ship a paragraph count but no word count: 1,189 chapters
   * are never all loaded, so the book-page estimate weights them by this. */
  paragraphCount?: number
  /** The chapter's own writer in an essay collection (Chapter.author). */
  author?: string
}

export interface LabSource {
  /** Registry book id. Older test fixtures omit it and therefore remain Bible-scoped. */
  bookId?: string
  editions?: Edition[]
  bookTitle: string
  bookAuthor: string
  /**
   * An essay collection or anthology (EditionData.collection): each chapter's
   * writer is its `chapters[].author`, and the AI features name it, or "the
   * author", instead of the book's credit (companion/authorship.ts). Absent for one author's book.
   */
  collection?: true
  editionLabel: string
  chapterLabel: string
  chapterTitle: string
  chapterNumber: number
  headerBook: string
  headerChapter: string
  paragraphs: string[]
  compareParagraphs: string[]
  followParagraphs: FollowParagraph[]
  audioTitle?: LabAudioTitleClip
  chapters: LabChapter[]
  /**
   * True while `chapters` is a placeholder (boot render, network fallback)
   * rather than the loaded manifest. Anything that validates a position
   * against the chapter list must wait until this is cleared.
   */
  chaptersProvisional?: boolean
  sections?: Section[]
  cast: LabCastMember[]
  /** The book's figures, in reading order (those of the chapters loaded, for a windowed edition). */
  figures?: LabFigure[]
  /**
   * An added book's Modern English chapter that is not all written yet: its
   * unwritten paragraphs are served in the original text (labModernEdition.ts).
   * The paragraphs match one to one.
   */
  modernPending?: boolean
  /** With modernPending: the paragraphs that are Modern English, as [start, end) runs. Nothing else is shown. */
  modernWritten?: Array<[number, number]>
  /**
   * Supporting data (audio follow timings, the chapter's cast) after the
   * reading text; paragraph identity stays unchanged. Requested only when
   * first called: the reader calls it once its first page is on screen, so
   * these files never share the network with the opening page.
   */
  supplement?: () => Promise<Pick<LabSource, 'followParagraphs' | 'audioTitle' | 'cast'>>
  /**
   * With `compareAfterFirstPage`: the Compare edition's paragraphs for this
   * chapter, still on their way (`compareParagraphs` is empty until then).
   * Resolves to an empty list when that edition cannot be read.
   */
  compareLater?: Promise<string[]>
}

const ODYSSEY_PARAGRAPHS = [
  'Tell me, O Muse, of that ingenious hero who travelled far and wide after he had sacked the famous town of Troy. Many cities did he visit, and many were the nations with whose manners and customs he was acquainted; moreover he suffered much by sea while trying to save his own life and bring his men safely home; but do what he might he could not save his men, for they perished through their own sheer folly in eating the cattle of the Sun-god Hyperion; so the god prevented them from ever reaching home. Tell me, too, about all these things, oh daughter of Jove, from whatsoever source you may know them.',
  'So now all who escaped death in battle or by shipwreck had got safely home except Ulysses, and he, though he was longing to return to his wife and country, was detained by the goddess Calypso, who had got him into a large cave and wanted to marry him.',
  'Now Neptune had gone off to the Ethiopians, who are at the world’s end, and lie in two halves, the one looking West and the other East.',
]

const BIBLE_FALLBACK_PARAGRAPHS = [
  '¹ In the beginning God created the heaven and the earth. ² And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters. ³ And God said, Let there be light: and there was light.',
  '⁴ And God saw the light, that it was good: and God divided the light from the darkness. ⁵ And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.',
]

export function parseBibleChapterTitle(title: string): { book: string; chapter: string } {
  const trimmed = title.trim()
  const match = trimmed.match(/^(.*\S)\s+(\d+)$/)
  if (match) return { book: match[1], chapter: match[2] }
  return { book: trimmed || 'Genesis', chapter: '1' }
}

/** A Bible book gets one decorative opening page, immediately before chapter 1. */
export function bibleBookOpeningTitle(chapters: LabChapter[], chapterNumber: number): string | null {
  const chapter = chapters.find(item => item.number === chapterNumber)
  if (!chapter) return null
  const parsed = parseBibleChapterTitle(chapter.title)
  return parsed.chapter === '1' ? parsed.book : null
}

export function labHeaderLine(book: string, chapter: string): string {
  return `${book} · ${chapter}`
}

/**
 * The chapter after `current` in reading order: the list's order, which is
 * not always the numbering (WEB Catholic reads Tobit, numbered 1190, after
 * Nehemiah 13). A number not in the list steps by number.
 */
export function nextLabChapter(chapters: LabChapter[], current: number): number | null {
  const index = chapters.findIndex(item => item.number === current)
  if (index >= 0) return chapters[index + 1]?.number ?? null
  const next = chapters
    .map(item => item.number)
    .filter(number => number > current)
    .sort((a, b) => a - b)[0]
  return next ?? null
}

export function prevLabChapter(chapters: LabChapter[], current: number): number | null {
  const index = chapters.findIndex(item => item.number === current)
  if (index >= 0) return index > 0 ? chapters[index - 1].number : null
  const prev = chapters
    .map(item => item.number)
    .filter(number => number < current)
    .sort((a, b) => b - a)[0]
  return prev ?? null
}

function sourceFromChapter(input: {
  chapterNumber: number
  chapterTitle: string
  paragraphs: string[]
  compareParagraphs: string[]
  followParagraphs: FollowParagraph[]
  audioTitle?: LabAudioTitleClip
  chapters: LabChapter[]
  chaptersProvisional?: boolean
  sections?: Section[]
  cast: LabCastMember[]
  /** The edition actually loaded. Omitted only by the pre-network fixture. */
  editionKey?: string
}): LabSource {
  const parsed = parseBibleChapterTitle(input.chapterTitle)
  const editions = getBook(LAB_BOOK_ID)?.editions
  return {
    bookId: LAB_BOOK_ID,
    editions,
    bookTitle: LAB_COPY.bookTitle,
    bookAuthor: LAB_COPY.bookAuthor,
    // The Bible loader used to name the KJV whatever was on the page. The
    // companion is told which edition the reader is in, so a reader in the
    // World English Bible must not have their questions answered as if they
    // were looking at 1611 English.
    editionLabel: editions?.find(edition => edition.key === input.editionKey)?.label
      ?? LAB_COPY.editionLabel,
    chapterLabel: input.chapterTitle,
    chapterTitle: input.chapterTitle,
    chapterNumber: input.chapterNumber,
    headerBook: parsed.book,
    headerChapter: parsed.chapter,
    paragraphs: input.paragraphs,
    compareParagraphs: input.compareParagraphs,
    followParagraphs: input.followParagraphs,
    audioTitle: input.audioTitle,
    chapters: input.chapters,
    ...(input.chaptersProvisional ? { chaptersProvisional: true } : {}),
    sections: input.sections,
    cast: input.cast,
  }
}

/** Chrome-test fixture. Live /lab loads the production Bible. */
export function fallbackLabSource(): LabSource {
  return {
    bookTitle: 'The Odyssey',
    bookAuthor: 'Homer',
    editionLabel: 'Butler prose, 1900',
    chapterLabel: 'Book 1',
    chapterTitle: 'Book 1 — The gods in council—Minerva’s visit to Ithaca—the challenge from Telemachus to the suitors',
    chapterNumber: 1,
    headerBook: 'Homer',
    headerChapter: 'The Odyssey',
    paragraphs: ODYSSEY_PARAGRAPHS,
    compareParagraphs: [],
    followParagraphs: ODYSSEY_PARAGRAPHS.map((text, index) => ({ index, text })),
    chapters: [{ number: 1, title: 'Book 1 — The gods in council—Minerva’s visit to Ithaca—the challenge from Telemachus to the suitors' }],
    cast: [
      {
        id: 'odysseus',
        name: 'Odysseus',
        epithet: 'King of Ithaca',
        introduction: 'The gods discuss Odysseus, stranded on Calypso’s island for seven years, longing for home.',
      },
    ],
  }
}

export function bibleFallbackSource(): LabSource {
  return sourceFromChapter({
    chapterNumber: 1,
    chapterTitle: 'Genesis 1',
    paragraphs: BIBLE_FALLBACK_PARAGRAPHS,
    compareParagraphs: [],
    followParagraphs: BIBLE_FALLBACK_PARAGRAPHS.map((text, index) => ({ index, text })),
    chapters: [
      { number: 1, title: 'Genesis 1', path: 'ch0001.json' },
      { number: 2, title: 'Genesis 2', path: 'ch0002.json' },
    ],
    chaptersProvisional: true,
    sections: [
      {
        title: 'Old Testament',
        sections: [
          {
            title: 'The Pentateuch',
            sections: [
              { title: 'Genesis', chapters: [1, 2] },
            ],
          },
        ],
      },
    ],
    cast: [],
  })
}

function spoilerSafeCast(characters: ThreadCharacter[], chapterNumber: number): LabCastMember[] {
  return characters.flatMap((character) => {
    const chapter = character.chapters?.[String(chapterNumber)]
    const introduction = chapter?.['modern-en'] || chapter?.['original-en'] || chapter?.['kjv-en']
    if (!introduction) return []
    return [{
      id: character.id,
      name: character.name?.en || character.id,
      epithet: character.epithet?.en || '',
      introduction,
    }]
  })
}

async function loadThreadsJson(): Promise<{ characters?: ThreadCharacter[] }> {
  if (threadsJsonCache) return threadsJsonCache
  const threadsResp = await fetch(`/data/editions/${LAB_BOOK_ID}-threads.json?v=${encodeURIComponent(await dataFileVersion(`editions/${LAB_BOOK_ID}-threads.json`))}`).catch(() => null)
  const threadsJson = threadsResp && 'ok' in threadsResp && threadsResp.ok
    ? await threadsResp.json() as { characters?: ThreadCharacter[] }
    : { characters: [] }
  threadsJsonCache = threadsJson
  return threadsJson
}

const bookThreadsJsonCache = new Map<string, { characters?: ThreadCharacter[] }>()

async function loadBookThreadsJson(bookId: string): Promise<{ characters?: ThreadCharacter[] }> {
  if (bookId === LAB_BOOK_ID) return loadThreadsJson()
  const cached = bookThreadsJsonCache.get(bookId)
  if (cached) return cached
  // A book without a Cast file would only log a 404; nothing to ask for.
  if (!bookHasThreads(bookId)) return { characters: [] }
  const response = await fetch(`/data/editions/${bookId}-threads.json?v=${encodeURIComponent(await dataFileVersion(`editions/${bookId}-threads.json`))}`).catch(() => null)
  let data: { characters?: ThreadCharacter[] } = { characters: [] }
  if (response?.ok) {
    try {
      const parsed = await response.json() as { characters?: ThreadCharacter[] }
      if (Array.isArray(parsed.characters)) data = parsed
    } catch {
      // Threads are optional. Dev/static hosts may answer a missing JSON asset
      // with the SPA shell; that must never make readable chapter text fail.
    }
  }
  bookThreadsJsonCache.set(bookId, data)
  return data
}

async function loadAudioFollowMetadata(
  paragraphs: string[],
  chapterNumber: number,
  editionKey = LAB_EDITION_KEY,
  bookId = LAB_BOOK_ID,
): Promise<{ followParagraphs: FollowParagraph[]; audioTitle?: LabAudioTitleClip }> {
  // Streamed-only editions have no recorded manifest; asking is a certain 404.
  if (!hasRecordedAudio(bookId, editionKey)) return { followParagraphs: paragraphs.map((text, index) => ({ index, text })) }
  try {
    const manifestRes = await fetch(labAudioManifestUrl(chapterNumber, editionKey, bookId))
    if (!manifestRes.ok) {
      return { followParagraphs: paragraphs.map((text, index) => ({ index, text })) }
    }
    const manifest = await manifestRes.json() as { paragraphs?: ManifestParagraph[] }
    const byIndex = new Map<number, ManifestParagraph>()
    for (const entry of manifest.paragraphs || []) {
      if (typeof entry.paragraph === 'number') byIndex.set(entry.paragraph, entry)
    }
    const titleEntry = (manifest.paragraphs || []).find(entry => entry.paragraph === -1 && entry.file)
    return {
      followParagraphs: paragraphs.map((text, index) => (
        followParagraphFromManifest(index, text, byIndex.get(index) || byIndex.get(index + 1))
      )),
      audioTitle: titleEntry?.file
        ? { kind: 'title', file: titleEntry.file, duration: titleEntry.duration }
        : undefined,
    }
  } catch {
    return { followParagraphs: paragraphs.map((text, index) => ({ index, text })) }
  }
}

interface BibleManifest {
  /** `path` (v1) or `pack` (v2) names the chapter's file (src/data/chapterPacks.ts). */
  chapters: Array<{ number: number; title: string; path?: string; pack?: string; wordCount?: number; paragraphCount?: number }>
  sections?: Section[]
}

const bibleManifestCache = new Map<string, BibleManifest>()
const chapterTextCache = new Map<string, string[]>()
let threadsJsonCache: { characters?: ThreadCharacter[] } | null = null

function chapterTextCacheKey(editionKey: string, chapterNumber: number): string {
  return `${editionKey}:${chapterNumber}`
}

export function resetLabBibleManifestCache(): void {
  bibleManifestCache.clear()
}

export function resetLabChapterTextCache(): void {
  chapterTextCache.clear()
}

export function resetLabThreadsCache(): void {
  threadsJsonCache = null
}

async function loadBibleManifest(editionKey = LAB_EDITION_KEY): Promise<BibleManifest> {
  const cached = bibleManifestCache.get(editionKey)
  if (cached) return cached
  const url = editionShardManifestUrl(LAB_BOOK_ID, editionKey, editionBuildVersion(), await loadEditionVersions())
  const res = await fetch(url)
  if (!res.ok) throw new Error(`bible manifest HTTP ${res.status}`)
  const data = await res.json() as { chapters?: BibleManifest['chapters']; sections?: Section[] }
  if (!Array.isArray(data.chapters) || data.chapters.length === 0) {
    throw new Error('bible manifest empty')
  }
  const manifest = { chapters: data.chapters, sections: data.sections }
  // Its packs are read under the content tags it records (editionLoader readEditionChapterEntry).
  noteEditionManifest(LAB_BOOK_ID, editionKey, data)
  bibleManifestCache.set(editionKey, manifest)
  return manifest
}

/**
 * This edition's own manifest entry for a chapter: packs differ between
 * editions, so a compare edition never reads the main edition's file name.
 * Without its manifest, the chapter's v1 file name (editionLoader falls back
 * to it too).
 */
async function bibleEditionEntry(editionKey: string, chapterNumber: number): Promise<{ number: number; path?: string; pack?: string }> {
  try {
    const entry = (await loadBibleManifest(editionKey)).chapters.find(item => item.number === chapterNumber)
    if (entry) return entry
  } catch { /* the chapter's own file below */ }
  return { number: chapterNumber }
}

async function loadBibleChapterText(editionKey: string, chapterNumber: number): Promise<string[]> {
  const cacheKey = chapterTextCacheKey(editionKey, chapterNumber)
  const cached = chapterTextCache.get(cacheKey)
  if (cached) return cached
  let data: { paragraphs?: unknown }
  try {
    data = await readEditionChapterEntry(LAB_BOOK_ID, editionKey, await bibleEditionEntry(editionKey, chapterNumber))
  } catch {
    return []
  }
  const paragraphs = Array.isArray(data.paragraphs) ? data.paragraphs as string[] : []
  // BSB stores poetry one line per paragraph; the reader sets it as prose.
  registerLoadedChapter(editionKey, paragraphs)
  if (paragraphs.length > 0) chapterTextCache.set(cacheKey, paragraphs)
  return paragraphs
}

/** Warm chapter JSON for adjacent navigation (fire-and-forget). */
export function prefetchLabChapterTexts(
  chapterNumber: number,
  editions?: { primary?: string; compare?: string },
  radius = 2,
): void {
  void (async () => {
    try {
      const primary = editions?.primary || LAB_EDITION_KEY
      const compare = editions?.compare || LAB_COMPARE_EDITION_KEY
      const manifest = await loadBibleManifest(primary)
      const targets = new Set<number>()
      for (let offset = 1; offset <= radius; offset++) {
        targets.add(chapterNumber + offset)
        targets.add(chapterNumber - offset)
      }
      await Promise.all([...targets].map(async (num) => {
        const entry = manifest.chapters.find(item => item.number === num)
        if (!entry) return
        await Promise.all([
          loadBibleChapterText(primary, entry.number),
          bibleEditionHasChapter(compare, entry.number) ? loadBibleChapterText(compare, entry.number).catch(() => []) : [],
        ])
      }))
    } catch {
      /* ignore prefetch errors */
    }
  })()
}

/** The work, started on the first call; later calls share its promise. */
function onceCalled<T>(start: () => Promise<T>): () => Promise<T> {
  let started: Promise<T> | null = null
  return () => (started ??= start())
}

export async function loadLabSource(
  chapterNumber = 1,
  editions?: { primary?: string; compare?: string; audio?: string; readingFirst?: boolean },
): Promise<LabSource> {
  // A withdrawn edition resolves to its successor before any fetch. Without
  // this the manifest 404s and the whole chapter falls back to the two-verse
  // Genesis placeholder, which looks like a network blip rather than a
  // withdrawn edition.
  const primary = migrateWithheldEdition(LAB_BOOK_ID, editions?.primary || LAB_EDITION_KEY)
  const compare = migrateWithheldEdition(LAB_BOOK_ID, editions?.compare || LAB_COMPARE_EDITION_KEY)
  const audio = migrateWithheldEdition(LAB_BOOK_ID, editions?.audio || primary)
  try {
    const threadsPromise = editions?.readingFirst ? undefined : loadThreadsJson().catch(() => ({ characters: [] }))
    const manifest = await loadBibleManifest(primary)
    const entry = manifest.chapters.find(item => item.number === chapterNumber) || manifest.chapters[0]
    if (!entry) throw new Error('bible chapter not in manifest')

    const [paragraphs, compareParagraphs] = await Promise.all([
      loadBibleChapterText(primary, entry.number),
      // A chapter the compare edition does not have (Tobit in a 66-book Bible) is never fetched: Compare says so instead.
      (editions?.readingFirst && !editions.compare) || !bibleEditionHasChapter(compare, entry.number) ? Promise.resolve([]) : loadBibleChapterText(compare, entry.number).catch(() => []),
    ])
    if (paragraphs.length === 0) throw new Error('bible chapter text unavailable')

    const chapters = manifest.chapters.map(item => ({
      number: item.number,
      title: item.title,
      path: item.path,
      wordCount: item.wordCount,
      paragraphCount: item.paragraphCount,
    }))

    const supplement = onceCalled(() => Promise.all([loadAudioFollowMetadata(paragraphs, entry.number, audio), threadsPromise ?? loadThreadsJson().catch(() => ({ characters: [] }))])
      .then(([metadata, threads]) => ({ ...metadata, cast: spoilerSafeCast(threads.characters || [], entry.number) })))
    const supporting = editions?.readingFirst
      ? { followParagraphs: paragraphs.map((text, index) => ({ index, text })), cast: [] }
      : await supplement()
    // An edition switch carries the place from the text on screen by verse (labVersePlace.ts): which edition that is.
    noteChapterEdition(paragraphs, primary)
    return { ...sourceFromChapter({
      chapterNumber: entry.number,
      chapterTitle: entry.title,
      editionKey: primary,
      paragraphs,
      compareParagraphs,
      followParagraphs: supporting.followParagraphs,
      audioTitle: 'audioTitle' in supporting ? supporting.audioTitle : undefined,
      chapters,
      sections: manifest.sections,
      cast: supporting.cast,
    }), ...(editions?.readingFirst ? { supplement } : {}) }
  } catch (error) {
    // The reader's own loads (readingFirst) are told: the placeholder Genesis is never another chapter, so the reader
    // dropped it and stood empty, with no retry, until a refresh (Anders, 17 Dec 2026, D16: Scroll with no text, the
    // phone's empty page and chapter picker). Told, the load is tried again (labTextRetry) and then says it failed.
    if (editions?.readingFirst) throw error
    return bibleFallbackSource()
  }
}

export interface LabBookSourceSelection {
  bookId: string
  primaryEditionKey: string
  compareEditionKey?: string
  audioEditionKey?: string
  chapterNumber?: number
  readingFirst?: boolean
  /**
   * A cold open whose Compare view is not on screen: the main edition is
   * fetched alone and the Compare edition after it, so the first page does
   * not share the network with a second whole book (cold-open measurement,
   * 14 Oct 2026). Its paragraphs arrive as `compareLater`. Only the plain
   * registry path takes it; plays, verse-lined books and a reader's or an
   * added book load both editions together as before.
   */
  compareAfterFirstPage?: boolean
  /**
   * With `compareAfterFirstPage` (the new reader): the Compare edition is asked for only once this settles, so it
   * waits for the first page and an idle moment, or for the reader to open the edition menu or Compare (LabApp).
   */
  compareWhen?: Promise<void>
}

/**
 * Adapt any published registry edition into the existing Lab reader contract.
 * This deliberately returns the same LabSource shape as the Bible loader so
 * pagination, Compare, highlighting and navigation keep one state path.
 */
/**
 * Load this book's verse lineation, if it has any, and register the chapter
 * now on screen. Only the edition the sidecar was built against is lineated;
 * a modern prose translation of the same play is left as it is. A book with
 * no sidecar -- every book but the plays -- costs one cached 404 and nothing
 * else, and a failed load simply leaves the reader as it is today.
 */
const verseLineSidecars = new Map<string, Promise<Awaited<ReturnType<typeof loadVerseLines>>>>()

export function resetLabVerseLineCache(): void {
  verseLineSidecars.clear()
}

function verseLineSidecar(bookId: string, editions: Edition[]) {
  if (!editions.some(edition => edition.hasVerseLines)) return null
  let pending = verseLineSidecars.get(bookId)
  if (!pending) {
    pending = dataFileVersion(`editions/${bookId}-lines.json`).then(version => loadVerseLines(bookId, version))
    verseLineSidecars.set(bookId, pending)
  }
  return pending
}

async function applyVerseLines(
  pending: ReturnType<typeof verseLineSidecar>,
  chapterNumber: number,
  editions: ReadonlyArray<readonly [string, string[]]>,
): Promise<void> {
  const sidecar = await pending
  if (!sidecar) return
  for (const [editionKey, paragraphs] of editions) {
    if (editionKey === sidecar.edition) {
      registerVerseLines(paragraphs, sidecar.chapters[String(chapterNumber)])
    }
  }
}

/**
 * The next chapter, made ready while the page is read (Anders, 17 Dec 2026, D14: "when I change chapters it takes a ms
 * to load the chapter page, that should just be loaded while I'm reading"). One at a time; a failure is forgotten, so
 * the turn loads the chapter itself as before.
 */
const preparedSources = new Map<string, Promise<LabSource>>()
const sourceKey = (input: LabBookSourceSelection) => JSON.stringify([input.bookId, input.chapterNumber, input.primaryEditionKey, input.compareEditionKey ?? '', input.audioEditionKey ?? ''])

export function prepareLabBookSource(input: LabBookSourceSelection): void {
  const key = sourceKey(input)
  if (preparedSources.has(key)) return
  preparedSources.clear()
  const pending = loadLabBookSource(input)
  preparedSources.set(key, pending)
  pending.catch(() => { if (preparedSources.get(key) === pending) preparedSources.delete(key) })
}

/** loadLabBookSource, taking the prepared chapter when it is this one. */
export function loadPreparedLabBookSource(input: LabBookSourceSelection): Promise<LabSource> {
  const key = sourceKey(input)
  const pending = preparedSources.get(key)
  if (!pending) return loadLabBookSource(input)
  preparedSources.delete(key)
  return pending.catch(() => loadLabBookSource(input))
}

export async function loadLabBookSource(input: LabBookSourceSelection): Promise<LabSource> {
  // A reader's own book is read from this device only (userBook/userBookSource.ts).
  // Chapter titles are shown in house style whatever the text writes (labChapterTitles.ts).
  if (isUserBookId(input.bookId)) {
    const source = await loadUserBookSource(input)
    return houseStyleSource(source, source.editions?.[0]?.language)
  }
  await openNativeBook(input.bookId, [input.primaryEditionKey, input.compareEditionKey].filter((key): key is string => !!key))
  // A public book readers added (pd-…) is registered from the server first.
  await ensurePublicBook(input.bookId)
  // One migration for every caller, before the book id is even dispatched on:
  // no reader of this function can aim it at a withdrawn edition.
  const selection: LabBookSourceSelection = {
    ...input,
    primaryEditionKey: migrateWithheldEdition(input.bookId, input.primaryEditionKey),
    // Both sides can migrate to the same successor; Compare then has nothing
    // to show and is dropped rather than paired with itself.
    compareEditionKey: input.compareEditionKey
      && migrateWithheldEdition(input.bookId, input.compareEditionKey) !== migrateWithheldEdition(input.bookId, input.primaryEditionKey)
      ? migrateWithheldEdition(input.bookId, input.compareEditionKey)
      : undefined,
    audioEditionKey: input.audioEditionKey
      ? migrateWithheldEdition(input.bookId, input.audioEditionKey)
      : undefined,
  }
  if (selection.bookId === LAB_BOOK_ID) {
    return loadLabSource(selection.chapterNumber ?? 1, {
      primary: selection.primaryEditionKey,
      compare: selection.compareEditionKey,
      audio: selection.audioEditionKey,
      readingFirst: selection.readingFirst,
    })
  }

  const registryBook = getBook(selection.bookId)
  if (!registryBook) throw new Error(`Unknown published book: ${selection.bookId}`)
  const primaryEdition = registryBook.editions.find(edition => edition.key === selection.primaryEditionKey)
  if (!primaryEdition) throw new Error(`Unknown edition ${selection.primaryEditionKey} for ${selection.bookId}`)
  const compareEdition = selection.compareEditionKey
    ? registryBook.editions.find(edition => edition.key === selection.compareEditionKey)
    : undefined
  if (selection.compareEditionKey && (!compareEdition || compareEdition.key === primaryEdition.key)) {
    throw new Error(`Invalid compare edition ${selection.compareEditionKey} for ${selection.bookId}`)
  }
  const audioEdition = selection.audioEditionKey
    ? registryBook.editions.find(edition => edition.key === selection.audioEditionKey && edition.hasAudio && edition.language === primaryEdition.language)
    : (primaryEdition.hasAudio ? primaryEdition : registryBook.editions.find(edition => edition.hasAudio && edition.language === primaryEdition.language))
  if (selection.audioEditionKey && !audioEdition) {
    throw new Error(`Invalid audio edition ${selection.audioEditionKey} for ${selection.bookId}`)
  }

  const requestedChapter = selection.chapterNumber ?? 1
  // Started before the text request so it costs no wall time of its own.
  const linesPromise = verseLineSidecar(registryBook.id, registryBook.editions)
  const threadsPromise = selection.readingFirst ? undefined : loadBookThreadsJson(registryBook.id)
  // An added book's paid Modern English edition is read fresh while it is still being written.
  const loadText = (key: string) => isPublicBookId(registryBook.id) && key === MODERN_EDITION_KEY
    ? loadPublicModernEdition(registryBook.id)
    : loadEditionWindow(registryBook.id, key, requestedChapter)
  const compareLater = !!(selection.compareAfterFirstPage && compareEdition
    && registryBook.author !== 'William Shakespeare'
    && !registryBook.editions.some(edition => edition.hasVerseLines)
    && !isPublicBookId(registryBook.id))
  const [primaryData, compareData] = await Promise.all([
    loadText(primaryEdition.key),
    compareEdition && !compareLater
      ? loadText(compareEdition.key).catch(() => null)
      : Promise.resolve(null),
  ])
  const entry = primaryData.chapters.find(chapter => chapter.number === requestedChapter)
    ?? primaryData.chapters.find(chapter => chapter.paragraphs.length > 0)
  if (!entry?.paragraphs.length) {
    throw new Error(`Edition ${registryBook.id}-${primaryEdition.key} has no readable chapter ${requestedChapter}`)
  }
  const compareChapter = compareData?.chapters.find(chapter => chapter.number === entry.number)
  const compareParagraphs = compareChapter?.paragraphs ?? []
  // Requested once the main edition's text is in, with the same window and
  // the same per-chapter preparation the paired load gives it below.
  const pendingCompare = compareLater && compareEdition
    ? (selection.compareWhen ?? Promise.resolve()).then(() => loadText(compareEdition.key)).catch(() => null).then((later) => {
      const chapter = later?.chapters.find(item => item.number === entry.number)
      const paragraphs = chapter?.paragraphs ?? []
      registerChapterStructure(chapter)
      if (setsNewlineVerse(compareEdition)) registerNewlineVerseLines(paragraphs)
      if (primaryData.speakers || later?.speakers || isPlayBook(registryBook.id) || isPlayText(entry.paragraphs)) {
        registerShakespeareSpeakers(entry.paragraphs)
        registerShakespeareSpeakers(paragraphs)
      }
      return paragraphs
    })
    : undefined
  // Subheadings, list items and links travel beside the text, as in a reader's own book.
  registerChapterStructure(entry)
  registerChapterStructure(compareChapter)
  // A play set with its speakers in its speeches (Shakespeare, or a play a reader added: EditionData.speakers).
  // Any chapter that reads as a play (isPlayText: Faust, The Importance of Being Earnest, ...) gets the same speaker
  // typography: the speaker's label on its own line, the speech under it (owner ruling, Anders, 16 Dec 2026).
  const playBook = notePlayBook(registryBook.id, primaryData)
  if (registryBook.author === 'William Shakespeare' || primaryData.speakers || compareData?.speakers || playBook || isPlayText(entry.paragraphs)) {
    registerShakespeareSpeakers(entry.paragraphs)
    registerShakespeareSpeakers(compareParagraphs)
  }
  await applyVerseLines(linesPromise, entry.number, [
    [primaryEdition.key, entry.paragraphs],
    ...(compareEdition ? [[compareEdition.key, compareParagraphs] as const] : []),
  ])
  // A verse edition ends each verse line with a newline in its own text.
  if (setsNewlineVerse(primaryEdition)) registerNewlineVerseLines(entry.paragraphs)
  if (setsNewlineVerse(compareEdition)) registerNewlineVerseLines(compareParagraphs)
  // ... and opens each book with a prose argument, set apart from the verse (labParagraphStyle registerArgument).
  if (primaryEdition.style === 'verse' && leadingPreface(entry.paragraphs)) registerArgument(entry.paragraphs[0])
  const supplement = onceCalled(() => Promise.all([
    audioEdition
      ? loadAudioFollowMetadata(entry.paragraphs, entry.number, audioEdition.key, registryBook.id)
      : Promise.resolve({ followParagraphs: entry.paragraphs.map((text, index) => ({ index, text })) }),
    threadsPromise ?? loadBookThreadsJson(registryBook.id),
  ]).then(([metadata, threads]) => ({ ...metadata, cast: spoilerSafeCast(threads.characters || [], entry.number) })))
  const supporting: Pick<LabSource, 'followParagraphs' | 'audioTitle' | 'cast'> = selection.readingFirst
    ? { followParagraphs: entry.paragraphs.map((text, index) => ({ index, text })), cast: [] }
    : await supplement()

  const loaded = houseStyleSource({
    bookId: registryBook.id,
    editions: registryBook.editions,
    bookTitle: registryBook.title,
    bookAuthor: registryBook.author,
    ...(primaryData.collection || primaryData.chapters.some(chapter => chapter.author) ? { collection: true as const } : {}),
    editionLabel: primaryEdition.label,
    chapterLabel: entry.title,
    chapterTitle: entry.title,
    chapterNumber: entry.number,
    headerBook: registryBook.title,
    headerChapter: entry.title,
    paragraphs: entry.paragraphs,
    compareParagraphs,
    ...(primaryData.chapters.some(chapter => chapter.figures?.length) ? { figures: bookFigures(primaryData.chapters) } : {}),
    followParagraphs: supporting.followParagraphs,
    audioTitle: 'audioTitle' in supporting ? supporting.audioTitle : undefined,
    chapters: primaryData.chapters.map(chapter => ({
      number: chapter.number,
      title: chapter.title,
      // A chapter outside the loaded window counts as its manifest records it.
      wordCount: chapter.paragraphs.length
        ? chapter.paragraphs.join(' ').trim().split(/\s+/).filter(Boolean).length
        : chapter.wordCount,
      paragraphCount: chapter.paragraphCount ?? chapter.paragraphs.length,
      ...(chapter.author ? { author: chapter.author } : {}),
    })),
    sections: primaryData.sections,
    cast: supporting.cast,
    ...(modernChapterPending(primaryData, entry.number) ? { modernPending: true, modernWritten: modernChapterWritten(primaryData, entry.number) } : {}),
    ...(selection.readingFirst ? { supplement } : {}),
    ...(pendingCompare ? { compareLater: pendingCompare } : {}),
  }, primaryEdition.language)
  // An edition switch carries the place from the text on screen: which edition that text is (labEditionSwitch.ts).
  noteChapterEdition(loaded.paragraphs, primaryEdition.key)
  return loaded
}

/** Bible chapter titles and biblical-book sections, for reading-history summaries. */
export async function loadLabBibleOutline(editionKey = LAB_EDITION_KEY): Promise<{ chapters: LabChapter[]; sections?: Section[] }> {
  const manifest = await loadBibleManifest(migrateWithheldEdition('bible', editionKey))
  return { chapters: manifest.chapters, sections: manifest.sections }
}

/** Validate resume against the actual edition without waiting for audio/cast or chapter text. */
export async function loadLabChapterList(bookId: string, requestedEditionKey: string): Promise<LabChapter[]> {
  if (isUserBookId(bookId)) {
    const source = await loadUserBookSource({ bookId })
    return houseStyleChapters(source.chapters, source.editions?.[0]?.language)
  }
  await openNativeBook(bookId, [requestedEditionKey])
  await ensurePublicBook(bookId)
  const editionKey = migrateWithheldEdition(bookId, requestedEditionKey)
  if (bookId === 'bible') return (await loadBibleManifest(editionKey)).chapters
  const language = getBook(bookId)?.editions.find(edition => edition.key === editionKey)?.language
  return houseStyleChapters(await loadEditionChapterList(bookId, editionKey), language)
}
