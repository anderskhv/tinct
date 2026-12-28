// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { LabHighlight } from '../labHighlights'
import { knowEarlierText, movedChapter, movedPlace, movedRange, standsAt } from './movedText'
import { assembleOcrEdition } from './ocrEdition'
import { OwnTextMarksSync, textMarkOf, type TextItem } from './ownTextMarksSync'
import { OwnTextCardsSync } from './ownTextCardsSync'
import { pdfPlaceConverter, readPdfTextPlace } from './pdfEditions'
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
    const now = after()
    // Until the earlier text is at hand it is not known that it stood there once.
    expect(movedRange(now, { converter: 10, ...at(2, 6, 16) }, 'all human patience is reduced to the wish for quiet:')).toBeNull()
    knowEarlierText(now, before)
    const found = movedRange(now, { converter: 10, ...at(2, 6, 16) }, 'all human patience is reduced to the wish for quiet:')!
    expect(wordsAt(now, found)).toBe('all human patience is reduced to the wish for quiet:')
    expect(found.paragraphIndex).toBe(2)
  })
  it('is found though its note number was misread and it ran over a paragraph break', () => {
    const now = after()
    knowEarlierText(now, before)
    const note = movedRange(now, { converter: 10, ...at(0, 6, 10) }, 'quarrel with one’s night-watchman.!®')!
    expect(wordsAt(now, note)).toBe('quarrel with one’s night-watchman.16')
    const across = movedRange(now, { converter: 10, ...at(1, 10, 3, 2) }, 'the ordinary handling of cargo.')!
    expect([across.paragraphIndex, across.endParagraphIndex]).toEqual([2, 2])
    expect(wordsAt(now, across)).toBe('the ordinary handling of cargo.')
  })
  it('is left alone when the same few words stand twice, until the earlier text tells which', () => {
    const now = after(), made = { converter: 10, ...at(3, 12, 16) }, words = 'the wish for quiet.!®'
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
  it('is not put inside another word, nor on another page', () => {
    const scanned = book('pdf', 10, ['The cat sat by the door all morning long and slept.', 'More.'], [2, 10])
    const read = book('ocr', 2, ['The dog sat by the door all morning long and slept.', 'Of education there was little, and one cat.'], [2, 10])
    const made = { converter: 10, ...at(0, 1, 2) }
    expect(movedRange(read, made, 'cat')).toBeNull()
    knowEarlierText(read, scanned)
    expect(movedRange(read, made, 'cat')).toBeNull()
  })
  it('knows two earlier texts at once', () => {
    const now = after(), older = book('pdf', 9, ['Marlow alone.', ...before.chapters[0].paragraphs], [7, 7, 8, 8, 8])
    knowEarlierText(now, before); knowEarlierText(now, older)
    expect(movedRange(now, { converter: 10, ...at(2, 5, 6) }, '', true)).toMatchObject({ paragraphIndex: 2 })
    expect(movedRange(now, { converter: 9, ...at(3, 5, 6) }, '', true)).toMatchObject({ paragraphIndex: 2 })
  })
})

describe('what a reader keeps in a PDF whose text was replaced', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('sb-test-auth-token', JSON.stringify({ user: { id: OWNER } })) })
  afterEach(() => localStorage.clear())
  const highlight = (id: string, r: ReturnType<typeof at>, text: string, extra: Partial<LabHighlight> = {}): LabHighlight => ({ id, bookId: userBookId(HEX), editionKey: 'own-en', ...r, text, color: 'gold', updatedAt: 1000, ...extra })
  const POWER = highlight('hl-1000-power1', at(2, 6, 16), 'all human patience is reduced to the wish for quiet:', { note: 'My note' })
  const TWICE = highlight('hl-1000-twice1', at(3, 12, 16), 'the wish for quiet.!®')
  function account(items: TextItem[]) {
    const state = { marks: items, rev: 1 }
    const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') { state.marks = JSON.parse(String(init.body)).marks; state.rev++; return new Response(JSON.stringify({ rev: state.rev, fileId: FILE })) }
      return new Response(JSON.stringify({ marks: state.marks, rev: state.rev, fileId: FILE }))
    }) as typeof fetch
    return { state, open: (edition: UserBookEdition) => new OwnTextMarksSync(HEX, OWNER, edition, async () => 'token', fetchImpl, FILE) }
  }
  const saved = () => account([textMarkOf(POWER, HEX, before)!, textMarkOf(TWICE, HEX, before)!])
  // The same text under older rules: a mark made in it waits while `before` is known and this is not.
  const older = book('pdf', 9, before.chapters[0].paragraphs, before.chapters[0].pages!)
  const savedInTwo = () => account([textMarkOf(POWER, HEX, before)!, textMarkOf(TWICE, HEX, older)!])

  it('draws a highlight on its own words, before and after the account answers, and rewrites nothing', async () => {
    const a = savedInTwo(), first = a.open(before)
    await first.open(); first.dispose()
    const kept = JSON.stringify(a.state.marks), now = after()
    knowEarlierText(now, before)
    const marks = a.open(now)
    for (const step of ['at once', 'after the account']) {
      if (step !== 'at once') await marks.open()
      expect(marks.read().map(mark => [mark.id, wordsAt(now, mark)])).toEqual([[POWER.id, POWER.text]])
    }
    expect(marks.unplaced()).toEqual([9])
    knowEarlierText(now, older); marks.earlierTextKnown()
    expect(marks.unplaced()).toEqual([])
    expect(marks.read().map(mark => wordsAt(now, mark)).sort()).toEqual(['all human patience is reduced to the wish for quiet:', 'the wish for quiet.17'])
    expect(JSON.stringify(a.state.marks)).toBe(kept)
    marks.dispose()
    const again = book('pdf', 10, before.chapters[0].paragraphs, before.chapters[0].pages!)
    knowEarlierText(again, older)
    const back = a.open(again); await back.open()
    expect(back.read().map(mark => [mark.paragraphIndex, mark.fromWord]).sort()).toEqual([[2, 6], [3, 12]])
    back.dispose()
  })
  it('an edited note is saved at its words, a deleted one is deleted in the account, and one not drawn stays', async () => {
    const a = savedInTwo(), now = after()
    knowEarlierText(now, before)
    const marks = a.open(now)
    await marks.open()
    marks.changed(marks.read().map(mark => ({ ...mark, note: 'Edited', updatedAt: 5000 })))
    await marks.sync()
    const edited = a.state.marks.find(item => item.id === POWER.id) as Exclude<TextItem, { gone: true }>
    expect(edited).toMatchObject({ note: 'Edited', anchor: { converter: 2, paragraphIndex: 2 } })
    marks.changed([]); await marks.sync()
    expect(a.state.marks.find(item => item.id === POWER.id)).toMatchObject({ gone: true })
    expect(a.state.marks.find(item => item.id === TWICE.id)).toMatchObject({ v: 'text-v1', anchor: { converter: 9, paragraphIndex: 3 } })
    marks.dispose()
  })
  it('puts back a note already saved with the earlier text’s numbers under the new text', async () => {
    const wrong = textMarkOf(POWER, HEX, before)!, now = after()
    const a = account([{ ...wrong, anchor: { ...wrong.anchor, converter: 2, paragraphIndex: 1, endParagraphIndex: 1, fromWord: 0, toWord: 5 } as typeof wrong.anchor }]), marks = a.open(now)
    await marks.open()
    // It names the new text: which earlier one it was made in is asked for.
    expect([marks.read(), marks.unplaced().includes(10)]).toEqual([[], true])
    knowEarlierText(now, before); marks.earlierTextKnown()
    expect(marks.read().map(mark => wordsAt(now, mark))).toEqual([POWER.text])
    marks.dispose()
  })
  it('does not draw a mark on words that are not its own, and does not delete it either', async () => {
    const a = account([{ ...textMarkOf(POWER, HEX, before)!, anchor: { ...textMarkOf(POWER, HEX, before)!.anchor, converter: 2 } as never }])
    const other = book('ocr', 2, ['Nothing alike.', 'Other words.', 'A stranger was met on the long journey up the hill by nobody at all that day.'], [7, 8, 8]), marks = a.open(other)
    await marks.open()
    expect(marks.read()).toEqual([])
    expect(marks.unplacedMarks()).toEqual([{ id: POWER.id, kind: 'note', text: POWER.text, note: 'My note' }])
    marks.changed(marks.read()); await marks.sync()
    expect(a.state.marks).toMatchObject([{ id: POWER.id, v: 'text-v1' }])
    marks.dispose()
  })
  it('draws a card on its own words, and keeps one it cannot place', async () => {
    const card = (id: string, r: ReturnType<typeof at>, text: string, converter = 10) => ({ v: 'text-v1', id, kind: 'explain', anchor: { kind: 'range', editionKey: 'own-en', converter, ...r }, text, turns: [{ role: 'assistant', content: 'An answer.' }], at: 1000, u: 1000 })
    const items = [card('card-power', at(2, 6, 16), POWER.text!), card('card-twice', at(3, 12, 16), TWICE.text!, 9)]
    const puts: string[] = []
    const fetchImpl = (async (_url: RequestInfo | URL, init?: RequestInit) => { if (init?.method === 'PUT') puts.push(String(init.body)); return new Response(JSON.stringify({ cards: items, rev: 1, fileId: FILE })) }) as typeof fetch
    const now = after()
    knowEarlierText(now, before)
    const cards = new OwnTextCardsSync(HEX, OWNER, now, async () => 'token', fetchImpl, FILE)
    await cards.open()
    expect(cards.read().map(row => [row.card!.id, wordsAt(now, row.card!.anchor!)])).toEqual([['card-power', POWER.text]])
    knowEarlierText(now, older); cards.earlierTextKnown()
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
  it('a mark only just found is not taken for a deleted one', async () => {
    const a = saved(), now = after(), marks = a.open(now)
    await marks.open()
    const list = marks.read()
    marks.changed(list)
    knowEarlierText(now, before); marks.earlierTextKnown()
    // The reader's list from before, saved once more before it has heard.
    marks.changed(list); await marks.sync()
    expect(a.state.marks.some(item => 'gone' in item)).toBe(false)
    expect(marks.read().map(mark => mark.id).sort()).toEqual([POWER.id, TWICE.id].sort())
    // Deleted by the reader after that, it goes.
    marks.changed(marks.read()); marks.changed(marks.read().filter(mark => mark.id !== TWICE.id)); await marks.sync()
    expect(a.state.marks.find(item => item.id === TWICE.id)).toMatchObject({ gone: true })
    marks.dispose()
  })
  it('a full device that cannot write a mark down does not delete it from the account', async () => {
    const a = saved(), first = a.open(after()); await first.open(); first.changed(first.read()); first.dispose()
    const size = Math.max(...Object.keys(localStorage).filter(key => key.includes('canonical')).map(key => localStorage.getItem(key)!.length))
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) { if (key.includes('canonical') && value.length > size) throw new DOMException('full', 'QuotaExceededError'); write.call(this, key, value) }
    try {
      const now = after(); knowEarlierText(now, before)
      const marks = a.open(now); await marks.open()
      marks.changed(marks.read()); await marks.sync(); marks.dispose()
    } finally { Storage.prototype.setItem = write }
    expect(a.state.marks.some(item => 'gone' in item)).toBe(false)
  })
  it('a note too long for the account keeps its words and stands on its passage, or waits', async () => {
    const long = 'n'.repeat(40_000), a = saved(), first = a.open(before)
    await first.open()
    first.changed(first.read().map(mark => ({ ...mark, note: long, updatedAt: 9000 }))); first.dispose()
    const read = after().chapters[0], now = book('ocr', 2, ['A title page.', ...read.paragraphs], [1, ...read.pages!]), marks = a.open(now); await marks.open()
    expect([marks.read(), marks.unplacedMarks().map(mark => mark.note!.length)]).toEqual([[], [40_000, 40_000]])
    // They wait, and a save meanwhile does not lose them.
    marks.changed(marks.read())
    knowEarlierText(now, before); marks.earlierTextKnown()
    expect(marks.read().map(mark => [wordsAt(now, mark), mark.note!.length]).sort()).toEqual([[POWER.text, 40_000], ['the wish for quiet.17', 40_000]])
    expect(a.state.marks.some(item => 'gone' in item)).toBe(false)
    marks.dispose()
  })
  for (const inAccount of [true, false]) it(`a long local note found late is not lost to an older list, ${inAccount ? 'with' : 'without'} a shorter one in the account`, async () => {
    const a = inAccount ? saved() : account([textMarkOf(POWER, HEX, before)!]), first = a.open(before)
    await first.open()
    first.changed([POWER, { ...TWICE, note: 'n'.repeat(4001), updatedAt: 9000 }]); first.dispose()
    const read = after().chapters[0], now = book('ocr', 2, ['A title page.', ...read.paragraphs], [1, ...read.pages!]), marks = a.open(now)
    await marks.open()
    const list = marks.read()
    expect(list).toEqual([])
    expect(marks.unplaced().length).toBeGreaterThan(0)
    marks.changed(list)
    knowEarlierText(now, before); marks.earlierTextKnown()
    marks.changed(list); marks.changed(list); await marks.sync()
    expect(a.state.marks.some(item => 'gone' in item)).toBe(false)
    expect(marks.read().map(mark => [mark.id, wordsAt(now, mark), mark.note!.length]).sort()).toEqual([[POWER.id, POWER.text, 7], [TWICE.id, 'the wish for quiet.17', 4001]])
    marks.changed(marks.read()); marks.changed(marks.read().filter(mark => mark.id !== TWICE.id))
    expect(marks.read().map(mark => mark.id)).toEqual([POWER.id])
    marks.dispose()
  })
  /** A device whose storage takes nothing longer than what is there. */
  const full = async (run: () => Promise<void>) => {
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key: string, value: string) { if (value.length > (this.getItem(key)?.length ?? 0)) throw new DOMException('full', 'QuotaExceededError'); write.call(this, key, value) }
    try { await run() } finally { Storage.prototype.setItem = write }
  }
  it('a full device draws a highlight on its own words, and an edit once there is room is sent at those words', async () => {
    const a = account([textMarkOf(POWER, HEX, before)!]), first = a.open(before)
    await first.open(); first.changed(first.read()); first.dispose()
    const now = after(); knowEarlierText(now, before)
    let marks!: OwnTextMarksSync
    await full(async () => { marks = a.open(now); await marks.open(); expect(marks.read().map(mark => wordsAt(now, mark))).toEqual([POWER.text]) })
    marks.changed(marks.read().map(mark => ({ ...mark, note: 'An edit', updatedAt: 9000 }))); await marks.sync()
    const sent = a.state.marks[0] as Extract<TextItem, { v: 'text-v1' }>
    expect(sent).toMatchObject({ note: 'An edit', anchor: { converter: 2 } })
    expect(wordsAt(now, sent.anchor as never)).toBe(POWER.text)
    marks.dispose()
  })
  it('a full device draws a card on its own words', async () => {
    const card = { v: 'text-v1', id: 'card-power', kind: 'explain', anchor: { kind: 'range', editionKey: 'own-en', converter: 10, ...at(2, 6, 16) }, text: POWER.text, turns: [{ role: 'assistant', content: 'An answer.' }], at: 1000, u: 1000 }
    const fetchImpl = (async () => new Response(JSON.stringify({ cards: [card], rev: 1, fileId: FILE }))) as typeof fetch
    const open = (edition: UserBookEdition) => new OwnTextCardsSync(HEX, OWNER, edition, async () => 'token', fetchImpl, FILE)
    const first = open(before); await first.open(); first.dispose()
    const now = after(); knowEarlierText(now, before)
    await full(async () => { const cards = open(now); await cards.open(); expect(cards.read().map(row => wordsAt(now, row.card!.anchor!))).toEqual([POWER.text]); cards.dispose() })
  })
  for (const inAccount of [true, false]) it(`a margin note too long for the account stands beside its own word, ${inAccount ? 'with' : 'without'} a shorter one there`, async () => {
    const point = highlight('hl-1000-point1', at(2, 6, 6), '', { note: 'In the margin' }), a = account(inAccount ? [textMarkOf(point, HEX, before)!] : []), first = a.open(before)
    await first.open(); first.changed([{ ...point, note: 'n'.repeat(4001), updatedAt: 5200 }]); first.dispose()
    // Without the earlier text it is listed, not drawn on whatever has its numbers now.
    const waiting = a.open(after()); await waiting.open()
    expect([waiting.read().length, waiting.unplacedMarks().map(note => note.note?.length)]).toEqual([0, [4001]])
    waiting.dispose()
    const now = after(); knowEarlierText(now, before)
    const marks = a.open(now); await marks.open()
    expect(marks.read().map(mark => [wordsAt(now, { ...mark, toWord: mark.fromWord + 1 }), mark.note?.length])).toEqual([['all', 4001]])
    marks.dispose()
  })
  it('one word kept only here, whose text is no longer known, is listed: the same word stands under those numbers in the other text too', async () => {
    const line = (first: string) => `${first}the sea was quiet and in silence the the crowd waited for a little captain with his great lamp.`
    const old = book('pdf', 10, [line('')], [2]), now = book('ocr', 2, [line('Then ')], [2])
    knowEarlierText(now, old)
    const a = account([]), marks = a.open(now); await marks.open()
    marks.changed([highlight('hl-1000-the1', at(0, 8, 9), 'the', { note: 'n'.repeat(4001) })]); marks.dispose()
    localStorage.removeItem(Object.keys(localStorage).find(key => key.includes('made-in-text'))!)
    const back = a.open(now); await back.open()
    expect([back.read().length, back.unplacedMarks().map(mark => mark.id)]).toEqual([0, ['hl-1000-the1']])
    back.dispose()
  })
  it('a longer note is not replaced by the account’s older one when the book opens in its earlier text again', async () => {
    const point = highlight('hl-1000-point1', at(2, 6, 6), '', { note: 'Short' }), a = account([textMarkOf(point, HEX, before)!]), now = after()
    knowEarlierText(now, before)
    const marks = a.open(now); await marks.open()
    marks.changed(marks.read()); marks.changed(marks.read().map(mark => ({ ...mark, note: 'n'.repeat(4001), updatedAt: 5200 }))); marks.dispose()
    const back = a.open(before); await back.open()
    back.changed(back.read()); await back.sync()
    expect([...back.read(), ...back.unplacedMarks()].map(mark => mark.note?.length)).toEqual([4001])
    back.dispose()
  })
  it('is not the same word further on, and a word read a letter differently is still itself', () => {
    const scanned = book('pdf', 10, ['The cat sat by the door all morning long and slept. A cat slept outside in the cold.'], [2])
    const now = book('ocr', 2, ['The dog sat by the door all morning long and slept. A cat slept outside in the cold.'], [2])
    expect(movedRange(now, { converter: 10, ...at(0, 1, 2) }, 'cat')).toBeNull()
    knowEarlierText(now, scanned)
    expect(movedRange(now, { converter: 10, ...at(0, 1, 2) }, 'cat')).toBeNull()
    expect(movedRange(now, { converter: 10, ...at(0, 12, 13) }, 'cat')).toMatchObject({ fromWord: 12, toWord: 13 })
    const opening = 'It was a quiet evening in the harbour town. '
    const longer = book('ocr', 2, [opening + 'The black cat sat by the door all morning long and slept. A cat slept outside in the cold.'], [2])
    knowEarlierText(longer, book('pdf', 10, [opening + 'The hlack cat sat by the door all morning long and slept. A cat slept outside in the cold.'], [2]))
    expect(wordsAt(longer, movedRange(longer, { converter: 10, ...at(0, 10, 11) }, 'hlack')!)).toBe('black')
    // The words around it are gone too: a "cat" elsewhere on the page is not known to be this one.
    const rest = book('ocr', 2, ['Something else is printed here altogether, line after line of it. A cat slept outside.'], [2])
    knowEarlierText(rest, scanned)
    expect(movedRange(rest, { converter: 10, ...at(0, 1, 2) }, 'cat')).toBeNull()
  })
  // The words between two stretches both texts have (TIN-17's review, 28 Dec 2026).
  const left = 'The travellers followed the path across the silent meadow to the', right = 'where they spent every afternoon tending the horses.', COTTAGE = 'old stone cottage with a thatched roof'
  const between = (was: string, is: string, more = '') => {
    const line = (word: string) => [left, word, right, more].filter(Boolean).join(' ')
    const first = book('pdf', 10, [line(was)], [7]), next = book('ocr', 2, [line(is)], [7])
    knowEarlierText(next, first)
    return { first, next, word: (place: { wordIndex: number } | null) => place && line(is).split(' ')[place.wordIndex] }
  }
  it('is never drawn on the same words further on when its own are gone, whether or not the earlier text is at hand', () => {
    const { next } = between(COTTAGE, '', `Much farther on stood another ${COTTAGE}.`), made = { converter: 10, ...at(0, 11, 18) }
    expect(movedRange(next, made, COTTAGE)).toBeNull()
    expect(movedRange(book('ocr', 2, next.chapters[0].paragraphs, [7]), made, COTTAGE)).toBeNull()
  })
  it('a margin note never moves to the next word when its own is gone, and a place stays on its word', () => {
    const made = { converter: 10, ...at(0, 11, 12) }, spot = { chapterNumber: 1, paragraphIndex: 0, wordIndex: 11 }
    expect(movedRange(between('stable', '').next, made, '', true)).toBeNull()
    expect(movedRange(between('stable', 'old stable').next, made, '', true)).toMatchObject({ fromWord: 12 })
    const { first, next, word } = between('stable', 'old stable')
    expect(word(movedPlace(next, first, spot))).toBe('stable')
    const gone = between('stable', '')
    expect(gone.word(movedPlace(gone.next, gone.first, spot))).toBe('where')
  })
  describe('a note on a whole chapter', () => {
    const titles = ['North wind', 'South wind'], lines = ['There was an old cottage on the hill where the travellers rested.', 'Another house stood in the rain across the silent meadow.']
    const old: UserBookEdition = { ...book('pdf', 10, [], []), chapters: lines.map((line, i) => ({ number: i + 1, title: titles[i], paragraphs: [line], pages: [i + 1] })) }
    const p = (x: string) => ({ t: 'p' as const, x }), h = (x: string) => ({ t: 'h1' as const, x })
    const read = (first: ReturnType<typeof p | typeof h>[], second: ReturnType<typeof p | typeof h>[]) => {
      const next = assembleOcrEdition({ title: 'Own', author: '', pages: [{ page: 1, blocks: first }, { page: 2, blocks: second }] })
      knowEarlierText(next, old)
      return next
    }
    const at = (next: UserBookEdition) => [movedChapter(next, 10, 1), movedChapter(next, 10, 2)]
    it('stays on its own chapter, also where the one before ends on its first page or its title was read differently', () => {
      expect(at(read([h(titles[0]), p(lines[0])], [h(titles[1]), p(lines[1])]))).toEqual([1, 2])
      expect(at(read([h(titles[0]), p(lines[0])], [p('The first chapter ends here.'), h(titles[1]), p(lines[1])]))).toEqual([1, 2])
      expect(at(read([h('NORTH'), p(lines[0])], [p('The first chapter ends here.'), h('SOUTH'), p(lines[1])]))).toEqual([1, 2])
    })
    it('is listed when its chapter was joined to another or is not there, and never takes the other’s number', async () => {
      const joined = read([p(lines[0])], [p(lines[1])]), missing = read([h(titles[0]), p(lines[0])], [])
      expect([at(joined), at(missing)]).toEqual([[1, null], [1, null]])
      const note = (n: number): TextItem => ({ v: 'text-v1', id: `hl-1000-chapter${n}`, text: '', note: `On ${titles[n - 1]}`, at: 1000, u: 1000, color: 'gold', anchor: { kind: 'chapter', editionKey: 'own-en', chapterNumber: n, converter: 10 } })
      const a = account([note(1), note(2)]), marks = a.open(joined); await marks.open()
      expect([marks.read().map(mark => [mark.chapterNumber, mark.note]), marks.unplacedMarks().map(mark => mark.note)]).toEqual([[[1, 'On North wind']], ['On South wind']])
      marks.changed(marks.read().map(mark => ({ ...mark, note: 'Edited', updatedAt: 5000 }))); await marks.sync()
      expect(a.state.marks.map(item => 'gone' in item ? 'gone' : [item.id, item.anchor.chapterNumber, item.note])).toEqual([['hl-1000-chapter1', 1, 'Edited'], ['hl-1000-chapter2', 2, 'On South wind']])
      marks.dispose()
    })
  })
  it('a place known only from another device waits for the text it was read in', () => {
    const { first, next, word } = between('stable', 'old stable'), key = `tinct-addbook:place:${HEX}`
    localStorage.setItem(`tinct-addbook:pos:pdf:${HEX}`, JSON.stringify({ page: 7, frac: 0, at: 5000, edition: 't', chapterNumber: 1, paragraphIndex: 0, wordIndex: 11, converter: 10 }))
    expect(pdfPlaceConverter(HEX)).toBe(10)
    expect(readPdfTextPlace(HEX, next, { near: true })).not.toBeNull()
    expect(localStorage.getItem(key)).toBeNull()
    expect(word(readPdfTextPlace(HEX, next, { previous: first, near: true }))).toBe('stable')
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ converter: 2, wordIndex: 12 })
    expect(pdfPlaceConverter(HEX)).toBe(2)
  })
  it('keeps the place as it was read while the earlier text is not at hand, and finds it later', () => {
    const key = `tinct-addbook:place:${HEX}`, stored = JSON.stringify({ chapterNumber: 1, paragraphIndex: 2, wordIndex: 6, updatedAt: 5000, converter: 10 })
    localStorage.setItem(key, stored)
    localStorage.setItem(`tinct-addbook:pos:pdf:${HEX}`, JSON.stringify({ page: 8, frac: 0, at: 5000, edition: 't', chapterNumber: 1, paragraphIndex: 2, wordIndex: 6, converter: 10 }))
    const now = after()
    // Its page meanwhile, not its numbers.
    expect(readPdfTextPlace(HEX, now, { near: true })).toMatchObject({ paragraphIndex: 2, wordIndex: 0 })
    expect(localStorage.getItem(key)).toBe(stored)
    const place = readPdfTextPlace(HEX, now, { previous: before, near: true })!
    expect(now.chapters[0].paragraphs[place.paragraphIndex].split(' ')[place.wordIndex]).toBe('all')
    expect(JSON.parse(localStorage.getItem(key)!)).toMatchObject({ converter: 2 })
  })
})
