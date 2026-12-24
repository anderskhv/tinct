import { describe, expect, it } from 'vitest'
import { dipClip, outlineClip, paperInset, PLATE, plateOutline } from './leafClip'
import plate from '../realism/plate.json'

// The turning leaf on the desktop plate is cut to the paper as drawn (Anders, 17 Dec 2026, sg1 and sg3): measured on a
// 1440 × 900 spread (pages 671 × 746), the paper stands 16.5 px in from each fore-edge (the stack), 6 px under the
// page box's head a third of the way out and 0.5 px by the spine's shoulder, 5 px over its foot.
describe('leafClip', () => {
  it('holds the measures of the plate', () => {
    expect(PLATE).toEqual({ top: plate.pages[1], foot: plate.pages[3], spine: plate.spine, outer: plate.insets.outer, inner: plate.insets.inner,
      left: plate.pages[0], right: plate.pages[2], width: plate.size[0] })
  })
  const s = 746 / (1347 - 9)
  it('reaches from the spine to the stack, never over the board', () => {
    for (const side of ['left', 'right'] as const) {
      const { f } = plateOutline(side, 671, 746)
      expect(671 * (1 - f)).toBeGreaterThan(30 * s - 1.5)
      expect(671 * (1 - f)).toBeLessThan(30 * s + 1.5)
    }
  })
  it('casts its shadow from the paper edge instead of the outside of the stack', () => {
    for (const side of ['left', 'right'] as const) {
      for (const [width, height] of [[671, 746], [580, 690], [855, 900]]) {
        expect(paperInset(height)).toBeCloseTo(width * (1 - plateOutline(side, width, height).f), 5)
      }
    }
  })
  it('follows the photographed head and tail', () => {
    const { p } = plateOutline('left', 671, 746)
    const near = (u: number) => p.reduce((best, q) => (Math.abs(q[0] - u) < Math.abs(best[0] - u) ? q : best))
    expect(near(0)[1]).toBeCloseTo((34 - 9) * s, 0)
    for (const q of p) {
      expect(q[1]).toBeGreaterThanOrEqual(0)
      expect(q[2]).toBeGreaterThanOrEqual(0)
    }
  })
  it('clips a cut in its own box and a cut past the paper to nothing', () => {
    const outline = plateOutline('right', 671, 746)
    expect(outlineClip(outline, 'right', 671, 746, 0, 50)).toMatch(/^polygon\(0\.00px /)
    expect(outlineClip(outline, 'right', 671, 746, 664, 671)).toMatch(/^polygon\(0\.00px [\d.]+px, 0\.00px /)
  })
  it('keeps the CSS head dip without the plate, and leaves a whole page to its own CSS clip', () => {
    expect(dipClip('right', 671, 0, 50)).toMatch(/^polygon\(/)
    expect(dipClip('right', 671, 0, 671)).toBeUndefined()
  })
})
