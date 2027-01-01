import { describe, expect, it } from 'vitest'
import { NR_ASIDE_FLOOR_PX, chatAsideFloor, fitChatAsideSize } from './chatAsideFit'

/** A page that holds its words up to `limit` px, and the sizes it was asked about. */
const pageUpTo = (limit: number) => {
  const asked: number[] = []
  return { asked, fits: (px: number) => { asked.push(px); return px <= limit + 1e-9 } }
}

describe('the text size beside chat', () => {
  it('changes nothing when the pages fit at the reader’s own size', () => {
    const page = pageUpTo(30)
    expect(fitChatAsideSize(21.45, 15, page.fits)).toEqual({ kind: 'same' })
    expect(page.asked).toEqual([21.45])
  })

  it('finds the largest size to a tenth of a pixel at which every page fits', () => {
    for (const limit of [16.04, 17.2, 20.2, 15.44, 21.4]) {
      expect(fitChatAsideSize(21.45, 15.4, pageUpTo(limit).fits)).toEqual({ kind: 'fit', size: Math.floor(limit * 10 + 1e-6) / 10 })
    }
  })

  it('keeps to whole tenths even when the floor and the base are not', () => {
    const page = pageUpTo(19)
    const fit = fitChatAsideSize(21.45, 15.444, page.fits)
    expect(fit).toEqual({ kind: 'fit', size: 19 })
    for (const px of page.asked.slice(1)) expect(Math.abs(px * 10 - Math.round(px * 10))).toBeLessThan(1e-9)
    expect(Math.min(...page.asked.slice(1))).toBeGreaterThanOrEqual(15.5)
  })

  it('never goes below the floor: there it asks for the chapter to be laid out again', () => {
    const page = pageUpTo(12)
    expect(fitChatAsideSize(21.45, 15, page.fits)).toEqual({ kind: 'reflow' })
    expect(Math.min(...page.asked)).toBe(15)
  })

  it('takes the floor itself when only the floor fits', () => {
    expect(fitChatAsideSize(21.45, 15, pageUpTo(15.05).fits)).toEqual({ kind: 'fit', size: 15 })
  })

  it('asks only a handful of times', () => {
    const page = pageUpTo(17.23)
    fitChatAsideSize(21.45, 15.44, page.fits)
    expect(page.asked.length).toBeLessThanOrEqual(9)
  })

  it('sets the floor at 72 % of the reader’s size, at least 13 px, never above it', () => {
    expect(chatAsideFloor(21.45)).toBeCloseTo(15.444, 3)
    expect(chatAsideFloor(19.5)).toBeCloseTo(14.04, 3)
    expect(chatAsideFloor(15)).toBe(NR_ASIDE_FLOOR_PX)
    expect(chatAsideFloor(12)).toBe(12)
  })
})
