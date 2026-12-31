/**
 * Where a card stands on a page (DESIGN-RULES.md 5.6; INTERACTION.md R-101–R-103; MOTION.md M-14;
 * measurements.md § 2 "Card: explain, spread"): 12px under the last line of its passage, or 12px over its first line
 * when it would pass the page's foot. Only overlap the passage if neither side has room to read the answer.
 *
 * Across: the card's right edge stays within 8px of the text block's right edge and its left edge within 8px of the
 * block's left edge (F055, F088, F091, F082); inside that it starts 39.25px before the passage's first word and its
 * arrow (12px square turned 45°, 17px across) stands 60.75px into it, at 94px from the card's edge (the frames that
 * are not held by an edge, F094 and F095, measured on the build's own first word; F054, F078 draw the same 94px).
 * A link's card (primer, summary) points its arrow at the link's centre. Pure, for the tests.
 */
export interface NrRect { left: number; top: number; right: number; bottom: number }

export const NR_ASK_WIDTH = 440
export const NR_ANSWER_ROOM = 220
export const NR_CARD_GAP = 12

/** On the 3D book a card is a larger slip, its words nearer the book's own size; never wider than a page has room for. */
export function nrSlipWidth(width: number): number {
  const page = document.querySelector('.lab[data-nr-b3]:is([data-nr-layout="spread"], [data-nr-layout="compare"]) [data-testid="nr-book"]')?.getBoundingClientRect().width
  return page ? Math.round(Math.max(Math.min(width, 400), Math.min(width * 1.16, page / 2 - 44))) : width
}
export const NR_CARD_REACH = 8
export const NR_CARD_LEAD = 39.25
/** How far into a passage's first word the arrow stands. */
export const NR_ARROW_AHEAD = 60.75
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
  head?: number
  openedSide?: 'below' | 'above'
  /** The lowest y the card may reach (the page's foot). */
  foot: number
  width: number
  height: number
  /** A card that opens over its line unless there is no room above (a chapter end's summary: R-103). */
  prefer?: 'below' | 'above'
  /** The arrow stands this far past `pointAt` (a passage: NR_ARROW_AHEAD; a link's centre: 0). */
  ahead?: number
}): NrPagePlace & { max: number } {
  const { first, last, pointAt, block, head = block.top - NR_CARD_REACH, foot, width, height, prefer = 'below', ahead = 0 } = input
  const belowTop = Math.max(head, last.bottom + NR_CARD_GAP)
  const aboveBottom = Math.min(foot, first.top - NR_CARD_GAP)
  const room = { below: foot - belowTop, above: aboveBottom - head }
  const side = input.openedSide ?? (room[prefer] >= Math.max(height, NR_ANSWER_ROOM)
    ? prefer : room.below >= room.above ? 'below' : 'above')
  const max = Math.min(foot - head, Math.max(NR_ANSWER_ROOM, room[side]))
  const visible = Math.min(max, height)
  const top = side === 'below' ? Math.min(belowTop, foot - visible) : Math.max(head, aboveBottom - visible)
  const lo = block.left - NR_CARD_REACH
  const hi = block.right + NR_CARD_REACH - width
  const left = Math.max(lo, Math.min(hi, pointAt - NR_CARD_LEAD))
  const arrow = Math.max(14, Math.min(width - 14 - 2 * NR_ARROW_HALF, pointAt + ahead - left - NR_ARROW_HALF))
  return { left, top, side, arrow, max }
}

/** Keep the first word's card placement unless that would point outside the
 * selected line beside the arrow (a passage ending with one wrapped word). */
export function nrPassageTip(left: number, width: number, block: NrRect, edge: NrRect, linked?: number | null, viewportWidth = Infinity) {
  const tip = linked ?? (edge.left + edge.right) / 2
  const inset = 2 * NR_ARROW_HALF
  if (linked == null && (edge.right < left + inset || edge.left > left + width - inset)) {
    const aligned = Math.max(tip + inset - width, Math.min(left, tip - inset))
    left = Math.max(block.left - NR_CARD_REACH, Math.min(block.right + NR_CARD_REACH - width, aligned))
  }
  left = Math.max(NR_CARD_GAP, Math.min(left, viewportWidth - width - NR_CARD_GAP))
  const arrow = Math.min(width - inset - NR_ARROW_HALF, Math.max(NR_ARROW_HALF, tip - left - NR_ARROW_HALF))
  return { left, arrow }
}

/** The phone held sideways (F027; measurements.md "Card, phone sideways": 384, 171, 300 wide): a saved card opened from
 * its margin number comes out of the number. Its right edge stands 14px right of the ringed number's centre (the
 * ring's edge), its top 8px under the passage's last line box (F027: the words' box ends at 163, the card starts at
 * 171; or its bottom 8px over the first, past the foot), and its arrow on that edge 18px in from the right (reference
 * .sarr: 12px square, right 18px). */
export const NR_NUMBER_CARD_REACH = 14
export const NR_NUMBER_CARD_GAP = 8
export const NR_NUMBER_ARROW_RIGHT = 18

export function nrNumberPlace(input: { first: NrRect; last: NrRect; number: NrRect; foot: number; width: number; height: number }): NrPagePlace {
  const { first, last, number, foot, width, height } = input
  const belowTop = last.bottom + NR_NUMBER_CARD_GAP
  const side: 'below' | 'above' = belowTop + height <= foot ? 'below' : 'above'
  const top = side === 'below' ? belowTop : first.top - NR_NUMBER_CARD_GAP - height
  const left = (number.left + number.right) / 2 + NR_NUMBER_CARD_REACH - width
  return { left, top, side, arrow: width - NR_NUMBER_ARROW_RIGHT - 2 * NR_ARROW_HALF }
}
