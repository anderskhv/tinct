/**
 * Where a note's mark may stand across its page (Anders, 23 Dec 2026: "u shouldnt be able to have a note run into the
 * middle, just beside it is fine"): the whole mark stays on its own page, a little clear of the fold, and off the
 * page's outer edge. Used when a note is made and when any note is drawn, so older notes come clear of it too.
 */
/** Half the mark's button, the area that takes a click (30 px; the drawn letter in it is 21 px). */
const HALF = 15
const CLEAR_OF_FOLD = 6
const CLEAR_OF_EDGE = 2

/** The mark's centre for an x on the page. A page is one of the spread's two leaves; the fold is its inner side. */
export function noteMarkX(page: { left: number; right: number }, side: 'left' | 'right', x: number): number {
  const fold = HALF + CLEAR_OF_FOLD, edge = HALF + CLEAR_OF_EDGE
  const lo = page.left + (side === 'left' ? edge : fold), hi = page.right - (side === 'left' ? fold : edge)
  return lo > hi ? (page.left + page.right) / 2 : Math.max(lo, Math.min(hi, x))
}
