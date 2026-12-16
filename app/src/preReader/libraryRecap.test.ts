import { describe, expect, it } from 'vitest'
import { applyReadingMemoryEvents, emptyReadingMemory, eventFromSession } from '../readingMemory/sessions'
import { bibleChapterFixture, genesisOneFixture, pagesFor, platoDialogueFixture, sessionFor, type ChapterFixture } from '../readingMemory/fixtures.test-helpers'
import { createReadingMemoryRecorder } from '../readingMemory/recorder'
import { compareWordPlace } from '../readingMemory/textRange'
import type { ReadingSession } from '../readingMemory/types'
import type { LabBookPlace, LabPositionState } from '../lab/labPosition'
import {
  catalogueBookIdForPlace,
  compactChapterTitle,
  continueTargetFor,
  memoryResumePlace,
  heroAside,
  heroHeadline,
  inProgressLabel,
  libraryModeFor,
  movedBackIntoBook,
  newestSessionsByBook,
  positionPlacesByBook,
  readingList,
  recapEyebrow,
  type LibraryBookInfo,
} from './libraryRecap'

const T0 = 1_750_000_000_000

const books = new Map<string, LibraryBookInfo>([
  ['bible', { id: 'bible', title: 'The Bible', chapters: [{ number: 1, title: 'Genesis 1', paragraphCount: 7 }, { number: 2, title: 'Genesis 2', paragraphCount: 6 }, { number: 644, title: 'Proverbs 16', paragraphCount: 7 }, { number: 645, title: 'Proverbs 17', paragraphCount: 6 }, { number: 646, title: 'Proverbs 18', paragraphCount: 5 }, { number: 857, title: 'Daniel 7', paragraphCount: 6 }, { number: 1147, title: 'James 1', paragraphCount: 5 }, { number: 1189, title: 'Revelation 22' }] }],
  ['plato-republic', { id: 'plato-republic', title: 'The Republic', chapters: [{ number: 1, title: 'Book I', paragraphCount: 40 }, { number: 2, title: 'Book II — The Just City', paragraphCount: 40 }, { number: 10, title: 'Book X' }] }],
  ['meditations', { id: 'meditations', title: 'Meditations', chapters: [{ number: 1, title: 'Book 1' }, { number: 2, title: 'Book 2' }, { number: 12, title: 'Book 12' }] }],
  ['hamlet', { id: 'hamlet', title: 'Hamlet', chapters: [{ number: 1, title: 'Act 1' }, { number: 5, title: 'Act 5' }] }],
])

function place(partial: Partial<LabBookPlace> & Pick<LabBookPlace, 'bookId' | 'headerBook' | 'chapterNumber' | 'sequentialChapter' | 'updatedAt'>): LabBookPlace {
  return { paragraphIndex: 0, wordIndex: 0, deviceId: 'device-a', rev: 1, ...partial }
}

function positions(places: LabBookPlace[], lastSettledBookId: string | null = null, finished: Record<string, number[]> = {}): LabPositionState {
  return {
    books: Object.fromEntries(places.map(item => [item.bookId, item])),
    finished,
    hidden: {},
    lastSettledBookId,
    lastSettledAt: lastSettledBookId ? T0 : 0,
    updatedAt: Math.max(0, ...places.map(item => item.updatedAt)),
    deviceId: 'device-a',
  }
}

function memoryOf(...sessions: ReadingSession[]) {
  return applyReadingMemoryEvents(emptyReadingMemory(), sessions.map(eventFromSession))
}

describe('library recap helpers', () => {
  it('restores a removed Bible after reading a biblical pin and preserves its place across library rebuilds', () => {
    const daniel = place({ bookId: 'daniel', headerBook: 'Daniel', chapterNumber: 7, sequentialChapter: 857, paragraphIndex: 4, updatedAt: T0 + 2000 })
    const other = place({ bookId: 'hamlet', headerBook: 'Hamlet', chapterNumber: 1, sequentialChapter: 1, updatedAt: T0 + 3000 })
    const state = positions([daniel, other], 'hamlet')
    state.hidden.bible = T0 + 1000
    for (let visit = 0; visit < 3; visit++) {
      const list = readingList({ memory: emptyReadingMemory(), viewer: null, positions: state, books })
      expect(list.readingNow.map(row => row.bookId)).toEqual(['hamlet', 'bible'])
      expect(list.readingNow[1].target).toMatchObject({ chapterNumber: 857, paragraphIndex: 4 })
    }
    state.hidden.bible = T0 + 4000
    expect(readingList({ memory: emptyReadingMemory(), viewer: null, positions: state, books }).readingNow.map(row => row.bookId)).toEqual(['hamlet'])
  })

  it('decides returning only when something is being read or finished', () => {
    expect(libraryModeFor(null)).toBe('new')
    expect(libraryModeFor(undefined)).toBe('new')
    expect(libraryModeFor({ readingNow: [], finished: [] })).toBe('new')
    const session = sessionFor(genesisOneFixture(), { state: 'progressed', startedAt: T0 })
    const list = readingList({ memory: memoryOf(session), viewer: null, positions: null, books })
    expect(libraryModeFor(list)).toBe('returning')
    expect(libraryModeFor({ readingNow: [], finished: [{ bookId: 'hamlet', finishedAt: null, session: null }] })).toBe('returning')
  })

  it('labels real reading age without repeating the location and compacts chapter titles', () => {
    expect(recapEyebrow(T0, T0 + 2 * 86_400_000)).toBe('Last time you read: 2 days ago')
    expect(recapEyebrow(T0, T0 + 86_400_000)).toBe('Last time you read: yesterday')
    expect(recapEyebrow(T0, T0 + 60_000)).toBe('Last time you read: today')
    for (const value of [undefined, null, 0, NaN, Infinity, T0 + 120_000]) {
      expect(recapEyebrow(value, T0)).toBe('Last time you read: —')
    }
    expect(compactChapterTitle('Chapter 1 — Loomings', 'Chapter 1')).toBe('Chapter 1')
    // In house style, as the reader shows the chapter (public/lab/chapter-title.js).
    expect(compactChapterTitle('Book II — The Just City', 'x')).toBe('Book 2')
    expect(compactChapterTitle('CHAPTER I—M. MYRIEL', 'Chapter 1', 'original-en')).toBe('Chapter 1')
    expect(compactChapterTitle('Fitt XII', 'x')).toBe('Fitt 12')
    for (const label of ['Proverbs 17', '1 Kings 3', 'Psalms 19', 'Act 1, Scene 2', 'Henry V', 'Book 4']) expect(compactChapterTitle(label, 'x')).toBe(label)
    expect(compactChapterTitle('', 'Chapter 4')).toBe('Chapter 4')
    expect(compactChapterTitle(undefined, 'Chapter 4')).toBe('Chapter 4')
  })

  it('says where in the chapter the reader is from the paragraph and the chapter length', () => {
    const at = (paragraphIndex: number) => place({ bookId: 'proverbs', headerBook: 'Proverbs', chapterNumber: 17, sequentialChapter: 645, paragraphIndex, primaryEditionKey: 'kjv-en', updatedAt: T0 + 1_000 })
    const rowAt = (paragraphIndex: number, finished: Record<string, number[]> = {}) => readingList({ memory: memoryOf(), viewer: null, positions: positions([at(paragraphIndex)], 'proverbs', finished), books }).readingNow[0]
    expect(rowAt(0).progress).toBe('start')
    expect(heroHeadline(rowAt(0))).toBe('You’re at the start of Proverbs 17')
    expect(heroHeadline(rowAt(3))).toBe('You’re in the middle of Proverbs 17')
    expect(heroHeadline(rowAt(5))).toBe('You’re near the end of Proverbs 17')
    // The finished-chapter record makes it "finished" only while the pin still sits in the last paragraph.
    expect(heroHeadline(rowAt(5, { bible: [645] }))).toBe('You finished Proverbs 17')
    expect(heroHeadline(rowAt(2, { bible: [645] }))).toBe('You’re in the middle of Proverbs 17')
    expect(rowAt(5, { bible: [645] }).target.paragraphCount).toBe(6)
  })

  it('claims only start or middle when the catalogue does not know the chapter length', () => {
    const unknown = new Map<string, LibraryBookInfo>([['hamlet', { id: 'hamlet', title: 'Hamlet', chapters: [{ number: 1, title: 'Act 1' }] }]])
    const rowAt = (paragraphIndex: number) => readingList({ memory: memoryOf(), viewer: null, positions: positions([place({ bookId: 'hamlet', headerBook: 'Hamlet', chapterNumber: 1, sequentialChapter: 1, paragraphIndex, updatedAt: T0 })]), books: unknown }).readingNow[0]
    expect(rowAt(0).target.paragraphCount).toBeNull()
    expect(heroHeadline(rowAt(0))).toBe('You’re at the start of Act 1')
    expect(heroHeadline(rowAt(40))).toBe('You’re in the middle of Act 1')
  })

  it('reaches back to a finished previous chapter when the reader has just started the next one or read both in one sitting', () => {
    const startOf18 = place({ bookId: 'proverbs', headerBook: 'Proverbs', chapterNumber: 18, sequentialChapter: 646, paragraphIndex: 0, primaryEditionKey: 'kjv-en', updatedAt: T0 + 1_000 })
    const fresh = readingList({ memory: memoryOf(), viewer: null, positions: positions([startOf18], 'proverbs', { bible: [645] }), books }).readingNow[0]
    expect(heroHeadline(fresh)).toBe('You’re at the start of Proverbs 18')
    expect(fresh.includePreviousChapter).toBe(true)
    // Not when the previous chapter was never finished.
    expect(readingList({ memory: memoryOf(), viewer: null, positions: positions([startOf18], 'proverbs'), books }).readingNow[0].includePreviousChapter).toBe(false)

    // Mid-chapter: only when the previous chapter was read in the same sitting.
    const proverbs = (chapterNumber: number, label: string) => ({ ...bibleChapterFixture(), chapterNumber, chapterLabel: label })
    const seventeen = sessionFor(proverbs(645, 'Proverbs 17'), { id: 'p17', state: 'completed', startedAt: T0, lastActiveAt: T0 + 10 * 60_000 })
    const eighteenSameSitting = sessionFor(proverbs(646, 'Proverbs 18'), { id: 'p18', state: 'progressed', startedAt: T0 + 11 * 60_000, lastActiveAt: T0 + 20 * 60_000, page: 2 })
    const same = readingList({ memory: memoryOf(seventeen, eighteenSameSitting), viewer: null, positions: null, books }).readingNow[0]
    expect(same.target.chapterNumber).toBe(646)
    expect(same.progress).not.toBe('start')
    expect(same.includePreviousChapter).toBe(true)
    const eighteenNextDay = sessionFor(proverbs(646, 'Proverbs 18'), { id: 'p18b', state: 'progressed', startedAt: T0 + 24 * 3_600_000, lastActiveAt: T0 + 24 * 3_600_000 + 60_000, page: 2 })
    expect(readingList({ memory: memoryOf(seventeen, eighteenNextDay), viewer: null, positions: null, books }).readingNow[0].includePreviousChapter).toBe(false)
    // Finished in the same sitting as the previous chapter: the sitting covered two chapters, so the summary does too (never more).
    const eighteenDone = sessionFor(proverbs(646, 'Proverbs 18'), { id: 'p18c', state: 'completed', startedAt: T0 + 11 * 60_000, lastActiveAt: T0 + 20 * 60_000 })
    const done = readingList({ memory: memoryOf(seventeen, eighteenDone), viewer: null, positions: null, books }).readingNow[0]
    expect(heroHeadline(done)).toBe('You finished Proverbs 18')
    expect(done.includePreviousChapter).toBe(true)
    const doneAlone = sessionFor(proverbs(646, 'Proverbs 18'), { id: 'p18d', state: 'completed', startedAt: T0 + 3 * 3_600_000, lastActiveAt: T0 + 3 * 3_600_000 + 60_000 })
    expect(readingList({ memory: memoryOf(seventeen, doneAlone), viewer: null, positions: null, books }).readingNow[0].includePreviousChapter).toBe(false)
  })

  it('keeps the newest visible session per book', () => {
    const platoOld = sessionFor(platoDialogueFixture(), { id: 'p1', state: 'started', startedAt: T0, lastActiveAt: T0 + 1_000 })
    const platoNew = sessionFor(platoDialogueFixture(), { id: 'p2', state: 'progressed', startedAt: T0 + 2_000, lastActiveAt: T0 + 3_000, page: 2 })
    const foreign = sessionFor({ ...platoDialogueFixture(), bookId: 'hamlet', chapterLabel: 'Act 1' }, { id: 'h1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 8_000, owner: 'someone-else' })
    const state = memoryOf(platoOld, platoNew, foreign)
    expect([...newestSessionsByBook(state, null).keys()]).toEqual(['plato-republic'])
    expect(newestSessionsByBook(state, null).get('plato-republic')?.id).toBe('p2')
    expect([...newestSessionsByBook(state, 'someone-else').keys()].sort()).toEqual(['hamlet', 'plato-republic'])
  })

  it('maps position records to catalogue books, biblical books to the Bible, settled Bible book first', () => {
    expect(catalogueBookIdForPlace({ bookId: 'meditations' }, books)).toBe('meditations')
    expect(catalogueBookIdForPlace({ bookId: 'daniel' }, books)).toBe('bible')
    expect(catalogueBookIdForPlace({ bookId: 'daniel' }, new Map([['hamlet', {}]]))).toBeNull()

    const genesis = place({ bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 1, sequentialChapter: 1, updatedAt: T0 + 9_000 })
    const daniel = place({ bookId: 'daniel', headerBook: 'Daniel', chapterNumber: 7, sequentialChapter: 857, updatedAt: T0 + 5_000 })
    const meditations = place({ bookId: 'meditations', headerBook: 'Meditations', chapterNumber: 3, sequentialChapter: 3, updatedAt: T0 + 1_000 })
    const settled = positionPlacesByBook(positions([genesis, daniel, meditations], 'daniel'), books)
    expect(settled.get('bible')?.bookId).toBe('daniel')
    expect(settled.get('meditations')?.bookId).toBe('meditations')
    const unsettled = positionPlacesByBook(positions([daniel, genesis], null), books)
    expect(unsettled.get('bible')?.bookId).toBe('genesis')
    expect(positionPlacesByBook(null, books).size).toBe(0)
  })

  it('skips a record the catalogue cannot place instead of letting it take the Bible\u2019s row', () => {
    const bible = books.get('bible')!.chapters
    // With the Bible's chapter list in hand, only ids the Bible actually
    // contains resolve to it; records of dropped books resolve to nothing.
    expect(catalogueBookIdForPlace({ bookId: 'daniel' }, books, bible)).toBe('bible')
    expect(catalogueBookIdForPlace({ bookId: 'a-book-we-dropped' }, books, bible)).toBeNull()
    // No chapter list to check against: the historical assumption stands.
    expect(catalogueBookIdForPlace({ bookId: 'a-book-we-dropped' }, books)).toBe('bible')
    // An added book the catalogue does not list is never a biblical pin.
    expect(catalogueBookIdForPlace({ bookId: 'pd-pg-135' }, books)).toBeNull()
    expect(catalogueBookIdForPlace({ bookId: 'pd-pg-135' }, books, bible)).toBeNull()

    const daniel = place({ bookId: 'daniel', headerBook: 'Daniel', chapterNumber: 7, sequentialChapter: 857, updatedAt: T0 + 1_000 })
    const droppedOld = place({ bookId: 'a-book-we-dropped', headerBook: 'Dropped', chapterNumber: 2, sequentialChapter: 2, updatedAt: T0 + 2_000 })
    const droppedNew = place({ bookId: 'another-book-we-dropped', headerBook: 'Dropped', chapterNumber: 3, sequentialChapter: 3, updatedAt: T0 + 3_000 })
    // The defect: three records, one surviving row, and it is not even the Bible's.
    const collapsed = positionPlacesByBook(positions([daniel, droppedOld, droppedNew], null), books)
    expect(collapsed.get('bible')?.bookId).toBe('another-book-we-dropped')
    // Fixed: the unresolvable records are skipped and the Bible keeps its place.
    const kept = positionPlacesByBook(positions([daniel, droppedOld, droppedNew], null), books, bible)
    expect([...kept.keys()]).toEqual(['bible'])
    expect(kept.get('bible')?.bookId).toBe('daniel')
  })

  it('resolves Continue to the position store when it is newer than the memory session', () => {
    // The bug: the recap's newest memory session (Daniel 7) is older than the
    // reader's own position record (James 1); Continue must use the reader's.
    const memory = sessionFor({ ...bibleChapterFixture(), chapterNumber: 857, chapterLabel: 'Daniel 7' }, { id: 'b-daniel', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 10_000, page: 2 })
    const james = place({ bookId: 'james', headerBook: 'James', chapterNumber: 1, sequentialChapter: 1147, paragraphIndex: 3, wordIndex: 12, pageIndex: 1, primaryEditionKey: 'kjv-en', updatedAt: T0 + 60_000 })
    const target = continueTargetFor({ book: books.get('bible'), session: memory, place: james })
    expect(target).toMatchObject({ bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 1147, chapterLabel: 'James 1', pageIndex: 1, paragraphIndex: 3, wordIndex: 12, source: 'position', at: T0 + 60_000 })

    const list = readingList({ memory: memoryOf(memory), viewer: null, positions: positions([james], 'james'), books })
    expect(list.readingNow).toHaveLength(1)
    expect(list.readingNow[0].target.source).toBe('position')
    expect(list.readingNow[0].target.chapterNumber).toBe(1147)
    expect(list.readingNow[0].lastActiveAt).toBe(T0 + 60_000)
    expect(list.readingNow[0].recap).toBeNull()
    expect(list.readingNow[0].target.paragraphCount).toBe(5)
    expect(heroHeadline(list.readingNow[0])).toBe('You’re in the middle of James 1')
  })

  it('resumes at the position record when both stores are in the same chapter, even if memory is newer', () => {
    // The memory anchor is the last word of the page read; resuming from it opened a page further on.
    const memory = sessionFor(genesisOneFixture(), { id: 'g1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 90_000, page: 2 })
    const same = place({ bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 3, wordIndex: 5, pageIndex: 1, updatedAt: T0 + 1_000 })
    expect(continueTargetFor({ book: books.get('bible'), session: memory, place: same })).toMatchObject({ chapterNumber: 1, pageIndex: 1, paragraphIndex: 3, wordIndex: 5, source: 'position' })
  })

  // Triage 11 Dec 2026: open a book, turn no page, go back, Continue: it came back a page on (Genesis 1:9, not 1:1).
  // A first opening writes no position record, so Continue resumes from the reading log; the reader opens on the page
  // that holds the word it is given, so that word must lie on the page that was seen.
  describe('Continue from the reading log alone lands on the page that was seen', () => {
    const recorded = (fixture: ChapterFixture, seen: number[]) => {
      let saved = emptyReadingMemory()
      let clock = T0
      const recorder = createReadingMemoryRecorder({ deviceId: 'device-a', now: () => clock, createId: () => 'glance', load: () => saved, save: state => { saved = state } })
      const pages = pagesFor(fixture, 30)
      for (const pageIndex of seen) {
        clock += 5_000
        recorder.observe({
          bookId: fixture.bookId, editionKey: fixture.editionKey, chapterNumber: fixture.chapterNumber, chapterLabel: fixture.chapterLabel,
          paragraphs: fixture.paragraphs, pageIndex, totalPages: pages.length, pageStart: pages[pageIndex].start, pageEnd: pages[pageIndex].end,
          ready: true, completionSignal: false,
        })
      }
      recorder.end()
      return { session: Object.values(saved.sessions)[0], pages }
    }
    const onPage = (place: { paragraphIndex: number; wordIndex: number }, page: ReturnType<typeof pagesFor>[number]) =>
      compareWordPlace(place, page.start) >= 0 && compareWordPlace(place, page.end) < 0

    it.each([genesisOneFixture(), platoDialogueFixture()])('a glance at the first page resumes at that page\'s first word ($bookId)', fixture => {
      const { session, pages } = recorded(fixture, [0])
      expect(session.state).toBe('started')
      const target = continueTargetFor({ book: books.get(fixture.bookId === 'bible' ? 'bible' : 'plato-republic'), session, place: null })
      expect(target).toMatchObject({ source: 'memory', chapterNumber: fixture.chapterNumber, pageIndex: 0, paragraphIndex: 0, wordIndex: 0 })
      expect(onPage(target!, pages[0])).toBe(true)
      // The page after it is where the old target (the anchor's exclusive end) opened.
      expect(onPage({ paragraphIndex: session.anchor.paragraphIndex, wordIndex: session.anchor.wordIndex }, pages[1])).toBe(true)
    })

    it('a glance at a later page (a resumed session) resumes at that page\'s first word', () => {
      const fixture = genesisOneFixture()
      const { session, pages } = recorded(fixture, [2])
      expect(memoryResumePlace(session)).toEqual(pages[2].start)
    })

    it('a session that turned pages resumes on the last page seen, not the one after it', () => {
      const fixture = genesisOneFixture()
      const { session, pages } = recorded(fixture, [0, 1, 2])
      expect(session.state).toBe('progressed')
      const target = continueTargetFor({ book: books.get('bible'), session, place: null })
      expect(target?.pageIndex).toBe(2)
      expect(onPage(target!, pages[2])).toBe(true)
    })
  })

  it('resolves Continue to the memory anchor when it is newer and in another chapter, keeping the recap', () => {
    const memory = sessionFor(genesisOneFixture(), { id: 'g1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 90_000, page: 2 })
    const older = place({ bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 2, sequentialChapter: 2, paragraphIndex: 0, pageIndex: 0, updatedAt: T0 + 1_000 })
    const target = continueTargetFor({ book: books.get('bible'), session: memory, place: older })
    expect(target).toMatchObject({ bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 1, chapterLabel: 'Genesis 1', pageIndex: 1, source: 'memory', at: T0 + 90_000 })
    const list = readingList({ memory: memoryOf(memory), viewer: null, positions: positions([older], 'genesis'), books })
    expect(heroHeadline(list.readingNow[0])).toMatch(/^You’re (at the start|in the middle|near the end) of Genesis 1$/)
    expect(heroHeadline(list.readingNow[0])).not.toBe('You finished Genesis 1')
    expect(inProgressLabel(list.readingNow[0])).toBe('Last time · Genesis 1')
  })

  it('uses the position store alone for a book with no memory session, with the catalogue chapter label', () => {
    const republic = place({ bookId: 'plato-republic', headerBook: 'The Republic', chapterNumber: 2, sequentialChapter: 2, paragraphIndex: 4, pageIndex: 3, primaryEditionKey: 'modern-en', updatedAt: T0 + 5_000 })
    const target = continueTargetFor({ book: books.get('plato-republic'), session: null, place: republic })
    expect(target).toMatchObject({ bookId: 'plato-republic', editionKey: 'modern-en', chapterNumber: 2, chapterLabel: 'Book 2', pageIndex: 3, paragraphIndex: 4, source: 'position' })
    const unknown = place({ bookId: 'hamlet', headerBook: 'Hamlet', chapterNumber: 3, sequentialChapter: 3, updatedAt: T0 })
    expect(continueTargetFor({ book: undefined, session: null, place: unknown })).toBeNull()
    expect(continueTargetFor({ book: books.get('hamlet'), session: null, place: null })).toBeNull()
  })

  // Anders, 26 Nov 2026: Compare's Danish beside English was forgotten on the way through the library.
  it('carries the edition the reader had beside the saved one, and only with the edition it was saved with', () => {
    const republic = place({ bookId: 'plato-republic', headerBook: 'The Republic', chapterNumber: 2, sequentialChapter: 2, paragraphIndex: 4, pageIndex: 3, primaryEditionKey: 'original-en', compareEditionKey: 'modern-da', updatedAt: T0 + 5_000 })
    expect(continueTargetFor({ book: books.get('plato-republic'), session: null, place: republic })).toMatchObject({ editionKey: 'original-en', compareEditionKey: 'modern-da', source: 'position' })
    // No pair saved: none carried.
    const alone = continueTargetFor({ book: books.get('plato-republic'), session: null, place: { ...republic, compareEditionKey: undefined } })
    expect(alone && 'compareEditionKey' in alone).toBe(false)
    // A place that names no edition has no pair to open.
    const unnamed = continueTargetFor({ book: books.get('plato-republic'), session: null, place: { ...republic, primaryEditionKey: undefined } })
    expect(unnamed && 'compareEditionKey' in unnamed).toBe(false)
    // The memory anchor wins (newer, another chapter): the pair still holds while it is for the same edition.
    const memory = sessionFor(genesisOneFixture(), { id: 'g1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 90_000, page: 2 })
    const genesisTwo = place({ bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 2, sequentialChapter: 2, pageIndex: 0, primaryEditionKey: 'kjv-en', compareEditionKey: 'bsb-en', updatedAt: T0 + 1_000 })
    expect(continueTargetFor({ book: books.get('bible'), session: memory, place: genesisTwo })).toMatchObject({ source: 'memory', editionKey: 'kjv-en', compareEditionKey: 'bsb-en' })
    const otherEdition = continueTargetFor({ book: books.get('bible'), session: memory, place: { ...genesisTwo, primaryEditionKey: 'web-en' } })
    expect(otherEdition).toMatchObject({ source: 'memory', editionKey: 'kjv-en' })
    expect(otherEdition && 'compareEditionKey' in otherEdition).toBe(false)
  })

  it('orders Reading now by the newer of the two stores and lists every in-progress book', () => {
    const genesis = sessionFor(genesisOneFixture(), { id: 'g1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 5_000 })
    const plato = sessionFor({ ...platoDialogueFixture(), chapterLabel: 'Book I — What is justice?' }, { id: 'p1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 3_000 })
    const meditations = sessionFor({ ...platoDialogueFixture(), bookId: 'meditations', editionKey: 'original-en', chapterLabel: 'Book 1' }, { id: 'm1', state: 'started', startedAt: T0, lastActiveAt: T0 + 1_000 })
    const hamletPlace = place({ bookId: 'hamlet', headerBook: 'Hamlet', chapterNumber: 2, sequentialChapter: 2, updatedAt: T0 + 4_000 })
    const meditationsPlace = place({ bookId: 'meditations', headerBook: 'Meditations', chapterNumber: 2, sequentialChapter: 2, updatedAt: T0 + 9_000 })
    const list = readingList({ memory: memoryOf(genesis, plato, meditations), viewer: null, positions: positions([hamletPlace, meditationsPlace], 'meditations'), books })
    expect(list.readingNow.map(row => [row.bookId, row.target.source])).toEqual([
      ['meditations', 'position'],
      ['bible', 'memory'],
      ['hamlet', 'position'],
      ['plato-republic', 'memory'],
    ])
    expect(list.readingNow[0].target.chapterLabel).toBe('Book 2')
    expect(list.readingNow[3].target.chapterLabel).toBe('Book 1')
    expect(inProgressLabel(list.readingNow[3])).toBe('Last time · Book 1')
    expect(list.finished).toEqual([])
  })

  it('moves books to Finished by the shared rule (every chapter, or a completion mark), and keeps them there when read again', () => {
    const finishedRevelation = sessionFor({ ...bibleChapterFixture(), chapterNumber: 1189, chapterLabel: 'Revelation 22' }, { id: 'r22', state: 'completed', startedAt: T0, lastActiveAt: T0 + 7_000 })
    const completedMidBook = sessionFor(platoDialogueFixture(), { id: 'p1', state: 'completed', startedAt: T0, lastActiveAt: T0 + 6_000 })
    const hamletSession = sessionFor({ ...platoDialogueFixture(), bookId: 'hamlet', chapterLabel: 'Act 1' }, { id: 'h1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 2_000 })
    const bibleAll = books.get('bible')!.chapters.map(chapter => chapter.number)
    const list = readingList({
      memory: memoryOf(finishedRevelation, completedMidBook, hamletSession),
      viewer: null,
      positions: positions([], null, { bible: bibleAll }),
      books,
      completedBookIds: new Set(['hamlet']),
    })
    expect(list.readingNow.map(row => row.bookId)).toEqual(['plato-republic'])
    expect(list.finished.map(row => [row.bookId, row.finishedAt])).toEqual([['bible', T0 + 7_000], ['hamlet', T0 + 2_000]])
    expect(list.readingNow[0].progress).toBe('finished')
    expect(heroHeadline(list.readingNow[0])).toBe('You finished Book 1')

    // The final chapter alone is not the book: it is still being read.
    const lastOnly = readingList({ memory: memoryOf(finishedRevelation), viewer: null, positions: null, books })
    expect(lastOnly.finished).toEqual([])
    expect(lastOnly.readingNow.map(row => row.bookId)).toEqual(['bible'])

    // Reading again: still Finished, and Continue resumes the re-read.
    const readingAgain = place({ bookId: 'revelation', headerBook: 'Revelation', chapterNumber: 1, sequentialChapter: 1170, updatedAt: T0 + 20_000 })
    const again = readingList({ memory: memoryOf(finishedRevelation), viewer: null, positions: positions([readingAgain], 'revelation', { bible: bibleAll }), books })
    expect(again.finished.map(row => row.bookId)).toEqual(['bible'])
    expect(again.readingNow[0]).toMatchObject({ bookId: 'bible', target: { source: 'position', chapterLabel: 'Revelation 1' } })
  })

  it('keeps a finished book off Reading now when the reader only left the final page (a later hide write at that page)', () => {
    // Crito 3 completed on page 22 of 22; leaving the reader wrote the pin again at that page 40s later.
    const crito = { ...platoDialogueFixture(), bookId: 'crito', chapterNumber: 3, chapterLabel: 'The Laws of Athens Speak' }
    const completed = sessionFor(crito, { id: 'c3', state: 'completed', startedAt: T0, lastActiveAt: T0 + 5_000, page: 22, totalPages: 22 })
    const critoBooks = new Map(books)
    critoBooks.set('crito', { id: 'crito', title: 'Crito', chapters: [{ number: 1, title: 'The Visit at Dawn' }, { number: 2, title: 'The Plea' }, { number: 3, title: 'The Laws of Athens Speak' }] })
    const read = { crito: [1, 2, 3] }
    const leftAtLastPage = place({ bookId: 'crito', headerBook: 'Crito', chapterNumber: 3, sequentialChapter: 3, pageIndex: 21, updatedAt: T0 + 45_000 })
    const list = readingList({ memory: memoryOf(completed), viewer: null, positions: positions([leftAtLastPage], 'crito', read), books: critoBooks })
    expect(list.finished.map(row => row.bookId)).toEqual(['crito'])
    expect(list.readingNow).toEqual([])

    // Turning back to an earlier page of that chapter, or opening an earlier chapter, is reading again:
    // the book stays Finished and is also being read.
    const backAPage = { ...leftAtLastPage, pageIndex: 10, updatedAt: T0 + 60_000 }
    const back = readingList({ memory: memoryOf(completed), viewer: null, positions: positions([backAPage], 'crito', read), books: critoBooks })
    expect(back.finished.map(row => row.bookId)).toEqual(['crito'])
    expect(back.readingNow.map(row => row.bookId)).toEqual(['crito'])
    const chapterOne = { ...leftAtLastPage, chapterNumber: 1, sequentialChapter: 1, pageIndex: 0, updatedAt: T0 + 60_000 }
    expect(readingList({ memory: memoryOf(completed), viewer: null, positions: positions([chapterOne], 'crito', read), books: critoBooks }).readingNow[0]).toMatchObject({ bookId: 'crito', target: { chapterNumber: 1 } })
    // A pin older than the completion is stale, never "reading again".
    const stalePin = { ...chapterOne, updatedAt: T0 + 1_000 }
    const stale = readingList({ memory: memoryOf(completed), viewer: null, positions: positions([stalePin], 'crito', read), books: critoBooks })
    expect(stale.finished.map(row => row.bookId)).toEqual(['crito'])
    expect(stale.readingNow).toEqual([])
    expect(movedBackIntoBook({ place: stalePin, lastChapter: 3, session: completed })).toBe(false)
    // Only the final chapter finished (opened from Contents and read to its end) is not the book.
    expect(readingList({ memory: memoryOf(completed), viewer: null, positions: positions([leftAtLastPage], 'crito'), books: critoBooks }).finished).toEqual([])
  })

  it('counts the position record\'s finished chapters, even with no memory session left', () => {
    const atEnd = place({ bookId: 'meditations', headerBook: 'Meditations', chapterNumber: 12, sequentialChapter: 12, pageIndex: 4, updatedAt: T0 + 9_000 })
    const read = { meditations: [1, 2, 11, 12] }
    const done = readingList({ memory: emptyReadingMemory(), viewer: null, positions: positions([atEnd], 'meditations', read), books })
    expect(done.finished.map(row => row.bookId)).toEqual(['meditations'])
    expect(done.readingNow).toEqual([])
    // Back in Book 2: still Finished, and being read again.
    const earlier = { ...atEnd, chapterNumber: 2, sequentialChapter: 2, updatedAt: T0 + 10_000 }
    const again = readingList({ memory: emptyReadingMemory(), viewer: null, positions: positions([earlier], 'meditations', read), books })
    expect(again.finished.map(row => row.bookId)).toEqual(['meditations'])
    expect(again.readingNow[0]).toMatchObject({ bookId: 'meditations', target: { chapterNumber: 2 } })
    // The last chapter alone is not the book.
    const lastOnly = readingList({ memory: emptyReadingMemory(), viewer: null, positions: positions([atEnd], 'meditations', { meditations: [11, 12] }), books })
    expect(lastOnly.finished).toEqual([])
  })

  it('shows the stored summary in a row only when it describes the Continue chapter', () => {
    const summarised: ReadingSession = {
      ...sessionFor(genesisOneFixture(), { id: 'g1', state: 'progressed', startedAt: T0, lastActiveAt: T0 + 5_000 }),
      seq: 2,
    }
    summarised.summary = { text: 'Light, land, and the first people.', model: 'm', route: '/api/chat', version: 'v1', generatedAt: T0 + 6_000, sessionSeq: 2, anchor: summarised.anchor }
    const same = readingList({ memory: memoryOf(summarised), viewer: null, positions: null, books })
    expect(same.readingNow[0].recap).toBe('Light, land, and the first people.')
    const moved = place({ bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 2, sequentialChapter: 2, updatedAt: T0 + 8_000 })
    const other = readingList({ memory: memoryOf(summarised), viewer: null, positions: positions([moved], 'genesis'), books })
    expect(other.readingNow[0].recap).toBeNull()
    expect(heroHeadline(other.readingNow[0])).toBe('You’re at the start of Genesis 2')
    // Genesis 1 was never finished, so the summary does not reach back into it.
    expect(other.readingNow[0].includePreviousChapter).toBe(false)
  })
})

it('includes finished books whose old reading sessions and positions are absent', () => {
  const list = readingList({ memory: emptyReadingMemory(), viewer: null, positions: null, books, completedBookIds: new Set(['hamlet']) })
  expect(list.finished.map(book => book.bookId)).toEqual(['hamlet'])
  expect(list.readingNow).toEqual([])
})

describe('heroAside', () => {
  const target = (chapterNumber: number, chapterLabel: string) => ({ target: { chapterNumber, chapterLabel } })

  it('names the chapter the label compacts away, then the author', () => {
    const book = { author: 'Herman Melville', readingStructure: { chapters: [{ number: 1, title: 'Chapter 1 — Loomings' }, { number: 2, title: 'Chapter 2 — The Carpet-Bag' }] } }
    expect(heroAside(target(1, 'Chapter 1'), book)).toBe('Loomings · Herman Melville')
    expect(heroAside(target(2, 'Chapter 2'), book)).toBe('The Carpet-Bag · Herman Melville')
  })

  it('falls back to the author and the chapter count when chapters have no name of their own', () => {
    const chapters = Array.from({ length: 1189 }, (_, index) => ({ number: index + 1, title: index === 0 ? 'Genesis 1' : `Chapter ${index + 1}` }))
    expect(heroAside(target(1, 'Genesis 1'), { author: 'Various', readingStructure: { chapters } })).toBe('Various · 1,189 chapters')
  })

  it('says nothing it cannot back up: no book, no author, a single chapter', () => {
    expect(heroAside(target(1, 'Chapter 1'), undefined)).toBe('')
    expect(heroAside(target(1, 'Chapter 1'), { author: '', readingStructure: { chapters: [{ number: 1, title: 'Chapter 1' }] } })).toBe('')
    expect(heroAside(target(3, 'Book 3'), { author: 'Homer', readingStructure: null })).toBe('Homer')
  })
})
