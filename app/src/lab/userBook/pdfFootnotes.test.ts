/** Footnotes, small type and misread note numbers in a PDF's Tinct text (converter 11, 28 Dec 2026). Made-up pages. */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import type { UserBookEdition } from './userEdition'

const require = createRequire(import.meta.url)
const JS = fileURLToPath(new URL('../../../public/lab/addbook/js/', import.meta.url))
type Item = { str: string; transform: number[]; width: number; fontName: string; hasEOL?: boolean }
type Page = { n: number; x0: number; y0: number; w: number; h: number; rows: unknown[] }
let textRows: (items: Item[], options?: { raise?: boolean; marks?: boolean }) => Array<{ text: string }>
let fromPages: (pages: unknown[], scan: unknown, letters?: null, asks?: null, rules?: number) => UserBookEdition | null
beforeAll(() => {
  require(JS + 'pdf-scan.js'); require(JS + 'pdf-text.js')
  const g = globalThis as unknown as { TinctPdfScan: { textRows: typeof textRows }; TinctPdfText: { fromPages: typeof fromPages } }
  textRows = g.TinctPdfScan.textRows; fromPages = g.TinctPdfText.fromPages
})

const at = (str: string, x: number, y: number, size = 10, fontName = 'f'): Item => ({ str, transform: [size, 0, 0, size, x, y], width: str.length * size * 0.48, fontName })
const PROSE = [
  'the harbour kept its lamps alight through every month of the long winter, and the men who', 'tended them were paid by the town, whose council met above the chandlery on the first day of',
  'each quarter to hear what oil had cost and which of the lamps had failed in the storms, for', 'no ship would put in where the lights could not be trusted, and no merchant would insure one',
  'that did; so the accounts were read aloud, and disputed, and at last agreed by a show of hands', 'before the members went down to supper in the room below them and spoke of something else',
]
const WORDS = 'amber basalt cedar dune ember fjord gorse heron inlet juniper kelp larch marram nettle osprey plover quartz reed sedge tern umber vetch willow yarrow zephyr'.split(' ')
/** `lines` lines of running text from the top of the page, ending a sentence on the last. */
const prose = (lines: number, start = 0) => Array.from({ length: lines }, (_, i) => `${WORDS[(start * 7 + i) % WORDS.length]} ${WORDS[(start + i * 3) % WORDS.length]} ${PROSE[(start + i) % PROSE.length]}` + (i === lines - 1 ? '.' : ''))
const column = (texts: string[], top: number, size = 10, pitch = size * 1.3) => texts.map((t, i) => at(t, 72, top - i * pitch, size))
const page = (n: number, items: Item[]): Page => ({ n, x0: 0, y0: 0, w: 612, h: 792, rows: textRows(items, { raise: true, marks: true }) })
const scan = (textPages: number, entries: unknown[] = []) => ({ title: 'The Harbour', author: '', textPages, entries, language: 'en' })
const convert = (pages: Page[], rules = 11, entries: unknown[] = []) => fromPages(pages, scan(pages.length, entries), null, null, rules)!
const bodyOf = (e: UserBookEdition) => e.chapters.flatMap(c => c.paragraphs.slice(0, (c as { notes?: number }).notes ?? Infinity))
const notesOf = (e: UserBookEdition) => e.chapters.flatMap(c => { const n = (c as { notes?: number }).notes; return n === undefined ? [] : c.paragraphs.slice(n + 1) })
/** A line of text with a raised number after it. */
const marked = (text: string, number: string, y: number) => { const line = at(text, 72, y); return [line, at(number, 72 + line.width, y + 3.5, 6)] }

describe('footnotes at the foot of a page', () => {
  const note = (number: string, text: string, y: number) => [at(number, 72, y, 8), at(text, 84, y, 8)]
  const first = [
    ...column(prose(20), 720), ...marked('and the lamps were lit.', '1', 460),
    ...note('1', 'Minutes of the council, the second book, where the cost of oil is entered for each quarter', 400),
    ...Array.from({ length: 24 }, (_, i) => at(`of the year and the names of the keepers are given in full, page ${i + 3},`, 84, 390 - i * 10, 8)),
  ]
  const second = [
    ...column(prose(20, 2), 720), ...marked('and nobody asked again.', '2', 460),
    at('which the clerk copied out fair in the spring.', 84, 130, 8), ...note('2', 'The same, page 40.', 120),
  ]
  it('are found however high they reach, and a note running over the page is one note', () => {
    const edition = convert([page(1, first), page(2, second)])
    expect(notesOf(edition)).toHaveLength(2)
    expect(notesOf(edition)[0]).toMatch(/^1 Minutes of the council.*copied out fair in the spring\.$/)
    expect(notesOf(edition)[1]).toBe('2 The same, page 40.')
    expect(bodyOf(edition).join(' ')).not.toMatch(/Minutes|copied out fair|The same, page/)
    expect(bodyOf(edition).join(' ')).toMatch(/lamps were lit\.¹.*nobody asked again\.²/)
  })
  it('keep a line that opens with a year or a sum inside its note', () => {
    const items = [...column(prose(20), 720), ...marked('and the lamps were lit.', '1', 460),
      ...note('1', 'The council sat twice in the spring, and the clerk noted that of the lamps then burning', 140), at('24 were new and the rest had been mended in the autumn before.', 84, 130, 8)]
    expect(notesOf(convert([page(1, items)]))).toEqual(['1 The council sat twice in the spring, and the clerk noted that of the lamps then burning 24 were new and the rest had been mended in the autumn before.'])
  })
  it('never opens with a part of a number', () => {
    const small = ['54, pp. 1011 to 1017, where the clerk gives the cost of oil in every quarter of the year', '10, 000 lamps less than the year before, and the keepers were paid from what was left over', '10-lamp stands were set along the mole before the winter, as the council had asked them to']
    for (const text of small) {
      const items = [...column(prose(20), 720), ...marked('and the lamps were lit.', '1', 460), ...marked('and so it stayed.', '5', 447), ...note('1', 'Minutes of the council, the second book, the cost of oil.', 150), at(text, 84, 140, 8)]
      expect(notesOf(convert([page(1, items)]))).toEqual([`1 Minutes of the council, the second book, the cost of oil. ${text}`])
    }
  })
  it('at the foot of page after page of a scan are no running foot, nor is the line set there on another page', () => {
    const pages = Array.from({ length: 12 }, (_, k) => {
      const foot = k === 6 ? [at("' For the name is given only to a lamp whose keepers", 84, 66, 8), at('belong to a circle of the older men.', 72, 56, 8)]
        : [at('* The clerk of the harbour kept two books, one for oil and one for wages, and in', 84, 76, 8), at(`the ${WORDS[k]} year he lost the second of them.`, 72, 66, 8), at(k % 2 ? `' Ibid., p. ${130 + k}.` : `* Minutes of the council, ${WORDS[k]} and ${WORDS[k + 1]}.`, 84, 56, 8)]
      return page(k + 1, [...column(prose(30, k), 720), ...foot])
    }).map(p => ({ ...p, rows: p.rows.map(row => ({ ...row as object, ocr: true })) }))
    const notes = notesOf(convert(pages)).join(' | ')
    expect(notes).toContain('whose keepers belong to a circle of the older men.')
    expect(notes.match(/Ibid/g)).toHaveLength(6)
    expect(notesOf(convert(pages, 10)).join(' ')).not.toContain('circle of the older men')
  })
  const small = (texts: string[], top: number, x = 72) => texts.map((text, i) => at(text, x, top - i * 10, 8))
  const rest = (n: number) => page(n, column(prose(40, n), 720))
  const council = 'Minutes of the council, the second book.'
  const noted = (n: number) => page(n, [...column(prose(30, n), 720), ...marked('and the lamps were lit.', '1', 325), ...note('1', council, 60)])
  it('take no abstract, exercises, axis numbers or later paragraph with them', () => {
    const named = (name: string, number: string, x: number) => { const item = at(name, x, 670); return [item, at(number, x + item.width, 673.5, 6)] }
    const title = [at('Lamps of the outer harbour in winter', 150, 700, 16), ...named('A. Keeper', '1', 200), ...named('B. Warden', '2', 300),
      at('1', 150, 653, 5), at('Department of Lamps, Harbour University', 156, 650, 8), at('2', 150, 641, 5), at('School of Oil, Southern College', 156, 638, 8), ...small(prose(12), 620, 90)]
    expect(notesOf(convert([page(1, title), rest(2), rest(3)]))).toEqual([])
    const exercises = page(1, [...column(prose(18), 720), ...small(['1. Show that the lamps burn as long as the oil lasts, and say what it cost.', '2. Find the cost of oil for a quarter when two of the lamps have failed.', '3. How many men are needed to tend them, if each may sleep?'], 440)])
    expect(notesOf(convert([exercises, noted(2), rest(3)]))).toEqual([`1 ${council}`])
    expect(notesOf(convert([exercises, rest(2), rest(3)]))).toEqual([])
    expect(bodyOf(convert([exercises, noted(2), rest(3)])).join(' ')).toMatch(/1\. Show that.*2\. Find the cost.*3\. How many men/)
    const axis = page(1, [...column(prose(18), 720), ...marked('and the lamps were lit.', '1', 480), ...small(['1.0 0.9 0.8 0.7 0.6 0.5', 'the price of oil in every quarter of the year as the clerk has entered it'], 160)])
    expect(notesOf(convert([axis, noted(2), rest(3)]))).toEqual([`1 ${council}`])
    const later = page(1, [...column(prose(10), 720), ...marked('and the lamps were lit.', '1', 580), ...note('1', council, 560), ...small(prose(30, 4), 500)])
    expect(notesOf(convert([later, rest(2), rest(3)]))).toEqual([`1 ${council}`])
  })
  it('that ended run on over the page at its foot, and take no quotation there', () => {
    const first = page(1, [...column(prose(30), 720), ...marked('and the lamps were lit.', '1', 325), ...note('1', council, 60)])
    const next = (lines: Item[]) => notesOf(convert([first, page(2, [...column(prose(30, 2), 720), ...lines]), rest(3)]))
    const said = ['The clerk copied them out fair in the spring, when the ships had come and there was time for it,', 'and gave them to the town.']
    expect(next(small(said, 70))).toEqual([`1 ${council} ${said.join(' ')}`])
    expect(next(small(said, 300))).toEqual([`1 ${council}`])
    expect(next(small(said, 70, 96))).toEqual([`1 ${council}`])
  })
})

describe('text of its own size', () => {
  it('stays on a page set small throughout', () => {
    const pages = [page(1, column(prose(40), 720)), page(2, column(prose(40, 1), 720)), page(3, column(prose(60, 2), 720, 7))]
    const words = (rules: number) => bodyOf(convert(pages, rules)).join(' ').split(/\s+/).length
    expect(words(10)).toBeLessThan(words(11) * 0.8)
  })
  it('is no caption when its sentence opens with a figure\'s name', () => {
    const items = [...column(prose(12), 720), at('Figure 1 shows how the price of oil rose in the years when the harbour was rebuilt, and', 72, 540), ...column(prose(12), 527)]
    expect(bodyOf(convert([page(1, items)], 10)).join(' ')).not.toContain('Figure 1 shows')
    expect(bodyOf(convert([page(1, items)])).join(' ')).toContain('Figure 1 shows how the price of oil rose')
  })
})

describe('note numbers a scan misreads', () => {
  const ocr = (marks: string[]) => marks.map((mark, k) => {
    const rows = [...prose(5, k), `${PROSE[k % PROSE.length].slice(0, 60)} and so to the end${mark}`]
    return page(k + 1, column(rows, 720))
  })
  const last = (marks: string[]) => bodyOf(convert(ocr(marks))).join(' ').match(/to the end\S*/g)
  it('are set from the marks and their order', () => {
    expect(last(['.1', '.2', '.3', '.4', '.5', '.6', '.7', '.8', '.9', '.!°', '.!!', '.!?', '.”!3', '.14'])).toEqual(
      ['to the end.¹', 'to the end.²', 'to the end.³', 'to the end.⁴', 'to the end.⁵', 'to the end.⁶', 'to the end.⁷', 'to the end.⁸', 'to the end.⁹', 'to the end.¹⁰', 'to the end.¹¹', 'to the end.¹²', 'to the end.”¹³', 'to the end.¹⁴'])
  })
  it('do not take the last word of a paragraph with them when it stands alone on its line', () => {
    const pages = Array.from({ length: 12 }, (_, k) => page(k + 1, column([...prose(5, k), `${PROSE[k % PROSE.length].slice(0, 60)} and so to the`, k === 4 ? 'deputies.\u201d!5' : k === 7 ? 'watchman.>' : `end of it.${k + 1}`, 'S33 t) VS>fyl', ...prose(4, k + 1)], 720))).map(item => ({ ...item, rows: item.rows.map(row => ({ ...row as object, ocr: true })) }))
    const text = (rules: number) => bodyOf(convert(pages, rules)).join(' ')
    expect([/deputies/, /watchman/].map(word => word.test(text(11)))).toEqual([true, true])
    expect(text(11)).not.toContain('VS>fyl')
    expect(/deputies/.test(text(10))).toBe(false)
  })
  it('stay as they were read where two numbers fit', () => {
    const out = last(['.1', '.?', '.4', '.5', '.6', '.7', '.8', '.9', '.10', '.11', '.12'])!
    expect(out.slice(0, 3)).toEqual(['to the end.¹', 'to the end.?', 'to the end.⁴'])
  })
  it('are left alone in a text with few of them, and an exclamation is no note', () => {
    expect(last(['!', '.®', '!”', '?', '.', '!'])!.join('')).not.toMatch(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/)
  })
})
