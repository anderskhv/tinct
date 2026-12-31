/**
 * Converter 12 (31 Dec 2026): four faults the PDF fidelity corpus found in books that open as Tinct text
 * (docs/pdf-conversion-fidelity-2026-12-31.md, classes 5, 11, 12 and 13). Each is shown on made-up pages read by the
 * pdf-scan.js and pdf-text.js Add a book ships, and each again under rules 11: a book converted before keeps its words,
 * chapters and places.
 */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import type { UserBookEdition } from './userEdition'
import { PDF_TEXT_CONVERTER } from './userEdition'

const require = createRequire(import.meta.url)
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))

interface Item { str: string; transform: number[]; width: number; fontName: string; hasEOL: boolean }
interface Row { y: number; size: number; text: string }
interface Page { n: number; x0: number; y0: number; w: number; h: number; rows: Row[] }
interface Scan { title: string; author: string; textPages: number; entries: unknown[]; language: string }
let textRows: (items: Item[], options?: { raise?: boolean; shear?: boolean }) => Row[]
let furniture: (pages: Page[], title?: string, options?: { runs?: boolean }) => (p: Page, r: Row) => boolean
let fromPages: (pages: Page[], scan: Scan, letters?: null, asks?: null, rules?: number) => UserBookEdition | null

beforeAll(() => {
  require(ROOT + 'app/public/lab/addbook/js/pdf-scan.js')
  require(ROOT + 'app/public/lab/addbook/js/pdf-text.js')
  const g = globalThis as unknown as { TinctPdfScan: { textRows: typeof textRows; furniture: typeof furniture }; TinctPdfText: { fromPages: typeof fromPages; PDF_TEXT_CONVERTER: number } }
  textRows = g.TinctPdfScan.textRows
  furniture = g.TinctPdfScan.furniture
  fromPages = g.TinctPdfText.fromPages
  expect(g.TinctPdfText.PDF_TEXT_CONVERTER).toBe(PDF_TEXT_CONVERTER)
})

const W = 432, H = 648, SIZE = 11, LEAD = 15
// A line of the page: its text set from the margin across the measure (a full line), in upright roman by default.
const item = (str: string, y: number, { x = 36, width = 360, transform }: { x?: number; width?: number; transform?: number[] } = {}): Item =>
  ({ str, transform: transform ?? [SIZE, 0, 0, SIZE, x, y], width, fontName: 'f1', hasEOL: true })
// A page of lines from the top; `at` sets a line at a height of its own.
function page(n: number, lines: Array<string | { text: string; at: number }>, options: { shear?: boolean; rules?: number } = {}): Page {
  let y = H - 60
  const items = lines.map(line => {
    if (typeof line !== 'string') return item(line.text, line.at)
    const made = item(line, y)
    y -= LEAD
    return made
  })
  return { n, x0: 0, y0: 0, w: W, h: H, rows: textRows(items, { raise: true, shear: options.shear ?? (options.rules ?? PDF_TEXT_CONVERTER) >= 12 }) }
}
const scan = (pages: number): Scan => ({ title: 'A Made-up Book', author: 'Ann Example', textPages: pages, entries: [], language: 'en' })
const textOf = (edition: UserBookEdition | null) => edition!.chapters.flatMap(chapter => chapter.paragraphs).join('\n')
// Running prose so the book has words of its own and full lines, page after page.
const PROSE = [
  'The house stood at the end of the lane where the north road met the west road,',
  'and every morning the baker brought bread to the door before the bells began;',
  'the children ran down to the river to watch the boats come in with the tide,',
  'and the old dog followed them as far as the gate and then lay down to sleep.',
]

describe('converter 12: a browser\'s line-end hyphen (U+2010)', () => {
  const lines = [
    ...PROSE,
    'It was a matter of pub‐',
    'lic record that the home‐',
    'made jam was sold in the market, the home-made bread too, and in‐',
    'formation about both was printed for the whole town to read at leisure.',
  ]

  it('joins a word the browser broke, and keeps a compound the book prints inside a line too', () => {
    const text = textOf(fromPages([page(1, lines)], scan(1)))
    expect(text).toContain('a matter of public record that the home‐made jam')
    expect(text).toContain('and information about both')
    expect(text).not.toMatch(/\p{L}‐ \p{L}/u)
  })

  it('a compound\'s own halves being words does not keep the hyphen ("ex‐" | "plained", "con‐" | "sent")', () => {
    const text = textOf(fromPages([page(1, [...PROSE, 'and so it was ex‐', 'plained to them, with their con‐', 'sent, by the baker himself at the gate.'])], scan(1)))
    expect(text).toContain('so it was explained to them, with their consent, by the baker')
  })

  it('under rules 11 (a book converted before) the hyphen stays as it was, with a space after it', () => {
    const text = textOf(fromPages([page(1, lines, { rules: 11 })], scan(1), null, null, 11))
    expect(text).toContain('a matter of pub‐ lic record that the home‐ made jam')
  })
})

describe('converter 12: a line set in synthetic italic (pdf-scan.js textRows `shear`)', () => {
  const slanted = [SIZE, 0, SIZE * 0.25, SIZE, 36, 400]
  const turned = [0, SIZE, -SIZE, 0, 20, 300]
  const items = [item('Is the satirist of', 415), item('Vanity Fair admired in high places? I cannot tell;', 400, { transform: slanted }), item('but I think if some of those', 385), item('arXiv:2301.00001v1', 300, { transform: turned })]

  it('is text at its upright size; turned text is still left out', () => {
    const rows = textRows(items, { shear: true })
    expect(rows.map(r => r.text)).toEqual(['Is the satirist of', 'Vanity Fair admired in high places? I cannot tell;', 'but I think if some of those'])
    expect(rows[1].size).toBe(SIZE)
  })

  it('runs on in its paragraph in the Tinct text', () => {
    // The page, its one line drawn slanted.
    const sheared = (rules: number): Page => {
      let y = H - 60
      const list = [...PROSE, 'mien as dauntless and as daring. Is the satirist of', 'Vanity Fair admired in high places? I cannot tell;', 'but I think if some of those amongst whom he hurls'].map(text => {
        const made = item(text, y, text.startsWith('Vanity') ? { transform: [SIZE, 0, SIZE * 0.25, SIZE, 36, y] } : {})
        y -= LEAD
        return made
      })
      return { n: 1, x0: 0, y0: 0, w: W, h: H, rows: textRows(list, { raise: true, shear: rules >= 12 }) }
    }
    expect(textOf(fromPages([sheared(12)], scan(1)))).toContain('Is the satirist of Vanity Fair admired in high places? I cannot tell; but I think')
    // Rules 11 (and the scan, which reads rows without `shear`): left out as before.
    expect(textOf(fromPages([sheared(11)], scan(1), null, null, 11))).toContain('Is the satirist of but I think')
    expect(textRows(items).map(r => r.text)).not.toContain('Vanity Fair admired in high places? I cannot tell;')
  })
})

describe('converter 12: a line repeated inside the page, but not from page to page (pdf-scan.js furniture `runs`)', () => {
  // Twelve pages; a letter opens on pages 2, 6 and 7, its heading at one height inside the page each time.
  const HEADING = 'To Mrs. Saville, England.'
  const HEAD = 'A Made-up Book, Second Part'
  const at = H * 0.8
  const pages = (rules: number) => Array.from({ length: 12 }, (_, i) => {
    const n = i + 1
    const lines: Array<string | { text: string; at: number }> = [...PROSE, ...PROSE].map((line, j) => `${line.slice(0, -1)} (${n}.${j}),`)
    if ([2, 6, 7].includes(n)) lines.unshift({ text: HEADING, at })
    // A running head set inside the page (below its top tenth) on pages 9 to 12, one after another.
    if (n >= 9) lines.unshift({ text: HEAD, at: H - 60 - LEAD * 1.5 })
    return page(n, lines, { rules })
  })

  it('is text: a letter\'s heading at the head of each letter', () => {
    const doc = pages(12)
    const isFurniture = furniture(doc, '', { runs: true })
    for (const n of [2, 6, 7]) expect(isFurniture(doc[n - 1], doc[n - 1].rows.find(r => r.text === HEADING)!)).toBe(false)
    expect(textOf(fromPages(doc, scan(12))).split(HEADING).length - 1).toBe(3)
  })

  it('a head inside the page on pages one after another is still a running head', () => {
    const doc = pages(12)
    const isFurniture = furniture(doc, '', { runs: true })
    for (const n of [9, 10, 11, 12]) expect(isFurniture(doc[n - 1], doc[n - 1].rows.find(r => r.text === HEAD)!)).toBe(true)
    expect(textOf(fromPages(doc, scan(12)))).not.toContain(HEAD)
  })

  it('without `runs` (rules 11, and the scan) the heading is furniture as before', () => {
    const doc = pages(11)
    const isFurniture = furniture(doc, '')
    expect(isFurniture(doc[1], doc[1].rows.find(r => r.text === HEADING)!)).toBe(true)
    expect(textOf(fromPages(doc, scan(12), null, null, 11))).not.toContain(HEADING)
  })
})

describe('converter 12: a word in capitals broken at a line\'s end (a court\'s small capitals)', () => {
  const lines = [
    ...PROSE,
    'The Court held for the petitioners, and the opinion was filed by SO-',
    'TOMAYOR, J., with a statement on the NORTH-WEST boundary and on the NORTH-',
    'WEST line, which the justices read together with the record below.',
  ]

  it('joins a name the patterns break there, and keeps a compound in capitals without a space', () => {
    const text = textOf(fromPages([page(1, lines)], scan(1)))
    expect(text).toContain('filed by SOTOMAYOR, J., with')
    expect(text).toContain('and on the NORTH-WEST line')
  })

  it('under rules 11 both stay split', () => {
    const text = textOf(fromPages([page(1, lines, { rules: 11 })], scan(1), null, null, 11))
    expect(text).toContain('filed by SO- TOMAYOR, J., with')
    expect(text).toContain('and on the NORTH- WEST line')
  })
})
