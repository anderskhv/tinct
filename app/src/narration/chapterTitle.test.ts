import { describe, expect, it } from 'vitest'
import { CHAPTER_TITLE_MAX_CHARS, editionChapterTitleCue, spokenChapterTitle } from './chapterTitle'
import { chunkNarrationTokens, narrationTokens } from './narrationCore'

describe('spokenChapterTitle', () => {
  it('speaks house style as sentences: the separator becomes a full stop', () => {
    expect(spokenChapterTitle('Chapter 3 — The Spouter-Inn')).toBe('Chapter 3. The Spouter-Inn.')
    expect(spokenChapterTitle('Chapter 1')).toBe('Chapter 1.')
    expect(spokenChapterTitle('Act 1, Scene 1 — Elsinore. A Platform Before the Castle')).toBe('Act 1, Scene 1. Elsinore. A Platform Before the Castle.')
    expect(spokenChapterTitle('Første bog (1805) — Kapitel 1')).toBe('Første bog (1805). Kapitel 1.')
    expect(spokenChapterTitle('Vinduet · 1')).toBe('Vinduet. 1.')
    expect(spokenChapterTitle('Genesis 1')).toBe('Genesis 1.')
    expect(spokenChapterTitle('Sara')).toBe('Sara.')
  })
  it('keeps the title\'s own punctuation and inner dashes', () => {
    expect(spokenChapterTitle('“Might I Have a Bit of Earth?”')).toBe('“Might I Have a Bit of Earth?”')
    expect(spokenChapterTitle('»Det er barnet!«')).toBe('»Det er barnet!«')
    expect(spokenChapterTitle('Section 1: Of the Different Species of Philosophy. — Part 1')).toBe('Section 1: Of the Different Species of Philosophy. Part 1.')
    expect(spokenChapterTitle('Book 1 — The gods in council—Athena’s visit to Ithaca'))
      .toBe('Book 1. The gods in council—Athena’s visit to Ithaca.')
    expect(spokenChapterTitle('Sindbad Søfareren: første rejse')).toBe('Sindbad Søfareren: første rejse.')
  })
  it('collapses whitespace and reads nothing when there is nothing to read', () => {
    expect(spokenChapterTitle('  Chapter   2 —\n The Carpet-Bag ')).toBe('Chapter 2. The Carpet-Bag.')
    for (const empty of [undefined, null, 7, '', '   ', '———', '—', 'x'.repeat(CHAPTER_TITLE_MAX_CHARS + 1)]) {
      expect(spokenChapterTitle(empty)).toBeNull()
    }
  })
  it('is one short sentence group: its own recording, never part of a paragraph\'s', () => {
    const tokens = narrationTokens(spokenChapterTitle('Chapter 3 — The Spouter-Inn')!)
    expect(tokens).toEqual(['Chapter', '3.', 'The', 'Spouter-Inn.'])
    expect(chunkNarrationTokens(tokens)).toHaveLength(1)
  })
})

describe('editionChapterTitleCue (the Worker\'s words)', () => {
  it('reads the title as the reader shows it, in house style', () => {
    const chapters = [
      { number: 1, title: 'CHAPTER I—LOOMINGS' },
      { number: 2, title: 'CHAPTER II—THE CARPET-BAG' },
      { number: 3, title: 'CHAPTER III—THE SPOUTER-INN' },
    ]
    expect(editionChapterTitleCue('moby-dick', chapters, 3, 'en')).toBe('Chapter 3. The Spouter-Inn.')
    expect(editionChapterTitleCue('moby-dick', chapters, 4, 'en')).toBeNull()
  })
  it('finds the chapter by number, and keeps the Bible\'s own titles', () => {
    expect(editionChapterTitleCue('bible', [{ number: 9, title: 'Ezra 9' }, { number: 10, title: '1 Kings 3' }], 10, 'en')).toBe('1 Kings 3.')
    expect(editionChapterTitleCue('moby-dick', [{ number: 1, title: 'Chapter 1 — Loomings' }], 1, 'en')).toBe('Chapter 1. Loomings.')
  })
})
