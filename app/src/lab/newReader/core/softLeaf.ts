/**
 * The desktop's page turn (Anders, 26 Dec 2026: "I like the new page turns"): the whole leaf turns about the spine,
 * bent, its lower outer corner ahead. The paper is a cone: flat facets between creases that fan out from one point on
 * the spine's line below the book. Creases never move in the paper, so each facet is a fixed cut of the page and only
 * its transform changes.
 *
 * It is drawn straight from above, without perspective, as NrLeafCurl is (the page keeps its size, 16 Dec 2026). A
 * tilted flat facet seen from above is translate · rotate · scaleX · rotate, which browsers move between two samples
 * part by part, without 3D. Everything animated is a transform or an opacity.
 *
 * Only a mouse's two-page spread turns this way, and only there is this file fetched, after the first page
 * (editions/later.ts). A touch tablet keeps NrLeafCurl, and so does a turn made before this file is in.
 * NrLeafTurn makes the page copies and reaches this file through the window, as it does the leaf's clip.
 */
import type { CurlParts } from './NrLeafCurl'
import { plateOutline, spreadClip } from './leafClip'

const TURN_MS = 560
const SAMPLES = 40

/** What the reader's own files lend: imported here they would be split out of its first bundle. */
export interface SoftLeafTools { quiet: (copy: HTMLElement) => HTMLElement; copyPrint: (from: HTMLElement, to: HTMLElement) => void; bindingAtRest: (layer: HTMLElement, margin: number) => HTMLCanvasElement | null }

/** A mouse, the two-page spread, and the photographed book under it. */
export function wanted(layer: HTMLElement): boolean {
  return matchMedia('(hover: hover) and (pointer: fine)').matches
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
 * is copied whole.
 */
type Spot = Pick<Word, 'left' | 'right' | 'top' | 'foot'>
/** Which of the page's note and AI marks a cut of the leaf shows: each is a drawing, and a cut carries only its own. */
const wears = new WeakMap<Element, (mark: HTMLElement) => boolean>()
export const shows = (inner: Element, mark: HTMLElement) => wears.get(inner)?.(mark) ?? true
interface Word { text: string; /** The word as marked, or a stroke, where it is more than its text. */ el: HTMLElement | null; stroke: boolean; w: number; x: number; y: number; h: number; /** Its box on the page. */ left: number; top: number; right: number; foot: number }
/** A page's paragraphs, and the ink of its plain words (Dark gives each word its own, not its paragraph's). */
const surveys = new WeakMap<HTMLElement, ({ height: number; words: Word[] } | null)[]>(), inks = new WeakMap<HTMLElement, string>()
export function survey(leaf: HTMLElement, column: HTMLElement, page: DOMRect, quiet: SoftLeafTools['quiet']) {
  const range = document.createRange(), plainWord = column.querySelector('.lab-hearing-line > [class="lab-hearing-word"]')
  if (plainWord) inks.set(leaf, getComputedStyle(plainWord).color)
  surveys.set(leaf, [...column.querySelectorAll<HTMLElement>('.lab-hearing-line')].map((line, index) => {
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
  }))
}
/** The surveyed paragraphs of a copy, emptied and kept at their height, for the cuts to be made from. */
function empty(leaf: HTMLElement) {
  const all = surveys.get(leaf)
  leaf.querySelectorAll<HTMLElement>('.lab-hearing-line').forEach((line, i) => {
    const known = all?.[i]
    if (!known) return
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
function fill(inner: HTMLElement, leaf: HTMLElement, shown: (word: Word) => boolean) {
  const all = surveys.get(leaf)
  if (all) for (const line of inner.querySelectorAll<HTMLElement>('[data-lab-line]')) {
    const words = all[Number(line.dataset.labLine)]!.words.filter(shown)
    line.append(...words.map(lay))
  }
}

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
 *  higher the lifted head stands over the book. */
const REACH = 1.35
/** How far the cuts of the leaf reach past their creases, px. */
const LAP = 3

/** The creases, from the spine out. The part of the leaf before a crease follows the part past it by `lag`. */
function creasesOf(width: number, height: number): Crease[] {
  const reach = height * REACH, most = Math.atan(width / reach)
  return AT.map(share => ({ x: 0, y: height + reach, dx: Math.sin(share * most), dy: -Math.cos(share * most), lag: LAG * (1 - share / AT[AT.length - 1]) }))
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

let kept: { key: string; creases: Crease[]; moves: ReturnType<typeof samples> } | null = null
function motion(width: number, height: number) {
  const key = `${width}x${height}`
  if (kept?.key !== key) { const creases = creasesOf(width, height); kept = { key, creases, moves: samples(creases) } }
  return kept
}

/** The keyframes of a leaf depend on the page's size alone: made once for each way it turns, never holding anything of a page. */
const made = new Map<string, Map<string, Keyframe[][]>>()
function keyframesFor(key: string) {
  const known = made.get(key)
  if (known) return known
  if (made.size > 7) made.clear()
  const fresh = new Map<string, Keyframe[][]>()
  made.set(key, fresh)
  return fresh
}

/** Mounts the still first frame; the motion is returned, to start in a later one (as mountCurl). */
export function mount(layer: HTMLElement, { folding, held, unfolding, forward }: CurlParts, { quiet, copyPrint, bindingAtRest }: SoftLeafTools): () => Animation[] {
  layer.style.contain = 'size layout style'
  held.classList.add('is-held')
  const d = forward ? 1 : -1
  const width = parseFloat(folding.style.width), height = parseFloat(folding.style.height), top = parseFloat(folding.style.top)
  const spine = forward ? parseFloat(folding.style.left) : parseFloat(folding.style.left) + width
  const { creases, moves } = motion(width, height)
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
    const angle = (k: number) => Math.atan2(creases[Math.min(k, creases.length - 1)].dx, Math.abs(creases[Math.min(k, creases.length - 1)].dy))
    const reach = last ? Math.atan(width / (height * REACH)) : angle(i + 1)
    const shade = (outer: boolean) => {
      // Clockwise from up at the point the creases meet in. The first tone is held before the crease too: a cone's end
      // and start meet there, and the jump drew a line along it.
      const a0 = angle(i), [lo, hi] = way > 0 ? [a0, reach] : [-reach, -a0], dark = way > 0 !== outer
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
  // The leaf's own shadow: its outline as the light throws it on the pages beneath, one soft shape however the leaf bends.
  // It lies under the whole leaf, so no bare paper shows below a lifted corner like a second sheet.
  const cast = creases.map((_, i) => {
    let cutout = paperOf(d > 0 ? 'right' : 'left', width, height)
    if (i) cutout = cut(cutout, creases[i], 1, 0)
    if (i < creases.length - 1) cutout = cut(cutout, creases[i + 1], -1, 1.5)
    return box('nr-cast', { left: `${spine}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, marginLeft: d > 0 ? '0' : `${-width}px`, transformOrigin: d > 0 ? '0 0' : '100% 0',
      background: '#000', clipPath: `polygon(${cutout.map(([x, y]) => `${n(d > 0 ? x : width - x)}px ${n(y)}px`).join(',')})` })
  })
  const shadow = box('nr-cast-shadow', { inset: '0', opacity: '0', filter: `blur(${Math.round(width * .034)}px)` }, ...cast)
  // The pages and what falls on them keep to the book; the leaf itself is a sheet in the air and is cut by nothing.
  const ground = box('nr-soft-leaf', { inset: '0', clipPath: spreadClip(width, height) }, held, shadow)
  const air = box('nr-soft-leaf', { inset: '0' }, ...facets.map(f => f.facet), ...(fold ? [fold] : []))
  // Everything is there from the first frame. Drawing the backs a few frames later started a marked page sooner, but
  // Safari could still be drawing them when they came into view: the leaf turned with holes in it.
  layer.append(ground, air)

  const last = creases.length - 1, drawn = keyframesFor([width, height, d].join())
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
    const flip = flips[i].sample, frames: Keyframe[] = [], inner: Keyframe[] = [], outer: Keyframe[] = [], light: Keyframe[] = []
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
    drawn.set(`${i}${back}`, [frames, light, inner, outer])
    return [[facet, frames], [pale, light], [near, inner], [far, outer]]
  }
  return () => {
    const tracks: Track[] = facets.flatMap(tracksOf)
    const facetAt = (y: number) => { let k = 0; creases.forEach((crease, i) => { if ((width - crease.x) * -crease.dy + (y - crease.y) * crease.dx >= 0) k = i }); return k }
    const headFacet = facetAt(0), footFacet = facetAt(height), edge = width * .975, depth: Keyframe[] = [], falls: Keyframe[][] = cast.map(() => [])
    for (const s of moves.list) {
      const a = s.at(headFacet, edge, 0), b = s.at(footFacet, edge, height)
      const rise = clamp(-(a[2] + b[2]) / 2 / width, 0, 1)
      depth.push({ offset: s.offset, opacity: .34 * Math.min(1, rise * 2.2) ** .7 })
      // The lamp stands at the upper left: what is higher throws its shadow further down and to the right.
      // It folds by the leaf's own steps (show): a bare matrix through edge-on is spun round by the browser between two
      // samples, and a stray band of shadow shot over the page.
      cast.forEach((_, i) => {
        const f = s.facets[i], up = -s.at(i, (creases[i].x + (creases[i + 1]?.x ?? width)) / 2, height / 2)[2]
        falls[i].push({ offset: s.offset, transform: `translate(${n(d * f.x + .05 * up)}px, ${n(f.y + .09 * up)}px) rotate(${n(d * f.r1, 5)}rad) scaleX(${n(f.c, 5)}) rotate(${n(d * f.r2, 5)}rad)` })
      })
    }
    if (fold) tracks.push([fold, [{ opacity: 1, offset: 0 }, { opacity: 0, offset: .3 }, { opacity: 0, offset: .86 }, { opacity: 1, offset: .99 }, { opacity: 1, offset: 1 }]])
    tracks.push([shadow, depth], ...cast.map((el, i): Track => [el, falls[i]]))
    // All of it starts in one frame. Safari hands each animation to the compositor with a start of its own: a part set
    // moving later came to stand beside its neighbours, and the screen stood still for 80 ms while it was added.
    return tracks.map(([element, frames]) => element.animate(frames, { duration: TURN_MS, fill: 'both', easing: 'linear' }))
  }
}

export type SoftLeaf = { wanted: typeof wanted; survey: typeof survey; shows: typeof shows; restroke: typeof restroke; mount: typeof mount }
Object.assign(window, { nrSoftLeaf: { wanted, survey, shows, restroke, mount } satisfies SoftLeaf })
