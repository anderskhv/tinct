/**
 * The animation clock (CODER-PROMPT "Proof" 1). Every leather-book animation is a pure function of time, `frame(t)`;
 * in normal use `requestAnimationFrame` drives it. With `?animClock=manual` in the URL the clock stops and
 * `window.__tinctAnim.frame(name, t)` renders the named animation at exactly `t` ms, so a Playwright run can step any
 * frame and compare it with the reference (`window.study.frame(t)`). Without the query nothing is installed.
 */
export interface Animation {
  /** Total length in ms. */
  dur: number
  frame: (t: number) => void
}

const registry = new Map<string, Animation>()
let manual: boolean | null = null

export function manualClock(search: string = typeof location === 'undefined' ? '' : location.search): boolean {
  if (manual == null) manual = new URLSearchParams(search).get('animClock') === 'manual'
  return manual
}

declare global {
  interface Window { __tinctAnim?: { names: () => string[]; frame: (name: string, t: number) => boolean; dur: (name: string) => number | null } }
}

let installed = false
function install(): void {
  if (typeof window === 'undefined' || installed) return
  installed = true
  // The reader's opening script (a classic bundle of its own, readerOpeningEntry.ts) carries its own copy of this module:
  // whichever installs second hands names it does not know to the first, so both registries answer.
  const prev = window.__tinctAnim
  window.__tinctAnim = {
    names: () => [...new Set([...registry.keys(), ...(prev?.names() ?? [])])],
    frame: (name, t) => { const a = registry.get(name); if (!a) return prev?.frame(name, t) ?? false; a.frame(t); return true },
    dur: (name) => registry.get(name)?.dur ?? prev?.dur(name) ?? null,
  }
}

/**
 * Plays an animation. Returns a promise that settles when it has played (at once, after its first frame, under the
 * manual clock, which leaves the frames to `__tinctAnim`) and a stop function.
 */
export function play(name: string, animation: Animation, { reducedMotion = false }: { reducedMotion?: boolean } = {}): { done: Promise<void>; stop: () => void } {
  if (manualClock()) {
    registry.set(name, animation); install()
    animation.frame(0)
    return { done: Promise.resolve(), stop: () => { registry.delete(name) } }
  }
  if (reducedMotion) { animation.frame(animation.dur); return { done: Promise.resolve(), stop: () => {} } }
  let raf = 0, stopped = false
  const done = new Promise<void>((resolve) => {
    const t0 = performance.now()
    const tick = (now: number) => {
      if (stopped) { resolve(); return }
      const t = Math.min(animation.dur, now - t0)
      animation.frame(t)
      if (t >= animation.dur) { resolve(); return }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  })
  return { done, stop: () => { stopped = true; cancelAnimationFrame(raf) } }
}

/** For tests: forget the cached query. */
export function resetClockForTests(): void { manual = null; installed = false; registry.clear(); if (typeof window !== 'undefined') delete window.__tinctAnim }

/**
 * Registers an animation for the manual clock only (`?animClock=manual`), without rendering a frame: for the studies of
 * something the reader does (Scroll mode's reading and chapter end), which nothing plays in normal use.
 */
export function register(name: string, animation: Animation): () => void {
  if (!manualClock()) return () => {}
  registry.set(name, animation); install()
  return () => { if (registry.get(name) === animation) registry.delete(name) }
}
