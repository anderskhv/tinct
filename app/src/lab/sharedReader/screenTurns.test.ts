import { describe, expect, it, vi } from 'vitest'
import { createScreenTurns, SCREEN_TURN_FRACTION } from './screenTurns'

describe('page turns in a scrolled reader (Continue, 10 Dec 2026)', () => {
  it('is three quarters of a screen, as the margin view frame counts it', () => {
    expect(SCREEN_TURN_FRACTION).toBe(0.75)
  })

  it('counts each three quarters of a screen the reader scrolls, forward or back', () => {
    const turn = vi.fn()
    const turns = createScreenTurns(turn)
    for (let i = 0; i < 10; i++) turns.scrolled(70, 800)
    expect(turn).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 9; i++) turns.scrolled(-70, 800)
    expect(turn).toHaveBeenCalledTimes(2)
  })

  it('a small scroll is no turn, and a jump is one', () => {
    const turn = vi.fn()
    const turns = createScreenTurns(turn)
    turns.scrolled(100, 800)
    expect(turn).not.toHaveBeenCalled()
    turns.scrolled(20_000, 800)
    expect(turn).toHaveBeenCalledTimes(1)
    turns.scrolled(0, 800)
    turns.scrolled(500, 0)
    expect(turn).toHaveBeenCalledTimes(1)
  })
})
