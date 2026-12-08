/**
 * Where a card stands on a page (DESIGN-RULES.md 5.6; INTERACTION.md R-101–R-103; MOTION.md M-14;
 * measurements.md § 2 "Card: explain, spread"): 12px under the last line of its passage, or 12px over its first line
 * when it would pass the page's foot. The text never moves, and the card never covers its own passage.
 *
 * Across: the card's right edge stays within 8px of the text block's right edge and its left edge within 8px of the
 * block's left edge (F055, F088, F091, F082); inside that it starts 75.25px before the passage's first word and its
 * arrow (12px square turned 45°, 17px across) stands 24.75px into it, at 94px from the card's edge (the frames that
 * are not held by an edge, F094 and F095, measured on the build's own first word; F054, F078 draw the same 94px).
 * A link's card (primer, summary) points its arrow at the link's centre. Pure, for the tests.
 */
export interface NrRect { left: number; top: number; right: number; bottom: number }

export const NR_CARD_GAP = 12
export const NR_CARD_REACH = 8
export const NR_CARD_LEAD = 75.25
/** How far into a passage's first word the arrow stands. */
export const NR_ARROW_AHEAD = 24.75
/** The arrow's own box is 12px; its tip is its centre, 6px in. */
export const NR_ARROW_HALF = 6

export interface NrPagePlace { left: number; top: number; side: 'below' | 'above'; arrow: number }

export function nrPagePlace(input: {
  /** The passage's first and last line boxes (the same box for a one-line passage). */
  first: NrRect
  last: NrRect
  /** The x the arrow points at (the passage's start, or a link's centre). */
  pointAt: number
  /** The text block the passage stands in. */
  block: NrRect
  /** The lowest y the card may reach (the page's foot). */
  foot: number
  width: number
  height: number
  /** A card that opens over its line unless there is no room above (a chapter end's summary: R-103). */
  prefer?: 'below' | 'above'
  /** The arrow stands this far past `pointAt` (a passage: NR_ARROW_AHEAD; a link's centre: 0). */
  ahead?: number
}): NrPagePlace {
  const { first, last, pointAt, block, foot, width, height, prefer = 'below', ahead = 0 } = input
  const belowTop = last.bottom + NR_CARD_GAP
  const aboveTop = first.top - NR_CARD_GAP - height
  const fitsBelow = belowTop + height <= foot
  const side: 'below' | 'above' = prefer === 'above'
    ? (aboveTop >= block.top - NR_CARD_REACH || !fitsBelow ? 'above' : 'below')
    : (fitsBelow ? 'below' : 'above')
  const top = side === 'below' ? belowTop : aboveTop
  const lo = block.left - NR_CARD_REACH
  const hi = block.right + NR_CARD_REACH - width
  const left = Math.max(lo, Math.min(hi, pointAt - NR_CARD_LEAD))
  const arrow = Math.max(14, Math.min(width - 14 - 2 * NR_ARROW_HALF, pointAt + ahead - left - NR_ARROW_HALF))
  return { left, top, side, arrow }
}
