// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { NEW_READER_KEY } from './newReader/newReaderFlag'
import type { ReaderFrameHost } from './readerFrame'

let host: Partial<ReaderFrameHost> | null = null
vi.mock('./readerFrame', async original => ({ ...await original<typeof import('./readerFrame')>(), libraryHost: () => host }))

const { hasOpeningEntry } = await import('./firstVisitHistory')
const { consumeLabReaderHandoffForPage, releaseLabReaderHandoffForPage, firstOpeningForPage, LAB_READER_HANDOFF_KEY } = await import('./labReaderHandoff')

const visit = () => { const intent = consumeLabReaderHandoffForPage(); releaseLabReaderHandoffForPage(intent); return intent }
const tap = (bookId: string, chapterNumber = 1, firstOpening = false) => sessionStorage.setItem(LAB_READER_HANDOFF_KEY, JSON.stringify({
  kind: 'open-reader', bookId, primaryEditionKey: 'original-en', resumeLatest: true, ...(firstOpening ? { firstOpening } : {}),
  savedPlace: { bookId, chapterNumber, paragraphIndex: 0, wordIndex: 0, page: 0 },
}))
const saved = (bookId: string, sequentialChapter: number, updatedAt = 1798460000000) => localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { [bookId]: {
  bookId, headerBook: bookId, chapterNumber: sequentialChapter, sequentialChapter, paragraphIndex: 0, wordIndex: 0, pageIndex: 0,
  primaryEditionKey: 'original-en', readerMode: 'read', updatedAt, deviceId: 'd', rev: 1,
} }, recentChapters: {}, finished: {}, owner: null, hidden: {}, lastSettledBookId: bookId, lastSettledAt: 1798460000000, updatedAt: 1798460000000, deviceId: 'd' }))
const loadedAgain = () => history.replaceState(null, '', '/reader?sharedReader=1')

beforeEach(() => { host = {}; localStorage.setItem(NEW_READER_KEY, '1'); loadedAgain() })
afterEach(() => { host = null; localStorage.clear(); sessionStorage.clear(); history.replaceState(null, '', '/reader') })

it('opens the tapped book again when the frame loads twice and its history state is gone', () => {
  tap('frankenstein', 1, true)
  expect(visit()?.bookId).toBe('frankenstein')
  loadedAgain()
  expect(hasOpeningEntry()).toBe(true)
  expect(visit()?.bookId).toBe('frankenstein')
  expect(firstOpeningForPage()).toBe(true)
})
it('opens a begun book again, not on its title page', () => {
  tap('hamlet', 8)
  visit()
  loadedAgain()
  expect(visit()?.bookId).toBe('hamlet')
  expect(firstOpeningForPage()).toBe(false)
})
it('opens it again when the whole window is loaded instead', () => {
  saved('hamlet', 8)
  tap('hamlet', 8)
  visit()
  host = null
  expect(visit()).toMatchObject({ bookId: 'hamlet', savedPlace: { chapterNumber: 8 } })
})
it('keeps the hand-off’s place while this device has none, and never makes one up', () => {
  saved('pride-and-prejudice', 7)
  tap('hamlet', 8)
  visit()
  loadedAgain()
  expect(visit()?.savedPlace).toMatchObject({ bookId: 'hamlet', chapterNumber: 8 })
  host = null
  expect(visit()).toBeNull()
})
it('a place that has come since wins, by its own clock: the account’s was written before the tap', () => {
  saved('hamlet', 8)
  tap('hamlet', 8)
  visit()
  saved('hamlet', 9, 1798460000001)
  loadedAgain()
  expect(visit()?.savedPlace).toMatchObject({ chapterNumber: 9 })
})
it('a link in the frame clears it', () => {
  tap('frankenstein', 1, true)
  visit()
  history.replaceState(null, '', '/reader?sharedReader=1&book=hamlet&chapter=8')
  expect(visit()?.bookId).toBe('hamlet')
  loadedAgain()
  expect(visit()).toBeNull()
})
it('never goes back to an older place of this device than the account’s it opened at', () => {
  saved('hamlet', 3)
  tap('hamlet', 8)
  visit()
  loadedAgain()
  expect(visit()?.savedPlace).toMatchObject({ chapterNumber: 8 })
  host = null
  expect(visit()).toBeNull()
})
