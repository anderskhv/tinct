/**
 * The word-fidelity check of a PDF's Tinct text (pdfFidelity.ts): its furniture rules, its words and its scores,
 * on text layers written here (the corpus test runs it on real PDFs: pdfFidelityCorpus.test.ts).
 */
import { describe, expect, it } from 'vitest'
import {
  BAND, FURNITURE_RULES, alignInOrder, compareWords, editionWords, furnitureOf, layerLines, pdfFidelity, referenceWords, textWords, wordKeys,
  type FidelityEdition, type LayerItem, type LayerLine, type LayerPage,
} from './pdfFidelity'
import { PDF_FIDELITY_FLOOR, PDF_FIDELITY_MIN_WORDS, belowFidelityFloor, fidelitySummary } from './pdfFidelityFloor'

/* ---------- Text layers written here: pages 600 high, type 10 ---------- */

const H = 600
const item = (str: string, x: number, y: number, options: { size?: number; eol?: boolean; turn?: boolean; slant?: boolean } = {}): LayerItem => {
  const size = options.size ?? 10
  const transform = options.turn ? [0, size, -size, 0, x, y] : [size, 0, options.slant ? size * 0.2 : 0, size, x, y]
  return { str, transform, width: str.length * size * 0.5, height: size, hasEOL: options.eol ?? true }
}
/** A page of lines from the top (y measured down from the page's top edge). */
const page = (n: number, rows: Array<[string, number] | [string, number, { size?: number; turn?: boolean; slant?: boolean }]>): LayerPage =>
  ({ n, view: [0, 0, 400, H], items: rows.map(([str, down, options]) => item(str, 50, H - down, options)) })
/** Thirty lines of running text, different on every page and every line: made-up words, as unlike as prose's. */
const sentence = (k: number, i: number) => {
  let seed = k * 1000 + i + 1
  const next = () => (seed = (seed * 16807) % 2147483647)
  return Array.from({ length: 8 }, () => Array.from({ length: 3 + next() % 6 }, () => 'abcdefghijklmnopqrstuvwxyz'[next() % 26]).join('')).join(' ')
}
const body = (k: number) => Array.from({ length: 30 }, (_, i) => [sentence(k, i), 120 + i * 14] as [string, number])

describe('words', () => {
  it('compares letters and digits only, without case, hyphens or invisible marks', () => {
    expect(wordKeys('Well-known,')).toEqual(['wellknown'])
    expect(wordKeys('lit\u00ADerary')).toEqual(['literary'])
    expect(wordKeys('“Élan”')).toEqual(['élan'])
    expect(wordKeys('ﬁrst')).toEqual(['first'])
    expect(wordKeys('—')).toEqual([])
  })

  it('sets digits apart from letters, so a raised note number is the same word in either form', () => {
    expect(wordKeys('freedom,¹²')).toEqual(['freedom', '12'])
    expect(wordKeys('freedom,12')).toEqual(['freedom', '12'])
    expect(wordKeys('COVID-19')).toEqual(['covid', '19'])
  })

  it('splits at spaces and dashes and leaves out an inline picture', () => {
    expect(textWords('a word—another – third')).toEqual(['a', 'word', 'another', 'third'])
    expect(textWords('before \uFFFCp3-1 after')).toEqual(['before', 'after'])
    expect(textWords('either/or')).toEqual(['either', 'or'])
  })
})

describe('the text layer in lines', () => {
  it('joins the items of a line, spaced as drawn, and breaks at a line end or a new baseline', () => {
    const lines = layerLines({ n: 1, view: [0, 0, 400, H], items: [
      { str: 'Hello', transform: [10, 0, 0, 10, 50, 500], width: 25, hasEOL: false },
      { str: ' ', transform: [10, 0, 0, 10, 75, 500], width: 3, hasEOL: false },
      { str: 'world', transform: [10, 0, 0, 10, 78, 500], width: 25, hasEOL: false },
      // A raised note number on the same line, drawn right after its word.
      { str: '1', transform: [6, 0, 0, 6, 103, 504], width: 3, hasEOL: true },
      { str: 'Next', transform: [10, 0, 0, 10, 50, 486], width: 20, hasEOL: true },
    ] })
    expect(lines.map(l => l.text)).toEqual(['Hello world1', 'Next'])
    expect(lines[0].y).toBe(500)
  })

  it('puts a line in the top or foot band by the page’s BAND or as one of its two outer lines', () => {
    const lines = layerLines(page(1, [['Head', H * BAND * 0.5], ...body(1), ['7', H * (1 - BAND * 0.5)]]))
    expect(lines[0]).toMatchObject({ band: 'top', edge: true })
    expect(lines[lines.length - 1]).toMatchObject({ band: 'foot', edge: true })
    // A court's running head set well inside the page: the page's top line all the same, not in its band.
    const inside = layerLines(page(1, [['Opinion of the Court', 95], ...body(1)]))
    expect(inside[0]).toMatchObject({ band: 'top', edge: false })
    expect(inside[5].band).toBeNull()
  })

  it('reads a space drawn without width as no word space: a capital and its small-caps tail are one word', () => {
    const lines = layerLines({ n: 1, view: [0, 0, 400, H], items: [
      { str: 'J', transform: [10.98, 0, 0, 10.98, 167.17, 446.4], width: 6.1, hasEOL: false },
      { str: ' ', transform: [10.98, 0, 0, 10.98, 173.27, 446.4], width: 0.01, hasEOL: false },
      { str: 'USTICE', transform: [9, 0, 0, 9, 173.34, 446.4], width: 35.59, hasEOL: false },
      { str: ' ', transform: [9, 0, 0, 9, 208.93, 446.4], width: 2.5, hasEOL: false },
      { str: 'G', transform: [10.98, 0, 0, 10.98, 211.5, 446.4], width: 8.54, hasEOL: false },
      { str: 'ORSUCH', transform: [9, 0, 0, 9, 220.04, 446.4], width: 40, hasEOL: true },
    ] })
    expect(lines.map(l => l.text)).toEqual(['JUSTICE GORSUCH'])
  })

  it('reads turned text as turned, but an italic’s slant as upright', () => {
    const lines = layerLines(page(1, [['arXiv:2301.00001v1 [cs.CL]', 300, { turn: true }], ['Slanted words', 100, { slant: true }]]))
    expect(lines.map(l => l.turned)).toEqual([true, false])
  })
})

describe('furniture rules', () => {
  const kinds = (pages: LayerPage[]) => furnitureOf(pages.map(layerLines))
  it('names exactly the four rules', () => {
    expect([...FURNITURE_RULES]).toEqual(['page-number', 'running-line', 'margin-stamp', 'contents'])
  })

  it('page-number: a band line that is only a page number', () => {
    for (const text of ['12', 'xiv', '— 3 —', 'Page 3 of 10', '[4]']) { const found = kinds([page(1, [...body(1), [text, 590]])])[0]; expect(found[found.length - 1]).toBe('page-number') }
    // A number inside the page is a body line ("1997" alone in a list), and so is a band line with words.
    expect(kinds([page(1, [...body(1).slice(0, 10), ['1997', 300], ...body(1).slice(10)])])[0][10]).toBeNull()
  })

  it('running-line: a band line recurring on three pages, its page number left out, a misread copy too', () => {
    const pages = [1, 2, 3, 4].map(n => page(n, [[n === 4 ? 'MIDDLEMAECH. 2' + n : `MIDDLEMARCH. ${20 + n}`, 30], ...body(n)]))
    expect(kinds(pages).map(p => p[0])).toEqual(['running-line', 'running-line', 'running-line', 'running-line'])
    // On two pages only, in a longer document: not a running line.
    const twice = [1, 2, 3, 4].map(n => page(n, [[n <= 2 ? 'Twice seen' : `Head ${n}`, 30], ...body(n)]))
    expect(kinds(twice).map(p => p[0])).toEqual([null, null, null, null])
    // A document of three pages or fewer needs two.
    const short = [1, 2].map(n => page(n, [['Short report', 30], ...body(n)]))
    expect(kinds(short).map(p => p[0])).toEqual(['running-line', 'running-line'])
  })

  it('running-line: a line recurring among the pages’ outer lines only must recur on a quarter of the pages', () => {
    // A letter's heading opening each of three letters in a book of 16 pages: body text.
    const letters = Array.from({ length: 16 }, (_, i) => page(i + 1, [...(i % 6 === 0 ? [['To Mrs. Saville, England.', 100] as [string, number]] : []), ...body(i + 1)]))
    expect(kinds(letters).filter(p => p[0] === 'running-line')).toHaveLength(0)
    // A court's head inside the page on every other page: a running line.
    const court = Array.from({ length: 8 }, (_, i) => page(i + 1, [[i % 2 ? `${i} DOBBS v. JACKSON` : `${i} Cite as: 597 U. S. (2022)`, 95], ...body(i + 1)]))
    expect(kinds(court).map(p => p[0])).toEqual(Array(8).fill('running-line'))
  })

  it('margin-stamp: turned text', () => {
    expect(kinds([page(1, [['arXiv:2301.00001v1 [cs.CL] 1 Jan 2023', 300, { turn: true }], ...body(1)])])[0][0]).toBe('margin-stamp')
  })

  it('contents: the page with a Contents heading in its top third, and the pages after it that go on listing', () => {
    const entries = (from: number) => Array.from({ length: 12 }, (_, i) => [`${from + i}. A chapter title ........ ${3 + i * 9}`, 120 + i * 20] as [string, number])
    const pages = [
      page(1, [['Contents', 80], ...entries(1)]),
      page(2, [...entries(13)]),
      page(3, body(3)),
      page(4, [...entries(25)]),
    ]
    expect(kinds(pages).map(p => p.every(k => k === 'contents'))).toEqual([true, true, false, false])
    // "Contents" low on a page (a heading in running text): no contents page.
    expect(kinds([page(1, [...body(1).slice(0, 20), ['Contents', 420], ...entries(1).slice(0, 3)])])[0].some(k => k === 'contents')).toBe(false)
  })
})

describe('reference words', () => {
  it('joins a word broken at a body line’s end, over a running head between pages', () => {
    const pages: LayerLine[][] = [
      layerLines(page(1, [['The story of a lit-', 300], ['Running head', 30]])),
      layerLines(page(2, [['Running head', 30], ['erary man.', 300]])),
      layerLines(page(3, [['Running head', 30], ['Ends here.', 300]])),
    ]
    const words = referenceWords(pages).filter(w => !w.furniture).map(w => w.key)
    expect(words).toEqual(['the', 'story', 'of', 'a', 'literary', 'man', 'ends', 'here'])
  })

  it('marks small type and the band, for the report of what was dropped', () => {
    const words = referenceWords([layerLines(page(1, [...body(1), ['1 A footnote in small type.', 560, { size: 7 }]]))])
    expect(words.find(w => w.text === 'footnote')).toMatchObject({ small: true, band: 'foot', furniture: null })
  })
})

describe('the score', () => {
  const ref = (text: string, extra: Partial<{ furniture: 'running-line'; page: number }> = {}) =>
    textWords(text).flatMap(word => wordKeys(word).map(key => ({ key, text: word, page: extra.page ?? 1, line: 1, furniture: extra.furniture ?? null, band: null, small: false })))
  const words = (edition: FidelityEdition) => editionWords(edition)
  const book = (paragraphs: string[], more: Partial<FidelityEdition['chapters'][number]> = {}): FidelityEdition => ({ chapters: [{ paragraphs, ...more }] })
  const SENTENCE = 'one two three four five six seven eight nine ten eleven twelve'

  it('scores every body word kept once in order as 1', () => {
    const report = compareWords(ref(SENTENCE), words(book([SENTENCE])))
    expect(report).toMatchObject({ bodyWords: 12, kept: 12, dropped: 0, moved: 0, duplicated: 0, extra: 0, coverage: 1, score: 1 })
  })

  it('counts dropped words and lists the passage', () => {
    const report = compareWords(ref(SENTENCE), words(book(['one two three four five six seven'])))
    expect(report).toMatchObject({ kept: 7, dropped: 5, score: 0.5833 })
    expect(report.worst[0]).toMatchObject({ kind: 'dropped', words: 5, text: 'eight nine ten eleven twelve' })
  })

  it('counts a passage out of its place as moved: covered, not in order', () => {
    const report = compareWords(ref(SENTENCE), words(book(['one two three four five six seven', 'twelve', 'eight nine ten eleven'].reverse())))
    expect(report.coverage).toBe(1)
    expect(report.moved).toBeGreaterThanOrEqual(4)
    expect(report.score).toBeLessThan(1)
  })

  it('takes a chapter’s notes, collected after it, as in order, and its "Notes" label as the converter’s own', () => {
    const reference = ref('Main text begins here and 1 A note at the foot. it goes on after the note to the end of the page')
    const edition = book(['Main text begins here and it goes on after the note to the end of the page', 'Notes', '1 A note at the foot.'], { notes: 1, kinds: [null, 'heading', null] })
    const report = compareWords(reference, words(edition))
    expect(report).toMatchObject({ kept: reference.length, moved: 0, dropped: 0, extra: 0, score: 1 })
    expect(report.notes).toBe(6)
  })

  it('counts words said twice as duplicated, and words found nowhere as extra', () => {
    expect(compareWords(ref(SENTENCE), words(book([SENTENCE, 'five six seven']))).duplicated).toBe(3)
    const extra = compareWords(ref(SENTENCE), words(book([SENTENCE + ' zebra quokka'])))
    expect(extra).toMatchObject({ extra: 2, kept: 12, score: 0.8571 })
  })

  it('counts a running head left in the text as extra, and says it is furniture', () => {
    const reference = [...ref('Dracula', { furniture: 'running-line' }), ...ref(SENTENCE)]
    const report = compareWords(reference, words(book(['Dracula ' + SENTENCE])))
    expect(report).toMatchObject({ bodyWords: 12, furnitureWords: 1, extra: 1, furnitureKept: 1 })
    expect(report.furniture['running-line']).toBe(1)
    // Left out: nothing lost.
    expect(compareWords(reference, words(book([SENTENCE]))).score).toBe(1)
  })

  it('never counts the converter’s own labels: the book’s title and author, chapter titles, captions', () => {
    const edition: FidelityEdition = { title: 'A Title Nowhere', author: 'Some Author', chapters: [{ title: 'Pages 1–20', paragraphs: [SENTENCE], figures: [{ caption: 'Figure 1. A caption', alt: 'labels' }] }] }
    expect(compareWords(ref(SENTENCE), words(edition))).toMatchObject({ score: 1, extra: 0 })
    // And they match the words they stand for: a printed title kept as the chapter's title is no word dropped.
    expect(compareWords(ref('Chapter One ' + SENTENCE), words({ chapters: [{ title: 'Chapter One', paragraphs: [SENTENCE] }] })).score).toBe(1)
  })

  it('scores a whole text layer against an edition (pdfFidelity)', () => {
    const pages = [1, 2, 3].map(n => page(n, [[`Running head ${n}`, 30], ...body(n), [String(n), 590]]))
    const paragraphs = [1, 2, 3].map(n => body(n).map(([text]) => text).join(' '))
    const report = pdfFidelity(pages, { chapters: [{ paragraphs }] })
    expect(report).toMatchObject({ score: 1, dropped: 0 })
    expect(report.furniture).toMatchObject({ 'page-number': 3, 'running-line': 9 })
  })
})

describe('alignment', () => {
  it('finds a longest common subsequence in a short stretch', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let round = 0; round < 40; round++) {
      const a = Array.from({ length: 30 }, () => 'abcdef'[Math.floor(random() * 6)])
      const b = Array.from({ length: 30 }, () => 'abcdef'[Math.floor(random() * 6)])
      const pairs = alignInOrder(a, b)
      // In order in both, and equal.
      pairs.forEach(([i, j], k) => { expect(a[i]).toBe(b[j]); if (k) { expect(i).toBeGreaterThan(pairs[k - 1][0]); expect(j).toBeGreaterThan(pairs[k - 1][1]) } })
      // As long as an exact LCS.
      const dp = Array.from({ length: 31 }, () => new Array(31).fill(0))
      for (let i = 29; i >= 0; i--) for (let j = 29; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
      expect(pairs.length).toBe(dp[0][0])
    }
  })

  it('aligns a long stretch with no word or run of three found once (windows along the way)', () => {
    let seed = 5
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const a = Array.from({ length: 6000 }, () => 'xyz'[Math.floor(random() * 3)])
    const b = a.filter((_, i) => i % 50 !== 0)
    const pairs = alignInOrder(a, b)
    pairs.forEach(([i, j], k) => { expect(a[i]).toBe(b[j]); if (k) { expect(i).toBeGreaterThan(pairs[k - 1][0]); expect(j).toBeGreaterThan(pairs[k - 1][1]) } })
    expect(pairs.length).toBeGreaterThan(b.length * 0.97)
  })

  it('scores a long book quickly enough to run on a phone after converting it', () => {
    let seed = 11
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const vocabulary = Array.from({ length: 5000 }, (_, i) => 'w' + i.toString(36))
    const reference = Array.from({ length: 150_000 }, () => vocabulary[Math.floor(random() ** 3 * vocabulary.length)])
    const text = reference.filter((_, i) => i % 97 !== 0)
    const started = Date.now()
    const pairs = alignInOrder(reference, text)
    expect(pairs.length).toBeGreaterThan(text.length * 0.99)
    // Measured at well under a second here; the bound only catches a quadratic slip.
    expect(Date.now() - started).toBeLessThan(15_000)
  })
})

describe('the guard’s floor', () => {
  it('holds a conversion back below the floor, and judges none with too few words', () => {
    expect(PDF_FIDELITY_FLOOR).toBe(0.89)
    expect(belowFidelityFloor({ score: 0.88, bodyWords: 5000 })).toBe(true)
    expect(belowFidelityFloor({ score: 0.89, bodyWords: 5000 })).toBe(false)
    expect(belowFidelityFloor({ score: 0.2, bodyWords: PDF_FIDELITY_MIN_WORDS - 1 })).toBe(false)
    expect(belowFidelityFloor(null)).toBe(false)
    expect(belowFidelityFloor(undefined)).toBe(false)
  })

  it('keeps the counts and score with the book, not the passages', () => {
    const report = compareWords([], [])
    expect(Object.keys(fidelitySummary(report)).sort()).toEqual(['bodyWords', 'coverage', 'dropped', 'duplicated', 'extra', 'moved', 'score', 'version'])
  })
})
