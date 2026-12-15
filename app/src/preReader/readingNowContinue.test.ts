import { describe, expect, it } from 'vitest'
import { applyReadingMemoryEvents, emptyReadingMemory, eventFromSession } from '../readingMemory/sessions'
import { sessionFor } from '../readingMemory/fixtures.test-helpers'
import { emptyLabPositionState, type LabBookPlace } from '../lab/labPosition'
import type { LibraryBookInfo } from './libraryRecap'
import { readingNowList } from './readingNow'
import { quickBookRows } from './quickBookSwitcher'
import type { ContinueGate } from './continueGateRule'
import { ownContinueReading, type OwnShelfBook } from '../lab/userBook/ownShelf'

// Continue lists a book only after three page turns in it (Anders, 10 Dec 2026): every list built from
// readingNow.ts (the reading table, My shelf's Currently reading, Reading now) and the own books' lists.
const SINCE = 1_000_000

function place(overrides: Partial<LabBookPlace> & Pick<LabBookPlace, 'bookId'>): LabBookPlace {
  return { headerBook: overrides.bookId, chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 4, wordIndex: 0, pageIndex: 1, updatedAt: SINCE + 10, deviceId: 'device', rev: 1, ...overrides }
}

const info = (id: string, chapters = [{ number: 1, title: 'Chapter 1', paragraphCount: 40 }]): LibraryBookInfo => ({ id, title: id, chapters })
const books = new Map<string, LibraryBookInfo>([
  ['moby-dick', info('moby-dick')],
  ['hamlet', info('hamlet')],
  ['candide', info('candide')],
  ['bible', info('bible', [{ number: 1, title: 'Genesis 1', paragraphCount: 31 }, { number: 51, title: 'Exodus 1', paragraphCount: 22 }])],
])

function list(gate: ContinueGate | null, positions = emptyLabPositionState('device'), memory = emptyReadingMemory()) {
  return readingNowList({ memory, viewer: null, positions, books, continued: gate })
}

describe('Continue lists a book only after three page turns', () => {
  it('a book opened and closed (a place, no turns) is not listed; its place still resumes', () => {
    const positions = emptyLabPositionState('device')
    positions.books['moby-dick'] = place({ bookId: 'moby-dick' })
    const result = list({ since: SINCE, books: {} }, positions)
    expect(result.readingNow).toEqual([])
    // The place itself is kept: Continue's resume target for the book is still there.
    expect(result.inProgress.map(row => [row.bookId, row.target.paragraphIndex])).toEqual([['moby-dick', 4]])
  })

  it('a book with three turns is listed', () => {
    const positions = emptyLabPositionState('device')
    positions.books['moby-dick'] = place({ bookId: 'moby-dick' })
    expect(list({ since: SINCE, books: { 'moby-dick': SINCE + 20 } }, positions).readingNow.map(row => row.bookId)).toEqual(['moby-dick'])
  })

  it('a book already on Continue stays there: reading from before the rule, or marked when its place was renewed', () => {
    const positions = emptyLabPositionState('device')
    positions.books.hamlet = place({ bookId: 'hamlet', updatedAt: SINCE - 5 })
    positions.books.candide = place({ bookId: 'candide', updatedAt: SINCE + 50 })
    positions.books['moby-dick'] = place({ bookId: 'moby-dick', updatedAt: SINCE + 60 })
    const result = list({ since: SINCE, books: { candide: SINCE - 900 } }, positions)
    expect(result.readingNow.map(row => row.bookId).sort()).toEqual(['candide', 'hamlet'])
  })

  it('a reading session begun before the rule keeps a book listed', () => {
    const hamlet = { bookId: 'hamlet', editionKey: 'original-en', chapterNumber: 1, chapterLabel: 'Chapter 1', paragraphs: ['To be, or not to be, that is the question.', 'Whether tis nobler in the mind to suffer.'] }
    const session = sessionFor(hamlet, { state: 'progressed', startedAt: SINCE - 100, lastActiveAt: SINCE + 100 })
    const memory = applyReadingMemoryEvents(emptyReadingMemory(), [eventFromSession(session)])
    expect(list({ since: SINCE, books: {} }, emptyLabPositionState('device'), memory).readingNow.map(row => row.bookId)).toEqual(['hamlet'])
    const fresh = sessionFor(hamlet, { state: 'progressed', startedAt: SINCE + 1, lastActiveAt: SINCE + 100 })
    const opened = applyReadingMemoryEvents(emptyReadingMemory(), [eventFromSession(fresh)])
    expect(list({ since: SINCE, books: {} }, emptyLabPositionState('device'), opened).readingNow).toEqual([])
  })

  it('the Bible is listed by any biblical book read before the rule or turned three times', () => {
    const positions = emptyLabPositionState('device')
    positions.books.exodus = place({ bookId: 'exodus', headerBook: 'Exodus', sequentialChapter: 51, updatedAt: SINCE + 30 })
    expect(list({ since: SINCE, books: {} }, positions).readingNow).toEqual([])
    expect(list({ since: SINCE, books: { bible: SINCE + 40 } }, positions).readingNow.map(row => row.bookId)).toEqual(['bible'])
    positions.books.genesis = place({ bookId: 'genesis', headerBook: 'Genesis', updatedAt: SINCE - 1 })
    expect(list({ since: SINCE, books: {} }, positions).readingNow.map(row => row.bookId)).toEqual(['bible'])
  })

  it('without a gate the lists are as before', () => {
    const positions = emptyLabPositionState('device')
    positions.books['moby-dick'] = place({ bookId: 'moby-dick' })
    expect(list(null, positions).readingNow.map(row => row.bookId)).toEqual(['moby-dick'])
  })

  it('the reader’s Reading now applies the same rule', () => {
    const positions = emptyLabPositionState('device')
    positions.books['moby-dick'] = place({ bookId: 'moby-dick' })
    positions.books.hamlet = place({ bookId: 'hamlet' })
    const rows = quickBookRows({
      catalogue: [{ id: 'moby-dick', title: 'Moby-Dick', readingStructure: { chapters: [{ number: 1, title: 'Chapter 1' }] } }, { id: 'hamlet', title: 'Hamlet', readingStructure: { chapters: [{ number: 1, title: 'Act 1' }] } }],
      positions, memory: emptyReadingMemory(), viewer: null, continued: { since: SINCE, books: { hamlet: SINCE + 1 } },
    })
    expect(rows.map(row => row.bookId)).toEqual(['hamlet'])
  })
})

describe('a reader’s own books follow the same rule', () => {
  const own = (hex: string, lastActiveAt: number): OwnShelfBook => ({
    key: `epub:${hex}`, hex, kind: 'epub', title: hex, author: '', cover: null, href: `/reader?userBook=${hex}`, savedAt: 0,
    reading: { bookId: `userbook-${hex}`, chapterNumber: 1, chapterLabel: 'Chapter 1', headline: '', percent: 1, wordCount: 100, lastActiveAt, finished: false },
  } as unknown as OwnShelfBook)

  it('an own book opened and left is not listed; three turns list it; one read before the rule stays', () => {
    const opened = own('aa'.repeat(12), SINCE + 10)
    const turned = own('bb'.repeat(12), SINCE + 20)
    const before = own('cc'.repeat(12), SINCE - 20)
    const gate = { since: SINCE, books: { [`userbook-${'bb'.repeat(12)}`]: SINCE + 20 } }
    expect(ownContinueReading([opened, turned, before], gate).map(book => book.hex)).toEqual(['bb'.repeat(12), 'cc'.repeat(12)])
    expect(ownContinueReading([opened, turned, before], null)).toHaveLength(3)
  })
})
