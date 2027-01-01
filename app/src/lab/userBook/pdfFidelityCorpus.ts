/**
 * The PDF fidelity corpus (addbooks/web/test/pdf-corpus): each PDF converted to its Tinct text with the pdf.js,
 * scan and converter Add a book ships, as a device converts it (pdfEdition.ts convertPdf, which scores it; without
 * crops: Node draws no pages, so a figure's or table's words count as dropped here where a device shows them as a
 * picture), and the phone's open rule told as on a phone. Another pass (a structure pass to come) is scored by the
 * same check through `convert`. For the corpus test and scripts/pdf-fidelity.mjs only.
 */
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { convertPdf } from './pdfEdition'
import { pdfFidelity, type FidelityReport, type LayerPage } from './pdfFidelity'
import type { UserBookEdition } from './userEdition'

const require = createRequire(import.meta.url)
export const REPO = fileURLToPath(new URL('../../../../', import.meta.url))
export const CORPUS_DIR = REPO + 'addbooks/web/test/pdf-corpus/'
const VENDOR = REPO + 'app/public/lab/addbook/vendor/pdfjs/'

export interface CorpusEntry {
  file: string
  title: string
  kind: string
  features: string[]
  source: string
  licence: string
  licenceUrl?: string
  pages: string
  made: string
  sha256: string
  sourceSha256?: string
  note?: string
}
export interface CorpusManifest { version: number; note: string; entries: CorpusEntry[] }

export function readManifest(): CorpusManifest {
  return JSON.parse(readFileSync(CORPUS_DIR + 'manifest.json', 'utf8')) as CorpusManifest
}

interface PdfjsDoc { numPages: number; getPage: (n: number) => Promise<{ view: number[]; getTextContent: () => Promise<{ items: LayerPage['items'] }> }>; destroy: () => Promise<void> }
type Engine = Parameters<typeof convertPdf>[1] extends infer O ? O extends { engine?: () => Promise<infer E> } ? E : never : never
let engine: Engine | null = null

/** Add a book's pdf.js, pdf-scan.js and pdf-text.js, as the tests load them (no crops, no phone rule). */
export function corpusEngine(): Engine {
  if (engine) return engine
  const quiet = console.log
  console.log = () => {}
  try {
    require(VENDOR + 'pdf.worker.min.js')
    require(VENDOR + 'pdf.min.js')
  } finally { console.log = quiet }
  for (const file of ['pdf-scan.js', 'pdf-text.js', 'reading-order.js', 'reader-layout.js', 'pdf-layout.js']) require(REPO + 'app/public/lab/addbook/js/' + file)
  const g = globalThis as unknown as { pdfjsLib: Engine['pdfjs']; TinctPdfScan: Engine['scan']; TinctPdfText: Engine['text']; TinctReadingOrder: Engine['order']; TinctReaderLayout: Engine['layout'] }
  engine = { pdfjs: g.pdfjsLib, scan: g.TinctPdfScan, text: g.TinctPdfText, order: g.TinctReadingOrder, layout: g.TinctReaderLayout } as Engine
  return engine
}

/** A PDF's text layer, page by page, as pdf.js gives it. */
export async function textLayer(bytes: Uint8Array): Promise<LayerPage[]> {
  const pdfjs = corpusEngine().pdfjs as unknown as { getDocument: (o: unknown) => { promise: Promise<PdfjsDoc> } }
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise
  try {
    const pages: LayerPage[] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      pages.push({ n, view: page.view, items: (await page.getTextContent()).items })
    }
    return pages
  } finally { await pdf.destroy() }
}

export interface CorpusResult {
  file: string
  edition: UserBookEdition | null
  report: FidelityReport | null
  /** The edition a phone opens it in by the phone's rule, before the fidelity guard (reader-layout.js phoneEdition). */
  phone: 'text' | 'pages' | null
  /** The scan's default edition (pdf-scan.js layout). */
  layout: string | null
}

/**
 * One corpus PDF converted with today's rules, scored as the device scores it (convertPdf's `fidelity`); or, given
 * `convert` (another pass), that pass's text scored against the same text layer.
 */
export async function scoreCorpusFile(file: string, options: { convert?: (bytes: ArrayBuffer, fileName: string) => Promise<UserBookEdition | null> } = {}): Promise<CorpusResult> {
  const bytes = readFileSync(CORPUS_DIR + file)
  const buffer = () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const made = await convertPdf(buffer(), { fileName: file, crops: false, engine: async () => corpusEngine(), phoneKind: { primer: () => null } })
  const base = { file, phone: made.phone?.edition ?? null, layout: made.scan.layout?.default ?? null }
  if (!options.convert) return { ...base, edition: made.edition, report: made.fidelity ?? null }
  const edition = await options.convert(buffer(), file)
  return { ...base, edition, report: edition ? pdfFidelity(await textLayer(bytes), edition) : null }
}
