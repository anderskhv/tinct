/**
 * The phone's opening (step 6; PROPOSAL.md § 4), ported verbatim from the approved reference
 * docs/design/leather-book-2026-12-11/delight/delight.js `S.phonemorph` (its `setup` DOM, its `frame`, the `.pho`
 * styles). No book on the table: the cover you tap lifts to the middle at its own 2:3 shape, the board swings open on
 * its spine toward you (the marbled endpaper on its back), and the right page, which is the reader itself laid out at
 * full screen and scaled evenly, comes up to fill the screen.
 *
 * Only what the app's structure forces differs from the reference: the page inside the sheet is whatever the caller puts
 * in `inner` (the reader's own title page, copied), the shelf is the caller's (`shelf`), the folio patch is the caller's
 * (`patch`), and the demo pointer is not drawn. One addition: the board's two faces are swapped by `visibility` at the
 * edge-on point (|angle| = 90°), as core/NrLeafCurl.ts does, because WebKit does not honour `backface-visibility` in
 * every layer setup; the picture is the same as the reference's. Every number comes from motion.ts `phoneFrame`
 * (parity-tested at 1e-6) and every style string is written as the reference writes it (delight.parity.test.ts).
 *
 * No CSS import: the reader's opening script (a classic bundle, readerOpeningEntry.ts) injects `PHONE_CSS` itself.
 */
import { phoneBookRect, phoneFrame, type Rect } from './motion'

/** The reference's `.pho` styles (delight.js styles block), minus the mock-up title page's own pieces (`.pg`, `.pfix`, …). */
export const PHONE_CSS = `
.pho { position: fixed; inset: 0; z-index: 12; pointer-events: none; perspective: 1100px; transform-style: preserve-3d }
.pho .sh { position: absolute; border-radius: 3px }
.pho .sheet { position: absolute; overflow: hidden; background: rgb(246,243,236) }
.pho .sheet .in { position: absolute; left: 0; top: 0; width: 100vw; height: 100vh; transform-origin: 0 0 }
.pho .sheet .cast { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(20,12,4,.55), rgba(20,12,4,.18) 45%, rgba(20,12,4,0) 85%) }
.pho .bk { position: absolute; transform-style: preserve-3d }
.pho .board { position: absolute; inset: 0; transform-origin: 0 50%; transform-style: preserve-3d }
.pho .board > * { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; border-radius: 0 3px 3px 0 }
.pho .board .f { width: 100%; height: 100% } .pho .board .dk { background: #000; opacity: 0 }
.pho .board .b, .pho .board .bdk { transform: rotateY(180deg); background-size: 100% 100% } .pho .board .bdk { background: #000 }
.pho .fore { position: absolute; right: 0; top: 0; height: 100%; transform-origin: 100% 50%; transform: rotateY(90deg); background:
  linear-gradient(90deg, var(--leather) 0 11%, transparent 11% 89%, var(--leather) 89%),
  repeating-linear-gradient(0deg, #efe8d8 0 1px, #ddd3bf 1px 2px) }
`

export interface PhoneViewOptions {
  /** The card's rect on the shelf (the cover that was tapped). */
  A: Rect
  /** The screen. */
  W: number
  H: number
  /** The board's leather (`--leather` on the fore-edge is its bottom colour). */
  leatherBottom: string
  /** The board's back: the marbled endpaper (cover.ts `endpaperURL(R.w, R.h, top)`). */
  endpaper: string
  /** Draws the front board into its canvas at w × h CSS px; `unit` as the reference passes it to drawCover. */
  paintCover: (x: CanvasRenderingContext2D, w: number, h: number, unit: number) => void
  /** The shelf behind: the filter and opacity the reference writes on its library layer. */
  shelf?: (filter: string, opacity: number, at: { brightness: number; blur: number }) => void
  /** The shelf's card: pressed (scale) and hidden from 520 ms, as the reference writes them. */
  card?: HTMLElement | null
  /** The folio patch: shown (the folio covered) until 3550 ms. */
  patch?: (shown: boolean) => void
  /** In a short desktop window, fit the moving title to the paper’s height. */
  fillTitle?: boolean
  /** The device pixel ratio the cover is drawn at. */
  dpr?: number
  /** Swap the board's faces by visibility at the edge-on point (WebKit; default true). */
  swapFaces?: boolean
}

const el = (cls: string): HTMLElement => { const e = document.createElement('div'); e.className = cls; return e }

/** S.phonemorph's DOM and frame. `root` is the `.pho` element; append it where the scene draws. */
export class PhoneView {
  readonly root: HTMLElement
  readonly sh: HTMLElement
  readonly sheet: HTMLElement
  readonly inner: HTMLElement
  readonly cast: HTMLElement
  readonly bk: HTMLElement
  readonly fore: HTMLElement
  readonly board: HTMLElement
  readonly cv: HTMLCanvasElement
  readonly dk: HTMLElement
  readonly back: HTMLElement
  readonly bdk: HTMLElement
  readonly A: Rect
  readonly R: Rect
  private readonly o: PhoneViewOptions

  constructor(o: PhoneViewOptions) {
    this.o = o
    this.A = o.A
    this.R = phoneBookRect(o.A, o.W, o.H)
    // <div class="sh"></div><div class="sheet"><div class="in">…</div><div class="cast"></div></div>
    // <div class="bk"><div class="fore"></div><div class="board"><canvas class="f"></canvas><div class="dk"></div><div class="b"></div><div class="bdk"></div></div></div>
    this.root = el('pho')
    this.sh = el('sh'); this.sheet = el('sheet'); this.inner = el('in'); this.cast = el('cast')
    this.sheet.append(this.inner, this.cast)
    this.bk = el('bk'); this.fore = el('fore'); this.board = el('board')
    this.cv = document.createElement('canvas'); this.cv.className = 'f'
    this.dk = el('dk'); this.back = el('b'); this.bdk = el('bdk')
    this.board.append(this.cv, this.dk, this.back, this.bdk)
    this.bk.append(this.fore, this.board)
    this.root.append(this.sh, this.sheet, this.bk)
    this.fore.style.setProperty('--leather', o.leatherBottom)
    this.back.style.backgroundImage = `url(${o.endpaper})`
  }

  /** drawCoverAt: the cover is redrawn at its size, never a bitmap scaled to a new shape. */
  drawCoverAt(w: number, h: number): void {
    const dpr = this.o.dpr ?? (typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1), c = this.cv, cw = Math.round(w * dpr), ch = Math.round(h * dpr)
    if (c.width === cw && c.height === ch) return
    c.width = cw; c.height = ch
    const x = c.getContext('2d')
    if (!x) return
    x.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.o.paintCover(x, w, h, this.A.h * Math.sqrt(w / this.A.w))
  }

  frame(t: number): void {
    const { R } = this, { W } = this.o
    const f = phoneFrame(t, this.A, this.o.W, this.o.H)
    if (this.o.card) { this.o.card.style.transform = `scale(${1 - .03 * f.tap})`; this.o.card.style.visibility = f.cardHidden ? 'hidden' : '' }
    this.o.shelf?.(`brightness(${f.shelf.brightness.toFixed(3)}) blur(${f.shelf.blur.toFixed(2)}px)`, f.shelf.opacity, f.shelf)
    this.root.style.display = f.shown ? '' : 'none'
    if (!f.shown) return
    const { o, box } = f
    this.root.style.perspectiveOrigin = `${o > 0 ? W / 2 : box.x + box.w / 2}px ${box.y + box.h / 2}px`
    Object.assign(this.bk.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px', transform: `rotateY(${f.tilt}deg) scale(${f.sc})` })
    this.drawCoverAt(R.w, R.h); this.cv.style.width = this.cv.style.height = '100%'
    this.fore.style.width = f.fore + 'px'; this.fore.style.display = f.foreShown ? '' : 'none'
    this.board.style.transform = `rotateY(${f.ang}deg)`
    this.dk.style.opacity = f.dark.toFixed(3)
    this.bdk.style.opacity = f.backDark.toFixed(3)
    if (this.o.swapFaces !== false) {
      // Past edge-on the back faces you: the front's faces go, the back's come (NrLeafCurl's WebKit fix).
      const backShown = f.ang < -90
      this.cv.style.visibility = this.dk.style.visibility = backShown ? 'hidden' : 'visible'
      this.back.style.visibility = this.bdk.style.visibility = backShown ? 'visible' : 'hidden'
    }
    const B = f.shade.rect
    Object.assign(this.sh.style, { display: f.shade.shown ? '' : 'none', left: B.x + 'px', top: B.y + 'px', width: B.w + 'px', height: B.h + 'px',
      boxShadow: `0 ${f.shade.y.toFixed(1)}px ${f.shade.blur.toFixed(1)}px rgba(0,0,0,${f.shade.alpha.toFixed(3)})` })
    this.sheet.style.display = f.sheetShown ? '' : 'none'
    const S = f.sheet
    Object.assign(this.sheet.style, { left: S.x + 'px', top: S.y + 'px', width: S.w + 'px', height: S.h + 'px', borderRadius: f.radius + 'px',
      boxShadow: `${f.sheetShadowX.toFixed(0)}px 16px 44px rgba(0,0,0,${f.sheetShadowAlpha.toFixed(3)})` })
    // A window wider than the board's aspect leaves a strip of bare paper
    // below a width-fitted title. Crop only the side margins, never stretch
    // the type. Both transforms arrive at the full viewport at the last frame.
    if (this.o.fillTitle && S.h / this.o.H > S.w / W) {
      const scale = S.h / this.o.H
      this.inner.style.transform = `translateX(${(S.w - W * scale) / 2}px) scale(${scale})`
    } else this.inner.style.transform = `scale(${f.inner.toFixed(4)})`
    this.cast.style.opacity = f.cast.toFixed(3)
    this.o.patch?.(f.patch)
  }
}
