/**
 * The spread beside the docked chat (owner, 11 Dec 2026: "1 yes" to the slide mockup; DESIGN-RULES.md 10.4a).
 *
 * While chat is open on the two-page spread a 280 px chat column stands at the window's right under the top bar, and the
 * book shrinks and slides left into the room that is left. The words on each page never change: nothing is laid out
 * again, so no page, line or reading place can move. Only transforms change:
 *
 *  - the page wrap is squeezed sideways, `translateX(dx) scaleX(s)` with s = (window − chat − 2 × 28) / book width, so
 *    the book, its cloth and its pages keep their full height and padding;
 *  - each line of book text is drawn by a stand-in line (`.nr-dock-line`) that stands exactly where the line stands and
 *    is squeezed upright by the same s about its own middle, so its glyphs keep their shape and every line stays on its
 *    own height of the page (the lines spread out over the full page);
 *  - single-line furniture (running heads, folios, the chapter rule) and pictures (the drawn initial, figures) are
 *    squeezed upright about their own middle in the same way, so the initial stays centred on the lines beside it;
 *  - the page-turn arrows and the line under the book move with the book.
 *
 * The real text stays where it is, laid out as always, with its fill made transparent: selection, clicks, highlights and
 * the place read-out work on it unchanged (its words stand exactly under their stand-ins, horizontally and vertically).
 * The stand-in lines are built only while chat is open or animating, live inside each text column (so the page turn's
 * copies carry them, see NrLeafTurn) and are removed with every other trace when chat has closed.
 *
 * Motion: 500 ms, cubic-bezier(.22,.8,.24,1), transforms only; closing runs the same transitions back. Reduced motion:
 * the end state at once.
 */

import { getPlateDockController } from '../realism/plateDock'

export const NR_DOCK_WIDTH = 280
export const NR_DOCK_GAP = 28
export const NR_DOCK_MS = 500
export const NR_DOCK_EASE = 'cubic-bezier(.22,.8,.24,1)'

type Phase = 'opening' | 'open' | 'closing'

interface Dock {
  root: HTMLElement
  wrap: HTMLElement
  phase: Phase
  observer: MutationObserver | null
  timer: number | null
  frame: number | null
  onResize: () => void
}

let dock: Dock | null = null

/** The scale and slide of a book `width` wide standing at `left` in a window `windowWidth` wide (pure; tested). */
export function nrDockGeometry(left: number, width: number, windowWidth: number, panel = NR_DOCK_WIDTH, gap = NR_DOCK_GAP): { scale: number; dx: number } {
  const room = windowWidth - panel - 2 * gap
  const scale = width > 0 ? Math.max(.4, Math.min(1, room / width)) : 1
  return { scale, dx: gap - left }
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function findWrap(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.lab[data-new-reader="1"] [data-testid="lab-page-wrap"][data-nr-surface="spread"]')
}

/** The elements whose text the stand-in lines draw: the text columns, and the titles that stand on a page outside them. */
function textRoots(wrap: HTMLElement): HTMLElement[] {
  // A page turn's copies (.nr-leaf-layer) carry the lines they were copied with.
  return [...wrap.querySelectorAll<HTMLElement>('.lab-book-col, :scope > .nr-half-title, :scope > .nr-part-title')]
    .filter(element => !element.closest('.nr-leaf-layer') && getComputedStyle(element).position !== 'static')
}

interface Word { text: string; left: number; top: number; height: number; style: CSSStyleDeclaration }

const COPIED = ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'fontStretch', 'fontVariant', 'fontFeatureSettings', 'fontVariationSettings',
  'fontKerning', 'letterSpacing', 'textTransform', 'color', 'textDecorationLine', 'textDecorationColor', 'textDecorationStyle', 'textDecorationThickness',
  'textUnderlineOffset'] as const

/** One root's words, measured where they stand: in the root's own (unsqueezed) coordinates. */
/**
 * Whether the line break after `text` drew a hyphen. Chromium and WebKit say so by reporting the hyphen's box with the
 * next letter (`reported`); Firefox does not, so there a break that falls inside a word, where the text itself has no
 * dash, hyphen or slash, in text that hyphenates, is a drawn hyphen too ("phenom-ena" read "phenom | ena" when chat was
 * docked; Firefox audit F3, 16 Dec 2026).
 */
function hyphenDrawn(reported: boolean, text: string, style: CSSStyleDeclaration): boolean {
  if (reported) return true
  // A soft hyphen at the break is always drawn; hyphenation (hyphens: auto) draws one where the text has no dash.
  if (/\u00ad$/.test(text)) return true
  return style.hyphens === 'auto' && !/[-\u2010\u2011\u2012\u2013\u2014\u2015/\u200b]$/.test(text)
}

function measure(root: HTMLElement): Word[] {
  const box = root.getBoundingClientRect()
  const sx = root.offsetWidth > 0 ? box.width / root.offsetWidth : 1
  const words: Word[] = []
  const styles = new Map<Element, CSSStyleDeclaration>()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement
      if (!parent || !node.nodeValue || !/\S/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT
      if (parent.closest('svg, .nr-dock-lines, .nr-initial')) return NodeFilter.FILTER_REJECT
      return NodeFilter.FILTER_ACCEPT
    },
  })
  const range = document.createRange()
  const rectOf = (node: Text, from: number, to: number): DOMRect[] => {
    range.setStart(node, from)
    range.setEnd(node, to)
    return [...range.getClientRects()].filter(rect => rect.width > .1 && rect.height > .1)
  }
  const push = (text: string, rect: DOMRect, style: CSSStyleDeclaration) => {
    const clean = text.replace(/[­​]/g, '')
    if (!clean) return
    words.push({ text: clean, left: (rect.left - box.left) / sx, top: rect.top - box.top, height: rect.height, style })
  }
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const parent = node.parentElement!
    let style = styles.get(parent)
    if (!style) { style = getComputedStyle(parent); styles.set(parent, style) }
    if (style.visibility === 'hidden') continue
    const value = node.nodeValue!
    let first = true
    for (const match of value.matchAll(/\S+/g)) {
      let start = match.index!
      const end = start + match[0].length
      // A letter drawn elsewhere (a ::first-letter made invisible for a drawn initial) has no width: skip it.
      if (first && end - start > 1 && rectOf(node, start, start + 1).length === 0) start += 1
      first = false
      const rects = rectOf(node, start, end)
      if (!rects.length) continue
      const top0 = rects[0].top
      const last = rects[rects.length - 1]
      if (last.top <= top0 + 2) { push(value.slice(start, end), rects[0], style); continue }
      // A word the browser broke across lines (after a dash, a hyphen or a slash, at a soft hyphen or a zero-width
      // space): cut it exactly where the browser did. Each letter stands on the line of its last box. A letter that
      // also reports a box on the line before is the first one after a hyphen the browser drew itself (a soft hyphen,
      // or hyphenation): the browser counts that hyphen's box with it. Only then is a "-" added; a dash, a hard hyphen
      // or a slash the line ends with is the text's own and stays as it is (F184: "them—" | "leagues", 11 Dec 2026).
      const parts: { from: number; top: number; drawnHyphen: boolean }[] = []
      for (let i = start; i < end; i++) {
        const boxes = rectOf(node, i, i + 1)
        if (!boxes.length) continue
        const top = boxes[boxes.length - 1].top
        const part = parts[parts.length - 1]
        if (part && Math.abs(top - part.top) <= 2) continue
        parts.push({ from: i, top, drawnHyphen: !!part && boxes.some(box => Math.abs(box.top - part.top) <= 2) })
      }
      if (parts.length < 2) { push(value.slice(start, end), rects[0], style); continue }
      parts[0].from = start
      for (const [k, part] of parts.entries()) {
        const to = parts[k + 1]?.from ?? end
        const rect = rectOf(node, part.from, to).find(box => Math.abs(box.top - part.top) <= 2)
        if (!rect) continue
        const text = value.slice(part.from, to)
        push(parts[k + 1] && hyphenDrawn(parts[k + 1].drawnHyphen, text, style) ? `${text.replace(/­$/, '')}-` : text, rect, style)
      }
    }
  }
  range.detach()
  return words
}

/** The stand-in lines of one root, put in place of the ones it had. */
function build(root: HTMLElement) {
  root.querySelector(':scope > .nr-dock-lines')?.remove()
  const words = measure(root)
  if (!words.length) return
  words.sort((a, b) => (a.top + a.height / 2) - (b.top + b.height / 2) || a.left - b.left)
  const lines: Word[][] = []
  for (const word of words) {
    const line = lines[lines.length - 1]
    const middle = word.top + word.height / 2
    const lineMiddle = line ? line.reduce((sum, w) => sum + w.top + w.height / 2, 0) / line.length : -Infinity
    if (line && Math.abs(middle - lineMiddle) < 4) line.push(word)
    else lines.push([word])
  }
  const layer = document.createElement('div')
  layer.className = 'nr-dock-lines'
  layer.setAttribute('aria-hidden', 'true')
  for (const line of lines) {
    const top = Math.min(...line.map(word => word.top))
    const bottom = Math.max(...line.map(word => word.top + word.height))
    const row = document.createElement('div')
    row.className = 'nr-dock-line'
    row.style.top = `${top}px`
    row.style.height = `${bottom - top}px`
    for (const word of line) {
      const span = document.createElement('span')
      span.className = 'nr-dock-w'
      span.textContent = word.text
      for (const key of COPIED) (span.style as unknown as Record<string, string>)[key] = (word.style as unknown as Record<string, string>)[key]
      span.style.left = `${word.left}px`
      span.style.top = `${word.top - top}px`
      span.style.height = `${word.height}px`
      span.style.lineHeight = `${word.height}px`
      row.append(span)
    }
    layer.append(row)
  }
  root.append(layer)
}

function rebuild(wrap: HTMLElement) {
  for (const root of textRoots(wrap)) build(root)
}

/** Where the docked chat column ends: level with the book's bottom edge (its board, or Dark's paper block), as a
 *  distance from the window's foot. The dock moves the book only sideways, so the edge is the same open or closed. */
function setFoot(root: HTMLElement, wrap: HTMLElement) {
  const edge = wrap.querySelector<HTMLElement>('.nr-book > .nr-cloth') ?? wrap
  const bottom = edge.getBoundingClientRect().bottom
  root.style.setProperty('--nr-dock-bottom', `${Math.max(0, Math.round(window.innerHeight - bottom))}px`)
}

function setVars(root: HTMLElement, wrap: HTMLElement, open: boolean): { scale: number; dx: number } {
  const style = root.style
  setFoot(root, wrap)
  if (!open) {
    style.setProperty('--nr-dock-s', '1')
    style.setProperty('--nr-dock-dx', '0px')
    style.setProperty('--nr-dock-prev', '0px')
    style.setProperty('--nr-dock-next', '0px')
    style.setProperty('--nr-dock-foot', '0px')
    return { scale: 1, dx: 0 }
  }
  // Measured with the book at rest: read the untransformed boxes.
  const left = wrap.offsetLeft
  const width = wrap.offsetWidth
  const windowWidth = window.innerWidth
  const { scale, dx } = nrDockGeometry(left, width, windowWidth)
  style.setProperty('--nr-dock-s', String(scale))
  style.setProperty('--nr-dock-dx', `${dx}px`)
  const centre = (selector: string) => {
    const element = root.querySelector<HTMLElement>(selector)
    if (!element) return null
    const box = element.getBoundingClientRect()
    const shift = new DOMMatrixReadOnly(getComputedStyle(element).transform === 'none' ? undefined : getComputedStyle(element).transform).m41
    return box.left + box.width / 2 - shift
  }
  const prev = centre('[data-testid="lab-page-prev"]')
  const next = centre('[data-testid="lab-page-next"]')
  const foot = centre('.lab-page-turn > .nr-foot')
  const dark = root.dataset.theme === 'dark' || document.documentElement.dataset.theme === 'dark'
  const leftOverhang = dark ? 0 : (parseFloat(style.getPropertyValue('--nr-plate-left-overhang')) || 17)
  const rightOverhang = dark ? 0 : (parseFloat(style.getPropertyValue('--nr-plate-right-overhang')) || 17)
  // Both tabs stay flush with the docked book's own outer edges (never inside the chat panel); the foot stays centred.
  const prevTargetCentre = Math.max(0, NR_DOCK_GAP - leftOverhang) + 12
  const nextTargetCentre = NR_DOCK_GAP + width * scale + rightOverhang - 12
  style.setProperty('--nr-dock-prev', prev == null ? '0px' : `${prevTargetCentre - prev}px`)
  style.setProperty('--nr-dock-next', next == null ? '0px' : `${nextTargetCentre - next}px`)
  style.setProperty('--nr-dock-foot', foot == null ? '0px' : `${NR_DOCK_GAP + width * scale / 2 - foot}px`)
  return { scale, dx }
}

function stop(current: Dock) {
  if (current.timer !== null) window.clearTimeout(current.timer)
  current.timer = null
}

function watch(current: Dock) {
  const observer = new MutationObserver(records => {
    const ours = (node: Node | null) => !!node && (node instanceof Element ? node : node.parentElement)?.closest('.nr-dock-lines, .nr-leaf-layer')
    if (records.every(record => ours(record.target) || [...record.addedNodes, ...record.removedNodes].every(node => node instanceof Element && node.classList.contains('nr-dock-lines')))) return
    if (current.frame !== null) return
    current.frame = window.requestAnimationFrame(() => {
      current.frame = null
      if (dock === current) rebuild(current.wrap)
    })
  })
  observer.observe(current.wrap, { childList: true, subtree: true, characterData: true })
  current.observer = observer
}

/** Dock the book beside the chat column (opening). Nothing happens outside the spread. */
export function nrBookDockOpen(): boolean {
  const wrap = findWrap()
  const root = wrap?.closest<HTMLElement>('.lab')
  if (!wrap || !root) return false
  if (dock && dock.wrap === wrap) {
    // Opened again while closing: run back to the open state from where it is.
    stop(dock)
    dock.phase = 'opening'
    const target = setVars(root, wrap, true)
    getPlateDockController(root)?.animateDock({ s: target.scale, dx: target.dx }, reducedMotion())
    finishOpening(dock)
    return true
  }
  if (dock) nrBookDockRelease()
  const current: Dock = { root, wrap, phase: 'opening', observer: null, timer: null, frame: null, onResize: () => {} }
  dock = current
  const instant = reducedMotion()
  root.style.setProperty('--nr-dock-ms', instant ? '0ms' : `${NR_DOCK_MS}ms`)
  setVars(root, wrap, false)
  rebuild(wrap)
  root.setAttribute('data-nr-chat-dock', 'live')
  // The stand-ins and the hidden text are in place at rest first, so the swap shows nothing; then the slide.
  void wrap.offsetWidth
  const target = setVars(root, wrap, true)
  getPlateDockController(root)?.animateDock({ s: target.scale, dx: target.dx }, instant)
  watch(current)
  current.onResize = () => {
    if (dock !== current || current.phase === 'closing') return
    root.style.setProperty('--nr-dock-ms', '0ms')
    const resized = setVars(root, wrap, true)
    getPlateDockController(root)?.redrawImmediate({ s: resized.scale, dx: resized.dx })
    rebuild(wrap)
  }
  window.addEventListener('resize', current.onResize)
  finishOpening(current)
  return true
}

function finishOpening(current: Dock) {
  const instant = reducedMotion()
  current.timer = window.setTimeout(() => {
    current.timer = null
    if (dock !== current) return
    current.phase = 'open'
    current.root.setAttribute('data-nr-chat-dock', 'open')
  }, instant ? 0 : NR_DOCK_MS + 40)
}

/** Undock: the book runs back exactly as it came; every trace is removed when it stands where it stood. */
export function nrBookDockClose() {
  const current = dock
  if (!current) return
  stop(current)
  current.phase = 'closing'
  const instant = reducedMotion()
  current.root.style.setProperty('--nr-dock-ms', instant ? '0ms' : `${NR_DOCK_MS}ms`)
  current.root.setAttribute('data-nr-chat-dock', 'live')
  setVars(current.root, current.wrap, false)
  getPlateDockController(current.root)?.animateDock({ s: 1, dx: 0 }, instant)
  current.timer = window.setTimeout(() => { if (dock === current) nrBookDockRelease() }, instant ? 0 : NR_DOCK_MS + 40)
}

/** Remove every trace at once (closing finished, or the reader left the spread). */
export function nrBookDockRelease() {
  const current = dock
  if (!current) return
  const wasClosing = current.phase === 'closing'
  dock = null
  stop(current)
  if (current.frame !== null) window.cancelAnimationFrame(current.frame)
  current.observer?.disconnect()
  window.removeEventListener('resize', current.onResize)
  current.root.removeAttribute('data-nr-chat-dock')
  for (const name of ['--nr-dock-bottom', '--nr-dock-s', '--nr-dock-dx', '--nr-dock-prev', '--nr-dock-next', '--nr-dock-foot', '--nr-dock-ms']) current.root.style.removeProperty(name)
  for (const layer of current.wrap.querySelectorAll('.nr-dock-lines')) layer.remove()
  if (!wasClosing) getPlateDockController(current.root)?.redrawImmediate({ s: 1, dx: 0 })
}

/** Bring the stand-in lines up to date now (the page turn copies the new page in the same commit). */
export function nrBookDockSync(wrap?: HTMLElement | null) {
  const current = dock
  if (!current || (wrap && wrap !== current.wrap)) return
  rebuild(current.wrap)
  // The commit that changed the page is drawn now: its pending mutation records need no second drawing.
  current.observer?.takeRecords()
  if (current.frame !== null) { window.cancelAnimationFrame(current.frame); current.frame = null }
}

/** Whether the book is docked (or running to or from it). */
export function nrBookDockState(): Phase | null {
  return dock?.phase ?? null
}
