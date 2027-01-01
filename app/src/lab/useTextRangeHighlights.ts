import { onFlatPage } from './book3dSeam'
import { lexicalWords } from './labLookupWord'
import { CARE_INKS, CARE_INKS_NIGHT, careSeed, careStroke, careStrokeBox } from './careHighlight'
import { useId, useLayoutEffect, useRef, type RefObject } from 'react'
import { newReaderMarking, newReaderMarkingSettled, onNewReaderMarking } from './newReaderMarkingSeam'
import { lineHasNote, markerInk } from './newReaderInks'
import { reflowingNow } from './newReader/core/reflowNow'

type PaintRect = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom' | 'height'>
/** Full-sized line fragments; raised verse glyphs do not grow the band. */
export function highlightRows(rects: PaintRect[], fontSize: number): Array<{left:number;right:number;top:number;bottom:number}> {
  const rows: Array<{left:number;right:number;top:number;bottom:number}> = []
  for (const rect of [...rects].filter(r => r.height >= fontSize && r.right > r.left).sort((a,b) => a.top-b.top || a.left-b.left)) {
    const row = rows.find(r => Math.abs(r.top-rect.top) < 1)
    if (row) { row.left=Math.min(row.left,rect.left); row.right=Math.max(row.right,rect.right); row.bottom=Math.max(row.bottom,rect.bottom) }
    else rows.push({left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom})
  }
  // Raised numerals belong to the line horizontally, but must not raise its
  // background above the surrounding text or leave a slit before the first word.
  for (const rect of rects.filter(r => r.height > 0 && r.height < fontSize && r.right > r.left)) {
    const row = rows.find(r => rect.bottom > r.top && rect.top < r.bottom)
    if (row) { row.left = Math.min(row.left, rect.left); row.right = Math.max(row.right, rect.right) }
  }
  return rows
}

/** Fill only subpixel cracks between touching rows, never paragraph/line spacing. */
export function highlightSeams(rects: PaintRect[], fontSize: number, pixel = 1): Array<{left:number;top:number;width:number;height:number}> {
  const rows=highlightRows(rects,fontSize)
  return rows.slice(1).flatMap((next,index) => {
    const previous=rows[index], gap=next.top-previous.bottom
    const left=Math.max(previous.left,next.left), right=Math.min(previous.right,next.right)
    if (gap < -1 || gap > 1.5 || right <= left) return []
    const top=Math.floor(Math.min(previous.bottom,next.top)/pixel)*pixel-pixel
    const bottom=Math.ceil(Math.max(previous.bottom,next.top)/pixel)*pixel+pixel
    return [{left,top,width:right-left,height:bottom-top}]
  })
}

/**
 * One run of words in one line element: a saved highlight's (its id), or the selection in progress (`selecting`).
 * `first` and `last` are its first and last word elements, and `stamps` what they held when the run was taken.
 */
type Run = { line: Element; color: string; range: Range; id: string | null; selecting: boolean; first: Element; last: Element; stamps: [string, string] }

/** What a word element holds: which word, which mark, and its text as nodes. A range is bounded by these elements. */
function wordStamp(word: Element): string {
  return `${word.getAttribute('data-paragraph-index') ?? word.getAttribute('data-fragment-paragraph')}:${word.getAttribute('data-word-index') ?? word.getAttribute('data-fragment-word')}`
    + `:${word.getAttribute('data-highlight-id') ?? ''}:${word.childNodes.length}:${word.textContent ?? ''}`
}

/**
 * Whether a run still covers the words it was taken over. A range is bounded by word elements, and a reflow (a text
 * size, a font, an edition, a page laid out again) can keep those elements and give them other words, or other text
 * nodes: the range then covers what they hold now. Production read-through, 10 Dec 2026, bug 2: after a text size
 * change on the phone a note's underline lay over "were fabricated, saith tradi-|tion, of the tusks of th", ending
 * inside a word, while its own words were elsewhere on the page.
 */
export function runCurrent(run: Pick<Run, 'first' | 'last' | 'stamps' | 'range'>): boolean {
  return run.range.startContainer.isConnected && run.range.endContainer.isConnected && run.first.isConnected && run.last.isConnected
    && wordStamp(run.first) === run.stamps[0] && wordStamp(run.last) === run.stamps[1]
}
const COLORS = {
  warm: ['gold', '#f5e6c8', '#5c4a2e'], rose: ['rose', '#f5d0d0', '#5c3030'],
  sage: ['sage', '#cde3b4', '#4a5c2e'], sky: ['sky', '#d0e0f5', '#2e3a5c'],
  lavender: ['lavender', '#e0d0f5', '#3a2e5c'],
} as const
type Registry = Map<string, unknown>
type Mounted = {
  root: HTMLElement
  observer: ResizeObserver | null
  onReflow: () => void
  frame: number
  signature: string
  layoutKey: string
  inputs: readonly unknown[] | null
  runs: Run[]
  layers: HTMLElement[]
  /** What each painted layer was drawn from: a layer drawn from the same values again is kept as it is (reconcile). */
  drawn: WeakMap<HTMLElement, string>
  /** Names this passage's strokes in the document (careStrokeId). */
  prefix: string
  registry: Registry
  /** The paper the last paint drew for: careful-hand strokes on paper or on Night, or today's flat fills (e-ink). */
  careful: CarePaper | null
  /** Takes the runs again from the words on the page and publishes them (when a reflow has left them stale). */
  rescan: () => void
  /** Unsubscribes the repaint waiting for the marking module (a note's underline), while it is still loading. */
  awaitingMarking: (() => void) | null
}

/**
 * Whether marks are painted as text ranges here (the CSS Custom Highlight
 * API), so the separator between two marked words needs no element of its
 * own: the range covers the bare space. Only a browser without the API needs
 * the `lab-highlight-gap` span to carry the mark's background.
 */
export function paintsTextRanges(): boolean {
  return !!(globalThis.CSS as typeof CSS & { highlights?: Registry } | undefined)?.highlights
    && typeof (globalThis as unknown as { Highlight?: unknown }).Highlight === 'function'
}

/**
 * One stylesheet and one named highlight per colour for the whole document (book scroll, 11 Nov 2026).
 * Each passage used to install its own stylesheet of `::highlight()` rules and remove it when it went;
 * adding or removing a stylesheet restyles every element in the document, which held the main thread
 * for hundreds of milliseconds each time a chapter scrolled in or out of the Margin reader. Now the
 * rules are written once and never removed; each passage only contributes its ranges, and a colour's
 * highlight is the union of every mounted passage's ranges of that colour.
 */
export const RANGE_HIGHLIGHT_PREFIX = 'tinct-mark'
const contributions = new Map<string, Record<string, Range[]>>()
let sharedStyle: HTMLStyleElement | null = null

/** The named highlight of a colour: a saved highlight's, or (`selecting`) the selection in progress. */
export function rangeHighlightName(color: string, selecting = false): string {
  return `${RANGE_HIGHLIGHT_PREFIX}-${selecting ? 'sel-' : ''}${color}`
}

/**
 * The rules on `.lab` itself (` `: on every element inside it as well). The selection keeps today's flat colour on
 * every paper. A saved highlight keeps it on e-ink only: on Light, Book, White and Night papers it is drawn as
 * careful-hand strokes behind the text (paintRanges), so its flat colour is off there (1 Dec 2026).
 */
function sharedRules(scope: '' | ' '): string {
  return Object.entries(COLORS).map(([color, [token, light, dark]]) => {
    const selection = rangeHighlightName(color, true), saved = rangeHighlightName(color)
    return `.lab${scope}::highlight(${selection}){background-color:var(--highlight-${token},${light});color:inherit}.lab.is-night${scope}::highlight(${selection}){background-color:var(--highlight-${token},${dark})}`
      + `.lab${scope}::highlight(${saved}){background-color:transparent;color:inherit}html[data-eink="true"] .lab${scope}::highlight(${saved}){background-color:var(--highlight-${token},${light})}html[data-eink="true"] .lab.is-night${scope}::highlight(${saved}){background-color:var(--highlight-${token},${dark})}`
  }).join('\n')
}

/** Whether a word inside `.lab` takes the highlight style set on `.lab` (CSS highlight inheritance: Chromium, not WebKit). */
function inheritsHighlightStyle(): boolean {
  try {
    const root = document.createElement('div')
    root.className = 'lab'
    root.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'
    const word = document.createElement('span')
    word.textContent = 'x'
    root.append(word)
    document.body.append(root)
    const shown = getComputedStyle(word, `::highlight(${rangeHighlightName('warm', true)})`).backgroundColor
    root.remove()
    return !!shown && shown !== 'transparent' && shown !== 'rgba(0, 0, 0, 0)'
  } catch {
    return false
  }
}

function ensureSharedStyle(): void {
  if (sharedStyle?.isConnected) return
  sharedStyle = document.createElement('style')
  sharedStyle.dataset.tinctRangeHighlights = ''
  // Where highlight styles inherit, the rules sit on `.lab` alone and every word paints with them (pixel for pixel the
  // same). A rule on every element made each element of the reader compute five highlight styles of its own: two
  // thirds of the style time of every chapter painted in book scroll (13 Nov 2026). WebKit keeps the rule on every element.
  sharedStyle.textContent = sharedRules('')
  document.head.append(sharedStyle)
  if (!inheritsHighlightStyle()) sharedStyle.textContent = sharedRules(' ')
}

/** Every named highlight: each colour's saved and selection names. Keys of a passage's ranges are these names. */
const NAMES = Object.keys(COLORS).flatMap(color => [rangeHighlightName(color), rangeHighlightName(color, true)])

/** Register the union of every passage's ranges for the names `names` (all when omitted). */
function publish(registry: Registry, names: readonly string[] = NAMES): void {
  const HighlightClass = (globalThis as unknown as { Highlight: new (...ranges: Range[]) => unknown }).Highlight
  for (const name of names) {
    const all: Range[] = []
    for (const ranges of contributions.values()) if (ranges[name]) all.push(...ranges[name])
    if (all.length) registry.set(name, new HighlightClass(...all))
    else registry.delete(name)
  }
}

/**
 * Paint a single text range across words and spaces, without changing line layout.
 *
 * The page re-renders on every spoken word. The stylesheet, the root class
 * and the observer are installed once per root; ranges and painted rows are
 * rebuilt only when the highlighted words change. Rebuilding them on every
 * render appended a stylesheet each time, which restyled the whole document
 * per word and held the main thread for ~300 ms on a long chapter: the follow
 * wash then lit only every third word (2026-09-25).
 */
export function useTextRangeHighlights(ref: RefObject<HTMLElement | null>, layoutKey = '', inputs?: readonly unknown[], appliedSelection = false): () => void {
  const prefix = 'tinct' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const mountedRef = useRef<Mounted | null>(null)
  useLayoutEffect(() => () => { unmount(mountedRef.current, prefix); mountedRef.current = null }, [prefix])
  useLayoutEffect(() => {
    const root = ref.current
    if (!paintsTextRanges()) return
    const registry = (globalThis.CSS as typeof CSS & { highlights: Registry }).highlights
    if (mountedRef.current && mountedRef.current.root !== root) { unmount(mountedRef.current, prefix); mountedRef.current = null }
    if (!root) return
    let mounted = mountedRef.current
    if (!mounted) {
      ensureSharedStyle()
      root.classList.add('has-text-range-highlights')
      const created: Mounted = { root, observer: null, onReflow: () => {}, frame: 0, signature: '', layoutKey, inputs: null, runs: [], layers: [], drawn: new WeakMap(), prefix, registry, careful: null, rescan: () => {}, awaitingMarking: null }
      // Continued-tail alignment and reflow move the rows: measure them again.
      // Told the lines moved in this very task (a turn beside the docked chat, newReader/core/reflowNow.ts): at once.
      created.onReflow = () => (reflowingNow() ? paintNow(created) : schedulePaint(created))
      created.observer = typeof ResizeObserver === 'function' ? new ResizeObserver(created.onReflow) : null
      created.observer?.observe(root)
      window.addEventListener('resize', created.onReflow)
      document.fonts?.addEventListener?.('loadingdone', created.onReflow)
      mounted = mountedRef.current = created
    }
    // React rewrites the class attribute whenever the passage's own classes
    // change; keep ours (a no-op, and no restyle, while it is there).
    if (!root.classList.contains('has-text-range-highlights')) root.classList.add('has-text-range-highlights')
    // The passage knows precisely which source, page, marks and selected
    // source words can change range membership. Skip even the DOM scan when
    // a popup, transport tick or unrelated reader chrome rerenders it.
    // A change of paper (Night, e-ink) redraws: strokes in paper inks on Light, Book and White, in Night inks on
    // Night, and fills on e-ink.
    const careful = carePaper(root)
    const paperChanged = mounted.careful !== null && mounted.careful !== careful
    mounted.careful = careful
    // A reflow that keeps the inputs can still give the words' elements other words (runCurrent): the runs are taken again.
    const current = mounted
    current.rescan = () => {
      const scanned = scanRuns(current.root, appliedSelection)
      if (scanned.key === current.signature && current.runs.every(runCurrent)) return
      current.signature = scanned.key
      current.runs = scanned.runs
      const before = contributions.get(prefix) ?? {}
      contributions.set(prefix, scanned.ranges)
      publish(registry, NAMES.filter(name => before[name]?.length || scanned.ranges[name]?.length))
    }
    if (!paperChanged && inputs && mounted.layoutKey === layoutKey && mounted.inputs?.length === inputs.length
      && inputs.every((input, index) => Object.is(input, mounted.inputs![index]))
      && mounted.runs.every(runCurrent)) return
    mounted.inputs = inputs ? [...inputs] : null
    const { ranges, runs, key } = scanRuns(root, appliedSelection)
    const isCurrent = mounted.runs.every(runCurrent)
    // Nothing highlighted, before or now: nothing to register or paint.
    if (!runs.length && !mounted.runs.length) return
    const rangesChanged = key !== mounted.signature || !isCurrent
    const layoutChanged = mounted.layoutKey !== layoutKey
    // Popup and narration state can rerender a chapter without moving a single
    // text node. Its painted layers are positioned inside their own lines, so
    // an ancestor scroll changes neither their local geometry nor their colour.
    if (rangesChanged) {
      mounted.signature = key
      mounted.runs = runs
      const before = contributions.get(prefix) ?? {}
      contributions.set(prefix, ranges)
      // Only the names this passage had or has now change.
      publish(registry, NAMES.filter(name => before[name]?.length || ranges[name]?.length))
    }
    mounted.layoutKey = layoutKey
    if (!rangesChanged && !layoutChanged && !paperChanged) return
    // Paint immediately so a render never exposes an unpainted frame, and
    // again after the later layout effects have placed the lines.
    paintRanges(mounted)
    schedulePaint(mounted)
  })
  /** Paints again now, for lines a later layout effect of the same render has moved. */
  return () => { if (mountedRef.current) paintRanges(mountedRef.current) }
}

/** Every run of marked or selected words in `root`'s lines, the ranges by highlight name, and their signature. */
function scanRuns(root: HTMLElement, appliedSelection: boolean): { ranges: Record<string, Range[]>; runs: Run[]; key: string } {
  const ranges: Record<string, Range[]> = {}
  const runs: Run[] = []
  const signature: string[] = []
  // Never join separate paragraphs, Compare columns or facing pages.
  for (const line of root.querySelectorAll('.lab-hearing-line')) {
    const opening = line.closest('.lab-opening-passage')
    if (opening && opening !== root) continue
    let color: string | undefined
    let range: Range | undefined
    let run: Run | undefined
    let runId: string | null = null
    let runSelecting = false
    for (const word of line.querySelectorAll('[data-testid="lab-word"], [data-testid="lab-opening-word"], [data-fragment-word]')) {
      const saved = Object.keys(COLORS).find(key => word.classList.contains(`is-hl-${key}`))
      const selecting = word.classList.contains('is-selecting')
      const next = selecting ? appliedSelection && saved ? saved : 'warm' : saved
      if (!next) { color = undefined; range = undefined; continue }
      const id = selecting ? null : word.getAttribute('data-highlight-id')
      const name = rangeHighlightName(next, selecting)
      const lookup = word.classList.contains('is-selecting') ? word.getAttribute('data-selection-word') : null
      if (lookup) {
        const walker = document.createTreeWalker(word, NodeFilter.SHOW_TEXT)
        let child: Node | null, lexical: Range | undefined
        while ((child = walker.nextNode())) {
          const part = lexicalWords(child.textContent || '').find(part => part.text === lookup)
          if (!part) continue
          lexical = document.createRange()
          lexical.setStart(child, part.start); lexical.setEnd(child, part.end)
          break
        }
        if (lexical) {
          ;(ranges[name] ??= []).push(lexical)
          const stamp = wordStamp(word)
          runs.push({ line, color: next, range: lexical, id, selecting, first: word, last: word, stamps: [stamp, stamp] })
          signature.push(`lookup:${lookup}:${word.getAttribute('data-paragraph-index')}:${word.getAttribute('data-word-index')}`)
          color = undefined; range = undefined
          continue
        }
      }
      if (next !== color || !range || !run || id !== runId || selecting !== runSelecting) {
        range = document.createRange()
        range.setStart(word, 0)
        ;(ranges[name] ??= []).push(range)
        const stamp = wordStamp(word)
        run = { line, color: next, range, id, selecting, first: word, last: word, stamps: [stamp, stamp] }
        runs.push(run)
        signature.push('|')
      }
      runId = id
      runSelecting = selecting
      range.setEnd(word, word.childNodes.length)
      run.last = word
      run.stamps[1] = wordStamp(word)
      signature.push(`${name}:${id ?? ''}:${word.getAttribute('data-paragraph-index') ?? word.getAttribute('data-fragment-paragraph')}:${word.getAttribute('data-word-index') ?? word.getAttribute('data-fragment-word')}${word.hasAttribute('data-nr-open') ? ':o' : ''}${word.hasAttribute('data-nr-note') ? ':n' : ''}`)
      color = next
    }
  }
  return { ranges, runs, key: signature.join(',') }
}

function schedulePaint(mounted: Mounted): void {
  cancelAnimationFrame(mounted.frame)
  mounted.frame = requestAnimationFrame(() => paintNow(mounted))
}

function paintNow(mounted: Mounted): void {
  cancelAnimationFrame(mounted.frame)
  // A reflow after the passage's last render (pages laid out again, a font arriving) may have given the run's words
  // to other text: take the runs again before measuring them.
  if (!mounted.runs.every(runCurrent)) mounted.rescan()
  paintRanges(mounted)
}

/**
 * WebKit can expose correct custom-highlight ranges and computed colours
 * without painting their backgrounds. Paint the same measured row boxes
 * underneath the text in every engine, plus fractional edge joins. These
 * absolute, noninteractive layers never affect text metrics or selection.
 */
/**
 * A hyphen the reader draws as generated content (the page-edge fragment's
 * `::after`, a planned break's soft hyphen after `.lab-syl`) is not text, so a
 * Range's rects stop short of it and a highlight left it bare at the line's
 * end. The element's own boxes include its pseudo-content: add those of every
 * such element the range covers.
 */
export function generatedHyphenRects(line: Element, range: Range): DOMRect[] {
  const rects: DOMRect[] = []
  for (const el of line.querySelectorAll('.lab-word-fragment, .lab-syl')) {
    try { if (!range.intersectsNode(el)) continue } catch { continue }
    rects.push(...el.getClientRects())
  }
  // The phone's dictionary hyphenation (hyphens: auto) inserts its hyphen too: a word split across two lines
  // ("re-|pentance", Anders, 14 Nov 2026) left the band short of the "-". The word's own box on each line includes
  // it. Only a word the range covers whole, so a highlight never reaches past its last word.
  for (const el of line.querySelectorAll('.lab-hearing-word')) {
    const boxes = el.getClientRects()
    if (boxes.length < 2 || !coversWhole(range, el)) continue
    rects.push(...boxes)
  }
  return rects
}

function coversWhole(range: Range, el: Element): boolean {
  try {
    const word = el.ownerDocument.createRange()
    word.selectNodeContents(el)
    return range.compareBoundaryPoints(Range.START_TO_START, word) <= 0 && range.compareBoundaryPoints(Range.END_TO_END, word) >= 0
  } catch { return false }
}

/**
 * The careful-hand papers: Light, Book and White, and Night with its own inks (Anders, 1 Dec 2026). E-ink keeps
 * today's flat fills.
 */
export type CarePaper = 'paper' | 'night' | 'flat'
export function carePaper(root: Element): CarePaper {
  if (root.ownerDocument.documentElement.getAttribute('data-eink') === 'true') return 'flat'
  return root.closest('.is-night') ? 'night' : 'paper'
}
export function drawsCarefulHand(root: Element): boolean {
  return carePaper(root) !== 'flat'
}

type PaintRow = { left: number; top: number; width: number; height: number; seam: boolean }

const paintRanges = (mounted: Mounted): void => onFlatPage(() => paintFlatRanges(mounted))

function paintFlatRanges(mounted: Mounted): void {
  const { root } = mounted
  if (!root.isConnected || !mounted.runs.length) { mounted.layers.splice(0).forEach(layer => layer.remove()); return }
  /** The layers this paint draws, each by what it is drawn from, in the order they were always appended. */
  const wanted: Want[] = []
  const want = (line: Element, drawn: string, make: () => HTMLElement) => wanted.push({ line, drawn, make })
  const careful = drawsCarefulHand(root)
  // The new reader draws the same strokes in its own inks (newReaderInks.ts, in the first page's code), so saved
  // highlights are drawn in their inks in the text's first frame. Its marking module (newReaderMarkingSeam.ts: a note's
  // underline and its styles, the selection's first pass) arrives after the first paint, on an idle callback, and
  // LabPassage paints again then; null with the switch off.
  const inNewReader = !!root.closest('.lab[data-new-reader="1"]')
  const nr = inNewReader ? newReaderMarking() : null
  // A saved highlight's line fragments, in reading order, so each knows its index within the highlight and whether
  // it is the highlight's first (the tip lands) or last (the tip lifts).
  const strokes: Array<{ id: string; line: Element; box: DOMRect; fontSize: number; color: string; row: PaintRow; firstPass?: boolean }> = []
  for (const { line, color, range, id, selecting } of mounted.runs) {
    if (typeof range.getClientRects !== 'function' || !line.isConnected) continue
    const box = line.getBoundingClientRect(), fontSize = parseFloat(getComputedStyle(line).fontSize)
    const rects = [...textRects(range, mounted.layers), ...generatedHyphenRects(line, range)]
    const rows = highlightRows(rects, fontSize).map(r => ({ left: r.left, top: r.top, width: r.right - r.left, height: r.bottom - r.top, seam: false }))
    if (careful && id && !selecting) {
      // The new reader draws a passage that has a note with its underline, not the marker (newReader/marking/marks.ts).
      // Never the marker for a note: its underline comes with the marking module (one that failed leaves the marker).
      if (inNewReader && (nr || !newReaderMarkingSettled()) && lineHasNote(line, id)) {
        if (!nr) {
          // The words and ranges do not change when the module arrives, so nothing else would paint the note again.
          mounted.awaitingMarking ??= onNewReaderMarking(() => { mounted.awaitingMarking = null; schedulePaint(mounted) })
          continue
        }
        const open = !!line.querySelector(`[data-highlight-id="${CSS.escape(id)}"][data-nr-open]`)
        for (const row of rows) want(line, noteDrawn(row, box, id, open), () => nr.noteUnderlineLayer(row, box, id, open))
        continue
      }
      for (const row of rows) strokes.push({ id, line, box, fontSize, color, row })
      continue
    }
    // The new reader draws a selection as the marker's thin first pass (DESIGN-RULES.md 11.3; NEW-BEHAVIOUR.md N-26).
    // A selection over a saved highlight (the reader clicked it) keeps that highlight's full stroke.
    if (careful && selecting && nr) {
      const start = range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement
      const savedId = start?.closest('[data-highlight-id]')?.getAttribute('data-highlight-id') ?? null
      if (savedId && nr.lineHasNote(line, savedId)) {
        for (const row of rows) want(line, noteDrawn(row, box, savedId, true), () => nr.noteUnderlineLayer(row, box, savedId, true))
        // And the selection itself, as on any other words (Anders, 24 Dec 2026).
        for (const row of rows) strokes.push({ id: 'nr-first-pass', line, box, fontSize, color, row, firstPass: true })
        continue
      }
      for (const row of rows) strokes.push({ id: savedId ?? 'nr-first-pass', line, box, fontSize, color, row, firstPass: !savedId })
      continue
    }
    const paint: PaintRow[] = [...rows, ...highlightSeams(rects, fontSize, 1 / (window.devicePixelRatio || 1)).map(r => ({ ...r, seam: true }))]
    for (const seam of paint) {
      const [token, light, dark] = COLORS[color as keyof typeof COLORS]
      const fallback = root.closest('.is-night') ? dark : light
      const style = { left: `${seam.left - box.left}px`, top: `${seam.top - box.top}px`, width: `${seam.width}px`, height: `${seam.height}px`, background: `var(--highlight-${token},${fallback})` }
      want(line, `fill|${seam.seam}|${Object.values(style).join('|')}`, () => {
        const layer = document.createElement('span')
        layer.className = seam.seam ? 'lab-highlight-seam' : 'lab-highlight-fill'
        layer.setAttribute('aria-hidden', 'true')
        Object.assign(layer.style, style)
        return layer
      })
    }
  }
  // One stroke per line fragment at its true size (careHighlight.ts, the handoff's stroke() and draw()).
  const lastIndex = new Map<string, number>()
  strokes.forEach(({ id }, index) => lastIndex.set(id, index))
  const fragmentIndex = new Map<string, number>()
  strokes.forEach(({ id, line, box, fontSize, color, row, firstPass }, index) => {
    const k = fragmentIndex.get(id) ?? 0
    fragmentIndex.set(id, k + 1)
    const inks = carePaper(root) === 'night' ? CARE_INKS_NIGHT : CARE_INKS
    // Where the theme names no ink (tokens missing), today's inks rather than nothing.
    const ink = (inNewReader ? markerInk(root, color, firstPass) : null) ?? inks[color as keyof typeof inks] ?? inks.warm
    const at = careStrokeBox({ left: row.left - box.left, top: row.top - box.top, bottom: row.top + row.height - box.top, width: row.width }, fontSize)
    const first = k === 0, last = lastIndex.get(id) === index, hug = inNewReader && !firstPass ? 'saved' as const : inNewReader
    want(line, `stroke|${id}|${k}|${at.left}|${at.top}|${at.width}|${at.height}|${ink.rgb}|${ink.a}|${careSeed(id, k)}|${first}|${last}|${hug}`, () => {
    const layer = document.createElement('span')
    layer.className = 'lab-highlight-stroke'
    layer.setAttribute('aria-hidden', 'true')
    layer.dataset.highlightId = id
    Object.assign(layer.style, { left: `${at.left}px`, top: `${at.top}px` })
    // The new reader's marker hugs the text (owner, 16 Dec 2026: "we should lose these small little hints you can
    // highlight in the margin - just let it happen"): nothing of a highlight or a selection shows past its words. Its
    // ends are the drawn ones all the same (owner feedback 18 Dec 2026: the flat cut "feels more artificial than the
    // one in the old design"): careStroke draws them inside the fragment (`hug`), and the layer is still cut at the
    // fragment's edges (the SVG's 8px margins), from the first paint, before the marking module is there.
    if (inNewReader) layer.style.clipPath = 'inset(0 8px 0 8px)'
    layer.innerHTML = careStroke(at.width, at.height, ink, careSeed(id, k), first, last, hug, `${mounted.prefix}|${id}|${k}`)
    return layer
    })
  })
  reconcile(mounted, wanted)
}

type Want = { line: Element; drawn: string; make: () => HTMLElement }

/**
 * A run's boxes, without the painted layers it may hold. A run whose words React has replaced holds the line itself
 * between its ends (a live Range keeps to the parent of what is removed), and with it the layers appended there: they
 * were always taken away before the runs were measured, and stay now (reconcile), so their boxes are left out here.
 */
function textRects(range: Range, layers: readonly HTMLElement[]): DOMRect[] {
  const rects = [...range.getClientRects()]
  const inside = layers.filter(layer => { try { return layer.isConnected && range.intersectsNode(layer) } catch { return false } })
  if (!inside.length) return rects
  const same = (a: DOMRect, b: DOMRect) => Math.abs(a.left - b.left) < 0.01 && Math.abs(a.top - b.top) < 0.01 && Math.abs(a.right - b.right) < 0.01 && Math.abs(a.bottom - b.bottom) < 0.01
  const theirs = inside.flatMap(layer => [layer, ...layer.querySelectorAll('*')].flatMap(el => [...el.getClientRects()]))
  return rects.filter(rect => !theirs.some(box => same(rect, box)))
}
const noteDrawn = (row: { left: number; top: number; width: number; height: number }, box: DOMRect, id: string, open: boolean) =>
  `note|${id}|${open}|${row.left - box.left}|${row.top - box.top}|${row.width}|${row.height}`

/**
 * The layers wanted now, in the lines they belong to, in the order they were always appended. A layer drawn from the
 * same values as one already there is that one, left alone: a selection dragged past saved highlights, or the same
 * paint again a frame later, changes nothing in the page (each change was a new stroke, and the 3D book printed the
 * page again, 1 Jan 2027). Where anything is new, each line's layers stand in the order as before.
 */
function reconcile(mounted: Mounted, wanted: Want[]): void {
  const had = new Map<string, HTMLElement[]>()
  for (const layer of mounted.layers) {
    const drawn = mounted.drawn.get(layer)
    if (drawn !== undefined && layer.parentElement) (had.get(drawn) ?? had.set(drawn, []).get(drawn)!).push(layer)
  }
  const kept = new Set<HTMLElement>(), made = new Set<HTMLElement>()
  const next = wanted.map(({ line, drawn, make }) => {
    const same = had.get(drawn)?.find(layer => layer.parentElement === line && !kept.has(layer))
    if (same) { kept.add(same); return same }
    const layer = make()
    mounted.drawn.set(layer, drawn); made.add(layer)
    return layer
  })
  for (const layer of mounted.layers) if (!kept.has(layer)) layer.remove()
  const lines = new Map<Element, HTMLElement[]>()
  next.forEach((layer, i) => { const line = wanted[i].line; (lines.get(line) ?? lines.set(line, []).get(line)!).push(layer) })
  for (const [line, layers] of lines) {
    const staying = layers.filter(layer => kept.has(layer))
    const standing = [...line.children].filter(child => kept.has(child as HTMLElement))
    const firstNew = layers.findIndex(layer => made.has(layer))
    const inOrder = staying.every((layer, i) => standing[i] === layer) && (firstNew < 0 || layers.slice(firstNew).every(layer => made.has(layer)))
    if (inOrder) { for (const layer of layers) if (made.has(layer)) line.append(layer) } else line.append(...layers)
  }
  mounted.layers = next
}

function unmount(mounted: Mounted | null, prefix: string): void {
  if (!mounted) return
  cancelAnimationFrame(mounted.frame)
  mounted.awaitingMarking?.()
  mounted.awaitingMarking = null
  mounted.observer?.disconnect()
  window.removeEventListener('resize', mounted.onReflow)
  document.fonts?.removeEventListener?.('loadingdone', mounted.onReflow)
  mounted.layers.forEach(layer => layer.remove())
  mounted.root.classList.remove('has-text-range-highlights')
  const had = contributions.get(prefix)
  contributions.delete(prefix)
  if (had) publish(mounted.registry, NAMES.filter(name => had[name]?.length))
}
