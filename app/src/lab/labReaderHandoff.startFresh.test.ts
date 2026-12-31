// @vitest-environment jsdom
// A book taken off the shelf since it was read opens as a new book (Anders, 30 Dec 2026): the library's hand-off says
// so (startFresh), the reader opens it at its start on its title page, and never asks for the saved place.
import { describe, expect, it } from 'vitest'
import { createReaderHandoffIntent } from '../preReader/catalogue'
import { consumeLabReaderHandoff, firstOpeningForPage } from './labReaderHandoff'

const start = { bookId: 'frankenstein', chapterNumber: 1, page: 0, paragraphIndex: 0, wordIndex: 0 }

function storage(value: unknown) {
  const items = new Map([['tinct:lab-reader-handoff', JSON.stringify(value)]])
  return { getItem: (key: string) => items.get(key) ?? null, removeItem: (key: string) => { items.delete(key) } }
}

describe('the fresh-start hand-off', () => {
  it('carries startFresh at the book\'s start, without resumeLatest: the saved place is not looked up', () => {
    const intent = createReaderHandoffIntent({ bookId: 'frankenstein', primaryEditionKey: 'original-en', savedPlace: start, startFresh: true })
    expect(intent).toMatchObject({ bookId: 'frankenstein', startFresh: true, savedPlace: start })
    expect(intent?.resumeLatest).toBeUndefined()
  })

  it('is never a fresh start away from the book\'s start', () => {
    const intent = createReaderHandoffIntent({ bookId: 'frankenstein', primaryEditionKey: 'original-en', savedPlace: { ...start, chapterNumber: 7, paragraphIndex: 11 }, startFresh: true, resumeLatest: true })
    expect(intent?.startFresh).toBeUndefined()
    expect(intent?.resumeLatest).toBe(true)
  })

  it('the library\'s first opening of it shows the title page, as for a new book', () => {
    const intent = consumeLabReaderHandoff(storage({ kind: 'open-reader', bookId: 'frankenstein', primaryEditionKey: 'original-en', startFresh: true, savedPlace: start, firstOpening: true }))
    expect(intent?.startFresh).toBe(true)
    expect(firstOpeningForPage()).toBe(true)
  })

  it('a book still on the shelf keeps the library\'s ordinary resume', () => {
    const intent = consumeLabReaderHandoff(storage({ kind: 'open-reader', bookId: 'frankenstein', primaryEditionKey: 'original-en', resumeLatest: true, savedPlace: { ...start, chapterNumber: 7, paragraphIndex: 11 } }))
    expect(intent).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 7, paragraphIndex: 11 } })
    expect(intent?.startFresh).toBeUndefined()
  })
})
