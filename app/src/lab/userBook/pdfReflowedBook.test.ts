/**
 * Converter 11 (30 Dec 2026): a text PDF reflowed from a printed book, as an e-book's PDF often is. Its text layer keeps
 * the print's hyphens inside the new lines ("lit-erary"), its contents lists "Part One" and "Chapter 1" without page
 * numbers, and a dedication stands on a page of its own before the first chapter. The PDFs are made here
 * (addbooks/web/test/make-pdf.mjs) with made-up text, and converted with the pdf.js, scan and converter Add a book
 * ships (its English hyphenation patterns included: pdf-text.js enBreaks), as on a device.
 */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import type { UserBookEdition } from './userEdition'
import { PDF_TEXT_CONVERTER, usableUserEdition } from './userEdition'
import { registerUserBook } from './userBookSource'
import { bookOpening, chapterDividers, resetParagraphStyles } from '../labParagraphStyle'

const require = createRequire(import.meta.url)
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const VENDOR = ROOT + 'app/public/lab/addbook/vendor/pdfjs/'

interface Doc { numPages: number; destroy: () => Promise<void> }
interface Scan { title: string; language: string; textPages: number; entries: Array<{ label: string; page: number }> }
type WordBreaks = (word: string) => number[]
interface Stale { on: boolean; found: number; stale: number; fix: (text: string) => string }
interface PdfTextApi {
  PDF_TEXT_CONVERTER: number
  convert: (pdf: Doc, options: { scan: Scan; rules?: number }) => Promise<UserBookEdition | null>
  staleHyphens: (texts: string[], breaks?: WordBreaks | null) => Stale
  enBreaks: WordBreaks
  EN_HYPHENATION: { leftmin: number; rightmin: number; patterns: Record<string, string> }
  usable: (edition: unknown) => boolean
  labelContents: (lines: TestLine[], doc: Array<{ n: number; rows: TestLine[] }>) => { pages: Set<number>; entries: Array<{ label: string; page: number; dividers?: Array<{ title: string; lines?: string[] }> }>; drop: Set<TestLine> } | null
  leadPages: (lines: TestLine[], options?: { title?: string; size?: number }) => Array<{ n: number; dedication: boolean }>
}
interface TestLine { n: number; kind: string; text: string; words: number; size?: number }

let text: PdfTextApi
let scanApi: { scan: (pdf: Doc, options: { fileName: string }) => Promise<Scan> }
let pdfjs: { getDocument: (options: unknown) => { promise: Promise<Doc> } }
let breaks: WordBreaks

beforeAll(async () => {
  const quiet = console.log
  console.log = () => {}
  require(VENDOR + 'pdf.worker.min.js')
  require(VENDOR + 'pdf.min.js')
  console.log = quiet
  pdfjs = (globalThis as unknown as { pdfjsLib: typeof pdfjs }).pdfjsLib
  require(ROOT + 'app/public/lab/addbook/js/pdf-scan.js')
  require(ROOT + 'app/public/lab/addbook/js/pdf-text.js')
  scanApi = (globalThis as unknown as { TinctPdfScan: typeof scanApi }).TinctPdfScan
  text = (globalThis as unknown as { TinctPdfText: PdfTextApi }).TinctPdfText
  const maker = await import(/* @vite-ignore */ pathToFileURL(ROOT + 'addbooks/web/test/make-pdf.mjs').href) as { REFLOWED_CHAPTERS: string[][][]; reflowedNovel: typeof reflowedNovel }
  CHAPTERS = maker.REFLOWED_CHAPTERS
  reflowedNovel = maker.reflowedNovel
  breaks = text.enBreaks
})

/* ---------- The made-up book (addbooks/web/test/make-pdf.mjs reflowedNovel) ---------- */

let CHAPTERS: string[][][]
let reflowedNovel: (options?: { dedication?: boolean; contents?: boolean }) => Buffer

const open = (bytes: Buffer) => pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise
async function convertOf(bytes: Buffer, rules?: number): Promise<UserBookEdition> {
  const pdf = await open(bytes)
  try {
    const scan = await scanApi.scan(pdf, { fileName: 'orchard.pdf' })
    const edition = await text.convert(pdf, { scan, ...(rules ? { rules } : {}) })
    expect(edition).not.toBeNull()
    return edition!
  } finally { await pdf.destroy() }
}
const all = (edition: UserBookEdition) => edition.chapters.flatMap(chapter => chapter.paragraphs).join('\n')
/** The book's chapters, without its dedication. */
const story = (edition: UserBookEdition) => edition.chapters.filter(chapter => chapter.title !== 'Dedication')

/* ---------- The rule itself ---------- */

// Lines of made-up prose that give the book its words: the joined words of some of its hyphens, the halves of its compounds.
const VOCABULARY = [
  'She said something to the girl between the two doors, and then the children went up the hill with their father.',
  'They set the ladder to the wall and walked three miles to the bank to deposit the money in a red brick vault.',
  'He let the ice break on the water by the mill; a third of a pound bought bread, and the foot of the bed was cold.',
  'It was a grey morning and the lean wind came down from the hills to the river where the boats were tied.',
  'She lit the lamp. The house was long and hard to heat, and she had lived there a short time, standing by the stove.',
  'The north road ran east past the mill they built, and everyone had known the evident peace of it since the war was won.',
]

describe('converter 11: the English hyphenation patterns (enBreaks)', () => {
  it('are the reader\'s own (hyphenation.en-us) and break every word as hypher does', async () => {
    const patterns = require(ROOT + 'app/node_modules/hyphenation.en-us') as { leftmin: number; rightmin: number; patterns: Record<string, string> }
    expect(text.EN_HYPHENATION).toEqual({ leftmin: patterns.leftmin, rightmin: patterns.rightmin, patterns: patterns.patterns })
    const Hypher = require(ROOT + 'app/node_modules/hypher') as new (p: unknown) => { hyphenate: (word: string) => string[] }
    const hypher = new Hypher(patterns)
    const offsets = (word: string) => { let at = 0; return hypher.hyphenate(word).slice(0, -1).map(part => (at += part.length)) }
    // Every tenth word of the reader's dictionary (public/data/dict), and the words of this file's book.
    const words = new Set<string>(CHAPTERS.flat(2).join(' ').split(/[^A-Za-z]+/).filter(Boolean))
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') Object.keys(JSON.parse(readFileSync(ROOT + `app/public/data/dict/${letter}.json`, 'utf8')))
      .filter((word, i) => i % 10 === 0 && /^[a-z]+$/.test(word)).forEach(word => words.add(word))
    expect(words.size).toBeGreaterThan(5000)
    for (const word of words) expect(text.enBreaks(word), word).toEqual(offsets(word))
    expect(text.enBreaks('literary')).toEqual([3, 5])
  })
})

describe('converter 11: hyphens left inside lines (staleHyphens)', () => {
  const STALE = ['lit-erary', 'Gar-dener', 'dis-covered', 'win-dow', 'unbe-lievable', 'some-thing', 'hap-pily', 'be-tween', 'chil-dren', 'fath-er', 'consid-er']
  const COMPOUNDS = ['lean-to', 'lean-tos', 'red-roofed', 'thirty-three', 'safe-deposit', 'ice-house', 'water-mill', 'two-thirds', 'five-pound', 'six-foot', 'self-torture', 'mid-afternoon']
  const lines = [...VOCABULARY, `In the old days ${STALE.join(' and ')} were printed so.`, `Beside them stood ${COMPOUNDS.join(', ')} and the like.`]

  it('joins a word the print broke and keeps the book\'s compounds', () => {
    const rule = text.staleHyphens(lines, breaks)
    expect(rule.on).toBe(true)
    const fixed = rule.fix(lines.at(-2)!)
    for (const word of STALE) expect(fixed).toContain(word.replace('-', ''))
    expect(fixed).not.toMatch(/\p{L}-\p{L}/u)
    expect(rule.fix(lines.at(-1)!)).toBe(lines.at(-1))
  })

  it('joins with the patterns only where they break the word ("lit|er|ary"), and the book\'s own words otherwise', () => {
    // "lit" is a word of the book and "erary" none: only the patterns join them. A word the book prints whole
    // ("something") is joined without them, as is a pair of which neither half is a word ("unbe-lievable").
    const rule = text.staleHyphens(lines, null)
    const fixed = rule.fix(lines.at(-2)!)
    expect(fixed).toContain('something')
    expect(fixed).toContain('between')
    expect(fixed).toContain('unbelievable')
    expect(fixed).toContain('lit-erary')
    expect(text.staleHyphens(lines, breaks).fix(lines.at(-2)!)).toContain('literary')
  })

  it('a word before its ending is joined ("steady-ing"), a compound with an ending kept beside its compound ("lean-tos")', () => {
    const rule = text.staleHyphens([...lines, 'The steady-ing hand grew bold-er and moved dangerous-ly near the lean-tos.'], breaks)
    expect(rule.fix('The steady-ing hand grew bold-er and moved dangerous-ly near the lean-tos.')).toBe('The steadying hand grew bolder and moved dangerously near the lean-tos.')
  })

  it('a book that only prints compounds keeps every hyphen', () => {
    const plain = [...VOCABULARY, 'A well-known, self-evident and long-standing view of a short-lived, hard-won peace.', 'The north-east wind blew over the half-built pier.']
    const rule = text.staleHyphens(plain, breaks)
    expect(rule.on).toBe(false)
    expect(rule.fix(plain[4])).toBe(plain[4])
  })

  it('never touches a word of three parts, a capital after the hyphen, a figure or an address', () => {
    const rule = text.staleHyphens(lines, breaks)
    for (const kept of ['his son-in-law came', 'the Anglo-Saxon some-Thing', 'a type-2 error', 'see example.org/some-thing today', 'mail ann@some-thing.org'])
      expect(rule.fix(kept)).toBe(kept)
  })
})

/* ---------- The book ---------- */

describe('converter 11: a reflowed book (made-up PDF)', () => {
  it('(a) joins the print\'s hyphens inside lines and at a line\'s end, keeping its compounds', async () => {
    const edition = await convertOf(reflowedNovel())
    expect(edition.converter).toBe(PDF_TEXT_CONVERTER)
    const body = all(edition)
    for (const word of ['literary', 'window', 'children', 'father', 'between', 'consider', 'happily', 'something', 'discovered', 'freelance'])
      expect(body).toContain(word)
    for (const stale of ['lit-erary', 'win-dow', 'chil-dren', 'fath-er', 'be-tween', 'consid-er', 'hap-pily', 'some-thing', 'dis-covered'])
      expect(body).not.toContain(stale)
    for (const compound of ['lean-to', 'lean-tos', 'thirty-three', 'safe-deposit', 'ice-house', 'water-mill', 'two-thirds', 'five-pound', 'six-foot', 'red-roofed'])
      expect(body).toContain(compound)
    // A hyphen joined inside a line keeps every word where it was: the words a line held are as many.
    expect(story(edition).flatMap(chapter => chapter.paragraphs).join(' ').split(/\s+/).length).toBe(CHAPTERS.flat(2).join(' ').replace(/free- lance/, 'freelance').split(/\s+/).length)
  })

  it('(b) a dedication before the first chapter is a "Dedication" of its own: its lines set as lines, no chapter of the book', async () => {
    const edition = await convertOf(reflowedNovel())
    const dedication = edition.chapters[0]
    expect(dedication).toMatchObject({ number: 1, title: 'Dedication', pages: [2, 2, 2, 2, 2] })
    expect(dedication.paragraphs).toEqual(['MARTA LIND', 'Dear Marta,', 'You asked me once what the orchard was for, and I could not answer you then. Here is the answer, as near as I can make it.', 'It is yours, with my love.', 'ANN'])
    // The name, the greeting and the signature are lines: no initial draws them (core/initials.ts isSetApartLine).
    expect(dedication.kinds).toEqual(['line', 'line', null, null, 'line'])
    expect(story(edition).flatMap(chapter => chapter.paragraphs).join('\n')).not.toContain('Dear Marta')
    expect(edition.chapters.some(chapter => chapter.front)).toBe(false)
  })

  it('(c) a contents of "Part One" and "Chapter 1" labels gives the chapters and parts, and is no text', async () => {
    const edition = await convertOf(reflowedNovel())
    expect(edition.chapters.map(chapter => chapter.title)).toEqual(['Dedication', 'Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4', 'Chapter 5', 'Chapter 6', 'Chapter 7'])
    expect(story(edition).map(chapter => chapter.dividers ?? null)).toEqual([[{ title: 'Part One' }], null, null, [{ title: 'Part Two' }], null, null, null])
    expect(story(edition).map(chapter => chapter.paragraphs.length)).toEqual(CHAPTERS.map(paragraphs => paragraphs.length))
    const body = all(edition)
    expect(body).not.toMatch(/\bContents\b|\bPART (ONE|TWO)\b|Chapter \d/)
    // Each chapter opens on its own page.
    expect(story(edition).map(chapter => chapter.pages![0])).toEqual([5, 6, 7, 9, 10, 11, 12])
  })

  it('its parts and opening stand above its own chapters only, not above another book\'s "Chapter 1"', async () => {
    resetParagraphStyles()
    const edition = await convertOf(reflowedNovel({ dedication: false }))
    registerUserBook('userbook-0123456789abcdef01234567', edition)
    expect(chapterDividers('Chapter 1')).toEqual([{ title: 'Part One' }])
    expect(bookOpening('Chapter 1')?.title).toBe('The Orchard Ledger')
    // Another own book opened after it, whose second chapter is titled "Chapter 1" too.
    const other: UserBookEdition = { ...edition, title: 'Another Book', chapters: [{ ...edition.chapters[1], number: 1, title: 'Introduction' }, { ...edition.chapters[2], number: 2, title: 'Chapter 1' }] }
    registerUserBook('userbook-89abcdef0123456789abcdef', other)
    expect(chapterDividers('Chapter 1')).toBeNull()
    expect(bookOpening('Chapter 1')).toBeNull()
    expect(bookOpening('Introduction')?.title).toBe('Another Book')
    resetParagraphStyles()
  })

  it('(d) no chapter is titled by the bare word "Chapter"', async () => {
    const edition = await convertOf(reflowedNovel())
    expect(edition.chapters.filter(chapter => /^chapter\.?$/i.test(chapter.title.trim()))).toEqual([])
  })

  it('without a dedication or a contents the chapters are the scan\'s and the text is whole', async () => {
    const edition = await convertOf(reflowedNovel({ dedication: false, contents: false }))
    expect(edition.chapters.some(chapter => chapter.title === 'Dedication')).toBe(false)
    expect(all(edition)).toContain('literary')
  })

  it('under rules 10 (a book converted before) the same file converts as before: the dedication a chapter, the hyphens kept', async () => {
    const edition = await convertOf(reflowedNovel(), 10)
    expect(edition.converter).toBe(10)
    expect(text.usable(edition)).toBe(true)
    expect(usableUserEdition(edition, 'pdf')).toBe(true)
    expect(edition.chapters.some(chapter => chapter.front || chapter.dividers || chapter.title === 'Dedication')).toBe(false)
    expect(edition.chapters.some(chapter => chapter.paragraphs[0]?.startsWith('MARTA LIND Dear Marta,'))).toBe(true)
    expect(all(edition)).toContain('lit-erary')
    expect(all(edition)).toContain('some-thing')
  })
})

/* ---------- The contents and the front, line by line ---------- */

describe('converter 11: a contents of labels (labelContents) and a dedication (leadPages)', () => {
  // A book of `pages`: each a list of its lines; a line's kind is 'heading' when it starts with "#".
  const book = (pages: string[][]) => {
    const lines: TestLine[] = pages.flatMap((texts, i) => texts.map(t => ({ n: i + 1, kind: t.startsWith('#') ? 'heading' : 'body', text: t.replace(/^#/, ''), words: t.replace(/^#/, '').split(/\s+/).length })))
    return { lines, doc: pages.map((_, i) => ({ n: i + 1, rows: lines.filter(l => l.n === i + 1) })) }
  }
  const prose = (k: number) => [`Running text of page ${k} goes on for a while in plain words that nobody will read.`, `And a second line of page ${k}, which runs on into a third, as prose does.`]

  it('spelled-out labels, a prologue and an epilogue, a short last contents page and a part page with its name', () => {
    const { lines, doc } = book([
      ['#Contents', 'Prologue', 'PART ONE', 'Chapter One', 'Chapter Two', 'Chapter Three'],
      ['Chapter Four', 'Epilogue'],
      ['#Prologue', ...prose(3)],
      ['#PART ONE', 'The Valley'],
      ['#Chapter One', ...prose(5)], ['#Chapter Two', ...prose(6)], ['#Chapter Three', ...prose(7)], ['#Chapter Four', ...prose(8)],
      ['#Epilogue', ...prose(9)],
    ])
    const found = text.labelContents(lines, doc)!
    expect([...found.pages]).toEqual([1, 2])
    expect(found.entries.map(e => [e.label, e.page])).toEqual([['Prologue', 3], ['Chapter 1', 5], ['Chapter 2', 6], ['Chapter 3', 7], ['Chapter 4', 8], ['Epilogue', 9]])
    expect(found.entries[1].dividers).toEqual([{ title: 'Part One', lines: ['The Valley'] }])
    expect([...found.drop].map(l => l.text)).toEqual(['PART ONE', 'The Valley'])
  })

  it('a part\'s title page alone after the contents is no page of the contents', () => {
    const { lines, doc } = book([
      ['#Contents', 'PART ONE', 'Chapter 1', 'Chapter 2', 'Chapter 3'],
      ['#PART ONE'],
      ['#Chapter 1', ...prose(3)], ['#Chapter 2', ...prose(4)], ['#Chapter 3', ...prose(5)],
    ])
    const found = text.labelContents(lines, doc)!
    expect([...found.pages]).toEqual([1])
    expect(found.entries.map(e => [e.label, e.page, e.dividers ?? null])).toEqual([['Chapter 1', 3, [{ title: 'Part One' }]], ['Chapter 2', 4, null], ['Chapter 3', 5, null]])
  })

  it('chapters numbered again in each part, or not found in the text, leave the scan\'s chapters', () => {
    const again = book([
      ['#Contents', 'PART ONE', 'Chapter 1', 'Chapter 2', 'PART TWO', 'Chapter 1', 'Chapter 2'],
      ['#PART ONE'], ['#Chapter 1', ...prose(3)], ['#Chapter 2', ...prose(4)], ['#PART TWO'], ['#Chapter 1', ...prose(6)], ['#Chapter 2', ...prose(7)],
    ])
    expect(text.labelContents(again.lines, again.doc)).toBeNull()
    const missing = book([['#Contents', 'Chapter 1', 'Chapter 2', 'Chapter 3'], prose(2), prose(3), prose(4)])
    expect(text.labelContents(missing.lines, missing.doc)).toBeNull()
  })

  it('the book\'s title is no dedication ("TO KILL …"), nor is a line set larger than the text', () => {
    const lead = book([['TO WALK THE ORCHARD', 'Ann Example'], ['For my mother']]).lines
    expect(text.leadPages(lead, { title: 'To Walk the Orchard', size: 11 }).map(p => p.dedication)).toEqual([false, true])
    const large = lead.map(l => ({ ...l, size: l.n === 2 ? 20 : 11 }))
    expect(text.leadPages(large, { title: 'Another', size: 11 }).map(p => p.dedication)).toEqual([true, false])
  })

  it('a line above "Contents" is no entry of it', () => {
    const { lines, doc } = book([
      ['THE ORCHARD LEDGER', '#Contents', 'Chapter 1', 'Chapter 2', 'Chapter 3'],
      ['#THE ORCHARD LEDGER'], ['#Chapter 1', ...prose(3)], ['#Chapter 2', ...prose(4)], ['#Chapter 3', ...prose(5)],
    ])
    expect(text.labelContents(lines, doc)!.entries.map(e => [e.label, e.page])).toEqual([['Chapter 1', 3], ['Chapter 2', 4], ['Chapter 3', 5]])
  })

  it('a dedication is a page of its own that starts as one; the end of a sentence from the page before is not', () => {
    const pages = (first: string[], second: string[]) => text.leadPages(book([first, second]).lines).map(p => p.dedication)
    expect(pages(prose(1), ['For my mother,', 'who planted the first tree.'])).toEqual([false, true])
    expect(pages(prose(1), ['TO ANN'])).toEqual([false, true])
    expect(pages(prose(1), ['MARTA LIND', 'Dear Marta,', 'Here is the answer.'])).toEqual([false, true])
    expect(pages(prose(1), ['for his patience with the drafts, and to the friends who read them.', '— J. S.'])).toEqual([false, false])
    expect(pages(prose(1), ['to the end of the preface, which runs on here.'])).toEqual([false, false])
  })
})

