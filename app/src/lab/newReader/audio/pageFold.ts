/**
 * The phone's page folded from the finger (Anders, 24 Dec 2026, "tap to slide, swipe to fold", chosen from the mock-up
 * in docs/design/folio-compare-2026-12-24). The paper's outer edge comes to the finger and stays under it; the crease
 * is the mirror line between where the edge was and where it is. Taken low, the lower corner leads; taken high, the
 * upper one. Everything moves by transform and opacity, and a page let go settles as Web Animations, so the reader's
 * own work after a turn cannot make it stutter.
 */
export interface FoldAt { edge: number; y: number; tilt: number }
export interface FoldParts { root: HTMLElement; under: HTMLElement; window: HTMLElement; front: HTMLElement; flap: HTMLElement; back: HTMLElement; roll: HTMLElement; fall: HTMLElement; width: number; height: number }

/** Sideways travel before the page moves, and before it turns when let go, px. */
export const FOLD_START = 8
const FOLD_TURN = 72
/** A flick turns it sooner: this fast, once it has come this far (px/ms, px). This fast the other way puts it back. */
const FOLD_FLICK = .5, FLICK_FROM = 24, FLICK_BACK = .35
const RETURN_MS = 180, TURN_MS = 340, STEPS = 24

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

/** The fold for a finger that took the page at (x, y) and has moved (dx, dy). The edge stands at `width` flat, at `-width` turned. */
export function foldUnder(direction: 1 | -1, x: number, y: number, dx: number, dy: number, width: number, height: number): FoldAt {
  const from = direction > 0 ? width : -width
  // The edge catches up with the finger, then stays under it.
  const span = Math.max(90, Math.abs(from - x) * .55), caught = Math.min(1, Math.abs(dx) / span)
  const edge = clamp(x + dx + (from - x) * (1 - caught) ** 2, -width, width)
  const tilt = clamp((y / height - .5) * .42 - dy / height * .9, -.42, .42) * Math.min(1, Math.abs(dx) / 70)
  return { edge, y, tilt }
}

/** Whether a page let go turns: far enough or flicked, and not flicked back. `speed` is the finger's last, px/ms. */
export function foldTurns(direction: 1 | -1, dx: number, speed: number): boolean {
  const on = -dx * direction, onSpeed = -speed * direction
  return onSpeed > -FLICK_BACK && (on > FOLD_TURN || on > FLICK_FROM && onSpeed > FOLD_FLICK)
}

/** Every part's transform for a fold. The lists keep one shape, so a browser moves between two of them part by part. */
export function foldStyles({ edge, y, tilt }: FoldAt, width: number, height: number) {
  const x = (edge + width) / 2
  // The crease never crosses the bound side: paper is not torn there.
  const most = Math.atan(x / Math.max(1, tilt > 0 ? height - y : y)) * .92
  const angle = clamp(tilt, -most, most), top = y - (width - x) * Math.tan(angle), size = width + height
  const n = (value: number) => value.toFixed(3)
  const place = `translate(${n(x)}px,${n(top)}px) rotate(${angle.toFixed(5)}rad)`
  const undo = `rotate(${(-angle).toFixed(5)}rad) translate(${n(-x)}px,${n(-top)}px)`
  return {
    half: `${place} translate(${-size}px,${-size}px)`,
    front: `translate(${size}px,${size}px) ${undo}`,
    back: `translate(${size}px,${size}px) scale(-1,1) ${undo}`,
    crease: `${place} translate(0px,-1500px)`,
    shade: Math.max(0, Math.min(1, (width - edge) / 60, (edge + width) / 60)),
  }
}

const div = (className: string, ...children: Node[]) => { const el = document.createElement('div'); el.className = className; el.append(...children); return el }

/** `front` is the page that folds, `under` the page it uncovers, `back` the paper of the fold's other side. */
export function buildFold(under: HTMLElement, front: HTMLElement, back: HTMLElement, width: number, height: number): FoldParts {
  const roll = div('nr-fold-roll'), fall = div('nr-fold-fall')
  const frontSheet = div('nr-fold-sheet', front), backSheet = div('nr-fold-sheet is-back', back, roll)
  const window = div('nr-fold-window', frontSheet), flap = div('nr-fold-window is-flap', backSheet)
  for (const sheet of [frontSheet, backSheet]) Object.assign(sheet.style, { width: `${width}px`, height: `${height}px` })
  for (const half of [window, flap]) Object.assign(half.style, { width: `${width + height}px`, height: `${2 * (width + height)}px` })
  return { root: div('nr-fold', under, window, fall, flap), under, window, front: frontSheet, flap, back: backSheet, roll, fall, width, height }
}

export function drawFold(parts: FoldParts, at: FoldAt) {
  const s = foldStyles(at, parts.width, parts.height)
  parts.window.style.transform = parts.flap.style.transform = s.half
  parts.front.style.transform = s.front
  parts.back.style.transform = s.back
  parts.roll.style.transform = parts.fall.style.transform = s.crease
  parts.roll.style.opacity = parts.fall.style.opacity = String(s.shade)
}

/** The page let go: on to its turned place, or back to where it was taken. */
export function settleFold(parts: FoldParts, at: FoldAt, end: number, turning: boolean): Animation[] {
  const { width, height } = parts
  const frames = Array.from({ length: STEPS + 1 }, (_, i) => {
    const q = 1 - (1 - i / STEPS) ** 3
    return foldStyles({ edge: at.edge + (end - at.edge) * q, y: at.y, tilt: at.tilt * (1 - q) }, width, height)
  })
  const timing: KeyframeAnimationOptions = { duration: turning ? Math.max(170, TURN_MS * Math.abs(end - at.edge) / (2 * width)) : RETURN_MS, easing: 'linear', fill: 'both' }
  const move = (el: HTMLElement, key: 'half' | 'front' | 'back') => el.animate(frames.map(f => ({ transform: f[key] })), timing)
  const crease = (el: HTMLElement) => el.animate(frames.map(f => ({ transform: f.crease, opacity: f.shade })), timing)
  return [move(parts.window, 'half'), move(parts.flap, 'half'), move(parts.front, 'front'), move(parts.back, 'back'), crease(parts.roll), crease(parts.fall)]
}
