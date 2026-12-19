import { describe, expect, it } from 'vitest'
import { NR_OPENING_TAIL_MS, openingTwoRuns } from './useNrOpeningBusy'

describe('the reader holds its later loads only under an opening behind ?opening=2', () => {
  it('runs while the opening script has the attribute on, before and after its scene is built', () => {
    expect(openingTwoRuns('', '2')).toBe(true)
    expect(openingTwoRuns('page', '2')).toBe(true)
    expect(openingTwoRuns('spread', '2')).toBe(true)
    expect(openingTwoRuns('sheet', '2')).toBe(true)
  })
  it('never without ?opening=2, and never with no opening', () => {
    expect(openingTwoRuns('page', null)).toBe(false)
    expect(openingTwoRuns('', '1')).toBe(false)
    expect(openingTwoRuns(null, '2')).toBe(false)
  })
  it('the desktop\'s openings go on in the reader after the overlay; the phone\'s does not', () => {
    expect(NR_OPENING_TAIL_MS.spread).toBeGreaterThanOrEqual(1800)
    expect(NR_OPENING_TAIL_MS.sheet).toBeGreaterThanOrEqual(3600 - 1250)
    expect(NR_OPENING_TAIL_MS.page).toBeUndefined()
  })
})
