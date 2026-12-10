/**
 * PROTOTYPE (branch nr/page-turn-realism, owner feedback 10 Dec 2026: "slightly more realistic" page turns). Not wired
 * into checks; the shipped turn (NrLeafTurn, MOTION M-06) stays the default. A variant is chosen with `?turn=A|B|C` on
 * the reader's address, or `window.__nrTurnVariant`, so the owner can compare them live.
 *
 * One leaf turns through 180° about the spine with real perspective, its front the old page and its back the new one
 * (backface-visibility). The leaf is cut into vertical strips that each rotate a little more or less than the strip
 * before, so the paper bends along a curve; each strip is lit by the lamp at the upper left (rule 5.1) from its own
 * angle, so light and shade move across the curve. A soft shadow falls on the page beneath while the leaf is up.
 * Every part is a Web Animation of transform or opacity only (the compositor runs it; STATE-PAGE.md § 3 can still
 * freeze it), sampled from the same geometry so the strips stay joined.
 *
 *   A  the curve runs across the whole leaf (text strips too); the fore-edge leads, then trails. 600 ms.
 *   B  A, plus a slow lift and a settle (the fore-edge lands last and lifts a hair once), and a faint mirrored show-
 *      through of the other side's text while the leaf is up. 640 ms.
 *   C  the text panel stays one rigid strip (no bend through the type: it stays as legible as a turning page can be);
 *      the curve lives in the paper margins, at the spine root and the fore-edge. B's lift and settle, no show-through.
 *      Cheapest: as many text copies as today. 620 ms.
 */

export type CurlVariant = 'A' | 'B' | 'C'
type Side = 'left' | 'right'

interface Strip { u0: number; u1: number; c: number; text: boolean }
interface Config {
  duration: number
  perspective: number
  bend: number
  strips: (width: number) => Strip[]
  base: (t: number) => number // the main panel's angle, 0…180
  flex: (t: number) => number // the bend in degrees at c = 1 (positive: fore-edge ahead)
  showThrough: number // peak opacity of the mirrored back text, 0 = none
}

const SAMPLES = 24

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0, hi = 1, t = x
    for (let i = 0; i < 30; i++) { t = (lo + hi) / 2; if (at(x1, x2, t) < x) lo = t; else hi = t }
    return at(y1, y2, t)
  }
}
const TURN = bezier(0.45, 0, 0.55, 1)
const LIFT = bezier(0.52, 0, 0.36, 1)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const rad = (deg: number) => (deg * Math.PI) / 180

/** Inner margin 50/676 and outer margin 74/676 of the page at 1440 (measurements.md): the text lies between. */
function margins(width: number) { return { inner: Math.round(width * 0.074), outer: Math.round(width * 0.109) } }

const CONFIGS: Record<CurlVariant, Config> = {
  A: {
    duration: 600, perspective: 8000, bend: 1, showThrough: 0,
    strips: w => {
      const { outer } = margins(w)
      const text = w - outer
      return [
        { u0: 0, u1: text / 3, c: 0, text: true }, { u0: text / 3, u1: (2 * text) / 3, c: 0.22, text: true },
        { u0: (2 * text) / 3, u1: text, c: 0.48, text: true },
        { u0: text, u1: text + outer / 2, c: 0.76, text: false }, { u0: text + outer / 2, u1: w, c: 1, text: false },
      ]
    },
    base: t => 180 * TURN(t),
    flex: t => 22 * Math.sin(2 * Math.PI * t),
  },
  B: {
    duration: 640, perspective: 8000, bend: 1, showThrough: 0.075,
    strips: w => CONFIGS.A.strips(w),
    // The main panel lands at 90 % of the turn; the last 10 % is the settle.
    base: t => 180 * LIFT(Math.min(1, t / 0.9)),
    flex: t => {
      if (t < 0.9) { const u = t / 0.9; return 24 * Math.sin(2 * Math.PI * u ** 0.82) }
      return -4 * Math.sin(Math.PI * ((t - 0.9) / 0.1))
    },
  },
  C: {
    duration: 620, perspective: 8000, bend: 1, showThrough: 0,
    strips: w => {
      const { inner, outer } = margins(w)
      return [
        { u0: 0, u1: inner / 2, c: -0.5, text: false }, { u0: inner / 2, u1: inner, c: -0.22, text: false },
        { u0: inner, u1: w - outer, c: 0, text: true },
        { u0: w - outer, u1: w - outer / 2, c: 0.55, text: false }, { u0: w - outer / 2, u1: w, c: 1, text: false },
      ]
    },
    base: t => 180 * LIFT(Math.min(1, t / 0.9)),
    flex: t => {
      if (t < 0.9) { const u = t / 0.9; return 26 * Math.sin(2 * Math.PI * u ** 0.82) }
      return -4 * Math.sin(Math.PI * ((t - 0.9) / 0.1))
    },
  },
}

export function curlVariant(): CurlVariant | null {
  if (typeof window === 'undefined') return null
  let value: unknown = (window as unknown as { __nrTurnVariant?: unknown }).__nrTurnVariant
  try { value = new URLSearchParams(window.location.search).get('turn') ?? value } catch { /* no address */ }
  return value === 'A' || value === 'B' || value === 'C' ? value : null
}

export function curlDuration(variant: CurlVariant) { return CONFIGS[variant].duration }

/** The lamp at the upper left (rule 5.1), in the x/z plane, with its share toward the viewer. */
const LIGHT = (() => { const x = -0.45, y = 0.35, z = 0.82; const n = Math.hypot(x, y, z); return { x: x / n, z: z / n } })()

/** The head dip (realism/styles.css --nr-page-clip-*), as u (px from the spine) → px down, for a strip's own clip. */
const DIP: [number, number][] = [[0, 3], [0.007, 2.5], [0.02, 1.7], [0.04, 0.9], [0.07, 0.3], [0.12, 0]]
function dipClip(width: number, u0: number, u1: number, hingeLeft: boolean): string | null {
  if (u0 >= DIP[DIP.length - 1][0] * width) return null
  const depth = (u: number) => {
    const f = u / width
    for (let i = 1; i < DIP.length; i++) if (f <= DIP[i][0]) {
      const [a, da] = DIP[i - 1], [b, db] = DIP[i]
      return da + ((f - a) / (b - a)) * (db - da)
    }
    return 0
  }
  const w = u1 - u0
  const points: string[] = []
  const steps = 8
  for (let i = 0; i <= steps; i++) {
    const u = u0 + (w * i) / steps
    const x = hingeLeft ? u - u0 : u1 - u
    points.push(`${x.toFixed(2)}px ${depth(u).toFixed(2)}px`)
  }
  if (!hingeLeft) points.reverse()
  return `polygon(${points.join(', ')}, 100% 100%, 0 100%)`
}

/**
 * The light on a strip: one overlay fading from its hinge edge and one fading from its outer edge, so the shade at a
 * joint is the same on both strips and the curve shades smoothly (no bands), with opacity animations only.
 */
interface Lights { darkIn: HTMLElement; darkOut: HTMLElement; lightIn: HTMLElement; lightOut: HTMLElement }
interface Built extends Lights { element: HTMLElement; through: HTMLElement | null }

function lights(hingeLeft: boolean): Lights {
  const make = (rgb: string, fromHinge: boolean) => {
    const element = document.createElement('div')
    element.className = 'nr-strip-light'
    const toward = (hingeLeft === fromHinge) ? 'to right' : 'to left'
    element.style.background = `linear-gradient(${toward}, rgb(${rgb}), rgba(${rgb}, 0))`
    return element
  }
  return { darkIn: make('0, 0, 0', true), darkOut: make('0, 0, 0', false), lightIn: make('255, 250, 240', true), lightOut: make('255, 250, 240', false) }
}

/**
 * One strip of a page copy (a leaf from NrLeafTurn's copyPage): the copy's own content, cut to u0…u1 from the spine.
 * Paper strips carry only the page furniture (no text lies in the margins); text strips carry the whole copy.
 */
function strip(leaf: HTMLElement, side: Side, s: Strip, through: HTMLElement | null, throughSide: Side): Built {
  const width = parseFloat(leaf.style.width)
  const hingeLeft = side === 'right'
  // Each strip reaches 1.5 px under the next one (away from its hinge), so no seam opens between them as they turn.
  const ext = s.u1 < width - 0.5 ? 1.5 : 0
  const x0 = hingeLeft ? s.u0 : width - s.u1 - ext
  const element = document.createElement('div')
  element.className = 'nr-leaf nr-strip'
  Object.assign(element.style, {
    left: `${parseFloat(leaf.style.left) + x0}px`, top: leaf.style.top, width: `${s.u1 - s.u0 + ext}px`, height: leaf.style.height,
    transformOrigin: hingeLeft ? '0 50%' : '100% 50%', backfaceVisibility: 'hidden', clipPath: 'none', contain: 'strict',
  })
  const clip = dipClip(width, s.u0, s.u1 + ext, hingeLeft)
  if (clip) element.style.clipPath = clip
  const source = leaf.querySelector<HTMLElement>(':scope > .nr-leaf-inner')!
  let inner: HTMLElement
  if (s.text) inner = source.cloneNode(true) as HTMLElement
  else {
    inner = source.cloneNode(false) as HTMLElement
    const page = source.firstElementChild
    if (page) inner.append(page.cloneNode(true))
  }
  inner.style.left = `${parseFloat(source.style.left) - x0}px`
  element.append(inner)
  let throughLayer: HTMLElement | null = null
  if (through && s.text) {
    // The other side's text, mirrored, as it shows through the paper: a copy of its passage only (no paper).
    const otherInner = through.querySelector<HTMLElement>(':scope > .nr-leaf-inner')!
    const copy = otherInner.cloneNode(false) as HTMLElement
    const passage = otherInner.children[1]
    if (passage) copy.append(passage.cloneNode(true))
    // A point x_b of the other page's leaf box lies behind local x = (W - u0) - x_b when the other page is a left page,
    // and behind local x = u1 - x_b when it is a right page.
    const mirror = document.createElement('div')
    mirror.className = 'nr-leaf-through'
    Object.assign(mirror.style, {
      position: 'absolute', left: '0', top: '0', width: `${width}px`, height: '100%', transformOrigin: '0 0',
      transform: `translateX(${throughSide === 'left' ? width - s.u0 : s.u1 + ext}px) scaleX(-1)`,
      opacity: '0', zIndex: '1', pointerEvents: 'none',
    })
    mirror.append(copy)
    element.append(mirror)
    throughLayer = mirror
  }
  const overlays = lights(hingeLeft)
  element.append(overlays.darkIn, overlays.darkOut, overlays.lightIn, overlays.lightOut)
  return { element, ...overlays, through: throughLayer }
}

export interface CurlParts { folding: HTMLElement; held: HTMLElement; unfolding: HTMLElement; forward: boolean }

/** Builds the curled leaf in the layer and starts it. Returns every animation (the last one ends the turn). */
export function runCurl(layer: HTMLElement, variant: CurlVariant, parts: CurlParts): Animation[] {
  const config = CONFIGS[variant]
  const { folding, held, unfolding, forward } = parts
  const d = forward ? 1 : -1
  const startSide: Side = forward ? 'right' : 'left'
  const endSide: Side = forward ? 'left' : 'right'
  const width = parseFloat(folding.style.width)
  const height = parseFloat(folding.style.height)
  const top = parseFloat(folding.style.top)
  const spineX = forward ? parseFloat(folding.style.left) : parseFloat(folding.style.left) + width
  // The layer has the wrap's size: what is put in it never lays out anything outside it.
  layer.style.contain = 'size layout style'
  layer.style.perspective = `${config.perspective}px`
  layer.style.perspectiveOrigin = `${spineX}px ${top + height / 2}px`

  const strips = config.strips(width)
  const throughOn = config.showThrough > 0
  const fronts = strips.map(s => strip(folding, startSide, s, throughOn ? unfolding : null, endSide))
  const backs = strips.map(s => strip(unfolding, endSide, s, throughOn ? folding : null, startSide))

  // The shadows on the page beneath: one on the page the leaf leaves, one on the page it comes down on.
  const shadow = (side: Side) => {
    const box = side === startSide ? folding : held
    const clip = document.createElement('div')
    clip.className = 'nr-curl-shadow-clip'
    Object.assign(clip.style, { position: 'absolute', left: box.style.left, top: box.style.top, width: box.style.width, height: box.style.height, overflow: 'hidden', pointerEvents: 'none' })
    const band = document.createElement('div')
    band.className = 'nr-curl-shadow'
    const outward = side === 'right' ? 90 : 270
    Object.assign(band.style, {
      position: 'absolute', top: '0', height: '100%', width: '360px', opacity: '0', transformOrigin: side === 'right' ? '0 50%' : '100% 50%',
      [side === 'right' ? 'left' : 'right']: '0',
      background: `linear-gradient(${outward}deg, rgba(0,0,0,.9) 0, rgba(0,0,0,.42) 22%, rgba(0,0,0,.12) 55%, rgba(0,0,0,0) 100%)`,
    })
    clip.append(band)
    return { clip, band }
  }
  const leaving = shadow(startSide)
  const landing = shadow(endSide)

  held.classList.add('is-held')
  layer.append(held, landing.clip, leaving.clip, ...backs.map(b => b.element), ...fronts.map(f => f.element))

  // Sample the geometry.
  const n = strips.length
  const frames = {
    front: strips.map(() => [] as Keyframe[]), back: strips.map(() => [] as Keyframe[]),
    front4: strips.map(() => [[], [], [], []] as Keyframe[][]), back4: strips.map(() => [[], [], [], []] as Keyframe[][]),
    frontThrough: strips.map(() => [] as Keyframe[]), backThrough: strips.map(() => [] as Keyframe[]),
    leaving: [] as Keyframe[], landing: [] as Keyframe[],
  }
  const flatFront = LIGHT.z
  const shade = (nx: number, nz: number) => {
    const lit = (Math.max(0, LIGHT.x * nx + LIGHT.z * nz) + 0.12) / (flatFront + 0.12)
    return { dark: clamp((1 - lit) * 0.3, 0, 0.24), light: clamp((lit - 1) * 0.55, 0, 0.1) }
  }
  const P = config.perspective
  for (let k = 0; k <= SAMPLES; k++) {
    const t = k / SAMPLES
    const offset = t
    const base = config.base(t)
    const flex = config.flex(t) * config.bend
    let px = 0, pz = 0
    let far = 0, near = 0
    let maxZ = 0
    const phis = strips.map(s => clamp(base + flex * s.c, 0, 180))
    const joints = [phis[0], ...phis.slice(1).map((phi, i) => (phis[i] + phi) / 2), phis[n - 1]]
    const lit = joints.map(phi => {
      const s1 = Math.sin(rad(phi)), c1 = Math.cos(rad(phi))
      return { front: shade(-d * s1, c1), back: shade(d * s1, -c1) }
    })
    for (let i = 0; i < n; i++) {
      const s = strips[i]
      const phi = phis[i]
      const w = s.u1 - s.u0
      const front = `translate3d(${(px - d * s.u0).toFixed(2)}px, 0, ${pz.toFixed(2)}px) rotateY(${(-d * phi).toFixed(3)}deg)`
      const back = `translate3d(${(px + d * s.u0).toFixed(2)}px, 0, ${pz.toFixed(2)}px) rotateY(${(d * (180 - phi)).toFixed(3)}deg)`
      frames.front[i].push({ offset, transform: front })
      frames.back[i].push({ offset, transform: back })
      const s1 = Math.sin(rad(phi)), c1 = Math.cos(rad(phi))
      const [a, b] = [lit[i], lit[i + 1]]
      frames.front4[i][0].push({ offset, opacity: a.front.dark }); frames.front4[i][1].push({ offset, opacity: b.front.dark })
      frames.front4[i][2].push({ offset, opacity: a.front.light }); frames.front4[i][3].push({ offset, opacity: b.front.light })
      frames.back4[i][0].push({ offset, opacity: a.back.dark }); frames.back4[i][1].push({ offset, opacity: b.back.dark })
      frames.back4[i][2].push({ offset, opacity: a.back.light }); frames.back4[i][3].push({ offset, opacity: b.back.light })
      // Show-through: strongest while the strip stands up against the light, none when it lies flat.
      const up = Math.sin(rad(phi))
      frames.frontThrough[i].push({ offset, opacity: config.showThrough * up })
      frames.backThrough[i].push({ offset, opacity: config.showThrough * up })
      px += d * w * c1
      pz += w * s1
      const projected = (px * P) / (P - pz)
      // far: how far over the start page the leaf reaches (as seen); near: how far over the end page.
      far = Math.max(far, d * projected)
      near = Math.max(near, -d * projected)
      maxZ = Math.max(maxZ, pz)
    }
    // The shadow on the page the leaf is leaving: next to the leaf's far edge, spreading and fading as it rises.
    const rise = clamp(maxZ / width, 0, 1)
    const leaveOpacity = base < 95 ? 0.2 * Math.sin(Math.PI * clamp(base / 95, 0, 1)) ** 0.8 : 0
    frames.leaving.push({ offset, opacity: leaveOpacity, transform: `translateX(${(d * Math.max(0, far)).toFixed(2)}px) scaleX(${(0.3 + 0.9 * rise).toFixed(3)})` })
    // The shadow on the page it comes down on: grows as the leaf nears it, gone as it lands.
    const landing01 = clamp((base - 100) / 80, 0, 1)
    const landOpacity = base > 100 ? 0.17 * Math.sin(Math.PI * landing01) ** 0.7 : 0
    frames.landing.push({ offset, opacity: landOpacity, transform: `translateX(${(-d * Math.max(0, near)).toFixed(2)}px) scaleX(${(0.25 + 0.75 * rise).toFixed(3)})` })
  }

  const timing: KeyframeAnimationOptions = { duration: config.duration, fill: 'both', easing: 'linear' }
  const animations: Animation[] = []
  const add = (element: HTMLElement | null, keyframes: Keyframe[]) => { if (element) animations.push(element.animate(keyframes, timing)) }
  // A light or shade that never shows is removed rather than animated (fewer layers, less work at the key press).
  const fade = (element: HTMLElement | null, keyframes: Keyframe[]) => {
    if (!element) return
    if (keyframes.every(k => Number(k.opacity) < 0.004)) element.remove()
    else add(element, keyframes)
  }
  for (let i = 0; i < n; i++) {
    add(fronts[i].element, frames.front[i]); add(backs[i].element, frames.back[i])
    for (const [built, set] of [[fronts[i], frames.front4[i]], [backs[i], frames.back4[i]]] as const) {
      fade(built.darkIn, set[0]); fade(built.darkOut, set[1]); fade(built.lightIn, set[2]); fade(built.lightOut, set[3])
    }
    fade(fronts[i].through, frames.frontThrough[i]); fade(backs[i].through, frames.backThrough[i])
  }
  add(leaving.band, frames.leaving)
  add(landing.band, frames.landing)
  // The held page stays for the whole turn (as in NrLeafTurn): an animation of the same length, last, ends the turn.
  animations.push(held.animate([{ opacity: 1 }, { opacity: 1 }], timing))
  return animations
}
