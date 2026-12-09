/**
 * Slice S5 (audio): the chapter time of the ribbon (build/DATA.md § 4) and the one speed list (DESIGN-RULES.md 13.2).
 */
import { describe, expect, it } from 'vitest'
import { chapterShare, chapterTimeText, formatChapterTime, speedLabel, speedSteps } from './time'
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
