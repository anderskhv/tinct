/**
 * Slice S5 (audio): the chapter time of the ribbon (build/DATA.md § 4) and the one speed list (DESIGN-RULES.md 13.2).
 */
import { describe, expect, it } from 'vitest'
import { chapterShare, chapterTimeText, estimatedChapterClock, formatChapterTime, speedLabel, speedSteps } from './time'
import { NR_COPY_S5 } from '../../../i18n/newReaderCopy/s5'

describe('formatChapterTime (DATA.md § 4 rule 2)', () => {
  it.each([
    [0, '0:00'], [59, '0:59'], [60, '1:00'], [148, '2:28'], [852, '14:12'], [3599, '59:59'], [3600, '1:00:00'], [3727, '1:02:07'],
  ])('%s s reads %s', (seconds, text) => {
    expect(formatChapterTime(seconds)).toBe(text)
  })
  it('floors to whole seconds', () => {
    expect(formatChapterTime(28.97)).toBe('0:28')
  })
})

describe('chapterTimeText (DATA.md § 4 rules 1, 4, 6)', () => {
  it('reads elapsed / total', () => {
    expect(chapterTimeText(148, 852, false)).toBe('2:28 / 14:12')
  })
  it('puts "~" before an estimated total, and none once it is known', () => {
    expect(chapterTimeText(148, 852, true)).toBe('2:28 / ~14:12')
    expect(chapterTimeText(148, 852, false)).not.toContain('~')
  })
  it('never shows elapsed above the total', () => {
    expect(chapterTimeText(900, 852, false)).toBe('14:12 / 14:12')
  })
  it('shows no text while there is no total', () => {
    expect(chapterTimeText(0, 0, false)).toBeNull()
  })
  it('gives the scrubber a share between 0 and 1', () => {
    expect(chapterShare(426, 852)).toBe(.5)
    expect(chapterShare(900, 852)).toBe(1)
    expect(chapterShare(5, 0)).toBe(0)
  })
})

describe('the speed list (rule 13.2, R-137)', () => {
  it('has production’s eleven steps, fastest first', () => {
    expect(speedSteps()).toEqual([3, 2.75, 2.5, 2.25, 2, 1.75, 1.5, 1.25, 1, 0.75, 0.5])
    expect(speedSteps().map(speedLabel)).toEqual(['3×', '2.75×', '2.5×', '2.25×', '2×', '1.75×', '1.5×', '1.25×', '1×', '0.75×', '0.5×'])
  })
})

describe('S5 words (owner ruling Q-001)', () => {
  it('every row has English and a Danish of its own', () => {
    for (const [key, row] of Object.entries(NR_COPY_S5)) {
      expect(key.startsWith('nr.'), key).toBe(true)
      expect(row.en.length, key).toBeGreaterThan(0)
      expect(row.da.length, key).toBeGreaterThan(0)
    }
  })
})

describe('estimatedChapterClock: the ribbon keeps a clock when the clips are not built (read-through 2, bug E)', () => {
  const paragraphs = ['a'.repeat(140), 'one two three four', 'b'.repeat(28)]
  it('totals production\'s estimate (14 characters a second, at least a second a paragraph)', () => {
    expect(estimatedChapterClock(paragraphs, null)).toEqual({ time: 0, duration: 10 + 18 / 14 + 2 })
  })
  it('counts the paragraphs before the place and the words before it in its own paragraph', () => {
    const clock = estimatedChapterClock(paragraphs, { paragraphIndex: 1, wordIndex: 2 })
    expect(clock.time).toBeCloseTo(10 + 'one two'.length / 14)
    expect(chapterTimeText(clock.time, clock.duration, true)).toBe('0:10 / ~0:13')
  })
  it('never runs past the chapter; no place reads as the chapter\'s start', () => {
    expect(estimatedChapterClock(paragraphs, { paragraphIndex: 9, wordIndex: 0 }).time).toBeCloseTo(10 + 18 / 14 + 2)
    expect(estimatedChapterClock(paragraphs, { paragraphIndex: 1, wordIndex: 99 }).time).toBeCloseTo(10 + 18 / 14)
    expect(estimatedChapterClock([], { paragraphIndex: 0, wordIndex: 0 })).toEqual({ time: 0, duration: 0 })
  })
})
