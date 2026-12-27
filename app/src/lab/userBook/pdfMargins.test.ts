/** Page numbers down the margin and hyphens at a line's end in a PDF's Tinct text (converter 12, 28 Dec 2026). Made-up pages. */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import type { UserBookEdition } from './userEdition'

const require = createRequire(import.meta.url)
const JS = fileURLToPath(new URL('../../../public/lab/addbook/js/', import.meta.url))
type Item = { str: string; transform: number[]; width: number; fontName: string }
let convertPdf: (pdf: unknown, options: { scan: unknown; rules?: number }) => Promise<UserBookEdition | null>
beforeAll(() => {
  require(JS + 'pdf-scan.js'); require(JS + 'pdf-text.js')
  convertPdf = (globalThis as unknown as { TinctPdfText: { convert: typeof convertPdf } }).TinctPdfText.convert
})
const at = (str: string, x: number, y: number, size = 10): Item => ({ str, transform: [size, 0, 0, size, x, y], width: str.length * size * 0.48, fontName: 'f' })
const LINES = [
  'the harbour kept its lamps alight through every month of the long winter, and the', 'men who tended them were paid by the town, whose council met above the chandlery',
  'on the first day of each quarter to hear what oil had cost and which of the lamps', 'had failed in the storms, for no ship would put in where the lights could not be',
]
const WORDS = 'amber basalt cedar dune ember fjord gorse heron inlet juniper kelp larch marram nettle osprey plover quartz reed sedge tern umber vetch willow yarrow zephyr'.split(' ')
const prose = (n: number) => Array.from({ length: 24 }, (_, i) => at(`${WORDS[(n * 5 + i) % 25]} ${LINES[(n + i) % 4]}`, 72, 720 - i * 14))
const text = async (pages: Item[][], rules?: number) => {
  const pdf = { numPages: pages.length, getPage: async (n: number) => ({ view: [0, 0, 612, 792], getTextContent: async () => ({ items: pages[n - 1] }) }) }
  const edition = await convertPdf(pdf, { scan: { title: 'The Harbour', author: '', textPages: pages.length, entries: [], language: 'en' }, ...(rules ? { rules } : {}) })
  return edition!.chapters.flatMap(chapter => chapter.paragraphs).join(' ')
}

describe('the page numbers of the book an edition was set from', () => {
  /** Page n of 12: a stroke in its tenth line where the old page began, that page's number in the margin. */
  const numbered = (value: (n: number) => number) => Array.from({ length: 12 }, (_, k) => {
    const items = prose(k + 1), y = 720 - 10 * 14
    items[10] = at('the lamps numbered 7 in all, and', 72, y)
    return [...items, at('|', 232, y), at(`they burned until ${WORDS[k]} came.`, 240, y), at(String(value(k + 1)), 520, y)]
  })
  it('leave the sentence they stand beside, with their stroke; its own numbers stay', async () => {
    const out = await text(numbered(n => n + 20))
    expect(out.match(/the lamps numbered 7 in all, and they burned until \w+ came\. /g)).toHaveLength(12)
    expect(out).not.toMatch(/\||\b(?:2[1-9]|3[0-2])\b/)
  })
  it('are only figures that count up through the book', async () => {
    expect(await text(numbered(n => n * n * 3 % 97))).toMatch(/ came\. 27 /)
  })
  it('stay where an older conversion had them', async () => {
    expect(await text(numbered(n => n + 20), 11)).toMatch(/and \| they burned until ember came\. 25 /)
  })
})

describe('a word broken at a line\'s end', () => {
  const broken = (rest: string[]) => {
    const items = prose(1)
    rest.forEach((line, i) => { items[2 + i] = at(line, 72, 720 - (2 + i) * 14) })
    return text([items, prose(2), prose(3)])
  }
  it('is whole again, though other words begin with the same letters and a hyphen', async () => {
    const out = await broken(['they would re-examine the oil and re-state the cost, and had no re-', 'lation to the town; the clerk said the re-', 'examination was the third of its kind in all the years that he had sat there and', 'seen no end to it'])
    expect(out).toContain('no relation to the town')
    expect(out).toContain('re-examine the oil')
  })
  it('keeps a hyphen the book gives it', async () => {
    const out = await broken(['a self-made man and a self-taught one, and the clerk was self-', 'effacing; a half-lit room, a well-made door, and one well-', 'made table; and the anti-slavery men sat by the anti-corn men and the anti-', 'council men, for the council had not', 'heard them'])
    expect(out).toContain('was self-effacing')
    expect(out).toContain('one well-made table')
    expect(out).toContain('the anti-council men')
  })
  it('keeps the hyphen of a web address', async () => {
    expect(await broken(['the accounts are kept at https://harbour.example/2012/oil-', 'prices and may be read there by anyone who asks the clerk for them']))
      .toContain('https://harbour.example/2012/oil-prices')
  })
})
