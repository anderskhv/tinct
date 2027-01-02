/**
 * The spread beside the docked chat (DESIGN-RULES.md 10.4a; owner feedback 18 Dec 2026).
 *
 * While chat is open on the two-page spread a 280 px chat column stands at the window's right under the top bar, and
 * the book stands in the room that is left: 28 px from the window's left edge and 28 px from the column, its full
 * height. The book is the same book, set again at that width: its box is narrower (`--nr-book-w`, `--nr-book-x`,
 * ai/chat/styles.css), so the reader lays the chapter out for the narrower page exactly as it does when the window is
 * resized, at the reader's place; the board, the stacks, the page-turn tabs and the line under the book follow the box.
 *
 * It was a sideways squeeze of the page wrap with every line redrawn by a stand-in (11 Dec 2026). The owner's report
 * of 18 Dec 2026 ("the book format goes bad when you open chat", "page turns are bad when chat is up", "when chat is
 * closed the highlight now is missing the text to the right"): the squeezed book lost its proportions and letter
 * spacing, a line's hyphen, the drawn initial's place; the turning leaf was cut in the unsqueezed book's coordinates;
 * and marks measured while squeezed stayed that size. A real page at the narrower width has none of these.
 *
 * Since 1 Jan 2027 (option D, chatAside.ts) the narrower book keeps the pages it had: the same words on each page, the
 * lines rewrapped at the largest text size that holds them, never below a floor.
 *
 * Opening: the book is set at the narrower width at once and the column slides in beside it. Closing: the column
 * slides out first (500 ms), then the book is set at its full width, so the column never lies over the wider book.
 * Reduced motion: both at once.
 */

import { getPlateDockController } from '../realism/plateDock'
import { chatAsideFit, chatAsidePrepare, chatAsideRelease } from './chatAside'

export const NR_DOCK_WIDTH = 280
export const NR_DOCK_GAP = 28
export const NR_DOCK_MS = 500
export const NR_DOCK_EASE = 'cubic-bezier(.22,.8,.24,1)'
/** The widest the book is set (core/styles.css `--nr-book-w`). */
const NR_BOOK_MAX = 1712

type Phase = 'open' | 'closing'

interface Dock {
  root: HTMLElement
  wrap: HTMLElement
  phase: Phase
  timer: number | null
}

let dock: Dock | null = null

/**
 * The docked book's box in a window `windowWidth` wide (pure; tested; the CSS in ai/chat/styles.css is this formula):
 * as wide as the room left of the column less 28 px on either side (at most 1712), centred in that room.
 */
export function nrDockGeometry(windowWidth: number, panel = NR_DOCK_WIDTH, gap = NR_DOCK_GAP): { width: number; left: number } {
  const room = windowWidth - panel
  const width = Math.max(0, Math.min(NR_BOOK_MAX, room - 2 * gap))
  return { width, left: (room - width) / 2 }
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function findWrap(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.lab[data-new-reader="1"] [data-testid="lab-page-wrap"][data-nr-surface="spread"]')
}

function stop(current: Dock) {
  if (current.timer !== null) window.clearTimeout(current.timer)
  current.timer = null
}

/** Dock the book beside the chat column. Nothing happens outside the spread. */
export function nrBookDockOpen(): boolean {
  const wrap = findWrap()
  const root = wrap?.closest<HTMLElement>('.lab')
  if (!wrap || !root) return false
  if (dock && dock.root !== root) nrBookDockRelease()
  if (dock) { stop(dock); dock.phase = 'open'; dock.wrap = wrap } // opened again while the column was leaving
  else dock = { root, wrap, phase: 'open', timer: null }
  // Each page keeps its words beside chat (chatAside.ts): the pagers' box keeps its size, read before the book narrows.
  chatAsidePrepare(root, wrap)
  root.setAttribute('data-nr-chat-dock', 'open')
  chatAsideFit()
  // CSS sets the live passage at its new measure synchronously. Match
  // the plate in this same paint, even if a recent turn deferred progress.
  getPlateDockController(root)?.redrawImmediate({ s: 1, dx: 0 })
  return true
}

/** Undock: the book takes its full width once the column has left. */
export function nrBookDockClose() {
  const current = dock
  if (!current) return
  stop(current)
  if (reducedMotion()) { nrBookDockRelease(); return }
  current.phase = 'closing'
  current.timer = window.setTimeout(() => { if (dock === current) nrBookDockRelease() }, NR_DOCK_MS)
}

/** Remove every trace at once (the column has left, or the reader left the spread). */
export function nrBookDockRelease() {
  const current = dock
  if (!current) return
  dock = null
  stop(current)
  current.root.removeAttribute('data-nr-chat-dock')
  chatAsideRelease()
  if (current.root.isConnected) getPlateDockController(current.root)?.redrawImmediate({ s: 1, dx: 0 })
}

/** Whether the book is docked (or the column is leaving). */
export function nrBookDockState(): Phase | null {
  return dock?.phase ?? null
}
