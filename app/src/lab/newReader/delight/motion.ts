/**
 * The leather book's motion (Anders, 16 Dec 2026), ported verbatim from the design reference
 * `docs/design/leather-book-2026-12-11/delight/delight.js`: easing, the leaf's bend, and every opening's timeline as a
 * pure function of time. Nothing here touches the DOM; the drawing modules read these values. Every value is relative
 * to the book's page block `G` (W, H, mid: the two-page block's width, height and middle) or to the window, exactly as
 * the reference reads them, so a frame at time t matches the reference's frame at t (delight.parity.test.ts).
 */

// ——— helpers (delight.js `clamp`, `lerp`, `seg`, `bezier`, `E`, `EMPH`) ————————————————————————————————————————————
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
/** CSS cubic-bezier(), solved for x (Newton, 10 steps, 1e-6). */
export function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  const X = (t: number) => ((ax * t + bx) * t + cx) * t, Y = (t: number) => ((ay * t + by) * t + cy) * t, dX = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x: number) => { x = clamp(x); let t = x; for (let i = 0; i < 10; i++) { const d = X(t) - x; if (Math.abs(d) < 1e-6) break; t = clamp(t - d / (dX(t) || 1e-6)) } return Y(t) }
}
export const E = { inOut: bezier(.45, 0, .2, 1), out: bezier(.22, .8, .24, 1), turn: bezier(.36, .02, .2, 1), back: bezier(.3, 1.45, .5, 1), in: bezier(.5, 0, .9, .5) }
/** Eases out of the card, long gentle settle onto the page (the phone's opening). */
export const EMPH = bezier(.35, 0, .15, 1)
/** The top bar's quiet state: what a page turn leaves (title · chapter, faint). */
export const QUIET = .5
/** Viewer distance (px): how much a lifted leaf grows toward you. */
export const D = 5600

// ——— the leaf's bend (delight.js `pageBend`, `turnPhi`, `rigidPhi`) ————————————————————————————————————————————————
export type Phi = (u: number) => number
/** A page turning: the free edge leads as it lifts, and trails as it falls (air under it). */
export const pageBend = (p: number) => .95 * Math.sin(2 * Math.PI * p) + .25 * Math.sin(Math.PI * p)
export const turnPhi = (p: number, w: number, ease = E.turn, k = 1): Phi => { const e = ease(p), b = pageBend(p) * k; return (u) => clamp(Math.PI * e - b / 2 + b * u / w, 0, Math.PI) }
export const rigidPhi = (p: number, ease = E.inOut): Phi => { const a = Math.PI * ease(p); return () => a }

// ——— geometry ———————————————————————————————————————————————————————————————————————————————————————————————————————
/** The book's page block on screen, as delight.js `geom()` reads it. `ov`: the board's overhang round the pages. */
export interface BookGeom { W: number; H: number; mid: number; L: number; T: number; phone: boolean; ov: { l: number; r: number; t: number; b: number } }
export function bookGeom(box: { x: number; y: number; w: number; h: number }, phone = false): BookGeom {
  const { w: W, h: H } = box
  return { W, H, mid: W / 2, L: box.x, T: box.y, phone, ov: { l: .0224 * H, r: .0247 * H, t: .0067 * H, b: .0135 * H } }
}
export interface Rect { x: number; y: number; w: number; h: number }
/** The closed book's rect in the reader: the right half of the block and its board, shifted left by W/4 on the desktop. */
export function closedBookRect(G: BookGeom): Rect {
  const shift0 = G.phone ? 0 : -G.W / 4
  return { x: G.L + G.mid + shift0, y: G.T - G.ov.t, w: G.W / 2 + G.ov.r, h: G.H + G.ov.t + G.ov.b }
}

// ——— the leaf's strips (delight.js `Leaf.set`) ———————————————————————————————————————————————————————————————————
export interface LeafStrip { x: number; y: number; sx: number; f: number; width: number; front: boolean; tone: number }
export interface LeafShadow { opacity: number; left?: number; width?: number; a?: number; ws?: number; side?: 'r' | 'l' }
/**
 * Places a leaf of `n` strips (`du` wide each) hinged at the spine, bent by `phi`, foreshortened with perspective `D`
 * toward the viewer at (innerWidth / 2, innerHeight × .46), lit from the upper left. `ox`, `oy`: the hinge's top on
 * screen; `dir` 1 a leaf lying on the right, −1 on the left. Exactly the arithmetic of the reference's `Leaf.set`.
 * `flat`: no perspective, the leaf keeps its page's height as it turns (a page, not a board; see LeafView).
 */
export function leafStrips(phi: Phi, o: { n: number; du: number; dir: 1 | -1; ox: number; oy: number; innerWidth: number; innerHeight: number; W: number; castShadow: boolean; flat?: boolean }): { strips: LeafStrip[]; shadow: LeafShadow } {
  const { n, du, dir } = o
  const vx = dir * (o.innerWidth / 2 - o.ox), vy = o.innerHeight * .46 - o.oy
  const pts: Array<[number, number, number]> = [[0, 0, 0]]; let x = 0, z = 0
  for (let i = 0; i < n; i++) { const a = phi((i + .5) * du); x += du * Math.cos(a); z += du * Math.sin(a); pts.push([x, z, a]) }
  const P = (k: number): [number, number] => { const f = o.flat ? 1 : D / (D - pts[k][1]); return [vx + (pts[k][0] - vx) * f, f] }
  const Lx = -.42 * dir, Lz = .9075
  const tone = (a: number, front: boolean) => {
    const lam = (front ? 1 : -1) * (-Math.sin(a) * Lx + Math.cos(a) * Lz) / Lz
    return lam < 1 ? 1 - Math.min(.45, (1 - lam) * .3) : 1 + Math.min(.12, (lam - 1) * .5)
  }
  const strips: LeafStrip[] = []
  let [Xa, fa] = P(0)
  for (let i = 0; i < n; i++) {
    const [Xb, fb] = P(i + 1), a = pts[i + 1][2], f = (fa + fb) / 2
    const sx = (Xb - Xa) / du
    const front = Math.cos(a) >= 0
    strips.push({ x: Xa, y: vy * (1 - f), sx, f, width: du + Math.min(60, 1.6 / Math.max(.03, Math.abs(sx))), front, tone: Number(tone(a, front).toFixed(3)) })
    Xa = Xb; fa = fb
  }
  const ze = pts[n][1], Xe = P(n)[0], pw = o.W / 2
  if (!o.castShadow || ze < .5) return { strips, shadow: { opacity: 0 } }
  const a = .34 * clamp(ze / 110), ws = 6 + ze * .5
  if (Xe >= 0) { const x1 = Math.min(pw, Xe + ws); return { strips, shadow: { opacity: 1, left: Xe, width: Math.max(0, x1 - Xe), a, ws, side: 'r' } } }
  const x0 = Math.max(-pw, Xe - ws)
  return { strips, shadow: { opacity: 1, left: x0, width: Math.max(0, Xe - x0), a, ws, side: 'l' } }
}

// ——— Book: the opening on the table (delight.js `S.open`) ————————————————————————————————————————————————————————
export interface OpenFrame {
  po: number; pf: number; shift: number
  /** The board's angle (rigid), radians; shown while po < 1. */
  board: number; boardShown: boolean
  /** The book is cut at the spine (a closed book is its right half) while the board is closed. */
  clipRight: boolean
  pasteShown: boolean; flyShown: boolean
  /** The flyleaf's bend while it turns. */
  fly: Phi | null
  /** The line under the book: no part of the opening; simply there once the first page lies open. */
  footShown: boolean
  /** Which pages lie under: before the turn the flyleaf (title page) on the right; from its start the first spread. */
  pages: 'flyleaf' | 'first'
  /** The turn tab's opacity, and whether the pointer is on it (the reference's pointer path). */
  tab: number; tabHot: boolean
}
export const OPEN_DUR = 5200
/** `variant` 'after': first opening (endpaper, flyleaf); 'return': back to your page. `flyW`: the flyleaf's width. */
export function openFrame(t: number, G: BookGeom, variant: 'after' | 'return', flyW: number): OpenFrame {
  const po = seg(t, 600, 1800)
  const shift = G.phone ? 0 : -(G.W / 4) * (1 - E.inOut(po))
  const board = Math.PI * E.inOut(po)
  if (variant === 'return') {
    return { po, pf: 0, shift, board, boardShown: po < 1, clipRight: po < 1, pasteShown: false, flyShown: false, fly: null, footShown: po >= 1, pages: 'first', tab: 0, tabHot: false }
  }
  const pf = seg(t, 3300, 4020)
  return {
    po, pf, shift, board, boardShown: po < 1, clipRight: po < 1,
    pasteShown: po >= 1 && pf < 1, flyShown: pf > 0 && pf < 1, fly: pf > 0 && pf < 1 ? turnPhi(pf, flyW) : null,
    footShown: pf >= 1, pages: pf > 0 ? 'first' : 'flyleaf',
    tab: po >= 1 ? E.inOut(seg(t, 1900, 2050)) * (1 - seg(t, 3300, 3450)) : 0, tabHot: t >= 3050 && t < 3400,
  }
}

// ——— the flight from the shelf (delight.js `S.fromlib`) ——————————————————————————————————————————————————————————
export interface FlightFrame {
  lift: number; p: number; e: number; arc: number
  shelf: { brightness: number; blur: number; opacity: number }
  /** The card on the shelf is hidden (its slot empty) once it is lifted. */
  cardHidden: boolean
  /** The reader's closed book, coming up under the flying one. */
  under: number
  /** The top bar: it comes with the room, quiet. */
  bar: number
  fly: boolean
  R: Rect; rot: number; sc: number; shadow: number; wrapOpacity: number
  /** The board's front darkens as it turns from the light. */
  brightness: number
  /** The opening's own time once the book has landed (S.open runs from t − 1520 + 450), else 0. */
  openT: number
}
export const FROMLIB_DUR = { after: 6300, return: 3300 } as const
export function flightFrame(t: number, A: Rect, B: Rect, phone = false): FlightFrame {
  const lift = E.out(seg(t, 500, 640)), p = seg(t, 620, 1520), e = E.inOut(p), arc = Math.sin(Math.PI * p)
  const q = seg(t, 620, 1300)
  const R = { x: lerp(A.x, B.x, e), y: lerp(A.y, B.y, e) - (phone ? 30 : 46) * arc - 6 * lift * (1 - p), w: lerp(A.w, B.w, e), h: lerp(A.h, B.h, e) }
  const rot = -24 * arc
  return {
    lift, p, e, arc,
    shelf: { brightness: 1 - .5 * q, blur: Number((5 * q).toFixed(2)), opacity: 1 - seg(t, 1050, 1500) },
    cardHidden: t > 500,
    under: seg(t, 1440, 1520),
    bar: QUIET * E.inOut(seg(t, 1250, 1600)),
    fly: t >= 500 && t < 1660,
    R, rot, sc: 1 + .03 * lift * (1 - p) + .04 * arc, shadow: .25 + .5 * lift + .4 * arc,
    wrapOpacity: 1 - seg(t, 1520, 1660),
    brightness: Number((1 - .45 * Math.sin(Math.abs(rot) * Math.PI / 180)).toFixed(3)),
    openT: t >= 1520 ? t - 1520 + 450 : 0,
  }
}
/** The flying book's box: fore-edge depth T = 7.5% of the board's width; drop shadow on the wrapper. */
export function flightBox(R: Rect, shadow: number): { T: number; filter: string; perspectiveOrigin: string } {
  return {
    T: R.w * .075,
    filter: `drop-shadow(0 ${3 + 18 * shadow}px ${4 + 22 * shadow}px rgba(10,8,4,${.25 + .25 * shadow}))`,
    perspectiveOrigin: `${R.x + R.w / 2}px ${R.y + R.h / 2}px`,
  }
}

// ——— the turn tab's rules (delight.js `S.turntab`) ———————————————————————————————————————————————————————————————
export function turnTabFrame(t: number): { opacity: number; hot: boolean; page: 'start' | 'next' } {
  const over = (t >= 320 && t < 1700) || t >= 3550
  const o = t < 1700 ? E.inOut(seg(t, 320, 470)) : t < 3550 ? 1 - E.inOut(seg(t, 1700, 1850)) : E.inOut(seg(t, 3550, 3700))
  return { opacity: over || t < 1850 ? o : 0, hot: t >= 950 && t < 1650, page: t >= 2400 ? 'next' : 'start' }
}

// ——— Scroll mode (delight.js `scrollGeo`, `S.fromlib.scrollFrame`, `S.scrollread`, `S.scrollend`, `placeEnd`) ——————
export interface ScrollGeo { sx: number; sw: number; top: number; d: number; bot: number; book: Rect }
export function scrollGeo(innerWidth: number, innerHeight: number): ScrollGeo {
  const sx = 117, sw = Math.min(946, innerWidth - 494), top = 58, d = 30, bot = innerHeight - 46
  return { sx, sw, top, d, bot, book: { x: sx + sw / 2 - 150, y: 96, w: 300, h: 420 } }
}
/** The lower roller belongs to the chapter's end: its top 56 px under the end line, moving with the text. */
export function lowerRollerTop(g: ScrollGeo, endTop: number, endHeight: number, scrollTop: number): number {
  const sheetTop = g.top + g.d / 2
  return sheetTop + endTop + endHeight + 56 - scrollTop - g.d / 2
}
export function placeEndFrame(g: ScrollGeo, y: number, innerHeight: number): { rollerTop: number; clipBottom: number; curlTop: number; nextTop: number } {
  const sheetTop = g.top + g.d / 2
  return { rollerTop: y, clipBottom: Math.max(0, innerHeight - (y + g.d / 2)), curlTop: y + g.d / 2 - sheetTop - 46, nextTop: y + g.d + 30 }
}
export interface ScrollOpenFrame {
  fly: boolean; R: Rect | null; rot: number; sc: number; shadow: number; tipX: number; wrapOpacity: number
  rollers: number; scaleX: number; sheetScaleX: number
  /** The lower roller's top: it runs from the top roller down and off the bottom of the screen. */
  lowerY: number; lowerGrainY: number
  notes: number; bar: number; modes: number
}
export function scrollOpenFrame(t: number, A: Rect, g: ScrollGeo, innerHeight: number): ScrollOpenFrame {
  const lift = E.out(seg(t, 500, 640)), p = seg(t, 620, 1520), e = E.inOut(p), arc = Math.sin(Math.PI * p)
  const B = g.book
  const tip = E.inOut(seg(t, 1250, 1640)), un = E.inOut(seg(t, 1760, 2900))
  const fly = t >= 500 && t < 1660
  let R: Rect | null = null
  if (fly) {
    R = { x: lerp(A.x, B.x, e), y: lerp(A.y, B.y, e) - 40 * arc, w: lerp(A.w, B.w, e), h: lerp(A.h, B.h, e) }
    R.y = lerp(R.y, g.top + g.d / 2 - 2, tip)
  }
  const grow = E.inOut(seg(t, 1600, 1820)), s0 = B.w / (g.sw + 32)
  const yb = lerp(g.top, innerHeight + 70, un)
  return {
    fly, R, rot: -24 * arc, sc: 1 + .04 * arc, shadow: .25 + .5 * lift + .4 * arc, tipX: Number((86 * tip).toFixed(2)), wrapOpacity: 1 - seg(t, 1560, 1660),
    rollers: seg(t, 1540, 1640), scaleX: Number(lerp(s0, 1, grow).toFixed(4)), sheetScaleX: Number(lerp(s0 * .97, 1, grow).toFixed(4)),
    lowerY: yb, lowerGrainY: -(yb - g.top),
    notes: E.out(seg(t, 2450, 2900)), bar: QUIET * seg(t, 1300, 1800), modes: 0,
  }
}
/** Reading in Scroll mode: the bar starts quiet, goes as you scroll down, comes back in full as you scroll up. */
export function scrollReadFrame(t: number): { y: number; bar: number; modes: number; lift: number } {
  const y = 340 * E.out(seg(t, 300, 1200)) + 330 * E.out(seg(t, 1500, 2400)) - 260 * E.out(seg(t, 2900, 3700))
  const up = E.inOut(seg(t, 2920, 3160)), bar = QUIET * (1 - E.inOut(seg(t, 320, 560))) + up
  return { y, bar: Number(bar.toFixed(3)), modes: Number(up.toFixed(3)), lift: Number((-6 * (1 - Math.max(bar, up))).toFixed(2)) }
}
export function scrollEndFrame(t: number, max: number): number {
  return max - 1300 + 560 * E.out(seg(t, 300, 1300)) + 740 * E.out(seg(t, 1500, 2700))
}

// ——— the phone's opening (delight.js `S.phonemorph`) ——————————————————————————————————————————————————————————————
export const PHONE_DUR = 3900
export interface PhoneFrame {
  tap: number; cardHidden: boolean; shelf: { brightness: number; blur: number; opacity: number }
  shown: boolean
  o: number; ang: number; k: number; g: number
  box: Rect; tilt: number; sc: number; perspectiveOrigin: [number, number]
  fore: number; foreShown: boolean
  dark: number; backDark: number
  shade: { shown: boolean; rect: Rect; y: number; blur: number; alpha: number }
  sheetShown: boolean; sheet: Rect; radius: number; sheetShadowX: number; sheetShadowAlpha: number; inner: number
  cast: number; patch: boolean
}
/** The book at its own shape (the card's 2:3), as large as the phone lets it stand with a margin round it. */
export function phoneBookRect(A: Rect, W: number, H: number): Rect {
  const w = Math.min(W * .8, (H * .66) * A.w / A.h), h = w * A.h / A.w
  return { x: (W - w) / 2, y: (H - h) / 2 - H * .02, w, h }
}
export function phoneFrame(t: number, A: Rect, W: number, H: number): PhoneFrame {
  const R = phoneBookRect(A, W, H)
  const tap = E.out(seg(t, 380, 470)) * (1 - E.out(seg(t, 470, 560)))
  const p = seg(t, 520, 1350), e = EMPH(p), arc = Math.sin(Math.PI * p), lift = E.out(seg(t, 520, 660))
  const q = seg(t, 520, 1300)
  const o = seg(t, 1450, 2450), oe = bezier(.45, 0, .25, 1)(o), ang = -180 * oe
  const k = lerp(1, (W * .92) / (2 * R.w), E.inOut(o))
  const P = { x: lerp(R.x, W / 2, E.inOut(o)), w: R.w * k, h: R.h * k, y: 0 }; P.y = R.y + (R.h - P.h) / 2
  const g = EMPH(seg(t, 2650, 3450))
  const S = { x: lerp(P.x, 0, g), y: lerp(P.y, 0, g), w: lerp(P.w, W, g), h: lerp(P.h, H, g) }
  const B = { x: lerp(A.x, R.x, e), y: lerp(A.y, R.y, e) - 22 * arc, w: lerp(A.w, R.w, e), h: lerp(A.h, R.h, e) }
  const box = o > 0 ? S : B
  const tilt = o > 0 ? 0 : -22 * arc, sc = o > 0 ? 1 : 1 + .03 * lift * (1 - p) + .04 * arc
  const sn = Math.abs(Math.sin(ang * Math.PI / 180))
  return {
    tap, cardHidden: t >= 520,
    shelf: { brightness: Number((1 - .62 * q).toFixed(3)), blur: Number((4 * q).toFixed(2)), opacity: g >= 1 ? 0 : 1 },
    shown: t >= 520,
    o, ang, k, g, box, tilt, sc, perspectiveOrigin: [o > 0 ? W / 2 : box.x + box.w / 2, box.y + box.h / 2],
    fore: .07 * box.w, foreShown: !(o > 0),
    dark: Number(Math.max(.45 * Math.abs(Math.sin(tilt * Math.PI / 180)) * 2.2, .55 * sn).toFixed(3)), backDark: Number((.6 * sn).toFixed(3)),
    shade: { shown: !(o > 0), rect: B, y: Number((8 + 22 * arc).toFixed(1)), blur: Number((18 + 40 * arc).toFixed(1)), alpha: Number((.25 + .25 * lift + .15 * arc).toFixed(3)) },
    sheetShown: o > 0, sheet: S, radius: lerp(3, 0, g), sheetShadowX: Number((-S.w * .5).toFixed(0)), sheetShadowAlpha: Number((.5 * (1 - g)).toFixed(3)), inner: Number((S.w / W).toFixed(4)),
    cast: Number((o > 0 && ang > -90 ? .5 * sn : 0).toFixed(3)), patch: t < 3550,
  }
}
