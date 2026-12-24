/**
 * Page turns in a scrolled reader, as Continue counts them (preReader/continueGate.ts): each three quarters of a
 * screen the reader scrolls the text, forward or back, the same measure the margin view's frame uses
 * (public/lab/addbook/js/tinct-book.js). One scroll event is at most one turn, so a jump (End, the minimap) is one.
 * The caller passes only the reader's own scrolling, never a landing, a reflow or a correction.
 */
export const SCREEN_TURN_FRACTION = 0.75

export interface ScreenTurns {
  /** The reader scrolled the text by `movement` pixels in a view `height` pixels tall. */
  scrolled(movement: number, height: number): void
}

export function createScreenTurns(onTurn: () => void): ScreenTurns {
  let travelled = 0
  return {
    scrolled(movement, height) {
      if (!Number.isFinite(movement) || movement === 0 || !(height > 0)) return
      travelled += Math.abs(movement)
      const step = height * SCREEN_TURN_FRACTION
      if (travelled < step) return
      travelled = Math.min(travelled - step, step - 1)
      onTurn()
    },
  }
}
