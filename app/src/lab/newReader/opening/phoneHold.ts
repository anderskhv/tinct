/**
 * The openings' hold behind ?opening=2 (the phone's, phoneOpening.ts; the desktop's flights, openingRun.ts), apart from
 * the scenes: its times, its rule, and the watch that applies the rule to the page's frames.
 */
/**
 * Behind `?opening=2` (Anders, 18 Dec 2026: "my first book opening on phone was rather choppy, my second one was
 * smooth"): the first frame stands still until the reader is laid out and has gone quiet, so the reader's own start (its
 * files, their compiling, the first layout, the rest of the chapter's pages) never runs under a moving book, on a first
 * opening or a later one. The motion then runs through without resting. A reader that is not there this long after the
 * first frame gets the motion as before: the book lifts and rests in the middle for it.
 */
export const PHONE_HOLD_CAP_MS = 2500
/** Quiet: frames have come on time (no gap over PHONE_QUIET_GAP_MS) for this long. */
export const PHONE_QUIET_MS = 200
export const PHONE_QUIET_GAP_MS = 40

/**
 * The hold's rule, apart from the clock: given the gaps between the frames seen since the reader said it was laid out
 * (ms, oldest first), whether the page has been quiet long enough for the book to move.
 */
export function phoneQuiet(gaps: readonly number[], quietMs = PHONE_QUIET_MS, gapMs = PHONE_QUIET_GAP_MS): boolean {
  let calm = 0
  for (let i = gaps.length - 1; i >= 0; i--) {
    if (gaps[i] > gapMs) return false
    calm += gaps[i]
    if (calm >= quietMs) return true
  }
  return false
}

/**
 * Calls `quiet` once the page's frames have come on time for PHONE_QUIET_MS (a late frame starts the count again).
 * Returns the way to stop watching.
 */
export function whenQuiet(quiet: () => void): () => void {
  let gaps: number[] = []
  let last = -1
  let raf = 0
  let stopped = false
  const watch = (now: number) => {
    if (stopped) return
    if (last >= 0) {
      const gap = now - last
      if (gap > PHONE_QUIET_GAP_MS) gaps = []
      else gaps.push(gap)
      if (phoneQuiet(gaps)) { stopped = true; quiet(); return }
    }
    last = now
    raf = requestAnimationFrame(watch)
  }
  raf = requestAnimationFrame(watch)
  return () => { stopped = true; cancelAnimationFrame(raf) }
}
