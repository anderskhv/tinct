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
import boardFootUrl from './board-foot.webp'
// The same files paper.lazy.css names (one emitted asset each), for warmPaperStock.
import paperGrainWarmUrl from './paper-grain-warm.webp'
import paperGrainWhiteUrl from './paper-grain-white.webp'
// The paper stock's rules are in before the first draw reads them (paperStock below).
import './paperStock'
import { layout, PLATE_GEO, plateOverhangs, plateStrips, type LoadedPlate, type PlateGeo, type PlatePageBox } from './plateGeometry'

export { PLATE_GEO, plateOverhangs, plateStrips }
export type { LoadedPlate, PlateGeo, PlatePageBox }

export interface DrawBookOptions {
  /** A detached, pre-sized opening bitmap receives the leather alone, before the stack of leaves. */
  insideCover?: boolean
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
  /** How far under the pages the board's foot reaches (CSS px) while the audio or Talk controls lie on it: the board is
   *  drawn deeper by that much (its sides run on down, its own foot and corners move down, plate leather between). */
  foot?: number
  /** The theme's paper stock (owner feedback 18 Dec 2026): its tile, 512 CSS px wide, multiplied over the lifted paper
   *  `lift` in place of the flat `paper`, each page's tile laid from that page's own top-left corner as the turning
   *  leaf's CSS lays it (realism/styles.css). Absent in Dark and until the tile has loaded. */
  grain?: { tile: CanvasImageSource; lift: string; key?: string } | null
  dpr?: number
}

export const FOOT_GAP = 14

const GEO = PLATE_GEO
/** Flat paper pixels in the photograph average ~248.6/255; a 1.026 RGB gain restores exact theme paper brightness under
 *  the text columns (Rule 2.10: contrast shift ≤ ±2% in Book, Light, White and Dark) while keeping the photographed
 *  gutter curve and stacks intact. The gain is baked into `pages-shade.webp` (scripts/bake-plate-gain.mjs, lossless,
 *  16 Dec 2026): the browser no longer reads the whole photograph back to the CPU on first draw (0.1–0.9 s) and the
 *  drawn pixels are the same. `docs/design/leather-book-2026-12-11/plate/pages-shade.webp` is the photograph before it. */
export const PAGES_SHADE_GAIN = 1.026

let pagesPromise: Promise<CanvasImageSource> | null = null
let boardPromise: Promise<HTMLImageElement> | null = null
let footPromise: Promise<HTMLImageElement> | null = null

/** The board's foot in the photograph: its leather shows for 13 rows under the pages (18 less the 5 its outline leaves
 *  clear), and the deeper foot is let in right under the pages, above those rows. */
const FOOT_ROWS = 18
const FOOT_CLEAR = 5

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

/** The pages photograph (gain already applied in the file) copied onto a canvas once: the drawer samples a canvas, as
 *  it did when the gain was applied here, so every resampled pixel is the same. */
function pagesSource(img: HTMLImageElement): CanvasImageSource {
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
  return c
}

/** Lazy-loads the plate images once; skips board-shade.webp when `needBoard` is false (Dark). */
export async function loadBookPlate(needBoard: boolean, needFoot = false): Promise<LoadedPlate> {
  if (!pagesPromise) pagesPromise = loadImage(pagesShadeUrl).then(pagesSource)
  if (needBoard && !boardPromise) boardPromise = loadImage(boardShadeUrl)
  if (needBoard && needFoot && !footPromise) footPromise = loadImage(boardFootUrl)
  const [pages, board, foot] = await Promise.all([
    pagesPromise,
    needBoard ? boardPromise! : Promise.resolve(null),
    needBoard && needFoot ? footPromise!.catch(() => null) : Promise.resolve(null),
  ])
  return { geo: GEO, pages, board, foot }
}

/**
 * Two window-sized working surfaces, kept between draws (16 Dec 2026): a draw used to allocate six (20.7 MB each at
 * 2880 × 1800) and let them go. Each use starts from a cleared surface in its default state, exactly as a new canvas
 * would, so the picture is the same. They are released a few seconds after the last draw so idle memory stays low.
 */
const SURFACE_IDLE_MS = 8000
let surfaces: [HTMLCanvasElement, HTMLCanvasElement] | null = null
let surfaceTimer: ReturnType<typeof setTimeout> | null = null

function workingSurfaces(W: number, H: number): [HTMLCanvasElement, HTMLCanvasElement] {
  if (!surfaces) surfaces = [document.createElement('canvas'), document.createElement('canvas')]
  for (const c of surfaces) {
    if (c.width !== W || c.height !== H) {
      c.width = W
      c.height = H
    }
  }
  if (surfaceTimer !== null) clearTimeout(surfaceTimer)
  surfaceTimer = setTimeout(releasePlateSurfaces, SURFACE_IDLE_MS)
  return surfaces
}

/** Frees the working surfaces (they are made again on the next draw). */
export function releasePlateSurfaces(): void {
  if (surfaceTimer !== null) clearTimeout(surfaceTimer)
  surfaceTimer = null
  if (surfaces) for (const c of surfaces) { c.width = 0; c.height = 0 }
  surfaces = null
}

/** Runs `use` on `c` cleared to transparent and in a fresh context's state (high-quality smoothing, as the drawer's
 *  surfaces always had); restores the default state afterwards. */
function onFresh(c: HTMLCanvasElement, use: (x: CanvasRenderingContext2D) => void): boolean {
  const x = c.getContext('2d')
  if (!x) return false
  x.save()
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.globalCompositeOperation = 'source-over'
  x.clearRect(0, 0, c.width, c.height)
  setHighQualitySmoothing(x)
  try {
    use(x)
  } finally {
    x.restore()
  }
  return true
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
    foot = 0,
    grain = null,
    dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  } = opts
  if (pageBox.w <= 0 || pageBox.h <= 0) return
  const W = opts.insideCover ? canvas.width : Math.round(canvas.clientWidth * dpr)
  const H = opts.insideCover ? canvas.height : Math.round(canvas.clientHeight * dpr)
  if (W <= 0 || H <= 0) return
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H

  const { GH, X, S, top, bottom, columns } = layout(geo, pageBox, progress, dpr)
  const { top: t, bottom: b } = geo.insets
  // The deeper foot (device px): only the board grows, and only with its leather loaded.
  const footImg = drawBoard && board ? plate.foot ?? null : null
  const deep = footImg && foot > 0 ? Math.max(0, X(foot) - S(FOOT_ROWS - FOOT_CLEAR)) : 0
  const footTop = bottom - S(FOOT_ROWS)

  const paint = (ctx: CanvasRenderingContext2D, img: CanvasImageSource) => {
    setHighQualitySmoothing(ctx)
    const grow = img === board ? deep : 0
    const sy = [0, t, GH - b, GH]
    // Lower the entire photographed board together. Dropping only the central strip left a step
    // where it met the mitred corners, most visible at the left of the audio controls.
    const dy = [top, top + S(t), bottom - S(b) + grow, bottom + grow]
    columns.forEach(([sx0, sx1, dx0, dx1], i) => {
      if (sx1 <= sx0 || dx1 <= dx0) return
      for (let j = 0; j < sy.length - 1; j++) {
        if (dy[j + 1] <= dy[j]) continue
        // The stack columns omit read/unread leaves. At the foot that same crop would cut
        // a notch out of the corner, so keep the full width of the leather there.
        const lower = grow && j === sy.length - 2
        const start = lower && i === 1 ? columns[0][1] : sx0
        const end = lower && i === columns.length - 2 ? columns[i + 1][0] : sx1
        ctx.drawImage(img, start, sy[j], end - start, sy[j + 1] - sy[j], dx0, dy[j], dx1 - dx0, dy[j + 1] - dy[j])
      }
    })
    if (opts.insideCover && img === board && footImg) {
      // The photograph is neutral beneath the page block. Carry its own
      // leather across the uncovered turn-ins before tinting the board.
      const band = Math.max(1, S(40)), tile = Math.max(1, S(footImg.naturalWidth))
      const patch = document.createElement('canvas')
      patch.width = tile; patch.height = band
      const skin = patch.getContext('2d')!
      skin.drawImage(footImg, 0, 0, tile, S(footImg.naturalHeight))
      const fade = skin.createLinearGradient(0, 0, 0, band)
      fade.addColorStop(0, 'transparent')
      fade.addColorStop(.45, '#000')
      skin.globalCompositeOperation = 'destination-in'
      skin.fillStyle = fade
      skin.fillRect(0, 0, tile, band)
      ctx.save()
      ctx.globalCompositeOperation = 'source-atop'
      for (const [y, direction] of [[top, 1], [bottom, -1]]) {
        ctx.save()
        ctx.translate(0, y)
        ctx.scale(1, direction)
        ctx.globalAlpha = direction > 0 ? .9 : .58
        for (let dx = S(24); dx < W; dx += tile) ctx.drawImage(patch, dx, 0)
        ctx.restore()
      }
      ctx.restore()
    }
    if (!grow || !footImg) return
    // Carry the leather grain into the side returns and fade it into the original rounded lip.
    // The overlap is inside the board: neither its silhouette nor the desk shadow gains a seam.
    const blend = Math.max(1, S(20)), x0 = columns[0][3] - blend
    const width = columns[columns.length - 1][2] + blend - x0
    const h = grow + S(14), y = footTop - S(14)
    const strip = document.createElement('canvas')
    strip.width = width; strip.height = h
    const x = strip.getContext('2d')!
    setHighQualitySmoothing(x)
    const tw = Math.max(1, S(footImg.naturalWidth)), th = Math.max(h, S(footImg.naturalHeight))
    for (let i = 0; i < width; i += tw) x.drawImage(footImg, i, 0, tw, th)
    const shade = x.createLinearGradient(0, 0, 0, h)
    shade.addColorStop(.14, 'rgba(0,0,0,.53)')
    shade.addColorStop(.34, 'rgba(0,0,0,.09)')
    shade.addColorStop(.7, 'rgba(0,0,0,.06)')
    shade.addColorStop(1, 'rgba(0,0,0,.45)')
    x.fillStyle = shade; x.fillRect(0, 0, width, h)
    x.globalCompositeOperation = 'destination-in'
    const ends = x.createLinearGradient(0, 0, width, 0)
    const fade = Math.min(.5, blend / width)
    ends.addColorStop(0, 'transparent'); ends.addColorStop(fade, '#000')
    ends.addColorStop(1 - fade, '#000'); ends.addColorStop(1, 'transparent')
    x.fillStyle = ends; x.fillRect(0, 0, width, h)
    const lip = x.createLinearGradient(0, 0, 0, h)
    lip.addColorStop(0, 'transparent'); lip.addColorStop(.14, '#000')
    lip.addColorStop(.78, '#000'); lip.addColorStop(1, 'transparent')
    x.fillStyle = lip; x.fillRect(0, 0, width, h)
    ctx.save()
    ctx.globalCompositeOperation = 'source-atop'
    ctx.drawImage(strip, x0, y)
    ctx.restore()
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, W, H)
  setHighQualitySmoothing(ctx)

  // `shape` holds one photograph nine-sliced (the outline for the shadow, then the mask of each layer); `work` takes the
  // shadow, then each layer in turn. The operations and their order are those of the drawer before 16 Dec 2026, which
  // made a new pair of canvases for each: the shadow's outline and the board layer's mask are the same picture, so the
  // board is sliced once for both.
  const [shape, work] = workingSurfaces(W, H)
  let shapeOf: CanvasImageSource | null = null
  const shapeFrom = (img: CanvasImageSource) => {
    if (shapeOf === img) return
    onFresh(shape, sx => paint(sx, img))
    shapeOf = img
  }

  const layer = (img: CanvasImageSource, fill: (x: CanvasRenderingContext2D) => string | CanvasGradient, blend: GlobalCompositeOperation, over?: (x: CanvasRenderingContext2D) => void) => {
    shapeFrom(img)
    onFresh(work, x => {
      setHighQualitySmoothing(x)
      x.drawImage(shape, 0, 0)
      x.globalCompositeOperation = 'source-in'
      x.fillStyle = fill(x)
      x.fillRect(0, 0, W, H)
      x.globalCompositeOperation = blend
      // shapeFrom already sliced this photograph at the final device resolution.
      // Blend it once instead of resampling every strip under a blend operation.
      x.drawImage(shape, 0, 0)
      over?.(x)
      x.globalCompositeOperation = 'destination-in'
      setHighQualitySmoothing(x)
      x.drawImage(shape, 0, 0)
    })
    return work
  }

  const tint = shadowColour(room) || 'rgb(0,0,0)'
  if (shadow > 0 && shadowReach != null) {
    // Three soft copies of the board's own outline (or the pages' outline in boardless Dark), drawn off-canvas so
    // only the shadows land on the canvas: a sharp contact shadow, a wider soft one, and a faint wide room shade.
    const r = shadowReach * dpr
    const outline = drawBoard && board ? board : pages
    shapeFrom(outline)
    const OFF = W + 4 * r
    const rgb = tint.match(/\d+/g)?.join(',') || '0,0,0'
    onFresh(work, x => {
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
    })
    setHighQualitySmoothing(ctx)
    ctx.drawImage(work, 0, 0)
  }

  if (drawBoard && board) {
    setHighQualitySmoothing(ctx)
    ctx.drawImage(
      layer(
        board,
        x => {
          const g = x.createLinearGradient(0, top, 0, bottom + deep)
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
  if (opts.insideCover) return
  // The paper stock: the tile multiplied over the whole paper, a page at a time, from the page's top-left corner.
  const stock = grain ? (x: CanvasRenderingContext2D) => {
    const tw = (grain.tile as HTMLImageElement).naturalWidth || (grain.tile as HTMLCanvasElement).width
    const pattern = tw > 0 ? x.createPattern(grain.tile, 'repeat') : null
    if (!pattern) return
    const k = (PAPER_TILE_PX * dpr) / tw
    const half = X(pageBox.x + pageBox.w / 2)
    x.globalCompositeOperation = 'multiply'
    x.fillStyle = pattern
    for (const [x0, x1, ox] of [[0, half, X(pageBox.x)], [half, W, half]] as const) {
      pattern.setTransform(new DOMMatrix().translate(ox, X(pageBox.y)).scale(k))
      x.fillRect(x0, 0, x1 - x0, H)
    }
  } : undefined
  ctx.drawImage(layer(pages, () => (grain ? grain.lift : paper), 'multiply', stock), 0, 0)
}

/** The paper tile's width on the page, CSS px (realism/styles.css: `512px 512px`). */
export const PAPER_TILE_PX = 512

const tiles = new Map<string, HTMLImageElement | Promise<unknown> | null>()
/** The theme's stock as the stylesheet has it (realism/paper.lazy.css --nr-paper-grain, --nr-paper-lift): the tile's
 *  address is read from the rule, so the plate and the turning leaf lay the same file. None in Dark. */
function stockOf(root: HTMLElement, dark: boolean): { url: string; lift: string } | null {
  if (dark) return null
  const style = getComputedStyle(root)
  // WebKit serialises a custom-property URL as url(\/assets\/paper-grain\.webp). Passed straight
  // to Image.src, the leading backslash and slash treat “assets” as a host instead of a local path.
  const url = style.getPropertyValue('--nr-paper-grain').match(/url\((['"]?)(.+?)\1\)/)?.[2]?.replace(/\\([/.])/g, '$1')
  const lift = style.getPropertyValue('--nr-paper-lift').trim()
  return url && lift ? { url, lift } : null
}
/** The stock to draw with, once its tile has loaded (null until then, in Dark, and before the stock's rules are in);
 *  `key` names it in a picture's key. */
export function paperStock(root: HTMLElement, dark: boolean): { tile: CanvasImageSource; lift: string; key: string } | null {
  const stock = stockOf(root, dark)
  const tile = stock ? tiles.get(stock.url) : null
  return stock && tile instanceof HTMLImageElement ? { tile, lift: stock.lift, key: `|${stock.url}|${stock.lift}` } : null
}
/** Loads the theme's tile once; resolves when `paperStock` has it (or it cannot be loaded). */
export function loadPaperStock(root: HTMLElement, dark: boolean): Promise<unknown> {
  return loadTile(stockOf(root, dark)?.url)
}
function loadTile(url: string | null | undefined): Promise<unknown> {
  if (!url) return Promise.resolve()
  const got = tiles.get(url)
  if (got !== undefined) return Promise.resolve(got)
  const loading = loadImage(url).then(img => { tiles.set(url, img) }, () => { tiles.set(url, null) })
  tiles.set(url, loading)
  return loading
}
/**
 * The tile the settled reader will name (paper.lazy.css: White and Light the white stock, the other light themes the
 * warm one; none in Dark or on e-ink), asked for before it settles. Book mode's opening (delight/flyController.ts) asks
 * while the book flies in: the plate's first draw, which the board's swing is cut from, then waits for no fetch.
 */
export function warmPaperStock(root: HTMLElement): void {
  const theme = root.dataset.theme
  if (theme === 'dark' || root.dataset.eink === 'true' || document.documentElement.dataset.eink === 'true') return
  void loadTile(theme === 'light' || theme === 'white' ? paperGrainWhiteUrl : paperGrainWarmUrl)
}

/**
 * The picture drawn before the current one, kept so that going back to it costs a copy instead of a draw (16 Dec 2026):
 * chat docked and closed again, Compare and back, a theme and back, the margin reader and back. A copy at the same size
 * is the same pixels. Released half a minute after its last use.
 */
const SAVED_IDLE_MS = 30000
let saved: { canvas: HTMLCanvasElement; key: string } | null = null
let spare: HTMLCanvasElement | null = null
let savedTimer: ReturnType<typeof setTimeout> | null = null

function touchSaved(): void {
  if (savedTimer !== null) clearTimeout(savedTimer)
  savedTimer = setTimeout(() => {
    savedTimer = null
    for (const c of [saved?.canvas, spare]) if (c) { c.width = 0; c.height = 0 }
    saved = null
    spare = null
  }, SAVED_IDLE_MS)
}

function copyCanvas(to: HTMLCanvasElement, from: HTMLCanvasElement): void {
  if (to.width !== from.width) to.width = from.width
  if (to.height !== from.height) to.height = from.height
  onFresh(to, x => x.drawImage(from, 0, 0))
}

/** Keeps a copy of what `canvas` shows now, drawn for `key`. */
export function keepPlatePicture(canvas: HTMLCanvasElement, key: string): void {
  if (!key || canvas.width <= 0 || canvas.height <= 0) return
  if (!saved) saved = { canvas: document.createElement('canvas'), key }
  copyCanvas(saved.canvas, canvas)
  saved.key = key
  touchSaved()
}

/**
 * When the kept picture was drawn for `key` at W × H device px, puts it on `canvas` and returns true; what `canvas`
 * showed (drawn for `currentKey`, if any) becomes the kept picture, so going back once more is a copy too.
 */
export function restorePlatePicture(canvas: HTMLCanvasElement, key: string, W: number, H: number, currentKey: string | null): boolean {
  if (!saved || saved.key !== key || saved.canvas.width !== W || saved.canvas.height !== H) return false
  const keepCurrent = !!currentKey && canvas.width === W && canvas.height === H
  if (keepCurrent) {
    spare ??= document.createElement('canvas')
    copyCanvas(spare, canvas)
  }
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H
  const from = saved.canvas
  onFresh(canvas, x => x.drawImage(from, 0, 0))
  if (keepCurrent && spare) {
    saved = { canvas: spare, key: currentKey! }
    spare = from
  }
  touchSaved()
  return true
}
