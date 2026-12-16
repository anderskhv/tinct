/**
 * Photographic book plate drawer for the desktop two-page spread and Compare
 * (owner, Anders, 15 Dec 2026; ported from docs/design/leather-book-2026-12-11/plate/book-plate.js).
 *
 * Draws the real photographed hardcover book under `.nr-page` onto a `<canvas>` from two greyscale+alpha layers
 * (`board-shade.webp` and `pages-shade.webp`): colour is applied at draw time from the theme's paper (`--nr-paper`)
 * and the book's cover gradient (`--nr-cloth-top` / `--nr-cloth-bottom`), so one set of images serves every book and
 * every theme. The cast shadow is drawn from the board's own outline (two canvas-blur layers tinted by the room
 * colour, or from the pages' outline in boardless Dark). Progress crops leaves out of the left/right stack columns
 * rather than squeezing them, and every `drawImage` uses high-quality smoothing so leather never aliases into a weave.
 *
 * Assets are loaded lazily on first draw (called only after `.lab[data-nr-settled="true"]`, TESTS.md V3).
 */
import pagesShadeUrl from './pages-shade.webp'
import boardShadeUrl from './board-shade.webp'
import { layout, PLATE_GEO, plateOverhangs, plateStrips, type LoadedPlate, type PlateGeo, type PlatePageBox } from './plateGeometry'

export { PLATE_GEO, plateOverhangs, plateStrips }
export type { LoadedPlate, PlateGeo, PlatePageBox }

export interface DrawBookOptions {
  pageBox: PlatePageBox
  paper: string
  coverTop: string
  coverBottom: string
  /** Reading progress 0…1: shows fewer leaves in the left stack early and right stack late by cropping, never squeezing. */
  progress?: number
  /** Draw the leather board layer (false in Dark theme, which stays boardless). */
  drawBoard?: boolean
  /** Strength of the cast shadow layer (default 1). */
  shadow?: number
  /** Cast-shadow reach (CSS px) under the foot: draws two room-tinted canvas-blur shadows from the board outline. */
  shadowReach?: number
  /** Colour behind the book ('#e4ddcd' or 'rgb(…)'), deepened so the shadow darkens the room without greying it. */
  room?: string
  dpr?: number
}

export const FOOT_GAP = 14

const GEO = PLATE_GEO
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

function setHighQualitySmoothing(ctx: CanvasRenderingContext2D): void {
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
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
  setHighQualitySmoothing(x)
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
  const [pages, board] = await Promise.all([
    pagesPromise,
    needBoard ? boardPromise! : Promise.resolve(null),
  ])
  return { geo: GEO, pages, board }
}

/**
 * The room's colour, deepened: each channel (0…1) to the 6th power, halved.
 * Warm rooms produce a warm deep brown; dark rooms stay near black. Returns null when the colour cannot be parsed.
 */
export function shadowColour(room?: string | null): string | null {
  if (!room) return null
  const s = String(room).trim()
  const hex = s.match(/^#([0-9a-f]{6})$/i)?.[1]
  const v = hex
    ? [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))
    : s.match(/rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/)?.slice(1, 4).map(Number)
  if (!v) return null
  const deepened = v.map(x => Math.round(255 * (x / 255) ** 6 * 0.5))
  return `rgb(${deepened.join(',')})`
}

/**
 * Computes the cast-shadow reach (CSS px) from the book's page height so the shadow stops cleanly above the foot
 * line's letters (≥ 4.5:1 on clean room colour; STEPS.md step 5).
 */
export function computeShadowReach(geo: PlateGeo, pageHeight: number, footGap = FOOT_GAP): number {
  const [, gy0, , gy1] = geo.pages
  const boardFoot = ((geo.size[1] - gy1) / (gy1 - gy0)) * pageHeight
  return Math.max(4, footGap + 3 - boardFoot - 2)
}

export function drawBookPlate(canvas: HTMLCanvasElement, plate: LoadedPlate, opts: DrawBookOptions): void {
  const { geo, pages, board } = plate
  const {
    pageBox,
    paper,
    coverTop,
    coverBottom,
    progress,
    drawBoard = true,
    shadow = 1,
    shadowReach,
    room,
    dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  } = opts
  if (pageBox.w <= 0 || pageBox.h <= 0) return
  const W = Math.round(canvas.clientWidth * dpr)
  const H = Math.round(canvas.clientHeight * dpr)
  if (W <= 0 || H <= 0) return
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  const { GH, S, top, bottom, columns } = layout(geo, pageBox, progress, dpr)
  const { top: t, bottom: b } = geo.insets

  const paint = (ctx: CanvasRenderingContext2D, img: CanvasImageSource) => {
    setHighQualitySmoothing(ctx)
    const sy = [0, t, GH - b, GH]
    const dy = [top, top + S(t), bottom - S(b), bottom]
    for (const [sx0, sx1, dx0, dx1] of columns) {
      for (let j = 0; j < sy.length - 1; j++) {
        if (sx1 <= sx0 || dx1 <= dx0 || dy[j + 1] <= dy[j]) continue
        ctx.drawImage(img, sx0, sy[j], sx1 - sx0, sy[j + 1] - sy[j], dx0, dy[j], dx1 - dx0, dy[j + 1] - dy[j])
      }
    }
  }

  const surface = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const x = c.getContext('2d')!
    setHighQualitySmoothing(x)
    return [c, x]
  }

  const layer = (img: CanvasImageSource, fill: (x: CanvasRenderingContext2D) => string | CanvasGradient, blend: GlobalCompositeOperation) => {
    const [shape, sx] = surface()
    paint(sx, img)
    const [c, x] = surface()
    setHighQualitySmoothing(x)
    x.drawImage(shape, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = fill(x)
    x.fillRect(0, 0, W, H)
    x.globalCompositeOperation = blend
    paint(x, img)
    x.globalCompositeOperation = 'destination-in'
    setHighQualitySmoothing(x)
    x.drawImage(shape, 0, 0)
    return c
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, W, H)
  setHighQualitySmoothing(ctx)

  const tint = shadowColour(room) || 'rgb(0,0,0)'
  if (shadow > 0 && shadowReach != null) {
    // Three soft copies of the board's own outline (or the pages' outline in boardless Dark), drawn off-canvas so
    // only the shadows land on the canvas: a sharp contact shadow, a wider soft one, and a faint wide room shade.
    const r = shadowReach * dpr
    const outline = drawBoard && board ? board : pages
    const [shape, sx] = surface()
    paint(sx, outline)
    const [c, x] = surface()
    const OFF = W + 4 * r
    const rgb = tint.match(/\d+/g)?.join(',') || '0,0,0'
    for (const [blur, dy, a] of [
      [r * 0.45, r * 0.18, 0.5],
      [r * 1.1, r * 0.45, 0.28],
      [r * 4, r * 0.5, 0.16],
    ] as const) {
      x.shadowColor = `rgba(${rgb},${a * shadow})`
      x.shadowBlur = blur
      x.shadowOffsetX = OFF
      x.shadowOffsetY = dy
      setHighQualitySmoothing(x)
      x.drawImage(shape, -OFF, 0)
    }
    setHighQualitySmoothing(ctx)
    ctx.drawImage(c, 0, 0)
  }

  if (drawBoard && board) {
    setHighQualitySmoothing(ctx)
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
  setHighQualitySmoothing(ctx)
  ctx.drawImage(layer(pages, () => paper, 'multiply'), 0, 0)
}
