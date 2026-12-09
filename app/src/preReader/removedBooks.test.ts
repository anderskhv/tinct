// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyReadingMemory } from '../readingMemory/sessions'
import { emptyLabPositionState, type LabBookPlace } from '../lab/labPosition'
import { REMOVED_BOOK_IDS } from '../data/editionAvailability'
import { PRE_READER_CATALOGUE, searchPreReaderBooks, serializePreReaderCatalogue } from './catalogue'
import { quickBookRows } from './quickBookSwitcher'
import { readingNowList } from './readingNow'
import { withoutRestrictedBooks, type ReadingTable } from '../libraryTwoReading'
import { eligibleLibraryBooks, libraryAssistantSystem, searchLibraryCatalogue, type LibraryCatalogue } from '../lab/libraryLibrarian'
import { READER_COPY, readerText } from '../i18n/readerCopy'

/** The Social Contract and Discourse on Inequality left the library (9 Dec 2026): no list shows them. */
function place(bookId: string, updatedAt: number, chapter = 2): LabBookPlace {
  return { bookId, headerBook: bookId, chapterNumber: chapter, sequentialChapter: chapter, paragraphIndex: 3, wordIndex: 1, pageIndex: 0, primaryEditionKey: 'modern-en', updatedAt, deviceId: 'device', rev: 1 }
}
const chapters = (n: number) => ({ chapters: Array.from({ length: n }, (_, i) => ({ number: i + 1, title: `Chapter ${i + 1}`, paragraphCount: 10 })) })

function positions() {
  const state = emptyLabPositionState('device')
  state.books.odyssey = place('odyssey', 10)
  state.books['social-contract'] = place('social-contract', 30)
  state.books['discourse-on-inequality'] = place('discourse-on-inequality', 20)
  state.lastSettledBookId = 'social-contract'
  return state
}
const catalogue = [
  { id: 'odyssey', title: 'The Odyssey', readingStructure: chapters(24) },
  { id: 'social-contract', title: 'The Social Contract', readingStructure: chapters(4) },
  { id: 'discourse-on-inequality', title: 'Discourse on Inequality', readingStructure: chapters(3) },
]

describe('Reading now, Finished and the book switchers', () => {
  it('the switcher ("Reading now") lists every other book, never a removed one, with or without its catalogue entry', () => {
    for (const entries of [catalogue, catalogue.slice(0, 1)]) {
      const rows = quickBookRows({ catalogue: entries, positions: positions(), memory: emptyReadingMemory(), viewer: null })
      expect(rows.map(row => row.bookId)).toEqual(['odyssey'])
    }
  })
  it('the library\'s list leaves them out of reading, finished and the resume rows, and keeps their places stored', () => {
    const state = positions()
    const before = JSON.stringify(state)
    const books = new Map(catalogue.map(book => [book.id, { id: book.id, title: book.title, chapters: book.readingStructure.chapters }]))
    const list = readingNowList({ memory: emptyReadingMemory(), viewer: null, positions: state, books, completedBookIds: new Set(['discourse-on-inequality']) })
    expect(list.readingNow.map(row => row.bookId)).toEqual(['odyssey'])
    expect(list.inProgress.map(row => row.bookId)).toEqual(['odyssey'])
    expect(list.finished.map(row => row.bookId)).toEqual([])
    expect(list.allFinished.map(row => row.bookId)).toEqual([])
    expect(JSON.stringify(state)).toBe(before)
  })
  it('a cached reading table (the library\'s first paint) drops them, whatever the country', () => {
    const row = (bookId: string) => ({ bookId, title: bookId, author: '', cover: null, wordCount: null, displayYear: '', tone: null, chapterLabel: 'Chapter 2', headline: '', percent: null, recap: null })
    const table = { mode: 'returning', reading: [row('social-contract'), row('odyssey')], finished: [{ bookId: 'discourse-on-inequality', title: 'x', author: '', cover: null, finishedAt: 1 }], shelfReading: [row('social-contract'), row('odyssey')] } as unknown as ReadingTable
    const shown = withoutRestrictedBooks(table, new Set())
    expect(shown.reading.map(book => book.bookId)).toEqual(['odyssey'])
    expect(shown.shelfReading?.map(book => book.bookId)).toEqual(['odyssey'])
    expect(shown.finished).toEqual([])
    const onlyRemoved = withoutRestrictedBooks({ ...table, reading: [row('social-contract')], shelfReading: undefined } as unknown as ReadingTable, new Set())
    expect(onlyRemoved.mode).toBe('new')
  })
})

describe('the catalogue: shelves, search and the library assistant', () => {
  it('keeps an undiscoverable entry only (so a saved place still resolves to the library), on no shelf and in no search', () => {
    for (const id of REMOVED_BOOK_IDS) {
      const book = PRE_READER_CATALOGUE.booksById.get(id)!
      expect(book.discoveryAvailable).toBe(false)
      expect(book.searchAvailable).toBe(false)
      expect(book.editions.every(edition => edition.discoveryAvailable === false)).toBe(true)
      expect(PRE_READER_CATALOGUE.houses.some(house => house.shelves.some(shelf => shelf.books.some(entry => entry.id === id)))).toBe(false)
    }
    for (const query of ['', 'rousseau', 'social contract', 'inequality']) {
      expect(searchPreReaderBooks(query).some(book => REMOVED_BOOK_IDS.includes(book.id)), query).toBe(false)
    }
  })
  it('the library assistant never sees them, not even as the book in front of the reader', () => {
    const served = JSON.parse(JSON.stringify(serializePreReaderCatalogue())) as LibraryCatalogue
    expect(eligibleLibraryBooks(served).some(book => REMOVED_BOOK_IDS.includes(book.id))).toBe(false)
    expect(searchLibraryCatalogue(served, 'Rousseau').some(book => REMOVED_BOOK_IDS.includes(book.id))).toBe(false)
    for (const id of REMOVED_BOOK_IDS) {
      const system = libraryAssistantSystem(served, id)
      expect(system).not.toContain(`"id":"${id}"`)
      expect(system).not.toMatch(/\| (?:The Social Contract|Discourse on [^|]*Inequality[^|]*) \| Jean-Jacques Rousseau \|/)
      expect(system).not.toContain('| Jean-Jacques Rousseau |')
    }
  })
})

describe('the one-line notice', () => {
  it('is reader copy in English and Danish, with no title, reason or name', () => {
    expect(READER_COPY['notice.bookLeft']).toEqual({ en: 'That book has left the library.', da: 'Den bog er ikke længere i biblioteket.' })
    expect(readerText('da', 'notice.bookLeftLibrary')).toBe('Gå til biblioteket')
    for (const text of Object.values(READER_COPY['notice.bookLeft'])) expect(text).not.toMatch(/Rousseau|Contract|Inequality|Anders|Rights|Cole/)
  })
  it('the library shows the same English line for an old link (?notice=book-left), and cleans the address', () => {
    const app = readFileSync(resolve(process.cwd(), 'public/lab/library_2/app.js'), 'utf8')
    expect(app).toContain(`export const BOOK_LEFT_NOTICE='${READER_COPY['notice.bookLeft'].en}';`)
    expect(app).toMatch(/query\.get\('notice'\)==='book-left'\)\{query\.delete\('notice'\);[^}]*history\.replaceState[^}]*notice\(BOOK_LEFT_NOTICE\);\}/)
  })
})
