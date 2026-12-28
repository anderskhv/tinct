/**
 * A scanned PDF's text, read from its page images by the account (OCR, worker/ownOcrCoordinator.ts),
 * started by itself for Premium and the trial (Anders, 3 Nov 2026: "fix this once and for all, I'd rather
 * have some costs and a good cx than a ton of patches").
 *
 * Why: a scan often carries a hidden text layer made by its scanner's OCR. Tinct used to trust any such
 * layer, so "The Case for Christ" read "pOltrayed", "Andthis", "1 think", lost its drop caps and ran its
 * section headings into paragraphs, while its page images were sharp. Page images read by the vision
 * model give the drop caps, headings and footnotes back. So every scanned PDF is recognised, with a text
 * layer or without: a scan without one is any PDF whose scan found no text (`textPages` 0); one with a
 * layer is a PDF whose sampled pages are each a single full-page image (`isImageScan`).
 *
 * One job per book and page load, in the background: started after the book
 * opens in any view (its pages too), and tried again while it is open when the account copy is not in yet or the
 * account does not answer. Convert waits for it with its progress (waitForPageText), never without an end. Page images drawn and sent only while the page is in front (pdf-ocr.js run, the viewer's own
 * job, so a job begun in either goes on in the other and on the reader's other devices). Free accounts,
 * signed out, offline, the switch off (404) or a month's ceiling reached: nothing is started and the
 * book reads as before. When the text is ready it is kept on the book's record in place of the text
 * layer's conversion; the next open reads it, at the same PDF page (the place moves by page:
 * pdfEditions.ts readPdfTextPlace, as for any change of converter).
 */
import type { UserBookEdition } from './userEdition'

/** Pages sampled to tell a scan with a text layer from a PDF with text of its own. */
export function samplePages(count: number): number[] {
  if (!(count > 0)) return []
  return [...new Set([1, Math.min(count, 8), Math.ceil(count / 2)])].filter(n => n >= 1 && n <= count).sort((a, b) => a - b)
}

/** pdf.js operator codes this reads (pdfjsLib.OPS). */
export interface PdfOps { save: number; restore: number; transform: number; paintImageXObject: number; paintInlineImageXObject: number; paintImageMaskXObject?: number }

/** A page drawn as one image over at least 85% of it: a scanned page (pdf-scan.js pagePictures uses the same share). */
export function isFullPageImage(fnArray: readonly number[], argsArray: readonly unknown[], view: readonly number[], OPS: PdfOps): boolean {
  const area = Math.abs((view[2] - view[0]) * (view[3] - view[1])) || 1
  type M = [number, number, number, number, number, number]
  const times = (m: M, n: M): M => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]]
  let ctm: M = [1, 0, 0, 1, 0, 0]
  const stack: M[] = []
  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i]
    const args = argsArray[i] as number[] | undefined
    if (fn === OPS.save) stack.push(ctm)
    else if (fn === OPS.restore) ctm = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) ctm = times(args.slice(0, 6) as M, ctm)
    else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || (OPS.paintImageMaskXObject !== undefined && fn === OPS.paintImageMaskXObject)) {
      if (Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]) / area >= 0.85) return true
    }
  }
  return false
}

interface OpsPage { view: number[]; getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[] }>; cleanup?: () => void }
interface OpsDocument { numPages: number; getPage(n: number): Promise<OpsPage> }

/** Every sampled page a full-page image: a scan, whatever text layer it carries. */
export async function isImageScan(pdf: OpsDocument, OPS: PdfOps): Promise<boolean> {
  const pages = samplePages(pdf.numPages)
  if (!pages.length) return false
  for (const n of pages) {
    const page = await pdf.getPage(n)
    try {
      const ops = await page.getOperatorList()
      if (!isFullPageImage(ops.fnArray, ops.argsArray, page.view, OPS)) return false
    } finally { page.cleanup?.() }
  }
  return true
}

/** The account's answer about a book's job (pdf-ocr.js api().status; worker routes/userBooks.ts). */
export interface ScanJobStatus { state?: string; tier?: string | null; stored?: boolean; reason?: string }
export interface ScanOcrApi {
  status(hex: string): Promise<ScanJobStatus | null | undefined>
  edition(hex: string): Promise<UserBookEdition | null>
}

export type ScanRecognitionOutcome = 'kept' | 'started' | 'free' | 'off' | 'unavailable' | 'paused' | 'not-stored'

/**
 * Decide and run one book's recognition. `run` sends the missing pages and waits for the text
 * (pdf-ocr.js run); `keep` stores the recognised text on the book's record.
 */
export async function recogniseScan(hex: string, deps: {
  api: ScanOcrApi
  run: () => Promise<UserBookEdition | null>
  keep: (edition: UserBookEdition) => Promise<void>
}): Promise<ScanRecognitionOutcome> {
  const status = await deps.api.status(hex)
  // 404: the switch is off. Undefined: offline or busy (tried again next open).
  if (status === null) return 'off'
  if (!status || typeof status.state !== 'string') return 'unavailable'
  if (status.state === 'done') {
    const edition = await deps.api.edition(hex)
    if (!edition) return 'unavailable'
    await deps.keep(edition)
    return 'kept'
  }
  // The plan could not be read just now: not the same as having none.
  if (status.tier === null) return 'unavailable'
  if (status.tier !== 'premium' && status.tier !== 'trial') return 'free'
  // The account copy is still on its way (a book just added): the next open starts it.
  if (status.stored === false) return 'not-stored'
  // A month's ceiling: the account resumes it when the month turns (the next open after that).
  if (status.state === 'paused' && status.reason !== 'premium_required') return 'paused'
  const edition = await deps.run()
  if (edition) await deps.keep(edition)
  return edition ? 'kept' : 'started'
}

/** Where one book's reading stands, for a reader who waits for its text. */
export type PageReadingPhase = 'checking' | 'storing' | 'preparing' | 'reading' | 'later' | 'ended'
export interface PageReadingState { phase: PageReadingPhase; done: number; total: number }
export interface PageReading {
  state: PageReadingState
  /** The text, or null when this page load brings none. */
  text: Promise<UserBookEdition | null>
  /** Someone waits: a reading that has not begun yet begins now. */
  hurry(): void
}

/** The job's own status (pdf-ocr.js run) as a reader is told it: pages drawn and sent, then pages read. */
export function pageReadingState(status: unknown, local: Record<string, unknown> = {}): PageReadingState {
  const s = (status ?? {}) as Record<string, unknown>, n = (value: unknown) => typeof value === 'number' && value > 0 ? value : 0
  const total = n(s.pages), sent = Math.min(total, Math.max(n(local.prepared), n(s.uploaded) + n(s.blank)))
  return sent < total ? { phase: 'preparing', done: sent, total } : { phase: 'reading', done: Math.min(total, n(s.done) + n(s.failed) + n(s.blank)), total }
}

/** Tried again while the book is open: the account copy not in yet, the account busy, the connection gone. */
export const READING_RETRY_MS = [5_000, 10_000, 20_000, 40_000, 60_000, 60_000, 60_000] as const

/**
 * One book's reading for as long as the page is open. `attempt` is one try (recogniseScan); `later` outcomes are
 * tried again, the others end it.
 */
export function startPageReading(options: {
  delay: number
  attempt: (report: (state: PageReadingState) => void) => Promise<{ outcome: ScanRecognitionOutcome; edition: UserBookEdition | null }>
  retry?: readonly number[]
}): PageReading {
  let wake: () => void = () => {}
  const pause = (ms: number) => new Promise<void>(resolve => { const timer = setTimeout(resolve, ms); wake = () => { clearTimeout(timer); resolve() } })
  const reading: PageReading = { state: { phase: 'checking', done: 0, total: 0 }, text: Promise.resolve(null), hurry: () => wake() }
  reading.text = (async () => {
    await pause(options.delay)
    for (const wait of [...(options.retry ?? READING_RETRY_MS), null]) {
      reading.state = { phase: 'checking', done: 0, total: 0 }
      const { outcome, edition } = await options.attempt(state => { reading.state = state }).catch(() => ({ outcome: 'unavailable' as const, edition: null }))
      if (edition) return edition
      if (outcome !== 'not-stored' && outcome !== 'unavailable' || wait === null) return null
      reading.state = { phase: outcome === 'not-stored' ? 'storing' : 'later', done: 0, total: 0 }
      await pause(wait)
    }
    return null
  })().finally(() => { reading.state = { ...reading.state, phase: 'ended' } })
  return reading
}

/** How long Convert waits (seconds the page is in front): for a first answer, for the account copy, for the next page, and in all. */
export const READING_PATIENCE = { answer: 12, storing: 20, still: 45, paceAfter: 20, longest: 180 } as const

/**
 * The page-read text for a reader who asked for the Tinct book, or null to go on with the PDF's own text layer:
 * when there will be none, when it stands still, and when the pages left would take too long. The reading goes on
 * in the background then, and its text is there at the next open. Nobody waits without an end.
 */
export async function waitForPageText(reading: PageReading, options: {
  onProgress?: (state: PageReadingState) => void
  visible?: () => boolean
  tickMs?: number
} = {}): Promise<UserBookEdition | null> {
  const patience = READING_PATIENCE, tickMs = options.tickMs ?? 1000
  let over = false
  const given = reading.text.finally(() => { over = true })
  const tired = (async () => {
    let waited = 0, still = 0, storing = 0, seen = '', began: { at: number; done: number } | null = null
    while (!over) {
      await new Promise(resolve => setTimeout(resolve, tickMs))
      if (over) break
      const { state } = reading, mark = `${state.phase}:${state.done}`
      if (state.phase === 'later') return
      if (mark !== seen) { seen = mark; still = 0; options.onProgress?.(state) }
      // A page in the background neither sends nor asks: the clock stops with it.
      if (options.visible && !options.visible()) continue
      waited++; still++
      if (state.phase === 'checking' && still >= patience.answer) return
      if (state.phase === 'storing' && ++storing >= patience.storing) return
      if (still >= patience.still || waited >= patience.longest) return
      if (state.phase === 'reading') {
        began ??= { at: waited, done: state.done }
        const spent = waited - began.at, read = state.done - began.done
        if (spent >= patience.paceAfter && read > 0 && waited + (state.total - state.done) * spent / read > patience.longest) return
      }
    }
  })().then(() => null)
  return Promise.race([given, tired]).finally(() => { over = true })
}
