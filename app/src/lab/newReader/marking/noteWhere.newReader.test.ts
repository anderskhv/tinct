import { describe, expect, it } from 'vitest'
import { noteVerses, noteWhere } from './noteWhere'

const GENESIS_2 = [
  '¹ Thus the heavens and the earth were finished, and all the host of them. ² And on the seventh day God ended his work which he had made; ³ And God blessed the seventh day.',
  '⁴ These are the generations of the heavens and of the earth when they were created.',
]

describe('the note page names where the note is', () => {
  it('names the verses a passage runs over', () => {
    expect(noteVerses(GENESIS_2, { paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 40 })).toBe('1–3')
    expect(noteVerses(GENESIS_2, { paragraphIndex: 0, fromWord: 3, endParagraphIndex: 0, toWord: 6 })).toBe('1')
    expect(noteVerses(GENESIS_2, { paragraphIndex: 0, fromWord: 20, endParagraphIndex: 1, toWord: 4 })).toBe('2–4')
  })
  it('names the verse of a note on no words', () => {
    expect(noteVerses(GENESIS_2, { paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 0 })).toBe('4')
  })
  it('names no verse where the text has none', () => {
    expect(noteVerses(['Call me Ishmael. Some years ago.'], { paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 3 })).toBe('')
  })
  it('writes the line', () => {
    expect(noteWhere('Your note', 'Genesis 2', GENESIS_2, { paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 40 })).toBe('Your note · Genesis 2:1–3')
    expect(noteWhere('Your note', 'Chapter 1', ['Call me Ishmael.'], { paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 3 })).toBe('Your note · Chapter 1')
    expect(noteWhere('Your note', '', undefined, { paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 3 })).toBe('Your note')
  })
})
