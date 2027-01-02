/**
 * The spread beside the docked chat keeps its pages (option D, Anders, 1 Jan 2027; mockups chat-aside-D).
 *
 * Opening chat on the two-page spread on desktop makes the book narrower (core/nrBookDock.ts). It used to be laid out
 * again for the narrower box, so a page held other words beside chat than without it. Now each page keeps exactly the
 * words it had, the same first and last word and the same breaks, and only the lines inside a page rewrap: the text is
 * set at the largest size at which every page's own words still fit its narrower, full-height box, found by measuring
 * (chatAsideFit.ts), never below a floor. Closing chat restores the spread exactly, because nothing was laid out again.
 *
 * How:
 * - The pagers measure in a hidden box (`.lab-desktop-measure`) inside the page wrap. While docked that box keeps the size
 *   it has without chat (`--nr-aside-measure-w`, `-h` on the reader's root; ai/chat/styles.css), so every page map, this
 *   chapter's, a chapter ahead, a turn's, is the one the spread has without chat.
 * - The text on the pages (and on a turning leaf) takes `--nr-scale` from the page wrap, set here to the fitted size; the
 *   measuring box keeps the reader's own scale.
 * - The size is fitted when chat opens, whenever the words on the pages change (a turn, another chapter, the text size),
 *   and after a window resize. Fitting sets one property on the wrap, in the same task as the change, before a paint:
 *   the 3D book prints each page once per open or close (book3d/attach.ts reads the size into its print key).
 * - The size without chat, for a resize while docked, is read with `data-nr-aside-probe` on the root for the length of
 *   one synchronous read: it lifts the docked geometry and the pin (ai/chat/styles.css), and nothing is painted with it.
 * - When not even the floor holds a page, the pin is let go: the chapter is laid out for the narrower box at the
 *   reader's own size, as it was before (data-nr-chat-aside="reflow").
 *
 * Only the two-page spread on desktop; Compare, the margin reader and phones keep their chat as it was.
 */
import { tellReflowNow } from '../../reflowNowSeam'
import { onFlatPage } from '../../book3dSeam'
import { markFullContinuedTails } from '../../LabPassage'
import { chatAsideFloor, fitChatAsideSize, type ChatAsideFit } from './chatAsideFit'

const MEASURE = '.lab-desktop-measure'
const COLUMNS = ':scope > .lab-passage > .lab-book-columns > .lab-book-col'
/** What a page's words take up: lines, a heading, a figure, the chapter's end. */
const FLOWING = '.lab-hearing-line, .lab-chapter-heading, .nr-chapter-head, .lab-chapter-end, figure, .lab-figure'

interface Aside {
  root: HTMLElement
  wrap: HTMLElement
  mode: 'fit' | 'reflow'
  key: string
  fit: ChatAsideFit | null
  observer: MutationObserver | null
  rootObserver: MutationObserver | null
  resize: () => void
  frame: number
}

let aside: Aside | null = null

/** What the tests and the browser checks read: the last fit, in px. */
export interface ChatAsideState { mode: 'fit' | 'reflow'; size: number | null; base: number | null; floor: number | null; fits: 'same' | 'fit' | 'reflow' | null }
let last: ChatAsideState | null = null
export const chatAsideState = (): ChatAsideState | null => (aside ? last : null)

const measureOf = (wrap: HTMLElement) => wrap.querySelector<HTMLElement>(MEASURE)
const px = (value: number) => `${value}px`

/** The size the pagers measure in, as the box now stands. */
function measureSize(wrap: HTMLElement): { width: number; height: number } | null {
  const box = measureOf(wrap)
  if (!box || box.clientWidth < 10 || box.clientHeight < 10) return null
  // To the fraction of a pixel: a box pinned a fraction off (clientWidth, clientHeight round) measured the chapter anew,
  // missing the map laid out ahead for it, and a chapter turn waited on that (1920 x 600, 2 Jan 2027).
  // Its layout size, not as a transform shows it (the 3D book).
  const css = getComputedStyle(box)
  return { width: parseFloat(css.width), height: parseFloat(css.height) }
}

function pin(root: HTMLElement, size: { width: number; height: number }) {
  root.style.setProperty('--nr-aside-measure-w', px(size.width))
  root.style.setProperty('--nr-aside-measure-h', px(size.height))
}

/** The page columns on show (not a turning leaf's, not the measuring box's). */
function columnsOf(wrap: HTMLElement): HTMLElement[] {
  return [...wrap.querySelectorAll<HTMLElement>(COLUMNS)].filter(col => col.offsetParent !== null && col.clientHeight > 0)
}

/**
 * The column's words stand inside its box: every line, heading, figure and the chapter's end ends above the column's
 * foot (as the pagers' own test, LabDesktopPaginator, with its tenth of a pixel), and nothing scrolls in it.
 */
function holds(col: HTMLElement): boolean {
  if (col.scrollHeight > col.clientHeight) return false
  const limit = col.getBoundingClientRect().bottom + 0.1
  for (const el of col.querySelectorAll<HTMLElement>(FLOWING)) {
    const box = el.getBoundingClientRect()
    if (!box.height) continue
    const position = getComputedStyle(el).position
    if (position === 'absolute' || position === 'fixed') continue
    if (box.bottom > limit) return false
  }
  return true
}

/** The words each page shows, and what the size depends on: a new value means fitting again. */
function keyOf(current: Aside): string {
  const words = columnsOf(current.wrap).map(col => {
    const all = col.querySelectorAll<HTMLElement>('[data-testid="lab-word"], [data-testid="lab-opening-word"]')
    const end = (w?: HTMLElement) => (w ? `${w.dataset.paragraphIndex ?? ''}.${w.dataset.wordIndex ?? ''}${w.textContent}` : '')
    return `${all.length}:${end(all[0])}:${end(all[all.length - 1])}:${col.childElementCount}`
  })
  return `${words.join('|')}|${window.innerWidth}x${window.innerHeight}|${current.root.style.getPropertyValue('--nr-setting-scale')}|${current.root.dataset.chapter ?? ''}`
}

const token = (root: HTMLElement) => parseFloat(getComputedStyle(root).getPropertyValue('--nr-text-spread-size')) || 19.5

let telling = false
/**
 * The lines moved without the book's box changing (a turn onto pages set at another size): what is placed by the words
 * (marks, margin numbers, notes, cards) looks again, as on a resize, which is what each of them listens to.
 */
function tellMoved() {
  telling = true
  try { tellReflowNow() } finally { telling = false }
}

/** A page whose paragraph runs on ends on a full line set like the rest (LabPassage): measured again at the new size. */
const retail = (wrap: HTMLElement) => markFullContinuedTails(wrap.querySelector<HTMLElement>(':scope > .lab-passage'))

/**
 * Fits the size to the words on the pages now, measured on the page lying flat (the 3D book draws each column through a
 * transform; book3dSeam.ts). Synchronous: call it in the task that changed them, before the browser paints.
 */
function fit(current: Aside, moved = false) {
  if (!current.wrap.isConnected) {
    const wrap = current.root.querySelector<HTMLElement>('[data-testid="lab-page-wrap"][data-nr-surface="spread"]')
    if (!wrap) return
    current.wrap = wrap
    watch(current)
  }
  current.key = keyOf(current)
  if (current.mode === 'reflow') return
  const { wrap } = current
  const cols = columnsOf(wrap)
  const line = cols.map(col => col.querySelector<HTMLElement>('.lab-hearing-line')).find(Boolean)
  const was = wrap.style.getPropertyValue('--nr-scale')
  wrap.style.removeProperty('--nr-scale')
  if (!line) { current.fit = null; last = { mode: current.mode, size: null, base: null, floor: null, fits: null }; return }
  const base = parseFloat(getComputedStyle(line).fontSize)
  const spread = token(current.root)
  const floor = chatAsideFloor(base)
  const result = onFlatPage(() => fitChatAsideSize(base, floor, size => {
    wrap.style.setProperty('--nr-scale', String(size / spread))
    return cols.every(holds)
  }))
  current.fit = result
  if (result.kind === 'fit') wrap.style.setProperty('--nr-scale', String(result.size / spread))
  else wrap.style.removeProperty('--nr-scale')
  chatFollows(current)
  // Opening, a resize: the box changed too, and its tails are measured now, not after the 3D book has printed the page.
  const resized = wrap.style.getPropertyValue('--nr-scale') !== was
  if (resized || !moved) retail(wrap)
  if (resized && moved) tellMoved()
  last = { mode: current.mode, size: result.kind === 'fit' ? result.size : result.kind === 'same' ? base : null, base, floor, fits: result.kind }
  if (result.kind === 'reflow') reflow(current)
}

/**
 * The docked chat's type is never larger than the book's text (rule 10.4a; chat/styles.css `--nr-chat-size`): it
 * reads the fitted scale from the root, as the page wrap's own is not its ancestor's.
 */
function chatFollows(current: Aside) {
  const scale = current.wrap.style.getPropertyValue('--nr-scale')
  if (scale) current.root.style.setProperty('--nr-aside-scale', scale)
  else current.root.style.removeProperty('--nr-aside-scale')
}

/** Not even the floor holds a page: lay the chapter out for the narrower box, at the reader's own size. */
function reflow(current: Aside) {
  current.mode = 'reflow'
  current.root.setAttribute('data-nr-chat-aside', 'reflow')
  current.wrap.style.removeProperty('--nr-scale')
  chatFollows(current)
  last = { ...(last ?? { size: null, base: null, floor: null, fits: 'reflow' }), mode: 'reflow' }
}

/** After a change to the pages' words: fit again, before the browser paints (a mutation's callback is a microtask). */
function changed() {
  const current = aside
  if (!current) return
  if (keyOf(current) !== current.key) fit(current, true)
}

/**
 * The pages' words changed in this very task (a turn's commit, core/NrLeafTurn.tsx): fit now, before the turning leaf
 * copies the page arriving and surveys its words, not in the microtask after, when the copy would be laid out again
 * under its survey.
 */
export function chatAsideSettle() { changed() }

function watch(current: Aside) {
  current.observer?.disconnect()
  current.observer = new MutationObserver(changed)
  current.observer.observe(current.wrap, { childList: true, subtree: true, characterData: true })
}

/** A window resize while docked: the size without chat is read again, the pages follow it, and the size is fitted anew. */
function resized(current: Aside) {
  current.frame = 0
  if (aside !== current) return
  const { root, wrap } = current
  root.setAttribute('data-nr-aside-probe', '')
  const size = measureSize(wrap)
  root.removeAttribute('data-nr-aside-probe')
  if (size) pin(root, size)
  // A window that has grown may hold the pages again.
  current.mode = 'fit'
  root.setAttribute('data-nr-chat-aside', 'fit')
  fit(current)
}

/**
 * Before the book is docked (its box still the size it has without chat): keep the pagers' box at that size. Returns
 * false where this does not apply, and the book is then laid out for the narrower box as before.
 */
export function chatAsidePrepare(root: HTMLElement, wrap: HTMLElement): boolean {
  if (aside && aside.root === root) { aside.wrap = wrap; return true } // opened again while the column was leaving
  chatAsideRelease()
  if (root.getAttribute('data-nr-layout') !== 'spread' || root.getAttribute('data-eink') === 'true') return false
  const size = measureSize(wrap)
  if (!size) return false
  pin(root, size)
  root.setAttribute('data-nr-chat-aside', 'fit')
  const current: Aside = { root, wrap, mode: 'fit', key: '', fit: null, observer: null, rootObserver: null, resize: () => {}, frame: 0 }
  current.resize = () => { if (!telling && !current.frame) current.frame = requestAnimationFrame(() => resized(current)) }
  aside = current
  return true
}

/** Once the book is docked: fit the size, in this task. */
export function chatAsideFit() {
  const current = aside
  if (!current) return
  fit(current)
  watch(current)
  current.rootObserver?.disconnect()
  current.rootObserver = new MutationObserver(changed) // the text size setting, the chapter
  current.rootObserver.observe(current.root, { attributes: true, attributeFilter: ['style', 'data-chapter'] })
  window.removeEventListener('resize', current.resize)
  window.addEventListener('resize', current.resize)
}

/** The book has its full width again: every trace goes, in the same task as the undocking. */
export function chatAsideRelease() {
  const current = aside
  if (!current) return
  aside = null
  last = null
  current.observer?.disconnect()
  current.rootObserver?.disconnect()
  if (current.frame) cancelAnimationFrame(current.frame)
  window.removeEventListener('resize', current.resize)
  current.root.removeAttribute('data-nr-chat-aside')
  current.root.removeAttribute('data-nr-aside-probe')
  current.root.style.removeProperty('--nr-aside-measure-w')
  current.root.style.removeProperty('--nr-aside-measure-h')
  current.root.style.removeProperty('--nr-aside-scale')
  current.wrap.style.removeProperty('--nr-scale')
  for (const wrap of current.root.querySelectorAll<HTMLElement>('[data-testid="lab-page-wrap"]')) wrap.style.removeProperty('--nr-scale')
  // The full-width page's tails, in this task: the 3D book prints it once, as it was.
  if (current.wrap.isConnected) retail(current.wrap)
}
