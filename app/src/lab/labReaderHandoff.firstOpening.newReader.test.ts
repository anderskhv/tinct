import { describe, expect, it, vi } from 'vitest'
import { consumeLabReaderHandoff, firstOpeningForPage } from './labReaderHandoff'

// The new reader's title page opens only for the library's first-opening hand-off (N-49; progress/S6-questions.md
// Q-S6-21): the first chapter's first word, with the account's latest place asked for (resumeLatest).
function storageWith(value: unknown) {
  let raw = JSON.stringify(value)
  return { getItem: vi.fn(() => raw), removeItem: vi.fn(() => { raw = '' }) }
}
const start = { bookId: 'moby-dick', chapterNumber: 1, page: 0, paragraphIndex: 0, wordIndex: 0 }
const open = (extra: Record<string, unknown>) => {
  consumeLabReaderHandoff(storageWith({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', ...extra }))
  return firstOpeningForPage()
}

describe('the new reader’s first opening', () => {
  it('is the library’s hand-off: the first word, resumeLatest, firstOpening', () => {
    expect(open({ firstOpening: true, resumeLatest: true, savedPlace: start })).toBe(true)
  })
  it('is never a locked hand-off (no resumeLatest), with or without a place', () => {
    expect(open({ firstOpening: true, savedPlace: start })).toBe(false)
    expect(open({ firstOpening: true })).toBe(false)
  })
  it('is never a hand-off that names a later place', () => {
    expect(open({ firstOpening: true, resumeLatest: true, savedPlace: { ...start, chapterNumber: 3 } })).toBe(false)
    expect(open({ firstOpening: true, resumeLatest: true, savedPlace: { ...start, paragraphIndex: 5 } })).toBe(false)
  })
  it('needs the library’s mark', () => {
    expect(open({ resumeLatest: true, savedPlace: start })).toBe(false)
  })
})
