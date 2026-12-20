/**
 * The phone opening's hold behind ?opening=2 (Anders, 18 Dec 2026: the first opening choppy, the second smooth): the
 * first frame stands until the reader is laid out and the page has been quiet, or the cap.
 */
import { describe, expect, it, vi } from 'vitest'
import { PHONE_HOLD_CAP_MS, PHONE_QUIET_GAP_MS, PHONE_QUIET_MS, phoneQuiet, whenQuiet } from './phoneHold'
import { OPENING_LATE_MS } from './openingScene'

describe('the phone opening waits for a quiet page', () => {
  const frame = 1000 / 60
  it('is quiet once frames have come on time for the whole stretch', () => {
    const frames = Array.from({ length: Math.floor(PHONE_QUIET_MS / frame) + 1 }, () => frame)
    expect(phoneQuiet(frames)).toBe(true)
    expect(phoneQuiet(frames.slice(2))).toBe(false)
  })
  it('is not quiet with no frame seen, or while a late frame is inside the stretch', () => {
    expect(phoneQuiet([])).toBe(false)
    const frames = Array.from({ length: 30 }, () => frame)
    frames[frames.length - 3] = PHONE_QUIET_GAP_MS + 1
    expect(phoneQuiet(frames)).toBe(false)
  })
  it('forgets a late frame once a whole quiet stretch has followed it', () => {
    const frames = [180, ...Array.from({ length: Math.floor(PHONE_QUIET_MS / frame) + 1 }, () => frame)]
    expect(phoneQuiet(frames)).toBe(true)
  })
  it('a slow display (30 frames a second) is still quiet', () => {
    expect(phoneQuiet(Array.from({ length: 7 }, () => 1000 / 30))).toBe(true)
  })
  it('the cap leaves the rule that settles a late reader its time (4 s after the tap)', () => {
    expect(PHONE_HOLD_CAP_MS).toBeLessThan(OPENING_LATE_MS)
  })
})

it('overlaps a quiet download, waits for layout and restarts the full interval after jank', () => {
  let frame!: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frame = cb; return 1 })
  try {
    let ready = false
    const move = vi.fn()
    whenQuiet(move, () => ready)
    for (let t = 0; t <= 300; t += 20) frame(t)
    expect(move).not.toHaveBeenCalled()
    ready = true
    frame(320); frame(340)
    expect(move).not.toHaveBeenCalled()
    frame(360)
    expect(move).toHaveBeenCalledTimes(1)
    move.mockClear()
    whenQuiet(move, () => true)
    for (let t = 0; t <= 180; t += 20) frame(t)
    for (let t = 300; t <= 480; t += 20) frame(t)
    expect(move).not.toHaveBeenCalled()
    frame(500)
    expect(move).toHaveBeenCalledTimes(1)
  } finally { vi.unstubAllGlobals() }
})
