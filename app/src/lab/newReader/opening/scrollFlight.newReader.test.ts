import { describe, expect, it } from 'vitest'
import { scrollGeo, scrollOpenFrame } from '../delight/motion'
import { scrollFlightFrame, scrollFlightGeo } from './scrollFlight'
import { SCROLL_OPEN } from './scrollHandOver'

/**
 * Scroll mode's flight from the shelf (?opening=2) is the reference's `S.fromlib.scrollFrame`, which delight/motion.ts
 * `scrollOpenFrame` ports (parity-tested against delight.js): with the flight's clock and the tip's on the same time,
 * `scrollFlightFrame` is that frame, on every millisecond of the flight.
 */
describe('Scroll mode\'s flight from the shelf', () => {
  const A = { x: 36, y: 667.3, w: 155.25, h: 232.87 }
  const g = scrollGeo(1440, 900)

  it('is the reference\'s frame when the reader is in time', () => {
    for (let t = SCROLL_OPEN.lift; t <= SCROLL_OPEN.gone; t += 1) {
      const ours = scrollFlightFrame(t, t, A, g), ref = scrollOpenFrame(t, A, g, 900)
      if (t < SCROLL_OPEN.gone) {
        expect(ref.fly).toBe(true)
        for (const k of ['x', 'y', 'w', 'h'] as const) expect(ours.R[k]).toBeCloseTo(ref.R![k], 9)
      }
      expect(ours.rot).toBeCloseTo(ref.rot, 9)
      expect(ours.sc).toBeCloseTo(ref.sc, 9)
      expect(ours.shadow).toBeCloseTo(ref.shadow, 9)
      expect(ours.tipX).toBe(ref.tipX)
      expect(ours.opacity).toBeCloseTo(ref.wrapOpacity, 9)
    }
  })

  it('starts on the tapped cover and lands on the 300 × 420 book at the top of the sheet', () => {
    const first = scrollFlightFrame(SCROLL_OPEN.lift, 0, A, g), landed = scrollFlightFrame(SCROLL_OPEN.land, 0, A, g)
    expect(first.R).toEqual(A)
    expect([first.rot, first.sc, first.tipX, first.opacity]).toEqual([-0, 1, 0, 1])
    expect(landed.R.x).toBeCloseTo(g.book.x, 9)
    expect(landed.R.y).toBeCloseTo(96, 9)
    expect([landed.R.w, landed.R.h]).toEqual([300, 420])
  })

  it('tips a late reader\'s book from where it landed, onto the top roller\'s axis, with no jump', () => {
    // The tip's first frame is the landed book; its last has the top edge 2 px above the axis, 86° back, gone.
    const landed = scrollFlightFrame(SCROLL_OPEN.land, 0, A, g), start = scrollFlightFrame(SCROLL_OPEN.land, SCROLL_OPEN.tip, A, g), end = scrollFlightFrame(SCROLL_OPEN.land, SCROLL_OPEN.gone, A, g)
    expect(start).toEqual(landed)
    expect(end.R.y).toBeCloseTo(g.top + g.d / 2 - 2, 9)
    expect(end.tipX).toBe(86)
    expect(end.opacity).toBe(0)
    let last = start
    for (let t = SCROLL_OPEN.tip + 1; t <= SCROLL_OPEN.gone; t++) {
      const f = scrollFlightFrame(SCROLL_OPEN.land, t, A, g)
      expect(Math.abs(f.R.y - last.R.y)).toBeLessThan(.2)
      expect(Math.abs(f.tipX - last.tipX)).toBeLessThan(.75)
      last = f
    }
  })

  it('aims for the sheet the reader lays out: the reference\'s geometry before it is, the sheet\'s own after', () => {
    expect(scrollFlightGeo(1440, 900, null)).toEqual(g)
    expect(scrollFlightGeo(1280, 900, null).sw).toBe(786)
    const laid = scrollFlightGeo(1440, 900, { left: 140, width: 900 })
    expect(laid.book).toEqual({ x: 140 + 450 - 150, y: 96, w: 300, h: 420 })
    // The difference is taken up over the tip.
    const dx = laid.sx + laid.sw / 2 - (g.sx + g.sw / 2)
    expect(scrollFlightFrame(SCROLL_OPEN.land, SCROLL_OPEN.gone, A, g, dx).R.x).toBeCloseTo(laid.book.x, 9)
  })

  it('keeps the reference\'s times', () => {
    expect(SCROLL_OPEN).toMatchObject({ lift: 500, land: 1520, tip: 1250, gone: 1660, unroll: 1500, end: 3600, dissolveAt: 1540, dissolveMs: 1500 })
  })
})
