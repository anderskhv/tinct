import { nrDisplayPin } from '../nrDisplayPin'

/** The board changes size in this many steps over a whole book: often enough to show progress, rarely enough that a
 *  page turn almost never repaints the board and its large shadow (realism/styles.css). */
export const BOOK_STACK_STEPS = 26

/**
 * How far into the book the reader is, 0…1, for the page stacks at the fore-edges (owner round 1, item 1): the left
 * stack is the pages read, the right one the pages to come. From production's book page estimate (page n of N), or
 * from the state page's pinned book percentage, in steps of 1/26.
 */
export function bookStackProgress(page: number, pages: number): number {
  const pinned = nrDisplayPin()?.bookPercent
  const share = pinned != null ? pinned / 100 : pages > 1 ? (page - 1) / (pages - 1) : 0
  if (!Number.isFinite(share)) return 0
  return Math.round(Math.min(1, Math.max(0, share)) * BOOK_STACK_STEPS) / BOOK_STACK_STEPS
}
