// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { LabHighlight } from '../labHighlights'
import { knowEarlierText, movedPlace, movedRange, standsAt } from './movedText'
import { OwnTextMarksSync, textMarkOf, type TextItem } from './ownTextMarksSync'
import { OwnTextCardsSync } from './ownTextCardsSync'
import { readPdfTextPlace } from './pdfEditions'
import { userBookId } from './userBookId'
import type { UserBookEdition } from './userEdition'

const HEX = 'cd'.repeat(12), OWNER = 'owner-a', FILE = 'a'.repeat(32)
const book = (source: 'pdf' | 'ocr', converter: number, paragraphs: string[], pages: number[]): UserBookEdition => ({
  format: 'tinct-user-edition-v1', converter, source, title: 'Own', author: '', language: 'en', droppedImages: 0,
  chapters: [{ number: 1, title: 'Pages 1–20', paragraphs, pages }],
})
// The scanner's text: a heading glued on, misread notes, a paragraph cut in two. The page images read: whole, one paragraph more at the top.
const before = book('pdf', 10, [
  'The keeper of lamps has a quarrel with one’s night-watchman.!® Fortunately it is short.',
  'In a crowded port, endless quarrels about weather interfere with the ordinary',
  'handling of cargo. Thus, in Marlow, all human patience is reduced to the wish for quiet:',
  'The gales that in most years sink the coasting ships here are the wish for quiet.!®',
], [7, 8, 8, 8])
const after = () => book('ocr', 2, [
  'THE HARBOUR BOOK',
  'The keeper of lamps has a quarrel with one’s night-watchman.16 Fortunately it is short.',
  'In a crowded port, endless quarrels about weather interfere with the ordinary handling of cargo. Thus, in Marlow, all human patience is reduced to the wish for quiet:',
  'The gales that in most years sink the coasting ships here are the wish for quiet.17',
], [1, 7, 8, 8])
const wordsAt = (edition: UserBookEdition, r: { paragraphIndex: number; fromWord: number; toWord: number }) => edition.chapters[0].paragraphs[r.paragraphIndex].split(/\s+/).slice(r.fromWord, r.toWord).join(' ')
const at = (paragraphIndex: number, fromWord: number, toWord: number, endParagraphIndex = paragraphIndex) => ({ chapterNumber: 1, paragraphIndex, fromWord, endParagraphIndex, toWord })

describe('a passage in a PDF whose text was replaced', () => {
  it('is found by its own words, in another paragraph', () => {
    const now = after(), found = movedRange(now, { converter: 10, ...at(2, 6, 16) }, 'all human patience is reduced to the wish for quiet:')!
    expect(wordsAt(now, found)).toBe('all human patience is reduced to the wish for quiet:')
    expect(found.paragraphIndex).toBe(2)
  })
  it('is found though its note number was misread and it ran over a paragraph break', () => {
    const now = after()
    const note = movedRange(now, { converter: 10, ...at(0, 6, 10) }, 'quarrel with one’s night-watchman.!®')!
    expect(wordsAt(now, note)).toBe('quarrel with one’s night-watchman.16')
    const across = movedRange(now, { converter: 10, ...at(1, 10, 3, 2) }, 'the ordinary handling of cargo.')!
    expect([across.paragraphIndex, across.endParagraphIndex]).toEqual([2, 2])
    expect(wordsAt(now, across)).toBe('the ordinary handling of cargo.')
  })
  it('is left alone when the same few words stand twice, until the earlier text tells which', () => {
    const now = after(), made = { converter: 10, ...at(3, 11, 15) }, words = 'the wish for quiet.!®'
    expect(movedRange(now, made, words)).toBeNull()
    knowEarlierText(now, before)
    const found = movedRange(now, made, words)!
    expect(found.paragraphIndex).toBe(3)
    expect(wordsAt(now, found)).toBe('the wish for quiet.17')
  })
  it('is null when its words are not in the new text', () => {
    expect(movedRange(after(), { converter: 10, ...at(1, 0, 3) }, 'words of a page that was never read here')).toBeNull()
  })
  it('a margin note beside one word needs the earlier text', () => {
    const now = after(), made = { converter: 10, ...at(2, 5, 6) }
    expect(movedRange(now, made, '', true)).toBeNull()
    knowEarlierText(now, before)
    const found = movedRange(now, made, '', true)!
    expect(now.chapters[0].paragraphs[found.paragraphIndex].split(' ')[found.fromWord]).toBe('Marlow,')
  })
  it('a reading place goes to the same words, and to its page when they are gone', () => {
    const now = after(), place = movedPlace(now, before, { chapterNumber: 1, paragraphIndex: 2, wordIndex: 6 })!
    expect(now.chapters[0].paragraphs[place.paragraphIndex].split(' ')[place.wordIndex]).toBe('all')
    const other = book('ocr', 2, ['Nothing alike is printed.', 'Another page altogether stands here.'], [7, 8])
    expect(movedPlace(other, before, { chapterNumber: 1, paragraphIndex: 2, wordIndex: 6 })).toMatchObject({ paragraphIndex: 1 })
  })
  it('knows numbers that point at other words', () => {
    expect(standsAt(after(), at(2, 0, 3), 'In a crowded')).toBe(true)
    expect(standsAt(after(), at(1, 0, 6), 'all human patience is reduced to')).toBe(false)
  })
})

describe('what a reader keeps in a PDF whose text was replaced', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: OWNER } })) })
  afterEach(() => localStorage.clear())
  const highlight = (id: string, r: ReturnType<typeof at>, text: string, extra: Partial<LabHighlight> = {}): LabHighlight => ({ id, bookId: userBookId(HEX), editionKey: 'own-en', ...r, text, color: 'gold', updatedAt: 1000, ...extra })
  const POWER = highlight('hl-1000-power1', at(2, 6, 16), 'all human patience is reduced to the wish for quiet:', { note: 'My note' })
  const TWICE = highlight('hl-1000-twice1', at(3, 11, 15), 'the wish for quiet.!®')
  function account(items: TextItem[]) {
    const state = { marks: items, rev: 1 }
    const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { state.marks = JSON.parse(String(init.body)).marks; state.rev++; return new Response(JSON.stringify({ rev: state.rev, fileId: FILE })) }
      return new Response(JSON.stringify({ marks: state.marks, rev: state.rev, fileId: FILE }))
    }) as typeof fetch
    return { state, open: (edition: UserBookEdition) => new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl, FILE) }
  }
  const saved = () => account([textMarkOf(POWER, HEX, before)!, textMarkOf(TWICE, HEX, before)!])

  it('draws a highlight on its own words, before and after the account answers, and rewrites nothing', async () => {
    const a = saved(), first = a.open(before)
    await first.open(); first.dispose()
    const kept = JSON.stringify(a.state.marks), now = after(), marks = a.open(now)
    for (const step of ['at once', 'after the account']) {
      if (step !== 'at once') await marks.open()
      expect(marks.read().map(mark => [mark.id, wordsAt(now, mark)])).toEqual([[POWER.id, POWER.text]])
    }
    expect(marks.unplaced()).toEqual([10])
    knowEarlierText(now, before); marks.earlierTextKnown()
    expect(marks.unplaced()).toEqual([])
    expect(marks.read().map(mark => wordsAt(now, mark)).sort()).toEqual(['all human patience is reduced to the wish for quiet:', 'the wish for quiet.17'])
    expect(JSON.stringify(a.state.marks)).toBe(kept)
    marks.dispose()
    const back = a.open(before); await back.open()
    expect(back.read().map(mark => [mark.paragraphIndex, mark.fromWord]).sort()).toEqual([[2, 6], [3, 11]])
    back.dispose()
  })
  it('an edited note is saved at its words, a deleted one is deleted in the account, and one not drawn stays', async () => {
    const a = saved(), now = after(), marks = a.open(now)
    await marks.open()
    marks.changed(marks.read().map(mark => ({ ...mark, note: 'Edited', updatedAt: 5000 })))
    await marks.sync()
    const edited = a.state.marks.find(item => item.id === POWER.id) as Exclude<TextItem, { gone: true }>
    expect(edited).toMatchObject({ note: 'Edited', anchor: { converter: 2, paragraphIndex: 2 } })
    marks.changed([]); await marks.sync()
    expect(a.state.marks.find(item => item.id === POWER.id)).toMatchObject({ gone: true })
    expect(a.state.marks.find(item => item.id === TWICE.id)).toMatchObject({ v: 'text-v1', anchor: { converter: 10, paragraphIndex: 3 } })
    marks.dispose()
  })
  it('puts back a note already saved with the earlier text’s numbers under the new text', async () => {
    const wrong = textMarkOf(POWER, HEX, before)!, now = after()
    const a = account([{ ...wrong, anchor: { ...wrong.anchor, converter: 2, paragraphIndex: 1, endParagraphIndex: 1, fromWord: 0, toWord: 5 } as typeof wrong.anchor }]), marks = a.open(now)
    await marks.open()
    expect(marks.read().map(mark => wordsAt(now, mark))).toEqual([POWER.text])
    marks.dispose()
  })
  it('draws a card on its own words, and keeps one it cannot place', async () => {
    const card = (id: string, r: ReturnType<typeof at>, text: string) => ({ v: 'text-v1', id, kind: 'explain', anchor: { kind: 'range', editionKey: 'own-en', converter: 10, ...r }, text, turns: [{ role: 'assistant', content: 'An answer.' }], at: 1000, u: 1000 })
    const items = [card('card-power', at(2, 6, 16), POWER.text!), card('card-twice', at(3, 11, 15), TWICE.text!)]
    const puts: string[] = []
    const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => { if (init?.method === 'PUT') puts.push(String(init.body)); return new Response(JSON.stringify({ cards: items, rev: 1, fileId: FILE })) }) as typeof fetch
    const now = after(), cards = new OwnTextCardsSync(HEX, OWNER, now, async () => 'token', fetchImpl, FILE)
    await cards.open()
    expect(cards.read().map(row => [row.card!.id, wordsAt(now, row.card!.anchor!)])).toEqual([['card-power', POWER.text]])
    knowEarlierText(now, before); cards.earlierTextKnown()
    expect(cards.read()).toHaveLength(2)
    expect(cards.persist(cards.read())).toBe(true)
    await cards.sync()
    expect(puts).toEqual([])
    cards.dispose()
  })
  it('moves a place that was only jumped to, with no reading time, to the same words', () => {
    localStorage.setItem(`tinct-addbook:place:${HEX}`, JSON.stringify({ chapterNumber: 1, paragraphIndex: 2, wordIndex: 6, updatedAt: 0, converter: 10 }))
    const now = after(), place = readPdfTextPlace(HEX, now, { previous: before })!
    expect(now.chapters[0].paragraphs[place.paragraphIndex].split(' ')[place.wordIndex]).toBe('all')
    expect(readPdfTextPlace(HEX, now)).toMatchObject({ paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex })
  })
})
