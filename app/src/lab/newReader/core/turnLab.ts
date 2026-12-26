/**
 * Prototype, never in a normal build (VITE_TURN_LAB=1): softer page turns for the desktop spread, beside today's
 * (NrLeafCurl). `?turn=today|peel|soft|upright` or the switch at the foot chooses.
 *
 *   peel     the phone's fold (audio/pageFold.ts): a slanted crease runs from the lower outer corner to the spine and
 *            the paper lies face down past it. Two moving copies of the page.
 *   soft     the whole leaf turns about the spine, bent, its lower outer corner ahead. The paper is a cone: flat facets
 *            between creases that fan out from one point on the spine's line below the book. Creases never move in the
 *            paper, so each facet is a fixed cut of the page and only its transform changes.
 *   upright  the same bend with upright creases: soft, but square to the book.
 *
 * All are drawn straight from above (no perspective) and cut to the two resting papers, so nothing stands taller than
 * the page. A tilted flat facet seen from above is translate · rotate · scaleX · rotate, which browsers move between two
 * samples part by part, without 3D. Everything animated is a transform or an opacity.
 */
import type { CurlParts } from './NrLeafCurl'
import { plateOutline, spreadClip } from './leafClip'
import { copyPrint } from '../realism/copyPrint'

export type TurnKind = 'today' | 'peel' | 'soft' | 'upright'
export const TURN_KINDS: TurnKind[] = ['today', 'peel', 'soft', 'upright']
const KEY = 'tinct:turn-lab'
export const LAB_MS: Record<Exclude<TurnKind, 'today'>, number> = { peel: 520, soft: 560, upright: 560 }
const SAMPLES = 40

try {
  const asked = new URLSearchParams(location.search).get('turn')
  if (TURN_KINDS.includes(asked as TurnKind)) localStorage.setItem(KEY, asked!)
} catch { /* today's turn */ }

export function turnKind(): TurnKind {
  try { const kept = localStorage.getItem(KEY) as TurnKind; return TURN_KINDS.includes(kept) ? kept : 'soft' } catch { return 'soft' }
}
export function setTurnKind(kind: TurnKind) { try { localStorage.setItem(KEY, kind) } catch { /* this page keeps its turn */ } }

export function labWanted(layer: HTMLElement): Exclude<TurnKind, 'today'> | null {
  const kind = turnKind()
  return kind !== 'today'
    && matchMedia('(hover: hover) and (pointer: fine)').matches
    && layer.closest('.lab')?.getAttribute('data-nr-layout') === 'spread'
    && !!layer.parentElement?.querySelector('.nr-book[data-nr-plate="ready"]') ? kind : null
}

/**
 * Each word of the page is an element of its own, and Safari's time to lay and paint a copy goes by their number. A
 * picture's words need none: a paragraph of plain words is given back its text. A paragraph with anything else in it (an
 * initial, small capitals, a marked passage) is left as it is.
 */
function thin(leaf: HTMLElement) {
  for (const line of leaf.querySelectorAll<HTMLElement>('.lab-hearing-line')) {
    const inside = [...line.children] as HTMLElement[]
    if (inside.some(el => el.hidden ? false : el.className !== 'lab-hearing-word' || el.childElementCount > 0 || el.style.length > 0)) continue
    for (const word of inside) if (!word.hidden) word.replaceWith(word.textContent ?? '')
    line.normalize()
  }
}

/** Where the hand took the page: which corner leads. A key or a click leads with the lower one. */
export const grip = { head: false }
/** The page in the hand (turnLabHand.ts): `path` is where the free edge stands at each sample, px out from the spine. */
export const hand = { holding: false, still: false, x: 0, path: [0, 0] as number[], duration: 1, running: [] as Animation[], began: null as ((animations: Animation[]) => void) | null }

type Shared = { bindingAtRest: (layer: HTMLElement, margin: number) => HTMLCanvasElement | null }
type Track = [HTMLElement, Keyframe[]]

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const n = (v: number, digits = 2) => v.toFixed(digits)

function box(className: string, style: Partial<CSSStyleDeclaration>, ...children: HTMLElement[]): HTMLElement {
  const element = document.createElement('div')
  element.className = className
  Object.assign(element.style, { position: 'absolute' }, style)
  element.append(...children)
  return element
}

/** The share of the way at a moment: `calm` 1 starts and ends at rest. A leaf seen from above is eased by its own turning
 *  (it barely moves sideways while nearly flat), so it needs little; the peel slides, and needs more. */
const glide = (t: number, calm: number, lead: number) => { const u = clamp(t, 0, 1) ** lead; return u - calm * Math.sin(2 * Math.PI * u) / (2 * Math.PI) }

export function mountLab(kind: Exclude<TurnKind, 'today'>, layer: HTMLElement, parts: CurlParts, shared: Shared): () => Animation[] {
  layer.style.contain = 'size layout style'
  parts.held.classList.add('is-held')
  const motion = kind === 'peel' ? mountPeel(layer, parts, shared) : mountSoft(layer, parts, shared, kind === 'upright')
  return () => {
    // All of it starts in one frame. Safari hands each animation to the compositor with a start of its own: a part set
    // moving later came to stand beside its neighbours, and the screen stood still for 80 ms while it was added.
    const animations = motion().map(([element, frames]) => element.animate(frames, { duration: LAB_MS[kind], fill: 'both', easing: 'linear' }))
    hand.duration = LAB_MS[kind]
    hand.began?.(animations)
    return animations
  }
}

// ── The bent leaf ──────────────────────────────────────────────────────────────────────────────────────────────────

type V3 = [number, number, number]
type M3 = [V3, V3, V3]
const mul = (a: M3, b: M3): M3 => a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])) as M3
const apply = (m: M3, p: V3): V3 => m.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) as V3
/** A turn by `angle` about a direction lying in the paper, lifting what lies to its right towards the reader. */
function about(x: number, y: number, angle: number): M3 {
  const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c
  return [[c + x * x * k, x * y * k, y * s], [x * y * k, c + y * y * k, -x * s], [-y * s, x * s, c]]
}

interface Crease { /** A point on it and its direction up the page, px from the spine and the page's head. */ x: number; y: number; dx: number; dy: number; lag: number }
interface Posed { x: number; y: number; r1: number; c: number; r2: number }

const LAG = .23

/** The creases, from the spine out. The part of the leaf before a crease follows the part past it by `lag`. */
function creasesOf(width: number, height: number, upright: boolean, head: boolean): Crease[] {
  // Shares of the bend's reach at which the paper creases; wider flats by the spine, finer where it curls.
  const at = [0, .2, .38, .55, .7, .85]
  if (upright) return at.map(u => ({ x: u * width, y: 0, dx: 0, dy: -1, lag: LAG * (1 - u / .85) }))
  const reach = height * .95, apex = head ? -reach : height + reach
  const most = Math.atan(width / reach)
  return at.map(share => {
    const angle = share * most
    return { x: 0, y: apex, dx: Math.sin(angle), dy: head ? Math.cos(angle) : -Math.cos(angle), lag: LAG * (1 - share / .85) }
  })
}

/** Every facet as it lies at a moment, seen from above: translate(x, y) rotate(r1) scaleX(c) rotate(r2) about the spine's head. */
function pose(creases: Crease[], t: number): { facets: Posed[]; at: (facet: number, x: number, y: number) => V3 } {
  let turn: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], shift: V3 = [0, 0, 0], before = 0
  const all: { turn: M3; shift: V3 }[] = []
  const facets = creases.map(crease => {
    const angle = Math.PI * glide((t - crease.lag) / (1 - LAG), .46, .9)
    // Up the page is −y; lifting the outer side towards the reader turns about the downward direction.
    const next = mul(turn, about(-crease.dx, -crease.dy, angle - before))
    const hinge = apply(turn, [crease.x, crease.y, 0]).map((v, i) => v + shift[i]) as V3
    const moved = apply(next, [crease.x, crease.y, 0])
    shift = hinge.map((v, i) => v - moved[i]) as V3
    turn = next; before = angle
    all.push({ turn, shift })
    const tilt = Math.hypot(turn[0][2], turn[1][2])
    let r1 = tilt < 1e-4 ? NaN : Math.atan(turn[1][2] / turn[0][2])
    if (tilt >= 1e-4 && Math.abs(turn[0][2]) < 1e-9) r1 = Math.PI / 2
    return { x: shift[0], y: shift[1], r1, c: turn[2][2], r2: 0 }
  })
  return {
    facets,
    at: (i, x, y) => apply(all[i].turn, [x, y, 0]).map((v, k) => v + all[i].shift[k]) as V3,
    // The second turn needs the first, which a flat facet takes from its neighbour in time (samples()).
    ...{ all },
  }
}

interface Sample { offset: number; facets: Posed[]; at: ReturnType<typeof pose>['at'] }

function samples(creases: Crease[]): { list: Sample[]; flips: { facet: number; sample: Sample }[] } {
  const finish = (offset: number, near?: Posed[]): Sample => {
    // The last sample repeats the landed leaf, so WebKit paints it once before the copies go.
    const p = pose(creases, Math.min(1, offset * SAMPLES / (SAMPLES - 1))) as ReturnType<typeof pose> & { all: { turn: M3 }[] }
    p.facets.forEach((f, i) => {
      if (Number.isNaN(f.r1)) f.r1 = near?.[i].r1 ?? 0
      const m = p.all[i].turn, c = Math.cos(f.r1), s = Math.sin(f.r1)
      // The second row of rotate(−r1) · m is (sin r2, cos r2).
      f.r2 = Math.atan2(-s * m[0][0] + c * m[1][0], -s * m[0][1] + c * m[1][1])
      if (near) for (const key of ['r1', 'r2'] as const) while (Math.abs(f[key] - near[i][key]) > Math.PI) f[key] -= Math.sign(f[key] - near[i][key]) * 2 * Math.PI
    })
    return { offset, facets: p.facets, at: p.at }
  }
  const list: Sample[] = []
  // From the middle outwards, so a flat facet at either end keeps the direction it last had.
  const middle = SAMPLES / 2
  list[middle] = finish(.5)
  for (let k = middle + 1; k <= SAMPLES; k++) list[k] = finish(k / SAMPLES, list[k - 1].facets)
  for (let k = middle - 1; k >= 0; k--) list[k] = finish(k / SAMPLES, list[k + 1].facets)
  const flips = creases.map((_, facet) => {
    let k = 0
    while (k < SAMPLES && list[k + 1].facets[facet].c >= 0) k++
    let lo = k / SAMPLES, hi = Math.min(1, (k + 1) / SAMPLES)
    for (let step = 0; step < 20; step++) { const mid = (lo + hi) / 2; if (pose(creases, mid * SAMPLES / (SAMPLES - 1)).facets[facet].c >= 0) lo = mid; else hi = mid }
    return { facet, sample: finish(hi, list[k].facets) }
  })
  return { list, flips }
}

type Point = [number, number]
/** What of a polygon lies on the outer side of a crease (`side` 1), or the inner (−1), `slack` px over it. */
function cut(polygon: Point[], crease: Crease, side: 1 | -1, slack: number): Point[] {
  const f = ([x, y]: Point) => side * ((x - crease.x) * -crease.dy + (y - crease.y) * crease.dx) + slack
  const out: Point[] = []
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length], fa = f(a), fb = f(b)
    if (fa >= 0) out.push(a)
    if (fa * fb < 0) { const k = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]) }
  })
  return out
}

/** The page's paper as px out from the spine and down from the page's head. */
function paperOf(side: 'left' | 'right', width: number, height: number): Point[] {
  const p = plateOutline(side, width, height).p
  return [...p.map(([u, head]) => [u * width, head + 2.4] as Point), ...[...p].reverse().map(([u, , foot]) => [u * width, height - foot - 2.4] as Point)]
}

let kept: { key: string; creases: Crease[]; moves: ReturnType<typeof samples> } | null = null
function motion(width: number, height: number, upright: boolean, head: boolean) {
  const key = [width, height, upright, head].join()
  if (kept?.key !== key) { const creases = creasesOf(width, height, upright, head); kept = { key, creases, moves: samples(creases) } }
  return kept
}

function mountSoft(layer: HTMLElement, { folding, held, unfolding, forward }: CurlParts, shared: Shared, upright: boolean): () => Track[] {
  const d = forward ? 1 : -1
  const width = parseFloat(folding.style.width), height = parseFloat(folding.style.height), top = parseFloat(folding.style.top)
  const spine = forward ? parseFloat(folding.style.left) : parseFloat(folding.style.left) + width
  const { creases, moves } = motion(width, height, upright, grip.head)
  const fold = shared.bindingAtRest(layer, Math.round(width * .074))

  const facetOf = (leaf: HTMLElement, i: number, back: boolean) => {
    // Out from the spine is d on the leaf's front and −d on its back, as each page lies when flat.
    const way = back ? -d : d, last = i === creases.length - 1
    let shape = paperOf(way > 0 ? 'right' : 'left', width, height)
    if (i) shape = cut(shape, creases[i], 1, 0)
    // Under its outer neighbour by a little, so no light comes through the crease.
    if (!last) shape = cut(shape, creases[i + 1], -1, 1.5)
    if (shape.length < 3) return null
    const leafLeft = parseFloat(leaf.style.left)
    const xs = shape.map(p => spine + way * p[0]), ys = shape.map(p => top + p[1])
    // Whole pixels, so the type is drawn as the resting page draws it.
    const left = Math.floor(Math.min(...xs)), up = Math.floor(Math.min(...ys))
    const facet = box(`nr-leaf nr-strip nr-facet${back ? ' is-arriving' : ''}`, {
      left: `${left}px`, top: `${up}px`, width: `${Math.ceil(Math.max(...xs)) - left}px`, height: `${Math.ceil(Math.max(...ys)) - up}px`,
      transformOrigin: `${spine - left}px ${top - up}px`, opacity: back ? '0' : '1', backfaceVisibility: 'visible',
      clipPath: `polygon(${shape.map((_, k) => `${n(xs[k] - left)}px ${n(ys[k] - up)}px`).join(',')})`,
    })
    const source = leaf.querySelector<HTMLElement>(':scope > .nr-leaf-inner')!
    const inner = source.cloneNode(true) as HTMLElement
    const page = source.querySelector<HTMLElement>(':scope > .nr-page'), copy = inner.querySelector<HTMLElement>(':scope > .nr-page')
    if (page && copy) copyPrint(page, copy)
    copy?.classList.remove('nr-arriving', 'nr-departing')
    Object.assign(inner.style, { left: `${parseFloat(source.style.left) + leafLeft - left}px`, top: `${parseFloat(source.style.top) + top - up}px` })
    facet.append(inner)
    // The shade between two creases, exact at both: it is a function of the direction from the point they meet in.
    const ax = spine - left + way * creases[i].x, ay = creases[i].y + top - up
    const angle = (k: number) => Math.atan2(creases[Math.min(k, creases.length - 1)].dx, Math.abs(creases[Math.min(k, creases.length - 1)].dy))
    const reach = upright ? 0 : last ? Math.atan(width / (height * .95)) : angle(i + 1)
    const shade = (outer: boolean) => {
      let background: string
      if (upright) {
        const from = way > 0 ? creases[i].x : 0, to = last ? width : creases[i + 1].x
        const a = spine - left + way * creases[i].x, b = spine - left + way * to; void from
        const [lo, hi] = way > 0 ? [a, b] : [b, a], dark = way > 0 !== outer
        background = `linear-gradient(to right, rgba(0,0,0,${dark ? 1 : 0}) ${n(lo)}px, rgba(0,0,0,${dark ? 0 : 1}) ${n(hi)}px)`
      } else {
        // Clockwise from up at the foot's point; from down at the head's.
        const head = grip.head, sign = head ? -way : way, a0 = angle(i), a1 = reach
        const [lo, hi] = sign > 0 ? [a0, a1] : [-a1, -a0], dark = sign > 0 !== outer
        background = `conic-gradient(from ${n((head ? Math.PI : 0) + lo, 5)}rad at ${n(ax)}px ${n(ay)}px, rgba(0,0,0,${dark ? 1 : 0}) 0, rgba(0,0,0,${dark ? 0 : 1}) ${n(hi - lo, 5)}rad)`
      }
      return box('nr-strip-light', { inset: '0', background })
    }
    const near = shade(false), far = shade(true)
    // Type seen almost edge-on closes up to a dark stroke: there the paper catches the light instead.
    const pale = box('nr-strip-light', { inset: '0', background: 'var(--nr-paper)' })
    facet.append(pale, near, far)
    return { i, back, facet, near, far, pale }
  }
  thin(folding); thin(unfolding)
  // From the spine out, so a facet lies over the one inside it.
  const facets = creases.flatMap((_, i) => [facetOf(folding, i, false), facetOf(unfolding, i, true)]).filter(f => !!f)
  // The shadow on the page under the leaf: beside its free edge, at its slant.
  const shadow = (leaf: HTMLElement, way: number) => {
    const band = box('nr-lab-shade', {
      left: way > 0 ? '0' : 'auto', right: way > 0 ? 'auto' : '0', top: '-30%', width: `${Math.round(width * .42)}px`, height: '160%', opacity: '0',
      transformOrigin: way > 0 ? '0 50%' : '100% 50%',
      background: `linear-gradient(${way > 0 ? 'to right' : 'to left'}, rgba(0,0,0,.9), rgba(0,0,0,.44) 20%, rgba(0,0,0,.14) 52%, transparent)`,
    })
    return { band, clip: box('nr-curl-shadow-clip', { left: leaf.style.left, top: leaf.style.top, width: leaf.style.width, height: leaf.style.height, clipPath: leaf.style.clipPath }, band) }
  }
  const leaving = shadow(folding, d), landing = shadow(held, -d)
  layer.append(box('nr-lab', { inset: '0', clipPath: spreadClip(width, height) }, held, leaving.clip, landing.clip, ...facets.map(f => f.facet), ...(fold ? [fold] : [])))

  const last = creases.length - 1
  // How dark a facet's paper is: its front greys as it stands up, its back stays bright.
  const dark = (c: number, back: boolean) => (back ? .1 : .2) * (1 - Math.abs(c)) ** .9
  const tracksOf = ({ i, back, facet, near, far, pale }: NonNullable<ReturnType<typeof facetOf>>): Track[] => {
    const { list, flips } = moves
    const show = (s: Sample): string => {
      const f = s.facets[i]
      const [c, r2] = back ? [-f.c, -f.r2] : [f.c, f.r2]
      return `translate(${n(d * f.x)}px, ${n(f.y)}px) rotate(${n(d * f.r1, 5)}rad) scaleX(${n(c, 5)}) rotate(${n(d * r2, 5)}rad)`
    }
    const flip = flips[i].sample, frames: Keyframe[] = [], inner: Keyframe[] = [], outer: Keyframe[] = [], light: Keyframe[] = []
    let turned = false
    for (const s of list) {
      if (!turned && s.offset >= flip.offset) {
        turned = true
        frames.push({ offset: flip.offset, transform: show(flip), opacity: back ? 0 : 1 }, { offset: flip.offset, transform: show(flip), opacity: back ? 1 : 0 })
      }
      frames.push({ offset: s.offset, transform: show(s), opacity: turned === back ? 1 : 0 })
      const c = (k: number) => s.facets[clamp(k, 0, last)].c
      light.push({ offset: s.offset, opacity: .85 * Math.exp(-((c(i) / .2) ** 2)) })
      inner.push({ offset: s.offset, opacity: dark((c(i - 1) + c(i)) / 2, back) })
      outer.push({ offset: s.offset, opacity: dark((c(i) + c(i + 1)) / 2, back) })
    }
    return [[facet, frames], [pale, light], [near, inner], [far, outer]]
  }
  return () => {
    const tracks: Track[] = facets.flatMap(tracksOf)
    const lean: { leave: Keyframe[]; land: Keyframe[] } = { leave: [], land: [] }
    const facetAt = (y: number) => { let k = 0; creases.forEach((crease, i) => { if ((width - crease.x) * -crease.dy + (y - crease.y) * crease.dx >= 0) k = i }); return k }
    const headFacet = facetAt(0), footFacet = facetAt(height), edge = width * .975
    hand.path = []
    for (const s of moves.list) {
      const a = s.at(headFacet, edge, 0), b = s.at(footFacet, edge, height)
      hand.path.push(grip.head ? a[0] : b[0])
      const middle = (a[0] + b[0]) / 2, slant = Math.atan2(a[0] - b[0], height), rise = clamp((a[2] + b[2]) / 2 / width, 0, 1)
      const turn = `translateX(${n(d * middle)}px) rotate(${n(d * slant, 4)}rad) scaleX(${n(.25 + .9 * rise, 3)})`
      lean.leave.push({ offset: s.offset, transform: turn, opacity: .36 * rise ** .6 * clamp(1.4 * middle / width + .35, 0, 1) })
      lean.land.push({ offset: s.offset, transform: turn, opacity: .34 * rise ** .6 * clamp(.3 - 1.6 * middle / width, 0, 1) })
    }
    if (fold) tracks.push([fold, [{ opacity: 1, offset: 0 }, { opacity: 0, offset: .3 }, { opacity: 0, offset: .86 }, { opacity: 1, offset: .99 }, { opacity: 1, offset: 1 }]])
    tracks.push([leaving.band, lean.leave], [landing.band, lean.land])
    return tracks
  }
}

// ── The phone's peel, bound at the spine ───────────────────────────────────────────────────────────────────────────

function mountPeel(layer: HTMLElement, { folding, held, unfolding, forward }: CurlParts, shared: Shared): () => Track[] {
  const d = forward ? 1 : -1
  const width = parseFloat(folding.style.width), height = parseFloat(folding.style.height), top = parseFloat(folding.style.top)
  const spine = forward ? parseFloat(folding.style.left) : parseFloat(folding.style.left) + width
  const paper = plateOutline(forward ? 'right' : 'left', width, height).f * width
  // The windows' reach from the crease, and along it either way from the hand: enough at the steepest slant, no more.
  const size = Math.ceil(width + height * .45), along = Math.ceil(height * 1.12 + width * .45), head = grip.head
  const still = shared.bindingAtRest(layer, Math.round(width * .074))
  const landed = still?.cloneNode(false) as HTMLCanvasElement | undefined
  if (still && landed) {
    landed.getContext('2d')?.drawImage(still, 0, 0)
    still.style.zIndex = landed.style.zIndex = 'auto'
    landed.style.opacity = '0'
  }
  // Each leaf turns about the spine at the page's head, its own box holding all it draws.
  const seat = (leaf: HTMLElement, x: number) => {
    Object.assign(leaf.style, { left: `${x}px`, top: '0px', transformOrigin: `${-x}px 0px`, contain: 'strict' })
    return leaf
  }
  const half = (...children: HTMLElement[]) => box('nr-lab-half', { left: `${spine}px`, top: `${top}px`, width: `${size}px`, height: `${2 * along}px`, overflow: 'hidden', transformOrigin: '0 0' }, ...children)
  const inward = forward ? 'to left' : 'to right', outward = forward ? 'to right' : 'to left'
  // The paper rolls over at the crease: a dark edge, a bright crest, a soft shade behind it.
  const crease = (px: number, away: string, side: number, stops: string) => box('nr-lab-shade', {
    left: `${side > 0 ? 0 : -px}px`, top: `${-along}px`, width: `${px}px`, height: `${2 * along}px`, opacity: '0', transformOrigin: `${side > 0 ? 0 : px}px ${along}px`, background: `linear-gradient(${away}, ${stops})`,
  })
  const roll = crease(Math.round(width * .26), inward, -d, 'rgba(0,0,0,.17), rgba(0,0,0,.05) 7%, rgba(0,0,0,0) 17%, rgba(0,0,0,.045) 42%, rgba(0,0,0,.07) 58%, transparent')
  const fall = crease(Math.round(width * .15), outward, d, 'rgba(0,0,0,.3), rgba(0,0,0,.11) 26%, rgba(0,0,0,.03) 62%, transparent')
  fall.style.left = `${spine + parseFloat(fall.style.left)}px`
  fall.style.top = `${top - along}px`
  // The reader lays the arriving page's marks on whatever carries these names, once they are measured (NrLeafTurn).
  unfolding.classList.add('nr-strip', 'is-arriving')
  const front = seat(folding, parseFloat(folding.style.left) - spine), back = seat(unfolding, parseFloat(unfolding.style.left) - spine)
  // The free edge's own shadow, beside the paper.
  const reach = Math.round(width * .07)
  const edge = seat(box('nr-lab-edge', { width: `${reach}px`, height: `${height}px`,
    background: `linear-gradient(${inward}, rgba(0,0,0,.26), rgba(0,0,0,.09) 32%, rgba(0,0,0,.02) 68%, transparent)` }), forward ? -Math.round(paper) - reach + 3 : Math.round(paper) - 3)
  const flat = half(front), flap = half(edge, back, roll)
  layer.append(box('nr-lab', { inset: '0', clipPath: spreadClip(width, height) }, held, flat, ...(still ? [still] : []), fall, flap, ...(landed ? [landed] : [])))

  return () => {
    const keys = { half: [] as Keyframe[], front: [] as Keyframe[], back: [] as Keyframe[], roll: [] as Keyframe[], fall: [] as Keyframe[], landed: [] as Keyframe[] }, path: number[] = []
    const y = head ? height * .06 : height * .94
    for (let k = 0; k <= SAMPLES; k++) {
      const offset = k / SAMPLES, t = Math.min(1, k / (SAMPLES - 1)), gone = glide(t, .8, .84)
      const x = paper * (1 - gone)
      const want = .4 * Math.sin(Math.PI * Math.min(1, gone * .94 + .06) ** .62) * (head ? -1 : 1) * Math.min(1, gone * 14)
      // The crease never crosses the spine: paper is bound there.
      const most = Math.atan(x / Math.max(1, want > 0 ? height - y : y)) * .95
      const tilt = clamp(want, -most, most), angle = d * tilt
      const place = `translate(${n(d * x)}px, ${n(y)}px) rotate(${n(angle, 5)}rad)`
      const undo = `rotate(${n(-angle, 5)}rad) translate(${n(-d * x)}px, ${n(-y)}px)`
      const shade = Math.min(1, (paper - x) / 50, x / 50)
      path.push(2 * x - paper)
      // The window's inner edge is the crease; it lies towards the spine of it.
      const inset = forward ? size : 0
      keys.half.push({ offset, transform: `${place} translate(${-inset}px, ${-along}px)` })
      keys.front.push({ offset, transform: `translate(${inset}px, ${along}px) ${undo}` })
      keys.back.push({ offset, transform: `translate(${inset}px, ${along}px) scaleX(-1) ${undo} scaleX(-1)` })
      keys.roll.push({ offset, opacity: shade })
      keys.fall.push({ offset, transform: place, opacity: shade })
      keys.landed.push({ offset, opacity: clamp(1 - x / 6, 0, 1) })
    }
    hand.path = path
    roll.style.transform = `translate(${forward ? size : 0}px, ${along}px)`
    return [[flat, keys.half], [flap, keys.half], [front, keys.front], [back, keys.back], [edge, keys.back], [roll, keys.roll], ...(landed ? [[landed, keys.landed] as Track] : []), [fall, keys.fall]]
  }
}
