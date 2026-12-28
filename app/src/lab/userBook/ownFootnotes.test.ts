import { describe, expect, it } from 'vitest'
import { placeOwnFootnotes } from './ownFootnotes'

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
})
