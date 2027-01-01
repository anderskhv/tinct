/**
 * A text PDF converted to its Tinct text, on this device, with Add a book's
 * own scripts: the pdf.js the viewer ships, its scan (pdf-scan.js: title,
 * author, chapters and the default edition) and pdf-text.js (the text in
 * reading order, as paragraphs with their pages). Loaded only when a PDF
 * opens in the reader without a stored conversion; nothing is sent anywhere, except
 * the pages' text and geometry to the layout labeller when the account has it
 * (Premium, the server flag on; `labels`, pdfLayoutLabels.ts).
 *
 * The same file converts the same way on every device: the scan kept with the
 * book (when of the current version) or a new one, its chapter titles in
 * Tinct's house style exactly as the viewer styles them before keeping them.
 */
import { normalizeChapterTitle } from '../../../public/lab/chapter-title.js'
import type { UserBookEdition } from './userEdition'
import type { UserBookImage } from './epubEdition'
import type { PdfLayoutDefault } from './pdfEditions'
import type { LayoutLabeller } from './pdfLayoutLabels'
import { layerLines, pdfFidelity, type FidelityReport, type LayerItem, type LayerLine } from './pdfFidelity'

/**
 * The cache tag of Add a book's scripts: the build version (as readerBoot's
 * loaders append it), so it changes on every deploy. Add a book's own pages
 * carry `?v=__TINCT_BUILD__`, stamped at build (scripts/stamp-lab-entry-tags.cjs).
 */
export const ADDBOOK_SCRIPT_TAG = typeof __BUILD_VERSION__ === 'string' ? __BUILD_VERSION__ : 'dev'

/**
 * The tag Add a book's own pages load these scripts with: the build stamp (scripts/stamp-lab-entry-tags.cjs
 * replaces `__TINCT_BUILD__` with the hash of the `/assets/index-<hash>.js` app.html loads). Read from this page's
 * own bundle script, so the reader and the viewer ask for the same URL and a file is fetched once, kept once in the
 * Worker's day cache (D's trace, 22 Oct 2026: pdf-scan, pdf-text… were downloaded twice on a hop between them).
 * Without that script (tests, dev): the build version.
 */
export function addbookScriptTag(doc: Pick<Document, 'querySelector'> | null = typeof document === 'undefined' ? null : document): string {
  try {
    const src = doc?.querySelector('script[src*="/assets/index-"]')?.getAttribute('src') || ''
    return /\/assets\/index-([A-Za-z0-9_-]+)\.js/.exec(src)?.[1] || ADDBOOK_SCRIPT_TAG
  } catch { return ADDBOOK_SCRIPT_TAG }
}
const BASE = '/lab/addbook/'

export type PdfConversionProgress = { stage: 'loading' | 'scanning' | 'text' | 'images' | 'saving'; done?: number; total?: number }

export interface PdfLayout { default: PdfLayoutDefault; score: number; signals: Record<string, boolean> }
export interface PdfScan {
  v: number
  title: string
  author: string
  pages: number
  nav: string
  entries: Array<{ id: string; label: string; page: number; kind?: string; parent?: string | null }>
  language: string
  textPages: number
  layout?: PdfLayout
  [field: string]: unknown
}
export interface PdfDocument { numPages: number; destroy: () => Promise<void> }
/** A region of a page to crop (pdf-regions.js pageRegions), in page fractions, top left at 0. */
export interface PdfRegion { kind: 'figure' | 'table' | 'equation'; x: number; y: number; w: number; h: number; label?: string; caption?: string; captionBox?: { x: number; y: number; w: number; h: number } }
/** A region as the converter takes it: with the id its crop is kept under and the size it is drawn at. */
export interface PdfCropRegion extends PdfRegion { id: string; css: { width: number; height: number } }
export interface PdfTextItem { str: string; transform: number[]; width: number }
interface PdfPage {
  view: number[]
  getViewport: (options: { scale: number }) => { width: number; height: number; scale: number; transform: number[] }
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: unknown; background?: string }) => { promise: Promise<void> }
}
type RegionsOf = (n: number, page: PdfPage, items: PdfTextItem[]) => Promise<PdfCropRegion[]>
export interface Engine {
  pdfjs: { getDocument: (options: unknown) => { promise: Promise<PdfDocument> }; GlobalWorkerOptions: { workerSrc: string }; Util?: { transform: (a: number[], b: number[]) => number[] } }
  scan: { current: (scan: unknown) => boolean; scan: (pdf: PdfDocument, options: { fileName: string; live?: () => boolean }) => Promise<PdfScan | null> }
  text: {
    convert: (pdf: PdfDocument, options: { rules?: number; scan: PdfScan; items?: (n: number) => Promise<unknown[]>; regions?: RegionsOf; pixels?: unknown; onProgress?: (done: number, total: number) => void; labels?: LayoutLabeller | null }) => Promise<UserBookEdition | null>
    /** A scan's drop caps drawn from the page (pdf-text.js drawnPixels), read as letters; null without a document. */
    drawnPixels?: (pdf: PdfDocument) => unknown
  }
  /** pdf-regions.js and margin.js (findFigures): where a page's formulas, figures and tables are. Absent: no crops. */
  regions?: RegionsApi
  /** reading-order.js and reader-layout.js: the phone's open rule (phoneKindOf). Absent: the rule is left to the viewer. */
  order?: ReadingOrderApi
  layout?: ReaderLayoutApi
  margin?: {
    PRIMER: { units: number }
    findFigures: (input: { ink: Uint8Array; W: number; H: number; spans: unknown[]; formulas: unknown[] }) => { figures: unknown[]; captions: unknown[] }
    sizeUnits: (entries: PdfUnitEntry[], count: number) => PdfSizedUnit[]
    scanTree: (entries: PdfScan['entries']) => PdfUnitEntry[]
    scanEntries: (entries: PdfScan['entries'], nav: string, count: number) => PdfUnitEntry[]
    catchUpSpan: (unitFrom: number, page: number, max?: number) => { from: number; to: number }
  }
}
export interface PdfUnitEntry { title: string; page: number | null; items?: PdfUnitEntry[]; kind?: string }
export interface PdfSizedUnit { key: string; title: string; from: number; start: number; to: number; matter?: string; label?: string; pages?: boolean }
interface RegionsApi {
  displayFormulas: (body: Array<{ x: number; base: number; size: number; w: number; str: string }>, vp: { width: number; height: number }) => { blocks: Array<{ x: number; y: number; w: number; h: number }> }
  pageRegions: (input: { figures: unknown[]; captions: unknown[]; blocks: unknown[] }) => PdfRegion[]
  textLines: (body: Array<{ x: number; base: number; size: number; w: number; str: string }>, vp: { width: number; height: number }) => unknown[]
  trimRegions: (regions: PdfRegion[], lines: unknown[]) => PdfRegion[]
  cropSize: (region: PdfRegion, page: { w: number; h: number }, options: { dpr: number; column: number }) => { width: number; height: number; css: { width: number; height: number } } | null
  /** displayFormulas, findFigures, pageRegions and trimRegions in one: a page's regions from its ink and text. */
  find?: (input: FindInput, margin: NonNullable<Engine['margin']>) => PdfRegion[]
  /** `find` in a worker (js/pdf-regions-worker.js at the URL), else on this thread. */
  finder?: (url: string | null, margin: NonNullable<Engine['margin']>) => (input: FindInput) => Promise<PdfRegion[]>
}
interface FindInput {
  /** Live original-page selection only; converted editions retain their versioned geometry. */
  captionColumns?: boolean
  ink: Uint8Array; W: number; H: number
  spans: Array<{ x: number; y: number; w: number; h: number; text: string }>
  body: Array<{ x: number; base: number; size: number; w: number; str: string }>
  vp: { width: number; height: number }
}

/** reading-order.js: a page's text as the viewer reads it (reader.js textOf). */
interface ReadingOrderApi { roles: (items: unknown[], view?: number[] | null) => unknown[]; pageText: (items: unknown[], roles: unknown[]) => string }
/** reader-layout.js: the open rule's kind of document and the edition it opens in on a phone (the viewer's own rule). */
export interface ReaderLayoutApi {
  KINDS: readonly string[]
  kindPages: (count: number) => number[]
  docKind: (input: { scan: PdfScan | null; pages: Array<{ n: number; text: string }>; count: number; primerKind?: string | null }) => { kind: string; sure: boolean; by: string }
  phoneEdition: (kind: string, layout?: PdfLayout | null) => 'text' | 'pages'
}

type Global = typeof globalThis & { pdfjsWorker?: unknown; TinctPdfLayout?: unknown; pdfjsLib?: Engine['pdfjs']; TinctPdfScan?: Engine['scan']; TinctPdfText?: Engine['text']; TinctPdfRegions?: RegionsApi; TinctMargin?: Engine['margin']; TinctReadingOrder?: ReadingOrderApi; TinctReaderLayout?: ReaderLayoutApi }

/** In a worker (pdfConvert.worker.ts): no document to add a script to; each script is imported, in the same order. */
const inWorker = () => typeof document === 'undefined' && typeof self !== 'undefined' && typeof (self as { postMessage?: unknown }).postMessage === 'function'

function script(src: string): Promise<void> {
  // Each of these scripts sets its global on `globalThis` (as `window` or `self`), and reads as a module too.
  // A whole URL: imported as it is (the dev server would otherwise take a path for one of its own modules).
  if (inWorker()) return import(/* @vite-ignore */ new URL(src, self.location.href).href).then(() => undefined, () => { throw new Error('script') })
  return new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = src
    el.onload = () => resolve()
    el.onerror = () => reject(new Error('script'))
    document.head.append(el)
  })
}

/** pdf.js's worker started from a worker: null when none can start, or it does not say it is ready within 5 s. */
function nestedPdfWorker(src: string, waitMs = 5000): Promise<Worker | null> {
  return new Promise(resolve => {
    let worker: Worker
    try { worker = new Worker(src) } catch { resolve(null); return }
    const give = (ok: boolean) => { clearTimeout(timer); worker.removeEventListener('message', ready); if (!ok) worker.terminate(); resolve(ok ? worker : null) }
    // pdf.worker.js says { action: 'ready' } as it starts (WorkerMessageHandler.initializeFromPort).
    const ready = (event: MessageEvent) => { if ((event.data as { action?: unknown } | null)?.action === 'ready') give(true) }
    const timer = setTimeout(() => give(false), waitMs)
    worker.addEventListener('message', ready)
    worker.addEventListener('error', () => give(false))
  })
}

let loading: Promise<Engine> | null = null
/**
 * Add a book's pdf.js, scan and text scripts, loaded once (in this order: each needs the one before), imported in a
 * worker (pdfConvert.worker.ts). `tag`: the scripts' cache tag (a worker is given the page's, so the same files are fetched).
 */
export function loadPdfEngine(tag: string = addbookScriptTag()): Promise<Engine> {
  loading ??= (async () => {
    const g = globalThis as Global
    if (!g.pdfjsLib) await script(`${BASE}vendor/pdfjs/pdf.min.js`)
    // In a worker, pdf.js parses in a worker of its own beside this one (as on the main thread); where a worker cannot
    // start one, on this thread (pdf.js's "fake worker", as in Node). pdf.js's own start reads `window`, so it is given the port.
    if (inWorker() && g.pdfjsLib && !g.pdfjsWorker && !(g.pdfjsLib.GlobalWorkerOptions as { workerPort?: unknown }).workerPort) {
      const port = await nestedPdfWorker(`${BASE}vendor/pdfjs/pdf.worker.min.js`)
      if (port) (g.pdfjsLib.GlobalWorkerOptions as { workerPort?: unknown }).workerPort = port
      else await script(`${BASE}vendor/pdfjs/pdf.worker.min.js`)
    }
    if (!g.TinctPdfScan) await script(`${BASE}js/pdf-scan.js?v=${tag}`)
    if (!g.TinctPdfText) await script(`${BASE}js/pdf-text.js?v=${tag}`)
    // Each on its own, so fetched together: the phone's open rule, the viewer's own (reader.js phoneKind: applied
    // here, so a phone does not go to the viewer and back), and the crops' rules, shared with the viewer (its figure
    // chips, a formula selected whole). Without them the text converts as before.
    const optional = (ready: unknown, file: string) => (ready ? Promise.resolve() : script(`${BASE}js/${file}?v=${tag}`).catch(() => {}))
    // The layout labels' blocks (pdf-layout.js): without it the converter reads every page without labels.
    await Promise.all([optional(g.TinctReadingOrder, 'reading-order.js'), optional(g.TinctReaderLayout, 'reader-layout.js'), optional(g.TinctPdfRegions, 'pdf-regions.js'), optional(g.TinctMargin, 'margin.js'), optional(g.TinctPdfLayout, 'pdf-layout.js')])
    if (!g.pdfjsLib || !g.TinctPdfScan || !g.TinctPdfText) throw new Error('PDF engine unavailable')
    if (!g.pdfjsLib.GlobalWorkerOptions.workerSrc) g.pdfjsLib.GlobalWorkerOptions.workerSrc = `${BASE}vendor/pdfjs/pdf.worker.min.js`
    return { pdfjs: g.pdfjsLib, scan: g.TinctPdfScan, text: g.TinctPdfText, regions: g.TinctPdfRegions, margin: g.TinctMargin, order: g.TinctReadingOrder, layout: g.TinctReaderLayout }
  })()
  loading.catch(() => { loading = null })
  return loading
}

/** pdf-ocr.js (TinctPdfOcr): a scan's pages drawn and sent to the account, as the viewer sends them (scanRecognition.ts). */
export interface PdfOcrJob {
  api: (options: { token: () => string | null }) => {
    status(hex: string): Promise<{ state?: string; tier?: string | null; stored?: boolean; reason?: string } | null | undefined>
    edition(hex: string): Promise<UserBookEdition | null>
  }
  renderPage: (pdf: unknown, n: number) => Promise<{ blank: boolean; blob?: Blob }>
  run: (ctx: {
    hex: string; pages: number; api: unknown; local: { get(): Record<string, unknown>; set(patch: Record<string, unknown>): void }
    live: () => boolean; waitVisible: () => Promise<void>; sleep?: (ms: number) => Promise<void>
    render: (n: number) => Promise<{ blank: boolean; blob?: Blob }>
    onEdition: (edition: UserBookEdition) => void | Promise<void>
  }) => Promise<unknown>
}
let loadingOcr: Promise<PdfOcrJob> | null = null
/** pdf-ocr.js, loaded once beside the engine. */
export function loadPdfOcr(): Promise<PdfOcrJob> {
  loadingOcr ??= (async () => {
    const g = globalThis as typeof globalThis & { TinctPdfOcr?: PdfOcrJob }
    if (!g.TinctPdfOcr) await script(`${BASE}js/pdf-ocr.js?v=${addbookScriptTag()}`)
    if (!g.TinctPdfOcr) throw new Error('OCR unavailable')
    return g.TinctPdfOcr
  })()
  loadingOcr.catch(() => { loadingOcr = null })
  return loadingOcr
}

/** A scan's chapter titles in Tinct's house style, as the viewer keeps them (reader.js buildContents). */
export function houseStyledScan(scan: PdfScan): PdfScan {
  return { ...scan, entries: scan.entries.map(entry => ({ ...entry, label: normalizeChapterTitle(entry.label, { language: scan.language || 'en' }) })) }
}

export interface ConvertedPdf {
  /** Null for a PDF without text to reflow (a scan). */
  edition: UserBookEdition | null
  /** The crops of its pages the text shows (figure id -> PNG), kept with the book on this device. */
  images?: Map<string, UserBookImage>
  /** The scan used: the stored one, or a new one (`fresh`), to keep with the book. */
  scan: PdfScan
  fresh: boolean
  /**
   * Asked for (`phoneKind`): the document's kind, told as the viewer tells it on a phone (reader.js phoneKind:
   * TinctReaderLayout.docKind from the kind pages' text, or the kept primer's kind), and the edition the phone's
   * rule opens it in (phoneEdition). Absent when the rule's scripts did not load or the PDF has no text.
   */
  phone?: { kind: string; by: string; edition: 'text' | 'pages' }
  /**
   * The Tinct text's word fidelity to the PDF's own text layer (pdfFidelity.ts): every body word kept, once, in
   * order. Absent without a text, or when the check could not run.
   */
  fidelity?: FidelityReport
}

/** A PDF page's text as the viewer reads it (reader.js textOf: reading-order.js, else the items joined). */
async function viewerPageText(pdf: PdfDocument, n: number, order: ReadingOrderApi | undefined): Promise<string> {
  const page = await (pdf as PdfDocument & { getPage: (n: number) => Promise<{ view: number[]; getTextContent: () => Promise<{ items: Array<{ str: string; hasEOL?: boolean }> }> }> }).getPage(n)
  const items = (await page.getTextContent()).items
  if (order) return order.pageText(items, order.roles(items, page.view))
  return items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('').replace(/[ \t]+/g, ' ').trim()
}

/** The phone's open rule for this PDF (reader.js phoneKind), with the viewer's own rule (reader-layout.js). */
export async function phoneKindOf(pdf: PdfDocument, engine: Pick<Engine, 'order' | 'layout'>, scan: PdfScan, primerKind: string | null = null): Promise<ConvertedPdf['phone'] | undefined> {
  const rule = engine.layout
  if (!rule || !(scan.textPages > 0)) return undefined
  const pages: Array<{ n: number; text: string }> = []
  if (!primerKind) for (const n of rule.kindPages(pdf.numPages)) { try { pages.push({ n, text: await viewerPageText(pdf, n, engine.order) }) } catch { /* skipped, as the viewer skips it */ } }
  const found = rule.docKind({ scan, pages, count: pdf.numPages, primerKind })
  return { kind: found.kind, by: found.by, edition: rule.phoneEdition(found.kind, scan.layout ?? null) }
}

/**
 * The main thread's drawing, for a conversion run in a worker (pdfConvertClient.ts): there is no canvas to draw a page
 * on there, so a page's crops (`regions`, the cropper's answer: where, their ids and sizes; the crops themselves are
 * kept on the main thread) and a drop cap's pixels are asked of the main thread, which draws them as it does today.
 * Null: that drawing is not done (as on the main thread without a document).
 */
export interface PageDrawer {
  regions: ((n: number, items: PdfTextItem[]) => Promise<PdfCropRegion[]>) | null
  pixels: ((n: number, box: unknown) => Promise<unknown>) | null
  drawn: () => Promise<boolean>
}

/**
 * Convert a PDF's bytes to its Tinct text. `stored`: the scan kept with the
 * book, used when it is of the current version. `draw`: the drawing done on the
 * main thread for a conversion in a worker (in place of `crops`). `labels`: the layout
 * labeller (pdfLayoutLabels.ts), asked with the pages' blocks; without it, or when it
 * answers nothing, the text is as without labels.
 */
export async function convertPdf(bytes: ArrayBuffer, options: { rules?: number; onProgress?: (progress: PdfConversionProgress) => void; fileName?: string; stored?: unknown; engine?: () => Promise<Engine>; crops?: CropOptions | false; phoneKind?: { primer: (kinds: readonly string[]) => string | null }; labels?: LayoutLabeller | null; draw?: PageDrawer } = {}): Promise<ConvertedPdf> {
  options.onProgress?.({ stage: 'loading' })
  const engine = await (options.engine ?? loadPdfEngine)()
  // pdf.js takes over (detaches) the buffer it is given: it reads a copy. In a worker nothing is drawn, so no font is
  // loaded into a page (pdf.js's Node default): the text and its fonts' names are the same.
  const pdf = await engine.pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false, verbosity: 0, ...(inWorker() ? { disableFontFace: true } : {}) }).promise
  try {
    const kept = engine.scan.current(options.stored) && (options.stored as PdfScan).layout ? options.stored as PdfScan : null
    options.onProgress?.({ stage: 'scanning' })
    const scanned = kept ?? await engine.scan.scan(pdf, { fileName: options.fileName ?? '' })
    if (!scanned) throw new Error('scan')
    const scan = kept ?? houseStyledScan(scanned)
    const images = new Map<string, UserBookImage>()
    const draw = options.draw
    const regions: Cropper | null = draw
      ? (draw.regions ? Object.assign((n: number, _page: PdfPage, list: PdfTextItem[]) => draw.regions!(n, list), { drawn: draw.drawn }) : null)
      : options.crops !== false ? cropper(engine, images, options.crops || deviceCrops()) : null
    const pixels = draw ? draw.pixels : options.crops !== false ? engine.text.drawnPixels?.(pdf) ?? null : null
    // Each page's text layer, read once for the converter and kept in lines (not its items) for the fidelity check.
    const layer: LayerLine[][] = []
    const items = async (n: number): Promise<unknown[]> => {
      const page = await (pdf as PdfDocument & { getPage: (n: number) => Promise<{ view: number[]; getTextContent: () => Promise<{ items: LayerItem[] }> }> }).getPage(n)
      const list = (await page.getTextContent()).items
      try { layer[n - 1] = layerLines({ n, view: page.view, items: list }) } catch { layer[n - 1] = [] }
      return list
    }
    const edition = scan.textPages > 0 ? await engine.text.convert(pdf, { rules: options.rules, scan, items, ...(regions ? { regions } : {}), pixels, onProgress: (done, total) => options.onProgress?.({ stage: 'text', done, total }), ...(options.labels ? { labels: options.labels } : {}) }) : null
    // Scored once the whole text is made; a check that fails leaves the conversion as it is.
    let fidelity: FidelityReport | undefined
    if (edition) { try { fidelity = pdfFidelity(Array.from({ length: pdf.numPages }, (_, i) => layer[i] ?? []), edition) } catch { fidelity = undefined } }
    // The phone's rule reads a few pages' text while the last crops are drawn.
    const telling = options.phoneKind && edition ? phoneKindOf(pdf, engine, scan, engine.layout ? options.phoneKind.primer(engine.layout.KINDS) : null).catch(() => undefined) : undefined
    // Its crops, drawn while the converter read on: a text naming one that could not be drawn has its picture missing.
    options.onProgress?.({ stage: 'images' })
    if (regions) await regions.drawn()
    // Only the crops the text names are kept.
    const named = new Set((edition?.chapters ?? []).flatMap(chapter => (chapter.figures ?? []).map(figure => figure.id)))
    for (const id of [...images.keys()]) if (!named.has(id)) images.delete(id)
    const phone = await telling
    return { edition, scan, fresh: !kept, images, ...(phone ? { phone } : {}), ...(fidelity ? { fidelity } : {}) }
  } finally {
    await pdf.destroy().catch(() => {})
  }
}

/* ---------- Crops: a page's formulas, figures and tables as pictures (converter 3) ---------- */

export interface CropOptions {
  /** The device pixel ratio the crops are drawn for. */
  dpr: number
  /** The reading column's width (CSS pixels) a figure fills. */
  column: number
}
/** This device: its pixel ratio, and the reader's column (the phone's width less its margins; at most a desktop leaf's). */
export function deviceCrops(): CropOptions | false {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false
  const width = window.innerWidth || 390
  return { dpr: Math.max(1, Math.min(3, window.devicePixelRatio || 1)), column: Math.min(680, Math.max(280, width - 32)) }
}

type Canvas = HTMLCanvasElement
function canvas(width: number, height: number): Canvas {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(width))
  c.height = Math.max(1, Math.round(height))
  return c
}
const pngOf = (c: Canvas): Promise<Blob | null> => new Promise(resolve => { try { c.toBlob(blob => resolve(blob), 'image/png') } catch { resolve(null) } })

/**
 * The regions callback the converter calls for each page (pdf-text.js convert `regions`): the
 * page drawn small to find its figures and tables (margin.js findFigures, as the viewer finds
 * them) and its displayed formulas (pdf-regions.js displayFormulas). The converter waits only for
 * where they are (their ids and drawn sizes); each region is then drawn sharp at this device's
 * pixel ratio (pdf-regions.js cropSize, the long side at most 1568 px), on clear paper, one page at
 * a time while the converter reads on, and kept in `images` under its id (`drawn()`: all are, true
 * when every one was). The same steps and ids as the viewer's (pdf-text-view.js cropper). A page
 * that cannot be drawn has no crops: its text stays text.
 */
type Cropper = RegionsOf & { drawn: () => Promise<boolean> }
/** The cropper on the main thread, for a conversion run in a worker (pdfConvertClient.ts): the same steps and ids. */
export function pageCropper(engine: Engine, images: Map<string, UserBookImage>, options: CropOptions | false): Cropper | null { return cropper(engine, images, options) }
function cropper(engine: Engine, images: Map<string, UserBookImage>, options: CropOptions | false): Cropper | null {
  const api = engine.regions, margin = engine.margin, util = engine.pdfjs.Util
  if (!options || !api || !margin || !util || typeof document === 'undefined') return null
  // Where the regions are: worked out off the main thread while the next page is drawn (js/pdf-regions-worker.js).
  const find = api.finder
    ? api.finder(`${BASE}js/pdf-regions-worker.js?v=${addbookScriptTag()}`, margin)
    : async (input: FindInput): Promise<PdfRegion[]> => {
      const blocks = api.displayFormulas(input.body, input.vp).blocks
      const found = margin.findFigures({ ink: input.ink, W: input.W, H: input.H, spans: input.spans, formulas: blocks })
      return api.trimRegions(api.pageRegions({ figures: found.figures, captions: found.captions, blocks }), api.textLines(input.body, input.vp))
    }
  interface Job { n: number; page: PdfPage; regions: PdfRegion[]; sizes: Array<ReturnType<RegionsApi['cropSize']>>; scale: number }
  const queue: Job[] = []
  let running: Promise<void> | null = null
  let failed = false
  // A page's sharp drawing: the page once, sharp enough for its sharpest crop, then each crop cut from it.
  const draw = async ({ n, page, regions, sizes, scale }: Job): Promise<void> => {
    const big = page.getViewport({ scale })
    const sharp = canvas(big.width, big.height), sg = sharp.getContext('2d')
    if (!sg) { failed = true; return }
    try {
      await page.render({ canvasContext: sg, viewport: big, background: 'rgba(0,0,0,0)' }).promise
      for (const [k, region] of regions.entries()) {
        const size = sizes[k]
        if (!size) continue
        const crop = canvas(size.width, size.height), cg = crop.getContext('2d')
        if (!cg) { failed = true; continue }
        cg.drawImage(sharp, region.x * sharp.width, region.y * sharp.height, region.w * sharp.width, region.h * sharp.height, 0, 0, crop.width, crop.height)
        const blob = await pngOf(crop)
        crop.width = crop.height = 0
        if (!blob) { failed = true; continue }
        images.set(`p${n}-${k + 1}`, { type: 'image/png', data: await blob.arrayBuffer() })
      }
    } finally { sharp.width = sharp.height = 0 }
  }
  const pump = () => {
    running ??= (async () => {
      while (queue.length) { try { await draw(queue.shift()!) } catch { failed = true } }
      running = null
    })()
  }
  const run: Cropper = Object.assign(async (n: number, page: PdfPage, items: PdfTextItem[]): Promise<PdfCropRegion[]> => {
    const base = page.getViewport({ scale: 1 })
    const pageSize = { w: base.width, h: base.height }
    // Where: the page 480 px wide, its ink at 240 (as the viewer's figuresOff).
    const vp = page.getViewport({ scale: 480 / base.width })
    const drawn = canvas(vp.width, vp.height)
    const g = drawn.getContext('2d', { alpha: false })
    if (!g) return []
    g.fillStyle = '#fff'; g.fillRect(0, 0, drawn.width, drawn.height)
    await page.render({ canvasContext: g, viewport: vp }).promise
    const W = 240, H = Math.max(1, Math.round(W * drawn.height / drawn.width))
    const small = canvas(W, H), x = small.getContext('2d', { willReadFrequently: true })
    if (!x) return []
    x.drawImage(drawn, 0, 0, W, H)
    const d = x.getImageData(0, 0, W, H).data, ink = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) ink[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) < 247 ? 1 : 0
    drawn.width = drawn.height = 0; small.width = small.height = 0
    const spans: Array<{ x: number; y: number; w: number; h: number; text: string }> = []
    const body: Array<{ x: number; base: number; size: number; w: number; str: string }> = []
    for (const it of items) {
      if (!it || typeof it.str !== 'string' || !it.str.trim() || !it.transform) continue
      const tx = util.transform(vp.transform, it.transform), size = Math.hypot(tx[2], tx[3])
      if (size < 1) continue
      spans.push({ x: tx[4] / vp.width, y: (tx[5] - size * 0.86) / vp.height, w: (it.width * vp.scale) / vp.width, h: (size * 1.1) / vp.height, text: it.str })
      body.push({ x: tx[4], base: tx[5], size, w: it.width * vp.scale, str: it.str })
    }
    const regions = await find({ ink, W, H, spans, body, vp: { width: vp.width, height: vp.height } })
    if (!regions.length) return []
    // Drawn once, sharp enough for the sharpest crop on the page, on clear paper.
    const sizes = regions.map(region => api.cropSize(region, pageSize, options))
    // A phone's canvas holds about 16 million pixels: the page is drawn at no more than 12 million.
    const most = Math.sqrt(12e6 / Math.max(1, pageSize.w * pageSize.h))
    const scale = Math.min(most, Math.max(1, ...regions.map((region, k) => sizes[k] ? sizes[k]!.width / (region.w * pageSize.w) : 1)))
    queue.push({ n, page, regions, sizes, scale })
    pump()
    const out: PdfCropRegion[] = []
    for (const [k, region] of regions.entries()) { const size = sizes[k]; if (size) out.push({ ...region, id: `p${n}-${k + 1}`, css: size.css }) }
    return out
  }, { drawn: async () => { while (running) await running; return !failed } })
  return run
}
