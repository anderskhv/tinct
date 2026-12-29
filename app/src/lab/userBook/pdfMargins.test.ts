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
  it('are not the numbers a judgment gives its own paragraphs, which its text refers to', async () => {
    let n = 0
    const judged = Array.from({ length: 12 }, (_, k) => prose(k + 1).flatMap((item, i) => {
      const heads = (k % 4 === 0 ? [0, 6, 12, 18] : [0, 12]).includes(i)
      return heads ? [{ ...item, transform: [10, 0, 0, 10, 92, item.transform[5]] }, at(String(++n + 14), 540, item.transform[5])] : [item]
    }))
    const out = await text(judged)
    for (let value = 15; value < n + 15; value++) expect(out).toMatch(new RegExp(`\\b${value}\\b`))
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

describe('small faults of print', () => {
  const page = (lines: Item[][]) => text([lines.flat(), prose(2), prose(3)])
  const rest = prose(1).slice(3)
  it('a dash printed close to its words stays close over a line\'s end; one with room keeps its room', async () => {
    const out = await page([[at('ember and the storm that put out the lamps along the wall of the harbour town, all of humanity—', 72, 720)], [at('interfere as it may with the ships that lay beyond the bar until the morning, which was —', 72, 706)], [at('so they said — the longest that any of them could remember since the wall was built there.', 72, 692)], rest])
    expect(out).toContain('all of humanity—interfere')
    expect(out).toContain('which was — so they said')
  })
  it('a drop cap opens its own line, apart where it is a word of its own', async () => {
    const opened = (cap: string, first: string) => page([[at(cap, 72, 706, 28), at(first, 90, 720)], [at('the lamps burned on above the harbour and the men went down to their boats in the', 90, 706)], [at('dark, as they had done on every morning of that long and very bitter winter there', 72, 692)], rest])
    expect(await opened('C', 'all the keepers, said the clerk, and let them stand here by the door until')).toMatch(/^(?:The Harbour )?Call the keepers, said the clerk/)
    expect(await opened('I', 'burned the letters, said the clerk, and let them stand here by the door until')).toMatch(/^(?:The Harbour )?I burned the letters/)
  })
  it('raised letters after a figure stay on it', async () => {
    const line = at('ember the lamps were lit on the 10', 72, 720)
    expect(await page([[line, at('th', 72 + line.width, 724, 6), at('of the month, as the council had agreed.', 72 + line.width + 12, 720)], rest])).toContain('on the 10th of the month')
  })
  it('a Symbol font\'s letters are read, and a character no font names is left out', async () => {
    expect(await page([[at('ember the share \uF073 of oil that burns in a night is less than the clerk had thought\x18 it was', 72, 720)], rest]))
      .toContain('the share σ of oil that burns in a night is less than the clerk had thought it was')
  })
  it('a paragraph set in by less than an em is one', async () => {
    const out = await page([[at('ember the council sat until the evening bell had rung and then went down the stair and', 72, 720)], [at('home by the harbour wall, and that was the end of the matter for the year, they said.', 72, 706)], [at('In the spring the clerk took up the book again and read the whole account aloud to', 81, 692)], rest])
    expect(out).toMatch(/they said\. In the spring/)
    const pdf = { numPages: 1, getPage: async () => ({ view: [0, 0, 612, 792], getTextContent: async () => ({ items: [at('ember the council sat until the evening bell had rung and then went down the stair and', 72, 720), at('home by the harbour wall, and that was the end of the matter for the year, they said.', 72, 706), at('In the spring the clerk took up the book again and read the whole account aloud to', 81, 692), ...rest] }) }) }
    const edition = await convertPdf(pdf, { scan: { title: '', author: '', textPages: 1, entries: [], language: 'en' } })
    expect(edition!.chapters[0].paragraphs.some(paragraph => paragraph.startsWith('In the spring the clerk'))).toBe(true)
  })
})

describe('verse', () => {
  const POEM = ['The harbour lamps were lit at five', 'And burned above the sleeping town;', 'The keepers kept the flames alive', 'Till every sail had been let down,', 'And no one asked what oil had cost', 'Or which of all the ships was lost.']
  const paragraphs = async (pages: Item[][], rules?: number) => {
    const pdf = { numPages: pages.length, getPage: async (n: number) => ({ view: [0, 0, 612, 792], getTextContent: async () => ({ items: pages[n - 1] }) }) }
    return (await convertPdf(pdf, { scan: { title: '', author: '', textPages: pages.length, entries: [], language: 'en' }, ...(rules ? { rules } : {}) }))!.chapters.flatMap(chapter => chapter.paragraphs)
  }
  const poem = (y: number) => POEM.map((line, i) => at(line, 90, y - i * 14))
  it('keeps its lines, one stanza a paragraph, inside a page of prose', async () => {
    const items = [...prose(1).slice(0, 6), ...poem(610), ...poem(500), ...prose(1).slice(23)]
    const out = await paragraphs([items, prose(2)])
    expect(out.filter(paragraph => paragraph === POEM.join('\n'))).toHaveLength(2)
    expect((await paragraphs([items, prose(2)], 11)).join('')).not.toContain('\n')
  })
  it('is not made of prose whose lines happen to open on capitals', async () => {
    const lines = ['The council of the harbour, which had met above the chandlery since the first lamps of the town', 'Harbour were lit, was asked by the keepers of the lamps to say what oil might be bought for', 'Ember and Fjord, and the clerk of the council, whose name was Osprey, wrote to the merchants of', 'Larch and Juniper, who sold the best oil that was to be had along that coast in those years, and']
    expect((await paragraphs([[...lines.map((line, i) => at(line, 72, 720 - i * 14)), ...prose(1).slice(4)], prose(2)])).join('')).not.toContain('\n')
  })
  it('is not made of names, thanks or references, though their lines open on capitals', async () => {
    const lists = {
      broken: ['Ember, Fjord and Heron, and all the keepers of Larch and Osprey harbours, from the part-', 'Ners of the council, Norway; ASGC (Tai-', 'Wan), Juniper House and the Sedge Foundation, and the men of', 'Umber, Vetch and Willow, who gave their oil'],
      above: ['whose keepers wrote the letters that this account is made from, and we thank', 'Ember of the harbour, Fjord of the lamps and Heron', 'Larch of the council, Osprey and Plover', 'Quartz and Sedge, who read the letters', 'Umber and Vetch, who kept the accounts of'],
      dated: ['A. Ember, B. Fjord, and C. Heron, Harbour Lamps,', 'Oil Trade 12 (1998) 45;', 'D. Larch, E. Osprey, and F. Plover,', 'Lamp Keepers and Their Pay, 1204 (2003)', 'G. Quartz, H. Sedge, Letters 8 (2007)'],
    }
    for (const lines of Object.values(lists)) {
      const list = lines.map((line, i) => at(line, 72, 640 - i * 14))
      const out = await paragraphs([[...prose(1).slice(0, 4), ...list, ...prose(1).slice(12)], prose(2)])
      expect(out.join('')).not.toContain('\n')
    }
  })
  it('is known line by line in a play, whose prose runs on', async () => {
    const speech = (n: number) => [`Ember, the council sat until the ${WORDS[n]} bell had rung and then went down to the`, `Harbour wall where the ${WORDS[n]} keepers stood, and that was`, `the end of it for the ${WORDS[n]} year, as every one of them had said that it would be`]
    const sung = (n: number, y: number) => POEM.map((line, i) => at(line.replace(/\w+(?=\W*$)/, WORDS[(n * 6 + i) % 25]), 90, y - i * 14))
    const page = (n: number) => [...sung(n, 720), ...sung(n + 1, 620), ...speech(n).map((line, i) => at(line, 90, 520 - i * 14)), ...sung(n + 2, 460), ...sung(n + 3, 360)]
    const out = await paragraphs([page(0), page(4), page(8)])
    expect(out.filter(paragraph => paragraph.includes('\n')).flatMap(paragraph => paragraph.split('\n'))).toHaveLength(72)
    expect(out.filter(paragraph => paragraph.includes('\n')).join('\n')).not.toMatch(/council|keepers stood|the end of it/)
    expect(out.filter(paragraph => /to the Harbour wall where the \w+ keepers stood, and that was the end/.test(paragraph))).toHaveLength(3)
  })
})

