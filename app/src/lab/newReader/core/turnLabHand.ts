/**
 * Prototype, never in a normal build (VITE_TURN_LAB=1): the hand on the page, and the switch between the turns.
 *
 * A press in a page's outer margin that is dragged towards the spine takes the page: its free edge stays under the
 * pointer, the corner nearer the hand leads, and it turns or falls back when let go. A click there still makes a note.
 *
 * Shortcut of the prototype: the page is turned when it is taken and turned back, without motion, when it is put back.
 * The phone never moves the reader's place until the page is let go (audio/NrPageSlide.tsx), and a real one must too.
 */
import { grip, hand, setTurnKind, TURN_KINDS, turnKind, type TurnKind } from './turnLab'

const NAMES: Record<TurnKind, string> = { today: 'Today', peel: 'Peel', soft: 'Soft leaf', upright: 'Upright bend', about: 'About page', deep: 'About page, with depth' }
const START = 6, RETURN_MS = 190

const lab = () => document.querySelector<HTMLElement>('.lab[data-nr-layout="spread"]')
const pressTurn = (forward: boolean) => document.querySelector<HTMLElement>(forward ? '.lab-page-next' : '.lab-page-prev')?.click()

let press: { id: number; x: number; y: number; side: 'left' | 'right'; spine: number; top: number; height: number; taken: boolean; trail: [number, number][] } | null = null

function onDown(event: PointerEvent) {
  if (press || event.pointerType !== 'mouse' || event.button !== 0 || turnKind() === 'today' || !lab()) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.eink === 'true') return
  const target = event.target instanceof Element ? event.target : null
  if (!target || document.documentElement.hasAttribute('data-nr-open') || target.closest('button, a, input, textarea, .nr-turn-lab, .nr-margin-number, .lab-hearing-word')) return
  for (const side of ['left', 'right'] as const) {
    const page = document.querySelector(`.nr-book > .nr-page.is-${side}`)?.getBoundingClientRect()
    if (!page?.width || event.clientY < page.top || event.clientY > page.bottom) continue
    const margin = page.width * .115, out = side === 'right' ? page.right - event.clientX : event.clientX - page.left
    if (out < -16 || out > margin) continue
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, side, spine: side === 'right' ? page.left : page.right, top: page.top, height: page.height, taken: false, trail: [] }
  }
}

/** The moment of the turn at which the free edge stands under the pointer, 0…1. */
function momentAt(clientX: number): number {
  if (!press) return 0
  const path = hand.path, d = press.side === 'right' ? 1 : -1
  // The edge catches up with a hand that took the page a little in from it.
  const late = Math.max(0, 1 - Math.abs(clientX - press.x) / 140)
  const at = d * (clientX - press.spine) + (path[0] - d * (press.x - press.spine)) * late
  let k = 0
  while (k < path.length - 2 && path[k + 1] > at) k++
  const span = path[k] - path[k + 1]
  return Math.min(.97, Math.max(0, (k + (span > .01 ? Math.min(1, Math.max(0, (path[k] - at) / span)) : 0)) / (path.length - 1)))
}
const scrub = (moment: number) => { for (const animation of hand.running) animation.currentTime = moment * hand.duration }

function onMove(event: PointerEvent) {
  if (!press || event.pointerId !== press.id) return
  const d = press.side === 'right' ? 1 : -1, inward = -d * (event.clientX - press.x)
  if (!press.taken) {
    if (inward < START || Math.abs(event.clientY - press.y) > inward * 1.6) return
    press.taken = true
    grip.head = press.y - press.top < press.height * .42
    hand.holding = true
    hand.running = []
    pressTurn(press.side === 'right')
    // Nothing to turn to: the press is let go.
    window.getSelection()?.removeAllRanges()
  }
  event.preventDefault()
  press.trail.push([event.timeStamp, event.clientX])
  while (press.trail.length > 2 && event.timeStamp - press.trail[0][0] > 90) press.trail.shift()
  hand.x = event.clientX
  scrub(momentAt(event.clientX))
}

function onUp(event: PointerEvent) {
  const held = press
  if (!held || event.pointerId !== held.id) return
  if (!held.taken) { press = null; return }
  const moment = momentAt(event.clientX), forward = held.side === 'right', d = forward ? 1 : -1
  const [t0, x0] = held.trail[0] ?? [0, event.clientX], speed = -d * (event.clientX - x0) / Math.max(1, event.timeStamp - t0)
  press = null
  const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation() }
  window.addEventListener('click', swallow, { capture: true, once: true })
  window.setTimeout(() => window.removeEventListener('click', swallow, true), 60)
  hand.holding = false
  grip.head = false
  if (event.type === 'pointerup' && speed > -.25 && (speed > .3 || moment > .3)) { for (const animation of hand.running) animation.play(); return }
  const from = performance.now(), running = hand.running
  const back = (now: number) => {
    if (hand.running !== running) return
    const q = Math.min(1, (now - from) / RETURN_MS)
    scrub(moment * (1 - q) ** 3)
    if (q < 1) { requestAnimationFrame(back); return }
    hand.still = true
    pressTurn(!forward)
    window.setTimeout(() => { hand.still = false }, 400)
  }
  requestAnimationFrame(back)
}

/** The animations of a turn that has just begun: held still if the page is in the hand. */
hand.began = animations => {
  hand.running = animations
  if (!hand.holding) return
  for (const animation of animations) animation.pause()
  scrub(momentAt(hand.x))
}

function switcher() {
  const bar = document.createElement('div')
  bar.className = 'nr-turn-lab'
  bar.setAttribute('role', 'group')
  bar.setAttribute('aria-label', 'Page turn')
  bar.style.cssText = 'position:fixed;left:14px;bottom:8px;z-index:9999;display:flex;gap:2px;padding:3px;border-radius:9px;background:rgba(28,26,24,.88);font:13px/1 system-ui;color:#fff'
  const paint = () => { for (const button of bar.querySelectorAll('button')) { const on = button.dataset.kind === turnKind(); button.setAttribute('aria-pressed', String(on)); button.style.background = on ? '#fff' : 'transparent'; button.style.color = on ? '#1c1a18' : '#fff' } }
  // The /about page's curve is the upright bend done better; that one stays reachable by ?turn=upright.
  for (const kind of TURN_KINDS.filter(kind => kind !== 'upright')) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.kind = kind
    button.textContent = NAMES[kind]
    button.style.cssText = 'border:0;border-radius:7px;padding:6px 10px;font:inherit;cursor:pointer'
    // The arrow keys stay the reader's.
    button.addEventListener('click', () => { setTurnKind(kind); paint(); button.blur() })
    bar.append(button)
  }
  paint()
  document.body.append(bar)
}

window.addEventListener('pointerdown', onDown, true)
window.addEventListener('pointermove', onMove, true)
window.addEventListener('pointerup', onUp, true)
window.addEventListener('pointercancel', onUp, true)
if (!new URLSearchParams(location.search).has('noswitch')) switcher()
