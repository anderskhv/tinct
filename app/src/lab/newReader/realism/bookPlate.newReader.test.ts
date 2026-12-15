import { describe, expect, it } from 'vitest'
import plateGeo from './plate.json'
import { computeShadowReach, plateOverhangs, plateStrips, shadowColour, type PlateGeo } from './bookPlate'

const GEO = plateGeo as unknown as PlateGeo

describe('bookPlate layout and shadow geometry', () => {
  it('keeps page edges stable while cropping stack leaves by reading progress', () => {
    const pageBox = { x: 60, y: 60, w: 1312, h: 792 }
    const start = plateStrips({ geo: GEO }, pageBox, { progress: 0, dpr: 2 })
    const mid = plateStrips({ geo: GEO }, pageBox, { progress: 0.5, dpr: 2 })
    const end = plateStrips({ geo: GEO }, pageBox, { progress: 1, dpr: 2 })

    // Strip edges are strictly ordered: left margin < left gutter < right gutter < right margin.
    for (const s of [start, mid, end]) {
      expect(s[0]).toBeLessThan(s[1])
      expect(s[1]).toBeLessThan(s[2])
      expect(s[2]).toBeLessThan(s[3])
    }
    // Cropping leaves moves the outer board in/out while the page edges (and thus strip bounds) stay put.
    expect(start[0]).toBeCloseTo(end[0], 0)
    expect(start[1]).toBe(end[1])
    expect(start[2]).toBe(end[2])
    expect(start[3]).toBeCloseTo(end[3], 0)
  })

  it('tracks outer board overhangs as stacks crop across reading progress', () => {
    const pageBox = { x: 60, y: 60, w: 1312, h: 792 }
    const early = plateOverhangs({ geo: GEO }, pageBox, { progress: 0.14, dpr: 1 })
    const late = plateOverhangs({ geo: GEO }, pageBox, { progress: 0.9, dpr: 1 })
    expect(early.left).toBeGreaterThan(4)
    expect(early.left).toBeLessThan(early.right)
    expect(late.left).toBeGreaterThan(late.right)
    expect(late.right).toBeGreaterThan(6)
  })

  it('computes shadowReach cleanly above the foot line for H - 108 spreads', () => {
    const reach1440 = computeShadowReach(GEO, 792)
    expect(reach1440).toBeGreaterThanOrEqual(4)
    expect(reach1440).toBeLessThanOrEqual(6)
    // Very tall windows clamp safely at 4 px minimum.
    expect(computeShadowReach(GEO, 1600)).toBe(4)
  })

  it('deepens room colours into warm room-tinted shadows and falls back cleanly on gradients', () => {
    expect(shadowColour('#e4ddcd')).toBe('rgb(65,54,34)')
    expect(shadowColour('rgb(228, 221, 205)')).toBe('rgb(65,54,34)')
    expect(shadowColour('rgba(0, 0, 0, 0)')).toBe('rgb(0,0,0)')
    expect(shadowColour('radial-gradient(90% 80% at 46% 44%, #1a1b1e, #111214 70%, #0d0e10)')).toBeNull()
    expect(shadowColour(undefined)).toBeNull()
  })
})
