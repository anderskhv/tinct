/**
 * Scroll mode's top bar while reading (Anders, 16 Dec 2026; delight.js `S.scrollread`, PROPOSAL.md § 3): it arrives
 * quiet ("← Title · Chapter" at QUIET, the rest away); scrolling down takes it away, fading and rising 6 px over 240 ms;
 * scrolling up brings it back in full, controls and all, over 240 ms, anywhere in the book (owner feedback 18 Dec 2026:
 * "it should appear at any scroll up or click on the top"; the 17 Dec zone near the top of the scroll is no longer used).
 *
 * As a pure function of the scroll's samples (top, t), so a frame at t is exact under the manual clock. The reference
 * starts each fade 20 ms after the scroll starts to move (down at 300 → 320, up at 2900 → 2920); a fade here starts
 * 20 ms after its run started, or when the run is recognised, whichever is later.
 *
 * Jitter (one-shot E6, Anders 16 Dec 2026: "the bar flickered in and out while he read"): a reversal under 4 px is the
 * hand's noise and counts for nothing; a run must reach 24 px down or 16 px up (the design's "any upward movement",
 * past a trackpad's jitter), and the bar changes at most once in 500 ms.
 */
import { E, QUIET, lerp, seg } from './motion'

export type ScrollBarState = 'quiet' | 'away' | 'full'
export interface ScrollBarValue { bar: number; modes: number; lift: number }

export const SCROLL_BAR_MS = 240
export const SCROLL_BAR_DELAY_MS = 20
export const SCROLL_AWAY_PX = 24
export const SCROLL_BACK_PX = 16
export const SCROLL_JITTER_PX = 4
export const SCROLL_FLIP_MS = 500
/** One frame: a run that starts after a long rest is taken to have started a frame before its first sample. */
const FRAME_MS = 17

const TARGET: Record<ScrollBarState, { bar: number; modes: number }> = {
  quiet: { bar: QUIET, modes: 0 },
  away: { bar: 0, modes: 0 },
  full: { bar: 1, modes: 1 },
}

export class ScrollBar {
  state: ScrollBarState = 'quiet'
  private from = TARGET.quiet
  private to = TARGET.quiet
  private start = -Infinity
  private last: number | null = null
  private lastT = -Infinity
  private travelled = 0
  private runStart = -Infinity
  private pending = 0
  private pendingStart = -Infinity
  private flippedAt = -Infinity

  /** `backZone`: scrolling up brings the bar back only within this many px of the scroll's top. Scroll mode passes none
   *  since the owner feedback of 18 Dec 2026: Infinity, the reference's "any upward movement". */
  constructor(state: ScrollBarState = 'quiet', private readonly backZone = Infinity) { this.state = state; this.from = this.to = TARGET[state] }

  /** The bar at time t: opacity of "← Title · Chapter", of the controls, and the rise (px). Rounded as the reference. */
  private k(t: number): number { return this.start === -Infinity ? 1 : E.inOut(seg(t, this.start, this.start + SCROLL_BAR_MS)) }

  value(t: number): ScrollBarValue {
    const k = this.k(t)
    const bar = lerp(this.from.bar, this.to.bar, k), modes = lerp(this.from.modes, this.to.modes, k)
    return { bar: Number(bar.toFixed(3)), modes: Number(modes.toFixed(3)), lift: Number((-6 * (1 - Math.max(bar, modes))).toFixed(2)) }
  }

  /** Moves to `state` from wherever the bar stands at t; the fade starts at `at` (default t). */
  go(state: ScrollBarState, t: number, at = t): boolean {
    if (state === this.state) return false
    const k = this.k(t)
    this.from = { bar: lerp(this.from.bar, this.to.bar, k), modes: lerp(this.from.modes, this.to.modes, k) }
    this.to = TARGET[state]
    this.start = Math.max(t, at)
    this.state = state
    this.flippedAt = t
    return true
  }

  /** A scroll position seen at t (the reader's own scrolling). Returns true when the bar changed state. */
  sample(top: number, t: number): boolean {
    if (this.last == null) { this.last = top; this.lastT = t; return false }
    const delta = top - this.last
    if (delta === 0) { this.lastT = t; return false }
    if (this.travelled === 0) {
      this.runStart = Math.max(this.lastT, t - FRAME_MS)
      this.travelled = delta
    } else if (Math.sign(delta) !== Math.sign(this.travelled)) {
      // A reversal: noise until it has gone 4 px; then a run of its own, from where it began.
      if (this.pending === 0) this.pendingStart = Math.max(this.lastT, t - FRAME_MS)
      this.pending += delta
      this.last = top; this.lastT = t
      if (Math.abs(this.pending) < SCROLL_JITTER_PX) return false
      this.travelled = this.pending; this.runStart = this.pendingStart; this.pending = 0
    } else {
      this.pending = 0
      this.travelled += delta
    }
    this.last = top; this.lastT = t
    if (t - this.flippedAt <= SCROLL_FLIP_MS) return false
    if (this.travelled >= SCROLL_AWAY_PX && this.state !== 'away') return this.go('away', t, this.runStart + SCROLL_BAR_DELAY_MS)
    if (this.travelled <= -SCROLL_BACK_PX && this.state !== 'full' && top <= this.backZone) return this.go('full', t, this.runStart + SCROLL_BAR_DELAY_MS)
    return false
  }

  /** A scroll that is not the reader's (a jump, narration): seen, so the next run measures from here, and no more. */
  forget(top: number, t: number): void { this.last = top; this.lastT = t; this.travelled = 0; this.pending = 0 }

  /**
   * The page moved itself by `by` px to keep the words where they were (text above grew or shrank and the reader put
   * the held word back; BookScrollReader's reanchor). Not scrolling: the next sample is measured from the moved place,
   * so the reader's own movement in the same scroll event still counts, and the page's does not. Without it a line
   * that left the text above while the reader scrolled read as 32 px scrolled up and brought the bar back (E6 on CI,
   * 17 Dec 2026: two flips at scrollTop 1992 → 1960, 140 ms after a wheel of -4).
   */
  shift(by: number): void { if (this.last != null) this.last += by }

  /** Is the bar moving at t? */
  moving(t: number): boolean { return t < this.start + SCROLL_BAR_MS }
}

/** The reference's reading study replayed through the bar, 1 ms at a time (delight.js `S.scrollread`). */
export function scrollReadReplay(t: number, path: (t: number) => number): { y: number } & ScrollBarValue {
  const bar = new ScrollBar('quiet')
  for (let s = 0; s <= Math.floor(t); s++) bar.sample(path(s), s)
  if (t !== Math.floor(t)) bar.sample(path(t), t)
  return { y: path(t), ...bar.value(t) }
}
