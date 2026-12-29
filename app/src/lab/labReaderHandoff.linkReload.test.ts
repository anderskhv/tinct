// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { LAB_POSITION_STORAGE_KEY } from './labPosition'
import { LAB_READER_HANDOFF_KEY, consumeLabReaderHandoffForPage, releaseLabReaderHandoffForPage } from './labReaderHandoff'

const load = () => {
  const intent = consumeLabReaderHandoffForPage()
  releaseLabReaderHandoffForPage(intent)
  return intent
}
const place = (bookId: string, chapter: number, updatedAt: number) => ({ bookId, headerBook: bookId, chapterNumber: chapter, sequentialChapter: chapter, paragraphIndex: 3, wordIndex: 2, pageIndex: 0, primaryEditionKey: 'original-en', updatedAt, deviceId: 'd', rev: 1 })
const save = (...places: ReturnType<typeof place>[]) => localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ books: Object.fromEntries(places.map(at => [at.bookId, at])), finished: {} }))
const before = () => Date.now() - 60_000

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  history.replaceState(null, '', '/reader')
})

it('a link loaded again before its first place is saved opens the link, not the book read before it', () => {
  save(place('frankenstein', 2, before()), place('the-prince', 6, before()))
  history.replaceState({ other: 42 }, '', '/reader?book=the-prince&chapter=4&layout=phone')
  expect(load()).toMatchObject({ bookId: 'the-prince', savedPlace: { chapterNumber: 4 } })
  expect(location.search).toBe('?layout=phone')
  for (let again = 0; again < 3; again += 1) {
    expect(load()).toMatchObject({ bookId: 'the-prince', savedPlace: { chapterNumber: 4, paragraphIndex: 0 } })
    expect(location.search).toBe('?layout=phone')
    expect(history.state.other).toBe(42)
  }
})

it('a place saved since the link was opened wins, in its book or another', () => {
  for (const since of ['the-prince', 'frankenstein']) {
    save(place('frankenstein', 2, before()))
    history.replaceState(null, '', '/reader?book=the-prince&chapter=4')
    load()
    save(place('frankenstein', 2, before()), place(since, 5, Date.now() + 1))
    expect(load()).toBeNull()
  }
})

it('older places the account brings meanwhile do not stop it', () => {
  save(place('frankenstein', 2, before()))
  history.replaceState(null, '', '/reader?book=the-prince&chapter=4')
  load()
  save(place('frankenstein', 9, before()), place('hamlet', 5, before()))
  expect(load()?.bookId).toBe('the-prince')
})

it('a new link, and a book opened from the library, come before it', () => {
  save(place('frankenstein', 2, before()))
  history.replaceState(null, '', '/reader?book=the-prince&chapter=4')
  load()
  history.replaceState(history.state, '', '/reader?book=hamlet&chapter=8')
  expect(load()?.bookId).toBe('hamlet')
  sessionStorage.setItem(LAB_READER_HANDOFF_KEY, JSON.stringify({ kind: 'open-reader', bookId: 'frankenstein', primaryEditionKey: 'original-en', resumeLatest: true }))
  expect(load()?.bookId).toBe('frankenstein')
})

it('a link opened again keeps its first time: a place saved elsewhere between the two loads wins', () => {
  const opened = Date.now(), now = vi.spyOn(Date, 'now').mockReturnValue(opened)
  save(place('frankenstein', 2, opened - 60_000))
  history.replaceState(null, '', '/reader?book=the-prince&chapter=4')
  load()
  now.mockReturnValue(opened + 20_000)
  expect(load()?.bookId).toBe('the-prince')
  save(place('frankenstein', 9, opened + 10_000))
  expect(load()).toBeNull()
})

it.each([['a later time', 1, 1], ['the same time, a later revision', 0, 2]])('a place another device dated ahead stops nothing until it changes: %s', (_, later, rev) => {
  const ahead = Date.now() + 10_000
  save(place('frankenstein', 2, ahead))
  history.replaceState(null, '', '/reader?book=the-prince&chapter=4')
  load()
  expect(load()?.bookId).toBe('the-prince')
  save({ ...place('frankenstein', 3, ahead + later), rev })
  expect(load()).toBeNull()
})

it('a link that gave way to a book opened from the library is not opened later', () => {
  save(place('frankenstein', 2, before()))
  history.replaceState(null, '', '/reader?book=the-prince&chapter=4')
  sessionStorage.setItem(LAB_READER_HANDOFF_KEY, JSON.stringify({ kind: 'open-reader', bookId: 'hamlet', primaryEditionKey: 'original-en', resumeLatest: true }))
  expect(load()?.bookId).toBe('hamlet')
  expect(load()?.bookId).not.toBe('the-prince')
})
