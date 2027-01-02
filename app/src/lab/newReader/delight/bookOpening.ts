/**
 * Book mode's opening on the reader's own spread (step 4b wiring; Anders, 16 Dec 2026), ported from the design
 * reference `docs/design/leather-book-2026-12-11/delight/delight.js` `S.open` (variants 'after' and 'return').
 *
 * The reference plays one study: the board swings open and the book glides to the centre (0–1800 ms), the book rests
 * on the marbled endpaper | the title page, a simulated pointer takes the turn tab, and the flyleaf turns (3300–4020 ms)
 * onto a blank page | page 1. In the reader the pointer is the reader's own, so the study is split at the rest:
 *
 *   - `open`: the board and the glide, `openFrame(t)` for t in 0…1800; it ends on endpaper | title page.
 *   - `turn(1)`: the reader turns the page from the title page: `openFrame(3300 + t)` for t in 0…720.
 *   - `turn(-1)`: paging back from page 1 over the endpaper: the same turn, played backwards.
 *
 * Every value comes from motion.ts (`openFrame`, `turnPhi`, `rigidPhi`), held to the reference at 1e-6 by
 * delight.parity.test.ts; the pictures from cover.ts (`drawCover`, `marble`) and edges.ts (`pageShape`, `leftHalfURL`,
 * cut from the reader's own plate). This module is loaded only when a book opens (dynamic import): it adds nothing to
 * the reader's first load (S1 V2).
 */
import { drawCover, type Leather } from './cover'
import { canvasURL, edgeCut, leftHalfURL, pageShape, plateInMemory, type PageShape, type PlateSource } from './edges'
import { LeafView, imageFace } from './leafView'
import { OPEN_DUR, openFrame, rigidPhi, type BookGeom } from './motion'
import type { Animation } from './clock'

export interface BookOpeningOptions {
  G: BookGeom
  plate: PlateSource
  /** The book's painting, its leather (covers.json) and the leather grain (realism/leather-grain.webp). */
  cover: { art: HTMLImageElement; colours: Leather; grain: HTMLImageElement }
  /** The title page as it lies on the right-hand page: a page-sized node (G.mid × G.H), cloned onto the flyleaf. */
  titleBack?: HTMLElement | null
  frontispiece?: () => HTMLElement | null
  titlePage: () => HTMLElement
  /** 'return': back to the reader's page (no endpaper, no flyleaf); `leftPage` is that page's left half (G.mid × G.H). */
  variant: 'after' | 'return'
  leftPage?: () => HTMLElement
  /** What moves with the book (the reader's page block, its plate): translated by the glide, cut at the spine while closed. */
  moving: HTMLElement[]
  /** The line under the book: hidden until the first page lies open. */
  foot: HTMLElement[]
  /** The layer the leaves are drawn in (fixed, over the page block; the module makes it and removes it). */
  parent: HTMLElement
  /** Which pages lie under: the title page (flyleaf) or the first spread. */
  onPages?: (pages: 'flyleaf' | 'first') => void
}

export interface BookOpening {
  /** The board's swing and the glide (S.open 0…1800 ms). */
  open: Animation
  /** The flyleaf's turn: 1 forward from the title page onto page 1, −1 back over the endpaper. */
  turn: (dir: 1 | -1) => Animation
  /** At rest on endpaper | title page with no motion (a page turned back to, reduced motion). */
  rest: () => void
  dispose: () => void
}

export const OPEN_REST = 1800
export const TURN_FROM = 3300
export const TURN_DUR = 720

const el = (tag: string, cls?: string, css?: string): HTMLElement => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (css) e.style.cssText = css
  return e
}

const covers = new Map<string, Promise<string>>()
/** The reference's `coverURL`: the board drawn at twice its size; made once per size (warmed while the book flies, D12). */
export function coverURL(w: number, h: number, cover: BookOpeningOptions['cover']): Promise<string> {
  const key = `${w.toFixed(1)}x${h.toFixed(1)}|${cover.art.src}|${cover.colours.top}`
  let url = covers.get(key)
  if (!url) { url = drawCoverURL(w, h, cover); covers.clear(); covers.set(key, url) }
  return url
}
function drawCoverURL(w: number, h: number, cover: BookOpeningOptions['cover']): Promise<string> {
  const dpr = 2, c = el('canvas') as HTMLCanvasElement; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
  const x = c.getContext('2d')!; x.scale(dpr, dpr)
  drawCover(x, w, h, { art: cover.art, colours: cover.colours, leather: cover.grain })
  return canvasURL(c)
}

/** The reference's `shapeFace`: a page in its true shape with the page's own content where it sits on the book. */
function shapeFace(G: BookGeom, shp: PageShape, content: HTMLElement | null, side: 'l' | 'r'): HTMLElement {
  const f = imageFace(shp.url, shp.w, shp.h)
  const p = el('div', 'page ' + side, `left:${side === 'l' ? -shp.cut : 0}px;width:${G.mid}px;top:0;height:${G.H}px`)
  if (content) p.append(content)
  f.append(p)
  return f
}

export async function mountBookOpening(o: BookOpeningOptions): Promise<BookOpening> {
  const { G } = o, plate = plateInMemory(o.plate)
  const lw = G.W / 2 + G.ov.r, lh = G.H + G.ov.t + G.ov.b
  const ret = o.variant === 'return'
  const cut = edgeCut(G, plate)
  // The cut is the only shared input. Encode and decode the two boards alongside
  // the pages, so the opening does not wait a second round for their bitmaps.
  const [left, right, inside, front] = await Promise.all([
    pageShape(G, plate, 'l', cut), pageShape(G, plate, 'r', cut),
    leftHalfURL(G, plate, lw, lh, ret ? null : { cut, top: o.cover.colours.top, bottom: o.cover.colours.bottom }),
    coverURL(lw, lh, o.cover),
  ])
  const fx = el('div', 'nr-delight-fx', `position:fixed;left:${G.L}px;top:${G.T}px;width:${G.W}px;height:${G.H}px;z-index:40;pointer-events:none;--h:${G.H}px`)
  o.parent.append(fx)
  // The board bitmap is baked asynchronously. Keep it registered to its
  // live page block even during a drag or a resize mid-decode, until the
  // full-resolution replacement is ready. Read layout only on size changes.
  const block = o.moving[0]
  const fit = !ret && block && new ResizeObserver(() => {
    const css = getComputedStyle(block)
    const w = parseFloat(css.width), h = parseFloat(css.height)
    if (!w || !h) return
    fx.style.left = css.left
    fx.style.top = css.top
    fx.style.transformOrigin = '0 0'
    fx.style.scale = w === G.W && h === G.H ? '' : `${w / G.W} ${h / G.H}`
  })
  // The watch starts in the next frame, never here. This runs after awaits whose promises the browser settles itself
  // (a decoded picture): WebKit can run it in the middle of delivering other observers' notifications, and a block put
  // under watch there, no deeper than the elements just reported, is "undelivered": the page error "ResizeObserver loop
  // completed with undelivered notifications" (1 Jan 2027: Frankenstein's letters, about 1 desktop opening in 25, where
  // the address lines' observer reports in most frames). A frame callback is never inside that delivery.
  const watch = fit ? requestAnimationFrame(() => fit.observe(block)) : 0
  const board = new LeafView({ G, w: lw, h: lh, top: -G.ov.t, n: 24, castShadow: false, front: imageFace(front, lw, lh), back: imageFace(inside, lw, lh), parent: fx })
  board.root.classList.add('board')
  const paste = imageFace(inside, lw, lh); paste.classList.add('pastedown'); paste.style.cssText += `;left:${G.mid - lw}px;top:${-G.ov.t}px`
  fx.prepend(paste)
  // The original plate already casts the shadow and draws the leather rim.
  // Show only the printed area, ending just inside the leather on each side.
  if (!ret) paste.style.clipPath = `inset(${G.ov.t}px 0 ${G.ov.b}px ${Math.max(0, lw - G.mid + cut - 2)}px)`
  // The left page carries the frontispiece on the reverse of the title leaf.
  const fly = new LeafView({ G, w: right.w, h: right.h, top: 0, front: shapeFace(G, right, o.titlePage(), 'r'), back: shapeFace(G, left, o.titleBack ?? null, 'l'), parent: fx, flat: true, paper: { l: left, r: right } })
  let stopInk: (() => void) | undefined
  if (ret && o.leftPage) {
    const pg = el('div', 'page l', `left:${lw - G.mid}px;top:${G.ov.t}px;width:${G.mid}px;height:${G.H}px`); pg.append(o.leftPage())
    board.strips.forEach((st) => st.bk.append(pg.cloneNode(true))); paste.append(pg)
  }
  // Each moving element is cut at the spine in its own coordinates (the reference's `rightHalf`, on K.book).
  const clips = o.moving.map((e) => { const r = e.getBoundingClientRect(); return { e, dx: G.L - r.left, dy: G.T - r.top } })
  const rightHalf = (dx: number, dy: number) => `polygon(${dx + G.mid}px ${dy - 300}px, ${dx + G.W + 300}px ${dy - 300}px, ${dx + G.W + 300}px ${dy + G.H + 300}px, ${dx + G.mid}px ${dy + G.H + 300}px)`
  let pages: 'flyleaf' | 'first' | null = null
  const setPages = (p: 'flyleaf' | 'first') => { if (p !== pages) { pages = p; o.onPages?.(p) } }

  /** S.open.frame(t), the reader's pointer aside (the reference's cursor and turn tab are the simulated reader's). */
  const frame = (t: number) => {
    const f = openFrame(t, G, ret ? 'return' : 'after', fly.w)
    for (const e of [...o.moving, fx]) e.style.translate = f.shift + 'px 0'
    for (const e of o.foot) e.style.visibility = f.footShown ? '' : 'hidden'
    board.root.style.display = f.boardShown ? '' : 'none'
    for (const c of clips) c.e.style.clipPath = f.clipRight ? rightHalf(c.dx, c.dy) : ''
    board.shiftX = f.shift
    board.set(rigidPhi(f.po))
    paste.style.display = f.pasteShown ? '' : 'none'
    paste.style.opacity = '1'
    fly.root.style.display = f.flyShown ? '' : 'none'
    if (f.fly) fly.set(f.fly)
    setPages(f.pages)
  }
  return {
    open: { dur: OPEN_REST, frame: (t) => frame(Math.min(t, ret ? OPEN_DUR : OPEN_REST)) },
    turn: (dir) => {
      // Read the real page at the turn, after the reader has had the whole landing to load its ink.
      if (o.frontispiece) {
        stopInk?.()
        stopInk = inkFlyleaf(fly.strips, o.frontispiece())
      }
      return { dur: TURN_DUR, frame: (t) => frame(TURN_FROM + (dir === 1 ? t : TURN_DUR - t)) }
    },
    rest: () => frame(OPEN_REST),
    dispose: () => {
      stopInk?.()
      cancelAnimationFrame(watch)
      if (fit) fit.disconnect()
      fx.remove()
      for (const u of [left.url, right.url, inside]) if (u.startsWith('blob:')) URL.revokeObjectURL(u)
      for (const e of o.moving) { e.style.translate = ''; e.style.clipPath = '' }
      for (const e of o.foot) e.style.visibility = ''
    },
  }
}

/** Share the page's actual mask (including the special whaler), never the faint reverse print.
 * An unusually late download can finish during the turn without holding up either gesture. */
export function inkFlyleaf(strips: Array<{ bk: HTMLElement }>, ink: HTMLElement | null) {
  const pages = strips.map(({ bk }) => bk.querySelector<HTMLElement>('.page.l')!)
  for (const page of pages) page.querySelector('.nr-frontispiece')?.remove()
  if (!ink) return
  const stamp = () => {
    for (const page of pages) page.append(ink.cloneNode(true))
  }
  if (ink.dataset.ink) { stamp(); return }
  const observer = new MutationObserver(() => {
    if (!ink.dataset.ink) return
    observer.disconnect()
    stamp()
  })
  observer.observe(ink, { attributes: true, attributeFilter: ['data-ink'] })
  return () => observer.disconnect()
}
