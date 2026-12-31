/**
 * The PDF fidelity corpus (addbooks/web/test/pdf-corpus): every PDF in it listed with a licence that allows it here,
 * and each one's Tinct text, as today's converter makes it, scored against its own text layer (pdfFidelity.ts) and
 * held to the baseline (baseline.json): a lower score or coverage fails, and so does a change in whether the
 * fidelity guard holds it on a phone. Raised with `node scripts/pdf-fidelity.mjs --write-baseline` (never lowered).
 *   PDF_FIDELITY_REPORT=<path>   also writes every book's report, its worst passages included
 *   PDF_FIDELITY_ONLY=<text>     only the PDFs whose names contain it
 *   PDF_FIDELITY_WRITE=1         writes the baseline from this run; refuses if any score would go down
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { CORPUS_DIR, readManifest, scoreCorpusFile, type CorpusResult } from './pdfFidelityCorpus'
import { belowFidelityFloor } from './pdfFidelityFloor'

const BASELINE = CORPUS_DIR + 'baseline.json'
const ALLOWED = [/^Public domain\b/, /^CC0 1\.0\b/, /^CC BY 4\.0$/]
const MAX_BYTES = 15 * 1024 * 1024

interface Scored { score: number; coverage: number; bodyWords: number; dropped: number; moved: number; duplicated: number; extra: number; phone: 'text' | 'pages' | null; held: boolean }
interface Baseline { version: number; note: string; books: Record<string, Scored> }

const manifest = readManifest()
const pdfs = readdirSync(CORPUS_DIR).filter(f => f.endsWith('.pdf')).sort()
const only = process.env.PDF_FIDELITY_ONLY
const baseline: Baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : { version: 1, note: '', books: {} }
const results = new Map<string, CorpusResult>()

describe('the PDF fidelity corpus', () => {
  it('lists every PDF once, with a source, an allowed licence and its SHA-256, within the size limit', () => {
    expect(manifest.entries.map(e => e.file).sort()).toEqual(pdfs)
    let total = 0
    for (const entry of manifest.entries) {
      const bytes = readFileSync(CORPUS_DIR + entry.file)
      total += statSync(CORPUS_DIR + entry.file).size
      expect(createHash('sha256').update(bytes).digest('hex'), entry.file).toBe(entry.sha256)
      expect(ALLOWED.some(re => re.test(entry.licence)), `${entry.file}: ${entry.licence}`).toBe(true)
      expect(entry.source, entry.file).toMatch(/^https:\/\//)
      expect(entry.title && entry.kind && entry.pages && entry.made, entry.file).toBeTruthy()
    }
    expect(total).toBeLessThan(MAX_BYTES)
    expect(pdfs.length).toBeGreaterThanOrEqual(20)
  })

  it('has a baseline for every PDF', () => {
    // Writing it (a new PDF added): this run makes the missing entries.
    if (process.env.PDF_FIDELITY_WRITE) return
    expect(Object.keys(baseline.books).sort()).toEqual(pdfs)
  })

  for (const file of pdfs.filter(f => !only || f.includes(only))) {
    it(`${file}: scores at least its baseline`, async () => {
      const result = await scoreCorpusFile(file)
      results.set(file, result)
      const report = result.report
      expect(report, `${file}: no Tinct text`).toBeTruthy()
      const was = baseline.books[file]
      if (process.env.PDF_FIDELITY_WRITE) return
      expect(was, `${file}: not in the baseline`).toBeTruthy()
      expect(report!.score, `${file}: score`).toBeGreaterThanOrEqual(was.score)
      expect(report!.coverage, `${file}: coverage`).toBeGreaterThanOrEqual(was.coverage)
      expect(held(result), `${file}: held on a phone by the fidelity guard`).toBe(was.held)
    }, 180_000)
  }

  afterAll(() => {
    const scored = Object.fromEntries([...results].map(([file, r]) => [file, scoredOf(r)]))
    if (process.env.PDF_FIDELITY_REPORT) {
      const reports = [...results].map(([file, r]) => ({ file, phone: r.phone, layout: r.layout, held: held(r), report: r.report }))
      writeFileSync(process.env.PDF_FIDELITY_REPORT, JSON.stringify(reports, null, 1) + '\n')
    }
    if (!process.env.PDF_FIDELITY_WRITE) return
    // Never relaxed: a lower score is a regression to fix or report, not a new baseline.
    const lower = Object.entries(scored).filter(([file, s]) => baseline.books[file] && (s.score < baseline.books[file].score || s.coverage < baseline.books[file].coverage))
    if (lower.length) throw new Error('Refusing to lower the baseline: ' + lower.map(([file, s]) => `${file} ${baseline.books[file].score} → ${s.score}`).join('; '))
    const books = Object.fromEntries(Object.entries({ ...baseline.books, ...scored }).filter(([file]) => pdfs.includes(file)).sort(([a], [b]) => a.localeCompare(b)))
    writeFileSync(BASELINE, JSON.stringify({ version: 1, note: 'Word fidelity of each corpus PDF’s Tinct text (app/src/lab/userBook/pdfFidelityCorpus.test.ts). Raised by `node scripts/pdf-fidelity.mjs --write-baseline` from app/; never lowered.', books }, null, 1) + '\n')
  })
})

/** Whether a phone opening it would be kept on its pages by the fidelity guard (userBookStore.ts openPdfBook). */
function held(result: CorpusResult): boolean {
  return result.phone === 'text' && belowFidelityFloor(result.report)
}

function scoredOf(result: CorpusResult): Scored {
  const r = result.report!
  return { score: r.score, coverage: r.coverage, bodyWords: r.bodyWords, dropped: r.dropped, moved: r.moved, duplicated: r.duplicated, extra: r.extra, phone: result.phone, held: held(result) }
}
