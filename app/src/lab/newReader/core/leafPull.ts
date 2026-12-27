/**
 * Pulling a page of the two-page book over by its outer edge (the page peel; Anders, 27 Dec 2026: "soft looks nice"). A
 * press on the bare paper at the edge, drawn inward, lifts the leaf, which follows the hand and stays where it is held;
 * let go past the middle, or flicked, it turns, and otherwise it lies back down. The leaf itself is NrLeafTurn's
 * (`PullPort`); this file hears the hand and decides. Loaded after the first page (NrLeafTurn).
 *
 * Text, marks, notes, links, an existing selection and open panels keep their press, and so does a click without a drag.
 */
import './leafPull.css'

/** How far in from the paper's outer edge a press takes the page, px. */
const REACH = { mouse: 50, touch: 58 }
/** A window's own edge, px: a touch there is Safari's way back or forward. */
const SAFARI_EDGE = 20
/** A pull begins here, px. */
const START = 6
/** The part of the hand's way its speed is taken from, ms, and how long a still hand keeps its speed. */
const TRAIL_MS = 95, STILL_MS = 100
/** A leaf that had to wait for its page comes up to the hand in this time, ms. */
const CATCH_UP_MS = 140

const TURNS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])
const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Fn'])

export type Direction = 1 | -1
/** A leaf in the hand. Distances in px from the press, inward. */
export interface LiftedLeaf { draw(distance: number): void; letGo(turns: boolean): void }
export interface PullPort {
  /** The page can be turned now, as far as anything open over it goes. */
  free(): boolean
  /** Changes when the reader goes, or asks to go, anywhere but where a pulled page takes it: a pull not lifted yet is over. */
  moves(): number
  /** Lifts the leaf at this height of the page. 'wait': its page is not ready yet. null: no page of text lies there. */
  lift(direction: Direction, y: number): LiftedLeaf | 'wait' | null
  /** An ordinary turn: the pull was a turn, but its page never came. */
  turn(direction: Direction): void
  /** Something else is about to turn the page: a leaf falling into its turn lands now, any other is gone. */
  settle(): void
  /** The turn is called off: the page lies where it lay, though its leaf was falling. False when no leaf was up. */
  cancel(): boolean
}

export interface TrailPoint { at: number; x: number }

/** The hand's speed as it lets go, px/ms. `drawn`: when the leaf was first on screen, whose drawing is no rest of the hand. */
export function releaseSpeed(trail: readonly TrailPoint[], up: TrailPoint, drawn = 0): number {
  const first = trail[0], last = trail[trail.length - 1]
  if (!first || up.at - Math.max(last.at, drawn) > STILL_MS) return 0
  if (trail.length === 2 && Math.abs(up.x - last.x) < 3) return (last.x - first.x) / Math.max(1, last.at - first.at)
  return (up.x - first.x) / Math.max(1, up.at - first.at)
}

/** Whether a page let go turns. All inward: how far it was pulled, how fast it moves, how far it was taken back. */
export function turnsOver({ width, distance, speed, back }: { width: number; distance: number; speed: number; back: number }): boolean {
  if (distance < 22 || speed < -.32) return false
  if (speed > .58) return true
  return back <= Math.min(65, width * .12) && distance >= width * .54
}

interface Press { id: number; x: number; y: number; target: Element; direction: Direction; top: number; width: number; furthest: number; moves: number; trail: TrailPoint[] }
type Pull =
  | { at: 'rest' }
  | { at: 'pressed'; press: Press }
  /** Drawn inward, its page not ready: asked for again every frame, for the hand may be still. */
  | { at: 'waiting'; press: Press }
  | { at: 'lifted'; press: Press; leaf: LiftedLeaf; drawn: number; late: boolean }

const KEEPS = 'button, a, input, textarea, select, .lab-hearing-line, .nr-margin-number, .nr-half-title, .nr-part-title, [contenteditable="true"], [role="dialog"], [role="button"]'

export function pullEdge(layer: HTMLElement, port: PullPort): () => void {
  const wrap = layer.parentElement!, root = document.documentElement
  const hint = document.createElement('div')
  hint.className = 'nr-pull-hint'
  hint.setAttribute('aria-hidden', 'true')
  wrap.append(hint)
  let pull: Pull = { at: 'rest' }, swallowed = 0, catching = 0
  const ended = new AbortController(), capture = { capture: true, signal: ended.signal }

  const edgeAt = (event: PointerEvent) => {
    const target = event.target
    if (!(target instanceof Element) || !wrap.contains(target) || target.closest(KEEPS) || !window.getSelection()?.isCollapsed) return null
    if (event.pointerType !== 'mouse' && Math.min(event.clientX, window.innerWidth - event.clientX) < SAFARI_EDGE) return null
    const left = wrap.querySelector(':scope > .nr-book > .nr-page.is-left')?.getBoundingClientRect(), right = wrap.querySelector(':scope > .nr-book > .nr-page.is-right')?.getBoundingClientRect()
    if (!left?.width || !right?.width || event.clientY < right.top || event.clientY > right.bottom) return null
    const direction: Direction = event.clientX > right.left ? 1 : -1
    const inside = direction > 0 ? right.right - event.clientX : event.clientX - left.left
    return inside < -2 || inside > (event.pointerType === 'mouse' ? REACH.mouse : REACH.touch) || !port.free() ? null : { direction, top: right.top, width: right.width }
  }
  const point = (event: PointerEvent | null) => {
    const edge = event?.pointerType === 'mouse' && !event.buttons ? edgeAt(event) : null
    wrap.toggleAttribute('data-nr-edge', !!edge)
    if (!edge) return
    hint.dataset.side = edge.direction > 0 ? 'right' : 'left'
    hint.style.top = `${Math.max(0, Math.min(wrap.clientHeight - 160, event!.clientY - edge.top - 80))}px`
  }
  const rest = () => { cancelAnimationFrame(catching); pull = { at: 'rest' }; root.removeAttribute('data-nr-pulling') }
  /** The page goes back where it lay. */
  const drop = () => { if (pull.at === 'lifted') pull.leaf.letGo(false); rest() }
  const cancel = () => { point(null); rest(); return port.cancel() }
  const pulled = (press: Press) => { const { x, at } = press.trail[press.trail.length - 1]; return { at, distance: Math.max(0, (press.x - x) * press.direction) } }
  const draw = () => {
    if (pull.at !== 'lifted') return
    const { distance } = pulled(pull.press), share = pull.late ? Math.min(1, (performance.now() - pull.drawn) / CATCH_UP_MS) : 1
    pull.leaf.draw(distance * share * (2 - share))
    if (share < 1) { cancelAnimationFrame(catching); catching = requestAnimationFrame(draw) }
  }
  const wait = () => {
    catching = requestAnimationFrame(() => {
      if (pull.at !== 'waiting') return
      const { press } = pull
      if (port.moves() !== press.moves) { cancel(); return }
      const leaf = port.free() ? port.lift(press.direction, press.y - press.top) : 'wait'
      if (leaf === 'wait') { wait(); return }
      if (!leaf) { rest(); return }
      pull = { at: 'lifted', press, leaf, drawn: performance.now(), late: true }
      draw()
    })
  }
  /** The press is the page's from here: nothing under it turns, selects or writes a note with it. */
  const claim = ({ target, id }: Press, event: PointerEvent) => {
    target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: id, pointerType: event.pointerType }))
    try { wrap.setPointerCapture(id) } catch { /* the pointer has gone, or a check made it */ }
    root.setAttribute('data-nr-pulling', '')
  }

  window.addEventListener('pointerdown', event => {
    swallowed = 0
    if (pull.at !== 'rest') { drop(); return }
    if (event.button !== 0 || !event.isPrimary) return
    const edge = edgeAt(event)
    if (edge) pull = { at: 'pressed', press: { ...edge, id: event.pointerId, x: event.clientX, y: event.clientY, target: event.target as Element, furthest: 0, moves: port.moves(), trail: [{ at: event.timeStamp, x: event.clientX }] } }
  }, capture)
  window.addEventListener('pointermove', event => {
    if (pull.at === 'rest') { point(event); return }
    const { press } = pull
    if (event.pointerId !== press.id) return
    // Let go where the browser could not tell us, or the reader has gone elsewhere.
    if ((event.pointerType === 'mouse' && !event.buttons) || (pull.at !== 'lifted' && port.moves() !== press.moves)) { cancel(); return }
    const inward = (press.x - event.clientX) * press.direction, along = event.clientY - press.y
    if (pull.at === 'pressed') {
      if (Math.max(Math.abs(inward), Math.abs(along)) < START) return
      if (inward < Math.abs(along)) { rest(); return }
    }
    // A busy page hears one move for many: a flick's speed is in each of them.
    const heard = event.getCoalescedEvents?.() ?? []
    for (const move of heard.length ? heard : [event]) {
      press.trail.push({ at: move.timeStamp, x: move.clientX })
      press.furthest = Math.max(press.furthest, (press.x - move.clientX) * press.direction)
    }
    while (press.trail.length > 2 && event.timeStamp - press.trail[0].at > TRAIL_MS) press.trail.shift()
    if (pull.at === 'pressed') {
      const leaf = port.lift(press.direction, press.y - press.top)
      if (!leaf) { rest(); return }
      point(null)
      claim(press, event)
      if (leaf === 'wait') { pull = { at: 'waiting', press }; wait() }
      else pull = { at: 'lifted', press, leaf, drawn: performance.now(), late: false }
    }
    draw()
    event.preventDefault()
    event.stopPropagation()
  }, capture)
  window.addEventListener('pointerup', event => {
    if (pull.at === 'rest' || event.pointerId !== pull.press.id) return
    const was = pull, { press } = was
    rest()
    if (was.at === 'pressed') return
    const distance = (press.x - event.clientX) * press.direction, up = { at: event.timeStamp, x: event.clientX }
    const turns = turnsOver({ width: press.width, distance, speed: -press.direction * releaseSpeed(press.trail, up, was.at === 'lifted' ? was.drawn : 0), back: press.furthest - distance })
    if (was.at === 'lifted') was.leaf.letGo(turns)
    else if (turns && port.moves() === press.moves && port.free()) port.turn(press.direction)
    // The click a browser makes of this press is nobody's.
    swallowed = performance.now() + 400
    event.preventDefault()
    event.stopPropagation()
  }, capture)
  window.addEventListener('pointercancel', event => { if (event.isTrusted && pull.at !== 'rest' && event.pointerId === pull.press.id) drop() }, capture)
  wrap.addEventListener('lostpointercapture', event => { if (event.isTrusted && event.target === wrap && pull.at !== 'rest' && event.pointerId === pull.press.id) drop() }, { signal: ended.signal })
  window.addEventListener('click', event => {
    if (!event.detail || performance.now() > swallowed) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }, capture)
  window.addEventListener('keydown', event => {
    // A page-turning key ends the leaf's own turn first. Any other lays a page in the hand back, and a falling one falls on.
    if (event.key !== 'Escape') {
      if (TURNS.has(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) { point(null); rest(); port.settle() }
      else if (!MODIFIERS.has(event.key)) drop()
      return
    }
    const pulling = pull.at === 'lifted' || pull.at === 'waiting'
    if (pull.at === 'lifted') drop()
    else if (!cancel() && !pulling) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }, capture)
  document.addEventListener('nr-press-taken', () => { if (pull.at === 'pressed') rest() }, capture)
  document.documentElement.addEventListener('pointerleave', () => point(null), { signal: ended.signal })
  window.addEventListener('blur', cancel, { signal: ended.signal })
  window.addEventListener('resize', cancel, { signal: ended.signal })
  window.addEventListener('pagehide', cancel, capture)
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel() }, capture)
  return () => { ended.abort(); point(null); rest(); hint.remove() }
}

export type LeafPull = typeof pullEdge
