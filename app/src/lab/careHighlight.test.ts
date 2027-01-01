import { describe, expect, it } from 'vitest'
import { CARE_INKS, CARE_INKS_NIGHT, careSeed, careStroke, careStrokeBox, careStrokeId } from './careHighlight'

/** The two ends of the stroke's band: [top x, bottom x] at the start and at the end. */
function ends(svg: string): { start: [number, number]; end: [number, number] } {
  const d = /<path d="([^"]+)"/.exec(svg)![1]
  const n = (s: string) => s.split(',').map(Number)
  const m = /^M([-\d.e]+,[-\d.e]+) C[^L]*? ([-\d.e]+,[-\d.e]+) Q[^ ]+ ([-\d.e]+,[-\d.e]+) C.*? ([-\d.e]+,[-\d.e]+) Q/.exec(d)!
  return { start: [n(m[1])[0], n(m[4])[0]], end: [n(m[2])[0], n(m[3])[0]] }
}
const lean = ([top, bottom]: [number, number]) => top - bottom
const strip = (svg: string) => svg.replace(/tch\d+/g, 'tch')

describe('careful-hand strokes', () => {
  it('draws the same stroke for the same highlight and fragment, a different one for another', () => {
    const a = strip(careStroke(300, 22, CARE_INKS.warm, careSeed('hl-1', 0), true, true))
    expect(strip(careStroke(300, 22, CARE_INKS.warm, careSeed('hl-1', 0), true, true))).toBe(a)
    expect(strip(careStroke(300, 22, CARE_INKS.warm, careSeed('hl-1', 1), true, true))).not.toBe(a)
    expect(strip(careStroke(300, 22, CARE_INKS.warm, careSeed('hl-2', 0), true, true))).not.toBe(a)
  })

  it('gives each end its own lean, both ways, never more than 15% of a short stroke', () => {
    const leans = Array.from({ length: 60 }, (_, i) => ends(careStroke(300, 22, CARE_INKS.sky, careSeed('hl-' + i, 0), true, true)))
    expect(leans.some(({ start, end }) => Math.abs(lean(start) - lean(end)) > 1)).toBe(true)
    expect(leans.some(({ start }) => lean(start) > 0.5)).toBe(true)
    expect(leans.some(({ start }) => lean(start) < -0.5)).toBe(true)
    for (let i = 0; i < 60; i++) {
      const { start, end } = ends(careStroke(30, 22, CARE_INKS.rose, careSeed('word-' + i, 0), true, true))
      expect(Math.abs(lean(start))).toBeLessThanOrEqual(30 * 0.15 + 1e-9)
      expect(Math.abs(lean(end))).toBeLessThanOrEqual(30 * 0.15 + 1e-9)
    }
  })

  it('hug (the new reader): the same drawn ends, wholly inside the fragment, reaching its edges; without it nothing changes', () => {
    // The outline's reach in x: its two bowed ends (quadratic curves) sampled; the long edges run between their ends.
    const reach = (svg: string) => {
      const d = /<path d="([^"]+)"/.exec(svg)![1]
      const m = /^M([-\d.e]+),\S+ C\S+ \S+ ([-\d.e]+),\S+ Q([-\d.e]+),\S+ ([-\d.e]+),\S+ C\S+ \S+ ([-\d.e]+),\S+ Q([-\d.e]+),/.exec(d)!.slice(1).map(Number)
      const curve = (a: number, c: number, b: number) => Array.from({ length: 101 }, (_, i) => { const t = i / 100; return a * (1 - t) ** 2 + 2 * c * t * (1 - t) + b * t * t })
      return { left: Math.min(...curve(m[4], m[5], m[0])), right: Math.max(...curve(m[1], m[2], m[3])) }
    }
    for (const w of [6, 30, 300]) for (let i = 0; i < 40; i++) {
      const seed = careSeed('hug-' + i, i % 3), first = i % 2 === 0, last = i % 3 === 0
      const hugged = careStroke(w, 22, CARE_INKS.sage, seed, first, last, true)
      // Nothing is drawn past the words, and each end's furthest point is at the fragment's own edge. (A fragment a few
      // pixels wide keeps a body: its ends are drawn within a fifth of it and the layer's cut does the rest.)
      if (w >= 30) {
        const { left, right } = reach(hugged)
        expect(left).toBeGreaterThanOrEqual(-1e-9); expect(left).toBeLessThan(0.01)
        expect(right).toBeLessThanOrEqual(w + 1e-9); expect(right).toBeGreaterThan(w - 0.01)
      }
      // The same stroke every time (a reload, a page turn, a resize back to the same width).
      expect(strip(careStroke(w, 22, CARE_INKS.sage, seed, first, last, true))).toBe(strip(hugged))
      // The switch-off reader's stroke is the one it has always drawn.
      expect(strip(careStroke(w, 22, CARE_INKS.sage, seed, first, last, false))).toBe(strip(careStroke(w, 22, CARE_INKS.sage, seed, first, last)))
      expect(strip(hugged)).not.toBe(strip(careStroke(w, 22, CARE_INKS.sage, seed, first, last)))
    }
    // The ends are drawn, not cut: each leans its own way, some forward, some back, and the two differ.
    const drawn = Array.from({ length: 60 }, (_, i) => ends(careStroke(300, 22, CARE_INKS.sky, careSeed('hug-' + i, 0), true, true, true)))
    expect(drawn.some(({ start }) => lean(start) > 0.5)).toBe(true)
    expect(drawn.some(({ start }) => lean(start) < -0.5)).toBe(true)
    expect(drawn.some(({ start, end }) => Math.abs(lean(start) - lean(end)) > 1)).toBe(true)
  })

  it('reserves the pressure curve and translucent fibre track for saved new-reader strokes', () => {
    const ink = { rgb: '206,156,58', a: 0.4 }
    const draw = (id: string, mode: boolean | 'saved') => strip(careStroke(270, 24, ink, careSeed(id, 0), true, true, mode))
    const selection = draw('one', true), saved = draw('one', 'saved')
    // A felt tip leans distinctly at both ends, kept within the word and capped on short fragments.
    for (const end of Object.values(ends(saved))) {
      expect(Math.abs(lean(end))).toBeGreaterThan(3)
      expect(end.every(x => x >= 0 && x <= 270)).toBe(true)
    }
    const short = careStroke(20, 24, ink, careSeed('one', 0), true, true, 'saved')
    for (const end of Object.values(ends(short))) expect(Math.abs(lean(end))).toBeLessThanOrEqual(3 + 1e-9)
    expect(saved).toContain('gradientTransform="matrix(')
    expect(selection).not.toContain('gradientTransform')
    const outline = (svg: string) => /<path d="([^"]+)"/.exec(svg)![1]
    expect(outline(saved)).not.toBe(outline(selection))
    expect(saved).toBe(draw('one', 'saved'))
    const wash = (svg: string) => [...svg.split('</linearGradient>')[0].matchAll(/stop-opacity="([^"]+)"/g)].map(m => Number(m[1]))
    expect(wash(draw('one', false))).toEqual(wash(selection))
    expect(Math.min(...wash(saved))).toBeLessThan(ink.a)
    expect(Math.max(...wash(saved))).toBe(Math.max(...wash(selection)))
    expect(wash(draw('two', 'saved'))).not.toEqual(wash(saved))
  })

  it('uses the ink it is given, with unique ids per stroke', () => {
    // Ids are unique per stroke the reader names (passage, highlight, fragment), not per call: the same stroke drawn
    // again is the same markup (1 Jan 2027, the 3D book's blink; see 'stroke ids' below).
    const one = careStroke(100, 22, CARE_INKS_NIGHT.sage, 7, true, false, false, 'p|hl-1|0'), two = careStroke(100, 22, CARE_INKS_NIGHT.sage, 7, true, false, false, 'p|hl-1|1')
    expect(one).toContain('stop-color="rgb(90,235,70)"')
    expect(one).toContain(`stop-opacity="${CARE_INKS_NIGHT.sage.a}"`)
    expect(/id="(tch[\w-]+)"/.exec(one)![1]).not.toBe(/id="(tch[\w-]+)"/.exec(two)![1])
  })

  it('keeps every Night ink readable: Night text on the band at 4.5:1 or better', () => {
    const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
    const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
    const paper = [0x17, 0x14, 0x11], text = lum([0xbd, 0xb3, 0xa7])
    for (const ink of Object.values(CARE_INKS_NIGHT)) {
      const rgb = ink.rgb.split(',').map(Number), band = rgb.map((c, i) => ink.a * c + (1 - ink.a) * paper[i])
      expect((text + 0.05) / (lum(band) + 0.05)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('places the band as the handoff does: 1.18 em, centred on the fragment, 0.04 em low', () => {
    const box = careStrokeBox({ left: 40, top: 10, bottom: 34, width: 120 }, 20)
    expect(box.left).toBe(32); expect(box.width).toBe(120)
    expect(box.height).toBeCloseTo(23.6, 9); expect(box.top).toBeCloseTo(22 - 11.8 - 2 + 0.8, 9)
  })
})

describe('stroke ids (the 3D book prints a page by its markup, 1 Jan 2027)', () => {
  it('draws the same stroke with the same markup every time, ids and all', () => {
    const draw = () => careStroke(300, 22, CARE_INKS.warm, careSeed('hl-1', 0), true, true, 'saved', 'passage|hl-1|0')
    expect(draw()).toBe(draw())
    const plain = () => careStroke(300, 22, CARE_INKS.warm, careSeed('hl-1', 0), true, true)
    expect(plain()).toBe(plain())
  })
  it('names each fragment and passage with an id of its own', () => {
    const idOf = (svg: string) => svg.match(/<filter id="([^"]+)"/)![1]
    const seed = careSeed('hl-1', 0)
    const ids = ['a|hl-1|0', 'a|hl-1|1', 'b|hl-1|0', 'a|hl-2|0'].map(key => idOf(careStroke(300, 22, CARE_INKS.warm, seed, true, true, true, key)))
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every(id => /^[A-Za-z][\w-]*$/.test(id))).toBe(true)
    expect(careStrokeId('a|hl-1|0')).toBe(ids[0])
  })
})
