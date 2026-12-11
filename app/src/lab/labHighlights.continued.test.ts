import { describe, expect, it } from 'vitest'
import { labHighlightContinued } from './labHighlights'

// Owner, 11 Dec 2026: a highlight across a page boundary saves as one range. A selection from the first word of the
// page in view continues the plain highlight that ends on the word before it.
const range = (paragraphIndex: number, fromWord: number, toWord: number) => ({ paragraphIndex, fromWord, endParagraphIndex: paragraphIndex, toWord, text: 'x' })
const mark = (paragraphIndex: number, fromWord: number, endParagraphIndex: number, toWord: number) => ({ paragraphIndex, fromWord, endParagraphIndex, toWord })
const words = () => 40

describe('labHighlightContinued', () => {
  it('finds the highlight that ends right before the page starts, in the same paragraph', () => {
    const before = mark(2, 30, 3, 12)
    expect(labHighlightContinued([mark(1, 0, 1, 4), before], range(3, 12, 20), { paragraphIndex: 3, wordIndex: 12 }, words)).toBe(before)
  })
  it('finds one that ends with the paragraph before a page that starts a paragraph', () => {
    const before = mark(4, 20, 4, 40)
    expect(labHighlightContinued([before], range(5, 0, 6), { paragraphIndex: 5, wordIndex: 0 }, words)).toBe(before)
  })
  it('joins nothing when the selection does not start the page, or nothing ends right before it', () => {
    expect(labHighlightContinued([mark(2, 30, 3, 12)], range(3, 13, 20), { paragraphIndex: 3, wordIndex: 12 }, words)).toBeNull()
    expect(labHighlightContinued([mark(2, 30, 3, 11)], range(3, 12, 20), { paragraphIndex: 3, wordIndex: 12 }, words)).toBeNull()
    expect(labHighlightContinued([mark(4, 20, 4, 39)], range(5, 0, 6), { paragraphIndex: 5, wordIndex: 0 }, words)).toBeNull()
    expect(labHighlightContinued([mark(2, 30, 3, 12)], range(3, 12, 20), null, words)).toBeNull()
  })
})
