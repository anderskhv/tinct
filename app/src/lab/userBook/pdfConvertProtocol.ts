/**
 * A PDF's Tinct text made in a worker (pdfConvert.worker.ts), so the page stays responsive while a book converts:
 * pdf.js (its parsing on the worker's own thread), the scan, the converter, the fidelity check and the phone's rule
 * run there, exactly as convertPdf runs them on the main thread. What needs a canvas (a page's crops, a drop cap's
 * pixels) is asked of the main thread, which draws it as it does today (pdfConvertClient.ts).
 *
 * The messages, tagged `tinct: 'pdf-convert'` (pdf.js's own handler in the worker ignores them, and they ignore its):
 *   main -> worker: convert { bytes, rules, fileName, stored, tag, regions, pixels, labels, primer, has }; reply { id, ok, value | error }
 *   worker -> main: ready; progress { progress }; call { id, fn: 'regions' | 'pixels' | 'drawn' | 'labels', args }; done { result }; failed { error }
 * The layout labeller (pdfLayoutLabels.ts, PR #1285) asks the account from the main thread too: its token and fetch stay there.
 */
import { convertPdf, loadPdfEngine, type ConvertedPdf, type Engine, type PageDrawer, type PdfConversionProgress, type PdfTextItem } from './pdfEdition'

export const PDF_CONVERT_TAG = 'pdf-convert'
export type CallName = 'regions' | 'pixels' | 'drawn' | 'labels'

/** The optional scripts the main thread has: the worker converts with the same (their absence changes the phone's rule). */
export interface EngineParts { order: boolean; layout: boolean }
export interface ConvertRequest {
  tinct: typeof PDF_CONVERT_TAG
  type: 'convert'
  bytes: ArrayBuffer
  rules?: number
  fileName?: string
  stored?: unknown
  /** The page's script tag (pdfEdition.ts addbookScriptTag): the worker fetches the files the page did. */
  tag?: string
  /** Whether the main thread draws crops and drop caps (as convertPdf would there). */
  regions: boolean
  pixels: boolean
  /** A layout labeller was given (pdfLayoutLabels.ts): the worker asks it through the main thread. */
  labels?: boolean
  /** The phone's rule was asked for (`phoneKind`): the kept primer's kind, read on the main thread. */
  primer?: { kind: string | null }
  has: EngineParts
}
export type ConvertedInWorker = Omit<ConvertedPdf, 'images'>
export type WorkerMessage =
  | { tinct: typeof PDF_CONVERT_TAG; type: 'ready' }
  | { tinct: typeof PDF_CONVERT_TAG; type: 'progress'; progress: PdfConversionProgress }
  | { tinct: typeof PDF_CONVERT_TAG; type: 'call'; id: number; fn: CallName; args: unknown[] }
  | { tinct: typeof PDF_CONVERT_TAG; type: 'done'; result: ConvertedInWorker }
  | { tinct: typeof PDF_CONVERT_TAG; type: 'failed'; error: string }
export type MainMessage = ConvertRequest | { tinct: typeof PDF_CONVERT_TAG; type: 'reply'; id: number; ok: boolean; value?: unknown; error?: string }

/** The end of a channel: a worker's global scope, a Worker, or a MessagePort (tests). */
export interface Port {
  postMessage: (message: unknown, transfer?: Transferable[]) => void
  addEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void
}

const ours = (data: unknown): data is { tinct: string; type: string } => !!data && typeof data === 'object' && (data as { tinct?: unknown }).tinct === PDF_CONVERT_TAG

/**
 * The worker's side: answers each `convert` with convertPdf's result (its crops are the main thread's). `load`: the
 * engine (tests give Node's). Says `ready` once listening.
 */
export function serveConversions(port: Port, load: (tag?: string) => Promise<Engine> = loadPdfEngine): void {
  let next = 0
  const waiting = new Map<number, (reply: { ok: boolean; value?: unknown; error?: string }) => void>()
  const post = (message: WorkerMessage, transfer: Transferable[] = []) => port.postMessage(message, transfer)
  const call = (fn: CallName, args: unknown[]) => new Promise<unknown>((resolve, reject) => {
    const id = ++next
    waiting.set(id, reply => { waiting.delete(id); if (reply.ok) resolve(reply.value); else reject(new Error(reply.error || fn)) })
    post({ tinct: PDF_CONVERT_TAG, type: 'call', id, fn, args })
  })
  port.addEventListener('message', event => {
    const data = event.data as MainMessage
    if (!ours(data)) return
    if (data.type === 'reply') { waiting.get(data.id)?.(data); return }
    if (data.type !== 'convert') return
    void (async () => {
      try {
        const loaded = await load(data.tag)
        // Only the optional parts the main thread has: the same scripts make the same answer.
        const engine: Engine = { ...loaded, order: data.has.order ? loaded.order : undefined, layout: data.has.layout ? loaded.layout : undefined }
        const draw: PageDrawer = {
          regions: data.regions ? (n: number, items: PdfTextItem[]) => call('regions', [n, items]) as Promise<never> : null,
          pixels: data.pixels ? (n: number, box: unknown) => call('pixels', [n, box]) : null,
          drawn: () => call('drawn', []) as Promise<boolean>,
        }
        const primer = data.primer
        const made = await convertPdf(data.bytes, {
          rules: data.rules, fileName: data.fileName, stored: data.stored, engine: async () => engine, draw,
          ...(primer ? { phoneKind: { primer: () => primer.kind } } : {}),
          ...(data.labels ? { labels: (pages: unknown[]) => call('labels', [pages]) as Promise<never> } : {}),
          onProgress: progress => post({ tinct: PDF_CONVERT_TAG, type: 'progress', progress }),
        })
        const { images: _images, ...result } = made
        post({ tinct: PDF_CONVERT_TAG, type: 'done', result })
      } catch (error) {
        post({ tinct: PDF_CONVERT_TAG, type: 'failed', error: String((error as Error)?.message || error) })
      }
    })()
  })
  post({ tinct: PDF_CONVERT_TAG, type: 'ready' })
}
