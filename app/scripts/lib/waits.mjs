// Waits on a real signal for the browser checks (scripts/check-*.mjs), in place of "wait N ms, then read".
//
// A fixed wait before an assertion is a race on a slow runner: the page had not got there yet, and the check failed
// on the harness, not on the reader (CI, 17 Dec 2026: four such failures in one night). Each helper here waits for the
// thing itself, and a timeout THROWS with what was waited for and what was last seen. It never returns quietly for
// the assertion after it to read a page that had not settled.
//
// What these are not for: a wait that is itself the measurement (a perf window, "nothing appears within 300 ms"),
// and the pause a real hand makes between two inputs. Those stay fixed times, with a comment saying which they are.

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const show = value => { try { const text = JSON.stringify(value); return text === undefined ? String(value) : text.length > 600 ? `${text.slice(0, 600)}…` : text } catch { return String(value) } }

/**
 * A reader's pause before the next key or press. Not a wait for the page: the reader answers some inputs by when they
 * come (the first click within 600 ms of an action only dismisses; a bar just drawn is not yet listening for a typed
 * letter), so the time is part of the input and stays what the check had. A wait on a signal goes before an assertion;
 * this goes before an input. CI, 17 Dec 2026: with the pause after Escape gone, check-new-reader-slim-ask typed its
 * next letter before the selection's bar took keys, on a runner slower than any local run.
 */
export const pause = (page, ms) => page.waitForTimeout(ms)

/**
 * Read until `pass(value)` holds, then return that value. `read` runs in Node (it may ask the page); the value the
 * assertion needs is the one returned, so the assertion judges exactly what the wait saw.
 *   const marks = await until('the highlight to be stored', () => stored(page), marks => marks.length === 1)
 */
export async function until(what, read, pass = Boolean, { timeout = 15000, every = 50 } = {}) {
  const started = Date.now()
  let value
  let error = null
  for (;;) {
    try { value = await read(); error = null } catch (thrown) { error = thrown }
    if (!error && pass(value)) return value
    if (Date.now() - started >= timeout) {
      throw new Error(`timed out after ${timeout} ms waiting for ${what}; last read: ${error ? `threw ${error.message}` : show(value)}`)
    }
    await sleep(every)
  }
}

/** `n` animation frames of the page, drawn: what was changed before the call has been laid out and painted after it. */
export async function frames(page, n = 2) {
  await page.evaluate(count => new Promise(resolve => {
    const step = left => left <= 0 ? resolve() : requestAnimationFrame(() => step(left - 1))
    step(count)
  }), n)
}

/**
 * No CSS transition, CSS animation or Web Animation still running on or under `selector` (the whole document by
 * default), then two frames. Animations that never end (an `infinite` spinner) or that a scroll drives (they stand still
 * with the page, yet always count as running) are not waited for.
 */
export async function atRest(page, selector = null, { timeout = 15000, what = selector ? `${selector} to come to rest` : 'the page to come to rest' } = {}) {
  const running = () => page.evaluate(sel => {
    const roots = sel ? [...document.querySelectorAll(sel)] : [document.documentElement]
    return document.getAnimations().filter(animation => {
      if (animation.playState !== 'running' && animation.playState !== 'pending') return false
      const timing = animation.effect?.getComputedTiming?.()
      if (timing && timing.endTime === Infinity) return false
      if (animation.timeline && !(animation.timeline instanceof DocumentTimeline)) return false
      const target = animation.effect?.target
      return !sel || (target instanceof Element && roots.some(root => root.contains(target)))
    }).map(animation => animation.animationName || animation.transitionProperty || animation.id || 'animation')
  }, selector)
  await until(what, running, names => names.length === 0, { timeout })
  await frames(page, 2)
}

/**
 * The first element matching `selector` that has a box has stopped moving: its box is the same over `still`
 * animation frames in a row and no finite animation runs on it or around it. For "open it, then measure it" and
 * "open it, then take its picture", where a fixed wait stood in for the opening motion. Returns the box.
 */
export async function steadyBox(page, selector, { timeout = 15000, still = 3, what = `${selector} to stand still` } = {}) {
  const result = await page.evaluate(({ selector, timeout, still }) => new Promise(resolve => {
    const started = performance.now()
    let last = null
    let same = 0
    const moving = element => document.getAnimations().some(animation => {
      if (animation.playState !== 'running' && animation.playState !== 'pending') return false
      const timing = animation.effect?.getComputedTiming?.()
      if (timing && timing.endTime === Infinity) return false
      const target = animation.effect?.target
      return target instanceof Element && (target.contains(element) || element.contains(target))
    })
    const step = () => {
      const element = [...document.querySelectorAll(selector)].find(node => node.getClientRects().length)
      const box = element ? element.getBoundingClientRect() : null
      const now = box ? [box.x, box.y, box.width, box.height].map(n => Math.round(n * 100) / 100).join(',') : null
      if (now !== null && now === last && !moving(element)) same += 1
      else same = 0
      last = now
      if (now !== null && same >= still) { resolve({ ok: true, box: { x: box.x, y: box.y, width: box.width, height: box.height } }); return }
      if (performance.now() - started > timeout) { resolve({ ok: false, last }); return }
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }), { selector, timeout, still })
  if (!result.ok) throw new Error(`timed out after ${timeout} ms waiting for ${what}; last box: ${result.last ?? 'none (no such element with a box)'}`)
  return result.box
}
