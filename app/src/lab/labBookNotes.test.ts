// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHAPTER_NOTES_PENDING_TRIES, chapterNotesShownTitle, chapterNotesTitle, fetchChapterNotes, storedChapterNotes } from './labChapterNotes'
import type { ChapterNotesRequest } from '../chapterNotes'

/**
 * A biblical book's title-page Primer and Summary on the client (Anders, 16 Dec 2026): the request names the whole
 * book (`book:<name>`), its card is kept on the device under the book, apart from chapter 1's, and a 202 "pending"
 * (another reader's click is writing the card) is asked again after the Worker's wait, never shown as a failure.
 */
const book: ChapterNotesRequest = { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 1108, kind: 'primer', bookTitle: 'The Bible', scope: 'book:Colossians' }
const beats = [{ title: 'In the Bible', text: 'A letter.' }]
const reply = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

afterEach(() => { localStorage.clear() })

describe('a whole book\'s card on the client', () => {
  it('sends the scope, keeps the card under the book, and leaves chapter 1\'s card alone', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) => reply(200, { beats }))
    expect(await fetchChapterNotes(book, { fetchImpl })).toEqual({ ok: true, beats })
    expect(JSON.parse(String(fetchImpl.mock.calls[0][1].body))).toMatchObject({ scope: 'book:Colossians', chapterNumber: 1108, kind: 'primer' })
    expect(storedChapterNotes(book)).toEqual(beats)
    expect(storedChapterNotes({ ...book, scope: undefined })).toBeNull()
  })

  it('a pending card is asked for again after the wait, then shown', async () => {
    const waits: number[] = []
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(reply(202, { pending: true, retryAfterMs: 1500 }))
      .mockResolvedValueOnce(reply(202, { pending: true, retryAfterMs: 1500 }))
      .mockResolvedValueOnce(reply(200, { beats }))
    expect(await fetchChapterNotes(book, { fetchImpl, sleep: async ms => { waits.push(ms) } })).toEqual({ ok: true, beats })
    expect(waits).toEqual([1500, 1500])
    expect(fetchImpl).toHaveBeenCalledTimes(3)
  })

  it('gives up after a bounded wait (the card\'s Retry is then the reader\'s)', async () => {
    const fetchImpl = vi.fn(async () => reply(202, { pending: true, retryAfterMs: 2000 }))
    expect(await fetchChapterNotes(book, { fetchImpl, sleep: async () => {} })).toEqual({ ok: false, status: 202 })
    expect(fetchImpl).toHaveBeenCalledTimes(CHAPTER_NOTES_PENDING_TRIES + 1)
  })

  it('its title is the book\'s, in the page\'s names', () => {
    expect(chapterNotesTitle('primer', 'Colossians')).toBe('Primer · Colossians')
    expect(chapterNotesTitle('end', 'Colossians', 'summary')).toBe('Summary · Colossians')
    expect(chapterNotesShownTitle('Primer · Colossians', 'da')).not.toBe('Primer · Colossians')
  })
})
