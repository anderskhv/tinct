/**
 * A PDF printed with the reader's highlights and notes (approved mockup, Anders, 26 Dec 2026). Every page is drawn
 * afresh from the file, so no theme or zoom reaches the paper; the browser's own print window prints it or saves it as
 * a PDF. All of it happens on this device: nothing is sent anywhere.
 */
import { loadPdfEngine } from '../../userBook/pdfEdition'
import type { PdfOriginalDocument } from './PdfOriginalSurface'

export type PdfPrintLayout = 'beside' | 'after'
export interface PdfPrintOptions { layout: PdfPrintLayout; highlights: boolean; notes: boolean; answers: boolean; pages: 'all' | 'marked' }
export interface PdfPrintMark { page: number; text: string; rects: number[][]; color: string; note?: string; at: number }
/** `rects`: [page, x, y, w, h] as shares of the page. `own`: the reader's own note, else a kept AI answer. */
export interface PdfPrintCard { page: number | null; text: string; body: string; rects: number[][]; own: boolean; label: string; at: number }
export interface PdfPrintNote { number: number; label: string; quote: string; body: string; y: number; color: string }
export interface PdfPrintPage { page: number; /** `line`: a passage with a note and no highlight, underlined so the note has something to point at. */ washes: Array<{ rect: number[]; color: string; line?: boolean }>; notes: PdfPrintNote[] }

const INK: Record<string, string> = { amber: '#e0b23c', rose: '#d9798b', sage: '#6fae6b', sky: '#5f9fd8', lavender: '#a07fd0' }
const NEUTRAL = '#8b8374'
const inkOf = (color: string) => INK[color] ?? INK.amber
const plain = (text: string) => text.replace(/^#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^[ \t]*[-*]\s+/gm, '• ').trim()

/** What goes on each printed page, in the order it is read. */
export function pdfPrintPages(total: number, marks: PdfPrintMark[], cards: PdfPrintCard[], options: PdfPrintOptions): PdfPrintPage[] {
  const pages = new Map<number, { washes: PdfPrintPage['washes']; notes: Array<Omit<PdfPrintNote, 'number'> & { at: number }> }>()
  const at = (page: number) => { let entry = pages.get(page); if (!entry) pages.set(page, entry = { washes: [], notes: [] }); return entry }
  const inside = (page: number | null): page is number => Number.isInteger(page) && page! >= 1 && page! <= total
  const said = new Set<string>()
  for (const mark of [...marks].sort((a, b) => a.page - b.page)) {
    if (!inside(mark.page)) continue
    if (options.highlights) for (const rect of mark.rects) at(mark.page).washes.push({ rect, color: inkOf(mark.color) })
    const note = mark.note?.trim()
    // A passage over two pages is kept once for each: its note is printed with the first.
    const key = JSON.stringify([mark.text, mark.at])
    if (options.notes && note && !said.has(key)) {
      said.add(key)
      if (!options.highlights) for (const rect of mark.rects) at(mark.page).washes.push({ rect, color: NEUTRAL, line: true })
      at(mark.page).notes.push({ label: 'Note', quote: mark.text.trim(), body: note, y: mark.rects[0]?.[1] ?? 0, color: inkOf(mark.color), at: mark.at })
    }
  }
  for (const card of cards) {
    if (!inside(card.page) || !card.body.trim() || !(card.own ? options.notes : options.answers)) continue
    for (const [page, ...rect] of card.rects) if (page === card.page) at(page).washes.push({ rect, color: NEUTRAL, line: true })
    at(card.page).notes.push({ label: card.label, quote: card.text.trim(), body: card.own ? card.body.trim() : plain(card.body), y: card.rects[0]?.[2] ?? 0, color: NEUTRAL, at: card.at })
  }
  const numbers = options.pages === 'all' ? Array.from({ length: total }, (_, index) => index + 1) : [...pages.keys()].sort((a, b) => a - b)
  return numbers.map(page => ({ page, washes: pages.get(page)?.washes ?? [],
    notes: (pages.get(page)?.notes ?? []).sort((a, b) => a.y - b.y || a.at - b.at).map(({ at: _at, ...note }, index) => ({ number: index + 1, ...note })) }))
}

const noteHeight = (note: PdfPrintNote) => (note.label === 'Note' ? 0 : 5) + 5.4 * note.body.split('\n').reduce((lines, line) => lines + Math.max(1, Math.ceil(line.length / 27)), 0)
const SHEET = { page: 128, room: 240 } // millimetres: the page beside its notes, and the height a sheet can hold
/** Space above each note beside a page, in millimetres, so it stands by its passage; the notes only stack when they are too many. */
export function besideGaps(notes: PdfPrintNote[], pageHeight: number): number[] {
  let bottom = 0
  const gaps = notes.map((note, index) => {
    const top = Math.max(note.y * pageHeight, bottom + (index ? 4 : 0)), gap = top - bottom
    bottom = top + noteHeight(note)
    return gap
  })
  return bottom <= SHEET.room ? gaps : notes.map((_, index) => index ? 4 : 0)
}

/** Every note stands within a line or so of its passage. */
export function besideLevel(notes: PdfPrintNote[], gaps: number[], pageHeight: number): boolean {
  let bottom = 0
  return notes.every((note, index) => { const top = bottom + gaps[index]; bottom = top + noteHeight(note); return Math.abs(top - note.y * pageHeight) <= 6 })
}

const SHEET_CSS = `
  .pdf-print { color: #211d17; font: 11pt/1.4 'EB Garamond', Georgia, serif; text-align: left; print-color-adjust: exact; -webkit-print-color-adjust: exact }
  .pdf-print section { break-after: page }
  .pdf-print section:last-child { break-after: auto }
  .pdf-print .is-beside { display: flex; gap: 5mm; align-items: flex-start }
  .pdf-print .is-beside > figure { flex: none }
  .pdf-print figure { position: relative; margin: 0 auto }
  .pdf-print .is-beside figure { margin: 0 }
  .pdf-print img { display: block; width: 100%; height: auto }
  .pdf-print figure i { position: absolute; opacity: .38 }
  .pdf-print figure b { position: absolute; right: 0; font: 600 9pt/1 'EB Garamond', Georgia, serif }
  .pdf-print aside { flex: 1; min-width: 0 }
  .pdf-print article { position: relative; break-inside: avoid }
  .pdf-print article > b { position: absolute; left: -3.5mm; font: 600 9pt/1.7 'EB Garamond', Georgia, serif }
  .pdf-print article h3 { margin: 0; color: #6b6253; font: italic 400 10pt/1.4 'EB Garamond', Georgia, serif }
  .pdf-print article p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere }
  .pdf-print article p.is-quote { font-style: italic; color: #5b5345 }
  .pdf-print .is-notes { padding-left: 5mm }
  .pdf-print .is-notes h2 { margin: 0 0 6mm; font: 500 15pt/1.2 'EB Garamond', Georgia, serif }
  .pdf-print .is-notes article { margin-bottom: 5mm }`

const CSS = `
@media screen { .pdf-print:not(.is-preview) { display: none } }
@media print {
  @page { margin: 12mm }
  html, body { position: static !important; width: auto !important; height: auto !important; min-height: 0 !important; overflow: visible !important; background: #fff !important }
  body > :not(.pdf-print) { display: none !important }
}`

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

function article(note: PdfPrintNote, quote: boolean, numbered: boolean): HTMLElement {
  const node = element('article')
  if (numbered) node.append(element('b', '', String(note.number)))
  // The reader's own words need no label; an AI answer always says what it is.
  if (note.label !== 'Note') node.append(element('h3', '', note.label))
  if (quote && note.quote) node.append(element('p', 'is-quote', `“${note.quote}”`))
  node.append(element('p', '', note.body))
  return node
}

/** One PDF page on paper: `ratio` is its height over its width. */
export function printSections(entry: PdfPrintPage, src: string, ratio: number, layout: PdfPrintLayout): HTMLElement[] {
  const figure = element('figure'), image = element('img')
  image.src = src; image.alt = `Page ${entry.page}`
  figure.append(image)
  for (const { rect: [x, y, w, h], color, line } of entry.washes) {
    const wash = element('i')
    Object.assign(wash.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, ...(line ? { borderBottom: `.35mm solid ${color}`, opacity: '1' } : { background: color }) })
    figure.append(wash)
  }
  const width = Math.min(SHEET.page, SHEET.room / ratio), gaps = besideGaps(entry.notes, width * ratio)
  // A note level with its passage needs no number; pushed away from it, or on the next sheet, it does.
  const numbered = layout === 'after' || !besideLevel(entry.notes, gaps, width * ratio)
  let last = -1
  if (numbered) for (const note of entry.notes) {
    // Two notes on one line stay apart.
    const top = Math.max(note.y, last < 0 ? 0 : last + .02); last = top
    const number = element('b', '', String(note.number)); number.style.top = `${Math.min(top, .97) * 100}%`; figure.append(number)
  }
  const section = element('section')
  if (layout === 'beside') {
    const aside = element('aside')
    section.className = 'is-beside'; figure.style.width = `${width}mm`
    entry.notes.forEach((note, index) => { const node = article(note, false, numbered); node.style.marginTop = `${gaps[index].toFixed(1)}mm`; aside.append(node) })
    section.append(figure, aside)
    return [section]
  }
  figure.style.width = `min(100%, ${(SHEET.room / ratio).toFixed(1)}mm)`
  section.append(figure)
  if (!entry.notes.length) return [section]
  const notes = element('section', 'is-notes')
  notes.append(element('h2', '', `Notes on page ${entry.page}`), ...entry.notes.map(note => article(note, true, true)))
  return [section, notes]
}

/** About 170 dots an inch on A4: sharp print at a size a long book can hold in memory. */
const PRINT_WIDTH = 1400

type OpenPdf = PdfOriginalDocument & { destroy?: () => Promise<void> }
async function openPdf(bytes: ArrayBuffer): Promise<OpenPdf> {
  const engine = await loadPdfEngine()
  return await (engine.pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)), isEvalSupported: false, verbosity: 0 }).promise as unknown as Promise<OpenPdf>)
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

export interface PrintPreview { sheets: (entry: PdfPrintPage, layout: PdfPrintLayout) => Promise<HTMLElement>; dispose: () => void }

/** The sheets one page prints on, drawn small in the window: the same elements and rules as the paper's own. */
export async function openPrintPreview(bytes: ArrayBuffer): Promise<PrintPreview> {
  const pdf = await openPdf(bytes), drawn = new Map<number, Promise<{ url: string; ratio: number }>>()
  return {
    sheets: async (entry, layout) => {
      let page = drawn.get(entry.page)
      if (!page) drawn.set(entry.page, page = drawPage(pdf, entry.page, 700))
      const { url, ratio } = await page
      const root = element('div', 'pdf-print is-preview')
      root.append(element('style', '', SHEET_CSS), ...printSections(entry, url, ratio, layout).map(section => { const sheet = element('div', 'pdf-print-sheet'); sheet.append(section); return sheet }))
      return root
    },
    dispose: () => { for (const page of drawn.values()) void page.then(({ url }) => URL.revokeObjectURL(url), () => {}); void pdf.destroy?.().catch(() => {}) },
  }
}

export interface PreparedPrint { print: () => void; dispose: () => void }

/** Draws the pages one by one and lays the document out beside the reader, unseen; null when `signal` stopped it. */
export async function preparePdfPrint(bytes: ArrayBuffer, plan: PdfPrintPage[], layout: PdfPrintLayout, title: string,
  onProgress: (done: number) => void, signal: AbortSignal): Promise<PreparedPrint | null> {
  const pdf = await openPdf(bytes)
  const root = element('div', 'pdf-print'), style = element('style', '', CSS + SHEET_CSS), urls: string[] = [], before = document.title
  root.setAttribute('aria-hidden', 'true')
  const dispose = () => { root.remove(); style.remove(); urls.splice(0).forEach(url => URL.revokeObjectURL(url)) }
  try {
    for (const [index, entry] of plan.entries()) {
      if (signal.aborted) { dispose(); return null }
      const { url, ratio } = await drawPage(pdf, entry.page, PRINT_WIDTH); urls.push(url)
      root.append(...printSections(entry, url, ratio, layout))
      onProgress(index + 1)
    }
    if (signal.aborted) { dispose(); return null }
    document.head.append(style); document.body.append(root)
    await Promise.all([...root.querySelectorAll('img')].map(image => image.decode().catch(() => {})))
    return {
      // The file name offered for "Save as PDF" is the page's title.
      print: () => { document.title = title; window.addEventListener('afterprint', () => { document.title = before }, { once: true }); window.print() },
      dispose: () => { if (document.title === title) document.title = before; dispose() },
    }
  } catch (error) { dispose(); throw error } finally { void pdf.destroy?.().catch(() => {}) }
}
