/**
 * The 3D book's cards (Anders, 31 Dec 2026: the first of four ways): an answer is read without scrolling inside a card.
 * It lies close by its words; one too long to lie there lies on the page opposite. Only on the 3D book.
 */
export const onSlip = (): boolean => typeof document !== 'undefined' && !!document.querySelector('.lab[data-nr-b3]')

/** The words of a slip are smaller than the book's, so its line can be as wide as the page's own. */
export function slipWidth(drawn: number, short: boolean): number {
  const half = (document.querySelector('.lab[data-nr-b3] [data-testid="nr-book"]')?.getBoundingClientRect().width ?? 0) / 2
  if (!half || short) return drawn
  return Math.round(Math.max(Math.min(drawn, half - 40), Math.min(500, half - 64)))
}

/** On the page opposite its words, level with them, as tall as its answer; a line leads from the words to it. */
export function oppositePlace(input: { book: { left: number; right: number }; first: { left: number; bottom: number }; last: { right: number; bottom: number }; head: number; foot: number; width: number; height: number }) {
  const { book, first, last, head, foot, width, height } = input, middle = (book.left + book.right) / 2
  const onLeft = (first.left + last.right) / 2 < middle, spare = Math.max(24, ((book.right - book.left) / 2 - width) / 2)
  const left = Math.round(onLeft ? middle + spare : middle - spare - width)
  const line = (onLeft ? last : first).bottom - 1
  const top = Math.round(Math.max(head, Math.min(line - 34, foot - Math.min(height, foot - head))))
  const reach = onLeft ? left - last.right - 2 : first.left - 2 - (left + width)
  return { left, top, max: foot - head, thread: { side: onLeft ? 'left' as const : 'right' as const, y: Math.max(12, line - top), reach: Math.max(0, reach) } }
}
