/**
 * A reader's own PDF converted in a worker (pdfConvert.worker.ts), the page staying responsive meanwhile; the result
 * is convertPdf's on the main thread, byte for byte (pdfConvertWorker.test.ts). The main thread still draws what
 * needs a canvas, as today: each page's crops (where its figures, tables and formulas are; pdf.js draws in slices of
 * about 15 ms, so these make no long task) and a drop cap's pixels, from its own copy of the document.
 *
 * Anything that stops the worker (it cannot start, never says it is ready, fails or throws) converts the book on the
 * main thread instead, from the start: the same result, only slower to the page. The layout labeller (`labels`,
 * pdfLayoutLabels.ts) is asked from the main thread, where its token and fetch are. An option the worker does not know
 * (a converter option added later) keeps the main thread, until the worker carries it.
 */
import { convertPdf, deviceCrops, loadPdfEngine, pageCropper, addbookScriptTag, type ConvertedPdf, type CropOptions, type Engine, type PdfConversionProgress, type PdfDocument, type PdfTextItem } from './pdfEdition'
import type { UserBookImage } from './epubEdition'
import type { LayoutLabeller } from './pdfLayoutLabels'
import { PDF_CONVERT_TAG, type ConvertRequest, type MainMessage, type Port, type WorkerMessage } from './pdfConvertProtocol'

export interface ConvertOptions {
  rules?: number
  onProgress?: (progress: PdfConversionProgress) => void
  fileName?: string
  stored?: unknown
  phoneKind?: { primer: (kinds: readonly string[]) => string | null }
  labels?: LayoutLabeller | null
}
/** What runs the worker, and the main thread's engine and crops; injectable for tests. */
export interface ConvertEnvironment {
  spawn: () => (Port & { terminate: () => void; addEventListener: (type: 'message' | 'error' | 'messageerror', listener: (event: MessageEvent) => void) => void }) | null
  engine: () => Promise<Engine>
  crops: () => CropOptions | false
  tag: () => string
  /** How long the worker has to say it is ready. */
  readyMs: number
}

const KNOWN = new Set(['rules', 'onProgress', 'fileName', 'stored', 'phoneKind', 'labels'])
export const READY_MS = 10_000

export const browserEnvironment: ConvertEnvironment = {
  spawn: () => typeof Worker === 'undefined' ? null : new Worker(new URL('./pdfConvert.worker.ts', import.meta.url), { type: 'module' }) as never,
  engine: () => loadPdfEngine(),
  crops: () => deviceCrops(),
  tag: () => addbookScriptTag(),
  readyMs: READY_MS,
}

/** The way a conversion went, for measurements and tests. */
export let lastPdfConversionPath: 'worker' | 'main' | null = null

/** A performance measure of the conversion, named by the way it went (as pdf-text.js's stages), for the browser checks. */
const measured = <T>(path: 'worker' | 'main', start: number, value: T): T => {
  lastPdfConversionPath = path
  try { performance.measure(`tinct:own-convert:pdf-${path}`, { start }) } catch { /* no User Timing */ }
  return value
}

export async function convertPdfOffMain(bytes: ArrayBuffer, options: ConvertOptions = {}, env: ConvertEnvironment = browserEnvironment): Promise<ConvertedPdf> {
  const start = performance.now()
  const main = async () => measured('main', start, await convertPdf(bytes, { ...options, engine: env.engine, crops: env.crops() }))
  if (Object.entries(options).some(([key, value]) => value !== undefined && !KNOWN.has(key))) return main()
  let worker: ReturnType<ConvertEnvironment['spawn']> = null
  try { worker = env.spawn() } catch { worker = null }
  if (!worker) return main()
  let made: ConvertedPdf | null = null
  try { made = await inWorker(worker, bytes, options, env) } catch { made = null } finally { try { worker.terminate() } catch { /* gone */ } }
  if (made) return measured('worker', start, made)
  return main()
}

async function inWorker(worker: NonNullable<ReturnType<ConvertEnvironment['spawn']>>, bytes: ArrayBuffer, options: ConvertOptions, env: ConvertEnvironment): Promise<ConvertedPdf> {
  let settle!: { resolve: (value: ConvertedPdf) => void; reject: (error: unknown) => void }
  const finished = new Promise<ConvertedPdf>((resolve, reject) => { settle = { resolve, reject } })
  let ready!: () => void
  const started = new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('worker not ready')), env.readyMs)
    ready = () => { clearTimeout(timer); resolve() }
  })
  started.catch(error => settle.reject(error))
  // Settled either way; whoever awaits it hears the failure, and nothing is left unheard when the start fails first.
  finished.catch(() => {})
  const post = (message: MainMessage, transfer: Transferable[] = []) => worker.postMessage(message, transfer)
  // The main thread's drawing, from its own copy of the document (opened when first asked for).
  const images = new Map<string, UserBookImage>()
  let doc: Promise<PdfDocument & { getPage: (n: number) => Promise<unknown> }> | null = null
  let engine: Engine | null = null
  const mainDoc = () => doc ??= engine!.pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false, verbosity: 0 }).promise as never
  let crop: ReturnType<typeof pageCropper> = null
  let pixels: ((n: number, box: unknown) => Promise<unknown>) | null = null
  const answer = async (fn: string, args: unknown[]): Promise<{ value: unknown; transfer: Transferable[] }> => {
    if (fn === 'regions') {
      const [n, items] = args as [number, PdfTextItem[]]
      if (!crop) return { value: [], transfer: [] }
      const page = await (await mainDoc()).getPage(n) as { getOperatorList: () => Promise<unknown> }
      // On the main thread the scan has read the page's drawing (and loaded its fonts) before it is drawn for its crops;
      // here too (in WebKit a page drawn as its fonts load gave other crops: scotus-21-476, 8 against 7).
      await page.getOperatorList()
      return { value: await crop(n, page as never, items), transfer: [] }
    }
    if (fn === 'pixels') {
      const image = pixels ? await pixels(args[0] as number, args[1]) as { data?: Uint8Array } | null : null
      return { value: image, transfer: image?.data?.buffer ? [image.data.buffer as ArrayBuffer] : [] }
    }
    if (fn === 'labels') return { value: options.labels ? await options.labels(args[0] as Parameters<LayoutLabeller>[0]) : null, transfer: [] }
    if (fn === 'drawn') return { value: crop ? await crop.drawn() : true, transfer: [] }
    throw new Error(fn)
  }
  const onMessage = (event: MessageEvent) => {
    const data = event.data as WorkerMessage
    if (!data || typeof data !== 'object' || data.tinct !== PDF_CONVERT_TAG) return
    if (data.type === 'ready') ready()
    else if (data.type === 'progress') options.onProgress?.(data.progress)
    else if (data.type === 'failed') settle.reject(new Error(data.error))
    else if (data.type === 'done') {
      // Only the crops the text names are kept (convertPdf's own rule).
      const named = new Set((data.result.edition?.chapters ?? []).flatMap(chapter => (chapter.figures ?? []).map(figure => figure.id)))
      for (const id of [...images.keys()]) if (!named.has(id)) images.delete(id)
      const { edition, scan, fresh, phone, fidelity } = data.result
      settle.resolve({ edition, scan, fresh, images, ...(phone ? { phone } : {}), ...(fidelity ? { fidelity } : {}) })
    } else if (data.type === 'call') {
      answer(data.fn, data.args).then(
        ({ value, transfer }) => post({ tinct: PDF_CONVERT_TAG, type: 'reply', id: data.id, ok: true, value }, transfer),
        error => post({ tinct: PDF_CONVERT_TAG, type: 'reply', id: data.id, ok: false, error: String((error as Error)?.message || error) }),
      )
    }
  }
  worker.addEventListener('message', onMessage)
  worker.addEventListener('error', () => settle.reject(new Error('worker error')))
  worker.addEventListener('messageerror', () => settle.reject(new Error('worker message error')))
  try {
    // The main thread's scripts (for its drawing and the phone's kept primer) load while the worker starts.
    const [loaded] = await Promise.all([env.engine(), started])
    engine = loaded
    const crops = env.crops()
    crop = crops !== false ? pageCropper(engine, images, crops) : null
    // As convertPdf: a drop cap's pixels where this device draws pages (pdf-text.js drawnPixels: only getPage is used).
    const draws = crops !== false ? engine.text.drawnPixels?.({ numPages: 0, destroy: async () => {}, getPage: async (n: number) => (await mainDoc()).getPage(n) } as PdfDocument) ?? null : null
    pixels = typeof draws === 'function' ? draws as (n: number, box: unknown) => Promise<unknown> : null
    const copy = bytes.slice(0)
    const request: ConvertRequest = {
      tinct: PDF_CONVERT_TAG, type: 'convert', bytes: copy, rules: options.rules, fileName: options.fileName, stored: options.stored, tag: env.tag(),
      regions: !!crop, pixels: !!pixels, ...(options.labels ? { labels: true } : {}), has: { order: !!engine.order, layout: !!engine.layout },
      ...(options.phoneKind ? { primer: { kind: engine.layout ? options.phoneKind.primer(engine.layout.KINDS) : null } } : {}),
    }
    post(request, [copy])
    return await finished
  } finally {
    // Assigned by the drawing's answers (TypeScript sees it as never set here).
    const opened = doc as Promise<PdfDocument> | null
    if (opened) await opened.then(pdf => pdf.destroy()).catch(() => {})
  }
}
