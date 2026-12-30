import { isNativeCapacitor } from './utils/nativePlatform'
import { addToTinctEnabled, isPublicBookId, mergePublicBooks, PUBLIC_BOOKS_INDEX_FETCH, PUBLIC_BOOKS_INDEX_URL } from '../public/lab/public-books.js'
import { prepareShelfRecaps } from './preReader/recapPreparationClient'
import { loadSavedBooks, setSavedBook, loadShelfMembership, readShelfMembership } from './libraryTwoSaved'
import { editionHold, isBookRemoved, isEditionLanguageOffered } from './data/editionAvailability'
/**
 * Returning-reader data for the library_2 design (public/lab/library_2).
 *
 * The same sources and rules as the production library
 * (src/labReadingMemory.ts), without its rendering: reading-memory sessions
 * (device mirror, merged with the account's cloud copy when signed in), the
 * reader's position store (device record merged by time with the account's
 * cloud row), and completion marks. The reader owns every reading event; account snapshots are mirrored unchanged;
 * the explicit remove action only changes the existing shelf-hide timestamp.
 *
 * The "so far" summary follows preReader/recapSummaryClient.ts exactly: a
 * cached summary shows at once; a new one is requested only for a signed-in
 * reader, after five minutes away from the book, and never straight after leaving
 * that book's own reader. Session summaries are not generated here.
 */
import { supabase } from './services/supabase'
import { libraryAuthSignedIn } from './libraryAuth'
import { completedBookIdsIn } from './preReader/libraryCompletion'
import { createSupabaseReadingMemoryCloud } from './readingMemory/cloud'
import { readDeviceReadingMemory } from './readingMemory/deviceStore'
import { loadRecap, type RecapAuth } from './readingMemory/recapLoad'
import { accountLabPositionRecord, withHiddenFromReadingNow, type LabPositionState } from './lab/labPosition'
import { fetchLabPositionCloud, prepareLabPositionLocal, readLabPositionLocal, writeLabPositionLocal, putLabPositionCloud } from './lab/labPositionStore'
import { decideLabAiAction, recordLabAiAction } from './lab/labAccountPrompt'
import { trackFunnel, trackFunnelOnce } from './utils/funnel'
import { productionPlaces, withProductionPlaces } from './preReader/productionPositions'
import { migrateWithheldEdition } from './data/withheldEditions'
import { newBookPrimaryEditionKey, isMachineMadeOriginal } from './data/editionDefaults'
import { effectiveNewBooksOpenIn, readingLanguages } from './social/socialClient'
import { recapCacheKey, type LabRecapRequest } from './recapSummary'
import { readStoredRecapSummary, recapSummaryPermission, requestLabRecapSummary, storeRecapSummary } from './preReader/recapSummaryClient'
import { LAB_CATALOGUE_URL, readReaderOrigin, writeReaderOrigin } from '../public/lab/library-model.js'
import { forgetLabLibraryBootBook, readLabLibraryBootSnapshot } from './lab/labLibraryBoot'
import { wholeBookProgress } from '../public/lab/library-2-model.js'
import { catalogueBookIdForPlace, positionPlacesByBook, heroHeadline, libraryModeFor, type LibraryBookInfo, type LibraryMode, type ReadingListRow } from './preReader/libraryRecap'
import { mergeReadingNow, readingNowList, removedSince, type ShelfMembership } from './preReader/readingNow'
import { bookCoverSrc } from '../public/lab/book-cover.js'
import { pendingRestrictedBookIds, restrictedBookIdsNow } from '../public/lab/restricted-books.js'
import { conciseChapterLabel } from './preReader/recapPosition'
import { hideOwnFromReadingTable, type OwnShelfBook, type OwnShelfReading } from './lab/userBook/ownShelf'
import { isUserBookId, ownBookHref, userBookHex } from './lab/userBook/userBookId'
import { pdfEditionChoice } from './lab/userBook/pdfEditions'
import { ownReadingNowWithAccount } from './lab/userBook/ownSync'
import { CONTINUE_GATE_ROW, readContinueGate, reconcileContinueGate, type ContinueGate } from './preReader/continueGate'
import type { VersionedStorageRow } from './services/supabaseStorage.versioning'

// The Android app's own books (nativeBooks.ts) and readers' added books (publicBooks.ts) both carry
// the whole book registry (150 KB). The library's reading engine needs neither to show the desk: the
// app's books load inside the app only, the registry for an added book only when one opens
// (2026-10-21, scripts/check-library-speed.mjs: no longer downloaded and parsed before the desk).
const nativeBooks = () => (isNativeCapacitor() ? import('./utils/nativeBooks') : null)
async function nativeLibraryCatalogue() { return (await nativeBooks())?.nativeLibraryCatalogue() ?? null }
// The library only needs the book known; it downloads once reading starts (nativeBooks.ts openNativeBook).
async function knowNativeBook(bookId: string) { await (await nativeBooks())?.knowNativeBook(bookId) }
// A book a reader added (pd-…) joins that registry before the reader opens it; only such a book loads it.
async function ensurePublicBook(bookId: string) { if (isPublicBookId(bookId)) await (await import('./utils/publicBooks')).ensurePublicBook(bookId) }

interface CatalogueBook {
  id: string
  title: string
  author: string
  wordCount?: number | null
  displayYear?: string
  art?: { src: string; srcSet: string } | null
  /** Generated-cover palette; its background is the book's dominant tone. */
  cover?: { background?: string } | null
  editions: Array<{ key: string; style?: string; language?: string; wordCount?: number | null; readingStructure?: CatalogueBook['readingStructure']; availability?: { chapterText?: boolean; compare?: boolean } }>
  /** The approved default edition (editionDefaults.ts), computed at build time. */
  defaultEditionKey?: string | null
  readingStructure?: { totalParagraphs?: number; chapters?: Array<{ number: number; title: string; paragraphCount?: number }> } | null
  /** Not served in this visitor's country (public/lab/restricted-books.js restrictCatalogue). */
  restricted?: boolean
}

export interface ReadingTableBook {
  bookId: string
  title: string
  author: string
  cover: string | null
  wordCount: number | null
  displayYear?: string
  /** The book's dominant cover tone, for its spine. */
  tone: string | null
  /** "Chapter 7" style label of the chapter Continue resumes in. */
  chapterLabel: string
  /** "You’re in the middle of Chapter 7" — the production hero headline. */
  headline: string
  /** Whole-book progress, 0–100, or null when the structure is unknown. */
  percent: number | null
  /** Stored automatic summary for the chapter Continue resumes in, if any. */
  recap: string | null
  /**
   * A reader's own book (`userbook-<hex>`, userBook/ownShelf.ts): read from this
   * device and the reader's private account copies and places (userBook/ownSync.ts),
   * its cover a data: URL kept on this device, never sent anywhere.
   */
  own?: boolean
  /** When the reader last read it: own books and Tinct's share one order. */
  lastActiveAt?: number
  /** An own book's record key (`epub:<hex>`, `pdf:<hex>`), kind and URL, for My shelf's card. */
  ownKey?: string
  kind?: 'pdf' | 'epub'
  href?: string
}

export interface ReadingTableFinished {
  bookId: string
  title: string
  author: string
  cover: string | null
  finishedAt: number | null
  /** One of the reader's own books (ownTableBook's fields), finished by its place (ownShelf.ts ownFinished). */
  own?: true
  ownKey?: string
  kind?: 'pdf' | 'epub'
  href?: string
}

/**
 * The desk as a visitor from a country a book is restricted in sees it
 * (Book.restrictedCountries): the book is left off the table and the finished
 * shelf. Presentation only: its saved place, progress and shelf membership are
 * not touched, so it returns where it is served.
 */
export function withoutRestrictedBooks(table: ReadingTable, ids: ReadonlySet<string>): ReadingTable {
  // A book removed from the library (editionAvailability.ts removedBooks) leaves a cached table too, whatever the country.
  const keep = (book: { bookId: string }) => !ids.has(book.bookId) && !isBookRemoved(book.bookId)
  const reading = table.reading.filter(keep)
  const finished = table.finished.filter(keep)
  if (reading.length === table.reading.length && finished.length === table.finished.length) return table
  return {
    ...table,
    reading,
    finished,
    ...(table.shelfReading ? { shelfReading: table.shelfReading.filter(keep) } : {}),
    mode: reading.length ? table.mode : (table.mode === 'returning' ? 'new' : table.mode),
  }
}

/** The restriction for a cached first paint: waits briefly for the signal, then paints with what is known. */
async function restrictedForFirstPaint(ready: Promise<ReadonlySet<string>>): Promise<ReadonlySet<string>> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const known = await Promise.race([ready, new Promise<ReadonlySet<string>>(resolve => { timer = setTimeout(() => resolve(restrictedBookIdsNow()), 250) })])
  clearTimeout(timer)
  return known
}

export interface ReadingTable {
  mode: LibraryMode
  reading: ReadingTableBook[]
  finished: ReadingTableFinished[]
  /** Compatibility alias for the same active reading list shown at the desk. */
  shelfReading?: ReadingTableBook[]
}

export type SummaryResult =
  | { status: 'cached' | 'fresh'; text: string }
  | { status: 'none' | 'recent' | 'from-reader' | 'offline' | 'account-required' | 'unavailable'; text: null }

/** How recently the reader must have been left for the desk to lead with that book. */
const JUST_READ_MS = 60 * 60 * 1000
/** An explicit id keeps position reads side-effect free. */
const LIBRARY_POSITION_DEVICE_ID = 'lab-library'

let catalogue: Map<string, CatalogueBook> | null = null
let lastRows = new Map<string, ReadingListRow>()
/** The shelf membership the last reading table was built from (synced with the account then). */
let lastMembership: ShelfMembership | null = null
/** Every finished book of the last read, removed ones included (introductionProgress). */
let lastFinished = new Set<string>()
let lastPositions: LabPositionState | null = null
let lastCatalogue: Map<string, CatalogueBook> | null = null
/** Each listed book's latest reading time as the last table read it (Tinct's and own books). */
let lastActive = new Map<string, number>()
/**
 * When a removal from Currently reading is dated: now, or the book's latest reading as this
 * table saw it when that is later (a place stamped by a device whose clock runs ahead). A removal
 * holds while it is at least as new as the book's reading (readingNow.ts removedSince), so it
 * then holds until a strictly newer reading, never because of the other device's clock (4 Nov 2026).
 */
function removalTime(bookId: string): number {
  return Math.max(Date.now(), lastActive.get(bookId) ?? 0)
}
const summaryOutcomes = new Map<string, Promise<SummaryResult>>()

const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false

function storage(kind: 'local' | 'session'): Storage | null {
  try {
    return kind === 'local' ? localStorage : sessionStorage
  } catch {
    return null
  }
}

async function loadCatalogue(provided?: Promise<{ books?: CatalogueBook[] }>): Promise<Map<string, CatalogueBook>> {
  if (catalogue) return catalogue
  try {
    const native = await nativeLibraryCatalogue()
    const data = native ?? (provided ? await provided : await (async () => {
      const response = await fetch(LAB_CATALOGUE_URL)
      if (!response.ok) throw new Error(String(response.status))
      return await withPublicBooks(await response.json() as { books: CatalogueBook[] })
    })())
    catalogue = new Map((data.books ?? []).map(book => [book.id, book]))
  } catch {
    return new Map()
  }
  return catalogue
}

/** Books readers added (public-books.js), merged in where the device sees them. */
async function withPublicBooks(data: { books: CatalogueBook[] }): Promise<{ books: CatalogueBook[] }> {
  if (!addToTinctEnabled(undefined, document.documentElement.classList.contains('signed-in'))) return data
  try {
    const response = await fetch(PUBLIC_BOOKS_INDEX_URL, PUBLIC_BOOKS_INDEX_FETCH)
    if (!response.ok) return data
    const index = await response.json() as { books?: Array<CatalogueBook & { shelfIds?: string[] }> }
    return mergePublicBooks(data, index.books ?? [])
  } catch {
    return data
  }
}

/** A book just added on this page joins the catalogue the reading engine already holds. */
function addCatalogueBook(entry: CatalogueBook): void {
  if (!isPublicBookId(entry?.id)) return
  catalogue?.set(entry.id, entry)
}

async function readAuth(): Promise<RecapAuth> {
  if (!supabase) return { userId: null, token: null }
  try {
    const { data } = await supabase.auth.getSession()
    return { userId: data.session?.user?.id ?? null, token: data.session?.access_token ?? null }
  } catch {
    return { userId: null, token: null }
  }
}

async function loadPositions(auth: RecapAuth, onReady?: (positions: LabPositionState | null) => void): Promise<LabPositionState | null> {
  let local: LabPositionState
  try {
    local = await prepareLabPositionLocal(LIBRARY_POSITION_DEVICE_ID)
  } catch {
    return null
  }
  const ownedLocal = accountLabPositionRecord(local, null, auth.userId)
  onReady?.(ownedLocal)
  if (!auth.token || !auth.userId || !isOnline()) return ownedLocal
  const cloud = await fetchLabPositionCloud(auth.token).catch(() => null)
  let merged = accountLabPositionRecord(local, cloud, auth.userId)
  if ((await readAuth()).userId !== auth.userId) throw new Error('Account changed')
  // Keep the account pins we have actually received, not just a presentation
  // snapshot. A later offline/older cloud response must not make a book vanish.
  // This copies exact clocks/coordinates; opening the library is not reading.
  const current = readLabPositionLocal(LIBRARY_POSITION_DEVICE_ID)
  if (cloud && (!cloud.owner || cloud.owner === auth.userId)
    && (!current.owner || current.owner === auth.userId)) {
    merged = writeLabPositionLocal(merged)
  }
  onReady?.(merged)
  return merged
}

function completedBookIds(): Set<string> {
  try { return completedBookIdsIn(localStorage) } catch { return new Set() }
}

function positionsWithProduction(positions: LabPositionState | null, books: Map<string, CatalogueBook>): LabPositionState | null {
  if (!positions) return null
  const places = productionPlaces({ bookIds: books.keys(), read: key => storage('local')?.getItem(key) ?? null })
  return withProductionPlaces(positions, places)
}

function bookInfos(books: Map<string, CatalogueBook>): Map<string, LibraryBookInfo> {
  return new Map([...books.values()].map(book => [book.id, {
    id: book.id,
    title: book.title,
    chapters: (book.readingStructure?.chapters ?? []).map(chapter => ({ number: chapter.number, title: chapter.title, paragraphCount: chapter.paragraphCount })),
  }]))
}

/**
 * The edition a new reader starts in: the approved default (Tinct Modern
 * English; BSB for the Bible). A saved place without an edition key predates
 * edition keys, when the original was the default, so it keeps the human
 * original; a machine-made "original" is never chosen.
 */
function defaultEditionKey(book: CatalogueBook | undefined, savedPlaceWithoutEdition = false): string | null {
  const editions = (book?.editions ?? []).filter(edition => isEditionLanguageOffered(book?.id || '', edition) && !editionHold(book?.id || '', edition.key) && edition.availability?.chapterText !== false)
  const approved = editions.find(edition => edition.key === book?.defaultEditionKey)?.key
  const original = book ? editions.find(edition => edition.style === 'original' && edition.language === 'en' && !isMachineMadeOriginal(book.id, edition.key))?.key : undefined
  return (savedPlaceWithoutEdition ? original ?? approved : approved ?? original)
    ?? editions.find(edition => edition.style === 'modern' && edition.language === 'en')?.key
    ?? editions[0]?.key
    ?? null
}

const READER_HANDOFF_KEY = 'tinct:lab-reader-handoff'

interface Place { chapterNumber: number; pageIndex?: number; paragraphIndex: number; wordIndex: number; editionKey: string | null; compareEditionKey?: string | null; updatedAt?: number }

/** The reader's true place in a book: the reading-list target, else the merged position record. */
async function placeFor(bookId: string): Promise<Place | null> {
  const row = lastRows.get(bookId)
  if (row) return row.target
  if (!lastPositions) lastPositions = positionsWithProduction(await loadPositions(await readAuth()), await loadCatalogue())
  const books = await loadCatalogue()
  // Hidden books still resume at their place. Bible pins use biblical book
  // ids, so resolve the catalogue id exactly as the visible reading list does.
  const place = positionPlacesByBook(lastPositions, books, books.get('bible')?.readingStructure?.chapters).get(bookId)
  if (!place) return null
  return { chapterNumber: place.sequentialChapter, pageIndex: place.pageIndex, paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex, editionKey: place.primaryEditionKey ?? null, compareEditionKey: place.primaryEditionKey ? place.compareEditionKey ?? null : null, updatedAt: place.updatedAt }
}

/**
 * The reader took this book off their shelf entirely ("Remove from shelf", not Read later) since they last read it
 * (Anders, 30 Dec 2026: "if a book is entirely removed from shelf, it should open as a new book, not directly port you
 * into your last place"). The same rule as the shelf's own (readingNow.ts removedSince): reading the book again ends
 * it. The membership is the one the library last synced with the account, so a removal on another device counts.
 */
function takenOffShelfSinceRead(bookId: string, place: Place, viewer: string | null): boolean {
  // The shelf as it stands now on this device (every shelf action writes it at once; the library syncs it with the
  // account); the reading table's copy where the shelf store cannot be read.
  let membership: ShelfMembership | null = null
  try { membership = readShelfMembership(viewer) } catch { membership = lastMembership }
  if (!membership?.removed.includes(bookId)) return false
  const removedAt = membership.removedAt?.[bookId] ?? 0
  // Only a removal with a known time, not dated ahead of this clock: an undated removal (or one dated after a place
  // stamped ahead) could never be ended by reading again, and every opening would then start over (second review).
  if (!(removedAt > 0) || removedAt > Date.now()) return false
  // The latest reading of the book that this page can know of, read now: the reading table's row may be older than a
  // place written since (the reader opened, read, and came back to this page without reloading it).
  let stored = 0
  try { stored = readLabPositionLocal(LIBRARY_POSITION_DEVICE_ID).books[bookId]?.updatedAt ?? 0 } catch { stored = 0 }
  const readAt = Math.max(lastRows.get(bookId)?.lastActiveAt ?? 0, place.updatedAt ?? 0, stored)
  return removedSince(membership.removedAt, membership.removed, bookId, readAt)
}

/**
 * The edition this reader had beside `edition` in Compare when they left the
 * book (Anders, 26 Nov 2026: Danish beside English came back as English beside
 * English). It is saved with the place and belongs to the edition it was saved
 * with, so it opens only beside that one. Null when there is none, or when the
 * two can no longer be compared: the reader's hand-off check
 * (createReaderHandoffIntent) refuses a pair that does not line up, and a
 * refused hand-off would lose the place.
 */
function savedCompareEdition(bookId: string, place: Place | null, edition: string, readable: CatalogueBook['editions']): string | null {
  if (!place?.editionKey || !place.compareEditionKey || migrateWithheldEdition(bookId, place.editionKey) !== edition) return null
  const compare = migrateWithheldEdition(bookId, place.compareEditionKey)
  const comparable = (key: string) => readable.some(item => item.key === key && item.availability?.compare === true)
  return compare !== edition && comparable(edition) && comparable(compare) && !editionHold(bookId, compare) ? compare : null
}

/** Read-only spoiler permission, using the same account-scoped place as Continue. */
export async function introductionProgress(bookId: string): Promise<{ chapterNumber: number; completed: boolean }> {
  const table = await loadReadingTable()
  const place = await placeFor(bookId)
  // A finished book removed from the reader's books is still finished.
  return { chapterNumber: place?.chapterNumber ?? 0, completed: table.finished.some(book => book.bookId === bookId) || lastFinished.has(bookId) }
}

/**
 * The edition "Begin reading" opens, the one rule for readerDestination and
 * the introduction's "Your edition" picker: an explicit pick, else the saved
 * place's edition, else "New books open in" (and Danish reading languages)
 * for a book this reader has never opened, else the introduction's default,
 * else the approved default.
 */
async function openingEdition(
  bookId: string,
  preferredEdition?: string | null,
  choice?: { explicit?: boolean },
) {
  await knowNativeBook(bookId)
  await ensurePublicBook(bookId).catch(() => {})
  const [books, place] = await Promise.all([loadCatalogue(), placeFor(bookId).catch(() => null)])
  const book = books.get(bookId)
  const readable = (book?.editions ?? []).filter(edition => edition.availability?.chapterText !== false)
  const saved = place?.editionKey ? migrateWithheldEdition(bookId, place.editionKey) : null
  const preferred = preferredEdition && !editionHold(bookId, preferredEdition) ? preferredEdition : null
  // "New books open in" (profiles, social ship 2): only a book this reader has
  // never opened, and only without an explicit pick. Null while profiles are off.
  // 'modern' is also the column's default, so it counts only when chosen, or for
  // a reader from before Original became the default (effectiveNewBooksOpenIn);
  // otherwise the catalogue default (Original) opens.
  const newBooks = effectiveNewBooksOpenIn()
  const preferredDefault = !place && !choice?.explicit && (newBooks !== null || readingLanguages().includes('da'))
    ? newBookPrimaryEditionKey(bookId, readable.map(edition => ({ key: edition.key, style: edition.style ?? '', language: edition.language ?? '' })) as never, newBooks, readingLanguages()) ?? null
    : null
  const order = choice?.explicit ? [preferred, saved] : [saved, preferredDefault, preferred]
  const edition = order.find(key => key && readable.some(item => item.key === key)) ?? defaultEditionKey(book, Boolean(place && !place.editionKey))
  return { book, place, readable, edition }
}

/**
 * The edition the introduction's "Your edition" picker shows before the
 * reader picks one: exactly what Begin reading opens with no explicit pick.
 * Null for a reader's own book or a book with no readable edition.
 */
export async function initialEdition(bookId: string): Promise<string | null> {
  if (isUserBookId(bookId)) return null
  const { book, edition } = await openingEdition(bookId, null, { explicit: false })
  return book && edition ? edition : null
}

/**
 * The edition the introduction's "Compare with" shows beside `initialEdition`
 * before the reader picks one, when they left the book with a pair: exactly
 * what Begin reading opens with no explicit pick. Null when the book's own
 * default pair applies.
 */
export async function initialCompareEdition(bookId: string): Promise<string | null> {
  if (isUserBookId(bookId)) return null
  const { book, place, readable, edition } = await openingEdition(bookId, null, { explicit: false })
  return book && edition ? savedCompareEdition(bookId, place, edition, readable) : null
}

/**
 * Hand a book straight to the production reader, at the reader's place
 * (device merged with the account's cloud copy) in the edition it was read
 * in, else from the beginning in `preferredEdition`. Writes the same session
 * hand-off the production library writes and returns the URL to open; the
 * book page is the fallback when no readable edition is known.
 */
export async function readerDestination(
  bookId: string,
  preferredEdition?: string | null,
  /** From the introduction's edition dropdowns: an explicit pick wins over the saved edition. */
  choice?: { compare?: string | null; explicit?: boolean; compareExplicit?: boolean; catalogue?: ReadingTableLoadOptions['catalogue'] },
): Promise<string> {
  // A reader's own book opens at its own URL; the reader restores the place kept on this device.
  // A PDF read in its pages opens in Add a book's viewer (pdfEditions.ts).
  if (isUserBookId(bookId)) { const hex = userBookHex(bookId)!; return ownBookHref(hex, null, pdfEditionChoice(hex)) }
  // A tap on the discovery page can beat the reading table. Prime both openingEdition and its concurrent
  // placeFor lookup with the library's existing download so neither starts another copy of the catalogue.
  if (choice?.catalogue) await loadCatalogue(choice.catalogue)
  const { book, place, readable, edition } = await openingEdition(bookId, preferredEdition, choice)
  if (!book || !edition) return `/library?book=${encodeURIComponent(bookId)}&view=book-detail`
  const picked = choice?.compare && choice.compare !== edition && readable.some(item => item.key === choice.compare) && !editionHold(bookId, choice.compare) ? choice.compare : null
  // The reader's own pick on the book's page (an edition, or None) wins; else the edition they left beside this
  // one; else the page's default pair.
  const compare = choice?.compareExplicit ? picked : savedCompareEdition(bookId, place, edition, readable) ?? picked
  // Taken off the shelf since it was read: it opens as a new book, at its start, and its saved place is kept, not
  // resumed. The Contents and Notebook still show what was read (the record is untouched).
  const fresh = !!place && takenOffShelfSinceRead(bookId, place, (await readAuth()).userId)
  const intent = {
    kind: 'open-reader',
    ...(fresh ? { startFresh: true } : { resumeLatest: true }),
    bookId,
    primaryEditionKey: edition,
    ...(compare ? { compareEditionKey: compare } : {}),
    // The introduction's own Compare pick (an edition or None) is the reader's
    // choice; its default pair is only a default.
    ...(choice?.compareExplicit ? { compareChosen: true } : {}),
    // A new reader has already met the book in the library's introduction, so
    // they start on page one rather than on the reader's own cover page.
    savedPlace: place && !fresh
      ? { bookId, chapterNumber: place.chapterNumber, page: place.pageIndex ?? 0, paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex }
      : { bookId, chapterNumber: book.readingStructure?.chapters?.[0]?.number ?? 1, page: 0, paragraphIndex: 0, wordIndex: 0 },
  }
  try {
    sessionStorage.setItem(READER_HANDOFF_KEY, JSON.stringify(intent))
  } catch {
    return `/library?book=${encodeURIComponent(bookId)}&view=book-detail`
  }
  // So the library it returns to does not recap the book just left.
  writeReaderOrigin(storage('session'), bookId, Date.now())
  return '/reader'
}

interface ReadingTableLoadOptions {
  onCached?: (table: ReadingTable) => void
  /** The public page already requests this data; keep all catalogue entries. */
  catalogue?: Promise<{ books?: CatalogueBook[] }>
  /** Warm only public artwork while the account's remaining reads finish. */
  onArtwork?: (books: Array<Pick<ReadingTableBook, 'bookId' | 'cover' | 'tone'>>) => void
}

/** Every book in progress, newest first, and every finished book, for this viewer. */
export async function loadReadingTable(options: ReadingTableLoadOptions = {}): Promise<ReadingTable> {
  const catalogueReady = loadCatalogue(options.catalogue)
  catalogueReady.catch(() => {})
  // Books not served in this visitor's country stay off the desk (never off the account). The
  // library page's catalogue asks for them; this engine never adds a request of its own.
  const restrictedReady: Promise<ReadonlySet<string>> = pendingRestrictedBookIds() ?? Promise.resolve(new Set<string>())
  const auth = await readAuth()
  const cacheKey = 'tinct:library-2-table:' + (auth.userId ?? 'guest')
  // Resolve identity before reading its snapshot. Cached presentation never
  // supplies a resume target; that still comes from the merged position store.
  let cached: ReadingTable | null = null
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey) || 'null')
    if (parsed && Array.isArray(parsed.reading) && Array.isArray(parsed.finished)) cached = parsed
  } catch { /* Fresh reads remain authoritative. */ }
  // The book the reader just left leads the first paint, so the desk never
  // waits for the account reads to show it (they confirm it moments later).
  // Only a book read enough to be listed leads it (continueGate.ts): one opened and left at once does not.
  const justRead = justListed(justLeftReader(auth.userId), cached, readContinueGate(auth.userId))
  // An own book just read (the desktop reader and PDF viewer write it) needs no catalogue entry.
  const justOwn = !!justRead && isUserBookId(justRead.bookId)
  const needsCatalogue = !!justRead && !justOwn && !cached?.reading.some(book => book.bookId === justRead.bookId)
  const firstPaintRestricted: ReadonlySet<string> = cached || justOwn ? await restrictedForFirstPaint(restrictedReady) : new Set<string>()
  if (cached && !needsCatalogue) options.onCached?.(withoutRestrictedBooks(withJustRead(cached, justRead, null), firstPaintRestricted))
  else if (!cached && justOwn) options.onCached?.(withoutRestrictedBooks(withJustRead({ mode: 'returning', reading: [], finished: [] }, justRead, null), firstPaintRestricted))
  // Account reads do not need the catalogue: start them now, alongside its
  // download (1.6 MB), instead of after it. Same reads, same merge below.
  let catalogueBooks: Awaited<typeof catalogueReady> | null = null
  const warmArtwork = (positions: LabPositionState | null) => {
    if (!options.onArtwork || !positions) return
    catalogueReady.then(books => {
      const ids = new Set(Object.values(positions.books).map(place => catalogueBookIdForPlace(place, books, books.get('bible')?.readingStructure?.chapters)))
      const artwork = [...ids].flatMap(id => {
        const book = id ? books.get(id) : null
        return book ? [{ bookId: book.id, cover: bookCoverSrc({ bookId: book.id, art: book.art }), tone: book.cover?.background ?? null }] : []
      })
      // Warming is optional presentation work. It must not block or fail data
      // reconciliation, and never returns reading progress or recap text early.
      try { options.onArtwork?.(artwork) } catch { /* Artwork can still load on render. */ }
    }, () => {})
  }
  // Independent account reads start together; reconcile every mirror before
  // deriving the shelf, so slower memory/completion reads cannot paint stale data.
  const membershipReady = loadShelfMembership()
  // The reader's own books being read, shelved with Tinct's: this device's, and
  // the account's private copies and places (a book read on another device;
  // one removed there leaves here), userBook/ownSync.ts.
  const ownReady = ownReadingNowWithAccount(auth.userId, { token: auth.token }).catch(() => [] as Array<OwnShelfBook & { reading: OwnShelfReading }>)
  const positionsReady = loadPositions(auth, warmArtwork)
  const memoryReady = loadRecap({
    auth: readAuth,
    cloudFor: userId => createSupabaseReadingMemoryCloud(userId),
    // This view uses the merged sessions, not loadRecap's discarded excerpt
    // card. A chapter download and generation cannot improve the table here.
    loadChapter: async () => null,
    bookTitle: bookId => catalogueBooks?.get(bookId)?.title,
    online: isOnline,
    allowSummary: false,
  }).catch(() => null)
  // Completion marks and terminal progress records, as the production library; with them
  // the account's Continue gate (continueGate.ts), reconciled with this device's.
  const userId = auth.userId
  const completionsReady = userId && supabase ? supabase.from('user_data').select('key,value,rev').eq('user_id', userId).or(`key.like.book-completed:*,key.like.progress:*,key.eq.${CONTINUE_GATE_ROW}`).then(async ({ data, error }) => {
    if (error) return
    let gateRow: VersionedStorageRow | null = null
    for (const row of data ?? []) {
      if (row.key === CONTINUE_GATE_ROW) { gateRow = row as VersionedStorageRow; continue }
      if (row.value != null) localStorage.setItem(`tinct:${row.key}`, JSON.stringify(row.value))
      else localStorage.removeItem(`tinct:${row.key}`)
    }
    await reconcileContinueGate(userId, gateRow).catch(() => {})
  }, () => {}) : Promise.resolve()
  // Keep the reads' rejections handled while the catalogue is awaited.
  void Promise.allSettled([membershipReady, positionsReady, memoryReady, completionsReady])
  const books = await catalogueReady
  catalogueBooks = books
  if (needsCatalogue) options.onCached?.(withoutRestrictedBooks(withJustRead(cached ?? { mode: 'returning', reading: [], finished: [] } as ReadingTable, justRead, books.get(justRead!.bookId) ?? null), await restrictedForFirstPaint(restrictedReady)))
  const [positions, membership] = await Promise.all([positionsReady, membershipReady, memoryReady, completionsReady])
  lastCatalogue = books
  lastPositions = positionsWithProduction(positions, books)
  // One list for the reading table, My shelf and the reader's book switcher
  // (preReader/readingNow.ts): in progress, less what the reader took off it since.
  const list = readingNowList({
    memory: readDeviceReadingMemory(),
    viewer: auth.userId,
    positions: lastPositions,
    books: bookInfos(books),
    completedBookIds: completedBookIds(),
    membership,
    continued: readContinueGate(auth.userId),
  })
  // Removed books keep their place (placeFor); one taken off the shelf since it was read opens at its start
  // (takenOffShelfSinceRead).
  lastRows = new Map(list.inProgress.map(row => [row.bookId, row]))
  lastMembership = membership ?? null
  lastFinished = new Set((list.allFinished ?? list.finished).map(row => row.bookId))
  const table: ReadingTable = {
    mode: libraryModeFor(list),
    reading: list.readingNow.map(row => {
      const book = books.get(row.bookId)
      const selectedEdition = book?.editions.find(edition => edition.key === row.target.editionKey)
      const estimateBook = selectedEdition?.readingStructure ? { ...book, readingStructure: selectedEdition.readingStructure } : book
      const percent = wholeBookProgress(estimateBook, { chapterNumber: row.target.chapterNumber, paragraphIndex: row.target.paragraphIndex, page: row.target.pageIndex }, { finishedChapters: row.finishedChapters })
      return {
        bookId: row.bookId,
        title: book?.title ?? row.bookId,
        author: book?.author ?? '',
        cover: bookCoverSrc({ bookId: row.bookId, art: book?.art }),
        wordCount: selectedEdition?.wordCount ?? book?.wordCount ?? null,
        displayYear: book?.displayYear || '',
        tone: book?.cover?.background ?? null,
        chapterLabel: row.target.chapterLabel,
        // A long chapter label reads as its first sentence in the headline (the place line keeps it whole).
        headline: heroHeadline({ ...row, target: { ...row.target, chapterLabel: conciseChapterLabel(row.target.chapterLabel) } }),
        percent: typeof percent === 'number' && Number.isFinite(percent) ? percent : null,
        recap: row.recap,
        lastActiveAt: row.lastActiveAt,
      }
    }),
    // A finished book leaves the shelf only when removed after it was finished, from
    // 2026-10-20 ("Remove from my books", readingNow.ts removedFromFinished); older
    // removals of finished books stay ignored (2026-10-07), so those books stay.
    finished: list.finished.map(row => {
      const book = books.get(row.bookId)
      return { bookId: row.bookId, title: book?.title ?? row.bookId, author: book?.author ?? '', cover: bookCoverSrc({ bookId: row.bookId, art: book?.art }), finishedAt: row.finishedAt }
    }),
  }
  // Not served in this visitor's country: off the desk; the place itself stays as it is.
  const restricted = new Set([...await restrictedReady, ...[...books.values()].filter(book => book.restricted).map(book => book.id)])
  table.reading = table.reading.filter(book => !restricted.has(book.bookId))
  table.finished = table.finished.filter(book => !restricted.has(book.bookId))
  // An own book at its end is finished, as Tinct's are: on Finished, not on the reading table.
  const own = await ownReady
  table.reading = withOwnReading(table.reading, own.filter(book => !book.reading.finished))
  table.finished = withOwnFinished(table.finished, own.filter(book => book.reading.finished))
  if (table.reading.length) table.mode = 'returning'
  // Paint each book's stored "so far" summary with the table itself, so the
  // desk never flashes the position headline first (cache reads only).
  await Promise.all(table.reading.map(async book => {
    if (book.recap) return
    const cached = await summaryFor(book.bookId).catch(() => null)
    if (cached?.status === 'cached') book.recap = cached.text
  }))
  table.shelfReading = table.reading
  lastActive = new Map(table.reading.map(book => [book.bookId, book.lastActiveAt ?? 0]))
  if (!table.reading.length) table.mode = 'new'
  if ((await readAuth()).userId !== auth.userId) throw new Error('Account changed')
  if (auth.token) {
    const candidates = list.readingNow.filter(row => table.reading.some(book => book.bookId === row.bookId)).flatMap(row => {
      const request = summaryRequestFor(row, books.get(row.bookId))
      return request ? [{ request, lastActiveAt:row.session?.lastActiveAt ?? row.target.at ?? Date.now() }] : []
    })
    void prepareShelfRecaps(candidates,auth.token).catch(() => {})
  }
  try { localStorage.setItem(cacheKey, JSON.stringify(withoutOwnCovers(table))) } catch { /* Optional fast paint. */ }
  return table
}

/** An own book being read, as a reading-table row: the same fields as Tinct's books. */
export function ownTableBook(book: OwnShelfBook & { reading: OwnShelfReading }): ReadingTableBook {
  return {
    bookId: book.reading.bookId,
    title: book.title,
    author: book.author,
    cover: bookCoverSrc({ bookId: book.reading.bookId, ownCover: book.cover, storedCover: book.storedCover }),
    wordCount: book.reading.wordCount,
    displayYear: '',
    tone: null,
    chapterLabel: book.reading.chapterLabel,
    headline: book.reading.headline,
    percent: book.reading.percent,
    // No "so far" summary is kept for an own book on this device.
    recap: null,
    own: true,
    lastActiveAt: book.reading.lastActiveAt,
    ownKey: book.key,
    kind: book.kind,
    href: book.href,
  }
}

/** Own books at their end joined to Finished, most recently finished first (their place's time). */
export function withOwnFinished(finished: ReadingTableFinished[], own: ReadonlyArray<OwnShelfBook & { reading: OwnShelfReading }>): ReadingTableFinished[] {
  if (own.length === 0) return finished
  const rows: ReadingTableFinished[] = own.map(book => {
    const row = ownTableBook(book)
    return { bookId: row.bookId, title: row.title, author: row.author, cover: row.cover, finishedAt: book.reading.lastActiveAt, own: true, ownKey: row.ownKey, kind: row.kind, href: row.href }
  })
  const ids = new Set(rows.map(row => row.bookId))
  return [...finished.filter(row => !ids.has(row.bookId)), ...rows].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
}

/** Tinct's books and the reader's own in one row, most recently read first. */
export function withOwnReading(reading: ReadingTableBook[], own: ReadonlyArray<OwnShelfBook & { reading: OwnShelfReading }>): ReadingTableBook[] {
  if (own.length === 0) return reading
  return mergeReadingNow(reading, own.map(ownTableBook), row => row.bookId, row => row.lastActiveAt)
}

/**
 * The fast-paint snapshot without own books' covers: a full-size cover is a large
 * data: URL, and localStorage also keeps reading places. The fresh read paints them.
 */
function withoutOwnCovers(table: ReadingTable): ReadingTable {
  const strip = <T extends { own?: boolean; cover: string | null }>(rows: T[]) => rows.map(row => row.own ? { ...row, cover: null } : row)
  return { ...table, reading: strip(table.reading), finished: strip(table.finished), ...(table.shelfReading ? { shelfReading: strip(table.shelfReading) } : {}) }
}

/**
 * The book just left, when Continue lists it: already on this device's table, or read enough
 * (continueGate.ts). A book opened and left without reading does not lead the first paint.
 */
export function justListed<T extends { bookId: string }>(justRead: T | null, cached: Pick<ReadingTable, 'reading'> | null, gate: ContinueGate | null): T | null {
  if (!justRead || !gate) return justRead
  if (cached?.reading.some(book => book.bookId === justRead.bookId)) return justRead
  return gate.books[justRead.bookId] ? justRead : null
}

/** The book the reader was just in (the reader's library boot snapshot), if recent and this account's. */
function justLeftReader(userId: string | null): { bookId: string; title: string; chapterLabel: string; headline: string; lastReadAt: number } | null {
  const snapshot = readLabLibraryBootSnapshot()
  const hero = snapshot?.hero
  if (!snapshot || !hero || snapshot.userId !== userId) return null
  if (!hero.lastReadAt || Date.now() - hero.lastReadAt > JUST_READ_MS) return null
  return { bookId: hero.bookId, title: hero.title, chapterLabel: hero.chapterLabel, headline: hero.headline, lastReadAt: hero.lastReadAt }
}

/**
 * The device's table snapshot, led by the book the reader just left: a Tinct
 * book, or (desktop) an own book read in the reader or the PDF viewer, so
 * Continue opens what was read last before the account's table arrives.
 */
export function withJustRead(table: ReadingTable, justRead: ReturnType<typeof justLeftReader>, book: CatalogueBook | null): ReadingTable {
  if (!justRead) return table
  // An own book read since the snapshot was written leads instead.
  if (table.reading.some(row => row.own && row.bookId !== justRead.bookId && (row.lastActiveAt ?? 0) > justRead.lastReadAt)) return table
  const existing = table.reading.find(row => row.bookId === justRead.bookId)
  const own = isUserBookId(justRead.bookId)
  if (!existing && !book && !own) return table
  const lead: ReadingTableBook = existing
    ? !justRead.chapterLabel || justRead.chapterLabel === existing.chapterLabel
      ? existing
      // The cached row describes an older place: its percent, headline and
      // recap belong there, not where the reader just stopped.
      : { ...existing, chapterLabel: justRead.chapterLabel, headline: justRead.headline, percent: null, recap: null }
    : own
      ? {
          // Not on this device's table yet: its cover and facts arrive with the account's table.
          bookId: justRead.bookId,
          title: justRead.title,
          author: '',
          cover: null,
          wordCount: null,
          displayYear: '',
          tone: null,
          chapterLabel: justRead.chapterLabel,
          headline: justRead.headline,
          percent: null,
          recap: null,
          own: true,
          lastActiveAt: justRead.lastReadAt,
        }
      : {
        bookId: justRead.bookId,
        title: book?.title ?? justRead.title,
        author: book?.author ?? '',
        cover: bookCoverSrc({ bookId: justRead.bookId, art: book?.art }),
        wordCount: book?.wordCount ?? null,
        displayYear: book?.displayYear || '',
        tone: book?.cover?.background ?? null,
        chapterLabel: justRead.chapterLabel,
        headline: justRead.headline,
        percent: null,
        recap: null,
      }
  const reading = [lead, ...table.reading.filter(row => row.bookId !== justRead.bookId)]
  return { ...table, mode: 'returning', reading, shelfReading: reading }
}

function summaryRequestFor(row: ReadingListRow, book: CatalogueBook | undefined): LabRecapRequest | null {
  const { target } = row
  if (!target.editionKey) return null
  const edition = book?.editions.find(item => item.key === target.editionKey)
  // Prepared recaps stay English-only, including the offered Danish edition.
  if (edition?.language === 'da' || target.editionKey.endsWith('-da')) return null
  return {
    bookId: row.bookId,
    editionKey: target.editionKey,
    chapterNumber: target.chapterNumber,
    paragraphIndex: target.paragraphIndex,
    completed: row.progress === 'finished',
    // Match the automatic reader preparation's exact current-chapter scope.
    bookTitle: book?.title ?? row.bookId,
  }
}

/**
 * The "so far" summary for a book in progress, under the production rules.
 * `request: false` reads the cache only (for books merely scrolled past).
 */
export async function summaryFor(bookId: string, options: { request?: boolean } = {}): Promise<SummaryResult> {
  const row = lastRows.get(bookId)
  const books = await loadCatalogue()
  const book = books.get(bookId)
  const request = row ? summaryRequestFor(row, book) : null
  if (!row || !request) return { status: 'none', text: null }
  const key = recapCacheKey({
    bookId: request.bookId,
    editionKey: request.editionKey,
    chapterNumber: request.chapterNumber,
    paragraphIndex: request.paragraphIndex,
    paragraphCount: row.target.paragraphCount,
    completed: request.completed === true,
    previousChapterNumber: request.previousChapterNumber ?? null,
  })
  const originRecord = readReaderOrigin(storage('session'))
  const originBook = originRecord ? catalogueBookIdForPlace({ bookId: originRecord.bookId }, books) : null
  const permission = recapSummaryPermission({
    bookId,
    origin: originRecord && originBook ? { bookId: originBook, at: originRecord.at } : null,
    sessionLastActiveAt: row.session?.lastActiveAt ?? null,
    placeUpdatedAt: row.target.at,
    now: Date.now(),
  })
  const cached = permission.cache ? readStoredRecapSummary(storage('local'), key) : null
  if (cached) return { status: 'cached', text: cached }
  if (permission.reason === 'from-reader') return { status: 'from-reader', text: null }
  if (!options.request || !permission.request) return { status: 'recent', text: null }
  if (!isOnline()) return { status: 'offline', text: null }
  const pending = summaryOutcomes.get(key)
  if (pending) return pending
  const outcome = (async (): Promise<SummaryResult> => {
    const auth = await readAuth()
    const decision = decideLabAiAction({ signedIn: Boolean(auth.userId) })
    if (!decision.allowed) { trackFunnel('anon_limit_reached', { feature: 'recap' }); return { status: 'account-required', text: null } }
    const result = await requestLabRecapSummary({ request, token: auth.token }).catch(() => ({ ok: false as const, error: 'request failed' }))
    if (!result.ok) return { status: 'unavailable', text: null }
    if (decision.reason === 'free' && !result.response.cached) recordLabAiAction()
    if (!result.response.cached) {
      trackFunnelOnce('ai_first_use', { signed_in: Boolean(auth.userId), feature: 'recap' })
      if (auth.userId) trackFunnel('member_ai_use', { feature: 'recap' })
    }
    storeRecapSummary(storage('local'), key, result.response.summary, Date.now())
    return { status: 'fresh', text: result.response.summary }
  })()
  summaryOutcomes.set(key, outcome)
  void outcome.then(result => { if (result.status !== 'fresh' && result.status !== 'cached') summaryOutcomes.delete(key) })
  return outcome
}

/**
 * My shelf's × on a book being read or saved: off My shelf, its place kept. The viewer's
 * fast-paint snapshot is dropped with it, so the next refresh cannot paint the book back
 * before the account's membership is read (an added book's catalogue arrives later still).
 */
export async function removeFromShelf(bookId: string) {
  const auth = await readAuth()
  const at = removalTime(bookId)
  const result = at > Date.now() ? await setSavedBook(bookId, false, { at }) : await setSavedBook(bookId, false)
  storage('local')?.removeItem('tinct:library-2-table:' + (auth.userId ?? 'guest'))
  forgetLabLibraryBootBook(bookId)
  lastRows.delete(bookId)
  return result
}

/**
 * Explicit shelf action: only a hide timestamp changes; saved places stay intact. A Tinct book
 * goes to Saved for later (Read later). An own book does too unless `saved: false` (My shelf's
 * "Remove from Currently reading", Anders 2026-10-21): then it stays only under My private uploads.
 */
export async function hideFromReadingNow(bookId: string, { saved = true }: { saved?: boolean } = {}): Promise<void> {
  if (!bookId || bookId.length > 80) throw new Error('Invalid book')
  const auth = await readAuth()
  // Sync visibility through the owner-only shelf store; private files and places stay intact.
  if (isUserBookId(bookId)) {
    const at = removalTime(bookId)
    hideOwnFromReadingTable(userBookHex(bookId)!, at, { saved })
    await setSavedBook(bookId, saved, { tableHidden: true, ...(auth.userId ? { expectedOwner: auth.userId } : {}), at })
    if ((await readAuth()).userId !== auth.userId) throw new Error('Account changed')
    storage('local')?.removeItem('tinct:library-2-table:' + (auth.userId ?? 'guest'))
    forgetLabLibraryBootBook(bookId)
    return
  }
  const local = readLabPositionLocal(LIBRARY_POSITION_DEVICE_ID)
  if (local.owner && local.owner !== auth.userId) throw new Error('Account changed')
  const at = removalTime(bookId)
  await setSavedBook(bookId, true, { tableHidden: true, ...(at > Date.now() ? { at } : {}) })
  if ((await readAuth()).userId !== auth.userId) throw new Error('Account changed')
  const next = withHiddenFromReadingNow({ ...local, owner: auth.userId }, bookId, Math.max(Date.now(), at))
  const stored = writeLabPositionLocal(next)
  // Invalidate only this viewer's fast-paint snapshot before the next fresh load.
  storage('local')?.removeItem('tinct:library-2-table:' + (auth.userId ?? 'guest'))
  forgetLabLibraryBootBook(bookId)
  lastRows.delete(bookId)
  if (auth.token && isOnline()) await putLabPositionCloud(auth.token, stored)
}

/**
 * The library page's account state follows Supabase: its `signed-in` class (set by
 * boot.js from the signed-in cookie before anything loads) is corrected when the
 * session resolves and changes on sign-in or sign-out, and `library2:auth` tells
 * the page, so Add to Tinct (add-to-tinct.js) appears or goes without a reload.
 */
export function syncLibraryAuth(signedIn: boolean, doc: Document = document): boolean {
  const root = doc.documentElement
  if (root.classList.contains('signed-in') === signedIn) return false
  root.classList.toggle('signed-in', signedIn)
  doc.defaultView?.dispatchEvent(new CustomEvent('library2:auth', { detail: { signedIn } }))
  return true
}
/** Whether this browser still holds a Supabase session (read directly: no lock, no network). */
function hasStoredSession(): boolean {
  try {
    const key = (supabase?.auth as unknown as { storageKey?: unknown })?.storageKey
    return typeof key === 'string' && Boolean(localStorage.getItem(key))
  } catch { return false }
}
if (supabase && typeof document !== 'undefined') {
  try {
    supabase.auth.onAuthStateChange?.((event, session) => {
      const signedIn = libraryAuthSignedIn(event, session, hasStoredSession())
      if (signedIn !== null) syncLibraryAuth(signedIn)
    })
  } catch { /* the boot-time class stays */ }
}

// Loaded as a standalone script by public/lab/library_2/reading-table.js; the
// production build strips unused entry exports, so the API is published here.
/** Read the same loaded table as readerDestination, without starting another fetch or a handoff. */
function hasReadingPlace(bookId: string): boolean {
  // A title-page glance creates a session at the first word without a saved place. Match the first-opening
  // check in openNewReaderBook for both the hero label and its click, even before a book joins the desk.
  const place = lastRows.get(bookId)?.target ?? (lastPositions && lastCatalogue
    ? positionPlacesByBook(lastPositions, lastCatalogue, lastCatalogue.get('bible')?.readingStructure?.chapters).get(bookId)
    : null)
  if (!place) return false
  const chapter = 'sequentialChapter' in place ? place.sequentialChapter : place.chapterNumber
  return chapter > 1 || (place.pageIndex ?? 0) > 0 || place.paragraphIndex > 0 || place.wordIndex > 0
}
;(window as Window & { __tinctLibraryTwoReading?: unknown }).__tinctLibraryTwoReading = { hasReadingPlace, loadReadingTable, summaryFor, readerDestination, initialEdition, initialCompareEdition, loadSavedBooks, setSavedBook, removeFromShelf, hideFromReadingNow, introductionProgress, addCatalogueBook }
