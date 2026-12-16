import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  FACES, FONT_DIR, GROUND_KIND, LAYOUTS, MIN_CONTRAST, PAINTING_STYLE, PALETTE,
  approvedPlan, colours, contrast, fixInk, hexToRgb, hsvToRgb, layoutHtml, rgbToHex, rgbToHsv, titleContrast, titleHtml,
} from '../scripts/lib/cover-design.mjs'

// The cover system approved on 30 Nov 2026, as scripts/make-book-cover.mjs makes new covers with it.
const script = readFileSync(resolve(__dirname, '../scripts/make-book-cover.mjs'), 'utf8')
const lib = readFileSync(resolve(__dirname, '../scripts/lib/cover-design.mjs'), 'utf8')
const fonts = JSON.parse(readFileSync(resolve(FONT_DIR, 'fonts.json'), 'utf8')) as { faces: Array<{ family: string; weight: number; style: string; file: string; licence: string; licenceFile: string }> }
const plan = approvedPlan().covers as Array<{ id: string; layout: string; face: string; ground: string | null; ink: string; contrast: number; shelf?: string }>

describe('make-book-cover: the approved cover system', () => {
  it('knows the six layouts and drops the old dark still-life style note', () => {
    expect([...LAYOUTS]).toEqual(['band', 'arch', 'round', 'full', 'panel', 'plate'])
    for (const layout of LAYOUTS) {
      const html = layoutHtml(layout, { title: 'The Odyssey', author: 'Homer', face: FACES.CZ, ink: '#222222', ground: '#f1e9d4', ground2: '#90897f', tint: [20, 20, 20] }, 'file:///painting.jpg')
      expect(html, layout).toContain('id="tt"')
      expect(html, layout).toContain("font-family:'Cinzel'")
      expect(html, layout).toContain('Homer')
    }
    for (const source of [script, lib]) {
      expect(source).not.toMatch(/one quiet symbolic subject|centred low|Dark, painterly, cinematic still life/)
    }
    expect(PAINTING_STYLE).toContain('Absolutely no text')
  })

  it('bundles every title face and the author face locally, each with its OFL licence; nothing comes from Google', () => {
    const families = new Set([...Object.values(FACES).map(face => face[0]), 'EB Garamond'])
    for (const family of families) {
      const files = fonts.faces.filter(face => face.family === family)
      expect(files.length, family).toBeGreaterThan(0)
      for (const face of files) {
        expect(existsSync(resolve(FONT_DIR, face.file)), face.file).toBe(true)
        expect(face.licence).toBe('SIL Open Font License 1.1')
        expect(readFileSync(resolve(FONT_DIR, face.licenceFile), 'utf8')).toContain('SIL OPEN FONT LICENSE Version 1.1')
      }
    }
    for (const [code, [family, weight, style]] of Object.entries(FACES)) {
      expect(fonts.faces.some(face => face.family === family && face.weight === weight && face.style === style), code).toBe(true)
    }
    for (const source of [script, lib]) expect(source).not.toMatch(/fonts\.googleapis|fonts\.gstatic/)
  })

  it('takes ground and ink from the palette exactly as the approved covers did (build_plan.py)', () => {
    // An ink is the ground's own hue taken to 7:1: every library band, arch, plate and panel cover's ink follows from
    // its ground. (The nine children's covers came first, with grounds and inks chosen by hand.)
    for (const row of plan.filter(cover => cover.ground && !cover.shelf)) expect([...PALETTE.band, ...PALETTE.paper, ...PALETTE.cloth], row.id).toContain(row.ground)
    let checked = 0
    for (const row of plan.filter(cover => !cover.shelf && ['band', 'arch', 'plate', 'panel'].includes(cover.layout))) {
      const kind = GROUND_KIND[row.layout as keyof typeof GROUND_KIND]!
      expect(PALETTE[kind], row.id).toContain(row.ground)
      const ground = hexToRgb(row.ground!)
      const [hue] = rgbToHsv(ground)
      const start = row.layout === 'band' ? hsvToRgb(hue, 0.8, 0.3) : hsvToRgb(hue, 0.75, 0.4)
      expect(rgbToHex(fixInk(start, ground, -0.04)), row.id).toBe(row.ink)
      checked++
    }
    expect(checked).toBeGreaterThan(70)
    // A round cover's ground is a cloth; a full cover has none (its shade is the painting's dark).
    for (const row of plan.filter(cover => cover.layout === 'round')) expect(PALETTE.cloth, row.id).toContain(row.ground)
    for (const row of plan.filter(cover => cover.layout === 'full')) expect(row.ground, row.id).toBeNull()
    // The ground nearest the painting's accent hue, skipping the neighbours' grounds.
    const red = rgbToHsv([200, 60, 40])[0]
    expect(rgbToHex(colours('band', { accentHue: red }).ground!)).toBe('#d9714f')
    expect(rgbToHex(colours('band', { accentHue: red, avoid: ['#d9714f'] }).ground!)).not.toBe('#d9714f')
  })

  it('refuses a title under 4.5:1 against its ground, or against the brightest 2% behind it on a full cover', () => {
    expect(MIN_CONTRAST).toBe(4.5)
    expect(script).toMatch(/if \(ratio < MIN_CONTRAST\)/)
    expect(titleContrast([0x5c, 0x49, 0x17], { ground: hexToRgb('#f1e9d4') })).toBeGreaterThan(7)
    expect(titleContrast([0xa0, 0x9a, 0x90], { ground: hexToRgb('#f3e1d6') })).toBeLessThan(MIN_CONTRAST)
    // Behind a full cover's title: 97% deep shade and 3% bright sky. The bright 2% decides, not the average.
    const behind: number[] = []
    for (let i = 0; i < 1000; i++) behind.push(...(i < 970 ? [20, 18, 16] : [250, 245, 235]))
    const pale = hexToRgb('#f7bd99')
    expect(contrast(pale, [20, 18, 16])).toBeGreaterThan(9)
    expect(titleContrast(pale, { behind: Uint8Array.from(behind) })).toBeLessThan(MIN_CONTRAST)
    // Every approved cover cleared the floor.
    expect(plan).toHaveLength(123)
    for (const row of plan) {
      expect(row.contrast, row.id).toBeGreaterThanOrEqual(MIN_CONTRAST)
      expect(LAYOUTS, row.id).toContain(row.layout)
      expect(Object.keys(FACES), row.id).toContain(row.face)
    }
  })

  it('auto-fits the title in its box, breaking only where asked, and renders at twice the 540×810 cover', () => {
    expect(script).toMatch(/let s = t\.style\.textTransform === 'uppercase' \? 50 : 66/)
    expect(script).toMatch(/deviceScaleFactor: 2/)
    expect(titleHtml('Treasure|Island')).toBe('Treasure<br>Island')
    expect(titleHtml('Henry IV, Part 1')).toBe('Henry IV, Part 1')
    expect(titleHtml('A & B <i>')).toBe('A &amp; B &lt;i&gt;')
  })
})
