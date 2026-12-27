/** Footnote numbers and cut sentences in a PDF's Tinct text (converter 10, 27 Dec 2026). Made-up pages. */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import type { UserBookEdition } from './userEdition'
import { pdfReadingEdition } from './pdfReadingEdition'

const require = createRequire(import.meta.url)
const JS = fileURLToPath(new URL('../../../public/lab/addbook/js/', import.meta.url))
type Item = { str: string; transform: number[]; width: number; fontName: string; hasEOL?: boolean }
type Row = { text: string }
let textRows: (items: Item[], options?: { raise?: boolean }) => Row[]
let fromPages: (pages: unknown[], scan: unknown, letters?: null, asks?: null, rules?: number) => UserBookEdition | null
beforeAll(() => {
  require(JS + 'pdf-scan.js'); require(JS + 'pdf-text.js')
  const g = globalThis as unknown as { TinctPdfScan: { textRows: typeof textRows }; TinctPdfText: { fromPages: typeof fromPages } }
  textRows = g.TinctPdfScan.textRows; fromPages = g.TinctPdfText.fromPages
})
const at = (str: string, x: number, y: number, size = 12): Item => ({ str, transform: [size, 0, 0, size, x, y], width: str.length * size * .5, fontName: 'f' })

describe('raised numbers', () => {
  const line = (rise: number, size: number) => [at('lived in freedom,', 72, 700), at('12', 174, 700 + rise, size), at(' there were', 182, 700)]
  it('stay on their word, however far they are raised', () => {
    for (const [rise, size] of [[2, 7], [3, 7], [4, 8], [5, 8.5], [6, 7]]) expect(textRows(line(rise, size), { raise: true }).map(r => r.text)).toEqual(['lived in freedom,¹² there were'])
  })
  it('are left as before under earlier rules, and a number on the line is no note', () => {
    expect(textRows(line(5, 8)).map(r => r.text).join('|')).not.toMatch(/[¹²]/)
    expect(textRows([at('in the year ', 72, 700), at('1096', 144, 700), at(' men', 168, 700)], { raise: true })[0].text).toBe('in the year 1096 men')
  })
})

describe('a sentence cut before a capital', () => {
  const wide = 'The founders of the modern order asked what men owe to one another in a time of war and'
  const page = (rows: Item[][]) => [{ n: 1, x0: 0, y0: 0, w: 612, h: 792, rows: textRows(rows.flat(), { raise: true }) }]
  const lines = (second: string) => [
    [at(wide.replace('and', 'but'), 72, 700, 10)], [at('they answered with contracts rather than with creeds, and with trade rather than arms.', 72, 685, 10)],
    [at('Among those who thought so were many of the best known writers, the Scots Adam Smith and', 72, 670, 10)],
    [at(second, 72, 645, 10)], [at('who came to it from another side and in another century than the first of them had done.', 72, 630, 10)],
  ]
  const scan = { title: 'An Essay', author: '', textPages: 1, entries: [], language: 'en' }
  it('runs on ("Adam Smith and" | "Karl Marx"), and did not under the earlier rules', () => {
    const second = 'Karl Marx, who read him closely and quoted him often in the notebooks he kept in London,'
    const joined = (rules: number) => fromPages(page(lines(second)), scan, null, null, rules)!.chapters.flatMap(c => c.paragraphs).some(p => p.includes('Adam Smith and Karl Marx'))
    expect(joined(9)).toBe(false)
    expect(joined(10)).toBe(true)
  })
})

it('a PDF converted earlier shows its footnote numbers raised, with nothing moved', () => {
  const edition = { format: 'tinct-user-edition-v1', converter: 9, source: 'pdf', title: 't', author: '', language: 'en', droppedImages: 0,
    chapters: [{ number: 1, title: 'One', paragraphs: ['In freedom,1 there.', '* * *', 'And so on.2'] }] } as unknown as UserBookEdition
  const shown = pdfReadingEdition(edition)
  expect(shown.chapters[0].paragraphs).toEqual(['In freedom,¹ there.', '* * *', 'And so on.²'])
  expect(edition.chapters[0].paragraphs[0]).toBe('In freedom,1 there.')
})
