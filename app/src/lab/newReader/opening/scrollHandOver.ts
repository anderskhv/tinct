/**
 * Scroll mode's opening from the shelf (?opening=2; PROPOSAL.md § 3 "Opening from the library (`scroll` variant)",
 * the reference's `S.fromlib.scrollFrame`): what the opening's own script (scrollFlight.ts, in the reader's head) and
 * the reader's Scroll mode (delight/scrollMode.ts) share. One timeline, the reference's, in ms: the book leaves the
 * card at 500 and lands at 1520; it tips back onto the top roller 1250–1640 and is gone by 1660; the rollers appear
 * 1540–1640 and grow 1600–1820; the lower roller unrolls the sheet 1760–2900.
 *
 * The two halves run on the compositor and are joined by time, not by a frame callback: both are started against the
 * moment the book starts to tip (`at`, on the document's timeline; or, when that moment is not known as a time, `lead`
 * ms from now).
 */
export const SCROLL_OPEN = {
  /** The flight's first moment (the tap is the reader's own; the reference's cursor comes before it). */
  lift: 500,
  /** The book lies at the top of the sheet. */
  land: 1520,
  /** The book starts to tip back onto the top roller's axis: the join. */
  tip: 1250,
  /** The book has gone into the roller. */
  gone: 1660,
  /** Where the reader's part of the timeline starts, and its end. */
  unroll: 1500,
  end: 3600,
  /** The library's picture gives way as the scroll opens (Anders, 17 Dec 2026: only then, and gradually). */
  dissolveAt: 1540,
  dissolveMs: 1500,
  dissolveEase: 'cubic-bezier(.4,0,.5,1)',
} as const

export interface ScrollOpenStart {
  /** The tip's start on the document timeline, or null: then it is `lead` ms from now. */
  at: number | null
  lead: number
  /** The library's picture is still behind the reader (false: the overlay left without it). */
  picture?: boolean
}
/** What the reader's Scroll mode leaves on `window.__tinctScrollOpen` once its unroll is made and held. */
export interface ScrollOpen { play(start: ScrollOpenStart): void }
export const SCROLL_OPEN_READY = 'nr-scroll-open-ready'

/** Starts a made animation `offset` ms after the tip's start. */
export function startAfterTip(animation: Animation, start: ScrollOpenStart, offset: number): void {
  try {
    animation.effect?.updateTiming({ delay: offset + (start.at == null ? start.lead : 0) })
    animation.play()
    if (start.at != null) animation.startTime = start.at
  } catch { /* gone */ }
}
