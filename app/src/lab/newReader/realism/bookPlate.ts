/**
 * Photographic book plate drawer for the desktop two-page spread and Compare
 * (owner, Anders, 14 Dec 2026; ported from docs/design/leather-book-2026-12-11/plate/book-plate.js).
 *
 * Draws the real photographed hardcover book under `.nr-page` onto a `<canvas>` from two greyscale+alpha nine-slice
 * maps (`pages-shade.webp` and `board-shade.webp`): colour is applied at draw time from the theme's paper (`--nr-paper`)
 * and the book's cover gradient (`--nr-cloth-top` / `--nr-cloth-bottom`), so one pair of images serves every book and
 * every theme. Dark skips the board layer (owner ruling: boardless Dark). The left/right outer stack insets vary
 * dynamically with reading progress while clamping to a realistic range so the photographed leaves never smear.
 *
 * Assets are loaded lazily on first draw (called only after `.lab[data-nr-settled="true"]`, TESTS.md V3).
 */
import pagesShadeUrl from './pages-shade.webp'
import boardShadeUrl from './board-shade.webp'
import plateGeo from './plate.json'

export interface PlateGeo {
  size: [number, number]
  board: [number, number, number, number]
  pages: [number, number, number, number]
  spine: number
  insets: { outer: number; inner: number; top: number; bottom: number }
}

export interface LoadedPlate {
  geo: PlateGeo
  pages: CanvasImageSource
  board: HTMLImageElement | null
}

export interface DrawBookOptions {
  pageBox: { x: number; y: number; w: number; h: number }
  paper: string
  coverTop: string
  coverBottom: string
  /** Reading progress 0…1: dynamically scales left/right outer fore-edge stack thickness. */
  progress?: number
  /** Draw the leather board layer (false in Dark theme, which stays boardless). */
  drawBoard?: boolean
  dpr?: number
}

const GEO = plateGeo as unknown as PlateGeo
/** Flat paper pixels in `pages-shade.webp` average ~248.6/255; lifting RGB by 1.026 once on load
 *  restores exact theme paper brightness under the text columns (Rule 2.10: contrast shift ≤ ±2%
 *  in Book, Light, White and Dark) while keeping the photographed gutter curve and stacks intact. */
const PAGES_SHADE_GAIN = 1.026

let pagesPromise: Promise<CanvasImageSource> | null = null
let boardPromise: Promise<HTMLImageElement> | null = null

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function normalizePagesShade(img: HTMLImageElement): CanvasImageSource {
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  if (w <= 0 || h <= 0) return img
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const x = c.getContext('2d')
  if (!x) return img
  x.drawImage(img, 0, 0)
  try {
    const data = x.getImageData(0, 0, w, h)
    const d = data.data
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.min(255, Math.round(d[i] * PAGES_SHADE_GAIN))
      d[i + 1] = Math.min(255, Math.round(d[i + 1] * PAGES_SHADE_GAIN))
      d[i + 2] = Math.min(255, Math.round(d[i + 2] * PAGES_SHADE_GAIN))
    }
    x.putImageData(data, 0, 0)
    return c
  } catch {
    return img
  }
}

/** Lazy-loads the plate images once; skips board-shade.webp when `needBoard` is false (Dark). */
export async function loadBookPlate(needBoard: boolean): Promise<LoadedPlate> {
  if (!pagesPromise) pagesPromise = loadImage(pagesShadeUrl).then(normalizePagesShade)
  if (needBoard && !boardPromise) boardPromise = loadImage(boardShadeUrl)
  const [pages, board] = await Promise.all([pagesPromise, needBoard ? boardPromise! : Promise.resolve(null)])
  return { geo: GEO, pages, board }
}

/**
 * Dynamic outer fore-edge stack scale factors for reading progress 0…1 (pure; tested).
 * Clamped to [0.62, 1.08] so both stacks stay visibly photographic at the start and end of a book
 * while clearly reflecting pages read vs. pages to come.
 */
export function plateStackScales(progress = 0.5): { left: number; right: number } {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0.5
  return {
    left: 0.62 + 0.46 * p,
    right: 0.62 + 0.46 * (1 - p),
  }
}

export function drawBookPlate(canvas: HTMLCanvasElement, plate: LoadedPlate, opts: DrawBookOptions): void {
  const { geo, pages, board } = plate
  const { pageBox, paper, coverTop, coverBottom, progress = 0.5, drawBoard = true, dpr = window.devicePixelRatio || 1 } = opts
  const [gx0, gy0, gx1, gy1] = geo.pages
  const [GW, GH] = geo.size
  if (pageBox.w <= 0 || pageBox.h <= 0) return
  const s = (pageBox.h / (gy1 - gy0)) * dpr
  const W = Math.round(canvas.clientWidth * dpr)
  const H = Math.round(canvas.clientHeight * dpr)
  if (W <= 0 || H <= 0) return
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  const X = (v: number) => Math.round(v * dpr)
  const top = X(pageBox.y) - Math.round(gy0 * s)
  const bottom = X(pageBox.y + pageBox.h) + Math.round((GH - gy1) * s)
  const mid = X(pageBox.x + pageBox.w / 2)
  const stack = plateStackScales(progress)

  const halves = [
    {
      sx: [0, geo.spine] as const,
      dx: [X(pageBox.x) - Math.round(gx0 * s * stack.left), mid] as const,
      l: geo.insets.outer,
      r: geo.insets.inner,
      lScale: stack.left,
      rScale: 1,
    },
    {
      sx: [geo.spine, GW] as const,
      dx: [mid, X(pageBox.x + pageBox.w) + Math.round((GW - gx1) * s * stack.right)] as const,
      l: geo.insets.inner,
      r: geo.insets.outer,
      lScale: 1,
      rScale: stack.right,
    },
  ]

  const { top: t, bottom: b } = geo.insets
  const paint = (ctx: CanvasRenderingContext2D, img: CanvasImageSource) => {
    for (const h of halves) {
      const sxs = [h.sx[0], h.sx[0] + h.l, h.sx[1] - h.r, h.sx[1]]
      const dxs = [h.dx[0], h.dx[0] + Math.round(h.l * s * h.lScale), h.dx[1] - Math.round(h.r * s * h.rScale), h.dx[1]]
      const sys = [0, t, GH - b, GH]
      const dys = [top, top + Math.round(t * s), bottom - Math.round(b * s), bottom]
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const sw = sxs[i + 1] - sxs[i]
          const sh = sys[j + 1] - sys[j]
          const dw = dxs[i + 1] - dxs[i]
          const dh = dys[j + 1] - dys[j]
          if (sw > 0 && sh > 0 && dw > 0 && dh > 0) {
            ctx.drawImage(img, sxs[i], sys[j], sw, sh, dxs[i], dys[j], dw, dh)
          }
        }
      }
    }
  }

  const surface = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return [c, c.getContext('2d')!]
  }

  const layer = (img: CanvasImageSource, fill: (x: CanvasRenderingContext2D) => string | CanvasGradient, blend: GlobalCompositeOperation) => {
    const [shape, sx] = surface()
    paint(sx, img)
    const [c, x] = surface()
    x.drawImage(shape, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = fill(x)
    x.fillRect(0, 0, W, H)
    x.globalCompositeOperation = blend
    paint(x, img)
    x.globalCompositeOperation = 'destination-in'
    x.drawImage(shape, 0, 0)
    return c
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, W, H)
  if (drawBoard && board) {
    ctx.drawImage(
      layer(
        board,
        x => {
          const g = x.createLinearGradient(0, top, 0, bottom)
          g.addColorStop(0, coverTop)
          g.addColorStop(1, coverBottom)
          return g
        },
        'overlay',
      ),
      0,
      0,
    )
  }
  ctx.drawImage(layer(pages, () => paper, 'multiply'), 0, 0)
}
