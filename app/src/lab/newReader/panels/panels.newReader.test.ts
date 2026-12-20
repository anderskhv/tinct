// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  nrChapterFirstPages, nrChapterMarks, nrChapterPageLabel, nrContentsFirstRow, nrContentsRows, nrCurrentPercent, nrDifficultyDots,
  nrEditDistance, nrFrontPageLabel, nrRoman, nrRowParts, nrSearchExcerpt, nrSearchSuggestion, nrWordCounts,
} from './model'
import { frontPhonePage, frontSpread } from '../opening/frontMatter'
import { nrAllowanceMatters } from './NrTMenu'
import { nrEditionName } from '../core/text'
import { searchContents } from '../../labContents'
import { readLabPrefs, writeLabPrefs } from '../../labPrefs'
import { readerText } from '../../../i18n/readerCopy'
import { NR_COPY_S2 } from '../../../i18n/newReaderCopy/s2'

// docs/design/reader-redesign/build/TESTS.md § 6, row S2: the contents model, search grouping and order, the excerpt
// cut (D-211), edition labels and difficulty dots, and preference writes that the old reader reads back.

describe('contents rows (DESIGN-RULES.md 10.1; N-04, N-14)', () => {
  const chapters = [1, 2, 3, 4, 5].map(number => ({ number, title: `Chapter ${number} — Name ${number}`, wordCount: 3000 }))
  it('ticks finished chapters only, never the current one, and marks the current row', () => {
    const rows = nrContentsRows({ chapters, current: 4, finished: new Set([1, 2, 3, 4]), marks: nrChapterMarks([{ chapterNumber: 2, isNote: false }, { chapterNumber: 2, isNote: false }, { chapterNumber: 2, isNote: true }]), pages: new Map(), pin: null })
    expect(rows.map(row => row.read)).toEqual([true, true, true, false, false])
    expect(rows.map(row => row.current)).toEqual([false, false, false, true, false])
    // Owner ruling 10 Dec 2026: a row counts its highlights and notes (it was one ochre dash).
    expect(rows[1].marks).toEqual({ highlights: 2, notes: 1 })
    expect(rows[0].marks).toEqual({ highlights: 0, notes: 0 })
    expect(rows[3]).toMatchObject({ number: '4', name: 'Name 4' })
  })
  it('numbers each chapter from the words before it, as the folio does', () => {
    const pages = nrChapterFirstPages(chapters, 300)
    expect([...pages.values()]).toEqual([1, 11, 21, 31, 41])
    expect(nrChapterPageLabel(3, pages, null)).toBe('21')
    expect(nrChapterPageLabel(3, pages, { chapterPages: { 3: 17 } })).toBe('17')
    expect(nrChapterPageLabel(9, pages, null)).toBe('')
  })
  it('prints the front matter in roman numerals and the pin when it holds one', () => {
    expect(nrRoman(3)).toBe('iii')
    expect(nrRoman(14)).toBe('xiv')
    expect(nrFrontPageLabel('title', null)).toBe('i')
    expect(nrFrontPageLabel('introduction', { frontPages: { introduction: 4 } })).toBe('iv')
    expect(nrCurrentPercent(12.4, null)).toBe(12)
    expect(nrCurrentPercent(12, { chapterPercent: 34 })).toBe(34)
  })
  it('points Introduction to the folio of the edition selector on every front surface', () => {
    expect(nrFrontPageLabel('introduction', null, 'page')).toBe(frontPhonePage(0).folio)
    expect(nrFrontPageLabel('introduction', null, 'spread')).toBe(frontSpread(0, true).left.folio)
    expect(nrFrontPageLabel('introduction', null, 'sheet')).toBe('iii')
    expect(nrFrontPageLabel('introduction', null)).toBe('ii')
    expect(nrFrontPageLabel('introduction', { frontPages: { introduction: 4 } }, 'page')).toBe('iv')
  })
  it('stands the current row sixth from the top (phone: eighth) (R-203)', () => {
    expect(nrContentsFirstRow(3, false)).toBe(0)
    expect(nrContentsFirstRow(20, false)).toBe(15)
    expect(nrContentsFirstRow(20, true)).toBe(13)
  })
  it('splits titles into number and name', () => {
    expect(nrRowParts('Chapter 42 — The Whiteness of the Whale', 42)).toEqual({ number: '42', name: 'The Whiteness of the Whale' })
    expect(nrRowParts('Letter 4', 4)).toEqual({ number: '4', name: 'Letter 4' })
  })
})

describe('search (DESIGN-RULES.md 10.3; N-16; D-047, D-211)', () => {
  const paragraph = 'Chief among these motives was the overwhelming idea of the great whale himself. Such a portentous and mysterious monster roused all my curiosity.'
  it('keeps production’s groups and their reading order', () => {
    const chapters = [{ number: 1, title: 'Chapter 1 — Loomings' }, { number: 42, title: 'Chapter 42 — The Whiteness of the Whale' }]
    const data = { chapters: [{ number: 1, title: 'Loomings', paragraphs: ['A whale.', 'Nothing.', 'Whale again.'] }] }
    const found = searchContents('whale', chapters as never, data as never, [], [])
    expect(found.chapters.map(chapter => chapter.number)).toEqual([42])
    expect(found.passages.map(place => place.paragraphIndex)).toEqual([0, 2])
  })
  it('cuts an excerpt at words: 69 characters before the match, 55 after', () => {
    expect(nrSearchExcerpt(paragraph, 'whale')).toBe('Chief among these motives was the overwhelming idea of the great whale himself. Such a portentous and mysterious monster…')
    const later = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen whale'
    expect(nrSearchExcerpt(later, 'whale').startsWith('…')).toBe(true)
  })
  it('suggests the most frequent word one edit away, and nothing for a word of the book', () => {
    const counts = nrWordCounts(['the whale, the whale; a wheel', 'whale'])
    expect(nrSearchSuggestion('whael', counts)).toBe('whale')
    expect(nrSearchSuggestion('whale', counts)).toBeNull()
    expect(nrEditDistance('whael', 'whale')).toBe(1)
  })
})

describe('editions (DESIGN-RULES.md 15.3, 15.6, 15.6a; D-059, D-066)', () => {
  it('names an edition style · year, and Modern English as "Modern English · AI"', () => {
    expect(nrEditionName({ key: 'original-en', label: 'Original (1851)', style: 'original' } as never)).toBe('original · 1851')
    expect(nrEditionName({ key: 'modern-en', label: 'Modern English', style: 'modern' } as never)).toBe('Modern English · AI')
  })
  it('draws difficulty as five dots from production’s three levels', () => {
    expect(nrDifficultyDots('Easy')).toBe('●●○○○')
    expect(nrDifficultyDots('Medium')).toBe('●●●○○')
    expect(nrDifficultyDots('Hard')).toBe('●●●●○')
    expect(nrDifficultyDots(undefined)).toBeNull()
  })
})

describe('the t menu’s AI use line (R-075; rule 12.4)', () => {
  const base = { monthUsedFraction: null, topUpLeftFraction: null, resetsAt: null, hasAllowance: true, topUps: [] }
  it('shows only when the allowance matters', () => {
    expect(nrAllowanceMatters(null)).toBe(false)
    expect(nrAllowanceMatters({ ...base, usedFraction: .2, state: 'ok', hasTopUp: false })).toBe(false)
    expect(nrAllowanceMatters({ ...base, usedFraction: .55, state: 'ok', hasTopUp: false })).toBe(true)
    expect(nrAllowanceMatters({ ...base, usedFraction: .1, state: 'low', hasTopUp: false })).toBe(true)
  })
})

describe('preferences the panels write are the old reader’s (TESTS.md § 6, S2)', () => {
  it('round-trips through tinct-lab-prefs unchanged in shape', () => {
    const before = readLabPrefs('desktop')
    writeLabPrefs({ ...before, theme: 'dark', fontFamily: 'literata', lineSpacing: 1.6 }, 'desktop')
    const after = readLabPrefs('desktop')
    expect(after).toMatchObject({ theme: 'dark', fontFamily: 'literata', lineSpacing: 1.6 })
    expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort())
  })
})

describe('the S2 words in Danish (owner ruling, Q-001)', () => {
  it('gives every S2 row its own Danish, and English with Sprog = English', () => {
    for (const [key, row] of Object.entries(NR_COPY_S2)) {
      expect(readerText('en', key as never)).toBe(row.en)
      expect(readerText('da', key as never)).toBe(row.da)
    }
  })
  it('has no file under panels/ that reads the display pin’s global', () => {
    for (const name of ['NrContents.tsx', 'model.ts', 'NrReadingNow.tsx', 'NrSettings.tsx', 'NrTMenu.tsx']) {
      expect(readFileSync(resolve(__dirname, name), 'utf8')).not.toContain('__nrDisplayPin')
    }
  })
})
