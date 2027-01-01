/**
 * The desktop's page turn (Anders, 26 Dec 2026: "I like the new page turns"): the whole leaf turns about the spine,
 * bent, its lower outer corner ahead. The paper is a cone: flat facets between creases that fan out from one point on
 * the spine's line below the book; a page pulled by its upper part has that point above the book, and one taken in the
 * middle has it far off, so what the hand holds comes first (Anders, 28 Dec 2026). Creases never move in the paper, so each facet is a fixed cut of the page and only
 * its transform changes.
 *
 * It is drawn straight from above, without perspective, as NrLeafCurl is (the page keeps its size, 16 Dec 2026). A
 * tilted flat facet seen from above is translate · rotate · scaleX · rotate, which browsers move between two samples
 * part by part, without 3D. Everything animated is a transform or an opacity.
 *
 * Only a mouse's two-page spread turns this way, and only there is this file fetched with the reader, after the first page
 * (editions/later.ts). A touch tablet's own turns keep NrLeafCurl, and so does a turn made before this file is in; a page
 * pulled by hand (leafPull.ts) is this leaf on both, and a touch tablet fetches it at the first touch.
 * NrLeafTurn makes the page copies and reaches this file through the window, as it does the leaf's clip.
 */
import type { CurlParts } from './NrLeafCurl'
import { plateOutline, spreadClip } from './leafClip'
import { book3dUp } from '../../book3dSeam'

const TURN_MS = 560
const SAMPLES = 40

/** What the reader's own files lend: imported here they would be split out of its first bundle. */
export interface SoftLeafTools { quiet: (copy: HTMLElement) => HTMLElement; copyPrint: (from: HTMLElement, to: HTMLElement) => void; bindingAtRest: (layer: HTMLElement, margin: number) => HTMLCanvasElement | null }

/**
 * A machine that cannot keep up with this leaf turns the simpler one (NrLeafCurl; NrLeafTurn, `judge`): once a turn has
 * been too slow, that turn; from the second, the rest of the session. '1' in the session's storage: simple; '0': never
 * judged (the checks, which must see the leaf they ask for on any machine).
 */
const SIMPLE = 'tinct:nr-simple-leaf'
const chosen = () => { try { return window.sessionStorage.getItem(SIMPLE) } catch { return null } }
let simple = chosen() === '1', slow = 0
export function tooSlow(): boolean {
  if (chosen() === '0') return false
  if (++slow > 1) { simple = true; try { window.sessionStorage.setItem(SIMPLE, '1') } catch { /* for this page, then */ } }
  return true
}
/** A mouse, the two-page spread, and the photographed book under it. */
export function wanted(layer: HTMLElement): boolean {
  return !simple && matchMedia('(hover: hover) and (pointer: fine)').matches
    && layer.closest('.lab')?.getAttribute('data-nr-layout') === 'spread'
    && !!layer.parentElement?.querySelector('.nr-book[data-nr-plate="ready"]')
}

/**
 * Each word of the page is an element of its own, and the time to lay and paint a copy goes by their number: six to ten
 * whole copies of two pages cost 25 to 40 ms at the key press. Giving a paragraph back its running text is light, but moves
 * letters by up to an eighth of a pixel (each word's width is rounded on its own). So the words of a plain paragraph are
 * surveyed where they stand on the live page, as it is copied, and every cut of the leaf is given only the words it
 * shows, each at its very place, and only the highlight strokes it shows: a stroke is a drawing of its own, and ten copies of
 * each on a much marked page took Safari half a second. A paragraph with anything else in it (an initial, small capitals)
 * is copied whole, and there a cut hides the words it does not show: painted on all six, a chapter's first paragraph alone
 * was more print than the page (27 Dec 2026).
 */
type Spot = Pick<Word, 'left' | 'right' | 'top' | 'foot'>
/** Which of the page's note and AI marks a cut of the leaf shows: each is a drawing, and a cut carries only its own. */
const wears = new WeakMap<Element, (mark: HTMLElement) => boolean>()
export const shows = (inner: Element, mark: HTMLElement) => wears.get(inner)?.(mark) ?? true
interface Word { text: string; /** The word as marked, or a stroke, where it is more than its text. */ el: HTMLElement | null; stroke: boolean; w: number; x: number; y: number; h: number; /** Its box on the page. */ left: number; top: number; right: number; foot: number }
/** A page's paragraphs, and the ink of its plain words (Dark gives each word its own, not its paragraph's). */
const surveys = new WeakMap<HTMLElement, ({ height: number; words: Word[] } | null)[]>(), inks = new WeakMap<HTMLElement, string>()
/** Of the paragraphs copied whole: where each thing in them stands on the page. */
const wholes = new WeakMap<HTMLElement, Map<number, Spot[][]>>()
export function survey(leaf: HTMLElement, column: HTMLElement, page: DOMRect, quiet: SoftLeafTools['quiet']) {
  const range = document.createRange(), plainWord = column.querySelector('.lab-hearing-line > [class="lab-hearing-word"]')
  if (plainWord) inks.set(leaf, getComputedStyle(plainWord).color)
  const whole = new Map<number, Spot[][]>()
  wholes.set(leaf, whole)
  const plain = (line: HTMLElement, index: number) => {
    const inside = [...line.children] as HTMLElement[], box = line.getBoundingClientRect()
    if (!box.width || Math.abs(box.width - line.offsetWidth) > .6) return null
    // Beside a chapter's initial the first word stands without its letter, by a rule for the paragraph as a whole.
    if (index === 0 && column.querySelector('.nr-initial, .nr-initial-gap')) return null
    if (inside.some(el => !el.hidden && (el.style.length > 0 || !(el.classList.contains('lab-hearing-word') || el.hasAttribute('data-nr-ai'))) && !el.classList.contains('lab-highlight-stroke'))) return null
    // Anything printed outside the words (a dash between two of them) would be lost.
    if ([...line.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())) return null
    const words: Word[] = []
    const put = (text: string, r: DOMRect, el: HTMLElement | null = null, stroke = false) => words.push({ text, el, stroke, w: r.width, x: r.left - box.left, y: r.top - box.top, h: r.height, left: r.left - page.left, top: r.top - page.top, right: r.right - page.left, foot: r.bottom - page.top })
    for (const el of inside) {
      if (el.hidden) continue
      if (el.classList.contains('lab-highlight-stroke')) { put('', el.getBoundingClientRect(), quiet(el.cloneNode(true) as HTMLElement), true); continue }
      const plain = el.className === 'lab-hearing-word' && el.childElementCount === 0 && !el.hasAttribute('data-nr-ai')
      const marked = (text?: string) => {
        if (plain) return null
        const copy = quiet(el.cloneNode(text === undefined) as HTMLElement)
        if (text !== undefined) copy.textContent = text
        return copy
      }
      const parts = el.getClientRects()
      if (parts.length === 0) continue
      const node = el.firstChild as Text | null
      if (parts.length === 1) { put(el.textContent ?? '', parts[0], marked()); continue }
      // A word broken over two lines. The browser's hyphen is not in the text.
      if (parts.length > 2 || node?.nodeType !== Node.TEXT_NODE) return null
      let at = 1
      for (; at < node.data.length; at++) { range.setStart(node, at); range.setEnd(node, at + 1); const boxes = range.getClientRects(); if ((boxes[boxes.length - 1]?.top ?? 0) > parts[0].top + 4) break }
      const lead = node.data.slice(0, at)
      const first = /[-\u2010\u2014\u2013]$/.test(lead) ? lead : lead.replace(/\u00ad$/, '') + '\u2010', rest = node.data.slice(at)
      put(first, parts[0], marked(first))
      put(rest, parts[1], marked(rest))
    }
    return { height: box.height, words }
  }
  surveys.set(leaf, [...column.querySelectorAll<HTMLElement>('.lab-hearing-line')].map((line, index) => {
    const known = plain(line, index)
    if (!known) whole.set(index, [...line.children].map(el => [...el.getClientRects()].map(r => ({ left: r.left - page.left, right: r.right - page.left, top: r.top - page.top, foot: r.bottom - page.top }))))
    return known
  }))
}
/** The surveyed paragraphs of a copy, emptied and kept at their height, for the cuts to be made from. */
function empty(leaf: HTMLElement) {
  const all = surveys.get(leaf)
  leaf.querySelectorAll<HTMLElement>('.lab-hearing-line').forEach((line, i) => {
    const known = all?.[i]
    if (!known) { line.dataset.labWhole = String(i); return }
    Object.assign(line.style, { position: 'relative', boxSizing: 'border-box', height: `${known.height}px`, color: inks.get(leaf) ?? '' })
    line.dataset.labLine = String(i)
    line.replaceChildren()
  })
}
function lay(word: Word): HTMLElement {
  const el = (word.el?.cloneNode(true) as HTMLElement | undefined) ?? document.createElement('span')
  if (word.stroke) return el
  if (!word.el) el.textContent = word.text
  // A marked space is as wide as the justified line made it.
  el.style.cssText = `position:absolute;left:${word.x}px;top:${word.y}px;line-height:${word.h}px;white-space:pre;text-indent:0${word.el ? '' : ';color:inherit'}${word.el ? `;width:${word.w}px;height:${word.h}px` : ''}`
  return el
}
/** The strokes of the arriving page, measured again a frame after the copy: laid afresh on the cuts that show them. */
let restrokes: ((column: HTMLElement, page: DOMRect) => void) | null = null
export const restroke = (column: HTMLElement, page: DOMRect) => restrokes?.(column, page)
function fill(inner: HTMLElement, leaf: HTMLElement, shown: (word: Spot) => boolean) {
  const all = surveys.get(leaf), whole = wholes.get(leaf)
  for (const line of inner.querySelectorAll<HTMLElement>('[data-lab-whole]')) {
    const spots = whole?.get(Number(line.dataset.labWhole))
    if (spots?.length === line.childElementCount) for (const [i, el] of ([...line.children] as HTMLElement[]).entries()) {
      if (!spots[i].length || spots[i].some(shown)) continue
      if (el.classList.contains('lab-highlight-stroke')) el.remove(); else el.style.visibility = 'hidden'
    }
  }
  if (all) for (const line of inner.querySelectorAll<HTMLElement>('[data-lab-line]')) {
    const words = (all[Number(line.dataset.labLine)]?.words ?? []).filter(shown)
    line.append(...words.map(lay))
  }
}
/** A sheet the leaf was cut from, with all its words again, for the simpler leaf: `column`, where the page now stands final. */
export function whole(leaf: HTMLElement, quiet: SoftLeafTools['quiet'], column?: HTMLElement, page?: DOMRect) {
  const all = surveys.get(leaf)
  if (!all) return
  if (column && page) {
    const now = document.createElement('div')
    survey(now, column, page, quiet)
    const fresh = surveys.get(now)
    surveys.set(leaf, all.map((line, i) => line && (fresh?.[i] ?? line)))
  }
  fill(leaf, leaf, () => true)
}

type Track = [HTMLElement, Keyframe[]]
type Light = { offset: number; opacity: number }

/** The moments of an opacity that a straight line between its neighbours does not give already. A leaf has some forty
 *  such tracks, and a slow machine took as long to read their keyframes as to draw the page. */
function thin(track: Light[]): Keyframe[] {
  const out = [track[0]]
  for (let from = 0; from < track.length - 1;) {
    let to = from + 1
    const straight = (end: number) => {
      const a = track[from], b = track[end]
      for (let k = from + 1; k < end; k++) if (Math.abs(a.opacity + (b.opacity - a.opacity) * (track[k].offset - a.offset) / (b.offset - a.offset) - track[k].opacity) > .004) return false
      return true
    }
    while (to + 1 < track.length && straight(to + 1)) to++
    out.push(track[to]); from = to
  }
  return out.map(({ offset, opacity }) => ({ offset, opacity: +opacity.toFixed(4) }))
}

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
 *  (it barely moves sideways while nearly flat), so it needs little. */
const glide = (t: number, calm: number, lead: number) => { const u = clamp(t, 0, 1) ** lead; return u - calm * Math.sin(2 * Math.PI * u) / (2 * Math.PI) }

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
interface Posed { x: number; y: number; r1: number; /** Above 0 while the front is seen. */ c: number; r2: number }

/** The shares of the fan where the leaf creases, from the spine out; how far behind its free edge the spine's facet runs;
 *  how dark its front and its back go as they stand up. */
const AT = [0, .18, .35, .52, .69, .85], LAG = .23, DARK = [.26, .2]
/** How far past the book's foot the creases meet, in page heights: the nearer, the more the lower corner leads and the
 *  higher the lifted head stands over the book. Where a page is wider than it is high (a low window) they
 *  meet much further down: at the nearer point the lifted head rose up to 24 px over the book. */
const REACH = 1.35
const reachOf = (width: number, height: number) => REACH * height * Math.max(1, width / height) ** 3.8
/** How far the cuts of the leaf reach past their creases, px. */
const LAP = 3

/** Which part of the leaf leads: its lower corner (1, as in every turn no hand makes), its middle (0) or its upper corner (-1). */
export type Grip = 1 | 0 | -1
export const gripAt = (height: number, y: number): Grip => y < height * .36 ? -1 : y > height * .64 ? 1 : 0
/** Held in the middle the creases stand all but upright. */
const pointOf = (width: number, height: number, grip: Grip) => reachOf(width, height) * (grip ? 1 : 7)

/** The creases, from the spine out. The part of the leaf before a crease follows the part past it by `lag`. */
function creasesOf(width: number, height: number, grip: Grip): Crease[] {
  const reach = pointOf(width, height, grip), most = Math.atan(width / reach), head = grip < 0
  return AT.map(share => ({ x: 0, y: head ? -reach : height + reach, dx: (head ? -1 : 1) * Math.sin(share * most), dy: -Math.cos(share * most), lag: LAG * (1 - share / AT[AT.length - 1]) }))
}

/** Every facet as it lies at a moment, seen from above: translate(x, y) rotate(r1) scaleX(c) rotate(r2) about the spine's head. */
function pose(creases: Crease[], t: number): { facets: Posed[]; at: (facet: number, x: number, y: number) => V3 } {
  let turn: M3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], shift: V3 = [0, 0, 0], before = 0
  const all: { turn: M3; shift: V3 }[] = []
  const facets = creases.map((crease, i) => {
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

const motions = new Map<string, { creases: Crease[]; moves: ReturnType<typeof samples> }>()
function motion(width: number, height: number, grip: Grip) {
  const key = [width, height, grip].join(), known = motions.get(key)
  if (known) return known
  if (motions.size > 5) motions.clear()
  const creases = creasesOf(width, height, grip), fresh = { creases, moves: samples(creases) }
  motions.set(key, fresh)
  return fresh
}

/**
 * Where in the turn the leaf's outer edge, at the height it is held, has come this far in from where it lay: a share of
 * the turn for a distance in px. The edge does not cross the book evenly, and a leaf in the hand must stay under it.
 */
export function followEdge(width: number, height: number, y: number): (distance: number) => number {
  const { creases, moves } = motion(width, height, gripAt(height, y))
  let facet = 0
  creases.forEach((crease, i) => { if ((width - crease.x) * -crease.dy + (y - crease.y) * crease.dx >= 0) facet = i })
  const way = moves.list.map(sample => ({ at: sample.offset, distance: width - sample.at(facet, width, y)[0] }))
  return distance => {
    const i = way.findIndex(point => point.distance >= distance)
    if (i < 0) return 1
    if (i === 0) return 0
    const from = way[i - 1], to = way[i]
    return from.at + (to.at - from.at) * (distance - from.distance) / (to.distance - from.distance)
  }
}

/** The keyframes of a leaf depend on the page's size alone: made once for each way it turns, never holding anything of a page. */
const made = new Map<string, Map<string, Keyframe[][]>>()
function keyframesFor(key: string) {
  const known = made.get(key)
  if (known) return known
  if (made.size > 11) made.clear()
  const fresh = new Map<string, Keyframe[][]>()
  made.set(key, fresh)
  return fresh
}

/**
 * The leaf's shadow: its outline as the light throws it on the pages beneath, one soft shape however the leaf bends.
 * Softened live (a CSS blur over the whole spread, afresh in every frame) it cost a machine without a graphics card
 * a third of the turn's frames. The shape goes by the page's size alone, so the whole fall is drawn once, small,
 * while the reader reads: a sheet of pictures, moved past a window the size of the spread.
 * The sheet is laid out small and enlarged by its transform: Safari cuts a layer longer than some 2000 px into tiles, and
 * a strip as long as all the pictures at full size crossed the page with half its shadow missing (filmed, 27 Dec 2026).
 */
interface Shadow { /** From the spine to either side of a picture, and its height, px. */ across: number; down: number; sheet: HTMLImageElement | null; depth: Keyframe[]; steps: Keyframe[] }
const shadows = new Map<string, Shadow>()
/** One after another, in the order asked for; those only a pulled page needs, by themselves. */
let drawing: Promise<void> = Promise.resolve(), drawingPulled: Promise<void> = Promise.resolve()
/** When a page last began to turn, and whether a hand has come to the edge of one. */
let turnedAt = -Infinity, handNear = false
/** The shadows only a pulled page needs are drawn once no page has turned for this long, ms: an ordinary turn pays nothing for them. */
const CALM_MS = 10000
/** Where a picture stands on the sheet, with a cell more on every side: the edge of the window falls between two cells. */
const ACROSS = 6
const spot = (k: number, cols: number, rows: number): Point => [(k % ACROSS) * (2 * cols + 2), Math.floor(k / ACROSS) * (rows + 2)]
function shadowOf(width: number, height: number, d: 1 | -1, grip: Grip): Shadow {
  const key = [width, height, d, grip].join(), known = shadows.get(key)
  if (known) return known
  if (shadows.size > 11) shadows.clear()
  const { creases, moves } = motion(width, height, grip)
  // One pixel of a picture is `cell` px of the page: the shadow is far softer than that. The sheet stays under 2000 px.
  const cell = Math.max(8, height / 96, width / 80), cols = Math.ceil(width / cell), rows = Math.ceil(height / cell)
  const shadow: Shadow = { across: cols * cell, down: rows * cell, sheet: null, depth: [], steps: [] }
  shadows.set(key, shadow)
  const facetAt = (y: number) => { let k = 0; creases.forEach((crease, i) => { if ((width - crease.x) * -crease.dy + (y - crease.y) * crease.dx >= 0) k = i }); return k }
  const headFacet = facetAt(0), footFacet = facetAt(height), edge = width * .975, depth: Light[] = []
  moves.list.forEach((s, k) => {
    const rise = clamp(-(s.at(headFacet, edge, 0)[2] + s.at(footFacet, edge, height)[2]) / 2 / width, 0, 1)
    depth.push({ offset: s.offset, opacity: .34 * Math.min(1, rise * 2.2) ** .7 })
    // Each picture stands from halfway before its moment to halfway after: a move between two of them would show both.
    const [x, y] = spot(k, cols, rows), at = `translate(${n(-(x + 1) * cell)}px, ${n(-(y + 1) * cell)}px) scale(${n(cell, 4)})`
    shadow.steps.push({ offset: Math.max(0, (k - .5) / SAMPLES), transform: at }, { offset: Math.min(1, (k + .5) / SAMPLES), transform: at })
  })
  shadow.depth = thin(depth)
  const draw = () => shadows.get(key) === shadow ? drawShadow(shadow, { width, height, d, cell, cols, rows, creases, list: moves.list, pulled: grip !== 1 }) : undefined
  if (grip === 1) drawing = drawing.then(draw).catch(() => {})
  else drawingPulled = drawingPulled.then(draw).catch(() => {})
  return shadow
}

/** Wait for a moment in which nothing else is asked of the page, and no page turns. */
async function idle(pulled = false) {
  while (pulled && !handNear && performance.now() - turnedAt < CALM_MS) await new Promise(done => setTimeout(done, 250))
  do await new Promise<void>(done => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => done(), { timeout: 400 }); else setTimeout(done, 16) })
  while (document.querySelector('.nr-leaf-layer > *') && await new Promise(done => setTimeout(done, 150, true)))
}

async function drawShadow(shadow: Shadow, { width, height, d, cell, cols, rows, creases, list, pulled }: { width: number; height: number; d: 1 | -1; cell: number; cols: number; rows: number; creases: Crease[]; list: Sample[]; pulled: boolean }) {
  const paper = paperOf(d > 0 ? 'right' : 'left', width, height)
  const cuts = creases.map((crease, i) => {
    const outer = i ? cut(paper, crease, 1, 0) : paper
    return i < creases.length - 1 ? cut(outer, creases[i + 1], -1, 1.5) : outer
  })
  // As a CSS blur of .034 of the page's width, `far` cells of the surroundings counted in.
  const soft = width * .034 / cell, far = Math.ceil(soft * 3), w = 2 * cols + 2 * far, h = rows + 2 * far
  const weights = Array.from({ length: 2 * far + 1 }, (_, i) => Math.exp(-((i - far) ** 2) / (2 * soft * soft))), sum = weights.reduce((a, b) => a + b)
  const strip = document.createElement('canvas')
  Object.assign(strip, { width: ACROSS * (2 * cols + 2), height: Math.ceil(list.length / ACROSS) * (rows + 2) })
  const out = strip.getContext('2d')
  if (!out) return
  for (let k = 0; k < list.length; k++) {
    await idle(pulled)
    const s = list[k]
    const shapes = cuts.map((points, i) => {
      // The lamp stands at the upper left: what is higher throws its shadow further down and to the right.
      const up = -s.at(i, (creases[i].x + (creases[i + 1]?.x ?? width)) / 2, height / 2)[2]
      return points.map(([x, y]): Point => { const at = s.at(i, x, y); return [(d * at[0] + .05 * up) / cell + cols + far, (at[1] + .09 * up) / cell + far] })
    })
    // How much of each cell the leaf covers, by four lines through it. Computed, not drawn and read back from a canvas.
    const drawn = new Float32Array(w * h), across = new Float32Array(w * h), line = new Float32Array(w), picture = out.createImageData(2 * cols + 2, rows + 2)
    for (let row = 0; row < 4 * h; row++) {
      const y = (row + .5) / 4
      line.fill(0)
      for (const points of shapes) {
        const xs: number[] = []
        points.forEach(([x0, y0], i) => { const [x1, y1] = points[(i + 1) % points.length]; if ((y0 <= y) !== (y1 <= y)) xs.push(x0 + (y - y0) / (y1 - y0) * (x1 - x0)) })
        xs.sort((a, b) => a - b)
        for (let j = 0; j + 1 < xs.length; j += 2) for (let x = Math.max(0, Math.floor(xs[j])); x < Math.min(w, xs[j + 1]); x++) line[x] += Math.min(x + 1, xs[j + 1]) - Math.max(x, xs[j])
      }
      for (let x = 0, at = (row >> 2) * w; x < w; x++) drawn[at + x] += Math.min(1, line[x]) / 4
    }
    for (let y = 0; y < h; y++) for (let x = far - 1; x <= w - far; x++) { let v = 0; for (let j = -far; j <= far; j++) v += drawn[y * w + x + j] * weights[j + far]; across[y * w + x] = v / sum }
    for (let y = -1; y <= rows; y++) for (let x = -1; x <= 2 * cols; x++) {
      let v = 0
      for (let j = -far; j <= far; j++) v += (across[(y + far + j) * w + x + far] ?? 0) * weights[j + far]
      picture.data[((y + 1) * (2 * cols + 2) + x + 1) * 4 + 3] = Math.round(255 * v / sum)
    }
    out.putImageData(picture, ...spot(k, cols, rows))
  }
  const blob = await new Promise<Blob | null>(done => strip.toBlob(done))
  if (!blob) return
  const sheet = new Image()
  sheet.src = URL.createObjectURL(blob)
  try { await sheet.decode() } finally { URL.revokeObjectURL(sheet.src) }
  sheet.alt = ''
  Object.assign(sheet.style, { position: 'absolute', left: '0', top: '0', width: `${strip.width}px`, height: `${strip.height}px`, maxWidth: 'none', transformOrigin: '0 0', opacity: '0', willChange: 'transform' })
  shadow.sheet = sheet
}

/** What a turn needs that goes by the page's size alone, made ready while the reader reads: both ways, before the first. */
function ready(width: number, height: number) {
  if (width < 100 || height < 100) return
  if (turnedAt < 0) turnedAt = performance.now()
  for (const grip of [1, -1, 0] as const) for (const d of [1, -1] as const) shadowOf(width, height, d, grip)
}

/** Mounts the still first frame; the motion is returned, to start in a later one (as mountCurl). */
export function mount(layer: HTMLElement, { folding, held, unfolding, forward }: CurlParts, { quiet, copyPrint, bindingAtRest }: SoftLeafTools, grip: Grip = 1): () => Animation[] {
  turnedAt = performance.now()
  layer.style.contain = 'size layout style'
  held.classList.add('is-held')
  const d = forward ? 1 : -1
  const width = parseFloat(folding.style.width), height = parseFloat(folding.style.height), top = parseFloat(folding.style.top)
  const spine = forward ? parseFloat(folding.style.left) : parseFloat(folding.style.left) + width
  const { creases, moves } = motion(width, height, grip)
  const fold = bindingAtRest(layer, Math.round(width * .074))

  const redraws: ((all: ({ words: Word[] } | null)[]) => void)[] = []
  const strokesOf = (all: ({ words: Word[] } | null)[]) => all.map(line => line?.words.filter(word => word.stroke).map(word => [word.x, word.y, word.w].map(v => n(v)).join()).join(' ')).join('|')
  let laid = strokesOf(surveys.get(unfolding) ?? [])
  restrokes = (column, page) => {
    const now = document.createElement('div')
    survey(now, column, page, quiet)
    const all = surveys.get(now) ?? [], print = strokesOf(all)
    if (print === laid) return
    laid = print
    for (const redo of redraws) redo(all)
  }
  const facetOf = (leaf: HTMLElement, i: number, back: boolean) => {
    // Out from the spine is d on the leaf's front and −d on its back, as each page lies when flat.
    const way = back ? -d : d, last = i === creases.length - 1
    let cutout = paperOf(way > 0 ? 'right' : 'left', width, height)
    // Neighbours overlap: seen nearly edge-on the overlap closes up too, and the shadow beneath drew a line along the crease.
    if (i) cutout = cut(cutout, creases[i], 1, LAP)
    if (!last) cutout = cut(cutout, creases[i + 1], -1, LAP)
    if (cutout.length < 3) return null
    const leafLeft = parseFloat(leaf.style.left)
    const xs = cutout.map(p => spine + way * p[0]), ys = cutout.map(p => top + p[1])
    // Whole pixels, so the type is drawn as the resting page draws it.
    const left = Math.floor(Math.min(...xs)), up = Math.floor(Math.min(...ys))
    const facet = box(`nr-leaf nr-strip nr-facet${back ? ' is-arriving' : ''}`, {
      left: `${left}px`, top: `${up}px`, width: `${Math.ceil(Math.max(...xs)) - left}px`, height: `${Math.ceil(Math.max(...ys)) - up}px`,
      transformOrigin: `${spine - left}px ${top - up}px`, opacity: back ? '0' : '1', backfaceVisibility: 'visible',
      clipPath: `polygon(${cutout.map((_, k) => `${n(xs[k] - left)}px ${n(ys[k] - up)}px`).join(',')})`,
    })
    const source = leaf.querySelector<HTMLElement>(':scope > .nr-leaf-inner')!
    const inner = source.cloneNode(true) as HTMLElement
    const page = source.querySelector<HTMLElement>(':scope > .nr-page'), copy = inner.querySelector<HTMLElement>(':scope > .nr-page')
    if (page && copy) copyPrint(page, copy)
    // The backs keep `nr-arriving`: without it the print from behind was drawn once more as the turn began (showThrough.ts).
    copy?.classList.remove('nr-departing')
    // A word is on this cut unless all of it lies past one of its creases.
    const past = (word: Spot, crease: Crease, side: 1 | -1) => [word.left, word.right].every(x => [word.top, word.foot].every(y => {
      const out = way > 0 ? x : width - x
      return side * ((out - crease.x) * -crease.dy + (y - crease.y) * crease.dx) < -6
    }))
    const shown = (word: Spot) => !(i && past(word, creases[i], 1)) && !(!last && past(word, creases[i + 1], -1))
    fill(inner, leaf, shown)
    wears.set(inner, mark => { const x = parseFloat(mark.style.left) - leafLeft, y = parseFloat(mark.style.top) - top; return shown({ left: x - 4, right: x + 44, top: y - 4, foot: y + 44 }) })
    inner.querySelectorAll<HTMLElement>(':scope > .nr-margin-number').forEach(mark => { if (!shows(inner, mark)) mark.remove() })
    if (back) redraws.push(all => {
      for (const line of inner.querySelectorAll<HTMLElement>('[data-lab-line]')) {
        const now = all[Number(line.dataset.labLine)]
        if (!now) continue
        line.querySelectorAll(':scope > .lab-highlight-stroke').forEach(el => el.remove())
        line.append(...now.words.filter(word => word.stroke && shown(word)).map(lay))
      }
    })
    Object.assign(inner.style, { left: `${parseFloat(source.style.left) + leafLeft - left}px`, top: `${parseFloat(source.style.top) + top - up}px` })
    facet.append(inner)
    // The shade between two creases, exact at both: it is a function of the direction from the point they meet in.
    const ax = spine - left + way * creases[i].x, ay = creases[i].y + top - up
    const angle = (k: number) => Math.atan2(Math.abs(creases[Math.min(k, creases.length - 1)].dx), Math.abs(creases[Math.min(k, creases.length - 1)].dy))
    const reach = last ? Math.atan(width / pointOf(width, height, grip)) : angle(i + 1)
    const shade = (outer: boolean) => {
      // Clockwise from up at the point the creases meet in, or from down where it lies above the book. The first tone is held before the crease too: a cone's end
      // and start meet there, and the jump drew a line along it.
      const a0 = angle(i), outward = way > 0 === grip >= 0, turned = grip < 0 ? Math.PI : 0
      const [lo, hi] = outward ? [turned + a0, turned + reach] : [turned - reach, turned - a0], dark = outward !== outer
      const hold = .3, first = `rgba(0,0,0,${dark ? 1 : 0})`
      const background = `conic-gradient(from ${n(lo - hold, 5)}rad at ${n(ax)}px ${n(ay)}px, ${first} 0, ${first} ${hold}rad, rgba(0,0,0,${dark ? 0 : 1}) ${n(hi - lo + hold, 5)}rad)`
      return box('nr-strip-light', { inset: '0', background })
    }
    const near = shade(false), far = shade(true)
    // Type seen almost edge-on closes up to a dark stroke: there the paper catches the light instead.
    const pale = box('nr-strip-light', { inset: '0', background: 'var(--nr-paper)' })
    facet.append(pale, near, far)
    return { i, back, facet, near, far, pale }
  }
  empty(folding); empty(unfolding)
  // From the spine out, so a facet lies over the one inside it.
  const facets = creases.flatMap((_, i) => [facetOf(folding, i, false), facetOf(unfolding, i, true)]).filter(f => !!f)
  // The leaf's own shadow, under the whole leaf, so no bare paper shows below a lifted corner like a second sheet.
  // Drawn a moment later, it waits for the next turn.
  const { across, down, sheet, depth, steps } = shadowOf(width, height, d, grip)
  const shadow = box('nr-cast-shadow', { left: `${spine - across}px`, top: `${top}px`, width: `${2 * across}px`, height: `${down}px`, overflow: 'hidden' }, ...(sheet ? [sheet] : []))
  // The pages and what falls on them keep to the book; the leaf itself is a sheet in the air and is cut by nothing.
  const ground = box('nr-soft-leaf', { inset: '0', clipPath: spreadClip(width, height, spine - width, top) }, held, shadow)
  const air = box('nr-soft-leaf', { inset: '0' }, ...facets.map(f => f.facet), ...(fold ? [fold] : []))
  // Everything is there from the first frame. Drawing the backs a few frames later started a marked page sooner, but
  // Safari could still be drawing them when they came into view: the leaf turned with holes in it.
  layer.append(ground, air)
  folding.remove()

  const last = creases.length - 1, drawn = keyframesFor([width, height, d, grip].join())
  // How dark a facet's paper is: its front greys as it stands up, its back stays bright.
  const dark = (c: number, back: boolean) => DARK[back ? 1 : 0] * (1 - Math.abs(c)) ** .9
  const tracksOf = ({ i, back, facet, near, far, pale }: NonNullable<ReturnType<typeof facetOf>>): Track[] => {
    const known = drawn.get(`${i}${back}`)
    if (known) return [[facet, known[0]], [pale, known[1]], [near, known[2]], [far, known[3]]]
    const { list, flips } = moves
    const show = (s: Sample): string => {
      const f = s.facets[i]
      const [c, r2] = back ? [-f.c, -f.r2] : [f.c, f.r2]
      // Lying flat it is not turned at all: Safari draws the letters of a turned layer a hair off, even turned by nothing.
      if (c > 1 - 1e-9) return `translate(${n(d * f.x)}px, ${n(f.y)}px) rotate(0rad) scaleX(1) rotate(0rad)`
      return `translate(${n(d * f.x)}px, ${n(f.y)}px) rotate(${n(d * f.r1, 5)}rad) scaleX(${n(c, 5)}) rotate(${n(d * r2, 5)}rad)`
    }
    const flip = flips[i].sample, frames: Keyframe[] = [], inner: Light[] = [], outer: Light[] = [], light: Light[] = []
    let turned = false
    for (const s of list) {
      if (!turned && s.offset >= flip.offset) {
        turned = true
        frames.push({ offset: flip.offset, transform: show(flip), opacity: back ? 0 : 1 }, { offset: flip.offset, transform: show(flip), opacity: back ? 1 : 0 })
      }
      frames.push({ offset: s.offset, transform: show(s), opacity: turned === back ? 1 : 0 })
      const c = (k: number) => s.facets[clamp(k, 0, last)].c
      light.push({ offset: s.offset, opacity: .85 * Math.exp(-((c(i) / .09) ** 2)) })
      inner.push({ offset: s.offset, opacity: dark((c(i - 1) + c(i)) / 2, back) })
      outer.push({ offset: s.offset, opacity: dark((c(i) + c(i + 1)) / 2, back) })
    }
    const all = [frames, thin(light), thin(inner), thin(outer)]
    drawn.set(`${i}${back}`, all)
    return [[facet, all[0]], [pale, all[1]], [near, all[2]], [far, all[3]]]
  }
  return () => {
    const tracks: Track[] = facets.flatMap(tracksOf)
    if (fold) tracks.push([fold, [{ opacity: 1, offset: 0 }, { opacity: 0, offset: .3 }, { opacity: 0, offset: .86 }, { opacity: 1, offset: .99 }, { opacity: 1, offset: 1 }]])
    if (sheet) tracks.push([sheet, depth], [sheet, steps])
    // All of it starts in one frame. Safari hands each animation to the compositor with a start of its own: a part set
    // moving later came to stand beside its neighbours, and the screen stood still for 80 ms while it was added.
    return tracks.map(([element, frames]) => element.animate(frames, { duration: TURN_MS, fill: 'both', easing: 'linear' }))
  }
}

// The page's size is known once the book stands (its photograph may come after this file), and changes with the window
// and with a docked chat.
let resized = 0
const measure = (tries = 0) => {
  window.clearTimeout(resized)
  resized = window.setTimeout(() => {
    const layer = document.querySelector<HTMLElement>('.nr-leaf-layer'), page = layer?.parentElement?.querySelector<HTMLElement>(':scope > .nr-book .nr-page.is-right')
    // Under the 3D book this leaf is not the one that turns (book3d/attach.ts): its shadows wait until it is.
    if (!layer || !page || !wanted(layer) || book3dUp()) { if (tries < 20) measure(tries + 1); return }
    const { width, height } = page.getBoundingClientRect()
    void idle().then(() => ready(width, height))
  }, 200)
}
measure()
const book = document.querySelector('.nr-book')
if (book && typeof ResizeObserver === 'function') new ResizeObserver(() => measure()).observe(book)

export type SoftLeaf = { wanted: typeof wanted; survey: typeof survey; shows: typeof shows; restroke: typeof restroke; mount: typeof mount; whole: typeof whole; tooSlow: typeof tooSlow; followEdge: typeof followEdge; gripAt: typeof gripAt; ready: typeof ready; /** A hand is at a page's edge: what a pull needs is drawn now. */ near: () => void; /** The shadows of both turns are drawn (scripts/check-new-reader-soft-leaf.mjs waits for it). */ shaded: () => boolean; /** The 3D book's leaf (book3d/attach.ts): it prints the reader's own pages, and needs no copies of them. */ book3d?: true }
Object.assign(window, { nrSoftLeaf: { wanted, survey, shows, restroke, mount, whole, tooSlow, followEdge, gripAt, ready, near: () => { handNear = true }, shaded: () => { const turns = [...shadows].filter(([key]) => key.endsWith(',1')); return turns.length > 1 && turns.every(([, shadow]) => shadow.sheet) } } satisfies SoftLeaf })
