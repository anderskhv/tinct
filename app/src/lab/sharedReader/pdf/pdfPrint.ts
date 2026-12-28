/**
 * A PDF's own pages on paper (approved drawing, Anders, 27 Dec 2026), one after another, with the reader's highlights on
 * them and each note beside the line it was made on. Every page is drawn afresh from the file, so no theme or zoom reaches
 * the paper; the browser's own print window prints it or saves it as a PDF. All of it happens on this device.
 */
import { loadPdfEngine } from '../../userBook/pdfEdition'
import { answerMarkdown, element, layPaper, noteNode, paperReady, printInk, PRINT_NEUTRAL, type PreparedPrint, type PrintChoices, type PrintNote } from '../../print/printPaper'
import type { PdfOriginalDocument } from './PdfOriginalSurface'

export interface PdfPrintMark { page: number; text: string; rects: number[][]; color: string; note?: string; at: number }
/** `rects`: [page, x, y, w, h] as shares of the page. `own`: the reader's own note, else a kept AI answer. */
export interface PdfPrintCard { page: number | null; body: string; rects: number[][]; own: boolean; label: string; at: number }
export interface PdfPrintPage { page: number; /** `line`: a passage with a note and no highlight, underlined so the note has something to point at. */ washes: Array<{ rect: number[]; color: string; line?: boolean }>; /** `y`: how far down the page its passage starts. */ notes: Array<PrintNote & { y: number }> }
/** Which pages: from and to, or only those with something on them. */
export type PdfPrintRange = { from: number; to: number } | 'marked'

/** What goes on each printed page, in the order it is read. */
export function pdfPrintPages(total: number, marks: PdfPrintMark[], cards: PdfPrintCard[], choices: PrintChoices, range: PdfPrintRange): PdfPrintPage[] {
  const pages = new Map<number, { washes: PdfPrintPage['washes']; notes: Array<PdfPrintPage['notes'][number] & { at: number }> }>()
  const at = (page: number) => { let entry = pages.get(page); if (!entry) pages.set(page, entry = { washes: [], notes: [] }); return entry }
  const inside = (page: number | null): page is number => Number.isInteger(page) && page! >= 1 && page! <= total
  const said = new Set<string>()
  for (const mark of [...marks].sort((a, b) => a.page - b.page)) {
    if (!inside(mark.page)) continue
    for (const rect of mark.rects) at(mark.page).washes.push({ rect, color: printInk(mark.color).wash })
    const body = mark.note?.trim()
    // A passage over two pages is kept once for each: its note is printed with the first.
    const key = JSON.stringify([mark.text, mark.at])
    if (choices.notes && body && !said.has(key)) {
      said.add(key)
      at(mark.page).notes.push({ body, y: mark.rects[0]?.[1] ?? 0, line: printInk(mark.color).line, at: mark.at })
    }
  }
  for (const card of cards) {
    if (!inside(card.page) || !card.body.trim() || !(card.own ? choices.notes : choices.answers)) continue
    for (const [page, ...rect] of card.rects) if (page === card.page) at(page).washes.push({ rect, color: PRINT_NEUTRAL, line: true })
    at(card.page).notes.push({ ...(card.own ? {} : { label: card.label }), body: card.own ? card.body : answerMarkdown(card.body), y: card.rects[0]?.[2] ?? 0, line: PRINT_NEUTRAL, at: card.at })
  }
  const numbers = range === 'marked' ? [...pages.keys()].sort((a, b) => a - b)
    : Array.from({ length: Math.max(0, Math.min(total, range.to) - Math.max(1, range.from) + 1) }, (_, index) => Math.max(1, range.from) + index)
  return numbers.map(page => ({ page, washes: pages.get(page)?.washes ?? [],
    notes: (pages.get(page)?.notes ?? []).sort((a, b) => a.y - b.y || a.at - b.at).map(({ at: _at, ...note }) => note) }))
}

/** The height a sheet of paper holds, millimetres. */
const SHEET = 235

/** One PDF page: `ratio` is its height over its width. Each note is a float set where its passage starts (printPaper.ts). */
export function printSheet(entry: PdfPrintPage, src: string, ratio: number): HTMLElement {
  const sheet = element('div', 'pr-sheet'), image = element('img')
  image.src = src; image.alt = `Page ${entry.page}`
  sheet.style.setProperty('--fits', `${(SHEET / ratio).toFixed(1)}mm`)
  sheet.append(image)
  for (const { rect: [x, y, w, h], color, line } of entry.washes) {
    const wash = element('mark', line ? 'is-line' : '')
    Object.assign(wash.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` })
    if (!line) wash.style.setProperty('--wash', color)
    sheet.append(wash)
  }
  // The page's height, in pieces with the notes between them. Padding is a share of the width, whatever the paper.
  let down = 0
  const piece = (to: number) => { const node = element('div'); node.style.paddingTop = `${((to - down) * ratio * 100).toFixed(3)}%`; sheet.append(node); down = to }
  for (const note of entry.notes) { piece(Math.max(down, Math.min(1, note.y))); sheet.append(noteNode(note)) }
  piece(1)
  return sheet
}

/** About 170 dots an inch on A4: sharp print at a size a long book can hold in memory. */
const PRINT_WIDTH = 1400

type OpenPdf = PdfOriginalDocument & { destroy?: () => Promise<void> }
async function openPdf(bytes: ArrayBuffer): Promise<OpenPdf> {
  const engine = await loadPdfEngine()
  return await (engine.pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false, isOffscreenCanvasSupported: false, verbosity: 0 }).promise as unknown as Promise<OpenPdf>)
}
async function drawPage(pdf: OpenPdf, number: number, width: number): Promise<{ url: string; ratio: number }> {
  const page = await pdf.getPage(number), base = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: width / base.width })
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas')
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: context, viewport }).promise
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .88))
  canvas.width = canvas.height = 0
  if (!blob) throw new Error('Page not drawn')
  return { url: URL.createObjectURL(blob), ratio: base.height / base.width }
}

/** Draws the pages one by one and lays the paper out, unseen; null when `signal` stopped it. */
export async function preparePdfPrint(bytes: ArrayBuffer, plan: PdfPrintPage[], title: string,
  onProgress: (done: number, total: number) => void, signal: AbortSignal): Promise<PreparedPrint | null> {
  const pdf = await openPdf(bytes)
  const root = element('div', 'is-pdf'), chapter = element('section', 'pr-chapter'), urls: string[] = []
  root.append(chapter)
  root.classList.toggle('is-bare', !plan.some(entry => entry.notes.length))
  const release = () => urls.splice(0).forEach(url => URL.revokeObjectURL(url))
  try {
    for (const [index, entry] of plan.entries()) {
      if (signal.aborted) { release(); return null }
      onProgress(index, plan.length)
      const { url, ratio } = await drawPage(pdf, entry.page, PRINT_WIDTH); urls.push(url)
      chapter.append(printSheet(entry, url, ratio))
    }
    if (signal.aborted) { release(); return null }
    const ready = layPaper(root, title, release)
    await paperReady(root)
    if (signal.aborted) { ready.dispose(); return null }
    return ready
  } catch (error) { release(); throw error } finally { void pdf.destroy?.().catch(() => {}) }
}
