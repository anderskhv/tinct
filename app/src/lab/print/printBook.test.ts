// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChatConversation } from '../../types'
import type { LabHighlight } from '../labHighlights'
import { chapterPaper, type PrintChapter } from './printBook'
import { bookPrintSource, prepareBookPrint, type BookPrintInput } from './printBookRun'
import { clearPaper } from './printPaper'
import { printShortcut } from './printShortcut'

const text = ['“A prince ought to _fear_ two things.', 'The second paragraph stands alone.', 'A third one here.', 'A fourth one here.', 'The last one.']
const mark = (extra: Partial<LabHighlight> = {}): LabHighlight => ({ id: 'hl-1-a', bookId: 'b', editionKey: 'en', chapterNumber: 1, paragraphIndex: 1, fromWord: 1, endParagraphIndex: 1, toWord: 3, color: 'rose', inked: true, ...extra })
const chapter = (marks: LabHighlight[] = [], extra: Partial<PrintChapter> = {}): PrintChapter => ({ bookId: 'b', number: 1, title: 'Chapter 1 — On fear', paragraphs: text, marks, answers: [], language: 'en', ...extra })
const both = { notes: true, answers: true }
const words = (node: Element) => { const copy = node.cloneNode(true) as Element; copy.querySelectorAll('.pr-note, .pr-initial, header').forEach(item => item.remove()); return [...copy.querySelectorAll('.pr-p')].map(p => p.textContent) }

afterEach(clearPaper)

describe('a chapter on paper', () => {
  it('prints every word of the chapter once, whatever is marked on it', () => {
    const plain = ['“A prince ought to fear two things.', ...text.slice(1)]
    expect(words(chapterPaper(chapter(), both))).toEqual(plain)
    const marks = [mark({ note: 'n' }), mark({ id: 'hl-2-b', color: 'sage', paragraphIndex: 0, fromWord: 2, endParagraphIndex: 2, toWord: 2, note: 'over three' })]
    expect(words(chapterPaper(chapter(marks), both))).toEqual(plain)
  })
  it('sets a line of stars as a break of its own', () => {
    const page = chapterPaper(chapter([], { paragraphs: ['One part ends here.', '* * *', 'The next begins.'] }), both)
    expect([...page.querySelectorAll('.is-star-break')].map(p => p.textContent)).toEqual(['* * *'])
  })
  it('washes the marked words in one piece and sets the note just before them', () => {
    const page = chapterPaper(chapter([mark({ note: '- **mind**\n- the gap' })]), both), washed = page.querySelector('mark')!
    expect(washed.textContent).toContain('second paragraph')
    const note = page.querySelector('.pr-note')!
    expect([...note.querySelectorAll('li')].map(item => item.textContent)).toEqual(['mind', 'the gap'])
    expect(note.querySelector('strong')?.textContent).toBe('mind')
    expect(note.closest('.pr-p')!.textContent).toMatch(/^The /)
  })
  it('leaves notes and answers out when they are not wanted, and keeps the highlight', () => {
    const page = chapterPaper(chapter([mark({ note: 'n' })], { answers: [{ label: 'Explain', paragraphIndex: 0, fromWord: 0, body: 'Why' }] }), { notes: false, answers: false })
    expect(page.querySelector('.pr-note')).toBeNull()
    expect(page.querySelectorAll('mark')).toHaveLength(1)
  })
  it('sets a note on the whole chapter at its end', () => {
    const page = chapterPaper(chapter([mark({ id: 'hl-3-c', kind: 'chapter', paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 0, note: 'all of it' })]), both)
    expect(page.querySelector('.pr-p:last-child')!.lastElementChild?.textContent).toBe('all of it')
    expect(page.querySelector('mark')).toBeNull()
  })
  it('prints only the marked paragraphs with their neighbours when asked, and says where it skips', () => {
    const page = chapterPaper(chapter([mark({ paragraphIndex: 4, endParagraphIndex: 4, fromWord: 0, toWord: 1 })]), both, { only: true })
    expect([...page.querySelectorAll('.pr-p, .pr-gap')].map(p => p.textContent)).toEqual(['· · ·', text[3], text[4]])
  })
  it('keeps a note whose paragraph the edition no longer has: it stands at the end', () => {
    const page = chapterPaper(chapter([mark({ paragraphIndex: 90, endParagraphIndex: 90, note: 'still here' })]), both, { only: true })
    expect([...page.querySelectorAll('.pr-note')].map(note => note.textContent)).toEqual(['still here'])
    expect(page.querySelector('.pr-p')).not.toBeNull()
  })
})

describe('Print for a book', () => {
  const card = (kind: string, messages: Array<[string, string]>): ChatConversation => ({ id: `mc_${kind}`, bookId: 'b', chapterNumber: 2, startTimestamp: 1, endTimestamp: 1, preview: '',
    messages: messages.map(([role, content], id) => ({ id: String(id), role, content, timestamp: 1 })) as ChatConversation['messages'],
    card: { id: kind, kind, chapterNumber: 2, at: 1, u: 1, anchor: { editionKey: 'en', chapterNumber: 2, paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 2 } } })
  const input = (extra: Partial<BookPrintInput> = {}): BookPrintInput => ({ bookId: 'b', title: 'The Prince', editionKey: 'en', language: 'en', plain: true, chapters: [1, 2, 3].map(number => ({ number, title: `Chapter ${number}` })),
    open: { number: 1, title: 'Chapter 1', paragraphs: text }, highlights: [mark({ note: 'n' })], conversations: [], answerName: kind => kind, load: vi.fn(async number => ({ title: `Chapter ${number}`, paragraphs: [`Words of ${number}.`, 'And more here.'] })), ...extra })
  const run = (scope: 'chapter' | 'marked' | 'all', source = input(), choices = { notes: true, answers: false }) => prepareBookPrint(bookPrintSource(source), scope, choices, () => {}, new AbortController().signal)

  it('prints the open chapter without asking for anything, the marked chapters, or all of them in order', async () => {
    const source = input()
    await run('chapter', source)
    expect(source.load).not.toHaveBeenCalled()
    expect(document.querySelectorAll('.tinct-print .pr-chapter')).toHaveLength(1)
    await run('all')
    expect([...document.querySelectorAll('.tinct-print header small')].map(node => node.textContent)).toEqual(['Chapter 1.', 'Chapter 2.', 'Chapter 3.'])
    expect(document.querySelectorAll('.tinct-print')).toHaveLength(1)
    await run('marked')
    expect(document.querySelectorAll('.tinct-print .pr-chapter')).toHaveLength(1)
  })
  it('prints an answer without the request that made it, and a typed question with it', async () => {
    const conversations = [card('explain', [['user', 'Explain this passage.'], ['assistant', '## Why\nBecause.'], ['user', 'Really?'], ['assistant', 'Yes.']])]
    await run('all', input({ conversations }), { notes: true, answers: true })
    const note = [...document.querySelectorAll('.pr-chapter')][1].querySelector('.pr-note')!
    expect(note.textContent).toBe('explainWhyBecause.Really?Yes.')
    expect(note.querySelector('em')?.textContent).toBe('Really?')
  })
  it('prints nothing rather than a book with a hole in it', async () => {
    await expect(run('all', input({ load: async () => null }))).rejects.toThrow()
    expect(document.querySelector('.tinct-print')).toBeNull()
  })
  it('names the file, and puts the page’s title and the reader’s scroll back', async () => {
    document.title = 'Reader'
    const scroller = document.body.appendChild(document.createElement('div'))
    scroller.scrollTo = (({ top }: { top: number }) => { scroller.scrollTop = top }) as never
    scroller.scrollTop = 420
    let named = ''
    window.print = () => { named = document.title; window.dispatchEvent(new Event('beforeprint')); scroller.scrollTop = 0; window.dispatchEvent(new Event('afterprint')) }
    ;(await run('chapter'))!.print()
    expect([named, document.title, scroller.scrollTop]).toEqual(['The Prince, Chapter 1', 'Reader', 420])
    scroller.remove()
  })
})

describe('Cmd+P', () => {
  const key = (extra = {}) => ({ key: 'p', code: 'KeyP', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra })
  it('is Cmd+P or Ctrl+P and nothing else', () => {
    expect([key({ metaKey: true }), key({ ctrlKey: true }), key({ ctrlKey: true, key: 'з' }), key(), key({ metaKey: true, shiftKey: true }), key({ metaKey: true, key: 'l' })].map(printShortcut)).toEqual([true, true, true, false, false, false])
  })
})
