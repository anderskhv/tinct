// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { NEW_READER_KEY } from './newReader/newReaderFlag'
import { hasOpeningEntry, markOpeningEntered } from './firstVisitHistory'
import { consumeLabReaderHandoffForPage, releaseLabReaderHandoffForPage, firstOpeningForPage, LAB_READER_HANDOFF_KEY } from './labReaderHandoff'

const visit = () => {
  const intent = consumeLabReaderHandoffForPage()
  expect(consumeLabReaderHandoffForPage()).toBe(intent)
  releaseLabReaderHandoffForPage(intent)
  return intent
}
function start() {
  history.replaceState({ other: 42 }, '', '/reader?sharedReader=1')
  localStorage.setItem(NEW_READER_KEY, '1')
  sessionStorage.setItem(LAB_READER_HANDOFF_KEY, JSON.stringify({
    kind: 'open-reader', bookId: 'frankenstein', primaryEditionKey: 'original-en', resumeLatest: true, firstOpening: true,
    savedPlace: { bookId: 'frankenstein', chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 },
  }))
}
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  history.replaceState(null, '', '/reader')
})
it('recovers the first opening on reload without pinning a place or replaying a tuple', () => {
  start()
  expect(visit()?.bookId).toBe('frankenstein')
  expect(sessionStorage.getItem(LAB_READER_HANDOFF_KEY)).toBeNull()
  expect(history.state).toEqual({ other: 42, tinctOpening: { bookId: 'frankenstein', primaryEditionKey: 'original-en' } })
  expect(visit()).toMatchObject({ bookId: 'frankenstein', primaryEditionKey: 'original-en', resumeLatest: true })
  expect(firstOpeningForPage()).toBe(true)
  expect(localStorage.getItem('tinct-lab-position')).toBeNull()
  localStorage.setItem(NEW_READER_KEY, '0')
  expect(visit()).toBeNull()
})
it('keeps new links ahead of the history entry and ignores unknown titles', () => {
  start()
  visit()
  history.replaceState(history.state, '', '/reader?book=hamlet&chapter=8')
  expect(visit()?.bookId).toBe('hamlet')
  expect(firstOpeningForPage()).toBe(false)
  history.replaceState({ tinctOpening: { bookId: 'unknown-xyz', primaryEditionKey: 'original-en' } }, '', '/reader')
  expect(visit()).toBeNull()
})
it('does not drop the initial handoff if history is unavailable', () => {
  start()
  vi.spyOn(history, 'replaceState').mockImplementation(() => { throw Error('unavailable') })
  expect(visit()?.bookId).toBe('frankenstein')
})

it('does not use the entry when the shared reader is explicitly disabled', () => {
  start()
  visit()
  history.replaceState(history.state, '', '/reader?sharedReader=0')
  expect(hasOpeningEntry()).toBe(false)
  expect(visit()).toBeNull()
})

it('clears the old title before stripping an explicit chapter URL', () => {
  start()
  visit()
  history.replaceState(history.state, '', '/reader?sharedReader=1&book=hamlet&chapter=8')
  expect(visit()?.bookId).toBe('hamlet')
  expect(location.search).not.toContain('chapter')
  expect(visit()).toBeNull()
})

it('invalidates an earlier title on a same-address book switch', () => {
  start()
  visit()
  sessionStorage.setItem(LAB_READER_HANDOFF_KEY, JSON.stringify({
    kind: 'open-reader', bookId: 'hamlet', primaryEditionKey: 'original-en', resumeLatest: true,
    savedPlace: { bookId: 'hamlet', chapterNumber: 8, paragraphIndex: 4, wordIndex: 7, page: 1 },
  }))
  expect(visit()?.bookId).toBe('hamlet')
  expect(hasOpeningEntry()).toBe(false)
  expect(visit()).toBeNull()
})

it('returns to the text after turning past the title, even before a normal save', () => {
  start()
  visit()
  expect(hasOpeningEntry()).toBe(true)
  markOpeningEntered('frankenstein')
  expect(visit()?.bookId).toBe('frankenstein')
  expect(firstOpeningForPage()).toBe(false)
  expect(localStorage.getItem('tinct-lab-position')).toBeNull()
})
