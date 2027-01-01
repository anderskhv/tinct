/**
 * Layout labels in the converter (public/lab/addbook/js/pdf-layout.js and pdf-text.js 5c) and the device's labeller
 * (pdfLayoutLabels.ts), on PDFs written by addbooks/web/test/make-pdf.mjs. Every labeller here is a stub: nothing
 * leaves the test.
 */
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { LAYOUT_LABELS, LAYOUT_VERSION, PDF_LAYOUT_BATCH_PAGES, PDF_LAYOUT_ROUTE, type LayoutPage, type LayoutPageLabels } from '../../pdfLayout'
import { layoutLabeller } from './pdfLayoutLabels'
import type { UserBookEdition } from './userEdition'

const require = createRequire(import.meta.url)
const ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const VENDOR = ROOT + 'app/public/lab/addbook/vendor/pdfjs/'

interface Doc { numPages: number; destroy: () => Promise<void> }
type Answer = { pages: LayoutPageLabels[] } | null
type Labels = (pages: LayoutPage[]) => Promise<Answer>
interface TextApi { PDF_TEXT_CONVERTER: number; convert: (pdf: Doc, options: { scan: unknown; rules?: number; labels?: Labels }) => Promise<UserBookEdition | null> }
type Row = Record<string, unknown>
interface LayoutApi {
  LAYOUT_LABELS: string[]
  LAYOUT_VERSION: number
  payload: (pages: unknown[]) => { pages: LayoutPage[]; blocks: Map<number, unknown[]> }
  annotate: (pages: unknown[], blocks: Map<number, unknown[]>, answer: unknown) => { pages: Array<{ rows: Row[] }>; applied: number }
}
type Line = { x: number; y: number; size: number; font: string; text: string }

let text: TextApi
let layout: LayoutApi
let scanApi: { scan: (pdf: Doc, options: { fileName: string }) => Promise<unknown> }
let makePdf: (spec: unknown) => Buffer
let prose: (top: number, count: number, options?: Record<string, unknown>) => Line[]
let pdfjs: { getDocument: (options: unknown) => { promise: Promise<Doc> } }

beforeAll(async () => {
  const quiet = console.log
  console.log = () => {}
  require(VENDOR + 'pdf.worker.min.js')
  require(VENDOR + 'pdf.min.js')
  console.log = quiet
  for (const file of ['pdf-scan.js', 'pdf-text.js', 'pdf-layout.js']) require(ROOT + 'app/public/lab/addbook/js/' + file)
  const g = globalThis as unknown as { pdfjsLib: typeof pdfjs; TinctPdfScan: typeof scanApi; TinctPdfText: TextApi; TinctPdfLayout: LayoutApi }
  pdfjs = g.pdfjsLib; scanApi = g.TinctPdfScan; text = g.TinctPdfText; layout = g.TinctPdfLayout
  const maker = await import(/* @vite-ignore */ pathToFileURL(ROOT + 'addbooks/web/test/make-pdf.mjs').href) as { makePdf: typeof makePdf; prose: typeof prose }
  makePdf = maker.makePdf; prose = maker.prose
})

const open = (bytes: Buffer) => pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise
/** One page: a running head, 20 lines of 11 pt prose, and two lines of 8 pt type at `noteAt`. */
function page(noteAt: number): Line[] {
  return [
    { x: 72, y: 760, size: 9, font: 'Helvetica', text: 'Journal of Careful Reading, volume 3' },
    ...prose(720, 20),
    { x: 72, y: noteAt, size: 8, font: 'Times-Roman', text: 'Hume wrote this in the Enquiry of 1748, first published under another title.' },
    { x: 72, y: noteAt - 10, size: 8, font: 'Times-Roman', text: 'The second edition changed the title and some of the sections that follow here.' },
  ]
}
async function convert(lines: Line[], labels?: Labels, rules?: number): Promise<{ edition: UserBookEdition | null; asked: LayoutPage[] }> {
  const pdf = await open(makePdf({ pages: [{ lines }] }))
  try {
    const scan = await scanApi.scan(pdf, { fileName: 'essay.pdf' })
    let asked: LayoutPage[] = []
    const edition = await text.convert(pdf, { scan, ...(rules ? { rules } : {}), ...(labels ? { labels: async (pages: LayoutPage[]) => { asked = pages; return labels(pages) } } : {}) })
    return { edition, asked }
  } finally { await pdf.destroy() }
}
const words = (edition: UserBookEdition | null) => (edition?.chapters ?? []).flatMap(c => c.paragraphs).join(' ')
/** An answer labelling each block whose text starts with one of `want`'s keys. */
function answer(pages: LayoutPage[], want: Record<string, string>, order?: (page: LayoutPage) => string[]): NonNullable<Answer> {
  return {
    pages: pages.map(p => ({
      page: p.n, sig: p.sig,
      labels: p.blocks.flatMap(b => Object.entries(want).filter(([start]) => b.text.startsWith(start)).map(([, label]) => ({ id: b.id, label: label as LayoutPageLabels['labels'][number]['label'] }))),
      order: order ? order(p) : [],
    })),
  }
}

describe('the blocks sent to be labelled', () => {
  it('name the same labels and version as the Worker', () => {
    expect(layout.LAYOUT_LABELS).toEqual([...LAYOUT_LABELS])
    expect(layout.LAYOUT_VERSION).toBe(LAYOUT_VERSION)
  })

  it('are a page\'s running head, its paragraph and its small type, with their text and geometry only', async () => {
    const { asked } = await convert(page(420), async () => null)
    expect(asked).toHaveLength(1)
    const [p] = asked
    expect(p.blocks.map(b => b.text.slice(0, 12))).toEqual(['Journal of C', expect.any(String), 'Hume wrote t'])
    expect(p.blocks[2]).toMatchObject({ id: 'b3', size: 8 })
    expect(p.sig).toBe(`3:${p.blocks.reduce((n, b) => n + b.words, 0)}`)
    expect(Object.keys(p.blocks[0]).sort()).toEqual(['font', 'h', 'id', 'size', 'text', 'w', 'words', 'x', 'y'])
  })

  it('shorten a long block to its start and end', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ y: 700 - i * 14, x: 72, x2: 540, size: 11, font: 'F1', fonts: new Set(['F1']), text: `line ${i} of a long paragraph that goes on and on`, words: 10, chars: 46 }))
    const { pages } = layout.payload([{ n: 1, x0: 0, y0: 0, w: 612, h: 792, rows }])
    expect(pages[0].blocks).toHaveLength(1)
    expect(pages[0].blocks[0].text.length).toBeLessThan(400)
    expect(pages[0].blocks[0].text.startsWith('line 0 of')).toBe(true)
    expect(pages[0].blocks[0].text.endsWith('line 29 of a long paragraph that goes on and on')).toBe(true)
  })
})

describe('labels in the converter', () => {
  it('keep a note block the converter alone drops, in the chapter\'s Notes', async () => {
    const plain = await convert(page(420))
    expect(words(plain.edition)).not.toContain('Hume wrote this')
    const labelled = await convert(page(420), async pages => answer(pages, { 'Hume wrote': 'note' }))
    const chapter = labelled.edition!.chapters[0]
    expect(chapter.notes).toBeGreaterThan(0)
    expect(chapter.paragraphs[chapter.notes!]).toBe('Notes')
    expect(chapter.paragraphs.slice(chapter.notes! + 1).join(' ')).toContain('Hume wrote this in the Enquiry of 1748')
    expect(labelled.edition!.layout).toBe(LAYOUT_VERSION)
    expect(plain.edition!.layout).toBeUndefined()
  })

  it('drop a running head labelled so, in the page\'s outer band', async () => {
    const plain = await convert(page(420))
    expect(words(plain.edition)).toContain('Journal of Careful Reading')
    const labelled = await convert(page(420), async pages => answer(pages, { 'Journal of': 'header' }))
    expect(words(labelled.edition)).not.toContain('Journal of Careful Reading')
    expect(words(labelled.edition).replace('Journal of Careful Reading, volume 3 ', '')).toBe(words(plain.edition).replace('Journal of Careful Reading, volume 3 ', ''))
  })

  it('never drop running text or take a note high on the page on a label alone', async () => {
    const plain = await convert(page(420))
    const labelled = await convert(page(420), async pages => answer(pages, { [pages[0].blocks[1].text.slice(0, 12)]: 'footer', 'Hume wrote': 'contents' }))
    expect(words(labelled.edition)).toBe(words(plain.edition))
    const high = page(745).filter(l => !l.text.startsWith('Journal'))
    const before = await convert(high)
    const after = await convert(high, async pages => answer(pages, { 'Hume wrote': 'note' }))
    expect(words(after.edition)).toBe(words(before.edition))
  })

  it('convert exactly as without labels when the labeller answers nothing, throws, answers other blocks or other rules', async () => {
    const plain = await convert(page(420))
    const cases: Labels[] = [
      async () => null,
      async () => { throw new Error('offline') },
      async pages => ({ pages: [{ ...answer(pages, { 'Hume wrote': 'note' }).pages[0], sig: '9:999' }] }),
      async pages => ({ pages: [{ ...answer(pages, { 'Hume wrote': 'note' }).pages[0], page: 7 }] }),
      async pages => ({ pages: [{ page: pages[0].n, sig: pages[0].sig, labels: [{ id: 'b99', label: 'note' }], order: ['b3', 'b1'] }] }),
    ]
    for (const labels of cases) expect((await convert(page(420), labels)).edition).toEqual(plain.edition)
    // A book kept under earlier rules is never asked: its words stay where its reader's places are.
    const spy = vi.fn(async () => null)
    await convert(page(420), spy, text.PDF_TEXT_CONVERTER - 1)
    expect(spy).not.toHaveBeenCalled()
  })

  it('take an unknown label as body and an order that leaves a block out as no order', () => {
    const rows = [
      { y: 700, x: 72, x2: 540, size: 11, font: 'F1', text: 'First paragraph of the page, long enough to be its body.', words: 11, chars: 57 },
      { y: 400, x: 72, x2: 540, size: 11, font: 'F1', text: 'A box the page sets between its paragraphs, as an aside.', words: 11, chars: 56 },
    ]
    const pages = [{ n: 1, x0: 0, y0: 0, w: 612, h: 792, rows }]
    const sent = layout.payload(pages)
    const sig = sent.pages[0].sig
    const made = layout.annotate(pages, sent.blocks, { pages: [{ page: 1, sig, labels: [{ id: 'b1', label: 'made-up' }], order: ['b2'] }] })
    expect(made.pages[0].rows[0].label).toBeUndefined()
    expect(made.pages[0].rows[0].rank).toBeUndefined()
    const ordered = layout.annotate(pages, sent.blocks, { pages: [{ page: 1, sig, labels: [], order: ['b2', 'b1'] }] })
    expect(ordered.pages[0].rows.map(r => r.rank)).toEqual([1, 0])
  })

  it('open a note at its own number set apart, and keep that number with its text', () => {
    const rows = [
      { y: 400, x: 72, x2: 540, size: 11, font: 'F1', text: 'Running text of the page, long enough to be the body of it.', words: 12, chars: 60 },
      { y: 180, x: 72, x2: 76, size: 6, font: 'F1', text: '2', words: 1, chars: 1 },
      { y: 177, x: 76, x2: 520, size: 9, font: 'F1', text: 'Weber states in a recent article that no definition is agreed.', words: 11, chars: 62 },
    ]
    const pages = [{ n: 1, x0: 0, y0: 0, w: 612, h: 792, rows }]
    const sent = layout.payload(pages)
    expect(sent.pages[0].blocks).toHaveLength(3)
    const made = layout.annotate(pages, sent.blocks, { pages: [{ page: 1, sig: sent.pages[0].sig, labels: [{ id: 'b2', label: 'note' }, { id: 'b3', label: 'note' }], order: [] }] })
    expect(made.applied).toBe(1)
    expect(made.pages[0].rows[1]).toMatchObject({ label: 'note', noteStart: true, noteMark: true })
    expect(made.pages[0].rows[2]).toMatchObject({ label: 'note' })
    expect(made.pages[0].rows[2].noteStart).toBeUndefined()
    expect(rows[1]).not.toHaveProperty('label')
  })
})

describe('the device\'s labeller', () => {
  const HEX = 'ab12cd34ef56ab12cd34ef56'
  const pageOf = (n: number): LayoutPage => ({ n, w: 612, h: 792, body: 11, sig: `1:${n}`, blocks: [{ id: 'b1', x: 72, y: 72, w: 468, h: 600, size: 11, font: 'f1', words: n, text: 'words' }] })
  const labelled = (n: number): LayoutPageLabels => ({ page: n, sig: `1:${n}`, labels: [{ id: 'b1', label: 'note' }], order: [] })
  type Call = [string, RequestInit]

  it('sends no text when the account refuses (off, signed out, no Premium, not its book) or no one is signed in', async () => {
    for (const status of [401, 403, 404, 503]) {
      const fetchImpl = vi.fn(async () => Response.json({ error: 'x' }, { status }))
      expect(await layoutLabeller({ book: HEX, rules: 12, token: 't', fetchImpl: fetchImpl as unknown as typeof fetch })([pageOf(1)])).toBeNull()
      expect(fetchImpl).toHaveBeenCalledTimes(1)
      expect((fetchImpl.mock.calls[0] as unknown as Call)[1].method).toBe('GET')
    }
    const offline = vi.fn(async () => { throw new TypeError('Failed to fetch') })
    expect(await layoutLabeller({ book: HEX, rules: 12, token: 't', fetchImpl: offline as unknown as typeof fetch })([pageOf(1)])).toBeNull()
    expect(offline).toHaveBeenCalledTimes(1)
    const never = vi.fn()
    expect(await layoutLabeller({ book: HEX, rules: 12, token: null, fetchImpl: never as unknown as typeof fetch })([pageOf(1)])).toBeNull()
    expect(never).not.toHaveBeenCalled()
  })

  it('uses what the account keeps for these blocks and sends only the other pages, a batch at a time', async () => {
    const posts: Array<{ book: string; rules: number; layout: number; pages: LayoutPage[] }> = []
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      if (init.method === 'GET') {
        expect(url).toBe(`${PDF_LAYOUT_ROUTE}/${HEX}?rules=12`)
        // Page 1 kept for these blocks; page 2 kept for other blocks, so asked again.
        return Response.json({ pages: [labelled(1), { ...labelled(2), sig: '5:5' }] })
      }
      const body = JSON.parse(String(init.body))
      posts.push(body)
      return Response.json({ pages: body.pages.map((p: LayoutPage) => labelled(p.n)) })
    })
    const pages = Array.from({ length: 1 + PDF_LAYOUT_BATCH_PAGES + 2 }, (_, i) => pageOf(i + 1))
    const got = await layoutLabeller({ book: HEX, rules: 12, token: 't', fetchImpl: fetchImpl as unknown as typeof fetch })(pages)
    expect(got!.pages.map(p => p.page)).toEqual(pages.map(p => p.n))
    expect(posts.map(p => p.pages.map(q => q.n))).toEqual([[2, 3, 4, 5, 6, 7, 8, 9], [10, 11]])
    expect(posts[0]).toMatchObject({ book: HEX, rules: 12, layout: LAYOUT_VERSION })
  })

  it('stops sending once a batch is refused, and keeps what was answered', async () => {
    let posts = 0
    const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => {
      if (init.method === 'GET') return Response.json({ pages: [labelled(1)] })
      posts++
      return Response.json({ error: 'book_cap' }, { status: 429 })
    })
    const pages = Array.from({ length: 40 }, (_, i) => pageOf(i + 1))
    const got = await layoutLabeller({ book: HEX, rules: 12, token: 't', fetchImpl: fetchImpl as unknown as typeof fetch })(pages)
    expect(got!.pages.map(p => p.page)).toEqual([1])
    expect(posts).toBeLessThanOrEqual(3)
  })
})
