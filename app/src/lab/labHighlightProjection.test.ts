import { describe, it, expect } from 'vitest'
import { projectHighlight } from './labHighlightProjection'
const mark = { id: 'one', bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 939, paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 4, color: 'gold' as const }
describe('edition-independent highlight passages', () => {
  it('uses verse identity despite changed wording and paragraph breaks', () => {
    const result = projectHighlight(mark, ['¹ He saith thus. ² Another verse.'], ['¹ He says these words to them.', '² Other words.'])
    expect(result).toMatchObject({ id: 'one', paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 7 })
  })
  it('preserves a unique exact partial quote', () => {
    expect(projectHighlight(mark, ['¹ He saith thus.'], ['Intro.', '¹ He saith thus. More.'])).toMatchObject({ paragraphIndex: 1, fromWord: 1, toWord: 4 })
  })
  it('does not guess offsets for unrelated or missing target passages', () => {
    expect(projectHighlight(mark, ['¹ He saith thus.'], ['² Something else.'])).toBeNull()
    expect(projectHighlight(mark, ['one two three four'], ['five six seven eight'])).toBeNull()
  })
})

it('uses an explicitly aligned paragraph rather than guessing translated word boundaries', () => {
 expect(projectHighlight(mark, ['one two three four'], ['different wording here'], true)).toMatchObject({ fromWord: 0, toWord: 3 })
 expect(projectHighlight(mark, ['one two three four'], ['different wording here'], false)).toBeNull()
})

// Notes follow the edition as highlights do (Anders, 1 Jan 2027). Genesis 1 as each Bible edition prints it.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tokenizeWithEmphasis } from './labEmphasis'
const genesis1 = (edition: string): string[] => JSON.parse(readFileSync(join(__dirname, `../../public/data/editions-chapters/bible-${edition}/ch0001.json`), 'utf8')).paragraphs
const wordAt = (paragraphs: string[], p: number, w: number) => tokenizeWithEmphasis(paragraphs[p]).map(word => word.text)[w]
const verseAt = (paragraphs: string[], p: number, w: number) => {
  let verse = ''
  paragraphs.forEach((paragraph, i) => tokenizeWithEmphasis(paragraph).forEach((word, j) => {
    if ((i < p || i === p && j <= w) && /^[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/.test(word.text)) verse = word.text
  }))
  return verse
}

describe('notes carried across editions', () => {
  const bsb = genesis1('bsb-en'), kjv = genesis1('kjv-en'), web = genesis1('web-en')
  // The shape of the reported record: a note on blank paper at page 1 of Genesis 1 in the Berean Standard.
  const pageNote = { id: 'note-page', note: 'a long note', text: '', color: 'gold' as const, bookId: 'bible', editionKey: 'bsb-en', chapterNumber: 1,
    paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 0, spreadPoint: { x: .91, dy: .02 }, updatedAt: 5 }

  it('shows a page note made in the Berean Standard at the same verse in the King James, with its spot on the page', () => {
    const moved = projectHighlight(pageNote, bsb, kjv, true)
    expect(moved).toEqual({ ...pageNote, paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 0 })
    expect(wordAt(kjv, 0, 0)).toBe('¹')
  })

  it('keeps a page note later in a chapter in its verse, at the same share of it, and still a note on no words', () => {
    // BSB Genesis 1, paragraph 2 is verses 3–5; a note pinned beside a line inside verse 4.
    const words = tokenizeWithEmphasis(bsb[2]).map(word => word.text)
    const v4 = words.indexOf('⁴')
    const note = { ...pageNote, id: 'note-v4', paragraphIndex: 2, endParagraphIndex: 2, fromWord: v4 + 6, toWord: v4 + 6 }
    for (const target of [kjv, web]) {
      const moved = projectHighlight(note, bsb, target, true)!
      expect(moved.paragraphIndex).toBe(moved.endParagraphIndex)
      expect(moved.fromWord).toBe(moved.toWord)
      expect(verseAt(target, moved.paragraphIndex, moved.fromWord)).toBe('⁴')
      expect(wordAt(target, moved.paragraphIndex, moved.fromWord)).not.toBe('⁴')
      expect(moved.spreadPoint).toEqual(note.spreadPoint)
      expect(moved.id).toBe('note-v4')
    }
    // And back: a note made in the King James shows in the Berean Standard.
    const back = projectHighlight({ ...note, editionKey: 'kjv-en', ...projectHighlight(note, bsb, kjv, true)! }, kjv, bsb, true)!
    expect(verseAt(bsb, back.paragraphIndex, back.fromWord)).toBe('⁴')
  })

  it('shows a note on a highlighted passage at the mapped words, and never rewrites the stored record', () => {
    const stored = { ...pageNote, id: 'note-passage', spreadPoint: undefined, text: 'God created the heavens and the earth.', paragraphIndex: 0, endParagraphIndex: 0, fromWord: 4, toWord: 11 }
    const before = JSON.stringify(stored)
    const moved = projectHighlight(stored, bsb, kjv, true)!
    expect(JSON.stringify(stored)).toBe(before)
    expect(moved).toMatchObject({ id: 'note-passage', note: 'a long note', editionKey: 'bsb-en', paragraphIndex: 0, endParagraphIndex: 0 })
    expect(verseAt(kjv, moved.paragraphIndex, moved.fromWord)).toBe('¹')
  })

  it('carries a page note by paragraph between paragraph-aligned editions, and keeps it where it cannot be placed', () => {
    const note = { ...pageNote, bookId: 'moby-dick', editionKey: 'original-en', paragraphIndex: 1, endParagraphIndex: 1, fromWord: 10, toWord: 10 }
    const source = ['Call me Ishmael.', 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty']
    const target = ['I am Ishmael.', 'a b c d e f g h i j']
    expect(projectHighlight(note, source, target, true)).toMatchObject({ paragraphIndex: 1, fromWord: 5, endParagraphIndex: 1, toWord: 5 })
    // Unaligned editions and texts without the passage: nothing is guessed.
    expect(projectHighlight(note, source, target, false)).toBeNull()
    expect(projectHighlight(pageNote, bsb, ['² And the earth was without form.'], true)).toBeNull()
  })
})
