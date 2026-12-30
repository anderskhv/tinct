// @vitest-environment jsdom
// A book taken off My shelf since it was read is removed everywhere (Anders, 30 Dec 2026): a link to it opens it as a
// new book, `/reader` with no book does not continue it, and nothing saved is changed. Putting it back on the shelf,
// or reading it again, ends that.
import { afterEach, describe, expect, it } from 'vitest'
import { LAB_POSITION_STORAGE_KEY } from './labPosition'
import { consumeLabReaderHandoffForPage, firstOpeningForPage, freeModeHandoff, readerHandoffFromUrlParams } from './labReaderHandoff'
import { lastBookTakenOffShelf, readerNamesNoBookToOpen } from './removedLastBook'
import { takenOffShelfSinceRead } from '../preReader/shelfFreshStart'

const owner = 'reader-1'
const now = Date.now()
const readAt = now - 60 * 60 * 1000
const place = { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 5, sequentialChapter: 5, paragraphIndex: 3, wordIndex: 7, pageIndex: 2, primaryEditionKey: 'original-en', updatedAt: readAt, deviceId: 'd', rev: 1 }
const positions = { owner, books: { frankenstein: place }, finished: { frankenstein: [1, 2, 3, 4] }, lastSettledBookId: 'frankenstein', lastSettledAt: readAt }

function store(shelf: Record<string, { saved: boolean; at: number }>, who: string | null = owner) {
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ ...positions, owner: who }))
  localStorage.setItem(`tinct:library-2-saved:${who ?? 'guest'}`, JSON.stringify({ items: shelf, pending: {} }))
}
const saved = () => localStorage.getItem(LAB_POSITION_STORAGE_KEY)

afterEach(() => { localStorage.clear(); sessionStorage.clear() })

describe('the one rule (shelfFreshStart)', () => {
  const membership = (at: number) => ({ removed: ['frankenstein'], tableHidden: [], removedAt: { frankenstein: at } })
  it('a removal after the last reading counts; one before it, an unknown time or a time ahead of the clock does not', () => {
    expect(takenOffShelfSinceRead('frankenstein', readAt, owner, membership(now - 1000), now)).toBe(true)
    expect(takenOffShelfSinceRead('frankenstein', readAt, owner, membership(readAt - 1000), now)).toBe(false)
    expect(takenOffShelfSinceRead('frankenstein', readAt, owner, membership(0), now)).toBe(false)
    expect(takenOffShelfSinceRead('frankenstein', readAt, owner, membership(now + 60_000), now)).toBe(false)
    expect(takenOffShelfSinceRead('frankenstein', readAt, owner, { removed: [], tableHidden: [] }, now)).toBe(false)
  })

  it('the Bible follows the same rule (a removal of the Bible, its places kept per biblical book)', () => {
    expect(takenOffShelfSinceRead('bible', readAt, owner, { removed: ['bible'], tableHidden: [], removedAt: { bible: now - 1000 } }, now)).toBe(true)
  })
})

describe('a link to the book (/reader?book=…, the emails, the end page\'s suggestion)', () => {
  const link = () => readerHandoffFromUrlParams(new URLSearchParams('book=frankenstein'))

  it('opens a removed book as a new book, in the edition it was read in, and changes nothing saved', () => {
    store({ frankenstein: { saved: false, at: now - 1000 } })
    const before = saved()
    const handoff = link()
    expect(handoff).toMatchObject({ bookId: 'frankenstein', startFresh: true, primaryEditionKey: 'original-en', savedPlace: { chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } })
    expect(handoff?.resumeLatest).toBeUndefined()
    expect(saved()).toBe(before)
  })

  it('resumes the book when it is on the shelf, was put back, or was read since it was removed', () => {
    store({ frankenstein: { saved: true, at: now - 1000 } })
    expect(link()).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 5, paragraphIndex: 3, wordIndex: 7 } })
    store({ frankenstein: { saved: false, at: readAt - 1000 } })
    expect(link()).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 5, paragraphIndex: 3 } })
    store({})
    expect(link()).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 5 } })
  })

  it('the page opened from the link shows the book\'s title page, as a new book from the library does', () => {
    store({ frankenstein: { saved: false, at: now - 1000 } })
    window.history.replaceState(null, '', '/reader?book=frankenstein')
    expect(consumeLabReaderHandoffForPage()).toMatchObject({ startFresh: true, savedPlace: { chapterNumber: 1, paragraphIndex: 0 } })
    expect(firstOpeningForPage()).toBe(true)
    window.history.replaceState(null, '', '/reader')
  })

  it('free reading mode opens it as a new book too', () => {
    store({ frankenstein: { saved: false, at: now - 1000 } }, null)
    expect(freeModeHandoff('frankenstein')).toMatchObject({ startFresh: true, savedPlace: { chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 } })
    store({}, null)
    expect(freeModeHandoff('frankenstein')).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 5, paragraphIndex: 3 } })
  })
})

describe('/reader with no book (the home page\'s shortcut, the app\'s start, a reload)', () => {
  it('does not continue the book read last once it is off the shelf', () => {
    store({ frankenstein: { saved: false, at: now - 1000 } })
    const before = saved()
    expect(lastBookTakenOffShelf()).toBe('frankenstein')
    expect(saved()).toBe(before)
  })

  it('continues it when it is on the shelf, put back, or read since', () => {
    store({ frankenstein: { saved: true, at: now - 1000 } })
    expect(lastBookTakenOffShelf()).toBeNull()
    store({ frankenstein: { saved: false, at: readAt - 1000 } })
    expect(lastBookTakenOffShelf()).toBeNull()
    store({})
    expect(lastBookTakenOffShelf()).toBeNull()
  })

  it('counts only an address that names no book and has no hand-off waiting', () => {
    const empty = { getItem: () => null }
    expect(readerNamesNoBookToOpen('', empty, 'k')).toBe(true)
    expect(readerNamesNoBookToOpen('?newReader=1', empty, 'k')).toBe(true)
    expect(readerNamesNoBookToOpen('?book=frankenstein', empty, 'k')).toBe(false)
    expect(readerNamesNoBookToOpen('?userBook=ab12', empty, 'k')).toBe(false)
    expect(readerNamesNoBookToOpen('', { getItem: (key: string) => key === 'k' ? '{}' : null }, 'k')).toBe(false)
  })
})

describe('the Bible, taken off the shelf since it was read (its places are per biblical book)', () => {
  const pin = (bookId: string, headerBook: string, sequentialChapter: number, updatedAt: number) =>
    ({ bookId, headerBook, chapterNumber: 3, sequentialChapter, paragraphIndex: 4, wordIndex: 1, primaryEditionKey: 'kjv-en', updatedAt, deviceId: 'd', rev: 1 })
  function storeBible(removedAt: number, psalmsAt = readAt, genesisAt = readAt - 60 * 60 * 1000) {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ owner, books: { psalms: pin('psalms', 'Psalms', 480, psalmsAt), genesis: pin('genesis', 'Genesis', 3, genesisAt) },
      finished: {}, lastSettledBookId: 'psalms', lastSettledAt: psalmsAt }))
    localStorage.setItem(`tinct:library-2-saved:${owner}`, JSON.stringify({ items: { bible: { saved: false, at: removedAt } }, pending: {} }))
  }

  it('a link opens it anew at its first chapter; /reader with no book does not continue it; nothing saved changes', () => {
    storeBible(now - 1000)
    const before = saved()
    expect(readerHandoffFromUrlParams(new URLSearchParams('book=bible'))).toMatchObject({ bookId: 'bible', startFresh: true, savedPlace: { chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 } })
    expect(lastBookTakenOffShelf()).toBe('bible')
    expect(saved()).toBe(before)
  })

  it('read in any biblical book since the removal (Genesis here, though Psalms was settled last): resumes as before', () => {
    storeBible(now - 1000, readAt, now - 500)
    expect(readerHandoffFromUrlParams(new URLSearchParams('book=bible'))).toMatchObject({ resumeLatest: true })
    expect(lastBookTakenOffShelf()).toBeNull()
  })
})
