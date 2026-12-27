import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadLabBookSource } from './labSource'
import { tokenizeHearingWords } from './labHearing'
import { resetVerseLines, verseLineStarts } from './labVerseLines'

const PUBLIC = resolve(__dirname, '../../public')
const load = (bookId: string, primaryEditionKey: string, compareEditionKey?: string) =>
  loadLabBookSource({ bookId, primaryEditionKey, compareEditionKey, chapterNumber: 1, readingFirst: true })

/** The reader's one way in (Scroll, Book, phone, Print, and the next chapter's opening) registers stored verse. */
describe('verse stored with line breaks, as a book opens', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
    const file = join(PUBLIC, decodeURIComponent(new URL(String(input instanceof Request ? input.url : input), 'https://tinct.app').pathname))
    return existsSync(file) ? new Response(readFileSync(file)) : new Response('', { status: 404 })
  })))
  afterEach(() => { vi.unstubAllGlobals(); resetVerseLines() })

  it('sets a poem whose edition carries no verse flag in its lines, its text and words untouched', async () => {
    const { paragraphs } = await load('divine-comedy', 'original-en')
    expect(paragraphs[0]).toBe('Midway upon the journey of our life\nI found myself within a forest dark,\nFor the straightforward pathway had been lost.')
    expect([...verseLineStarts(paragraphs[0])!]).toEqual([7, 14])
    expect(tokenizeHearingWords(paragraphs[0])).toHaveLength(21)
  })

  it('does the same in Compare, and leaves the prose beside it flowing', async () => {
    const { paragraphs, compareParagraphs } = await load('divine-comedy', 'modern-en', 'original-en')
    expect(paragraphs.some(text => verseLineStarts(text))).toBe(false)
    expect(verseLineStarts(compareParagraphs[0])?.size).toBe(2)
  })

  it('leaves prose wrapped by its source flowing', async () => {
    const { paragraphs } = await load('ulysses', 'original-en')
    expect(paragraphs.filter(text => text.includes('\n')).length).toBeGreaterThan(50)
    expect(paragraphs.some(text => verseLineStarts(text))).toBe(false)
  })
})
