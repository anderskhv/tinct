import { describe, expect, it, vi } from 'vitest'
import clothData from '../cloth.json'
import plateGeo from './plate.json'
import coverMapData from './cover-map.json'
import { computeShadowReach, loadPaperStock, plateOverhangs, plateStrips, shadowColour, type PlateGeo } from './bookPlate'
import { leatherCoverForBook, nearestLeatherCover } from './covers'
import { stripMoves } from './plateDock'

const GEO = plateGeo as unknown as PlateGeo

it('loads the same local paper tile for WebKit escaped URLs and quoted CSS URLs', async () => {
  const sources: string[] = []
  let grain = 'url(\\/assets\\/paper-grain-white-test\\.webp)'
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (key: string) => key === '--nr-paper-grain' ? grain : '#fff' }))
  vi.stubGlobal('Image', class {
    onload?: () => void
    set src(value: string) { sources.push(value); this.onload?.() }
  })
  try {
    await loadPaperStock({} as HTMLElement, false)
    grain = 'url("/assets/paper-grain-white-test.webp")'
    await loadPaperStock({} as HTMLElement, false)
    expect(sources).toEqual(['/assets/paper-grain-white-test.webp'])
  } finally { vi.unstubAllGlobals() }
})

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
    // Within one device pixel (dpr 2): the whole stack is cropped since 16 Dec 2026, so the rounding can differ by 0.5.
    expect(Math.abs(start[0] - end[0])).toBeLessThanOrEqual(.5)
    expect(start[1]).toBe(end[1])
    expect(start[2]).toBe(end[2])
    expect(Math.abs(start[3] - end[3])).toBeLessThanOrEqual(.5)
  })

  it('tracks outer board overhangs as stacks crop across reading progress', () => {
    const pageBox = { x: 60, y: 60, w: 1312, h: 792 }
    const early = plateOverhangs({ geo: GEO }, pageBox, { progress: 0.14, dpr: 1 })
    const late = plateOverhangs({ geo: GEO }, pageBox, { progress: 0.9, dpr: 1 })
    // Page stacks follow reading progress fully (Anders, 16 Dec 2026): on the first page no left stack, only the board's
    // edge; at the end no right stack. Was at most 70% of either stack left out.
    const first = plateOverhangs({ geo: GEO }, pageBox, { progress: 0, dpr: 1 })
    const last = plateOverhangs({ geo: GEO }, pageBox, { progress: 1, dpr: 1 })
    expect(last.right).toBeLessThan(late.right)
    expect(first.left).toBeLessThan(early.left)
    expect(early.left).toBeGreaterThan(2)
    expect(early.left).toBeLessThan(early.right)
    expect(late.left).toBeGreaterThan(late.right)
    expect(late.right).toBeGreaterThan(last.right)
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

describe('calibrated leather covers (step 7)', () => {
  it('maps Bible, Beowulf, Anna Karenina, and Moby-Dick to their calibrated leathers', () => {
    expect(leatherCoverForBook('bible', '#000000', '#000000').id).toBe('oxblood')
    expect(leatherCoverForBook('beowulf', '#000000', '#000000').id).toBe('cognac')
    expect(leatherCoverForBook('anna-karenina', '#000000', '#000000').id).toBe('plum')
    expect(leatherCoverForBook('moby-dick', '#000000', '#000000').id).toBe('forest')
  })

  it('matches cover-map.json via CIELAB nearest-leather fallback for unmapped books', () => {
    const clothBooks = (clothData as { books: Record<string, { top: string; bottom: string }> }).books
    const mappedBooks = (coverMapData as { books: Record<string, string> }).books
    let matches = 0
    const ids = Object.keys(mappedBooks)
    for (const id of ids) {
      const c = clothBooks[id]
      if (!c) continue
      if (nearestLeatherCover(c.top, c.bottom).id === mappedBooks[id]) matches++
    }
    expect(matches).toBeGreaterThanOrEqual(Math.floor(ids.length * 0.95))
    // Direct lookup via cover-map.json matches 100% of mapped books.
    for (const id of ids) {
      expect(leatherCoverForBook(id, '#000000', '#000000').id).toBe(mappedBooks[id])
    }
    // Unknown book id falls back to nearest leather cleanly.
    expect(leatherCoverForBook('userbook-custom', '#6a4024', '#52311c').id).toBe('cognac')
    expect(leatherCoverForBook('userbook-custom-red', '#4e1d1c', '#3c1615').id).toBe('oxblood')
  })
})

describe('five-strip chat dock transforms (step 9)', () => {
  it('translates outer edges and gutter at scale 1 while stretching only the two page middles', () => {
    const fromBox = { x: 64, y: 66, w: 1312, h: 792 }
    const toBox = { x: 28, y: 66, w: 1312 * 0.8415, h: 792 }
    const moves = stripMoves({ geo: GEO }, fromBox, toBox, 1440, { progress: 0.35, dpr: 1 })
    expect(moves).toHaveLength(5)
    // Outer strips (0, 4) and gutter (2) keep exact scaleX = 1 (no leather/stack/gutter squeeze).
    for (const idx of [0, 2, 4]) {
      const [x0, x1, y0, y1] = moves[idx]
      expect((y1 - y0) / (x1 - x0)).toBeCloseTo(1, 5)
    }
    // Page middles (1, 3) narrow to absorb the width change.
    for (const idx of [1, 3]) {
      const [x0, x1, y0, y1] = moves[idx]
      expect((y1 - y0) / (x1 - x0)).toBeLessThan(0.9)
      expect((y1 - y0) / (x1 - x0)).toBeGreaterThan(0.5)
    }
  })
})
