/**
 * The phone page's paper stock as drawn pixels, for the two sheets of a page turn (NrPageSlide).
 *
 * The page itself draws its stock in CSS (realism/paper.lazy.css: the theme's grain multiplied over the lifted paper).
 * WebKit paints a new compositing layer's large background images only once they are decoded again, a frame or two
 * later, whether or not they are already on screen elsewhere. A turn makes new layers, so its sheets flashed. A canvas
 * is painted with its pixels in the layer's first frame. Three canvases, one per sheet, are drawn once for a theme and
 * window and used for every turn after.
 */
interface Area { width: number; height: number }

const tiles = new Map<string, HTMLImageElement>()
const sheets: Array<{ canvas: HTMLCanvasElement; key: string } | null> = [null, null, null]

/** The tile, once it has loaded; `then` runs when it does. */
function tileOf(url: string, then?: () => void): HTMLImageElement | null {
  let tile = tiles.get(url)
  if (!tile) {
    tile = new Image()
    tile.src = url
    tiles.set(url, tile)
    tile.onerror = () => tiles.delete(url)
  }
  if (tile.complete && tile.naturalWidth) return tile
  if (then) tile.addEventListener('load', then, { once: true })
  return null
}

const urlIn = (value: string) => /url\(["']?(.*?)["']?\)/.exec(value)?.[1] ?? null

/** The room's stock as it stands: the tile, its size, and the paper it lies on. Null: this theme has no texture. */
function stockOf(room: Element) {
  const style = getComputedStyle(room)
  const url = urlIn(style.backgroundImage)
  if (!url) return null
  // White lays two impressions with a white wash between them (`--nr-fibre`); Paper one.
  const twice = !!style.getPropertyValue('--nr-fibre').trim()
  return { url, twice, size: parseFloat(style.backgroundSize) || 512, paper: style.backgroundColor }
}

function draw(canvas: HTMLCanvasElement, tile: HTMLImageElement, stock: NonNullable<ReturnType<typeof stockOf>>, area: Area, scale: number): boolean {
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  canvas.width = Math.round(area.width * scale)
  canvas.height = Math.round(area.height * scale)
  ctx.scale(scale, scale)
  const impress = () => {
    for (let y = 0; y < area.height; y += stock.size) for (let x = 0; x < area.width; x += stock.size) ctx.drawImage(tile, x, y, stock.size, stock.size)
  }
  ctx.fillStyle = stock.paper
  ctx.fillRect(0, 0, area.width, area.height)
  if (stock.twice) {
    impress()
    ctx.fillStyle = 'rgba(255, 255, 255, .502)'
    ctx.fillRect(0, 0, area.width, area.height)
  }
  ctx.globalCompositeOperation = 'multiply'
  impress()
  ctx.globalCompositeOperation = 'source-over'
  return true
}

/** The drawn paper of sheet 0 (leaving), 1 (arriving) or 2 (the back of a folded page); null until its tile has loaded, or without a texture. */
export function paperStock(room: Element, sheet: 0 | 1 | 2): HTMLCanvasElement | null {
  const box = room.getBoundingClientRect(), area: Area = { width: box.width, height: box.height }
  const stock = stockOf(room)
  const tile = stock && tileOf(stock.url)
  if (!stock || !tile || !area.width || !area.height) return null
  const scale = Math.min(3, window.devicePixelRatio || 1)
  const key = [stock.url, stock.twice, stock.size, stock.paper, area.width, area.height, scale].join('|')
  const ready = sheets[sheet]
  if (ready?.key === key) return ready.canvas
  const canvas = ready?.canvas ?? document.createElement('canvas')
  canvas.className = 'nr-slide-stock'
  if (!draw(canvas, tile, stock, area, scale)) return null
  sheets[sheet] = { canvas, key }
  return canvas
}

/** Draw both sheets ahead of the first turn, and again when the theme or the window changes. */
export function warmPaper(layer: HTMLElement): () => void {
  const root = layer.closest<HTMLElement>('.lab')
  let timer = 0, live = true, tries = 0
  const warm = () => {
    timer = 0
    const room = root?.querySelector(':scope > .nr-room')
    const stock = room && stockOf(room)
    // The paper's own stylesheet comes after the first page: look until it is there.
    if (!stock) { if (tries++ < 120) timer = window.setTimeout(warm, 250); return }
    if (!tileOf(stock.url, () => { if (live) again() })) return
    if (paperStock(room, 0)) { paperStock(room, 1); paperStock(room, 2) }
  }
  const again = () => { window.clearTimeout(timer); tries = 0; timer = window.setTimeout(warm, 200) }
  warm()
  const seen = root && typeof MutationObserver === 'function' ? new MutationObserver(again) : null
  if (root) seen?.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-nr-settled'] })
  window.addEventListener('resize', again)
  return () => { live = false; window.clearTimeout(timer); seen?.disconnect(); window.removeEventListener('resize', again) }
}
