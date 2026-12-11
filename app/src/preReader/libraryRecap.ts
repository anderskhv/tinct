/**
 * Returning-reader helpers for the locked /lab library.
 *
 * Pure functions over the reading-memory public API and the reader's own
 * position store: which books are being read (and which are finished), where
 * "Continue" must land for each of them, and what the hero says. Nothing here
 * fabricates: chapter labels are the ones the reader recorded, the headline
 * says where in the chapter the reader is from the recorded paragraph and the
 * chapter's length ("You’re in the middle of Proverbs 17"), and "finished" is
 * only ever the session's own completed state, the reader's finished-chapter
 * record, or the app's own `book-completed` mark.
 *
 * Two stores, one target. Reading memory records sessions for the recap; the
 * reader's position store (`tinct-lab-position`, per-book records plus
 * `lastSettledBookId`) is the reader's own truth about where it last was —
 * it is written on every page turn, dwell and hide, while a memory session
 * only advances when the rendered page changes. Continue therefore resumes at
 * whichever record is newer, and the recap text is shown only when it
 * describes that place.
 */
import { summaryMatchesSession, visibleToViewer, type ReadingMemoryState, type ReadingSession } from '../readingMemory'
import { READING_SESSION_GAP_MS } from '../readingMemory/recorder'
import { biblicalBookId, parseBiblicalPlaceTitle } from '../lab/labPosition'
import type { LabBookPlace, LabPositionState } from '../lab/labPosition'
import { normalizeChapterTitle } from '../../public/lab/chapter-title.js'
import { isPublicBookId } from '../../public/lab/public-books.js'
import { chapterProgress, includesPreviousChapter, positionLine, type ChapterProgress } from './recapPosition'
import { isBookFinished } from './bookFinished'

export type LibraryMode = 'new' | 'returning'

export interface LibraryChapterRef {
  number: number
  title: string
  /** Paragraphs in the visible reading edition; missing when the catalogue did not say. */
  paragraphCount?: number
}

/** What the library knows about a catalogue book for resolving places. */
export interface LibraryBookInfo {
  id: string
  title: string
  /** Sequential chapters of the visible reading edition (may be empty). */
  chapters: LibraryChapterRef[]
}

export interface ContinueTarget {
  bookId: string
  /** Edition the place was recorded in; null when neither store recorded one. */
  editionKey: string | null
  /**
   * The edition the reader had beside it in Compare when they left the book
   * (the position record's pair); absent when none was recorded with this
   * edition. The hand-off opens the pair again, so Compare is not forgotten.
   */
  compareEditionKey?: string
  /** Edition-sequential chapter number (Genesis 1 = 1, Daniel 7 = 857). */
  chapterNumber: number
  chapterLabel: string
  /** 0-based rendered page for the reader handoff. */
  pageIndex: number
  paragraphIndex: number
  wordIndex: number
  /** Paragraphs in the chapter per the catalogue; null when unknown. */
  paragraphCount: number | null
  source: 'position' | 'memory'
  /** Clock value of the winning record. */
  at: number
}

export interface ReadingListRow {
  bookId: string
  target: ContinueTarget
  /** Newer of the two stores' timestamps; drives the ordering. */
  lastActiveAt: number
  /** Newest visible reading-memory session for the book, if any. */
  session: ReadingSession | null
  /** Stored automatic summary, only when it describes the chapter Continue resumes in. */
  recap: string | null
  /** Where in the chapter Continue resumes: drives the hero headline. */
  progress: ChapterProgress
  /** The "so far" summary should cover the previous chapter too (finished, same sitting or barely into this one). */
  includePreviousChapter: boolean
  /**
   * Sequential chapters the reader has finished in this book: the position
   * record's finished list united with completed reading-memory sessions
   * visible to the viewer. Sorted. The Bible's "N% read" is built from it.
   */
  finishedChapters: number[]
}

export interface FinishedRow {
  bookId: string
  /** Completion clock value when a session recorded one; null for an app mark without a session. */
  finishedAt: number | null
  session: ReadingSession | null
}

export interface ReadingList {
  readingNow: ReadingListRow[]
  finished: FinishedRow[]
}

export interface ReadingListInput {
  memory: ReadingMemoryState
  viewer: string | null
  /** The reader's position store (local, or local merged with the cloud copy); null when unreadable. */
  positions: LabPositionState | null
  books: ReadonlyMap<string, LibraryBookInfo>
  /** Books the app marked `book-completed:*`. */
  completedBookIds?: ReadonlySet<string>
  /** Books the reader explicitly marked read. */
  markedReadBookIds?: ReadonlySet<string>
}

export function libraryModeFor(list: Pick<ReadingList, 'readingNow' | 'finished'> | null | undefined): LibraryMode {
  return list && (list.readingNow.length > 0 || list.finished.length > 0) ? 'returning' : 'new'
}

/** Relative age of the actual reading record, never the library snapshot's paint time.
 * Mirrored by the dependency-free first paint in public/lab/library-boot.js.
 */
export function recapEyebrow(lastReadAt: number | null | undefined, now = Date.now()): string {
  if (typeof lastReadAt !== 'number' || !Number.isFinite(lastReadAt) || lastReadAt <= 0 || lastReadAt > now + 60_000) return 'Last time you read: —'
  const days = Math.floor(Math.max(0, now - lastReadAt) / 86_400_000)
  return `Last time you read: ${days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}`
}

/**
 * "Chapter 1 — Loomings" → "Chapter 1"; labels the reader already shows, unchanged otherwise.
 * In house style first (public/lab/chapter-title.js), so an added book's recorded
 * "CHAPTER I—M. MYRIEL" reads "Chapter 1" like every other book; built-in, Bible
 * and Shakespeare labels are already house style and pass through as they are.
 */
export function compactChapterTitle(title: string | null | undefined, fallback: string, editionKey?: string | null): string {
  return normalizeChapterTitle(String(title || fallback), { language: editionLanguage(editionKey) }).split(/\s+[—–-]\s+/)[0].trim() || fallback
}

/** "modern-en" → "en"; the reader's house style casing is per language (labChapterTitles.ts). */
function editionLanguage(editionKey: string | null | undefined): string | null {
  const language = editionKey?.split('-').pop()
  return language && /^[a-z]{2,3}$/.test(language) ? language : null
}

function newer(a: ReadingSession, b: ReadingSession): boolean {
  return a.lastActiveAt > b.lastActiveAt || (a.lastActiveAt === b.lastActiveAt && a.seq > b.seq)
}

/** Newest visible session per book. */
export function newestSessionsByBook(state: ReadingMemoryState, viewer: string | null): Map<string, ReadingSession> {
  const visible = visibleToViewer(viewer)
  const latest = new Map<string, ReadingSession>()
  for (const session of Object.values(state.sessions)) {
    if (!visible(session)) continue
    const current = latest.get(session.anchor.bookId)
    if (!current || newer(session, current)) latest.set(session.anchor.bookId, session)
  }
  return latest
}

/**
 * Which catalogue book a position record belongs to. The Bible is one
 * catalogue book but the reader pins it per biblical book (genesis, daniel…),
 * so a record whose id is not a catalogue book counts for `bible` when the
 * catalogue has it.
 */
export function catalogueBookIdForPlace(
  place: Pick<LabBookPlace, 'bookId'>,
  books: ReadonlyMap<string, unknown>,
  bibleChapters: readonly LibraryChapterRef[] = [],
): string | null {
  if (books.has(place.bookId)) return place.bookId
  // An added book (`pd-…`) the catalogue does not list is never a biblical pin.
  if (!books.has('bible') || isPublicBookId(place.bookId)) return null
  // Without the Bible's chapter list there is nothing to check against, so the
  // historical assumption stands: an unknown id is a biblical pin.
  if (bibleChapters.length === 0) return 'bible'
  // Otherwise the id must name a book the Bible actually contains. Whether the
  // pin's chapter is one this client can open is the reader's question, not
  // the shelf's — this only separates `revelation` from `a-book-the-catalogue-
  // dropped`. Letting the latter pass as a biblical pin does not merely
  // mislabel it: `positionPlacesByBook` keeps one place per catalogue book, so
  // several such records would take the Bible's single row between them and
  // every one but the newest would vanish from the shelf (2026-09-12).
  return bibleContainsBook(bibleChapters, place.bookId) ? 'bible' : null
}

/** Does the Bible's chapter list carry any chapter of this biblical book? */
function bibleContainsBook(chapters: readonly LibraryChapterRef[], bookId: string): boolean {
  return chapters.some(chapter => biblicalBookId(parseBiblicalPlaceTitle(chapter.title).book) === bookId)
}

/**
 * One position record per catalogue book. For the Bible the reader's own
 * resume rule applies: the settled book wins over a newer unsettled peek;
 * without a settled Bible book the newest record wins.
 */
export function positionPlacesByBook(
  positions: LabPositionState | null | undefined,
  books: ReadonlyMap<string, unknown>,
  bibleChapters: readonly LibraryChapterRef[] = [],
): Map<string, LabBookPlace> {
  const result = new Map<string, LabBookPlace>()
  if (!positions) return result
  const settledId = positions.lastSettledBookId && positions.books[positions.lastSettledBookId] ? positions.lastSettledBookId : null
  for (const place of Object.values(positions.books)) {
    const bookId = catalogueBookIdForPlace(place, books, bibleChapters)
    if (!bookId) continue
    const current = result.get(bookId)
    if (!current) { result.set(bookId, place); continue }
    if (current.bookId === settledId) continue
    if (place.bookId === settledId || place.updatedAt > current.updatedAt) result.set(bookId, place)
  }
  return result
}

function placeLabel(book: LibraryBookInfo | undefined, place: LabBookPlace): string {
  const bibleScoped = book?.id === 'bible' && place.bookId !== 'bible'
  if (bibleScoped) return `${place.headerBook} ${place.chapterNumber}`
  const chapter = book?.chapters.find(item => item.number === place.sequentialChapter)
  return compactChapterTitle(chapter?.title, `Chapter ${place.sequentialChapter}`, place.primaryEditionKey)
}

/**
 * Where Continue lands for one book: the position store when its record is
 * newer than the newest memory session (or there is no session), or when both
 * are in the same chapter; else the memory anchor. Null when neither store
 * knows the book.
 *
 * A memory anchor's place is the word after the last one of the page that
 * was read (recorder `pageEnd`, exclusive), and the reader opens on the page
 * that holds the word it is given — so resuming from it lands a page further
 * on, and every round trip through the library moved the reader forward (QA
 * 2026-10-01). The position record is the reader's exact place; the memory
 * anchor only decides when it is newer and in another chapter, or when there
 * is no position record (a first opening writes none until the first turn):
 * then Continue resumes on the page that was seen (`memoryResumePlace`).
 */
export function continueTargetFor(input: {
  book: LibraryBookInfo | undefined
  session: ReadingSession | null
  place: LabBookPlace | null
}): ContinueTarget | null {
  const { book, session, place } = input
  const bookId = book?.id ?? session?.anchor.bookId ?? null
  if (!bookId) return null
  const positionWins = place !== null && (session === null
    || place.updatedAt > session.lastActiveAt
    || place.sequentialChapter === session.anchor.chapterNumber)
  if (positionWins && place) {
    return {
      bookId,
      editionKey: place.primaryEditionKey ?? session?.anchor.editionKey ?? null,
      ...(place.primaryEditionKey && place.compareEditionKey ? { compareEditionKey: place.compareEditionKey } : {}),
      chapterNumber: place.sequentialChapter,
      chapterLabel: placeLabel(book, place),
      pageIndex: Math.max(0, place.pageIndex ?? 0),
      paragraphIndex: Math.max(0, place.paragraphIndex),
      wordIndex: Math.max(0, place.wordIndex),
      paragraphCount: chapterParagraphCount(book, place.sequentialChapter),
      source: 'position',
      at: place.updatedAt,
    }
  }
  if (!session) return null
  return {
    bookId,
    editionKey: session.anchor.editionKey,
    // The memory anchor names no pair; the position record's still holds while it is for this same edition.
    ...(place?.compareEditionKey && place.primaryEditionKey === session.anchor.editionKey ? { compareEditionKey: place.compareEditionKey } : {}),
    chapterNumber: session.anchor.chapterNumber,
    chapterLabel: compactChapterTitle(session.anchor.chapterLabel, `Chapter ${session.anchor.chapterNumber}`, session.anchor.editionKey),
    pageIndex: Math.max(0, session.anchor.page - 1),
    ...memoryResumePlace(session),
    paragraphCount: chapterParagraphCount(book, session.anchor.chapterNumber),
    source: 'memory',
    at: session.lastActiveAt,
  }
}

/**
 * Where Continue resumes from a memory session: on the page the reader last saw, never the one after it (triage
 * 11 Dec 2026: a book opened and left without a turn came back a page on, Genesis 1:9 instead of 1:1). A session that
 * never changed page (`started`, `resumed`) holds exactly that page as its range: its first word, the page's start.
 * One that moved on holds the union of its pages; its anchor's place is exclusive, so the last word read is the word
 * before it, on the same page.
 */
export function memoryResumePlace(session: Pick<ReadingSession, 'state' | 'anchor'>): { paragraphIndex: number; wordIndex: number } {
  const { anchor } = session
  if (session.state === 'started' || session.state === 'resumed') {
    return { paragraphIndex: anchor.range.startParagraphIndex, wordIndex: anchor.range.startWordIndex }
  }
  return { paragraphIndex: anchor.paragraphIndex, wordIndex: Math.max(0, anchor.wordIndex - 1) }
}

/** Paragraphs in a chapter per the catalogue's reading structure; null when it did not say. */
export function chapterParagraphCount(book: LibraryBookInfo | undefined, chapterNumber: number): number | null {
  const count = book?.chapters.find(item => item.number === chapterNumber)?.paragraphCount
  return typeof count === 'number' && Number.isFinite(count) && count > 0 ? Math.floor(count) : null
}

/**
 * Whether the reader finished the chapter Continue resumes in. A memory
 * anchor says so itself (`completed`); a position record says so only when
 * the reader's finished-chapter record lists the chapter AND the record
 * still sits in its last paragraph — a reader who turned back into a
 * finished chapter is in the middle of it again.
 */
export function chapterFinishedAt(input: {
  target: Pick<ContinueTarget, 'bookId' | 'chapterNumber' | 'paragraphIndex' | 'paragraphCount' | 'source'>
  session: ReadingSession | null
  finishedChapters: ReadonlySet<number>
}): boolean {
  const { target, session } = input
  const sameChapter = session !== null && session.anchor.bookId === target.bookId && session.anchor.chapterNumber === target.chapterNumber
  const sessionCompleted = sameChapter && session.state === 'completed'
  if (target.source === 'memory') return sessionCompleted
  const atLastParagraph = target.paragraphCount !== null && target.paragraphIndex >= target.paragraphCount - 1
  if (input.finishedChapters.has(target.chapterNumber) && atLastParagraph) return true
  return sessionCompleted && session !== null && target.paragraphIndex >= session.anchor.paragraphIndex
}

/**
 * The previous chapter was read in the same sitting: a visible session for
 * it ended within the session gap of when this chapter's session began (or,
 * without one, of the resume record itself).
 */
export function previousChapterSameSitting(input: {
  memory: ReadingMemoryState
  viewer: string | null
  target: Pick<ContinueTarget, 'bookId' | 'chapterNumber' | 'at'>
  session: ReadingSession | null
}): boolean {
  const { target, session } = input
  const visible = visibleToViewer(input.viewer)
  const sameChapter = session !== null && session.anchor.bookId === target.bookId && session.anchor.chapterNumber === target.chapterNumber
  const startedAt = sameChapter ? session.startedAt : target.at
  return Object.values(input.memory.sessions).some(candidate =>
    visible(candidate)
    && candidate.anchor.bookId === target.bookId
    && candidate.anchor.chapterNumber === target.chapterNumber - 1
    && candidate.lastActiveAt <= startedAt
    && startedAt - candidate.lastActiveAt <= READING_SESSION_GAP_MS)
}

function lastChapterNumber(book: LibraryBookInfo | undefined): number | null {
  if (!book || book.chapters.length === 0) return null
  return book.chapters.reduce((max, chapter) => Math.max(max, chapter.number), 0) || null
}

/**
 * Every chapter the records say the reader finished in a book: the position
 * record's list plus any completed session visible to the viewer. The same
 * evidence the reader's chapter picker marks Finished with.
 */
export function finishedChaptersForBook(input: {
  memory: ReadingMemoryState
  viewer: string | null
  positions: LabPositionState | null | undefined
  bookId: string
}): number[] {
  const out = new Set<number>(input.positions?.finished?.[input.bookId] ?? [])
  const visible = visibleToViewer(input.viewer)
  for (const session of Object.values(input.memory.sessions)) {
    if (!visible(session) || session.anchor.bookId !== input.bookId) continue
    if (session.state === 'completed' && session.completedAt !== null) out.add(session.anchor.chapterNumber)
  }
  return [...out].sort((a, b) => a - b)
}

/** The stored summary, only when it describes the chapter Continue resumes in. */
export function recapForTarget(session: ReadingSession | null, target: ContinueTarget): string | null {
  if (!session) return null
  if (session.anchor.bookId !== target.bookId || session.anchor.chapterNumber !== target.chapterNumber) return null
  return summaryMatchesSession(session)?.text ?? null
}

/**
 * The reader has moved back into a finished book: the position pin sits in
 * an earlier chapter, or on an earlier page of the final chapter than the
 * completed session reached. A pin written at that same final page — the
 * reader leaving the page writes one on hide/pagehide — is not re-reading,
 * so it must not demote the book. A pin older than the completion is stale.
 */
export function movedBackIntoBook(input: {
  place: LabBookPlace
  lastChapter: number
  /** The completed final-chapter session, when there is one. */
  session: ReadingSession | null
}): boolean {
  const { place, lastChapter, session } = input
  if (session && place.updatedAt <= session.lastActiveAt) return false
  if (place.sequentialChapter < lastChapter) return true
  if (!session || place.sequentialChapter !== lastChapter) return false
  return (place.pageIndex ?? 0) + 1 < session.anchor.page
}

/**
 * Every book the records say is finished, by the one shared rule
 * (bookFinished.ts). Used by the library's Finished shelf and by Your reading,
 * so the two can never disagree. Only books the catalogue knows count.
 */
export function finishedBookIdsFor(input: {
  memory: ReadingMemoryState
  viewer: string | null
  positions: LabPositionState | null | undefined
  books: ReadonlyMap<string, LibraryBookInfo>
  completedBookIds?: ReadonlySet<string>
  markedReadBookIds?: ReadonlySet<string>
}): Set<string> {
  const completed = input.completedBookIds ?? new Set<string>()
  const marked = input.markedReadBookIds ?? new Set<string>()
  const visible = visibleToViewer(input.viewer)
  const candidates = new Set<string>([...completed, ...marked, ...Object.keys(input.positions?.finished ?? {})])
  for (const session of Object.values(input.memory.sessions)) {
    if (visible(session) && session.state === 'completed') candidates.add(session.anchor.bookId)
  }
  const ids = new Set<string>()
  for (const bookId of candidates) {
    const book = input.books.get(bookId)
    if (!book) continue
    if (isBookFinished({
      chapterNumbers: book.chapters.map(chapter => chapter.number),
      finishedChapters: finishedChaptersForBook({ memory: input.memory, viewer: input.viewer, positions: input.positions, bookId }),
      completionRecord: completed.has(bookId),
      markedRead: marked.has(bookId),
    })) ids.add(bookId)
  }
  return ids
}

/**
 * Reading now (every in-progress book the reader has not taken off the list,
 * newest first by the newer of the two stores) and Finished (the shared rule
 * in bookFinished.ts: a read mark, a completion record, every chapter
 * finished, or the last chapter plus 90% of them). Finished is a fact about
 * the book and does not depend on where the reader now is: a book finished by
 * its chapters also shows in Reading now when the reader has since moved back
 * into it (`movedBackIntoBook`), so Continue resumes the re-read.
 */
export function readingList(input: ReadingListInput): ReadingList {
  const sessions = newestSessionsByBook(input.memory, input.viewer)
  const places = positionPlacesByBook(input.positions, input.books, input.books.get('bible')?.chapters ?? [])
  const completedMarks = input.completedBookIds ?? new Set<string>()
  const markedRead = input.markedReadBookIds ?? new Set<string>()
  const finishedIds = finishedBookIdsFor({ ...input, completedBookIds: completedMarks, markedReadBookIds: markedRead })
  const bookIds = new Set<string>([...sessions.keys(), ...places.keys(), ...finishedIds])
  const readingNow: ReadingListRow[] = []
  const finished: FinishedRow[] = []
  for (const bookId of bookIds) {
    const book = input.books.get(bookId)
    const session = sessions.get(bookId) ?? null
    const place = places.get(bookId) ?? null
    const isFinished = finishedIds.has(bookId)
    if (isFinished) finished.push({ bookId, finishedAt: session?.completedAt ?? session?.lastActiveAt ?? null, session })
    // A completion record or a read mark settles the book: it is not offered
    // as being read again (the classic reader's places predate its records).
    if (isFinished && (completedMarks.has(bookId) || markedRead.has(bookId))) continue
    const target = continueTargetFor({ book, session, place })
    if (!target) continue
    if (isFinished) {
      const lastChapter = lastChapterNumber(book)
      const finalSession = session !== null && session.state === 'completed' && session.anchor.chapterNumber === lastChapter ? session : null
      if (place === null || lastChapter === null || !movedBackIntoBook({ place, lastChapter, session: finalSession })) continue
    }
    // Taken off the list by the reader. Nothing about the book was deleted —
    // the place, the notes, the highlights and the chat are all still there,
    // and reading it again writes a newer place, which lists it once more.
    // A catalogue book can have a different position key (Bible -> Matthew).
    // Compare the removal with the resolved reading activity, never books[bible].
    const hiddenAt = input.positions?.hidden?.[bookId] ?? 0
    if (hiddenAt > 0 && hiddenAt >= Math.max(place?.updatedAt ?? 0, session?.lastActiveAt ?? 0)) continue
    const finishedChapters = new Set<number>(input.positions?.finished?.[bookId] ?? [])
    const progress = chapterProgress({
      paragraphIndex: target.paragraphIndex,
      paragraphCount: target.paragraphCount,
      finished: chapterFinishedAt({ target, session, finishedChapters }),
    })
    const previousFinished = finishedChapters.has(target.chapterNumber - 1)
      || Object.values(input.memory.sessions).some(candidate => visibleToViewer(input.viewer)(candidate)
        && candidate.anchor.bookId === bookId && candidate.anchor.chapterNumber === target.chapterNumber - 1 && candidate.state === 'completed')
    readingNow.push({
      bookId,
      target,
      lastActiveAt: Math.max(session?.lastActiveAt ?? 0, place?.updatedAt ?? 0),
      session,
      recap: recapForTarget(session, target),
      progress,
      includePreviousChapter: includesPreviousChapter({
        chapterNumber: target.chapterNumber,
        progress,
        previousChapterFinished: previousFinished,
        sameSitting: previousChapterSameSitting({ memory: input.memory, viewer: input.viewer, target, session }),
      }),
      finishedChapters: finishedChaptersForBook({ memory: input.memory, viewer: input.viewer, positions: input.positions, bookId }),
    })
  }
  readingNow.sort((a, b) => b.lastActiveAt - a.lastActiveAt)
  finished.sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))
  return { readingNow, finished }
}

/**
 * The hero headline: where in the chapter the place Continue resumes in is —
 * "You’re at the start of / in the middle of / near the end of Proverbs 17",
 * or "You finished Proverbs 17" when that is what the records say. The "so
 * far" summary is a separate line the client fills in under it.
 */
export function heroHeadline(row: Pick<ReadingListRow, 'target' | 'progress'>): string {
  return positionLine(row.progress, row.target.chapterLabel)
}

/**
 * The line the hero's "so far" block shows until a recap exists (owner
 * decision, 2026-09-18: the block keeps its size whether or not a recap
 * was generated, so it is never empty). Zero cost: built from the catalogue
 * the library already holds, never from chapter text. It says what the rest
 * of the caption does not: the chapter's own name when the label compacts
 * it away ("Chapter 1 — Loomings" is labelled "Chapter 1"), the author, and
 * for books whose chapters have no name, how many there are.
 */
export function heroAside(
  row: { target: Pick<ContinueTarget, 'chapterNumber' | 'chapterLabel'> },
  book: { author?: string | null; readingStructure?: { chapters?: Array<{ number: number; title: string }> } | null } | null | undefined,
): string {
  const chapters = book?.readingStructure?.chapters ?? []
  const chapter = chapters.find(candidate => candidate.number === row.target.chapterNumber)
  const descriptor = chapterDescriptor(chapter?.title, row.target.chapterLabel)
  const author = String(book?.author ?? '').trim()
  const parts: string[] = []
  if (descriptor) parts.push(descriptor)
  if (author) parts.push(author)
  if (!descriptor && chapters.length > 1) parts.push(`${chapters.length.toLocaleString('en-US')} chapters`)
  return parts.join(' · ')
}

/** "Chapter 1 — Loomings" → "Loomings"; nothing when the title is only its label. */
function chapterDescriptor(title: string | null | undefined, label: string): string {
  if (!title) return ''
  const rest = String(title).split(/\s+[—–-]\s+/).slice(1).join(' — ').trim()
  if (!rest || rest === label.trim()) return ''
  return rest
}

/** Label under an in-progress row: "Last time · Book 1". */
export function inProgressLabel(row: { target: Pick<ContinueTarget, 'chapterLabel'> }): string {
  return `Last time · ${row.target.chapterLabel}`
}
