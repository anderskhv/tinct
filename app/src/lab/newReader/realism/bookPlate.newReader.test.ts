import { describe, expect, it } from 'vitest'
import { plateStackScales } from './bookPlate'

describe('bookPlate dynamic stack scaling', () => {
  it('varies left and right stacks smoothly with progress while clamping to a realistic photographic range', () => {
    const start = plateStackScales(0)
    const mid = plateStackScales(0.5)
    const end = plateStackScales(1)

    expect(start.left).toBeCloseTo(0.62, 5)
    expect(start.right).toBeCloseTo(1.08, 5)
    expect(mid.left).toBeCloseTo(0.85, 5)
    expect(mid.right).toBeCloseTo(0.85, 5)
    expect(end.left).toBeCloseTo(1.08, 5)
    expect(end.right).toBeCloseTo(0.62, 5)
    expect(start.right).toBeGreaterThan(start.left)
    expect(end.left).toBeGreaterThan(end.right)
  })

  it('clamps out-of-range and non-finite progress safely', () => {
    expect(plateStackScales(-1)).toEqual(plateStackScales(0))
    expect(plateStackScales(2)).toEqual(plateStackScales(1))
    expect(plateStackScales(Number.NaN)).toEqual(plateStackScales(0.5))
  })
})
