/**
 * Desktop page turn (spec/MOTION.md M-06, revised 22 Dec 2026 for a continuous crossing).
 * NrLeafTurn makes the page copies. This file turns them.
 *
 * One leaf turns through 180° about the spine: its front is the old page, its back the new one, each shown only while
 * it faces the reader (the keyframes swap them where a strip stands edge-on; backface-visibility alone left the old page
 * mirrored over the new one in WebKit).
 * It lifts a little off the book (Anders, 24 Dec 2026, on a moving picture of it: "do like ... the page lifts thing").
 * On 16 Dec he had ruled out a leaf that grew up to 26 px past the book's head and foot, 56 px on a large screen ("the
 * left page becomes too big (height) when it turns"). So the lift is set by the reach, not by a fixed distance: at its
 * highest the fore-edge stands LIFT px past the head and the foot, on every screen, and it lies flat at both ends.
 * The text lies on one rigid panel. Both margins bend, so the fore-edge leads the print and
 * the inner margin follows it across the binding. The projected speed eases into and out of the turn.
 * The lamp at the upper left (rule 5.1) lights each strip from its own angle, blending across the joints.
 * A soft shadow falls on the page beneath while the leaf is up, gone as it lands.
 * Every part is a Web Animation of transform or opacity (the compositor runs it; STATE-PAGE.md § 3 freezes it), all
 * sampled from one geometry so the strips stay joined.
 */

type Side = 'left' | 'right'
interface Strip { u0: number; u1: number; c: number; text: boolean }

export const CURL_MS = 620
const SAMPLES = 32
/** How far the lifted leaf reaches past the head and the foot at its highest, px. */
export const LIFT = 12
/** The distance the leaf is seen from, so that a page `width` wide and `height` tall, standing up, reaches just that far. */
export const liftView = (width: number, height: number) => Math.round(width * (1 + height / (2 * LIFT)))

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const rad = (deg: number) => (deg * Math.PI) / 180

// Ease the moving type onto the resting grid one display frame before
// removing the copies. This gives WebKit a flat paint before handoff.
function settle(t: number) {
  const remaining = 1 - t
  if (remaining >= .16) return t
  const u = Math.max(0, (remaining - 1 / SAMPLES) / (.16 - 1 / SAMPLES))
  return 1 - remaining * u * (2 - u)
}

// Keep the maximum projected speed near the crossing bounded. The
// rotation supplies the ease at each endpoint (cos 0° and cos 180°).
const base = (t: number) => 180 * (t - 0.28 * Math.sin(2 * Math.PI * t) / (2 * Math.PI))
// Let the outer edge approach the spine ahead of the inner margin.
const flex = (t: number) => 33 * Math.sin(Math.PI * t) * (1 + .3 * Math.cos(Math.PI * t))

/**
 * The strips, as distance from the spine: the inner margin (50/676 of the page at 1440, measurements.md), the text
 * panel, and the outer margin (74/676) in two. Only the text panel carries text, so it is the only full copy.
 */
function strips(width: number): Strip[] {
  const inner = Math.round(width * 0.074)
  const outer = Math.round(width * 0.109)
  return [
    { u0: 0, u1: inner, c: -0.35, text: false },
    { u0: inner, u1: width - outer, c: 0, text: true },
    { u0: width - outer, u1: width - outer / 2, c: 0.55, text: false },
    { u0: width - outer / 2, u1: width, c: 1, text: false },
  ]
}

/** The lamp at the upper left (rule 5.1), in the x/z plane. */
const LIGHT = (() => { const x = -0.45, y = 0.35, z = 0.82; const n = Math.hypot(x, y, z); return { x: x / n, z: z / n } })()
function shade(nx: number, nz: number) {
  const lit = (Math.max(0, LIGHT.x * nx + LIGHT.z * nz) + 0.12) / (LIGHT.z + 0.12)
  // Keep the turning paper close to its resting colour, even edge-on.
  return { dark: clamp((1 - lit) * .07, 0, .045), light: clamp((lit - 1) * 0.55, 0, 0.1) }
}

/**
 * The clip of a leaf's cut u0…u1 px from the spine, in that cut's own box (leafClip.ts, set on the window once the
 * first page has settled: the photographed paper's outline on the desktop plate, else the CSS page's head dip). Until
 * then the cut is not clipped.
 */
export const leafClip = (side: Side, width: number, height: number, u0: number, u1: number): string | undefined =>
  (window as { nrLeafClip?: typeof leafClip }).nrLeafClip?.(side, width, height, u0, u1)

/**
 * The light on a strip: a shade fading from each edge, so a joint has the same shade on both strips and the curve
 * shades without bands. The text panel also takes the lamp's highlight; the narrow margin strips do not need it.
 */
interface Built { element: HTMLElement; darkIn: HTMLElement; darkOut: HTMLElement; light: HTMLElement | null }

function overlay(hingeLeft: boolean, fromHinge: boolean | null, rgb: string): HTMLElement {
  const element = document.createElement('div')
  element.className = 'nr-strip-light'
  element.style.background = fromHinge === null ? `rgb(${rgb})`
    : `linear-gradient(${hingeLeft === fromHinge ? 'to right' : 'to left'}, rgb(${rgb}), rgba(${rgb}, 0))`
  return element
}

/**
 * One strip of a page copy (NrLeafTurn's copyPage), cut to u0…u1 from the spine. `opacity` is its base style: 0 for a
 * strip of the leaf's back. At rest a strip shows what its first keyframe shows, the front and not the back, which
 * stands turned away until its strip passes edge-on. The keyframes say so for the whole turn (fill: both), in either
 * direction; the base style says it too, for a frame WebKit draws with a strip's transform from the keyframes and its
 * opacity not yet (CI, 17 Dec 2026, twice on one commit: in the first frame of the first turn all eight strips were
 * opaque, the four backs facing away, so the new page stood mirrored over the old for a frame).
 */
function strip(leaf: HTMLElement, side: Side, s: Strip, opacity: 0 | '' = ''): Built {
  const width = parseFloat(leaf.style.width)
  const hingeLeft = side === 'right'
  // Overlap adjacent strips to keep the seam closed. On the left this
  // shifts the origin too. Snap that origin to the resting page grid:
  // Chromium rounds the layer and its opposite inner offset separately.
  const ext = s.u1 < width - 0.5
    ? hingeLeft ? 1.5 : width - s.u1 - Math.floor(width - s.u1 - 1.5)
    : 0
  // Match the resting page's glyph rasterisation at half-pixel spines.
  // Align the text strip and its opposite inner offset to whole pixels.
  const start = s.text ? Math.round(width + s.u0) - width : s.u0
  const x0 = hingeLeft ? start : width - s.u1 - ext
  const element = document.createElement('div')
  element.className = 'nr-leaf nr-strip'
  Object.assign(element.style, {
    left: `${parseFloat(leaf.style.left) + x0}px`, top: leaf.style.top, width: `${s.u1 - s.u0 + ext}px`, height: leaf.style.height,
    transformOrigin: hingeLeft ? '0 50%' : '100% 50%', opacity,
  })
  // The head dip, as the pages have it (every theme with a turn: e-ink, the one without the dip, has no turn).
  const clip = leafClip(side, width, parseFloat(leaf.style.height), s.u0, s.u1 + ext)
  if (clip) element.style.clipPath = clip
  const source = leaf.querySelector<HTMLElement>(':scope > .nr-leaf-inner')!
  let inner: HTMLElement
  if (s.text) inner = source
  else {
    // A margin strip holds no text: the page furniture alone.
    inner = source.cloneNode(false) as HTMLElement
    if (source.firstElementChild) {
      const furniture = source.firstElementChild.cloneNode(true) as HTMLElement
      furniture.classList.remove('nr-arriving', 'nr-departing')
      furniture.querySelector('.nr-ghost')?.remove()
      inner.append(furniture)
    }
    // A note's mark stands in the margins: each strip shows its own part of it.
    for (const mark of source.querySelectorAll(':scope > .nr-margin-number')) inner.append(mark.cloneNode(true))
  }
  inner.style.left = `${parseFloat(source.style.left) - x0}px`
  const darkIn = overlay(hingeLeft, true, '0, 0, 0')
  const darkOut = overlay(hingeLeft, false, '0, 0, 0')
  const light = s.text ? overlay(hingeLeft, null, '255, 250, 240') : null
  // The dark gradient must meet its neighbour at full strength on both
  // sides of the joint. Fade only the reflected light over the print.
  if (s.text && light) {
    const direction = hingeLeft ? 'to right' : 'to left'
    light.style.background = `linear-gradient(${direction}, transparent, var(--nr-paper) 5% 95%, transparent)`
  }
  element.append(inner, darkIn, darkOut, ...(light ? [light] : []))
  return { element, darkIn, darkOut, light }
}

/**
 * The outer margin of a resting page, in its two strips, for the edge that lifts under the pointer (edgeLift.ts): the
 * same strips, clip and joints as a turn's, with nothing but paper in them. `inner` is where the margin begins, in the
 * layer; `pose` gives each strip's transform at the two angles asked for.
 */
export function edgeStrips(leaf: HTMLElement, side: Side) {
  const width = parseFloat(leaf.style.width), d = side === 'right' ? 1 : -1
  const cut = strips(width).filter(s => s.u0 > 0 && !s.text)
  const parts = cut.map((s, i) => {
    const built = strip(leaf, side, s)
    // One soft shade across both strips: none where the margin begins, deepest at the joint, almost none at the edge.
    built.darkOut.style.background = `linear-gradient(${d > 0 ? 90 : 270}deg, ${i ? '#000, rgba(0,0,0,.15)' : 'rgba(0,0,0,0), rgba(0,0,0,.3) 50%, #000'})`
    built.darkIn.remove()
    return { element: built.element, shade: built.darkOut }
  })
  const left = parseFloat(leaf.style.left), u0 = cut[0].u0
  // What the edge uncovers is the page it lies on, a little darker.
  const shadow = document.createElement('div')
  shadow.className = `nr-edge-shadow is-${side}`
  const span = width - u0
  Object.assign(shadow.style, { left: `${left + (d > 0 ? u0 : 0)}px`, top: leaf.style.top, width: `${span}px`, height: leaf.style.height })
  const clip = leafClip(side, width, parseFloat(leaf.style.height), u0, width)
  if (clip) shadow.style.clipPath = clip
  const pose = (angles: number[]) => {
    let x = 0, z = 0
    return cut.map((s, i) => {
      const at = `translate3d(${(d * (x + u0 - s.u0)).toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${(-d * angles[i]).toFixed(3)}deg)`
      x += (s.u1 - s.u0) * Math.cos(rad(angles[i])); z += (s.u1 - s.u0) * Math.sin(rad(angles[i]))
      return at
    })
  }
  return { strips: parts, shadow, inner: left + (d > 0 ? u0 : width - u0), pose }
}

export interface CurlParts { folding: HTMLElement; held: HTMLElement; unfolding: HTMLElement; forward: boolean }

/** Start and finish on the actual photograph. The insert lifts away with
 * the paper so the moving sheet can cross the centre of the binding. */
function bindingAtRest(layer: HTMLElement, margin: number): HTMLCanvasElement | null {
  const wrap = layer.parentElement
  if (!wrap?.querySelector('.nr-book[data-nr-plate="ready"]')) return null
  const plate = wrap.closest('.lab')?.querySelector<HTMLCanvasElement>('canvas.nr-book-plate')
  if (!plate?.width) return null
  const box = wrap.getBoundingClientRect()
  const src = plate.getBoundingClientRect()
  if (!src.width || !src.height || !box.width || !box.height) return null
  const sx = plate.width / src.width, sy = plate.height / src.height
  const fold = document.createElement('canvas')
  // Keep the crop within the unprinted margins at lift and landing.
  // Chromium snaps the canvas origin to CSS pixels before compositing.
  // Choose that same origin for the crop, including half-pixel centres.
  const scale = box.width / wrap.offsetWidth
  const left = Math.round((box.width / scale) / 2 - margin)
  const width = 2 * margin * scale
  fold.width = Math.round(width * sx)
  fold.height = Math.round(box.height * sy)
  const ctx = fold.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(plate, Math.round((box.left + left * scale - src.left) * sx),
    Math.round((box.top - src.top) * sy), fold.width, fold.height, 0, 0, fold.width, fold.height)
  // Feather the stationary photograph once. A CSS mask would composite the
  // full-height strip against the moving paper on every frame of the turn.
  const feather = ctx.createLinearGradient(0, 0, fold.width, 0)
  feather.addColorStop(0, 'transparent')
  feather.addColorStop(.08, 'black')
  feather.addColorStop(.92, 'black')
  feather.addColorStop(1, 'transparent')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = feather
  ctx.fillRect(0, 0, fold.width, fold.height)
  fold.className = 'nr-still-fold'
  fold.style.width = `${2 * margin}px`
  fold.style.left = `${left}px`
  return fold
}

function bindingRidge(fold: HTMLCanvasElement, margin: number) {
  const ridge = document.createElement('canvas')
  ridge.width = Math.max(4, Math.round(4 * fold.width / margin))
  ridge.height = fold.height
  const ctx = ridge.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(fold, -Math.round((fold.width - ridge.width) / 2), 0)
  const feather = ctx.createLinearGradient(0, 0, ridge.width, 0)
  feather.addColorStop(0, 'transparent')
  feather.addColorStop(.36, 'black')
  feather.addColorStop(.64, 'black')
  feather.addColorStop(1, 'transparent')
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = feather
  ctx.fillRect(0, 0, ridge.width, ridge.height)
  ridge.className = 'nr-still-fold'
  ridge.style.width = '8px'
  ridge.style.left = `${parseFloat(fold.style.left) + margin - 4}px`
  ridge.style.opacity = '0'
  return ridge
}


// A page's contents never enter the motion. Reuse just the numeric geometry
// and shading for the latest width in each direction, never DOM or page text.
const recent = new Map<number, { width: number; inset: number; view: number; frames: ReturnType<typeof makeFrames> }>()
function curlFrames(width: number, d: number, cut: Strip[], inset: number, view: number) {
  const cached = recent.get(d)
  if (cached?.width === width && cached.inset === inset && cached.view === view) return cached.frames
  const frames = makeFrames(width, d, cut, inset, view)
  recent.set(d, { width, inset, view, frames })
  return frames
}

function makeFrames(width: number, d: number, cut: Strip[], inset: number, view: number) {
  const n = cut.length
  const keys = () => cut.map(() => [] as Keyframe[])
  const frames = {
    front: keys(), back: keys(), frontIn: keys(), frontOut: keys(), backIn: keys(), backOut: keys(), frontLight: keys(), backLight: keys(),
    leaving: [] as Keyframe[], landing: [] as Keyframe[],
    liftShade: [] as Keyframe[], fallShade: [] as Keyframe[],
  }
  /** The leaf at one moment of the turn: each strip's angle and where its hinge stands, and the leaf's reach. */
  const pose = (offset: number) => {
    const time = settle(offset)
    const panel = base(time)
    const bend = flex(time)
    const phis = cut.map(s => clamp(panel + bend * s.c, 0, 180))
    const xs: number[] = [], zs: number[] = []
    let px = 0, pz = 0, far = 0, near = 0
    for (let i = 0; i < n; i++) {
      const s = cut[i], cos = Math.cos(rad(phis[i])), sin = Math.sin(rad(phis[i]))
      xs.push(px); zs.push(pz)
      // Integrate the projected widths from a single fixed origin. Every
      // joint is the end of the preceding strip, even at 90 degrees.
      px += d * (s.u1 - s.u0) * cos
      pz += (s.u1 - s.u0) * sin
      // The DOM box also includes the page stack, which stays put. Attach
      // the cast shadow to the clipped fore-edge, or a white slit is exposed.
      // The shadow lies flat, so it takes the place where the raised edge is seen, a little further from the spine.
      const past = Math.max(0, s.u1 - (width - inset))
      const edge = (px - d * past * cos) * view / (view - (pz - past * sin))
      far = Math.max(far, d * edge)
      near = Math.max(near, -d * edge)
    }
    return { panel, phis, xs, zs, pz, far, near }
  }
  const frontAt = (p: ReturnType<typeof pose>, i: number) => `translate3d(${(p.xs[i] - d * cut[i].u0).toFixed(2)}px, 0, ${p.zs[i].toFixed(2)}px) rotateY(${(-d * p.phis[i]).toFixed(3)}deg)`
  const backAt = (p: ReturnType<typeof pose>, i: number) => `translate3d(${(p.xs[i] + d * cut[i].u0).toFixed(2)}px, 0, ${p.zs[i].toFixed(2)}px) rotateY(${(d * (180 - p.phis[i])).toFixed(3)}deg)`
  const phiAt = (i: number, t: number) => clamp(base(t) + flex(t) * cut[i].c, 0, 180)

  for (let k = 0; k <= SAMPLES; k++) {
    const offset = k / SAMPLES
    const p = pose(offset)
    const lit = [p.phis[0], ...p.phis.slice(1).map((phi, i) => (p.phis[i] + phi) / 2), p.phis[n - 1]].map(phi => {
      const sin = Math.sin(rad(phi)), cos = Math.cos(rad(phi))
      return { front: shade(-d * sin, cos), back: shade(d * sin, -cos) }
    })
    for (let i = 0; i < n; i++) {
      // Each face is shown only while it faces the reader: the front up to 90°, the back from there. Said in the
      // keyframes rather than left to backface-visibility, which WebKit did not honour on these strips (the old page
      // showed mirrored over the new one past 90°; release review, 16 Dec 2026). As opacity 1 / 0 with the jump at the
      // edge-on moment, not `visibility`: visibility cannot run on the compositor and took the strips' transforms onto the
      // main thread, a long task at the key press (S1 V4, release 2).
      const facing = p.phis[i] < 90
      frames.front[i].push({ offset, transform: frontAt(p, i), opacity: facing ? 1 : 0 })
      frames.back[i].push({ offset, transform: backAt(p, i), opacity: facing ? 0 : 1 })
      // The moment the strip stands edge-on, between this sample and the next: the faces swap exactly there.
      if (k < SAMPLES && facing !== (phiAt(i, (k + 1) / SAMPLES) < 90)) {
        let lo = offset, hi = (k + 1) / SAMPLES
        for (let step = 0; step < 24; step++) { const mid = (lo + hi) / 2; if ((phiAt(i, mid) < 90) === facing) lo = mid; else hi = mid }
        const edge = pose(hi)
        frames.front[i].push({ offset: hi, transform: frontAt(edge, i), opacity: facing ? 1 : 0 }, { offset: hi, transform: frontAt(edge, i), opacity: facing ? 0 : 1 })
        frames.back[i].push({ offset: hi, transform: backAt(edge, i), opacity: facing ? 0 : 1 }, { offset: hi, transform: backAt(edge, i), opacity: facing ? 1 : 0 })
      }
      frames.frontIn[i].push({ offset, opacity: lit[i].front.dark }); frames.frontOut[i].push({ offset, opacity: lit[i + 1].front.dark })
      frames.backIn[i].push({ offset, opacity: lit[i].back.dark }); frames.backOut[i].push({ offset, opacity: lit[i + 1].back.dark })
      const sin = Math.sin(rad(p.phis[i])), cos = Math.cos(rad(p.phis[i]))
      // A dense letter seen almost edge-on aliases to a dark vertical
      // stroke. Let the paper catch the light at grazing angles, retaining
      // an opaque sheet and its print all the way to the face exchange.
      const grazing = .82 * Math.exp(-((cos / .155) ** 2))
      frames.frontLight[i].push({ offset, opacity: Math.max(grazing, shade(-d * sin, cos).light) })
      frames.backLight[i].push({ offset, opacity: Math.max(grazing, shade(d * sin, -cos).light) })
    }
    const rise = clamp(p.pz / width, 0, 1)
    // A soft ridge beside the fixed binding follows the sheet. It falls on
    // the held page as the sheet rises and crosses to the exposed page as it lands.
    const lean = Math.cos(rad(p.panel))
    frames.liftShade.push({ offset, opacity: rise * (.023 - .011 * lean) })
    frames.fallShade.push({ offset, opacity: rise * (.023 + .011 * lean) })
    // On the page it leaves: beside the leaf's far edge, spreading as it rises, gone by the time it stands up.
    const leaveOpacity = p.panel < 95 ? .2 * Math.sin(Math.PI * clamp(p.panel / 95, 0, 1)) ** 0.8 : 0
    frames.leaving.push({ offset, opacity: leaveOpacity, transform: `translateX(${(d * p.far).toFixed(2)}px) scaleX(${(0.3 + 0.9 * rise).toFixed(3)})` })
    // On the page it comes down on: growing as the leaf nears it, gone as it lands.
    const landOpacity = p.panel > 100 ? .16 * Math.sin(Math.PI * clamp((p.panel - 100) / 80, 0, 1)) ** 0.7 : 0
    frames.landing.push({ offset, opacity: landOpacity, transform: `translateX(${(-d * p.near).toFixed(2)}px) scaleX(${(0.25 + 0.75 * rise).toFixed(3)})` })
  }
  return frames
}

/** Mount the exact, stationary first frame. Return the motion separately so
 * its keyframes need not be parsed in the same task as the reader update. */
export function mountCurl(layer: HTMLElement, parts: CurlParts): () => Animation[] {
  const { folding, held, unfolding, forward } = parts
  const d = forward ? 1 : -1
  const startSide: Side = forward ? 'right' : 'left'
  const endSide: Side = forward ? 'left' : 'right'
  const width = parseFloat(folding.style.width)
  const cut = strips(width)
  const fold = bindingAtRest(layer, cut[0].u1)
  // As the inner margin crosses edge-on the photograph's one-pixel seam
  // is revealed in a single frame. Keep just its feathered centre in the
  // moving light, leaving the rest of the sheet free to pass over it.
  const ridge = fold && bindingRidge(fold, cut[0].u1)
  // The layer has the wrap's size: nothing put in it lays out anything outside it. Only what turns is seen in depth: the
  // held page, the shadows and the fold lie flat, and the resting pages are not in this layer at all.
  const view = liftView(width, parseFloat(folding.style.height))
  layer.style.perspective = `${view}px`
  layer.style.perspectiveOrigin = `50% ${parseFloat(folding.style.top) + parseFloat(folding.style.height) / 2}px`
  layer.style.contain = 'size layout style'

  // Each face is already an inert snapshot. Copy its furniture for the margins
  // first, then move the one text column intact instead of cloning every word twice.
  const buildFace = (leaf: HTMLElement, side: Side, opacity: 0 | '') => {
    const built: Built[] = []
    for (const [i, s] of cut.entries()) if (!s.text) built[i] = strip(leaf, side, s, opacity)
    for (const [i, s] of cut.entries()) if (s.text) built[i] = strip(leaf, side, s, opacity)
    return built
  }
  const fronts = buildFace(folding, startSide, '')
  const backs = buildFace(unfolding, endSide, 0)
  for (const { element } of backs) element.classList.add('is-arriving')

  // The shadow on the page beneath: one on the page the leaf leaves, one on the page it comes down on.
  const inset = fold ? (window as { nrPaperInset?: (height: number) => number }).nrPaperInset?.(parseFloat(folding.style.height)) ?? 0 : 0
  const shadow = (side: Side) => {
    const box = side === startSide ? folding : held
    const clip = document.createElement('div')
    clip.className = 'nr-curl-shadow-clip'
    // Cut to the paper, as the leaf is: the shadow falls on the page, never on the board's rim or the stack.
    Object.assign(clip.style, { left: box.style.left, top: box.style.top, width: box.style.width, height: box.style.height, clipPath: box.style.clipPath })
    const band = document.createElement('div')
    band.className = `nr-curl-shadow is-${side}`
    const shade = document.createElement('div')
    const right = side === 'right'
    // A second animated child in the polygon clip would composite the
    // whole page, even while the cast shadow is invisible. Cut this small
    // stationary gradient to its own span of the photographed paper.
    const span = width * .08
    Object.assign(shade.style, {
      position: 'absolute', top: box.style.top, height: box.style.height,
      left: `${parseFloat(box.style.left) + (right ? 0 : width - span)}px`,
      width: `${span}px`, opacity: '0',
      clipPath: leafClip(side, width, parseFloat(box.style.height), 0, span),
      background: `linear-gradient(to ${right ? 'right' : 'left'}, #000, rgba(0,0,0,.35) 30%, transparent)`,
    })
    clip.append(band)
    return { clip, band, shade }
  }
  const leaving = shadow(startSide)
  const landing = shadow(endSide)

  held.classList.add('is-held')
  // The text panel is laid last on each side, so a margin strip, where it meets the panel at an angle, never covers
  // the first letters of a line.
  const textLast = (built: Built[]) => [...built.filter((_, i) => !cut[i].text), ...built.filter((_, i) => cut[i].text)].map(b => b.element)
  layer.append(held, landing.clip, leaving.clip, landing.shade, leaving.shade, ...textLast(backs), ...textLast(fronts))
  if (fold) layer.append(fold)
  if (ridge) layer.append(ridge)

  const n = cut.length
  return () => {
    const frames = curlFrames(width, d, cut, inset, view)
    const timing: KeyframeAnimationOptions = { duration: CURL_MS, fill: 'both', easing: 'linear' }
    const animations: Animation[] = []
    const add = (element: HTMLElement, keyframes: Keyframe[]) => { animations.push(element.animate(keyframes, timing)) }
    // A shade that never shows is removed, not animated: fewer layers and less work at the key press.
    const fade = (element: HTMLElement | null, keyframes: Keyframe[]) => {
      if (!element) return
      if (keyframes.every(frame => Number(frame.opacity) < 0.004)) element.remove()
      else add(element, keyframes)
    }
    for (let i = 0; i < n; i++) {
      add(fronts[i].element, frames.front[i]); add(backs[i].element, frames.back[i])
      fade(fronts[i].darkIn, frames.frontIn[i]); fade(fronts[i].darkOut, frames.frontOut[i]); fade(fronts[i].light, frames.frontLight[i])
      fade(backs[i].darkIn, frames.backIn[i]); fade(backs[i].darkOut, frames.backOut[i]); fade(backs[i].light, frames.backLight[i])
    }
    if (fold) add(fold, [
      { opacity: 1, offset: 0 }, { opacity: 0, offset: .19 },
      { opacity: 0, offset: .81 }, { opacity: 1, offset: .995 }, { opacity: 1, offset: 1 },
    ])
    if (ridge) add(ridge, [
      { opacity: 0, offset: 0 }, { opacity: 0, offset: .19 },
      { opacity: .76, offset: .49 }, { opacity: .76, offset: .55 },
      { opacity: 0, offset: .81 }, { opacity: 0, offset: 1 },
    ])
    add(leaving.band, frames.leaving)
    add(landing.band, frames.landing)
    add(leaving.shade, frames.liftShade)
    add(landing.shade, frames.fallShade)
    // All tracks end together. The final shade supplies the completion
    // promise without promoting a motionless full-page copy to a layer.
    return animations
  }
}
