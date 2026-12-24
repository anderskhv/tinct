import { afterEach, describe, expect, it, vi } from 'vitest'
import { OWN_BOOK_PRIMER_CHAPTER, fetchOwnChapterNotes, ownBookPages, ownChapterNotesBody, ownChapterPages, primerBeats, recapBeats, type OwnChapterNotesSource } from './ownChapterNotes'
import { parsePrimer } from '../../companion/primerParse'
import { buildCompanionSystem, parseCompanionRequest } from '../../companion/companionRequest'

const HEX = 'aa11bb22cc33dd44ee55ff66'
const source: OwnChapterNotesSource = {
  bookTitle: 'Lamplit Conjectures', bookAuthor: 'Gale Editor', chapterNumber: 3, chapterTitle: '2 Controversial Candles',
  paragraphs: ['The lamp explains itself while it explains everything else.', 'Yet the shade disagrees, and the room is lit where they meet.'],
}
const PRIMER = {
  kind: 'narrative', gist: 'Two accounts of the evening meet in one room.',
  sections: [{ title: 'Where we are', items: ['The lamp and the shade disagree.'] }, { title: 'Threads to watch', items: [{ text: 'Where the light falls', cite: '{p. 1}' }] }],
  map: [{ title: 'The lamp', pages: 'p. 1' }, { title: 'The shade', pages: 'p. 1' }, { title: 'The room', pages: 'p. 1' }],
}
const answer = (text: string) => new Response(JSON.stringify({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }), { status: 200, headers: { 'Content-Type': 'application/json' } })

afterEach(() => vi.restoreAllMocks())

describe("an own book's Primer and Recap, made from this device's text (One Tinct, 22 Oct 2026)", () => {
  it('sends the chapter as an own EPUB’s pages, with no book id or edition: the Worker reads it as a primer', () => {
    const body = ownChapterNotesBody('primer', source)
    const text = JSON.stringify(body)
    expect(text).not.toContain('userbook')
    expect(text).not.toContain('bookId')
    expect(text).not.toContain('editionKey')
    expect(body).toMatchObject({ stream: false, companion: { intent: 'chapter', context: { kind: 'epub', bookTitle: 'Lamplit Conjectures', chapterLabel: '2 Controversial Candles' }, chapter: { action: { kind: 'primer', unitKey: 'chapter-3' } } } })
    // The Worker's own parser accepts it as Before you start on an own EPUB.
    expect(parseCompanionRequest(body.companion)).toMatchObject({ intent: 'chapter', epub: true })
  })

  it('sends the book\'s contents nearest the chapter with its Primer, titles only (its first part: where the chapter sits; 11 Nov 2026)', () => {
    const chapters = Array.from({ length: 5 }, (_, i) => ({ number: i + 1, title: `${i} Chapter title ${i}` }))
    const body = ownChapterNotesBody('primer', { ...source, chapters }) as { companion: Record<string, unknown> }
    const outline = { titles: chapters.map(chapter => chapter.title), at: 2, first: 1, total: 5 }
    expect(body).toMatchObject({ companion: { chapter: { action: { kind: 'primer', unitKey: 'chapter-3', outline } } } })
    // Never a chapter's text: titles only.
    expect(JSON.stringify((body.companion.chapter as { action: unknown }).action)).not.toContain('lamp')
    const parsed = parseCompanionRequest(body.companion)!
    expect(buildCompanionSystem(parsed)).toContain('> 2 Chapter title 2  (this chapter)')
    // No list, or a book of one chapter: none sent, and the prompt says so.
    expect(JSON.stringify(ownChapterNotesBody('primer', source))).not.toContain('outline')
    expect(buildCompanionSystem(parseCompanionRequest((ownChapterNotesBody('primer', source) as { companion: unknown }).companion)!)).toContain('CONTENTS: none given.')
    // Recap carries no primer action, so no outline.
    expect(ownChapterNotesBody('end', { ...source, chapters })).not.toHaveProperty('companion.chapter')
  })

  it('asks the margin reader’s Recap of the chapter as an ask, with the same context', () => {
    const body = ownChapterNotesBody('end', source) as { messages: Array<{ content: string }>; companion: { intent: string } }
    expect(body.companion.intent).toBe('ask')
    expect(body.messages[0].content).toContain('They have just finished the chapter "2 Controversial Candles"')
    expect(JSON.stringify(body)).not.toContain('userbook')
    expect(parseCompanionRequest(body.companion)).toMatchObject({ intent: 'ask' })
  })

  it('keeps paragraphs whole on pages within the Worker’s bounds', () => {
    const pages = ownChapterPages(['a'.repeat(12_000), 'b'.repeat(12_000), 'c'.repeat(40_000)])
    expect(pages.map(p => p.text.length)).toEqual([12_000, 12_000, 19_000, 19_000, 2_000])
    expect(pages.map(p => p.n)).toEqual([1, 2, 3, 4, 5])
  })

  it('shows a primer and a recap as the card’s titled beats', () => {
    expect(primerBeats(parsePrimer(JSON.stringify(PRIMER))!)).toEqual([
      { title: 'In brief', text: 'Two accounts of the evening meet in one room.' },
      { title: 'Where we are', text: 'The lamp and the shade disagree.' },
      { title: 'Threads to watch', text: 'Where the light falls' },
    ])
    // v5 (11 Nov 2026): the role under its own title, then How it's built (one part a line) and Watch for, as a Tinct book's Primer.
    const v5 = { kind: 'narrative', role: 'In Lamplit Conjectures', gist: 'The second essay turns from the lamp to the room it lights.',
      sections: [{ title: "How it's built", items: [{ text: 'An exchange between lamp and shade.', cite: '{p. 1}' }, { text: 'A closing view of the room.', cite: '{p. 1}' }] }, { title: 'Watch for', items: [{ text: 'Where the light falls.', cite: '{p. 1}' }] }] }
    expect(primerBeats(parsePrimer(JSON.stringify(v5))!)).toEqual([
      { title: 'In Lamplit Conjectures', text: 'The second essay turns from the lamp to the room it lights.' },
      { title: "How it's built", text: 'An exchange between lamp and shade. · A closing view of the room.', items: ['An exchange between lamp and shade.', 'A closing view of the room.'] },
      { title: 'Watch for', text: 'Where the light falls.' },
    ])
    // A whole document has no first part.
    expect(primerBeats(parsePrimer(JSON.stringify({ ...v5, role: '', gist: '' }))!)!.map(beat => beat.title)).toEqual(["How it's built", 'Watch for'])
    expect(recapBeats('**The lamp** explains.\n\nWhat the shade sets up next.')).toEqual([
      { title: 'Main points', text: 'The lamp explains.' },
      { title: 'What it sets up', text: 'What the shade sets up next.' },
    ])
    expect(recapBeats('  ')).toBeNull()
  })

  it('asks the account’s companion signed in, the guest one signed out, and never names the book', async () => {
    const calls: Array<[string, RequestInit]> = []
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => { calls.push([url, init]); return answer(JSON.stringify(PRIMER)) })
    const signedIn = await fetchOwnChapterNotes('primer', source, { readToken: async () => 'token', fetchImpl })
    expect(signedIn).toMatchObject({ ok: true, beats: [{ title: 'In brief' }, { title: 'Where we are' }, { title: 'Threads to watch' }] })
    expect(calls[0][0]).toMatch(/\/api\/chat$/)
    expect((calls[0][1].headers as Record<string, string>).Authorization).toBe('Bearer token')
    const recap = await fetchOwnChapterNotes('end', source, { readToken: async () => null, fetchImpl: vi.fn(async (url: string, init: RequestInit) => { calls.push([url, init]); return answer('It explains.\n\nIt sets up the shade.') }) })
    expect(recap).toMatchObject({ ok: true, beats: [{ title: 'Main points', text: 'It explains.' }, { title: 'What it sets up' }] })
    expect(calls[1][0]).toMatch(/\/api\/lab-chat$/)
    for (const [url, init] of calls) {
      expect(url).not.toContain('chapter-notes')
      expect(String(init.body)).not.toContain(HEX)
    }
  })

  it('says it failed, without throwing, when the companion refuses or answers no primer', async () => {
    expect(await fetchOwnChapterNotes('primer', source, { fetchImpl: async () => new Response('{}', { status: 500 }) })).toMatchObject({ ok: false, status: 500 })
    expect(await fetchOwnChapterNotes('primer', source, { fetchImpl: async () => answer('not a primer') })).toMatchObject({ ok: false })
    expect(await fetchOwnChapterNotes('primer', source, { fetchImpl: async () => { throw new Error('offline') } })).toMatchObject({ ok: false, status: 0 })
  })

  describe('the whole book’s Primer in the new reader (Anders, 10 Dec 2026)', () => {
    const book = [
      { number: 1, title: 'The Lamp', paragraphs: ['The lamp explains itself while it explains everything else.'] },
      { number: 2, title: 'The Shade', paragraphs: ['Yet the shade disagrees.', 'The room is lit where they meet.'] },
      { number: 3, title: 'Empty', paragraphs: [] },
    ]
    const whole: OwnChapterNotesSource = { ...source, chapterNumber: OWN_BOOK_PRIMER_CHAPTER, chapterTitle: 'Lamplit Conjectures', paragraphs: [], book }

    it('sends every chapter with text as a page of its own, titled, with no book id, as the unit "book" the Worker reads as a whole document', () => {
      const body = ownChapterNotesBody('primer', whole) as { companion: Record<string, unknown> }
      expect(body).toMatchObject({ companion: { intent: 'chapter', context: { kind: 'epub', bookTitle: 'Lamplit Conjectures', chapterLabel: 'Lamplit Conjectures',
        pages: [{ n: 1, text: 'The Lamp\n\nThe lamp explains itself while it explains everything else.' }, { n: 2, text: 'The Shade\n\nYet the shade disagrees.\n\nThe room is lit where they meet.' }] },
      chapter: { action: { kind: 'primer', unitKey: 'book', unitTitle: 'Lamplit Conjectures', unitKind: 'book' } } } })
      const text = JSON.stringify(body)
      expect(text).not.toContain('bookId')
      expect(text).not.toContain('editionKey')
      expect(text).not.toContain('outline')
      const parsed = parseCompanionRequest(body.companion)!
      expect(parsed).toMatchObject({ intent: 'chapter', epub: true, chapter: { action: { unitKey: 'book', unitKind: 'book' } } })
      // A whole document: its first part says what the book is ("In brief"), as the library's book-level primer opens.
      expect(buildCompanionSystem(parsed)).toContain('the chapter is the whole document')
    })

    it('fits a long book in the Worker’s bounds: each chapter cut to its opening, and past 316 chapters an even sample with the first and the last', () => {
      const long = Array.from({ length: 40 }, (_, i) => ({ title: `Chapter ${i + 1}`, paragraphs: [`${'word '.repeat(4_000)}end${i}`] }))
      const pages = ownBookPages(long)
      expect(pages).toHaveLength(40)
      expect(pages.every(page => page.text.length <= 19_000 && page.text.startsWith('Chapter '))).toBe(true)
      expect(pages.reduce((sum, page) => sum + page.text.length, 0)).toBeLessThanOrEqual(190_000)
      const many = ownBookPages(Array.from({ length: 1_000 }, (_, i) => ({ title: `Part ${i + 1}`, paragraphs: ['x '.repeat(500)] })))
      expect(many).toHaveLength(316)
      expect(many[0].text.startsWith('Part 1\n')).toBe(true)
      expect(many[many.length - 1].text.startsWith('Part 1000\n')).toBe(true)
      expect(many.map(page => page.n)).toEqual(Array.from({ length: 316 }, (_, i) => i + 1))
      expect(ownBookPages([{ title: 'Blank', paragraphs: ['', '  '] }])).toEqual([])
    })

    it('is made by the same request as a chapter primer and read as the same beats', async () => {
      const calls: Array<[string, RequestInit]> = []
      const result = await fetchOwnChapterNotes('primer', whole, { readToken: async () => 'token', fetchImpl: vi.fn(async (url: string, init: RequestInit) => { calls.push([url, init]); return answer(JSON.stringify({ ...PRIMER, role: 'In brief' })) }) })
      expect(result).toMatchObject({ ok: true, beats: [{ title: 'In brief' }, { title: 'Where we are' }, { title: 'Threads to watch' }] })
      expect(calls).toHaveLength(1)
      expect(calls[0][0]).toMatch(/\/api\/chat$/)
      expect(String(calls[0][1].body)).toContain('"unitKey":"book"')
      expect(String(calls[0][1].body)).not.toContain(HEX)
    })
  })
})
