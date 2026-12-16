/**
 * The first click after an action only dismisses (owner ruling, Anders, 16 Dec 2026: "when u click away from a
 * highlight action I often end with a define card. lets make sure that clicks right after actions are not opening
 * define cards, rather would have to click twice in cases where there's doubt").
 *
 * A click outside an open bar, popup or card is already taken by that surface (consumeDismissGesture). What was left: a
 * surface that closes itself on the action (×, Escape, Copy, an Explain card closed) leaves nothing open, so the
 * reader's reflex click away, landing on a word, defined it. An action arms this guard; the next word click within
 * DISMISS_GUARD_MS is dismiss-only and disarms it, so the reader's second click defines as always. With nothing armed a
 * word click defines at once.
 *
 * 600ms: the top of the 400–600ms band the brief allows. The reflex "click away" after pressing a button is one short
 * mouse move and a click (about 300–500ms, measured in the check at 120 and 450ms); a reader who has read the page and
 * chooses a word takes well over a second, and the guard only ever costs one extra click.
 */

export const DISMISS_GUARD_MS = 600

/** The surfaces whose buttons and keys are actions: the selection bar and its More list, the define popup, every
 *  card (AI cards, the note card, the chooser). */
const ACTION_SURFACES = '[data-testid="nr-selection-bar"], [data-testid="nr-more"], .nr-more, .selection-popup, .nr-card, [data-testid="nr-card"]'

let armedAt = Number.NEGATIVE_INFINITY

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

/** An action happened (a button in a bar or card, a key while one is open): the next word click only dismisses. */
export function nrArmDismissGuard(at: number = now()): void {
  armedAt = at
}

/** True (and disarmed) when this word click comes within the guard window of an action: it must only dismiss. */
export function nrTakeDismissClick(at: number = now()): boolean {
  if (at - armedAt > DISMISS_GUARD_MS || at < armedAt) return false
  armedAt = Number.NEGATIVE_INFINITY
  return true
}

let installed = false

/** Arms the guard on every click on an action surface and every key pressed while one is open (Escape, the bar's
 *  shortcuts; not typing in a field). Window capture, so it sees the click before the surface's own handler closes it. Installed once. */
export function nrInstallDismissGuard(): void {
  if (installed || typeof window === 'undefined') return
  installed = true
  window.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest(ACTION_SURFACES)) nrArmDismissGuard()
  }, true)
  // A press outside a surface that is still open is that surface's own dismiss (it takes the gesture): it is the one
  // dismissing click, so the click after it defines again.
  window.addEventListener('pointerdown', event => {
    const target = event.target instanceof Element ? event.target : null
    if (target && !target.closest(ACTION_SURFACES) && document.querySelector(ACTION_SURFACES)) armedAt = Number.NEGATIVE_INFINITY
  }, true)
  window.addEventListener('keydown', event => {
    // Typing in a card's field is no action on the page (its Enter sends, and the answer keeps the card open).
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('input, textarea, [contenteditable]:not([contenteditable="false"])')) return
    if (event.key === 'Escape' || document.querySelector(ACTION_SURFACES)) nrArmDismissGuard()
  }, true)
}

/** For the tests. */
export function nrResetDismissGuard(): void {
  armedAt = Number.NEGATIVE_INFINITY
}
