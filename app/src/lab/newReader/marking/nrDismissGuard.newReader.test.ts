import { beforeEach, describe, expect, it } from 'vitest'
import { DISMISS_GUARD_MS, nrArmDismissGuard, nrResetDismissGuard, nrTakeDismissClick } from './nrDismissGuard'

// Owner ruling, Anders, 16 Dec 2026: "clicks right after actions are not opening define cards, rather would have to
// click twice in cases where there's doubt".
describe('nrDismissGuard', () => {
  beforeEach(() => nrResetDismissGuard())
  it('lets a word click define at once when no action came before it', () => {
    expect(nrTakeDismissClick(10_000)).toBe(false)
  })
  it('makes the first word click within the window after an action dismiss-only, and the next one define', () => {
    nrArmDismissGuard(1000)
    expect(nrTakeDismissClick(1000 + 150)).toBe(true)
    expect(nrTakeDismissClick(1000 + 300)).toBe(false)
  })
  it('keeps the window between 400 and 600ms, and lets a later click define', () => {
    expect(DISMISS_GUARD_MS).toBeGreaterThanOrEqual(400)
    expect(DISMISS_GUARD_MS).toBeLessThanOrEqual(600)
    nrArmDismissGuard(1000)
    expect(nrTakeDismissClick(1000 + DISMISS_GUARD_MS + 1)).toBe(false)
  })
})
