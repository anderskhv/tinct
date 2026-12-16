/**
 * The turn tabs (`lab-page-prev` / `lab-page-next`) are shown only while a pointer is over the book (Anders, 16 Dec 2026,
 * leather book; delight.js `turnTab`, `S.turntab`): they fade in over 150 ms when the pointer comes onto the book and out
 * when it leaves; a key that turns the page (→ ← space PageUp PageDown) hides them until the pointer moves again; never
 * on touch. They stay focusable: keyboard focus on one shows it (CSS :focus-visible).
 *
 * The state is an attribute on the reader root, `data-nr-tabs="shown"`, read by realism/styles.css.
 */
export const TURN_TAB_FADE_MS = 150
const TURN_KEYS = new Set(['ArrowRight', 'ArrowLeft', ' ', 'PageUp', 'PageDown'])
/** How far beyond the page block the book reaches (board, stacks and the tabs on its edge), in CSS px. */
const BOOK_REACH_PX = 48

export interface TurnTabsOptions {
  /** The book's page block on screen (the spread's `.lab-page-wrap`), or null while there is none. */
  book: () => DOMRect | null
}

export function installTurnTabs(root: HTMLElement, { book }: TurnTabsOptions): () => void {
  const set = (shown: boolean) => {
    if (shown) root.setAttribute('data-nr-tabs', 'shown')
    else root.removeAttribute('data-nr-tabs')
  }
  const over = (x: number, y: number) => {
    const rect = book()
    if (!rect) return false
    return x >= rect.left - BOOK_REACH_PX && x <= rect.right + BOOK_REACH_PX && y >= rect.top && y <= rect.bottom
  }
  const onMove = (event: PointerEvent) => {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') { set(false); return }
    set(over(event.clientX, event.clientY))
  }
  const onLeave = () => set(false)
  const onKey = (event: KeyboardEvent) => { if (TURN_KEYS.has(event.key)) set(false) }
  window.addEventListener('pointermove', onMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  window.addEventListener('keydown', onKey, true)
  return () => {
    window.removeEventListener('pointermove', onMove)
    document.documentElement.removeEventListener('pointerleave', onLeave)
    window.removeEventListener('keydown', onKey, true)
    set(false)
  }
}
