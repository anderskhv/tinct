import type { PdfOriginalPage } from './PdfOriginalSurface'

/**
 * A scan's recognised text lies unseen over a picture of the page, and its boxes are often narrower than the printed
 * words (Anders, 28 Dec 2026: a mark stopped inside "pow|er"). On such a page each piece of the text layer is widened to
 * the ink it stands on, so the selection, a double-click, new marks and the voice's word all cover the printed word.
 * Places saved from the narrow boxes are widened the same way as they are drawn; what is stored never changes. A page
 * whose text is really drawn is left exactly as it is.
 */
type Item = Awaited<ReturnType<PdfOriginalPage['getTextContent']>>['items'][number]
type View = { width: number; height: number; transform: number[] }
type Ops = { fnArray: number[]; argsArray: unknown[] }
type OpsPage = PdfOriginalPage & { getOperatorList?: () => Promise<Ops>; _intentStates?: Map<unknown, { operatorList?: Ops & { lastChunk?: boolean } | null }> }
/** A word's edge on a line at `y` (fractions of the page): where the recognised box had it, and where the ink has it. */
type Edge = { y: number; from: number; to: number }
type Ink = { data: Uint8ClampedArray; width: number; height: number; dark: number }

const edges = new WeakMap<Element, { left: Edge[]; right: Edge[] }>()
/** pdf.js's numbers for these operators (the vendored 3.11). */
const OPS = { save: 10, restore: 11, transform: 12, setTextRenderingMode: 38, showText: 44, showSpacedText: 45, nextLineShowText: 46, nextLineSetSpacingShowText: 47,
  paintFormXObjectBegin: 74, paintFormXObjectEnd: 75, paintImageMaskXObject: 83, paintImageXObject: 85, paintInlineImageXObject: 86 }

/** Whether the page is a picture whose words are hidden: drawn unseen, or under the picture. */
export function pdfPageIsScan(list: Ops, view: View): boolean {
  const texts = new Set([OPS.showText, OPS.showSpacedText, OPS.nextLineShowText, OPS.nextLineSetSpacingShowText])
  const images = new Set([OPS.paintImageMaskXObject, OPS.paintImageXObject, OPS.paintInlineImageXObject])
  const times = (m: number[], n: number[]) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], 0, 0]
  let state = { mode: 0, matrix: view.transform }, seen = 0, hidden = 0, picture = 0
  const stack: Array<typeof state> = []
  list.fnArray.forEach((fn, i) => {
    const args = list.argsArray[i] as unknown[] | null
    if (fn === OPS.save || fn === OPS.paintFormXObjectBegin) {
      stack.push(state)
      if (fn !== OPS.save && Array.isArray(args?.[0]) && (args[0] as number[]).length >= 6) state = { ...state, matrix: times(state.matrix, args[0] as number[]) }
    } else if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) state = stack.pop() ?? state
    else if (fn === OPS.transform && args && args.length >= 6) state = { ...state, matrix: times(state.matrix, args as number[]) }
    else if (fn === OPS.setTextRenderingMode) state = { ...state, mode: Number(args?.[0]) || 0 }
    else if (texts.has(fn)) { if (state.mode === 3 || state.mode === 7) hidden++; else seen++ }
    else if (images.has(fn)) {
      const area = Math.abs(state.matrix[0] * state.matrix[3] - state.matrix[1] * state.matrix[2]) / (view.width * view.height)
      picture += area
      if (area > .5) { hidden += seen; seen = 0 }
    }
  })
  return picture > .5 && hidden > seen
}

/** The drawn page's pixels, small, and the level below which one counts as ink. */
function pageInk(canvas: HTMLCanvasElement): Ink | null {
  const width = Math.min(canvas.width, 1600), height = Math.round(width * canvas.height / canvas.width)
  const small = document.createElement('canvas')
  small.width = width; small.height = height
  const context = small.getContext('2d', { willReadFrequently: true })
  if (!context?.drawImage || !width || !height) return null
  context.drawImage(canvas, 0, 0, width, height)
  const { data } = context.getImageData(0, 0, width, height), levels = new Uint32Array(256)
  small.width = small.height = 0
  for (let i = 0; i < data.length; i += 4 * 7) levels[data[i + 1]]++
  // The paper is the page's commonest light level; ink is clearly darker than it.
  let paper = 255
  for (let level = 128; level < 256; level++) if (levels[level] > levels[paper]) paper = level
  return { data, width, height, dark: paper * .68 }
}

/** Where the printed word beginning before `x` ends: its ink followed across gaps narrower than a space, up to `limit`.
 *  Up to another word the way is known; past a line's last word only narrower gaps are followed. */
function inkEnd(ink: Ink, x: number, limit: number, top: number, bottom: number, size: number, bounded: boolean): number {
  const y0 = Math.max(0, Math.round(top)), y1 = Math.min(ink.height - 1, Math.round(bottom)), gap = Math.max(3, size * (bounded ? .26 : .2))
  const dark = (column: number) => { for (let y = y0; y <= y1; y++) if (ink.data[(y * ink.width + column) * 4 + 1] < ink.dark) return true; return false }
  let last = -1
  for (let column = Math.max(0, Math.floor(x - gap)); column < Math.min(ink.width, limit); column++) {
    if (dark(column)) last = column
    else if (column - Math.max(last, x - gap) > gap) break
  }
  return Math.max(x, last + 1)
}

/** Widen a scanned page's recognised words to their ink. Called once the page and its text layer are drawn. */
export async function fitPdfScanText(sheet: Element, layer: HTMLElement, canvas: HTMLCanvasElement, page: PdfOriginalPage, items: readonly Item[], view: View): Promise<void> {
  edges.delete(sheet)
  const readOps = (page as OpsPage).getOperatorList
  if (!readOps || !items.length) return
  // What the page was just drawn from, when pdf.js still has it: asking for the list again opens the page's picture twice.
  const drawn = [...(page as OpsPage)._intentStates?.values() ?? []].find(state => state.operatorList?.lastChunk)?.operatorList
  const list = drawn ?? await readOps.call(page).catch(() => null)
  if (!list || !pdfPageIsScan(list, view)) return
  const ink = pageInk(canvas), bounds = layer.getBoundingClientRect()
  if (!ink || !bounds.width || !bounds.height) return
  const [a, b, c, d, e, f] = view.transform, scale = ink.width / view.width, across = ink.width / bounds.width
  const words = [...layer.querySelectorAll<HTMLElement>('span[data-pdf-item]:not([data-pdf-side])')].flatMap(span => {
    const item = items[Number(span.dataset.pdfItem)], node = span.firstChild, box = span.getBoundingClientRect()
    if (!item || node?.nodeType !== Node.TEXT_NODE || box.width <= 0) return []
    const [, , tc, td, x, y] = item.transform
    return [{ span, node: node as Text, left: (box.left - bounds.left) * across, right: (box.right - bounds.left) * across, base: (b * x + d * y + f) * scale, size: Math.hypot(a * tc + c * td, b * tc + d * td) * scale }]
  })
  const fits = words.flatMap(word => {
    const { left, right, base, size } = word
    let limit = right + (right - left) * .35 + size * .6, bounded = false
    for (const other of words) if (other !== word && other.left > left && other.left >= right - size * .3 && Math.abs(other.base - base) < Math.max(size, other.size) * .6) { limit = Math.min(limit, other.left - size * .06); bounded = true }
    const end = inkEnd(ink, right, limit, base - size * .7, base + size * .05, size, bounded)
    return end - right > size * .04 ? [{ ...word, ratio: (end - left) / (right - left) }] : []
  })
  const found = { left: [] as Edge[], right: [] as Edge[] }
  for (const { span, node, left, ratio } of fits) {
    const start = left / ink.width, range = document.createRange(), box = span.getBoundingClientRect(), y = (box.top + box.height / 2 - bounds.top) / bounds.height
    for (const match of node.data.matchAll(/\S+/gu)) {
      range.setStart(node, match.index); range.setEnd(node, match.index + match[0].length)
      const rect = range.getBoundingClientRect()
      for (const [side, at] of [['left', rect.left], ['right', rect.right]] as const) {
        const from = (at - bounds.left) / bounds.width
        found[side].push({ y, from, to: start + (from - start) * ratio })
      }
    }
  }
  for (const { span, ratio } of fits) {
    span.style.transform = `scaleX(${ratio}) ${span.style.transform}`
    // Above the unseen space that begins where the narrow box ended: a press on the word's last letter is on the word.
    span.style.zIndex = '1'
  }
  if (fits.length) edges.set(sheet, found)
}

export const pdfPageFitted = (sheet: Element | null | undefined) => !!sheet && edges.has(sheet)

/** A saved place's box (x, y, width, height as fractions of its page) as it is drawn: its ends on the printed words. */
export function fitPdfScanRect<T extends number[]>(sheet: Element | null | undefined, rect: T): T {
  const known = sheet && edges.get(sheet)
  if (!known) return rect
  const [x, y, width, height] = rect
  const fit = (at: number, side: Edge[]) => {
    let best = .003, to = at
    for (const edge of side) {
      if (edge.y < y || edge.y > y + height) continue
      // A place saved from the widened words is already right: the nearer of the two edges says which this is.
      if (Math.abs(at - edge.to) < best) { best = Math.abs(at - edge.to); to = at }
      if (Math.abs(at - edge.from) < best) { best = Math.abs(at - edge.from); to = edge.to }
    }
    return to
  }
  const left = fit(x, known.left), right = fit(x + width, known.right)
  return (right > left ? [left, y, right - left, height, ...rect.slice(4)] : rect) as T
}
