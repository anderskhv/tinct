/**
 * The layout labeller's converter side, evaluated on the PDF fidelity corpus (addbooks/web/test/pdf-corpus), offline.
 *
 * Each PDF with a label file (pdf-corpus/labels/<name>.json: hand-labelled, in the labeller's own answer format) is
 * converted twice, as a device converts it: without labels (today's text) and with them, and both are scored by the same
 * word-fidelity check (pdfFidelity.ts). With labels a book must never score lower or cover less (never lose words), every
 * labelled page must still match its blocks (its sig), and a labeller that answers nothing must give today's text exactly.
 *
 *   PDF_LAYOUT_REPORT=<path>   writes the before/after table (JSON)
 *   PDF_FIDELITY_ONLY=<text>   only the PDFs whose names contain it
 *
 * Real-model labels (run through the `Claude (grant)` workflow only, never in development: it calls the API):
 *   PDF_LAYOUT_LIVE=1 PDF_LAYOUT_MAX_USD=<n>  labels every corpus PDF with the Worker's own request (pdfLayout.ts
 *   buildLayoutRequest, PDF_LAYOUT_MODEL), writes the answers to pdf-corpus/labels/model/, and scores them the same way.
 * From app/: `node scripts/pdf-layout-eval.mjs` (see docs/pdf-conversion-fidelity-2026-12-31.md, "Step 2").
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { PDF_LAYOUT_MODEL } from '../../companionModel'
import { LAYOUT_VERSION, PDF_LAYOUT_BATCH_PAGES, PDF_LAYOUT_MAX_BLOCKS, buildLayoutRequest, readLayoutAnswer, type LayoutPage, type LayoutPageLabels } from '../../pdfLayout'
import { anthropicCostUsd } from '../../worker/lib/aiUsage'
import { convertPdf } from './pdfEdition'
import { CORPUS_DIR, corpusEngine, scoreCorpusFile, type CorpusResult } from './pdfFidelityCorpus'
import type { UserBookEdition } from './userEdition'

const LABELS = CORPUS_DIR + 'labels/'
const MODEL_LABELS = LABELS + 'model/'
const only = process.env.PDF_FIDELITY_ONLY
const live = process.env.PDF_LAYOUT_LIVE === '1'
const maxUsd = Number(process.env.PDF_LAYOUT_MAX_USD || '0')

interface LabelFile { file: string; note: string; rules: number; layout: number; pages: LayoutPageLabels[] }
type Labeller = (pages: LayoutPage[]) => Promise<{ pages: LayoutPageLabels[] } | null>

const fixtures = existsSync(LABELS) ? readdirSync(LABELS).filter(f => f.endsWith('.json')).sort() : []
const rows: Array<Record<string, unknown>> = []

/** One corpus PDF converted as a device converts it, with this labeller; `seen`: the pages it was asked about. */
async function convertWith(file: string, labels: Labeller, seen?: (pages: LayoutPage[]) => void): Promise<UserBookEdition | null> {
  const bytes = readFileSync(CORPUS_DIR + file)
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const made = await convertPdf(buffer, { fileName: file, crops: false, engine: async () => corpusEngine(), labels: async pages => { seen?.(pages); return labels(pages) } })
  return made.edition
}

const summary = (r: CorpusResult) => ({ score: r.report!.score, coverage: r.report!.coverage, dropped: r.report!.dropped, moved: r.report!.moved, duplicated: r.report!.duplicated, extra: r.report!.extra, notes: r.report!.notes })

describe('layout labels on the fidelity corpus (hand-labelled, offline)', () => {
  it('has hand-labelled fixtures for at least three PDFs, in the answer format', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(3)
    for (const name of fixtures) {
      const fixture = JSON.parse(readFileSync(LABELS + name, 'utf8')) as LabelFile
      expect(existsSync(CORPUS_DIR + fixture.file), name).toBe(true)
      expect(fixture.layout, name).toBe(LAYOUT_VERSION)
      expect(fixture.pages.length, name).toBeGreaterThan(0)
    }
  })

  for (const name of fixtures.filter(f => !only || f.includes(only))) {
    it(`${name}: labels never lower the score or the coverage, and every labelled page still fits its blocks`, async () => {
      const fixture = JSON.parse(readFileSync(LABELS + name, 'utf8')) as LabelFile
      const before = await scoreCorpusFile(fixture.file)
      let asked: LayoutPage[] = []
      const after = await scoreCorpusFile(fixture.file, { convert: (_bytes, file) => convertWith(file, async () => ({ pages: fixture.pages }), pages => { asked = pages }) })
      // The fixture's pages are the converter's pages, block for block.
      const sigs = new Map(asked.map(page => [page.n, page.sig]))
      for (const page of fixture.pages) expect(sigs.get(page.page), `${name} page ${page.page}`).toBe(page.sig)
      expect(after.edition?.layout).toBe(LAYOUT_VERSION)
      rows.push({ file: fixture.file, labelledPages: fixture.pages.length, before: summary(before), after: summary(after) })
      expect(after.report!.score, `${name}: score`).toBeGreaterThanOrEqual(before.report!.score)
      expect(after.report!.coverage, `${name}: coverage`).toBeGreaterThanOrEqual(before.report!.coverage)
    }, 180_000)
  }

  it('a labeller that answers nothing, or throws, gives exactly the text without labels', async () => {
    const file = 'arxiv-2305.00566.pdf'
    const plain = (await scoreCorpusFile(file)).edition
    expect(await convertWith(file, async () => null)).toEqual(plain)
    expect(await convertWith(file, async () => { throw new Error('offline') })).toEqual(plain)
    expect(await convertWith(file, async () => ({ pages: [{ page: 3, sig: '0:0', labels: [{ id: 'b3', label: 'note' }], order: [] }] }))).toEqual(plain)
  }, 60_000)

  afterAll(() => {
    if (!rows.length) return
    const table = rows.map(r => {
      const b = r.before as ReturnType<typeof summary>, a = r.after as ReturnType<typeof summary>
      return `${String(r.file).padEnd(34)} ${b.score.toFixed(3)} → ${a.score.toFixed(3)}  coverage ${b.coverage.toFixed(3)} → ${a.coverage.toFixed(3)}  dropped ${b.dropped} → ${a.dropped}  moved ${b.moved} → ${a.moved}  extra ${b.extra} → ${a.extra}`
    })
    console.info('Layout labels, hand-labelled (without → with):\n' + table.join('\n'))
    if (process.env.PDF_LAYOUT_REPORT) writeFileSync(process.env.PDF_LAYOUT_REPORT, JSON.stringify(rows, null, 1) + '\n')
  })
})

/**
 * Real-model labels over the whole corpus: only with PDF_LAYOUT_LIVE=1, an API key and a spend cap. It sends the same
 * request the Worker sends, a batch at a time, and stops when the cap is reached.
 */
describe.skipIf(!live)('layout labels on the fidelity corpus (real model, grant workflow only)', () => {
  let spent = 0
  const liveRows: Array<Record<string, unknown>> = []
  const pdfs = readdirSync(CORPUS_DIR).filter(f => f.endsWith('.pdf') && (!only || f.includes(only))).sort()

  it('has an API key and a spend cap', () => {
    expect(process.env.ANTHROPIC_API_KEY, 'ANTHROPIC_API_KEY').toBeTruthy()
    expect(maxUsd, 'PDF_LAYOUT_MAX_USD').toBeGreaterThan(0)
  })

  const labelLive: Labeller = async pages => {
    const answered: LayoutPageLabels[] = []
    const sendable = pages.filter(page => page.blocks.length <= PDF_LAYOUT_MAX_BLOCKS)
    for (let i = 0; i < sendable.length && spent < maxUsd; i += PDF_LAYOUT_BATCH_PAGES) {
      const batch = sendable.slice(i, i + PDF_LAYOUT_BATCH_PAGES)
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(buildLayoutRequest(batch, PDF_LAYOUT_MODEL)),
      })
      if (!response.ok) { console.warn('layout batch failed', response.status, await response.text()); continue }
      const message = await response.json() as { usage?: Record<string, number> }
      spent += anthropicCostUsd(PDF_LAYOUT_MODEL, message.usage ?? {})
      const answer = readLayoutAnswer(message, batch)
      if (answer.ok) answered.push(...answer.pages)
      else console.warn('layout batch without labels:', answer.reason)
    }
    return { pages: answered }
  }

  for (const file of pdfs) {
    it(`${file}: real-model labels never lower the score or the coverage`, async () => {
      if (spent >= maxUsd) return
      let answered: LayoutPageLabels[] = []
      const before = await scoreCorpusFile(file)
      const after = await scoreCorpusFile(file, { convert: (_bytes, name) => convertWith(name, async pages => { const got = await labelLive(pages); answered = got?.pages ?? []; return got }) })
      mkdirSync(MODEL_LABELS, { recursive: true })
      writeFileSync(MODEL_LABELS + file.replace(/\.pdf$/, '.json'), JSON.stringify({ file, note: `Labelled by ${PDF_LAYOUT_MODEL} through the grant workflow.`, rules: 12, layout: LAYOUT_VERSION, pages: answered }, null, 1) + '\n')
      liveRows.push({ file, labelledPages: answered.length, before: summary(before), after: summary(after), spentUsd: Math.round(spent * 10_000) / 10_000 })
      expect(after.report!.score, `${file}: score`).toBeGreaterThanOrEqual(before.report!.score)
      expect(after.report!.coverage, `${file}: coverage`).toBeGreaterThanOrEqual(before.report!.coverage)
    }, 900_000)
  }

  afterAll(() => {
    console.info(`Layout labels, real model (${PDF_LAYOUT_MODEL}), spent about $${spent.toFixed(4)}:\n` + liveRows.map(r => {
      const b = r.before as ReturnType<typeof summary>, a = r.after as ReturnType<typeof summary>
      return `${String(r.file).padEnd(34)} ${b.score.toFixed(3)} → ${a.score.toFixed(3)}  coverage ${b.coverage.toFixed(3)} → ${a.coverage.toFixed(3)}  pages labelled ${r.labelledPages}`
    }).join('\n'))
    if (process.env.PDF_LAYOUT_REPORT) writeFileSync(process.env.PDF_LAYOUT_REPORT.replace(/\.json$/, '') + '.live.json', JSON.stringify(liveRows, null, 1) + '\n')
  })
})
