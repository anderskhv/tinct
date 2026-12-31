import { editionHold } from '../data/editionAvailability'
import { isAudioHeld, isBookDiscoverable, isBookSearchable, isEditionDiscoverable } from '../data/audioAvailability'
import { BOOKS } from '../data/bookRegistry'
import { isEditionWithheld } from '../data/withheldEditions'
import { publisherPermission } from '../data/publisherPermissions'
import { danishAuthorNamesFor, danishTitlesFor } from '../data/danishTitles'
import {
  LIBRARY_BOOK_META_BY_ID,
  LIBRARY_HOUSES,
  LIBRARY_SHELVES,
  getBookDisplayYear,
} from '../data/libraryTaxonomy'
import type { Book, Edition, EditionKey, Language, Style } from '../types'
import { defaultCompareEditionKey, defaultPrimaryEditionKey } from '../data/editionDefaults'
import { COVER_ART_WIDTHS, coverArtSrc } from '../../public/lab/book-cover.js'

const FALLBACK_COVER_BACKGROUND = '#2c2417'
const FALLBACK_COVER_ACCENT = '#c9a45c'

export type PreReaderEditionProvenance =
  | 'human-translation'
  | 'authorial-original'
  | 'published-edition'
  | 'tinct-ai-adaptation'

export interface PreReaderCoverViewModel {
  kind: 'generated'
  background: string
  accent: string
}

/**
 * Real cover art shipped as an app asset (2:3, 540×810 WebP, with a 1080×1620
 * 2× for every approved cover), its URL carrying the covers' version tag (`?v=`,
 * book-cover.js COVER_ART_TAG).
 * The art carries its own title and author, so the cover component is the
 * image alone. Books without art keep the generated typographic placeholder.
 */
export interface PreReaderCoverArt {
  src: string
  srcSet: string
}

/**
 * Cover art under public/covers/v2: the whole published collection. Every
 * registered book ships a 540×810 WebP named after its registry id, so the
 * list is derived from BOOKS rather than hand-maintained — a new book without
 * art fails the asset test in labCoverArt.test.ts instead of silently falling
 * back to the typographic placeholder.
 */
export const LAB_COVER_ART_BOOK_IDS: readonly string[] = BOOKS.map(book => book.id)

/**
 * The five Conjecture Institute books keep their own covers, which have no
 * 2× copy (540×810 only).
 */
export const LAB_COVER_ART_1X_ONLY_BOOK_IDS: readonly string[] = [
  'the-sovereign-child',
  'lords-of-the-cosmos',
  'bold-conjectures-volume-1',
  'bold-conjectures-volume-2',
  'the-farthest-reaches',
]

/**
 * Covers with a 1080×1620 2× copy: since 1 Dec 2026 every approved cover
 * (DECISIONS.md, 30 Nov 2026). The @2x file is the approved cover itself,
 * byte for byte; the 540×810 1× is it resized. The srcset names both by width
 * (540w, 1080w), so a surface with `sizes` (the book switcher's 32 px rows)
 * takes the 1×, and the library's hero and introduction (about 300 CSS px, so
 * 600+ device px) take the 2× (lab/library_2/cover-assets.js coverSources).
 */
export const LAB_COVER_ART_2X_BOOK_IDS: readonly string[] = BOOKS
  .map(book => book.id)
  .filter(id => !LAB_COVER_ART_1X_ONLY_BOOK_IDS.includes(id))

/**
 * The popular shelf, in shelf order (left to right). The first eight are the
 * row a phone shows; the rest carry it across a wide desktop, where eight
 * covers leave a wide empty band at the right of the track. How many of them
 * a given viewport shows is `popularShelfSize` in lab/library-model.js.
 */
export const LAB_POPULAR_BOOK_IDS: readonly string[] = [
  'frankenstein',
  'odyssey',
  'jekyll-and-hyde',
  'pride-and-prejudice',
  'meditations',
  'crime-and-punishment',
  'jane-eyre',
  'the-prince',
  'julius-caesar',
  'candide',
]

export function labCoverArt(bookId: string): PreReaderCoverArt | null {
  if (!LAB_COVER_ART_BOOK_IDS.includes(bookId)) return null
  const src = coverArtSrc(bookId)
  const srcSet = LAB_COVER_ART_2X_BOOK_IDS.includes(bookId)
    ? `${src} ${COVER_ART_WIDTHS.oneX}w, ${coverArtSrc(bookId, { twoX: true })} ${COVER_ART_WIDTHS.twoX}w`
    : `${src} 1x`
  return { src, srcSet }
}

export interface PreReaderAvailability {
  cover: boolean
  chapterText: boolean
  audio: boolean
  compare: boolean
  optionalPreface: boolean
}

export interface PreReaderEditionViewModel {
  discoveryAvailable?: boolean
  audioHeld?: boolean
  key: EditionKey
  language: Language
  style: Style
  label: string
  translator: string | null
  year: number | null
  aligned: boolean
  group: 'human' | 'modern'
  provenance: PreReaderEditionProvenance
  provenanceLabel: string
  availability: Pick<PreReaderAvailability, 'chapterText' | 'audio' | 'compare'>
}

export interface PreReaderBookViewModel {
  discoveryAvailable?: boolean
  /** Found by a typed search, even while held from the shelves (SEARCH_ONLY_BOOKS). */
  searchAvailable?: boolean
  id: string
  title: string
  author: string
  /** Other titles readers know the book by (registry `altTitles`), searched as titles in the library. */
  altTitles?: string[]
  /** The book's titles in a language it can be read in (data/danishTitles.ts: only with a live Danish edition), searched as titles; the first is the one to show. */
  localTitles?: { da: string[] }
  /** The author's name as other languages spell it ("Platon"), searched as the author's name (every book, Danish edition or not). */
  localAuthors?: { da: string[] }
  summary: string
  /** One-line description from the library taxonomy (falls back to the first sentence of the summary). */
  blurb: string
  displayYear: string
  wordCount: number | null
  cover: PreReaderCoverViewModel
  art: PreReaderCoverArt | null
  shelfIds: string[]
  houseIds: string[]
  topics: string[]
  editions: PreReaderEditionViewModel[]
  /** Approved default editions (2026-09-25); a reader's saved edition wins. */
  defaultEditionKey: string | null
  defaultCompareEditionKey: string | null
  availability: PreReaderAvailability
  catalogueIndex: number
}

export interface PreReaderShelfViewModel {
  id: string
  title: string
  subtitle: string
  hue: number
  books: PreReaderBookViewModel[]
}

export interface PreReaderHouseViewModel {
  id: string
  title: string
  subtitle: string
  hue: number
  shelves: PreReaderShelfViewModel[]
}

export interface PreReaderCatalogue {
  books: PreReaderBookViewModel[]
  booksById: ReadonlyMap<string, PreReaderBookViewModel>
  houses: PreReaderHouseViewModel[]
}

export interface SerializablePreReaderCatalogue {
  books: PreReaderBookViewModel[]
  houses: Array<Omit<PreReaderHouseViewModel, 'shelves'> & {
    shelves: Array<Omit<PreReaderShelfViewModel, 'books'> & { bookIds: string[] }>
  }>
  /** Popular shelf order; only published ids. */
  popular: string[]
}

export interface BookDetailViewModel {
  book: PreReaderBookViewModel
  facts: {
    displayYear: string | null
    wordCount: number | null
    editionCount: number
    languages: Language[]
  }
}

export interface EditionSelectionViewModel {
  bookId: string
  title: string
  selectedEditionKey: EditionKey
  humanEditions: PreReaderEditionViewModel[]
  modernEditions: PreReaderEditionViewModel[]
  compareOptions: PreReaderEditionViewModel[]
}

export interface SavedReaderPlaceInput {
  bookId: string
  chapterNumber: number
  page?: number
  paragraphIndex?: number
  wordIndex?: number
  /** Identity of the edition used for these coordinates; absent on legacy places. */
  contentRevision?: string
  contentRecovery?: {
    editionKey: string
    contentRevision: string
    chapterNumber: number
    paragraphIndex: number
    wordIndex: number
  }
}

export interface SavedProgressInput extends SavedReaderPlaceInput {
  editionKey?: EditionKey
  percent?: number
  updatedAt?: number
}

export interface ReadingHistoryInput {
  bookId: string
  lastReadAt: number
  summary?: string
}

export interface ReturningReaderViewModel {
  book: PreReaderBookViewModel
  editionKey: EditionKey
  percent: number | null
  lastReadAt: number | null
  historySummary: string | null
  savedPlace: SavedReaderPlaceInput
  handoff: ReaderHandoffIntent
}

export interface ReaderHandoffSelection {
  bookId: string
  primaryEditionKey: EditionKey
  compareEditionKey?: EditionKey
  /**
   * The Compare edition (or its absence) is the reader's own explicit pick,
   * e.g. "None" in the library introduction. Without it, Compare is a default.
   */
  compareChosen?: boolean
  audioEditionKey?: EditionKey
  savedPlace?: SavedReaderPlaceInput
  /** Begin the first rendered page exactly at savedPlace (share-link starts only). */
  startAtSavedPlace?: boolean
  /** Library Continue resolves the latest position, unlike explicit passage links. */
  resumeLatest?: boolean
  /**
   * A book the reader took off their shelf since last reading it opens as a new book (Anders, 30 Dec 2026): at its
   * first chapter's start, never moved to the saved place, which stays kept. Only with a place at the book's start.
   */
  startFresh?: boolean
}

export interface ReaderHandoffIntent {
  kind: 'open-reader'
  bookId: string
  primaryEditionKey: EditionKey
  compareEditionKey?: EditionKey
  /**
   * The Compare edition (or its absence) is the reader's own explicit pick,
   * e.g. "None" in the library introduction. Without it, Compare is a default.
   */
  compareChosen?: boolean
  audioEditionKey?: EditionKey
  savedPlace?: SavedReaderPlaceInput
  /** One-use document handoff flag; never stored as the user's reading position. */
  startAtSavedPlace?: boolean
  /** Library Continue resolves the latest position, unlike explicit passage links. */
  resumeLatest?: boolean
  /** Opens as a new book at its start; the saved place is kept and not resumed (ReaderHandoffSelection.startFresh). */
  startFresh?: boolean
}

function firstSentence(text: string): string {
  const match = text.match(/^.*?[.!?](?=\s|$)/)
  return (match ? match[0] : text).trim()
}

function unique(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value?.trim())))]
}

function provenanceFor(edition: Edition, bookId: string): Pick<PreReaderEditionViewModel, 'group' | 'provenance' | 'provenanceLabel'> {
  // In-copyright books published by permission are never called public domain.
  const permission = publisherPermission(bookId)
  if (permission && edition.style === 'original') {
    return { group: 'human', provenance: 'published-edition', provenanceLabel: `Published by ${permission.publisher}, with permission` }
  }
  if (edition.style === 'modern') {
    return { group: 'modern', provenance: 'tinct-ai-adaptation', provenanceLabel: 'Line-by-line AI-based translation' }
  }
  if (edition.translator) {
    return {
      group: 'human',
      provenance: 'human-translation',
      provenanceLabel: `Human translation by ${edition.translator}`,
    }
  }
  if (edition.style === 'original') {
    return { group: 'human', provenance: 'authorial-original', provenanceLabel: 'Original public-domain text' }
  }
  return { group: 'human', provenance: 'published-edition', provenanceLabel: 'Published public-domain edition' }
}

function editionViewModels(editions: Edition[], bookId: string): PreReaderEditionViewModel[] {
  const comparableKeys = new Set(
    editions.filter(edition => edition.aligned).map(edition => edition.key),
  )
  return editions.map(edition => ({
    key: edition.key,
    language: edition.language,
    style: edition.style,
    label: edition.label,
    translator: edition.translator || null,
    year: edition.year ?? null,
    aligned: edition.aligned,
    ...provenanceFor(edition, bookId),
    availability: {
      // BOOKS is the publication boundary. The exhaustive asset test enforces
      // that every registered edition has renderable chapter content.
      chapterText: true,
      audio: edition.hasAudio === true,
      compare: edition.aligned && comparableKeys.size > 1,
    },
  }))
}

function bookViewModel(book: Book, catalogueIndex: number): PreReaderBookViewModel {
  const meta = LIBRARY_BOOK_META_BY_ID[book.id]
  if (!meta) throw new Error(`Published book ${book.id} is missing library taxonomy metadata`)
  const invalidShelf = meta.shelves.find(shelfId => !LIBRARY_SHELVES[shelfId])
  if (invalidShelf) throw new Error(`Published book ${book.id} references unknown shelf ${invalidShelf}`)
  const houseIds = LIBRARY_HOUSES
    .filter(house => meta.shelves.some(shelfId => house.shelves.includes(shelfId)))
    .map(house => house.id)
  if (!houseIds.length) throw new Error(`Published book ${book.id} is not classified into a library house`)

  // A withdrawn edition leaves the registry, but the catalogue is a built
  // artifact served under a hand-maintained cache-busting version: a stale copy
  // can keep offering an edition whose text is already 404. Filtering here
  // means that even a catalogue built while the registry still listed one would
  // not put it in front of a reader.
  // A book already in modern English (noModernEdition) never shows a modern edition.
  const publishedEditions = book.editions.filter(edition => !isEditionWithheld(book.id, edition.key)
    && !(book.noModernEdition && (edition.style === 'modern' || edition.key === 'modern-en')))
  const editions = editionViewModels(publishedEditions, book.id).map(edition => ({ ...edition, discoveryAvailable: isEditionDiscoverable(book.id, edition), audioHeld: isAudioHeld(book.id, edition.key) }))
  const discoverable = editions.filter(edition => edition.discoveryAvailable)
  const defaultEditionKey = defaultPrimaryEditionKey(book.id, discoverable.length ? discoverable : editions)
  const summary = book.description?.trim() || meta.blurb?.trim() || `${book.title} by ${book.author}.`
  const blurb = meta.blurb?.trim() || firstSentence(summary)
  const cover = {
    kind: 'generated' as const,
    background: book.coverColor || FALLBACK_COVER_BACKGROUND,
    accent: book.coverAccent || FALLBACK_COVER_ACCENT,
  }
  return {
    id: book.id,
    title: book.title.trim(),
    author: book.author.trim(),
    ...(book.altTitles?.length ? { altTitles: book.altTitles.map(title => title.trim()) } : {}),
    // Danish titles find a book only while readers can read it in Danish (an offered, unheld
    // Danish edition: OFFERED_DANISH_EDITIONS via isEditionDiscoverable), so a book lights up
    // by its Danish title the day its Danish edition publishes (Anders, 2026-11-13).
    ...(danishTitlesFor(book.id).length && editions.some(edition => edition.language === 'da' && edition.discoveryAvailable)
      ? { localTitles: { da: danishTitlesFor(book.id) } } : {}),
    ...(danishAuthorNamesFor(book.author).length ? { localAuthors: { da: danishAuthorNamesFor(book.author) } } : {}),
    summary,
    blurb,
    displayYear: getBookDisplayYear(book, meta),
    wordCount: book.wordCount ?? null,
    cover,
    art: labCoverArt(book.id),
    shelfIds: [...meta.shelves],
    houseIds,
    topics: unique([
      meta.tradition,
      meta.form,
      meta.era,
      ...meta.themes,
      ...meta.shelves.flatMap(shelfId => [LIBRARY_SHELVES[shelfId].title, LIBRARY_SHELVES[shelfId].sub]),
      ...houseIds.flatMap(houseId => {
        const house = LIBRARY_HOUSES.find(candidate => candidate.id === houseId)
        return [house?.title, house?.sub]
      }),
    ]),
    editions,
    defaultEditionKey: defaultEditionKey ?? null,
    defaultCompareEditionKey: defaultCompareEditionKey(book.id, discoverable.filter(edition => edition.availability.compare), defaultEditionKey, book.year) ?? null,
    availability: {
      cover: true,
      chapterText: editions.some(edition => edition.availability.chapterText),
      audio: editions.some(edition => edition.availability.audio),
      compare: editions.some(edition => edition.availability.compare),
      // Published books are required to have an English onboarding asset;
      // the exhaustive asset test below guards that publication contract.
      optionalPreface: true,
    },
    discoveryAvailable: isBookDiscoverable(book.id),
    searchAvailable: isBookSearchable(book.id),
    catalogueIndex,
  }
}

/**
 * A shelf's books in the shelf's own order where the taxonomy gives it one (`LibraryShelf.order`): the
 * books it names first, in that order, then the others as they came. Without one, as they came (the
 * registry's order).
 */
function inShelfOrder<T extends { id: string }>(books: T[], order: readonly string[] | undefined): T[] {
  if (!order?.length) return books
  const place = (book: T) => { const at = order.indexOf(book.id); return at < 0 ? order.length : at }
  return [...books].sort((a, b) => place(a) - place(b))
}

export function buildPreReaderCatalogue(): PreReaderCatalogue {
  const books = BOOKS.map(bookViewModel)
  const booksById = new Map(books.map(book => [book.id, book]))
  const houses = LIBRARY_HOUSES.map(house => ({
    id: house.id,
    title: house.title,
    subtitle: house.sub,
    hue: house.hue,
    shelves: house.shelves.map(shelfId => {
      const shelf = LIBRARY_SHELVES[shelfId]
      return {
        id: shelfId,
        title: shelf.title,
        subtitle: shelf.sub,
        hue: shelf.hue,
        books: inShelfOrder(books.filter(book => book.discoveryAvailable !== false && book.shelfIds.includes(shelfId)), shelf.order),
      }
    }).filter(shelf => shelf.books.length > 0),
  })).filter(house => house.shelves.length > 0)
  return { books, booksById, houses }
}

export const PRE_READER_CATALOGUE = buildPreReaderCatalogue()

export function serializePreReaderCatalogue(
  catalogue: PreReaderCatalogue = PRE_READER_CATALOGUE,
): SerializablePreReaderCatalogue {
  return {
    books: catalogue.books,
    houses: catalogue.houses.map(house => ({
      id: house.id,
      title: house.title,
      subtitle: house.subtitle,
      hue: house.hue,
      shelves: house.shelves.map(shelf => ({
        id: shelf.id,
        title: shelf.title,
        subtitle: shelf.subtitle,
        hue: shelf.hue,
        bookIds: shelf.books.map(book => book.id),
      })),
    })),
    popular: LAB_POPULAR_BOOK_IDS.filter(id => catalogue.booksById.has(id)),
  }
}

function normalized(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

function searchScore(book: PreReaderBookViewModel, rawQuery: string): number {
  const query = normalized(rawQuery)
  if (!query) return 1
  const title = normalized(book.title)
  const author = normalized(book.author)
  const topics = normalized([book.summary, ...book.topics].join(' '))
  const tokens = query.split(/\s+/).filter(Boolean)
  let score = 0
  if (title === query) score += 10_000
  else if (title.startsWith(query)) score += 5_000
  else if (title.includes(query)) score += 2_500
  if (author === query) score += 8_000
  else if (author.startsWith(query)) score += 4_000
  else if (author.includes(query)) score += 2_000
  for (const token of tokens) {
    if (title.split(/\s+/).includes(token)) score += 900
    else if (title.includes(token)) score += 500
    if (author.split(/\s+/).includes(token)) score += 700
    else if (author.includes(token)) score += 350
    if (topics.includes(token)) score += 100
  }
  return tokens.every(token => `${title} ${author} ${topics}`.includes(token)) ? score : 0
}

export function searchPreReaderBooks(
  query: string,
  catalogue: PreReaderCatalogue = PRE_READER_CATALOGUE,
): PreReaderBookViewModel[] {
  if (!query.trim()) return catalogue.books.filter(book => book.discoveryAvailable !== false)
  return catalogue.books.filter(book => (book.searchAvailable ?? book.discoveryAvailable) !== false)
    .map(book => ({ book, score: searchScore(book, query) }))
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || a.book.catalogueIndex - b.book.catalogueIndex)
    .map(result => result.book)
}

export function getBookDetailViewModel(
  bookId: string,
  catalogue: PreReaderCatalogue = PRE_READER_CATALOGUE,
): BookDetailViewModel | null {
  const book = catalogue.booksById.get(bookId)
  if (!book) return null
  return {
    book,
    facts: {
      displayYear: book.displayYear || null,
      wordCount: book.wordCount,
      editionCount: book.editions.length,
      languages: [...new Set(book.editions.map(edition => edition.language))],
    },
  }
}

function defaultEdition(book: PreReaderBookViewModel): PreReaderEditionViewModel | undefined {
  return book.editions.find(edition => edition.key === book.defaultEditionKey) || book.editions[0]
}

export function getEditionSelectionViewModel(
  bookId: string,
  selectedEditionKey?: EditionKey,
  catalogue: PreReaderCatalogue = PRE_READER_CATALOGUE,
): EditionSelectionViewModel | null {
  const book = catalogue.booksById.get(bookId)
  if (!book) return null
  const available = book.editions.filter(edition => !editionHold(bookId, edition.key))
  const selected = available.find(edition => edition.key === selectedEditionKey) || available.find(edition => edition.key === book.defaultEditionKey) || available[0]
  if (!selected) return null
  return {
    bookId: book.id,
    title: book.title,
    selectedEditionKey: selected.key,
    humanEditions: available.filter(edition => edition.group === 'human'),
    modernEditions: available.filter(edition => edition.group === 'modern'),
    compareOptions: selected.aligned
      ? available.filter(edition => edition.key !== selected.key && edition.availability.compare)
      : [],
  }
}

function validPlace(place: SavedReaderPlaceInput | undefined, bookId: string): place is SavedReaderPlaceInput {
  return Boolean(
    place
    && place.bookId === bookId
    && Number.isInteger(place.chapterNumber)
    && place.chapterNumber >= 1
    && (place.page === undefined || (Number.isInteger(place.page) && place.page >= 0))
    && (place.paragraphIndex === undefined || (Number.isInteger(place.paragraphIndex) && place.paragraphIndex >= 0))
    && (place.wordIndex === undefined || (Number.isInteger(place.wordIndex) && place.wordIndex >= 0)),
  )
}

export function createReaderHandoffIntent(
  selection: ReaderHandoffSelection,
  catalogue: PreReaderCatalogue = PRE_READER_CATALOGUE,
): ReaderHandoffIntent | null {
  const book = catalogue.booksById.get(selection.bookId)
  const primary = book?.editions.find(edition => edition.key === selection.primaryEditionKey)
  if (!book || !primary?.availability.chapterText) return null

  const intent: ReaderHandoffIntent = {
    kind: 'open-reader',
    bookId: book.id,
    primaryEditionKey: primary.key,
  }
  if (selection.compareEditionKey) {
    const compare = book.editions.find(edition => edition.key === selection.compareEditionKey)
    if (!primary.aligned || !compare || compare.key === primary.key || !compare.availability.compare) return null
    intent.compareEditionKey = compare.key
  }
  if (selection.compareChosen === true) intent.compareChosen = true
  if (selection.audioEditionKey) {
    const audio = book.editions.find(edition => edition.key === selection.audioEditionKey)
    if (!audio?.availability.audio) return null
    intent.audioEditionKey = audio.key
  }
  if (selection.savedPlace) {
    if (!validPlace(selection.savedPlace, book.id)) return null
    intent.savedPlace = { ...selection.savedPlace }
    const place = selection.savedPlace
    const atStart = (place.paragraphIndex ?? 0) === 0 && (place.wordIndex ?? 0) === 0 && (place.page ?? 0) === 0
    if (selection.startAtSavedPlace === true) intent.startAtSavedPlace = true
    else if (selection.startFresh === true && atStart) intent.startFresh = true
    else if (selection.resumeLatest === true) intent.resumeLatest = true
  }
  return intent
}

export function buildReturningReaderViewModel(
  progress: SavedProgressInput[],
  history: ReadingHistoryInput[],
  catalogue: PreReaderCatalogue = PRE_READER_CATALOGUE,
): ReturningReaderViewModel[] {
  const historyByBook = new Map(history.map(entry => [entry.bookId, entry]))
  return progress.flatMap(entry => {
    const book = catalogue.booksById.get(entry.bookId)
    if (!book || !validPlace(entry, entry.bookId)) return []
    const edition = book.editions.find(candidate => candidate.key === entry.editionKey) || defaultEdition(book)
    if (!edition) return []
    const savedPlace = {
      bookId: book.id,
      chapterNumber: entry.chapterNumber,
      ...(entry.page === undefined ? {} : { page: entry.page }),
      ...(entry.paragraphIndex === undefined ? {} : { paragraphIndex: entry.paragraphIndex }),
      ...(entry.wordIndex === undefined ? {} : { wordIndex: entry.wordIndex }),
      ...(entry.contentRevision === undefined ? {} : { contentRevision: entry.contentRevision }),
      ...(entry.contentRecovery === undefined ? {} : { contentRecovery: entry.contentRecovery }),
    }
    const handoff = createReaderHandoffIntent({
      bookId: book.id,
      primaryEditionKey: edition.key,
      savedPlace,
    }, catalogue)
    if (!handoff) return []
    const historyEntry = historyByBook.get(book.id)
    return [{
      book,
      editionKey: edition.key,
      percent: entry.percent === undefined ? null : Math.max(0, Math.min(100, entry.percent)),
      lastReadAt: entry.updatedAt ?? historyEntry?.lastReadAt ?? null,
      historySummary: historyEntry?.summary?.trim() || null,
      savedPlace,
      handoff,
    }]
  }).sort((a, b) => (b.lastReadAt ?? 0) - (a.lastReadAt ?? 0))
}
