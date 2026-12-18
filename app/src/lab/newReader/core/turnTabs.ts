/**
 * The turn tabs (`lab-page-prev` / `lab-page-next`) are shown only while a pointer is near them (owner feedback 18 Dec
 * 2026: "should only appear if you hover in that area, rn they show too easily and disappear too hardly"; it was the
 * whole book, Anders, 16 Dec 2026). Each tab has its own zone at the book's outer edge, half-way up: from the board's
 * rim to 112 px onto the page, 120 px above and below the tab's middle. The tab fades in over 150 ms when the pointer
 * comes into its zone and out at once it leaves; a key that turns the page (→ ← space PageUp PageDown) hides them
 * until the pointer moves again; never on touch. They stay focusable: keyboard focus on one shows it (CSS
 * :focus-visible).
 *
 * The state is an attribute on the reader root, `data-nr-tabs="prev"` or `"next"`, read by realism/styles.css.
 */
export const TURN_TAB_FADE_MS = 150
const TURN_KEYS = new Set(['ArrowRight', 'ArrowLeft', ' ', 'PageUp', 'PageDown'])
/** How far beyond the page block the book reaches (board, stacks and the tabs on its edge), in CSS px. */
const BOOK_REACH_PX = 48
/** The zone of a tab: this far onto the page from the book's edge, and this far above and below the tab's middle. */
export const TURN_TAB_ZONE_IN_PX = 112
export const TURN_TAB_ZONE_HALF_PX = 120

export interface TurnTabsOptions {
  /** The book's page block on screen (the spread's `.lab-page-wrap`), or null while there is none. */
  book: () => DOMRect | null
}

export function installTurnTabs(root: HTMLElement, { book }: TurnTabsOptions): () => void {
  const set = (side: 'prev' | 'next' | null) => {
    if (side) root.setAttribute('data-nr-tabs', side)
    else root.removeAttribute('data-nr-tabs')
  }
  const over = (x: number, y: number): 'prev' | 'next' | null => {
    const rect = book()
    if (!rect) return null
    if (Math.abs(y - (rect.top + rect.bottom) / 2) > TURN_TAB_ZONE_HALF_PX) return null
    if (x >= rect.left - BOOK_REACH_PX && x <= rect.left + TURN_TAB_ZONE_IN_PX) return 'prev'
    if (x <= rect.right + BOOK_REACH_PX && x >= rect.right - TURN_TAB_ZONE_IN_PX) return 'next'
    return null
  }
  const onMove = (event: PointerEvent) => {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') { set(null); return }
    set(over(event.clientX, event.clientY))
  }
  const onLeave = () => set(null)
  const onKey = (event: KeyboardEvent) => { if (TURN_KEYS.has(event.key)) set(null) }
  window.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  window.addEventListener('keydown', onKey, true)
  return () => {
    window.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    window.removeEventListener('keydown', onKey, true)
    set(null)
  }
}
