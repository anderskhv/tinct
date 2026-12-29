import { describe, expect, it } from 'vitest'
import { assembleOcrEdition } from './ocrEdition'
import { placeOwnFootnotes } from './ownFootnotes'
import { pdfReadingEdition } from './pdfReadingEdition'

const opened = (chapters: Parameters<typeof placeOwnFootnotes>[0], number = 1) =>
  placeOwnFootnotes(chapters, number).map(note => [note.paragraphIndex, note.wordIndex, note.number, note.text])

describe('an own PDF\'s note numbers', () => {
  it('open the footnote of their own page, where each page counts from 1', () => {
    const chapter = { number: 1, notes: 2, paragraphs: ['The lamps were lit.¹ And the town slept,² they say, until the day¹ came.', 'So it ended.²', 'Notes', '1 The council\u2019s book.', '2 Ibid.', '1 The clerk\u2019s letter.'],
      pages: [4, 5, 4, 4, 4, 5], pageBreaks: [[0, 9, 5]] as Array<[number, number, number]> }
    // Page 5 has no second note: its number opens nothing.
    expect(opened([chapter])).toEqual([[0, 3, 1, 'The council\u2019s book.'], [0, 7, 2, 'Ibid.'], [0, 12, 1, 'The clerk\u2019s letter.']])
  })
  it('open the note in the book\'s list, in this chapter or the next that has one', () => {
    const text = { number: 1, paragraphs: ['The lamps were lit.¹', 'The town slept.²'], pages: [1, 2] }
    const last = { number: 2, paragraphs: ['And it was day.³', 'NOTES', '1. The council\u2019s book.', '2. Ibid.', '3. The clerk\u2019s letter.'], pages: [3, 4, 4, 4, 4] }
    expect(opened([text, last])).toEqual([[0, 3, 1, 'The council\u2019s book.'], [1, 2, 2, 'Ibid.']])
    expect(opened([text, last], 2)).toEqual([[0, 3, 3, 'The clerk\u2019s letter.']])
  })
  it('open nothing where a number could mean two notes', () => {
    const list = ['NOTES', '1. The council\u2019s book.', '2. Ibid.', '1. The clerk\u2019s letter.', '3. The town\u2019s oil.']
    expect(opened([{ number: 1, paragraphs: ['The lamps were lit.¹', 'The town slept.²', 'And it was day.³ So they said.³', ...list], pages: [1, 1, 2, 3, 3, 3, 3, 3] }])).toEqual([[1, 2, 2, 'Ibid.']])
  })
  it('are no powers, no verse numbers and nothing where the book has no notes', () => {
    const chapter = { number: 1, notes: 1, paragraphs: ['² It is 5 m² or x² of them, E = 10² there.', 'Notes', '2 The council\u2019s book.'], pages: [1, 1, 1] }
    expect(opened([chapter])).toEqual([])
    expect(opened([{ number: 1, paragraphs: ['The lamps were lit.¹'], pages: [1] }])).toEqual([])
  })
  it('of a text read from page images open the notes gathered from the pages\u2019 feet, by their page', () => {
    const chapter = { number: 1, paragraphs: ['The lamps were lit.¹', 'The town slept.¹ And woke.²', 'Notes', '1. The council\u2019s book.', '1. The clerk\u2019s letter.'], pages: [4, 5, 5, 4, 5] }
    // No second note stands on page 5, and none elsewhere is taken for it.
    expect(opened([chapter])).toEqual([[0, 3, 1, 'The council\u2019s book.'], [1, 2, 1, 'The clerk\u2019s letter.']])
  })
  it('open a note whose own number was misread between two right ones, and take no year or measure for a number', () => {
    const chapter = { number: 1, paragraphs: ['The lamps were lit.⁵⁵ The town slept.⁵⁶ And woke.⁵⁷ So they said.⁵⁸', 'NOTES', '55. The council\u2019s book.', '50. The clerk\u2019s letter.', '57, Ibid.', 'S8. The town\u2019s oil.', '59. Ibid.', '60. The town\u2019s oil.', '1958 was dry.', '10-fold more.', '1.5 barrels.'], pages: [1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2] }
    expect(opened([chapter]).map(note => note.slice(2))).toEqual([[55, 'The council\u2019s book.'], [56, 'The clerk\u2019s letter.'], [57, 'Ibid.'], [58, 'The town\u2019s oil.']])
  })
  /** Pages as page reading gives them: a paragraph and the notes at its foot. */
  const read = (...pages: string[][]) => pdfReadingEdition(assembleOcrEdition({ title: 'The Harbour', author: '', pages: pages.map(([text, ...notes], i) =>
    ({ page: i + 1, blocks: [{ t: 'p' as const, x: text }, ...notes.map(x => ({ t: 'fn' as const, x }))] })) })).chapters
  it('of a page read from its image open that page\u2019s notes only, one note or many', () => {
    expect(opened(read(['The lamps were lit.1', '1. The council\u2019s book.']))).toEqual([[0, 3, 1, 'The council\u2019s book.']])
    expect(opened(read(['The lamps were lit.1'], ['The town slept.2 And woke.3', '1. The council\u2019s book.', '2. Ibid.', '3. The clerk\u2019s letter.']))).toEqual([[1, 2, 2, 'Ibid.'], [1, 4, 3, 'The clerk\u2019s letter.']])
  })
  it('are set right in no page\u2019s notes, and in no list that repeats a number', () => {
    expect(opened(read(['The lamps were lit.1', '1. The council\u2019s book.'], ['The town slept.1 And woke.2 So they said.3', '1. Ibid.', '3. The clerk\u2019s letter.'])))
      .toEqual([[0, 3, 1, 'The council\u2019s book.'], [1, 2, 1, 'Ibid.'], [1, 7, 3, 'The clerk\u2019s letter.']])
    const list = (...notes: string[]) => opened([{ number: 1, paragraphs: ['One.\u00b9 Two.\u00b2 Three.\u00b3 Four.\u2074', 'Notes', ...notes], pages: [1, 2, ...notes.map(() => 2)] }]).map(note => note[2])
    expect(list('1. The council\u2019s book.', '1. Ibid.', '3. The clerk\u2019s letter.', '4. The town\u2019s oil.')).toEqual([3, 4])
    expect(list('1. The council\u2019s book.', '9. Ibid.', '3. The clerk\u2019s letter.')).toEqual([1, 3])
  })
  it('open nothing in a text read before its notes\u2019 beginning was recorded, where they may be the last page\u2019s own', () => {
    const chapter = { number: 1, paragraphs: ['The lamps were lit.\u00b9', 'The town slept.\u00b2', 'Notes', '1. The council\u2019s book.', '2. Ibid.', '3. The clerk\u2019s letter.'], pages: [1, 2, 2, 2, 2, 2] }
    expect(placeOwnFootnotes([chapter], 1, true)).toEqual([])
    expect(opened([chapter])).toHaveLength(2)
    // The text's last paragraph begins on page 1 and ends on page 2, over the notes.
    const wrapped = { number: 1, paragraphs: ['The lamps were lit.\u00b9 The town slept on until the day.\u00b2', 'Notes', '1. The council\u2019s book.', '2. Ibid.', '3. The clerk\u2019s letter.'], pages: [1, 2, 2, 2, 2], pageBreaks: [[0, 6, 2]] as Array<[number, number, number]> }
    expect(placeOwnFootnotes([wrapped], 1, true)).toEqual([])
  })
  it('are no square centimetres, functions or plain figures', () => {
    const chapter = { number: 1, notes: 1, paragraphs: ['Area 50 cm\u00b2, 3 km\u00b2. Then sin\u00b2 and 1000\u00b2 and kg/cm\u00b2, E=mc\u00b2 and (x+y)\u00b2.', 'Notes', '2 The council\u2019s book.'], pages: [1, 1, 1] }
    expect(opened([chapter])).toEqual([])
  })
})
