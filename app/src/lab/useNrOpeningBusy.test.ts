import { describe, expect, it } from 'vitest'
import { NR_OPENING_TAIL_MS, openingTwoRuns } from './useNrOpeningBusy'

describe('the reader holds its later loads under the standard opening, not under the first one (?opening=1)', () => {
  it('runs while the opening script has the attribute on, before and after its scene is built', () => {
    expect(openingTwoRuns('', null)).toBe(true)
    expect(openingTwoRuns('', '2')).toBe(true)
    expect(openingTwoRuns('page', '2')).toBe(true)
    expect(openingTwoRuns('spread', '2')).toBe(true)
    expect(openingTwoRuns('sheet', '2')).toBe(true)
  })
  it('never with ?opening=1, and never with no opening', () => {
    expect(openingTwoRuns('page', '1')).toBe(false)
    expect(openingTwoRuns('', '1')).toBe(false)
    expect(openingTwoRuns(null, '2')).toBe(false)
    expect(openingTwoRuns(null, null)).toBe(false)
  })
  it('the desktop\'s openings go on in the reader after the overlay; the phone\'s does not', () => {
    expect(NR_OPENING_TAIL_MS.spread).toBeGreaterThanOrEqual(1800)
    expect(NR_OPENING_TAIL_MS.sheet).toBeGreaterThanOrEqual(3600 - 1250)
    expect(NR_OPENING_TAIL_MS.page).toBeUndefined()
  })
})
