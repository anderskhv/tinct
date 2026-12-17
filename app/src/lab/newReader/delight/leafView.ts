/**
 * The leather book's DOM pieces for the opening (step 4b): the leaf (a board or a page cut into strips) and the flying
 * book from the shelf. Ported from the approved design reference `docs/design/leather-book-2026-12-11/delight/
 * delight.js` (`class Leaf`, `S.fromlib.place`): the same elements, classes and inline styles, with the arithmetic in
 * `motion.ts` (`leafStrips`, `flightBox`), which the parity test holds to the reference at 1e-6. Styles: delight.css.
 *
 * Nothing here runs by itself: the opening (openingRun.ts) builds these and drives them with `openFrame` /
 * `flightFrame`, from `requestAnimationFrame`, or from the manual clock (clock.ts) under `?animClock=manual`.
 */
import { flightBox, leafStrips, type BookGeom, type Phi, type Rect } from './motion'
import './delight.css'

const el = (tag: string, cls?: string, css?: string): HTMLElement => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (css) e.style.cssText = css
  return e
}

/** A page's paper as a picture, transparent off the paper (edges.ts PageShape). */
export interface Paper { url: string; w: number; h: number }
/** Shows `e` only on the paper: the page's picture laid at x, y in e's own box. */
export function onPaper(e: HTMLElement, paper: Paper, x: number, y: number): void {
  const mask = `url(${paper.url}) ${x}px ${y}px / ${paper.w}px ${paper.h}px no-repeat`
  e.style.setProperty('-webkit-mask', mask); e.style.setProperty('mask', mask)
}

/** A face: a w × h picture (a data or blob URL) laid on a leaf, the reference's `imageFace`. */
export function imageFace(url: string, w: number, h: number): HTMLElement {
  return el('div', 'face', `width:${w}px;height:${h}px;background:url(${url}) 0 0/100% 100%`)
}

export interface LeafOptions {
  G: BookGeom
  w?: number; h?: number; top?: number
  front: HTMLElement; back: HTMLElement
  dir?: 1 | -1; n?: number; castShadow?: boolean
  parent: HTMLElement
  /** The window the viewer stands before (the reference reads innerWidth / innerHeight). */
  view?: () => { width: number; height: number }
  /** A page, not a board: turned without perspective, so it keeps the page's height and never stands over the book's
   *  head and foot (Anders, 17 Dec 2026, sg3: the flyleaf over the marble rose past the book; the spread's own turn was
   *  made flat for the same reason on 16 Dec, NrLeafCurl). */
  flat?: boolean
  /** The pages the leaf's shadow falls on, each reaching from the spine: the shadow is kept to their paper, off the
   *  board's rim and the desk (Anders, 17 Dec 2026: the leather beside the turning flyleaf darkened). */
  paper?: { l: Paper; r: Paper }
}

/**
 * dir 1: hinged at the spine, lying on the right (a page turned forward). dir −1: lying on the left (turned back, or
 * a book being closed). front: the face up at rest; back: the face that lands on the other side. Both are w × h and
 * drawn the right way round; the leaf mirrors what it must.
 */
export class LeafView {
  readonly G: BookGeom
  readonly w: number; readonly h: number; readonly top: number; readonly dir: 1 | -1; readonly n: number; readonly du: number
  readonly castShadow: boolean
  readonly flat: boolean
  private paper?: { l: Paper; r: Paper }
  readonly root: HTMLElement
  readonly shadow: HTMLElement
  readonly strips: Array<{ s: HTMLElement; fr: HTMLElement; bk: HTMLElement }> = []
  shiftX = 0
  private readonly view: () => { width: number; height: number }

  constructor({ G, w = G.W / 2, h = G.H, top = 0, front, back, dir = 1, n = 44, castShadow = true, parent, view, flat = false, paper }: LeafOptions) {
    this.flat = flat; this.paper = paper
    this.G = G; this.w = w; this.h = h; this.top = top; this.dir = dir; this.n = n; this.du = w / n; this.castShadow = castShadow
    this.view = view ?? (() => ({ width: innerWidth, height: innerHeight }))
    this.root = el('div', 'leaf', `left:${G.mid}px;top:${top}px;transform:scaleX(${dir})`)
    this.shadow = el('div', 'leafshadow', `height:${G.H}px;top:${-top}px`)
    this.root.append(this.shadow)
    for (let i = 0; i < n; i++) {
      const s = el('div', 'strip', `width:${this.du + 1.3}px;height:${h}px`), u = i * this.du
      const fr = front.cloneNode(true) as HTMLElement, bk = back.cloneNode(true) as HTMLElement
      // the container mirrors a left-hand leaf; a face seen from behind is mirrored by its strip
      fr.style.left = bk.style.left = -u + 'px'
      fr.style.transform = dir === -1 ? 'scaleX(-1)' : ''
      bk.style.transform = dir === 1 ? 'scaleX(-1)' : ''
      s.append(fr, bk); this.root.append(s); this.strips.push({ s, fr, bk })
    }
    parent.append(this.root)
  }

  /** phi(u): the leaf's angle at u px from the spine. 0 = flat where it started, π = flat on the other side. */
  set(phi: Phi): void {
    const { G, n, du, dir } = this, { width, height } = this.view()
    const { strips, shadow } = leafStrips(phi, { n, du, dir, ox: G.L + G.mid + this.shiftX, oy: G.T + this.top, innerWidth: width, innerHeight: height, W: G.W, castShadow: this.castShadow, flat: this.flat })
    strips.forEach((p, i) => {
      const st = this.strips[i]
      st.s.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.sx},${p.f})`
      st.s.style.width = p.width + 'px'
      st.fr.style.visibility = p.front ? 'visible' : 'hidden'; st.bk.style.visibility = p.front ? 'hidden' : 'visible'
      st.s.style.filter = `brightness(${p.tone.toFixed(3)})`
    })
    const s = this.shadow.style
    if (!shadow.opacity) { s.opacity = '0'; return }
    s.left = shadow.left + 'px'; s.width = shadow.width + 'px'
    const paper = this.paper?.[shadow.side!]
    if (paper) onPaper(this.shadow, paper, shadow.side === 'r' ? -shadow.left! : -paper.w - shadow.left!, this.top)
    s.background = `linear-gradient(${shadow.side === 'r' ? 90 : 270}deg, rgba(20,12,4,${shadow.a}), rgba(20,12,4,0) ${shadow.ws}px)`
    s.opacity = '1'
  }

  shift(px: number): void { this.shiftX = px; this.root.style.left = (this.G.mid + px) + 'px' }
  remove(): void { this.root.remove() }
}

/**
 * The book flying from the shelf, as a box: the front board drawn at its size (by `draw`, the cover), the fore-edge
 * (page edges between two boards) turned to face right; perspective 1700 on the wrapper, origin at the book's centre;
 * the shadow on the wrapper (a filter on the book itself would flatten it and hide its page edges).
 */
export class FlyingBook {
  readonly wrap = el('div', 'flywrap')
  readonly bk = el('div', 'flybook')
  readonly front = el('canvas', 'front') as HTMLCanvasElement
  readonly fore = el('div', 'fore')

  constructor(parent: HTMLElement, private readonly draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, private readonly leatherBottom: string) {
    this.bk.append(this.fore, this.front); this.wrap.append(this.bk); parent.append(this.wrap)
  }

  place(R: Rect, rot: number, sc: number, shadow: number, brightness: number, dpr = devicePixelRatio || 1): void {
    const c = this.front, w = Math.round(R.w * dpr), h = Math.round(R.h * dpr)
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    const x = c.getContext('2d')
    if (x) { x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, R.w, R.h); this.draw(x, R.w, R.h) }
    const box = flightBox(R, shadow)
    this.wrap.style.perspectiveOrigin = box.perspectiveOrigin
    Object.assign(this.bk.style, { left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px', transform: `scale(${sc}) rotateY(${rot}deg)` })
    this.wrap.style.filter = box.filter
    this.front.style.filter = `brightness(${brightness.toFixed(3)})`
    Object.assign(this.fore.style, { width: box.T + 'px', left: R.w + 'px', display: box.T ? '' : 'none' })
    this.fore.style.setProperty('--leather', this.leatherBottom)
  }

  remove(): void { this.wrap.remove() }
}
