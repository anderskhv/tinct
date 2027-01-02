/**
 * Puts the 3D book (stage.ts) under the reader's Book mode in place of the photographed one. The reader itself is not
 * changed: its pages are laid out, turned, marked, read aloud and saved by the same code, on the same elements. Here
 *
 *  - each page's print is read off the reader's page and drawn on the book's (print.ts); the page's own words stay, unseen;
 *  - those words are laid where the leaning page is seen, so a selection, a card, a note and the voice land on the print;
 *  - the leaf NrLeafTurn turns or holds in the hand is the book's own: it asks for one through `window.nrSoftLeaf`, as it
 *    does the flat one (core/softLeaf.ts), and decides everything about the turn as before;
 *  - two fingers zoom in on the book, or tilt it;
 *  - where the pointer comes to a page's outer edge or the table beside it, that edge lifts, and a click there turns it.
 *
 * In Scroll the reader's own sheet stays, words and all; the table, the light on the paper and its shadow are drawn under it.
 *
 * Any other layout, e-ink, or a machine without WebGL has the reader as it was.
 */
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace, type Texture } from 'three'
import type { SoftLeaf } from '../core/softLeaf'
import type { CurlParts } from '../core/NrLeafCurl'
import { leatherFor } from './leather'
import { leatherCoverForBook } from '../realism/covers'
import { drawCover } from '../delight/cover'
import { marbleMade } from '../delight/edges'
import type { ReaderOpening, ReaderOpeningOptions } from '../delight/readerOpening'
import { coverArtSrc } from '../../../../public/lab/book-cover.js'
import { book3dForced, book3dGivesUp, book3dStands, setBook3dCaughtUp, setFlatPage, setLeafFirst } from '../../book3dSeam'
import { inkReady, paintPage, type PageBox, type Sign } from './print'
import { printKey } from './printKey'
import { book3dDark, book3dSettings, onBook3d, setBook3d, tableOf } from './book3dSettings'
import { thickness } from './shape'
import { paneTakesBook3d } from './pane'
import { createStage, MAX_ZOOM, TILT, TURN, type Stage } from './stage'
const leatherGrain = new URL('../realism/leather-grain.webp', import.meta.url).href
import { makePaper, paperSheet, paperTile } from './paper'
import './book3d.css'

/** Every leaf's time, whatever asks for it (NrLeafTurn's own clock is the flat leaf's). */
const TURN_MS = 700
/**
 * What the book has done, for the checks (scripts/check-new-reader-book3d-speed.mjs) and for a trace: pages printed,
 * prints held back until their ink was decoded, ink that came in after a print, prints for a font that came.
 */
const counts = { prints: 0, leafPrints: 0, held: 0, late: 0, fonts: 0, shownUnfinished: 0, ahead: 0, aheadPrints: 0, first: 0, firstLost: 0, resizes: 0 }
/** The last faces shown, each side's leaf number and whether it was printed whole (check-new-reader-book3d-speed.mjs). */
const faces: [number, number, number, boolean][] = []
type Side = 0 | 1
/** A leaf leaves the page and lies again, and the reader's page has turned under one that went first: marked on the page's own timeline, for a trace and for the checks (check-new-reader-book3d-main-thread.mjs). Only the last of each is kept. */
const mark = (name: 'nr-b3-leaf-up' | 'nr-b3-leaf-down' | 'nr-b3-page-turned') => { try { performance.clearMarks(name); performance.mark(name) } catch { /* not told */ } }
const NAMES = ['left', 'right'] as const
interface Picture { canvas: HTMLCanvasElement; texture: CanvasTexture; print: string; k: number; at: number; again: (() => void) | null; /** Each print's number: what a drawing that comes in late was asked for. */ gen: number; lateAsked: number; missing: number }

const reduced = matchMedia('(prefers-reduced-motion: reduce)'), calm = () => reduced.matches
let root: HTMLElement | null = null, canvas: HTMLCanvasElement | null = null, stage: Stage | null = null, on = false, dead = false
let fitButton: HTMLButtonElement | null = null, rolled = false
const wrapOf = () => root?.querySelector<HTMLElement>('.lab-page-wrap:is([data-nr-surface="spread"], [data-nr-surface="compare"])') ?? null
const layerOf = () => wrapOf()?.querySelector<HTMLElement>(':scope > .nr-leaf-layer') ?? null
const pageOf = (sd: Side) => wrapOf()?.querySelector<HTMLElement>(`:scope > .nr-book > .nr-page.is-${NAMES[sd]}`) ?? null

// ---- The page lying flat, and as it is seen ---------------------------------------------------------------------------
let placed: { el: HTMLElement; sd: Side; x: number; y: number }[] = [], boxes: [PageBox, PageBox] | null = null, flat = 0
const seen = new Map<HTMLElement, string>()
function flatly<T>(measure: () => T): T {
  if (!flat++) for (const { el } of placed) el.style.transform = ''
  try { return measure() } finally { if (!--flat) lay() }
}
const lay = () => { if (flat || !on) return; for (const { el } of placed) el.style.transform = seen.get(el) ?? '' }
/** Flat until the code now running is done. */
let resting = false
function flatForNow() {
  if (!on || resting) return
  resting = true
  if (!flat++) for (const { el } of placed) el.style.transform = ''
  queueMicrotask(() => { resting = false; if (!--flat) lay() })
}
/** In Compare the two versions' paragraphs stand in one grid, their columns being no boxes: then each paragraph is laid on its page. */
const blocks = (el: HTMLElement): HTMLElement[] => root!.dataset.nrLayout === 'compare' && getComputedStyle(el).display === 'contents' ? ([...el.children] as HTMLElement[]).flatMap(blocks) : [el]
/** What of the reader's page lies on which leaf, and where on it. */
function survey() {
  const wrap = wrapOf(), pages = [pageOf(0), pageOf(1)]
  if (!wrap || !pages[0] || !pages[1]) return false
  for (const { el } of placed) el.style.transform = ''
  const at = pages.map(page => page!.getBoundingClientRect())
  if (at.some(box => box.width < 80 || box.height < 80)) return false
  const title = titleUp() ? root!.querySelector<HTMLElement>('.nr-front.is-landing .nr-front-title') : null
  boxes = at.map(({ left, top, width, height }) => ({ left, top, width, height })) as [PageBox, PageBox]
  const middle = at[1].left
  const others = [...wrap.querySelectorAll<HTMLElement>(':scope > .lab-passage > .lab-book-columns > *, :scope > .lab-passage.is-compare > .lab-passage-header > *, :scope > :is(.nr-half-title, .nr-part-title, .nr-end-page, .nr-end-leaf)')].filter(el => !atEnd() || !el.closest('.lab-passage')).flatMap(blocks)
  placed = (title ? [title] : [...pages as HTMLElement[], ...others]).flatMap(el => {
    const box = el.getBoundingClientRect()
    if (!box.width) return []
    el.style.transformOrigin = '0 0'
    return [{ el, sd: (title ? 1 : box.left + box.width / 2 < middle ? 0 : 1) as Side, x: box.left, y: box.top }]
  })
  return true
}
function look() {
  if (!stage || !boxes) return
  const views = glasses = [stage.glass(0, boxes[0]), stage.glass(1, boxes[1])]
  seen.clear()
  for (const { el, sd, x, y } of placed) seen.set(el, matrixFor(views[sd], x, y, x - boxes[sd].left, y - boxes[sd].top))
  lay(); lieDown()
  root!.style.setProperty('--nr-b3-zoom', (1 + (stage.zoom - 1) * .85).toFixed(3))
  if (fitButton) fitButton.hidden = stage.zoom < 1.03
  root!.toggleAttribute('data-nr-b3-near', stage.zoom >= 1.03)
  window.clearTimeout(movedTimer)
  movedTimer = window.setTimeout(tellMoved, 60)
}
/**
 * A card lies on the page beside the words it belongs to, a slip of paper on paper: when the book is tilted or turned it goes
 * with the page, in the same frame and by the very same view, about the spot of the page its point is on. As the book
 * always lies it is flat as ever, its letters sharp.
 */
const pins = new WeakMap<HTMLElement, { X: number; Y: number; sd: Side }>()
function lieDown() {
  const leans = on && !!stage?.leans, home_ = new Map<Element, DOMRect>()
  let rest: number[][] | null = null
  for (const card of root!.querySelectorAll<HTMLElement>('.nr-card:is(.is-page, .is-spread, .nr-chooser), [data-testid="nr-selection-bar"]')) {
    if (!on || !card.offsetWidth) { if (card.dataset.nrB3Lies !== undefined) { delete card.dataset.nrB3Lies; card.style.removeProperty('--nr-b3-lies') } continue }
    const parent = card.offsetParent, fixed = getComputedStyle(card).position === 'fixed'
    if (parent && !fixed && !home_.has(parent)) home_.set(parent, parent.getBoundingClientRect())
    const home = fixed || !parent ? null : home_.get(parent)!, x = card.offsetLeft + (home?.left ?? 0), y = card.offsetTop + (home?.top ?? 0)
    // A note's card hangs by its pointer's tip on the note's icon (NrNoteCard: its transform origin), not by the arrow's
    // foot, which stops short of the icon and is held off the card's corners (item 8): the card turns about the icon.
    const tip = tipOf(card)
    const u = tip ? tip[0] : Math.min(card.offsetWidth, Math.max(0, parseFloat(card.style.getPropertyValue('--nr-arrow-x')) || card.offsetWidth / 2)), v = tip ? tip[1] : card.matches('.is-above, [data-side="above"]') ? card.offsetHeight : 0
    const sd: Side = x + u < innerWidth / 2 ? 0 : 1
    if (!glasses[sd]) continue
    let [X, Y] = onPage(glasses[sd], x + u, y + v)
    // Where the print has the icon (signsOf), so that the icon drawn, the one pressed and the tip are one spot.
    const icon = tip ? iconSpot(card, sd, X, Y) : null
    if (icon) [X, Y] = icon
    const was = pins.get(card)
    // Placed again beside its words where they are now seen, it is still at the same spot of the page.
    const pin = leans && was && Math.hypot(was.X - X, was.Y - Y) < 60 ? was : { X, Y, sd }
    pins.set(card, pin)
    if (!leans) { if (card.dataset.nrB3Lies !== undefined) { delete card.dataset.nrB3Lies; card.style.removeProperty('--nr-b3-lies') } continue }
    rest ??= [stage!.glassAtRest(0, boxes![0]), stage!.glassAtRest(1, boxes![1])]
    const flat_ = plane(rest[pin.sd]), W = flat_[6] * pin.X + flat_[7] * pin.Y + flat_[8], bx = (flat_[0] * pin.X + flat_[1] * pin.Y + flat_[2]) / W - u, by = (flat_[3] * pin.X + flat_[4] * pin.Y + flat_[5]) / W - v
    const m = times([1, 0, -x, 0, 1, -y, 0, 0, 1], times(plane(glasses[pin.sd]), times(inverse(flat_), [1, 0, bx, 0, 1, by, 0, 0, 1]))).map((n, _i, all) => n / all[8])
    card.style.setProperty('--nr-b3-lies', `matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, 1].map(n => +n.toFixed(8)).join()})`); card.dataset.nrB3Lies = ''
  }
}
/** The tip of a note card's pointer, in the card's own pixels: its transform origin (NrNoteCard), or none. */
function tipOf(card: HTMLElement): [number, number] | null {
  if (!card.matches('.nr-note-card')) return null
  const m = card.style.transformOrigin.match(/^(-?[\d.]+)px (?:(-?[\d.]+)px|calc\(100% \+ (-?[\d.]+)px\))$/)
  if (!m) return null
  return [Number(m[1]), m[2] !== undefined ? Number(m[2]) : card.offsetHeight + Number(m[3])]
}
/** The page spot the print gives the note's icon nearest (X, Y) on this side, if one is within reach. */
function iconSpot(card: HTMLElement, sd: Side, X: number, Y: number): [number, number] | null {
  const id = card.dataset.anchor
  if (!id) return null
  let best: [number, number] | null = null, near = 40
  for (const el of document.querySelectorAll<HTMLElement>(`.nr-margin-numbers > .nr-margin-number[data-kind="note"][data-anchor="${CSS.escape(id)}"].is-${NAMES[sd]}`)) {
    const spot = spots.get(`${el.dataset.anchor}:${el.dataset.part}`)
    if (!spot) continue
    const d = Math.hypot(spot.x - X, spot.y - Y)
    if (d < near) { near = d; best = [spot.x, spot.y] }
  }
  return best
}
/** A view as a plane's own matrix, row by row. */
const plane = (m: number[]) => [m[0], m[4], m[12], m[1], m[5], m[13], m[3], m[7], m[15]]
const times = (a: number[], b: number[]) => a.map((_, i) => { const r = i - i % 3, c = i % 3; return a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6] })
const inverse = ([a, b, c, d, e, f, g, h, i]: number[]) => { const q = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g); return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d].map(n => n / q) }
let movedTimer = 0, glasses: number[][] = []
/** The words are seen elsewhere now: what stands beside them looks again. */
function tellMoved() {
  window.dispatchEvent(new Event('nr-book-moved'))
  wrapOf()?.dispatchEvent(new Event('scroll', { bubbles: false }))
}
/** `view` maps the page's pixels to the window's; the element is at (x, y) in the window and (px, py) on the page. */
function matrixFor(view: number[], x: number, y: number, px: number, py: number) {
  const m = view.slice()
  for (let r = 0; r < 4; r++) m[12 + r] += m[r] * px + m[4 + r] * py
  for (let c = 0; c < 4; c++) { m[c * 4] -= x * m[c * 4 + 3]; m[c * 4 + 1] -= y * m[c * 4 + 3] }
  const w = m[15]
  for (let i = 0; i < 16; i++) m[i] = i % 4 === 2 || (i >= 8 && i < 12) ? (i === 10 ? 1 : 0) : m[i] / w
  return `matrix3d(${m.map(v => +v.toFixed(9)).join()})`
}

// ---- Pictures of pages ------------------------------------------------------------------------------------------------
const pictures: Picture[] = []
/** The pictures leaves in the air are using, and how many of them use each: two leaves share the page between them. */
const uses = new Map<Texture, number>()
const flying = { has: (t: Texture) => uses.has(t), add: (t: Texture) => uses.set(t, (uses.get(t) ?? 0) + 1), delete: (t: Texture) => { const n = (uses.get(t) ?? 1) - 1; if (n > 0) uses.set(t, n); else uses.delete(t) }, clear: () => uses.clear() }
let clock = 0
/** A canvas no longer needed gives its room back at once: Safari counts every one of them, and would only let go of it later. */
const empty = (c?: HTMLCanvasElement | null) => { if (c) c.width = c.height = 0 }
const drop = (t?: CanvasTexture | null) => { if (t) { t.dispose(); empty(t.image as HTMLCanvasElement) } }
const ofTexture = (t: Texture) => pictures.find(p => p.texture === t)
/**
 * Safari (WebKit) drew a page about twice its size, its top left corner only, for seconds after a turn (item 23): a
 * pooled canvas drawn again was read, for the texture and for drawImage alike, as a part of itself scaled by its print's
 * own scale, though every stroke had gone on it at the right place. There a print always goes on a canvas of its own,
 * and the texture is made again for it; elsewhere the canvas is drawn again and its texture made again only when its
 * size changes.
 */
const WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent)
function fresh(p: Picture) {
  if (!WEBKIT || (p.canvas.width <= 4 && p.canvas.height <= 4)) return
  const old = p.canvas; p.canvas = document.createElement('canvas'); p.texture.image = p.canvas; p.texture.dispose(); empty(old)
}
const used = (p: Picture) => ahead.some(a => a.under === p || a.back === p) || flying.has(p.texture) || stage!.showing(0) === p.texture || stage!.showing(1) === p.texture || stage!.was(0) === p.texture || stage!.was(1) === p.texture
// ---- Pages ahead ----------------------------------------------------------------------------------------------------------
/**
 * The spreads beside the one that lies, printed in idle time (Anders, 1 Jan 2027: turned quickly, the new pages showed
 * plain paper until their prints came; Folio's never do). NrLeafTurn lays the spread beside as the reader would, deaf
 * (window.nrBesidePages, leafLift.ts besidePages); each of its two pages is printed here, the way the reader last went, and
 * kept until a leaf goes that way. A leaf takes them only if the pages it turns to are the ones printed (aheadFor).
 */
type Ahead = { dir: 1 | -1; under: Picture; back: Picture; texts: [string, string]; k: number; /** What it was printed beside (aheadFrom). */ from: string }
let ahead: Ahead[] = [], aheadAsked = 0
/** The pointer is down on the page's words; what it held back from printing (pictureOf, paint's `again`). */
let pressing = false, printAfterPress = false
const pressedAgain = new Set<Picture>()
const squash = (text: string) => text.replace(/\s+/g, '')
/** The copy's words hold the live page's (its middle: a folio or running head may be written otherwise). */
const shows = (copy: string, live: string) => { const w = squash(live); if (w.length < 24) return false; const at = w.length >> 2; return copy.includes(w.slice(at, at + 60)) }
function aheadFor(dir: 1 | -1, underText: string, backText: string): Ahead | null {
  const i = ahead.findIndex(a => a.dir === dir)
  if (i < 0) return null
  const [a] = ahead.splice(i, 1)
  ahead = []
  if (root!.hasAttribute('data-nr-chat-dock')) return null
  return a.from.endsWith(`|${token('--nr-paper')}|${night()}`) && Math.abs(a.k - scale()) < 0.01 && shows(a.texts[0], underText) && shows(a.texts[1], backText) ? a : null
}
/** What a spread printed ahead was printed beside, and as: another spread, paper, size or theme since, and it is not that spread's. */
const aheadFrom = () => `${standsAs()}|${token('--nr-paper')}|${night()}`
/**
 * Only the way the reader last went, and only at rest: never while a leaf is in the air or a selection is drawn, and one
 * page in each idle moment (review, 1 Jan 2027: called as a leaf was taken up, both pages were printed in one task in
 * the middle of its turn). Asked again whenever the pages lie (refresh): what is there and still right is kept.
 */
function lookAhead() {
  if (looking === aheadAsked) return // it is looking already, and sees what is there when it next looks
  const ask = looking = aheadAsked
  const idle = () => new Promise<void>(then => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => then(), { timeout: 250 }); else window.setTimeout(then, 40) })
  const wait = (ms: number) => new Promise<void>(then => { window.setTimeout(then, ms) })
  // Not with the chat docked: there each spread is fitted to its own size (--nr-scale), and a print made beside this one would be the next one's at the wrong size.
  const atRest = () => active() && !!boxes && !resized && !pressing && !turning() && !opening && !stage!.shut && performance.now() - turnAsked > 300 && !root!.hasAttribute('data-nr-chat-dock')
  const mine = () => ask === aheadAsked && on && !!stage
  /** A still moment with the book at rest: false when the book is no longer this one. */
  const still = async () => { for (;;) { await idle(); if (!mine()) return false; if (atRest()) return true; await wait(150) } }
  const look = async () => {
    for (let tries = 0; tries < 4; tries++) {
      if (!await still()) return
      const dir = forwardFirst ? 1 : -1, k = scale(), from = aheadFrom(), have = ahead.find(a => a.dir === dir)
      if (have && have.from === from && Math.abs(have.k - k) < 0.01) return
      ahead = []
      const make = (window as { nrBesidePages?: (direction: 1 | -1) => [HTMLElement, HTMLElement] | null }).nrBesidePages
      const layer = wrapOf()?.querySelector<HTMLElement>(':scope > .nr-leaf-layer')
      let pages: [HTMLElement, HTMLElement] | null = null
      try { pages = layer && make ? make(dir) : null } catch { pages = null }
      if (!pages || !layer) { await wait(make ? 500 : 700); continue } // the reader's pull is not in yet, the spread beside not laid out, or there is none
      const foldSide: Side = dir > 0 ? 1 : 0, heldSide: Side = dir > 0 ? 0 : 1
      const same = () => aheadFrom() === from && Math.abs(scale() - k) < 0.01 && layer.isConnected
      const print = (p: Picture, copy: HTMLElement, sd: Side) => {
        layer.append(copy)
        try { const { width, height } = boxes![sd], at = copy.getBoundingClientRect(); counts.aheadPrints++; return paint(p, [copy], { left: at.left, top: at.top, width, height }, k, '', [], true) } finally { copy.remove() }
      }
      // One page in each still moment. A picture of the page's that has not come yet (a copy's are asked for anew) is
      // waited for, and its page printed once more.
      const under = free(), held: Ahead = { dir, under, back: under, texts: ['', ''], k, from: '' } // theirs while they are printed: not a spread to turn to yet
      ahead.push(held); held.back = free()
      let whole = true
      for (const [p, copy, sd] of [[held.under, pages[0], foldSide], [held.back, pages[1], heldSide]] as const) {
        if (!await still() || !same() || !ahead.includes(held)) { whole = false; break }
        // Its highlights' strokes are decoded first, here in idle time: the print has them, and the page is not printed
        // again when they come (a highlight seen a second after its page, counts.late).
        const ink = inkReady([copy])
        if (ink) { await Promise.race([ink, wait(3000)]); if (!await still() || !same() || !ahead.includes(held)) { whole = false; break } }
        if (!print(p, copy, sd).missing) continue
        const coming = [...copy.querySelectorAll('img')].filter(img => !img.complete)
        await Promise.race([Promise.all(coming.map(img => new Promise<void>(then => { img.addEventListener('load', () => then(), { once: true }); img.addEventListener('error', () => then(), { once: true }) }))), wait(3000)])
        if (!await still() || !same() || !ahead.includes(held) || print(p, copy, sd).missing) { whole = false; break }
      }
      const kept = ahead.includes(held)
      ahead = ahead.filter(a => a !== held)
      if (!mine()) return
      if (whole && kept) { ahead.push({ dir, under: held.under, back: held.back, texts: [squash(pages[0].textContent ?? ''), squash(pages[1].textContent ?? '')], k, from }); return }
    }
  }
  void look().finally(() => { if (looking === ask) looking = -1 })
}
let looking = -1
let forwardFirst = true

/** Pictures of a zoomed page are large: only those in use are kept, and one or two of the ordinary size to draw the next on. */
function trim() {
  let spare = 2
  for (const p of [...pictures].sort((a, b) => b.at - a.at)) {
    if (used(p) || (p.k < 3.2 && spare-- > 0)) continue
    drop(p.texture); pictures.splice(pictures.indexOf(p), 1)
  }
}
function free(): Picture {
  let p = pictures.filter(q => !used(q)).sort((a, b) => a.at - b.at)[0]
  if (!p || pictures.length < 5) {
    const canvas = document.createElement('canvas'), texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace; texture.anisotropy = Math.min(16, stage!.anisotropy); texture.minFilter = LinearMipmapLinearFilter
    p = { canvas, texture, print: '', k: 0, at: 0, again: null, gen: 0, lateAsked: 0, missing: 0 }; pictures.push(p)
  }
  p.at = ++clock
  return p
}
const night = () => root?.dataset.theme === 'dark'
const scale = () => { const box = boxes![1], fill = (window.innerHeight / box.height) * .95; return Math.min(Math.max(2, stage!.DPR) * Math.max(1, fill) * Math.min(stage!.zoom, 3) * 1.12, stage!.maxTexture / Math.max(box.height, box.width)) }
function paint(p: Picture, roots: Element[], box: PageBox, k: number, print: string, signs: Sign[] = [], ahead = false) {
  stage?.hitch()
  const draw = () => {
    fresh(p)
    const size = [p.canvas.width, p.canvas.height], gen = ++p.gen
    if (p.lateAsked) { cancelAnimationFrame(p.lateAsked); p.lateAsked = 0 }
    // A drawing that comes in late has the page printed again, once in a frame however many came, and only if the
    // picture still shows what it was asked for: one taken for another page since (the pool) is left alone.
    const late = () => { if (p.gen !== gen || p.lateAsked) return; p.lateAsked = requestAnimationFrame(() => { p.lateAsked = 0; if (p.gen !== gen || !p.again) return; counts.late++; p.print = ''; p.again() }) }
    if (!ahead) counts.prints++
    // What the reader keeps unseen under the book (a picture, a rule, a stroke, a title) is seen while it is printed. Every
    // rule that hangs on this names the few elements it is for (book3d.css): the browser then works out their styles
    // alone, not the whole page's. The title page's, which is for all of it, has a switch of its own.
    const title = landing()
    root!.toggleAttribute('data-nr-b3-printing', true); if (title) root!.toggleAttribute('data-nr-b3-printing-title', true)
    try { p.missing = paintPage(p.canvas, roots, box, k, { night: night(), ground: token('--nr-paper'), signs, late, ink: token('--nr-ink') }) } finally { root!.toggleAttribute('data-nr-b3-printing', false); if (title) root!.toggleAttribute('data-nr-b3-printing-title', false) }
    if (p.canvas.width !== size[0] || p.canvas.height !== size[1]) p.texture.dispose()
    p.texture.needsUpdate = true; p.k = k; p.print = print
    stage?.wake()
  }
  p.texture.userData.leaf = leafOf(roots); delete p.texture.userData.blank
  p.again = () => { if (pressing) { pressedAgain.add(p); return } if (roots.every(el => el.isConnected)) flatly(draw); else later() }
  draw()
  stage!.texture(p.texture)
  return p
}
/** The leaf these are a side of, by its page number: 27 and 28 are one leaf. */
function leafOf(roots: Element[]) {
  for (const r of roots) { const n = parseInt([...r.querySelectorAll('[data-testid^="nr-folio"], .nr-folio')].map(e => e.textContent ?? '').find(t => /\d/.test(t))?.match(/\d+/)?.[0] ?? '', 10); if (n) return (n + 1) >> 1 }
  return (roots.map(r => r.textContent ?? '').join('').length % 97) + 1
}
const token = (name: string) => getComputedStyle(root!).getPropertyValue(name).trim() || '#f7f7f5'
/** The marks in this page's margin. They are the reader's own buttons, which stand where the leaning page is seen: here, where on the page that is. */
const spots = new Map<string, { x: number; y: number }>()
let spotsOf = ''
function signsOf(sd: Side): Sign[] {
  const m = glasses[sd], box = boxes![sd]
  if (!m) return []
  const page = `${stood.join('').length} ${box.width} ${box.height}`
  if (page !== spotsOf) { spotsOf = page; spots.clear() }
  return [...document.querySelectorAll<HTMLElement>('.nr-margin-numbers > .nr-margin-number:not([data-nr-carried])')].flatMap(el => {
    if (!el.classList.contains(`is-${NAMES[sd]}`)) return []
    let at = el.getBoundingClientRect()
    if (!at.width) return []
    if (!el.querySelector('svg')) { const text = document.createRange(); text.selectNodeContents(el); at = text.getBoundingClientRect() } // a figure stands at one side of its box
    const [x, y] = onPage(m, at.left + at.width / 2, at.top + at.height / 2), id = `${el.dataset.anchor}:${el.dataset.part}`, known = spots.get(id)
    // The book leans a little further, or the buttons have not caught up with it: the mark is where it was.
    if (known && Math.hypot(known.x - x, known.y - y) < 6) return [{ el, ...known }]
    const spot = { x: Math.round(x), y: Math.round(y) }
    spots.set(id, spot)
    return [{ el, ...spot }]
  })
}
/** The spot of the page seen at (X, Y): `view` the other way round. */
function onPage(v: number[], X: number, Y: number) {
  const a = v[0] - X * v[3], b = v[4] - X * v[7], c = X * v[15] - v[12], d = v[1] - Y * v[3], e = v[5] - Y * v[7], f = Y * v[15] - v[13], q = a * e - b * d
  return [(c * e - b * f) / q, (a * f - c * d) / q]
}
/** The reader's page on this side, as it stands. */
function live(sd: Side): { roots: Element[]; print: string; signs: Sign[] } {
  const roots = placed.filter(p => p.sd === sd && p.el.isConnected).map(p => p.el)
  const signs = titleUp() ? [] : signsOf(sd)
  const print = printKey(roots.map(el => el.outerHTML).join('')) + token('--nr-paper') + boxes![sd].width + roots.map(el => getComputedStyle(el.querySelector('[data-testid="lab-word"]') ?? el).visibility).join() // words still held back are printed once they are seen
  return { roots, signs, print: print + signs.map(({ el, x, y }) => `|${el.className}${el.textContent} ${x} ${y}`).join('') }
}
function face(sd: Side, p: Picture | undefined) {
  faces.push([Math.round(performance.now()), sd, p ? Number(p.texture.userData.leaf) || 0 : -1, !!p && !p.missing && !!p.print])
  if (faces.length > 60) faces.shift()
}
function pictureOf(sd: Side, same = false): Picture {
  const { roots, print, signs } = live(sd)
  const known = ofTexture(stage!.showing(sd))
  if (known && known.print === print && Math.abs(known.k / scale() - 1) < .12) return known
  // The same page with a new mark: it stays as it is until its ink is decoded, and is then printed once, whole.
  // While the pointer is down on the words (a selection being drawn), the page that lies there is not printed again: its
  // new marks wait for the pointer to come up (CI, 1 Jan 2027: a late mark, an AI card's icon or ink decoded late,
  // printed the page mid-drag under load). A page that is not the same one (a turn) is printed as ever.
  if (pressing && same && known && !known.texture.userData.blank) { printAfterPress = true; return known }
  const ink = same && known && !known.texture.userData.blank ? inkReady(roots) : null
  if (ink) { counts.held++; void ink.then(later); return known! }
  const p = paint(free(), roots, boxes![sd], scale(), print, signs)
  if (p.missing) counts.shownUnfinished++
  return p
}
// ---- What is behind a page ------------------------------------------------------------------------------------------------
/** The other sides of pages seen since the reader began, small, by the words of the page they are behind: what a leaf had on its back stays there when it lies. */
const backs = new Map<string, CanvasTexture>(), BACKS = matchMedia('(pointer: coarse)').matches ? 6 : 12
const nameOf = (words: string) => words.replace(/\s+/g, '') + boxes![1].width
function small(from: CanvasImageSource, mirrored: boolean, alpha = 1) {
  const canvas = document.createElement('canvas'), { width, height } = boxes![1]
  // Under half a megapixel: it may be sent to the graphics card with a leaf in the air.
  canvas.width = Math.min(900, Math.round(width), Math.floor(Math.sqrt(480_000 * width / height))); canvas.height = Math.round(canvas.width * height / width)
  const x = canvas.getContext('2d', { alpha: false })!
  x.fillStyle = '#fff'; x.fillRect(0, 0, canvas.width, canvas.height); x.globalAlpha = alpha; x.imageSmoothingQuality = 'high'
  if (mirrored) { x.translate(canvas.width, 0); x.scale(-1, 1) }
  x.drawImage(from, 0, 0, canvas.width, canvas.height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace; texture.minFilter = LinearMipmapLinearFilter
  return texture
}
function keepBack(words: string, texture: CanvasTexture) {
  const name = nameOf(words)
  if (behindNow.includes(name)) backs.get(name)?.dispose(); else drop(backs.get(name))
  backs.delete(name); backs.set(name, texture)
  for (const [old, t] of backs) { if (backs.size <= BACKS) break; if (old === behindNow[0] || old === behindNow[1]) continue; drop(t); backs.delete(old) }
}
const behindNow = ['', '']
/** The title page, as the back of the blank page beside the first. */
let titleBack: CanvasTexture | null = null, /** The book's last page, as the back of the one beside The End. */ endBack: CanvasTexture | null = null, backsOf = ''
function setBehind(sd: Side) {
  if (!stage) return // a leaf that lands because the stage goes
  const words = textOf(sd), name = nameOf(words)
  behindNow[sd] = name
  if (atEnd() && !sd) { stage!.behind(0, night() ? null : endBack); return }
  if (!night() && !sd && !words.trim() && titleBack && !pageOf(1)?.querySelector('.nr-folio')?.textContent?.match(/[2-9]|\d\d/)) { stage!.behind(0, titleBack); return }
  if (night() || !words.trim()) { stage!.behind(sd, null); return }
  if (!backs.has(name)) {
    const ghost = pageOf(sd)?.querySelector<HTMLImageElement | HTMLCanvasElement>(':scope > .nr-ghost[data-print]')
    if (!ghost || (ghost instanceof HTMLImageElement && !ghost.complete)) { stage!.behind(sd, null); return }
    keepBack(words, small(ghost, true))
  }
  stage!.behind(sd, backs.get(name)!)
}

// ---- The two pages lying open -------------------------------------------------------------------------------------------
const stood = ['', '']
/** Without what its number tells for a moment, and the number: the page is the same page. */
const textOf = (sd: Side) => placed.filter(p => p.sd === sd).map(p => { const words = p.el.textContent ?? '', told = p.el.querySelector('.nr-folio')?.textContent; return told?.includes('·') ? words.replace(told, told.split(' ·')[0]) : words }).join('')
const atEnd = () => root?.dataset.nrEnd === 'spread'
let asked = 0
const later = () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; try { refresh() } catch (error) { fail(error) } }) }
const turning = () => !!first || !!stage?.airborne || !!layerOf()?.childElementCount
/** A first opening: the title page is up, or the book has only just been fetched (delight/flyController.ts writes where it is). */
const landing = () => root?.dataset.nrFlyBoot !== undefined
const flown = () => root!.dataset.nrFly ?? (root!.dataset.nrFlyBoot === 'pending' ? 'pending' : 'flyleaf')
const titleUp = () => landing() && ['flyleaf', 'pending'].includes(flown())
/** The reader is laying its pages out anew: what it has then is not yet to be seen, and is not printed. Never waited for long. */
let unready = 0
function laidOut() {
  if (!on || landing() || root!.dataset.readerReady !== 'false') { unready = 0; return true }
  unready ||= performance.now()
  if (performance.now() - unready > 2500) return true
  window.setTimeout(later, 100) // the reader says when it is ready (the observer hears data-reader-ready); this is only in case
  return false
}
// ---- A window being made larger or smaller ----------------------------------------------------------------------------
/**
 * While a window is dragged to a new size, or goes to full screen and back, the reader lays its pages out again and
 * again: for each size on the way, and once more when the last one stands (its paginator measures in slices, and the
 * drawn initial and a highlight's ink are decoded after that). Every one of those was printed and shown as it came
 * (owner's recording, 2 Jan 2027: the old spread, another spread without its highlights, the highlights, the chapter's
 * first spread without its initial, the initial, then other words on the right page; two sizes' words over each other
 * on the way back). Now the book keeps the picture it has, as it lies, until
 *
 *  - no new size has come for RESIZE_QUIET,
 *  - the reader is ready, its paginator has measured (`.lab-page-measure.is-measuring` is gone) and no face is on its way,
 *  - what stands on the pages has been the same for RESIZE_STEADY, and
 *  - every drawing the two pages are printed with is decoded (resizeInk),
 *
 * and is then placed and printed once, with no fade from the old print to the new (they are not the same lines). Never
 * held longer than RESIZE_CAP after the last new size. The reader's place is the reader's own all along.
 */
const RESIZE_QUIET = 280, RESIZE_STEADY = 180, RESIZE_CAP = 4000
let resized = 0, steady = '', steadyAt = 0, resizeTimer = 0, dry: HTMLCanvasElement | null = null
/** What the hold did, for a check that fails (check-new-reader-book3d-resize.mjs): the last forty. */
const resizeTrace: string[] = []
const traced = (what: string) => { resizeTrace.push(`${Math.round(performance.now())} ${what} ${innerWidth}x${innerHeight}`); if (resizeTrace.length > 40) resizeTrace.shift() }
const resizeLater = (ms: number) => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(later, ms) }
function resizeBegins() {
  if (!on || !stage || !canvas) return
  if (!resized) traced('held')
  resized = performance.now(); steady = ''
  canvas.classList.add('is-held') // the picture it has keeps its shape in the new window (book3d.css)
  counts.resizes++
}
function resizeEnds(why = 'let go') {
  if (!resized) return
  traced(why)
  resized = 0; steady = ''; window.clearTimeout(resizeTimer); canvas?.classList.remove('is-held')
}
/** The window has a new size and the reader is not yet done with it: nothing is placed or printed. */
function resizeHeld() {
  if (!resized) return false
  const now = performance.now(), since = now - resized
  if (since > RESIZE_CAP) { traced('too long'); return false }
  if (since < RESIZE_QUIET) { resizeLater(RESIZE_QUIET - since + 8); return true }
  // A face still on its way has every page printed again when it comes (watch, `loadingdone`): it is waited for too.
  const measuring = root!.dataset.readerReady === 'false' || !!root!.querySelector('.lab-page-measure.is-measuring') || document.fonts?.status === 'loading'
  const as = measuring ? '' : `${innerWidth} ${innerHeight} ${pageOf(1)?.getBoundingClientRect().width} ${wrapOf()?.textContent}`
  if (!as || as !== steady) { if (as) traced(`stands ${Math.round(pageOf(1)?.offsetWidth ?? 0)}`); steady = as; steadyAt = now; resizeLater(60); return true }
  if (now - steadyAt < RESIZE_STEADY) { resizeLater(60); return true }
  return false
}
/**
 * Whether a drawing the two pages are printed with is still being decoded (the chapter's initial, a highlight's stroke,
 * a note's icon, a picture): they are asked for by a print a twentieth of the size, on a canvas nobody sees, and the
 * pages wait for them. Called with the pages surveyed.
 */
function resizeInk() {
  if (!resized || performance.now() - resized > RESIZE_CAP || titleUp()) return false
  dry ??= document.createElement('canvas')
  const marks = [...document.querySelectorAll<HTMLElement>('.nr-margin-numbers > .nr-margin-number:not([data-nr-carried])')].filter(el => el.getClientRects().length).map(el => ({ el, x: 0, y: 0 }))
  let owed = 0
  root!.toggleAttribute('data-nr-b3-printing', true)
  try {
    for (const sd of [0, 1] as const) owed += paintPage(dry, placed.filter(p => p.sd === sd && p.el.isConnected).map(p => p.el), boxes![sd], .05, { night: night(), ground: token('--nr-paper'), late: nothing, signs: sd ? marks : [], ink: token('--nr-ink') })
  } catch { owed = 0 } finally { root!.toggleAttribute('data-nr-b3-printing', false) }
  // The print itself may be what asks for a face (a canvas's first use of it).
  const waits = owed > 0 || document.fonts?.status === 'loading'
  if (waits) resizeLater(60)
  return waits
}
function refresh() {
  if (!dead && document.documentElement.dataset.eink === 'true') { fail(); return }
  if (dead || !root?.isConnected) return
  book3dDark(night())
  if (root.querySelector('.nr-load-error')) book3dStands() // what went wrong is seen at once
  if (scrolls()) { unroll(); return }
  if (!eligible()) {
    if (root.dataset.nrSettled !== 'true' && stage) return // the table waits for the book
    away()
    if (root.dataset.nrSettled === 'true' || root.dataset.nrLanding || root.dataset.nrFront === 'open') book3dStands()
    return
  }
  if (!open()) return
  if (turning()) return
  if (!on) resizeEnds('not on')
  else if (resizeHeld()) return
  if (!laidOut()) return
  if (!on && ![0, 1].every(sd => { const box = pageOf(sd as Side)?.getBoundingClientRect(); return box && box.width >= 80 && box.height >= 80 })) return // before anything of it is held still
  const first = !on, from = first ? rolled ? swap() : everStood ? null : [still()] : null, shut = landing() && flown() === 'pending'
  if (first) { away(true); hold(from) }
  let stands = false, cut = false
  flat++
  try {
  if ((stands = survey()) && !first && resizeInk()) stands = false
  if (stands) {
    cut = resized > 0; resizeEnds()
    if (backsOf !== root!.dataset.bookId) { backsOf = root!.dataset.bookId ?? ''; titleBack?.dispose(); endBack?.dispose(); titleBack = endBack = null } // another book's
    const wrap = wrapOf()!.getBoundingClientRect(), W = window.innerWidth, Hh = window.innerHeight
    const beside = wrap.right > W - 140 ? 48 : 12 // a docked chat keeps its room
    const chat = root!.hasAttribute('data-nr-chat-dock') // its bar stays: the book stands under it
    const room = { left: Math.max(12, wrap.left - 48), right: Math.min(W - 12, wrap.right + beside), top: chat ? 54 : 12, bottom: Hh - 15 } // the player lies over its foot, and moves nothing
    const progress = parseFloat(wrapOf()!.querySelector<HTMLElement>(':scope > .nr-book')?.style.getPropertyValue('--nr-book-progress') || '0')
    if (first) { arrive(shut); lookAhead() }
    embody(); stage!.place(room, boxes![1], progress, first); seenFrom = `${innerWidth} ${innerHeight}`
    if (!chat) keepRoom(room, boxes![1], progress)
    if (!shut) show(first || cut)
    laidAs = root!.dataset.nrLayout ?? ''
    dressed(); dressCover()
  }
  } finally { flat-- }
  if (!stands) return
  if (first) {
    on = true; grips(true); choose(true); settle(from)
  }
  look(); voice()
  if (!shut && stage!.shut) openUp()
  else lookAhead()
  window.clearTimeout(trimming); trimming = window.setTimeout(() => { if (stage && !turning()) trim() }, 900)
}
/** Each page's print on its page. Beside the title page lies the marbled board. */
function show(first: boolean) {
  const title = titleUp()
  for (const sd of [0, 1] as const) {
    if (title && !sd) { stood[0] = '\u0000marble'; marbled(); stage!.behind(0, null); continue }
    const words = textOf(sd), same = !first && (words === stood[sd] || laidAs !== root!.dataset.nrLayout) // from Book to Compare the print changes on the same pages
    stood[sd] = words; const p = pictureOf(sd, same); stage!.show(sd, p.texture, same); face(sd, p); setBehind(sd)
  }
}
let laidAs = '', seenFrom = ''
let marble: { of: string; texture: CanvasTexture } | null = null
/** The marbled paper pasted on the board, the reader's own (delight/edges.ts). */
function marbled() {
  const { width, height } = boxes![0], leather = leatherFor(root!.dataset.bookId ?? ''), of = `${leather} ${Math.round(width)} ${Math.round(height)}`
  if (marble?.of === of) { stage!.show(0, marble.texture); return }
  void marbleMade(width, height, leather, Math.min(2, stage!.DPR)).then(canvas => {
    if (!stage || marble?.of === of) return
    const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = Math.min(16, stage.anisotropy); texture.minFilter = LinearMipmapLinearFilter
    marble?.texture.dispose(); marble = { of, texture }
    if (on && titleUp()) stage.show(0, texture)
  }).catch(() => {})
}
let trimming = 0
const plain = () => dead || !root?.isConnected || root.dataset.nrSettled !== 'true' || document.documentElement.dataset.eink === 'true'

// ---- Scroll ---------------------------------------------------------------------------------------------------------------
const scroller = () => root?.querySelector<HTMLElement>('.lab-page-wrap [data-testid="continuous-reader"]') ?? null
const scrolls = () => !plain() && root!.dataset.nrLayout === 'margin' && root!.dataset.nrScroll === '1' && !root!.hasAttribute('data-nr-scroll-open') && root!.dataset.nrFront !== 'open' && !!scroller()
/** The sheet is drawn where the reader's stands; past its two ends nothing of that changes, and scrolling draws nothing. */
function laySheet() {
  const window_ = scroller()?.querySelector<HTMLElement>('.continuous-reader-window')?.getBoundingClientRect()
  if (!stage || !window_?.width) return
  const all = [...scroller()!.querySelectorAll<HTMLElement>('.book-scroll-chapter')], one = all.length ? all : [scroller()!.querySelector<HTMLElement>('.continuous-reader-window')!]
  const axis = one[0].hasAttribute('data-nr-scroll-start') ? parseFloat(getComputedStyle(root!).getPropertyValue('--nr-scroll-axis')) || 17 : 0, cut = parseFloat(getComputedStyle(one[one.length - 1]).getPropertyValue('--nr-scroll-cut')) || 0
  const far = 400, top = one[0].getBoundingClientRect().top + axis, foot = one[one.length - 1].getBoundingClientRect().bottom - cut
  const grain = [`${Math.round(top - window_.top)}px`, `${Math.round(window_.bottom - foot)}px`].join()
  if (grain !== grained) { grained = grain; const [a, b] = grain.split(','); root!.style.setProperty('--nr-b3-sheet-top', a); root!.style.setProperty('--nr-b3-sheet-foot', b) }
  // Between two chapters the sheet is cut: a sliver of the table, at the top of the later one's own room.
  const cuts = one.slice(1).map(el => Math.round(el.getBoundingClientRect().top) + GAP[0]).filter(y => y > -GAP[1] && y < innerHeight).slice(0, 4)
  stage.unroll({ left: window_.left, right: window_.right, top: Math.max(-far, top), bottom: Math.min(innerHeight + far, foot) }, cuts.map(y => [y, y + GAP[1]]))
}
/** Where in a chapter's room the sheet is cut, and how wide (book3d.css has the same). */
const GAP = [7, 9]
let sheeting = 0, grained = ''
const onScroll = () => { if (rolled && !sheeting) sheeting = requestAnimationFrame(() => { sheeting = 0; if (rolled) laySheet() }) }
function unroll() {
  if (!open()) return
  if (rolled && seenFrom === `${innerWidth} ${innerHeight}`) { dressed(38 * 22); laySheet(); return }
  const from = on ? swap() : everStood ? null : [still()]
  away(true); hold(from)
  if (seenFrom !== `${innerWidth} ${innerHeight}`) { const { room, page, progress } = lastRoom(); seenFrom = `${innerWidth} ${innerHeight}`; embody(); stage!.place(room, page, progress, true) } // the table is seen as with the book on it
  dressed(38 * 22)
  const opens = !everStood || !!landed // a book opened as a scroll rolls out; the reader's own switch from Book only changes what lies there
  void stage!.move('open', 1, 0); void stage!.move('furl', opens ? 0 : 1, 0)
  rolled = everStood = true
  laySheet(); choose(true); settle(from)
  // While it waits rolled up the reader may still move its page: its words stay where the rolls part.
  const waits = opens ? window.setInterval(() => furled(furls[0], furls[1]), 50) : 0
  if (opens) void Promise.all([warmed, landed]).then(() => { window.clearInterval(waits); landed = null; return stage && rolled ? stage.move('furl', 1, UNROLL) : undefined })
}
const UNROLL = 1000
/** The words of a scroll being opened are there as far as it is out: between these two heights of the window. */
let furls = [-1, -1]
function furled(top: number, foot: number) {
  furls = [top, foot]
  if (!root) return
  root.toggleAttribute('data-nr-b3-furl', foot >= 0)
  const at = foot >= 0 ? wrapOfScroll()?.getBoundingClientRect() : null
  if (at) { root.style.setProperty('--nr-b3-furl-top', `${Math.max(0, top - at.top).toFixed(1)}px`); root.style.setProperty('--nr-b3-furl-foot', `${Math.max(0, at.bottom - foot).toFixed(1)}px`) }
}
const wrapOfScroll = () => root?.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface]') ?? null

/** Two pages side by side: Book, or Compare with an edition on each. */
const spreads = () => root!.dataset.nrLayout === 'spread' || root!.dataset.nrLayout === 'compare'
function eligible() {
  if (plain() || !spreads()) return false
  const front = root!.querySelector<HTMLElement>('.nr-front')
  if (!paneTakesBook3d(root!.getAttribute('data-nr-pane'))) return false // one page alone: the flat one
  return !!wrapOf() && (landing() || !(front && front.getClientRects().length))
}
let losses: number[] = [], warmed: Promise<void> | null = null
/** The stage, and its canvas where the book will be: over the page while the reader is still being made, else in the reader. */
function open(early = false) {
  if (stage) {
    if (!early && canvas!.parentElement !== root) { canvas!.classList.remove('is-early'); root!.prepend(canvas!); root!.append(fitButton!) }
    return true
  }
  try {
    canvas = document.createElement('canvas'); canvas.className = `nr-b3-stage${early ? ' is-early' : ''}`; canvas.setAttribute('aria-hidden', 'true'); (early ? document.body : root!).prepend(canvas)
    // A tablet takes the drawing away from a page behind others: it is made again when the page is seen. Lost four times within a minute, or broken, it is not.
    stage = createStage(canvas, { moved: look, furled, get calm() { return reduced.matches }, anyway: book3dForced(), lost: error => { const t = performance.now(); losses = [...losses.filter(at => t - at < 60000), t]; if (error || losses.length > 3) fail(error); else { leave(); window.setTimeout(later, 300) } } })
    warmed = stage.warm()
    void makePaper().then(() => { stage?.paperMade(); paperTile(url => root?.style.setProperty('--nr-b3-paper-tile', `url(${url})`)) }, fail)
    fitButton = Object.assign(document.createElement('button'), { className: 'nr-b3-fit', type: 'button', textContent: 'Whole book', hidden: true })
    fitButton.onclick = () => zoomTo(1, innerWidth / 2, innerHeight / 2)
    if (!early) root!.append(fitButton)
    return true
  } catch (error) { console.info('book3d: this machine does not draw it', error); giveUp(); canvas?.remove(); canvas = null; return false }
}

// ---- Coming in ----------------------------------------------------------------------------------------------------------
/** Where the book stood in this window last time: the table is seen from the same place before the reader is laid out. */
const ROOM = 'tinct:book3d-room'
type Room = { left: number; right: number; top: number; bottom: number }
function keepRoom(room: Room, { width, height }: PageBox, progress: number) {
  try { window.localStorage.setItem(ROOM, JSON.stringify({ w: innerWidth, h: innerHeight, room, page: { width, height }, progress })) } catch { /* then it is reckoned */ }
}
function lastRoom(): { room: Room; page: { width: number; height: number }; progress: number } {
  try { const kept = JSON.parse(window.localStorage.getItem(ROOM) ?? '{}'); if (kept.w === innerWidth && kept.h === innerHeight && kept.room && kept.page) return kept } catch { /* none */ }
  const h = innerHeight - 104, w = Math.min(h * .852, (innerWidth - 128) / 2)
  return { room: { left: Math.max(12, innerWidth / 2 - w - 48), right: Math.min(innerWidth - 12, innerWidth / 2 + w + 48), top: 12, bottom: innerHeight - 15 }, page: { width: w, height: h }, progress: .1 }
}
/** The table, as soon as it can be drawn: the book is put on it when the reader has laid its pages out. */
function setTable() {
  book3dDark(document.documentElement.dataset.theme === 'dark')
  if (!open(true)) return
  const { room, page, progress } = lastRoom()
  stage!.onlyTable(); stage!.place(room, page, progress, true); stage!.onlyTable()
  chooseLook(true)
}
const OPENED = 'tinct:book3d-opened'
/** The first time a book is seen in this tab it lies shut and is opened; after that it is there at once, open. */
function opensNow() {
  const id = root!.dataset.bookId ?? ''
  try { const seen = (window.sessionStorage.getItem(OPENED) ?? '').split(' '); if (seen.includes(id)) return false; window.sessionStorage.setItem(OPENED, [...seen, id].join(' ')) } catch { return false }
  return true
}
/** From the library: the book is seen where its cover stood on the shelf, and leant in to (see `flyIn`). */
let landed: Promise<void> | null = null
type Arrival = { rect?: Shelf | null; bookId?: string }
/**
 * What opens the book for the reader holds it shut (`data-book3d-arrive` on <html>) and says with `nr-book3d-arrive` that a book is
 * taken: from where its cover stands, or none for a scroll. Said before this file was there, it is in `window.nrBook3dArrival`.
 * `data-book3d-arrive="now"`: the book is on its way already, so it is waited for three seconds, and then opened where it lies.
 */
const held = document.documentElement.dataset.book3dArrive
if (held !== undefined) landed = new Promise<void>(there => { let come = false; const take = ({ rect, bookId }: Arrival) => {
  if (come) return
  come = true
  delete document.documentElement.dataset.book3dArrive
  const ready = async () => { for (let i = 0; i < 200 && !dead && !(on || rolled); i++) await new Promise(next => window.setTimeout(next, 40)) }
  void ready().then(() => rect && on ? flyIn(rect, bookId) : undefined).catch(() => {}).then(() => there())
}
  const said = (window as { nrBook3dArrival?: Arrival }).nrBook3dArrival
  if (said) { take(said); return }
  window.addEventListener('nr-book3d-arrive', e => take((e as CustomEvent<Arrival>).detail ?? {}), { once: true })
  if (held === 'now') window.setTimeout(take, 3000, {})
})
let everStood = false
function arrive(shut: boolean) {
  const opens = shut || !!landed || (!everStood && !calm() && opensNow())
  everStood = true
  void stage!.move('open', opens ? 0 : 1, 0)
}
/** What was seen fades into what is there now. */
type Still = HTMLCanvasElement | null
function still(empty = false, kind = ''): Still { const c = stage?.picture(empty); if (c) c.className = `nr-b3-still${kind}${canvas!.classList.contains('is-early') ? ' is-early' : ''}`; return c ?? null }
/**
 * From the book to the scroll and back, on the one table: what lies there goes, words and all, and what comes is laid
 * down. Its picture is taken before the reader changes anything (`pointed`, or the layout's own change), and stands
 * over all of it, still, until the other is there (`settle`).
 */
let swapping: Still[] | null = null, swapOver = 0
function swap(): Still[] {
  if (swapping) return swapping
  const words = rolled ? sheetWords() : null, was = still(false, ' is-was'), table = still(true, ' is-table')
  if (was && words) { const x = was.getContext('2d')!; x.globalCompositeOperation = night() ? 'lighten' : 'multiply'; x.drawImage(words, 0, 0, was.width, was.height) }
  empty(words)
  swapping = [table, was]
  hold(swapping); root!.setAttribute('data-nr-b3-lays', 'wait')
  window.clearTimeout(swapOver); swapOver = window.setTimeout(unswap, 2500) // nothing came of it
  return swapping
}
const lift = (c: Still) => { c?.remove(); empty(c) }
function unswap() { window.clearTimeout(swapOver); for (const c of swapping ?? []) lift(c); swapping = null; root?.removeAttribute('data-nr-b3-lays') }
/** The words now seen of the scroll: they are the reader's own, not the stage's. */
function sheetWords(): HTMLCanvasElement | null {
  const window_ = scroller()?.querySelector<HTMLElement>('.continuous-reader-window')
  if (!window_ || window_.closest('.lab')!.getAttribute('data-nr-layout') !== 'margin') return null
  const seen_: Element[] = [], find = (el: Element) => {
    const at = el.getBoundingClientRect()
    if (at.bottom < 0 || at.top > innerHeight || !at.height && !el.childElementCount) return
    if (!el.childElementCount || el.matches('p, h1, h2, h3, h4, .lab-passage')) seen_.push(el); else for (const child of el.children) find(child)
  }
  find(window_)
  const c = document.createElement('canvas')
  try { paintPage(c, seen_, { left: 0, top: 0, width: innerWidth, height: innerHeight }, stage!.DPR, { night: night(), ground: '#000', late: () => {} }) } catch { return null }
  return c
}
function hold(all: Still[] | null) {
  for (const c of [...all ?? []].reverse()) {
    if (!c || c.isConnected) continue
    c.style.animationPlayState = 'paused'
    if (canvas!.parentElement === root) canvas!.after(c); else document.body.append(c)
  }
}
function fadeFrom(all: Still[] | null) {
  // Each picture goes when its own fade has run, in step with the words' fade-in (book3d.css): a timer ran on while a busy
  // main thread held the first frame of both fades, and took the picture away before the words had begun to come.
  for (const c of all ?? []) if (c) { c.style.animationPlayState = ''; const fade = c.getAnimations?.()[0]; if (fade) void fade.finished.then(() => lift(c), () => lift(c)); window.setTimeout(lift, fade ? 2500 : 420, c) }
  if (all && all === swapping) { swapping = null; window.clearTimeout(swapOver); root!.setAttribute('data-nr-b3-lays', 'in'); window.setTimeout(() => { if (!swapping) root?.removeAttribute('data-nr-b3-lays') }, 420) }
}
/** The book, or the scroll, is there: the reader is seen. */
function settle(from: Still[] | null) {
  if (from !== swapping || !from) root!.setAttribute('data-nr-b3-comes', '') // the bar stays through a change of layout
  const standing = stage
  void Promise.all([warmed, on && stage?.shut ? covered : null]).then(() => requestAnimationFrame(() => {
    if (!stage || stage !== standing || !(on || rolled)) { for (const c of from ?? []) lift(c); if (from === swapping) unswap(); return }
    mood(); if (on) look()
    book3dStands()
    fadeFrom(from)
    if (on && stage.shut) return // `openUp` shows the rest
    comes()
  }))
}
function comes() {
  if (!root?.hasAttribute('data-nr-b3-comes')) return
  root.removeAttribute('data-nr-b3-comes'); root.setAttribute('data-nr-b3-came', '')
  window.setTimeout(() => root?.removeAttribute('data-nr-b3-came'), 600)
}
const SWING = 1000
let opening: Promise<void> | null = null
/** While the book opens, and just after it, a swipe that still glides, a second click or a held key turns nothing: it comes to rest at the page it opened at. */
let quietTill = 0
const quiet = () => { quietTill = performance.now() + 650 }
const hushed = (e: Event) => on && (!!opening || !!stage?.shut || e.timeStamp < quietTill)
/** A turning key pressed while the book comes or opens: it turns once the book lies open (Anders, 1 Jan 2027: "the first
 * few clicks with arrows doesnt move it"). One at most; a key is never lost to the quiet after the book opens. */
let keyLater: { key: string; shiftKey: boolean } | null = null
const keyNow = () => { const k = keyLater; keyLater = null; if (k && on && !opening && !stage?.shut) window.dispatchEvent(new KeyboardEvent('keydown', { ...k, bubbles: true, cancelable: true })) }
/** The shut book is opened, once it lies there. */
function openUp(): Promise<void> {
  return opening ??= (async () => {
    await Promise.all([warmed, landed, covered])
    if (!landed) await new Promise(done => window.setTimeout(done, 200)) // it is seen to lie there
    if (stage && on) { window.setTimeout(comes, SWING * .7); await stage.move('open', 1, SWING) }
    landed = null; opening = null; quiet()
    comes(); later(); keyNow(); lookAhead()
  })()
}
let coverOf = '', covered: Promise<void> = Promise.resolve()
const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
/** Its cover: the book's painting set in its leather, as the reader's photographed book has it (delight/cover.ts). */
async function coverArt(id: string, width: number, height: number) {
  const { top, bottom } = leatherCoverForBook(id, '#2a3a2f', '#1d2a22'), [art, leather] = await Promise.all([picture(coverArtSrc(id, { twoX: true })), picture(leatherGrain)])
  const made = document.createElement('canvas'), x = made.getContext('2d')!
  made.height = 1400; made.width = Math.round(1400 * width / height)
  x.fillStyle = top; x.fillRect(0, 0, made.width, made.height)
  drawCover(x, made.width, made.height, { art, colours: { top, bottom }, leather, unit: made.height })
  return made
}
function dressCover() {
  const id = root!.dataset.bookId ?? '', { width, height } = stage!.coverSize, of = `${id} ${width.toFixed(1)}`
  if (!stage!.shut || of === coverOf) return
  coverOf = of
  const wait = new Promise<void>(done => window.setTimeout(done, 1500))
  covered = Promise.race([wait, coverArt(id, width, height).then(made => stage?.cover(made), () => {})])
}
/** `rect`: where its cover stands on the shelf, in this window. The book lies on the table just there, as large; then it is leant in to. */
async function flyIn(rect: Shelf, _bookId = '', ms = 750) {
  await Promise.all([warmed, covered])
  if (!stage || !on) return
  if (calm()) { window.dispatchEvent(new Event('nr-book3d-lies')); return }
  void stage.from(rect)
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
  window.dispatchEvent(new Event('nr-book3d-lies')) // the shelf may go: the same book lies under its cover
  await new Promise(done => window.setTimeout(done, 120))
  void stage.move('near', 1, ms)
  await new Promise(done => window.setTimeout(done, ms * .74)) // its cover begins to lift as it comes to rest
}
type Shelf = { left: number; top: number; width: number; height: number }
/**
 * A first opening as the reader plays it (delight/flyController.ts): the same calls the photographed book answers
 * (delight/readerOpening.ts), answered by this one. What is up is the reader's to say (`data-nr-fly`); `refresh` follows it.
 */
async function bookOpening(o: ReaderOpeningOptions): Promise<ReaderOpening | null> {
  const stands = () => on && !!stage
  for (let i = 0; i < 240 && !stands() && !dead; i++) { later(); await new Promise(done => requestAnimationFrame(done)) }
  const until = async (done: () => boolean) => { for (let i = 0; i < 300 && !done(); i++) await new Promise(next => window.setTimeout(next, 30)) }
  return {
    manual: false,
    async open() { later(); await until(() => !!opening || !stage?.shut); await opening },
    rest() { later() },
    turned() { o.onPages('first'); later() },
    dispose() {},
    async turn(dir) {
      if (!stands()) { o.onPages(dir === 1 ? 'first' : 'flyleaf'); return }
      await opening
      await leafOver(dir === 1, () => o.onPages(dir === 1 ? 'first' : 'flyleaf'))
    },
  }
}
/** The End is a leaf of the book: it is turned to and back from, after the leaves still in the air. Elsewhere it only changes. */
function turnToEnd(forward: boolean, change: () => void) {
  if (!active() || !spreads()) { change(); return }
  try { void leafOver(forward, change) } catch (error) { fail(error) }
}
/** One leaf turned over by itself, from the pages that lie there to those `change` brings. */
function leafOver(forward: boolean, change: () => void) {
  const S = stage!, foldSide: Side = forward ? 1 : 0, heldSide: Side = forward ? 0 : 1, front = S.showing(foldSide), held = S.showing(heldSide)
  for (const x of root!.querySelectorAll<HTMLElement>('.nr-card:is(.is-page, .is-spread) [data-testid="nr-card-close"]')) x.click() // a card goes with its page, as on every other turn
  S.clear(forward)
  if (calm()) { change(); flatly(() => { survey(); show(true) }); quiet(); later(); return Promise.resolve() } // as every other turn with Reduce Motion: no leaf goes over
  flying.add(front); flying.add(held)
  change()
  flatly(() => { survey(); show(true) })
  const under = S.showing(foldSide), back = S.showing(heldSide)
  if (forward && !night() && ofTexture(front)) {
    const print = small(ofTexture(front)!.canvas, false)
    if (atEnd()) { endBack?.dispose(); endBack = print } else { titleBack?.dispose(); titleBack = print }
  }
  flying.add(under); flying.add(back)
  S.show(heldSide, held); S.said(foldSide, null, null)
  root!.setAttribute('data-nr-b3-turn', '')
  return new Promise<void>(done => {
    let from = 0
    S.fly({
      voice: S.voiceOf(foldSide), front: forward ? front : back, back: forward ? back : front, forward, skew: .3,
      share: () => { const t = performance.now(); from ||= t - 1000 / 60; const p = (t - from) / TURN_MS; return p >= 1 ? 'over' : { p, held: false } },
      ends: () => true,
      landed: () => { for (const t of [front, held, under, back]) flying.delete(t); if (!S.airborne) root?.removeAttribute('data-nr-b3-turn'); S.show(heldSide, titleUp() && !heldSide && marble ? marble.texture : back); quiet(); later(); done() },
    })
  })
}
/** `nr-book3d-gone`: whoever holds a book for it goes on without. */
function giveUp() { dead = true; window.dispatchEvent(new Event('nr-book3d-gone')); delete (window as { nrBookOpening?: unknown }).nrBookOpening; book3dGivesUp() }
/** Whatever goes wrong with the 3D book, the reader goes on with its own: its place and its page are the reader's all along. */
function fail(error?: unknown) {
  if (error) console.warn('book3d', error)
  const now = !dead
  dead = true; leave() // first: what the reader then measures lies flat again
  if (now) giveUp()
}
/** The book, or the scroll, is taken off the table, which stays for the next: nothing of it is made again. */
function away(forOther = false) {
  keyLater = null; resizeEnds('away')
  if (!forOther) unswap()
  if (!on && !rolled) return
  if (rolled) furled(-1, -1)
  on = rolled = false; seen.clear(); grips(false)
  for (const { el } of placed) { el.style.transform = ''; el.style.transformOrigin = '' }
  stage?.settle()
  placed = []; mountedOn = null
  if (root) for (const name of [...forOther ? [] : ['data-nr-b3'], 'data-nr-b3-near', 'data-nr-b3-turn', 'data-nr-b3-comes', 'data-nr-b3-came']) root.removeAttribute(name)
  lieDown(); tellMoved()
}
/** Back to the reader as it was. */
function leave() {
  keyLater = null; ahead = []; aheadAsked++; resizeEnds('left')
  if (!on && !stage) return
  unswap()
  on = rolled = false; seen.clear(); coverOf = ''; opening = null; furled(-1, -1)
  if (root) { delete root.dataset.nrB3; for (const name of ['data-nr-b3-near', 'data-nr-b3-turn', 'data-nr-b3-table', 'data-nr-b3-light', 'data-nr-b3-comes', 'data-nr-b3-came']) root.removeAttribute(name) }
  for (const { el } of placed) { el.style.transform = ''; el.style.transformOrigin = '' }
  // A turn cut short: its copies lie in the reader's layer, unseen under the book, until the turn's time is over.
  if (stage?.airborne) for (const copy of mountedOn?.children ?? []) (copy as HTMLElement).style.visibility = 'hidden'
  const was = stage
  placed = []; mountedOn = null; stage = null
  fitButton?.remove(); try { was?.dispose() } catch { /* its picture is gone already */ } canvas?.remove(); canvas = null
  for (const c of document.querySelectorAll<HTMLCanvasElement>('.nr-b3-still')) lift(c)
  grips(false)
  for (const p of pictures) { p.again = null; drop(p.texture) }
  pictures.length = 0; flying.clear()
  for (const t of backs.values()) drop(t)
  backs.clear(); drop(titleBack); drop(endBack); titleBack = endBack = null; spots.clear(); glasses = []; marble?.texture.dispose(); marble = null
  tellMoved()
}
/** A longer book is a thicker one. */
function embody() { stage!.body(thickness(Number(root!.dataset.bookWords))) }
function dressed(height = boxes?.[1].height ?? 800) {
  const id = root!.dataset.bookId ?? ''
  root!.style.setProperty('--nr-b3-cover', leatherFor(id))
  stage!.paper({ tint: night() && spreads() ? '#ffffff' : token('--nr-paper'), warm: !night() && root!.dataset.theme !== 'light' && root!.dataset.theme !== 'white', tile: 512 * 22 / height, trail: token('--nr-audio-trail'), night: night(), cover: leatherFor(id) })
}
const mood = () => {
  const { light } = book3dSettings(), table = tableOf(book3dSettings())
  if (!root || !(on || rolled)) return
  root.dataset.nrB3 = table === 'walnut' || table === 'slate' ? 'dark' : 'light'; root.dataset.nrB3Table = table; root.dataset.nrB3Light = light
}
function chooseLook(instant = false) {
  const s = book3dSettings()
  stage!.table(tableOf(s)); stage!.light(s.light, s.side, instant); stage!.tiltTo(s.tilt, s.turn, instant)
}
function choose(instant = false) {
  if (!stage) return
  chooseLook(instant)
  if (root?.dataset.nrB3) mood()
}

// ---- The voice ------------------------------------------------------------------------------------------------------------
let voiced = 0
const hear = () => { if (!voiced) voiced = requestAnimationFrame(() => { voiced = 0; if (on && !turning()) voice() }) }
function voice() {
  if (!stage || !boxes) return
  flatly(() => {
    for (const sd of [0, 1] as const) {
      const words = placed.filter(p => p.sd === sd).flatMap(p => [...p.el.querySelectorAll<HTMLElement>('.lab-passage:is(.is-hearing, .is-inline-hearing) .lab-hearing-word.is-spoken')])
      const box = boxes![sd], now = placed.filter(p => p.sd === sd).flatMap(p => [...p.el.querySelectorAll<HTMLElement>('[data-testid="nr-audio-word"]')])
      const at = now.flatMap(el => [...el.getClientRects()]).filter(r => r.width).map(r => [(r.left - box.left - 2.5) / box.width, (r.top - box.top - 1) / box.height, (r.right - box.left + 2.5) / box.width, (r.bottom - box.top + 1) / box.height])
      if (now[0]) stage!.wash(rgba(getComputedStyle(now[0]).backgroundColor))
      if (!words.length) { stage!.said(sd, null, null, at); continue }
      const spot = (el: HTMLElement, end: boolean) => { const all = el.getClientRects(), r = all[end ? all.length - 1 : 0]; return r ? [((end ? r.right : r.left) - box.left) / box.width, (r.top - box.top) / box.height, (r.bottom - box.top) / box.height] : null }
      stage!.said(sd, spot(words[words.length - 1], true), spot(words[0], false), at)
    }
  })
}
const pot = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
let potted = '', colour = [1, 1, 1, 0]
/** A colour as the browser says it, as light. */
function rgba(css: string) {
  if (css === potted) return colour
  potted = css; pot.canvas.width = pot.canvas.height = 1; pot.fillStyle = css; pot.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = pot.getImageData(0, 0, 1, 1).data
  return colour = [...[r, g, b].map(v => (v / 255) ** 2.2), a / 255]
}

// ---- The leaf ---------------------------------------------------------------------------------------------------------------
type Mount = SoftLeaf['mount']
const active = () => on && !!stage && !!boxes
let mounted: { forward: boolean } | null = null, mountedOn: HTMLElement | null = null
// ---- The leaf first -------------------------------------------------------------------------------------------------------------
/**
 * Where both pages a turn leads to are printed ahead (lookAhead), the leaf goes the moment the turn is asked for, and the
 * reader turns its own page only once the leaf lies and that frame is drawn (Anders, 1 Jan 2027: "as fast and smooth as
 * Folio"). Laying a spread out is 85 to 120 ms of the main thread on a laptop, and what followed it (the page measured
 * again, drawn again, its marks placed) as much again: made when the key was pressed, all of it fell in the leaf's first
 * frames. Now nothing but the leaf's frames runs while it is in the air.
 *
 * The reader's place is the reader's own as ever, and is saved when its page turns: as the leaf lies, or at once if the
 * window is left, anything is pressed, or another turn is asked for (that one is then made as every turn was before).
 * If the reader is not where it was when the leaf went, it is not turned; if it turns to other pages than those
 * printed, the pages it has are printed and shown.
 */
type First = { dir: 1 | -1; a: Ahead; turn: () => void; was: string; front: Texture; came: string[]; landed: boolean; committed: boolean; finish: (() => void) | null; waiting: (() => void)[]; timer: number; /** The leaf's front, small: what is seen through the page on its back, from the frame it lies in. */ through: CanvasTexture | null }
let first: First | null = null
const standsAs = () => `${root?.dataset.bookId}|${root?.dataset.nrLayout}|${placed.length}|${placed.every(p => p.el.isConnected)}|${textOf(0)}|${textOf(1)}`
const FIRST_BLOCKED = '.nr-card, .nr-panel, .nr-selbar, [data-testid="nr-selection-bar"], .lab-passage:is(.is-hearing, .is-inline-hearing), .lab-highlight-stroke[data-highlight-id="nr-first-pass"]'
/** As NrLeafTurn's FIRST and STEP: how far in the leaf is when first drawn, and the most it moves in a frame that came late, ms. */
const FIRST_MS = 1000 / 60, STEP_MS = 40
/**
 * Off (2 Jan 2027). With it, a single turn's leaf is up 1 ms after the key (100 ms without), but a second key within a
 * second of the first then pays the first turn's commit as well: its leaf was 110 to 150 ms later than without. It
 * comes back when a second leaf can go first too (the spread two ahead printed, a turn of the reader's own to offer it).
 */
const LEAF_FIRST: boolean = false
/** When the reader was last asked to turn: its leaf is asked for a task later, and nothing is printed ahead in between. */
let turnAsked = -1e9
function takeTurn(direction: number, turn: () => void): boolean {
  turnAsked = performance.now()
  if (!LEAF_FIRST) return false
  if (first) {
    // Asked for while the leaf is on its way: the reader turns now, under the leaf, and this turn is made from there.
    // Its own leaf waits for that: its pages are printed before it flies, never plain paper in the air.
    first.waiting.push(turn)
    commitFirst()
    return true
  }
  const dir = direction > 0 ? 1 : -1, a = ahead.find(a => a.dir === dir)
  try {
    if (!a || !active() || !spreads() || calm() || turning() || opening || stage!.shut || landing() || atEnd() || pressing || performance.now() < quietTill) return false
    if (a.from !== aheadFrom() || Math.abs(a.k - scale()) >= 0.01 || a.under.missing || a.back.missing || !pictures.includes(a.under) || !pictures.includes(a.back)) return false
    if (document.documentElement.hasAttribute('data-nr-pulling') || !(getSelection()?.isCollapsed ?? true) || root!.querySelector(FIRST_BLOCKED)) return false
    const button = root!.querySelector<HTMLButtonElement>(dir > 0 ? '.lab-page-next' : '.lab-page-prev')
    if (!button || button.disabled || button.getAttribute('aria-disabled') === 'true') return false
    const S = stage!, forward = dir > 0, foldSide: Side = forward ? 1 : 0, heldSide: Side = forward ? 0 : 1, front = S.showing(foldSide)
    ahead = []
    S.clear(forward)
    forwardFirst = forward
    const f: First = first = { dir, a, turn, was: standsAs(), front, came: [...stood], landed: false, committed: false, finish: null, waiting: [], timer: 0, through: null }
    counts.ahead++; counts.first++
    root!.setAttribute('data-nr-b3-turn', '')
    flying.add(front); flying.add(a.under.texture); flying.add(a.back.texture)
    const voice = S.voiceOf(foldSide)
    S.show(foldSide, a.under.texture); S.behind(foldSide, null); S.said(foldSide, null, null)
    // Its time is the turn's own (NrLeafTurn `begin`): a frame's worth on its way in the first frame it is drawn in (at
    // its very start it looks like the page lying still), then as the clock goes, but no further than STEP in a frame
    // while its first frames come late.
    let at = 0, last = 0, late = 0, from = 0
    mark('nr-b3-leaf-up')
    S.fly({
      voice, front: forward ? front : a.back.texture, back: forward ? a.back.texture : front, forward, skew: forward ? .35 : -.35,
      share: () => {
        const t = performance.now()
        if (!last) { at = FIRST_MS; last = t }
        else if (!from) { const took = t - last; last = t; at += Math.min(took, STEP_MS); if (!(took > STEP_MS && ++late < 8)) from = t - at }
        const p = (from ? t - from : at) / TURN_MS
        return p >= 1 ? 'over' : { p, held: false }
      },
      ends: () => true,
      landed: () => {
        f.landed = true; mark('nr-b3-leaf-down')
        S.said(heldSide, null, null); S.show(heldSide, a.back.texture)
        if (!night() && boxes) S.behind(heldSide, f.through = small(front.image as HTMLCanvasElement, false))
        if (f.finish) f.finish()
        else window.setTimeout(() => { try { if (first === f) commitFirst() } catch (error) { fail(error) } }, 0) // after the frame it lies in is drawn
      },
    })
    return true
  } catch (error) { if (first) { first = null; fail(error) } return false }
}
/** The reader turns its page, under the leaf or as it lies. */
function commitFirst() {
  const f = first
  if (!f || f.committed) return
  f.committed = true
  // The 3D book itself went meanwhile: the turn asked for is the flat reader's, if it is still at that book.
  if (!stage || !on) { lostFirst(f); if (root?.isConnected && f.was.startsWith(`${root.dataset.bookId}|${root.dataset.nrLayout}|`)) f.turn(); return }
  if (standsAs() !== f.was) { lostFirst(f); return }
  f.turn()
  // The turn is made before it returns, and its leaf asked for in a task after (adoptFirst). One into another chapter
  // is made when that chapter stands (LabApp turnPage), the old spread held over the reader's page till then
  // (NrLeafTurn `hold`, ten seconds at most); one the reader is not ready for waits its turn there (four seconds at
  // most). The leaf's pages lie printed as long. Where no turn comes of it, the pages the reader has are shown again.
  const from = performance.now()
  const wait = () => { f.timer = window.setTimeout(() => { if (first !== f) return; const waited = performance.now() - from; if (waited < (layerOf()?.childElementCount ? 11_000 : 4500)) wait(); else lostFirst(f) }, 500) }
  if (first === f) wait()
}
/** The reader did not turn to the pages the leaf showed: it has its own printed, whatever they are. */
function lostFirst(f: First) {
  if (first === f) first = null
  window.clearTimeout(f.timer); counts.firstLost++
  if (f.through) { if (stage) stage.behind(f.dir > 0 ? 0 : 1, null); f.through.dispose(); f.through = null }
  for (const t of [f.front, f.a.under.texture, f.a.back.texture]) flying.delete(t)
  if (!stage?.airborne) root?.removeAttribute('data-nr-b3-turn')
  later()
  for (const [i, turn] of f.waiting.splice(0).entries()) window.setTimeout(turn, i * 80)
}
/** The reader has turned (NrLeafTurn asks for its leaf): if to the pages the leaf went to, they are theirs from here on. */
function adoptFirst(layer: HTMLElement, forward: boolean): (() => Animation[]) | null {
  const f = first!, S = stage!, foldSide: Side = forward ? 1 : 0, heldSide: Side = forward ? 0 : 1
  f.committed = true // a turn the reader made by itself: it is not turned again
  flatly(survey)
  if (f.dir !== (forward ? 1 : -1) || !shows(f.a.texts[0], textOf(foldSide)) || !shows(f.a.texts[1], textOf(heldSide))) { lostFirst(f); return null }
  window.clearTimeout(f.timer)
  const { front, a: { under, back }, came } = f, words = [textOf(0), textOf(1)]
  mounted = { forward }; mountedOn = layer
  // They are these pages' prints (their words were checked), known by the pages' own keys; a page with marks in its margin
  // is printed once more where it lies, with them.
  flatly(() => { for (const [sd, p] of [[foldSide, under], [heldSide, back]] as const) { const now = live(sd); p.print = now.signs.length ? '' : now.print } })
  const finish = () => {
    f.finish = null
    if (first === f) first = null
    if (!stage) return
    // What the leaf has on its two sides, each of its pages has behind it from now on.
    if (!night() && boxes) { keepBack(words[heldSide], f.through ?? small(front.image as HTMLCanvasElement, false)); f.through = null; if (came[foldSide]) keepBack(came[foldSide], small(back.canvas, false)) }
    for (const sd of [0, 1] as const) stood[sd] = textOf(sd)
    for (const t of [front, under.texture, back.texture]) flying.delete(t)
    if (!S.airborne) root?.removeAttribute('data-nr-b3-turn')
    setBehind(foldSide); setBehind(heldSide)
    face(foldSide, ofTexture(S.showing(foldSide))); face(heldSide, ofTexture(S.showing(heldSide)))
    later(); lookAhead()
  }
  if (f.landed) finish()
  else { f.finish = finish; first = null } // still in the air (another turn was asked for): the rest when it lies
  for (const [i, turn] of f.waiting.splice(0).entries()) window.setTimeout(turn, i * 80)
  mark('nr-b3-page-turned')
  const timer = document.createElement('i')
  layer.append(timer)
  return () => [timer.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' })]
}
/** Anything pressed, or the window left, while the leaf is on its way: the reader is at its new page before it is handled. */
function firstHands() {
  // Its turn made and no page come of it yet (none held over the reader's either): what is pressed is pressed on the
  // pages the reader has, so those are shown.
  const now = () => { try { if (first && !first.committed) commitFirst(); else if (first && first.landed && !layerOf()?.childElementCount) lostFirst(first) } catch (error) { fail(error) } }
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, e => { if (first && e.isTrusted && !(e instanceof KeyboardEvent && /^(Arrow(Left|Right)|Page(Up|Down)| |Shift|Control|Alt|Meta)$/.test(e.key))) now() }, true)
  window.addEventListener('pagehide', now)
  document.addEventListener('visibilitychange', () => { if (document.hidden) now() })
}

const mountLeaf = (layer: HTMLElement, { folding, held, unfolding, forward }: CurlParts, grip: number): (() => Animation[]) => {
  if (first) { const laid = adoptFirst(layer, forward); if (laid) return laid }
  const S = stage!, foldSide: Side = forward ? 1 : 0, heldSide: Side = forward ? 0 : 1, pulled = layer.querySelector<HTMLElement>(':scope > .is-under')
  forwardFirst = forward
  S.clear(forward)
  mounted = { forward }; mountedOn = layer; root!.setAttribute('data-nr-b3-turn', '')
  const front = S.showing(foldSide)
  const from = (copy: HTMLElement, sd: Side) => { const { width, height } = boxes![sd], at = copy.getBoundingClientRect(); counts.leafPrints++; return paint(free(), [copy], { left: at.left, top: at.top, width, height }, scale(), '') }
  let under: Picture, back: Picture
  flying.add(front)
  if (pulled) {
    layer.append(held, folding, unfolding)
    under = from(pulled, foldSide); flying.add(under.texture)
    back = from(unfolding, heldSide); flying.add(back.texture)
  } else {
    layer.append(held, folding, unfolding)
    // The leaf goes at once: its two new faces are printed in the frames after it has lifted, the page coming into view
    // under it first, its back (seen only past the middle) next. Until then each is plain paper (1 Jan 2027: the two
    // prints before the first frame were the "resistance" at the start of a turn).
    flatly(survey)
    // Printed ahead, in idle time (lookAhead): the leaf goes with both its faces, however quickly it is turned.
    const a = aheadFor(forward ? 1 : -1, textOf(foldSide), textOf(heldSide)), burst = S.airborne > 0
    if (a) {
      under = a.under; back = a.back; flying.add(under.texture); flying.add(back.texture); counts.ahead++
      // They are these pages' prints (their words were checked): known by the pages' own keys, so they are not printed again once they lie.
      under.print = live(foldSide).print; back.print = live(heldSide).print
    }
    else [under, back] = [foldSide, heldSide].map(sd => { const p = paper(free()); flying.add(p.texture); return p })
    const then = [textOf(0), textOf(1)]
    const print = (sd: Side, p: Picture) => {
      // The reader has moved on to other pages since: they are not this leaf's. The page that lies there is printed when it is seen.
      if (!stage || textOf(sd) !== then[sd] || !p.texture.userData.blank) return
      counts.leafPrints++
      flatly(() => { const { roots, print, signs } = live(sd); paint(p, roots, boxes![sd], scale(), print, signs) })
      delete p.texture.userData.blank
    }
    // Not printed ahead (pressed again before the idle time came): while a leaf is still in the air both faces are printed
    // now, as the reader will have moved on before the frames after; else in the frames after, the leaf lifting first.
    if (!a && burst) { print(foldSide, under); print(heldSide, back) }
    else if (!a) afterFrame(() => { print(foldSide, under); afterFrame(() => print(heldSide, back)) })
  }
  const timer = document.createElement('i')
  layer.append(timer)
  const words = [textOf(0), textOf(1)], came = [...stood]
  let track: Animation | null = null, last = 0, onward = !pulled // a pulled leaf goes over only once it is let go that way
  const landed = (over: boolean) => {
    mark('nr-b3-leaf-down')
    if (over) {
      // What the leaf has on its two sides, each of its pages has behind it from now on.
      if (!night() && boxes) { keepBack(pulled ? textOf(heldSide) : words[heldSide], small((front.image as HTMLCanvasElement), false)); if (came[foldSide]) keepBack(came[foldSide], small(back.canvas, false)) }
      for (const sd of [0, 1] as const) stood[sd] = textOf(sd)
    }
    flying.delete(front); flying.delete(under.texture); flying.delete(back.texture)
    if (!S.airborne) root?.removeAttribute('data-nr-b3-turn')
    if (over) { S.said(heldSide, null, null); S.show(heldSide, back.texture); setBehind(heldSide) } else if (S.showing(foldSide) === under.texture) S.show(foldSide, front)
    face(foldSide, ofTexture(S.showing(foldSide))); face(heldSide, ofTexture(S.showing(heldSide)))
    later(); lookAhead()
  }
  const voice = S.voiceOf(foldSide)
  S.show(foldSide, under.texture); if (!pulled) setBehind(foldSide); else S.behind(foldSide, null)
  S.said(foldSide, null, null)
  mark('nr-b3-leaf-up')
  S.fly({
    voice,
    front: forward ? front : back.texture, back: forward ? back.texture : front, forward, skew: grip, // the leaf's own two sides, whichever way it goes
    share: () => {
      if (!track) return { p: 0, held: !!pulled }
      if (pulled && track.playState !== 'idle') onward = track.playState !== 'paused' && track.playbackRate > 0
      if (track.playState !== 'idle') { last = track.effect?.getComputedTiming().progress ?? (track.playState === 'finished' ? 1 : last); return { p: last, held: !!pulled } }
      if (last > .97) return 'over'
      return onward ? null : 'back' // broken off by the next turn, however early: the reader has moved on, so the leaf goes over
    },
    ends: () => pulled ? onward || last > .97 : true,
    landed,
  })
  return () => [track = timer.animate([{ opacity: 0 }, { opacity: 0 }], { duration: TURN_MS, fill: 'both', easing: 'linear' })]
}
/** After the next frame is drawn: what a frame needs first is seen first. */
const afterFrame = (then: () => void) => requestAnimationFrame(() => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); try { then() } catch (error) { fail(error) } }; port2.postMessage(null) })
/** A page not yet printed: plain paper, a few pixels, until its print comes. */
function paper(p: Picture): Picture {
  p.gen++; p.print = ''; p.again = null; p.missing = 0
  const size = [p.canvas.width, p.canvas.height]
  p.canvas.width = 4; p.canvas.height = 4
  const x = p.canvas.getContext('2d', { alpha: false })!
  x.fillStyle = night() ? token('--nr-paper') : '#fff'; x.fillRect(0, 0, 4, 4)
  if (size[0] !== 4 || size[1] !== 4) p.texture.dispose()
  p.texture.needsUpdate = true; p.texture.userData.blank = true; p.texture.userData.leaf = 0
  stage!.texture(p.texture)
  return p
}
const nothing = () => {}
const leaf = {
  book3d: true as const, wanted: () => active(), survey: nothing, shows: () => true, whole: nothing, tooSlow: () => false, ready: nothing, near: nothing, shaded: () => true,
  restroke: () => later(),
  gripAt: (height: number, y: number) => Math.max(-1, Math.min(1, 1 - (2 * y) / height)),
  mount: ((layer: HTMLElement, parts: CurlParts, _tools: unknown, grip: number = .35) => {
    // Lost since the turn was asked for: the old pages fade from over the new.
    try { if (active()) return mountLeaf(layer, parts, parts.forward ? grip : -grip) } catch (error) { fail(error) }
    parts.unfolding.remove(); for (const copy of [parts.held, parts.folding]) { copy.style.visibility = ''; layer.append(copy) }
    return () => [layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' })]
  }) as unknown as Mount,
  /** How much of its turn a leaf has made when the hand has drawn its edge this far in. */
  followEdge: (width: number) => {
    if (!stage) return (distance: number) => Math.min(1, distance / width)
    const S = stage, { forward } = mounted!, start = S.edgeAt(0, forward), way = forward ? -1 : 1
    return (distance: number) => { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const t = (a + b) / 2; if ((S.edgeAt(t, forward) - start) * way < distance) a = t; else b = t } return (a + b) / 2 }
  },
}
/** NrLeafTurn and what it loads ask for their leaf here: the book's own while it stands, the flat one otherwise. */
function lendLeaf() {
  let flatLeaf = (window as { nrSoftLeaf?: SoftLeaf }).nrSoftLeaf
  Object.defineProperty(window, 'nrSoftLeaf', { configurable: true, get: () => { if (!active()) return flatLeaf; flatForNow(); return leaf }, set: value => { flatLeaf = value } })
}

// ---- A page's edge, and the window's --------------------------------------------------------------------------------------------
/** Which page the pointer is at the outer edge of, or beside, and how high up it. */
function edgeAt(e: PointerEvent, pressed = false): { way: 1 | -1; y: number } | null {
  // A finger has no place to rest: it is at an edge only while it presses there, on bare paper, and not where Safari takes a swipe for its own.
  const finger = e.pointerType !== 'mouse'
  if (finger && (!pressed || Math.min(e.clientX, innerWidth - e.clientX) < 20 || !(e.target instanceof Element) || e.target.closest('.lab-hearing-line, .nr-half-title, .nr-part-title, input, textarea, select, [contenteditable="true"], [role="button"]'))) return null
  if (!active() || turning() || stage!.zoom > 1.02 || !onBook(e.target) || !(getSelection()?.isCollapsed ?? true)) return null
  if ((e.target as Element).closest('button:not(.lab-page-turn-btn), a, .nr-margin-number') || document.documentElement.hasAttribute('data-nr-pulling') || root!.querySelector('.nr-card, .nr-selbar, .nr-panel, .lab-highlight-stroke[data-highlight-id="nr-first-pass"]')) return null
  const way = e.clientX > innerWidth / 2 ? 1 : -1, sd = way > 0 ? 1 : 0, [rim, top] = stage!.seenAt(sd, sd, 0), [low, foot] = stage!.seenAt(sd, sd, 1)
  const out = (e.clientX - (way > 0 ? Math.min(rim, low) : Math.max(rim, low))) * way
  if (out < (finger ? -58 : -22) || out > 64 || e.clientY < top || e.clientY > foot) return null
  const button = root!.querySelector<HTMLButtonElement>(way > 0 ? '.lab-page-next' : '.lab-page-prev')
  return button && !button.disabled && button.getAttribute('aria-disabled') !== 'true' ? { way, y: 1 - 2 * (e.clientY - top) / (foot - top) } : null
}
/** The page whose number is pressed. */
function folioAt(e: PointerEvent): Side | null {
  if (!active() || turning() || !(e.target instanceof Element) || !onBook(e.target) || e.target.closest('button, a, .nr-margin-number')) return null
  for (const sd of [0, 1] as const) {
    const number = pageOf(sd)?.querySelector('.nr-folio')
    if (!number?.textContent) continue
    const text = document.createRange(); text.selectNodeContents(number)
    const at = text.getBoundingClientRect(), wide = Math.max(8, 26 - at.width / 2)
    if (at.width && e.clientX > at.left - wide && e.clientX < at.right + wide && e.clientY > at.top - 13 && e.clientY < at.bottom + 15) return sd
  }
  return null
}
function edges() {
  let press: { way: 1 | -1 | 0; sd: Side; x: number; y: number } | null = null
  /** A pressed edge is up further than one the pointer rests at (stage.ts, PEEL), from the press until it is let go, turned or drawn in. */
  let peeled = false, peelOver = 0
  const at = (e: PointerEvent | null) => {
    if (peeled && e?.buttons) return // still pressed: a hand drawing it inward takes it as it is
    const number = !!e && !e.buttons && e.pointerType === 'mouse' && folioAt(e) !== null, edge = e && !e.buttons && !number ? edgeAt(e) : null
    root?.toggleAttribute('data-nr-b3-number', number)
    stage?.lift(edge?.way ?? 0, edge?.y)
    root?.toggleAttribute('data-nr-b3-lift', !!edge)
  }
  /** Let go, or taken for something else: the edge lies as the pointer now has it. A leaf in the air has taken it along. */
  const unpeel = (e: PointerEvent | null) => { if (!peeled) return; peeled = false; window.clearTimeout(peelOver); if (!stage?.airborne) at(e) }
  /** The turn a click asked for never came: the edge does not stay up. */
  const peelEnds = () => { window.clearTimeout(peelOver); peelOver = window.setTimeout(() => { peeled = false; if (stage && !stage.airborne && stage.edge.to > 1) stage.lift(0) }, 1200) }
  window.addEventListener('pointermove', e => {
    if (!root || !stage) return
    if (peeled && !e.buttons && e.pointerType === 'mouse') unpeel(e) // let go where the browser could not say
    if (press) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) press = null; return }
    at(e)
  }, { capture: true, passive: true })
  document.documentElement.addEventListener('pointerleave', () => { at(null) })
  window.addEventListener('keydown', () => { peeled = false; at(null) }, true)
  // A press on a page's edge peels it at once; a click there turns the page, and does nothing else there; one on a page's number has it tell how far in the reader is. Drawn inward, it is leafPull's.
  window.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary) { press = null; unpeel(null); return }
    const sd = folioAt(e), edge = sd === null ? edgeAt(e, true) : null, at = { x: e.clientX, y: e.clientY }
    press = sd !== null ? { way: 0, sd, ...at } : edge && e.pointerType === 'mouse' ? { way: edge.way, sd: 0, ...at } : null
    if (edge) { peeled = true; window.clearTimeout(peelOver); stage!.lift(edge.way, edge.y, true) }
    if (press) e.stopPropagation()
  }, true)
  window.addEventListener('mousedown', e => { if (press) { e.preventDefault(); e.stopPropagation() } }, true)
  for (const type of ['pointerup', 'mouseup'] as const) window.addEventListener(type, e => { if (press) e.stopPropagation() }, true)
  window.addEventListener('pointerup', e => { if (press?.way) peelEnds(); else unpeel(e) }, true)
  window.addEventListener('pointercancel', () => { press = null; unpeel(null) }, true)
  window.addEventListener('contextmenu', () => unpeel(null), true)
  window.addEventListener('blur', e => { if (e.target === window) unpeel(null) })
  window.addEventListener('click', e => {
    const was = press
    press = null
    if (!was || !e.detail) return
    e.preventDefault(); e.stopImmediatePropagation()
    if (was.way) { peeled = false; peelEnds(); turnPage(was.way) } else window.dispatchEvent(new CustomEvent('nr-book3d-number', { detail: was.sd }))
  }, true)
}

// ---- Two fingers --------------------------------------------------------------------------------------------------------------
const onBook = (target: EventTarget | null) => target instanceof Element && !target.closest('.nr-header, .nr-foot, [role="dialog"], .nr-card, .nr-b3-fit, textarea, input, select')
  && (!!target.closest('.lab-page-wrap, .nr-margin-numbers, .lab-page-turn, .nr-room') || target.matches('.lab, .lab-body, .lab-bottom-chrome, body, html'))
let sharpening = 0
function zoomTo(z: number, x: number, y: number, instant = false) {
  if (!stage) return
  stage.zoomTo(z < 1.02 ? 1 : z, x, y, instant)
  window.clearTimeout(sharpening); sharpening = window.setTimeout(later, 260) // the print is drawn again for the size it is now seen at
}
/** Flat has a little hold, so it is easy to find again. */
let leaning = 0, aside = 0
function tiltBy(v: number) { leaning = Math.max(TILT[0], Math.min(TILT[1], leaning + v)); setBook3d({ tilt: Math.abs(leaning) < 1.2 ? 0 : leaning }) }
const turnBy = (v: number) => { aside = Math.max(TURN[0], Math.min(TURN[1], aside + v)); setBook3d({ turn: Math.abs(aside) < 1.2 ? 0 : aside }) }
const turnPage = (d: number) => root?.querySelector<HTMLButtonElement>(d > 0 ? '.lab-page-next' : '.lab-page-prev')?.click()
/** How long the wheel is still, ms, before what comes after a turn is a new swipe. */
const QUIET = 260
/** What must be able to stop a scroll is listened for only while the book stands: a browser waits for such a listener before it moves anything. */
const gripped: [string, (e: never) => void, AddEventListenerOptions][] = []
let gripping = false
const gripOn = <T extends Event>(type: string, hear: (e: T) => void, how: AddEventListenerOptions) => { gripped.push([type, hear, how]) }
function grips(now: boolean) {
  if (now === gripping) return
  gripping = now
  for (const [type, hear, how] of gripped) if (now) window.addEventListener(type, hear as EventListener, how); else window.removeEventListener(type, hear as EventListener, how)
}
function hands() {
  window.addEventListener('pointerdown', e => { if (e.isTrusted && e.button === 0 && active() && onBook(e.target)) pressing = true }, true)
  const letUp = () => {
    if (!pressing) return
    pressing = false
    const again = [...pressedAgain]; pressedAgain.clear()
    for (const p of again) p.again?.()
    if (printAfterPress) { printAfterPress = false; later() }
  }
  for (const type of ['pointerup', 'pointercancel', 'blur'] as const) window.addEventListener(type, letUp, true)
  for (const type of ['pointerdown', 'mousedown', 'click', 'keydown'] as const) window.addEventListener(type, e => {
    if (!e.isTrusted || !hushed(e) || !(e instanceof KeyboardEvent ? /^(Arrow|Page| $|Enter$)/.test(e.key) : onBook(e.target) || (e.target as Element)?.closest?.('.nr-front'))) return
    if (e instanceof KeyboardEvent) {
      if (!opening && !stage?.shut) return // only the quiet after opening: the key is the reader's
      if (/^(Arrow(Left|Right)|Page(Up|Down)| )$/.test(e.key) && !e.repeat) keyLater = { key: e.key, shiftKey: e.shiftKey }
    }
    if (type !== 'pointerdown') e.preventDefault()
    e.stopImmediatePropagation()
  }, true)
  let roll: { t: number; x: number; y: number; kind: '' | 'turn' | 'tilt' | 'wheel'; done: boolean; at: number; push: number; low: number } | null = null
  gripOn<WheelEvent>('wheel', e => {
    if (!active() || !onBook(e.target)) return
    e.preventDefault(); e.stopPropagation()
    if (hushed(e)) { roll = { t: e.timeStamp, x: 0, y: 0, kind: 'turn', done: true, at: e.timeStamp, push: Math.abs(e.deltaX), low: Math.abs(e.deltaX) }; return }
    const unit = e.deltaMode === 1 ? 32 : 1, dx = e.deltaX * unit, dy = e.deltaY * unit, t = e.timeStamp
    if (e.ctrlKey || e.metaKey) { zoomTo(Math.min(MAX_ZOOM, stage!.zoom * Math.exp(-Math.max(-60, Math.min(60, dy)) * .0095)), e.clientX, e.clientY, true); return }
    if (stage!.zoom > 1.001) { stage!.panBy(-dx, -dy, true); return }
    // One swipe turns one leaf (owner video 4, 1 Jan 2027: one swipe turned two or three). After a turn its glide is
    // the same swipe until the wheel has been still for QUIET ms: a busy moment that holds the events back is no new swipe.
    if (!roll || t - roll.t > (roll.done && roll.kind === 'turn' ? QUIET : 170)) { roll = { t, x: 0, y: 0, kind: e.deltaMode === 1 || (!dx && Math.abs(dy) >= 80 && Number.isInteger(e.deltaY)) ? 'wheel' : '', done: false, at: 0, push: 0, low: Infinity }; leaning = book3dSettings().tilt; aside = book3dSettings().turn }
    const q = roll, push = Math.abs(dx); q.t = t; q.x += dx; q.y += dy
    // A new, hard swipe while the last one still glides: the glide has died away almost to nothing, and the fingers push hard again.
    if (q.done) q.low = Math.min(q.low, push)
    if (q.done && q.kind === 'turn' && t - q.at > 200 && q.low <= 4 && push >= 24 && push > q.push * 1.5) { q.done = false; q.x = dx; q.low = Infinity }
    q.push = push
    if (!q.kind && Math.hypot(q.x, q.y) > 6) q.kind = Math.abs(q.x) > Math.abs(q.y) ? 'turn' : 'tilt'
    if (e.altKey) { q.kind = 'tilt'; turnBy(dx * .05) }
    if (q.kind === 'tilt') tiltBy(-dy * .035)
    else if (!q.done && (q.kind === 'wheel' || Math.abs(q.x) > 45)) { q.done = true; q.at = t; turnPage(q.kind === 'wheel' ? dy : q.x) }
  }, { capture: true, passive: false })
  // Safari tells of a trackpad's pinch in its own way.
  let from = 1
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) gripOn(type, event => {
    const e = event as Event & { scale: number; clientX: number; clientY: number }
    if (!active() || !onBook(e.target)) return
    e.preventDefault()
    if (fingers.size) return
    if (type === 'gesturestart') from = stage!.zoom; else if (type === 'gesturechange') zoomTo(Math.min(MAX_ZOOM, from * e.scale), e.clientX, e.clientY, true)
  }, { passive: false })
  // On glass: two fingers apart or together zoom, up or down together tilt. Zoomed in, one finger moves the book.
  const fingers = new Map<number, { x: number; y: number; x0: number; y0: number; target: Element }>()
  let grip: { d: number; mx: number; my: number; z: number; tilt: number; turn: number; kind: '' | 'zoom' | 'tilt' } | null = null, taken = false, panning = false
  const letReaderGo = () => { taken = true; for (const [pointerId, f] of fingers) f.target.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, cancelable: true, pointerId, pointerType: 'touch', clientX: f.x, clientY: f.y })); window.getSelection()?.removeAllRanges() }
  const both = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 } }
  const own = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation() }
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || !e.isTrusted && !e.isPrimary && !fingers.size || !active() || !onBook(e.target)) return
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, target: e.target as Element })
    if (fingers.size === 2) { if (!taken) letReaderGo(); panning = false; grip = { ...both(), z: stage!.zoom, tilt: book3dSettings().tilt, turn: book3dSettings().turn, kind: stage!.zoom > 1.02 ? 'zoom' : '' } }
    if (taken) own(e)
  }, true)
  window.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId)
    if (!f || !active()) return
    const dx = e.clientX - f.x, dy = e.clientY - f.y
    f.x = e.clientX; f.y = e.clientY
    if (grip && fingers.size >= 2) {
      const now = both()
      if (!grip.kind) { if (Math.abs(now.d / grip.d - 1) > .07) { grip.kind = 'zoom'; Object.assign(grip, now) } else if (Math.hypot(now.mx - grip.mx, now.my - grip.my) > 14) { grip.kind = 'tilt'; grip.mx = now.mx; grip.my = now.my } }
      if (grip.kind === 'zoom') { stage!.panBy(now.mx - grip.mx, now.my - grip.my, true); grip.mx = now.mx; grip.my = now.my; zoomTo(Math.min(MAX_ZOOM, grip.z * now.d / grip.d), now.mx, now.my, true) }
      else if (grip.kind === 'tilt') { const v = Math.max(TILT[0], Math.min(TILT[1], grip.tilt + (now.my - grip.my) * .08)); const w = Math.max(TURN[0], Math.min(TURN[1], grip.turn - (now.mx - grip.mx) * .08)); setBook3d({ tilt: Math.abs(v) < 1.2 ? 0 : v, turn: Math.abs(w) < 1.2 ? 0 : w }) }
    } else if (stage!.zoom > 1.02 && !taken && Math.hypot(f.x - f.x0, f.y - f.y0) > 8 && !root!.querySelector('.lab-highlight-stroke[data-highlight-id="nr-first-pass"]')) { letReaderGo(); panning = true }
    else if (panning) stage!.panBy(dx, dy, true)
    if (taken) own(e)
  }, true)
  const up = (e: PointerEvent) => {
    if (!e.isTrusted && e.type === 'pointercancel' && taken) return
    if (!fingers.delete(e.pointerId)) return
    if (taken) own(e)
    grip = null
    if (!fingers.size) { taken = panning = false }
  }
  window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true)
  for (const type of ['touchstart', 'touchmove', 'touchend'] as const) gripOn<TouchEvent>(type, e => { if (taken || (active() && e.touches.length > 1 && onBook(e.target))) { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation() } }, { capture: true, passive: false })
}

// ---- Start ---------------------------------------------------------------------------------------------------------------------
let numbersTimer = 0, cardsAsked = 0
/** Cards lie down again once in a frame, however many of their parts changed. */
const cardsMoved = () => { if (!cardsAsked) cardsAsked = requestAnimationFrame(() => { cardsAsked = 0; if (on) lieDown() }) }
/** How many of the page's faces are in. */
const loadedFaces = () => { let n = 0; document.fonts?.forEach(face => { if (face.status === 'loaded') n++ }); return n }
const inWord = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest('.lab-hearing-word')
function watch() {
  const found = document.querySelector<HTMLElement>('.lab[data-new-reader="1"]')
  if (!found) {
    // A page without the new reader (a reader's PDF, an error before it) keeps nothing of the stage.
    if (stage && document.documentElement.dataset.book3dWait === undefined) leave()
    window.setTimeout(watch, 120); return
  }
  root = found
  root.addEventListener('click', e => { if (rolled && e.target instanceof Element && e.target.closest('[data-option="two-page"], [data-option="compare"]:not([aria-disabled])')) swap() }, true)
  new MutationObserver(records => {
    const as = root!.dataset.nrLayout
    if (on && as === 'margin' || rolled && as !== 'margin' && spreads()) swap() // before any of it is seen
    let page = false, word = false, numbers = false
    for (const r of records) {
      const el = r.target as Element
      if (el === root) { if (r.attributeName === 'data-theme' || r.attributeName === 'data-nr-layout' || r.attributeName === 'data-nr-settled' || r.attributeName === 'data-nr-ribbon' || r.attributeName === 'data-nr-scroll' || r.attributeName === 'data-nr-scroll-open' || r.attributeName === 'data-nr-front' || r.attributeName === 'data-nr-fly' || r.attributeName === 'data-nr-fly-boot' || r.attributeName === 'data-reader-ready' || r.attributeName === 'data-eink') { page = true; if (r.attributeName === 'data-theme' || r.attributeName === 'data-nr-layout' || r.attributeName === 'data-eink') ahead = [] }; continue }
      if (r.attributeName === 'style' && placed.some(p => p.el === el)) continue
      if (el instanceof Element && el.closest('.nr-header')) continue
      if (r.type === 'childList' && !on && document.documentElement.dataset.book3dWait !== undefined) page = true
      if (r.type === 'childList' && (el === root || (el as Element).matches?.('.nr-card, .nr-card *'))) cardsMoved()
      if (landing() && (el instanceof Element ? el : r.target.parentElement)?.closest('.nr-front-title')) { page = true; continue }
      const wrap = el instanceof Element ? el.closest('.lab-page-wrap') : r.target.parentElement?.closest('.lab-page-wrap')
      // A margin number placed again where the leaning page is now seen (tellMoved) stands at the same spot of the page:
      // it is looked at once it has come to rest, not at every step (signsOf).
      if (!wrap) { if (el instanceof Element && el.closest('.nr-margin-numbers')) { if (r.type === 'attributes' && r.attributeName === 'style') numbers = true; else page = true } continue }
      if (r.type === 'attributes' && (r.attributeName === 'class' || r.attributeName === 'data-testid') && inWord(r.target)) { word = true; continue }
      if (r.type === 'childList' && inWord(r.target)) { word = true; continue }
      page = true
    }
    if (page) later()
    else if (numbers) { window.clearTimeout(numbersTimer); numbersTimer = window.setTimeout(later, 250) }
    if (records.some(r => r.attributeName === 'data-nr-layout')) for (const ms of [900, 2600]) window.setTimeout(later, ms) // looked over once more when all of it is in
    if (word) hear()
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'src', 'data-theme', 'data-nr-layout', 'data-nr-settled', 'data-nr-ribbon', 'data-nr-scroll', 'data-nr-scroll-open', 'data-nr-front', 'data-nr-fly', 'data-nr-fly-boot', 'data-reader-ready', 'data-eink', 'data-nr-surface', 'data-tail-full', 'data-testid', 'data-print'] })
  window.addEventListener('resize', () => { stage?.settle(); resizeBegins(); later(); window.setTimeout(later, 250) })
  // Seen again after another app or tab: a browser may have let go of the picture meanwhile, and nothing else draws it.
  for (const [from, type] of [[document, 'visibilitychange'], [window, 'pageshow']] as const) from.addEventListener(type, () => { if (!document.hidden) stage?.wake() })
  // On paper stands the chapter laid out for it (print/printPaper.ts); asked for before that is there, the reader's own page, with its ink.
  window.addEventListener('beforeprint', () => { if (!document.querySelector('.tinct-print')) leave() })
  window.addEventListener('afterprint', () => later())
  // Only when a face has come that was not there: Safari says `loadingdone` again for faces it already has (seen three
  // seconds after a window was made smaller, 2 Jan 2027), and both pages were printed again and faded in, the same as before.
  let facesIn = loadedFaces()
  document.fonts?.addEventListener?.('loadingdone', () => { const now = loadedFaces(); if (now === facesIn) return; facesIn = now; counts.fonts++; for (const p of pictures) p.print = ''; later() })
  // A link or button in the page is not printed again for the pointer over it: both pages were, on the way in and out (1 Jan 2027).
  onBook3d(() => { if (stage) choose(); if (on) lieDown() })
  // What opens from the bar hangs from its own pill (book3d.css): where that pill stands is told before the press does its work.
  root.addEventListener('click', e => {
    if (!(e.target instanceof Element) || !e.target.closest('.nr-header')) return
    const icons = root!.querySelector<HTMLElement>('.nr-header-icons'), line = root!.querySelector<HTMLElement>('.nr-header-line')?.getBoundingClientRect()
    if (root!.querySelector('.nr-panel.is-desktop:not([data-panel="chat"])')) return // a pill already opened out
    if (icons) root!.style.setProperty('--nr-b3-icons', `${icons.offsetWidth}px`)
    if (line) root!.style.setProperty('--nr-b3-line', `${line.width}px`)
    if (line) root!.style.setProperty('--nr-b3-mid', `${line.left + line.width / 2}px`)
  }, true)
  root.addEventListener('scroll', onScroll, { capture: true, passive: true })
  later()
}
setFlatPage(measure => active() ? flatly(measure) : measure())
setLeafFirst(takeTurn)
setBook3dCaughtUp(() => stage ? stage.caughtUp() : Promise.resolve(true))
Object.assign(window, { nrBookOpening: bookOpening, nrTurnToEnd: turnToEnd })
if (document.documentElement.dataset.book3dWait !== undefined) setTable()
else void makePaper().catch(() => {})
lendLeaf(); hands(); firstHands(); edges(); watch()
Object.assign(window, { __book3d: { counts, leafFirst: LEAF_FIRST, faces, resizeTrace, get stage() { return stage }, get on() { return on }, zoomTo, refresh, pictures, /** The ways a spread is printed ahead for the pages as they lie now (1 on, -1 back). */ get ahead() { return on && stage ? ahead.filter(a => a.from === aheadFrom() && Math.abs(a.k - scale()) < 0.01).map(a => a.dir) : [] }, get placed() { return placed }, get boxes() { return boxes }, flatly, flyIn, leafOver, set: setBook3d } })
