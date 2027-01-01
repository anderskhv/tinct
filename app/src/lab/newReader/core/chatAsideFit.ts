/**
 * The text size of the spread beside the docked chat (option D, Anders, 1 Jan 2027; core/chatAside.ts).
 *
 * With chat open the two pages stand narrower beside it, and each keeps exactly the words it held: only the lines
 * inside a page rewrap. The text is set at the largest size at which every page's own words still fit its new box,
 * found by measuring, never below a floor. Pure: `fits` is the measurement.
 */

/** The smallest the book text goes beside chat, in px, whatever the reader's own size. */
export const NR_ASIDE_FLOOR_PX = 13
/** …and never below this share of the size the reader has without chat. */
export const NR_ASIDE_FLOOR_SHARE = 0.72

/** The floor for a reader whose text is `base` px without chat (never above `base`). */
export function chatAsideFloor(base: number): number {
  return Math.min(base, Math.max(NR_ASIDE_FLOOR_PX, base * NR_ASIDE_FLOOR_SHARE))
}

export type ChatAsideFit =
  /** The pages fit at the reader's own size: nothing changes. */
  | { kind: 'same' }
  /** The largest size, to `step`, at which every page fits. */
  | { kind: 'fit'; size: number }
  /** Not even the floor holds a page: the chapter is laid out again for the narrower box, at the reader's own size. */
  | { kind: 'reflow' }

/**
 * The largest size in [floor, base] at which `fits` holds, to a `step` of a pixel (sizes are whole steps: 16.0, 17.2).
 * `fits` must only get harder as the size grows (a page that holds its words at one size holds them at any smaller).
 */
export function fitChatAsideSize(base: number, floor: number, fits: (px: number) => boolean, step = 0.1): ChatAsideFit {
  if (!(base > 0) || fits(base)) return { kind: 'same' }
  const units = (px: number) => px / step
  // Whole steps: the smallest at or above the floor, the largest strictly below the base (which did not fit).
  let low = Math.ceil(units(Math.min(floor, base)) - 1e-6)
  let high = Math.ceil(units(base) - 1e-6) - 1
  const size = (n: number) => Math.round(n * step * 1000) / 1000
  if (high < low || !fits(size(low))) return { kind: 'reflow' }
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (fits(size(mid))) low = mid
    else high = mid - 1
  }
  return { kind: 'fit', size: size(low) }
}
