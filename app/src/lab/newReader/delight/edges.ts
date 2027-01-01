/**
 * The page's true shape, cut from the book's own plate (step 4b wiring), ported from the design reference
 * `docs/design/leather-book-2026-12-11/delight/delight.js` (`edgeCut`, `pageShape`, `shapeFace`, `leftHalfURL`).
 *
 * The reference reads its plate canvas with the page block at (160, 160) CSS px; production's plate (realism/
 * NrSpreadBook) is a canvas of its own size and place, so `PlateSource` says where the page block's top-left sits in
 * it (`ox`, `oy`, CSS px) and its device-pixel ratio. The pastedown is drawn inside that plate.
 */
import { clamp, type BookGeom } from './motion'
import { marble, printMarble } from './cover'

export interface PlateSource {
  canvas: HTMLCanvasElement
  /** Dark has no board behind the pages. Their outline is in the plate’s alpha channel. */
  dark?: boolean
  /** The page block's left and top inside the canvas, CSS px (the reference's 160, 160). */
  ox: number
  oy: number
  dpr: number
}

export interface PageShape { canvas: HTMLCanvasElement; url: string; w: number; h: number; cut: number }

/** Raw RGBA pixels as a bitmap file: a V4 header that names the four channels, then the rows as they are, top first. */
export function bitmapFile(w: number, h: number, pixels: Uint8ClampedArray<ArrayBuffer>): Blob {
  const head = new DataView(new ArrayBuffer(122))
  head.setUint16(0, 0x424d); head.setUint32(2, 122 + pixels.length, true); head.setUint32(10, 122, true)
  head.setUint32(14, 108, true); head.setInt32(18, w, true); head.setInt32(22, -h, true)
  head.setUint16(26, 1, true); head.setUint16(28, 32, true); head.setUint32(30, 3, true); head.setUint32(34, pixels.length, true)
  for (const [k, mask] of [0xff, 0xff00, 0xff0000, 0xff000000].entries()) head.setUint32(54 + 4 * k, mask, true)
  head.setUint32(70, 0x73524742, true)
  return new Blob([head.buffer, pixels], { type: 'image/bmp' })
}

const shown = async (blob: Blob): Promise<{ url: string; image: HTMLImageElement }> => {
  const url = URL.createObjectURL(blob), image = new Image()
  image.src = url
  await image.decode().catch(() => undefined)
  return { url, image }
}

let bitmaps: Promise<boolean> | null = null
/** Whether this browser draws such a file as it should, its transparency included (asked once, with one clear pixel and one half-clear). */
const drawsBitmaps = () => bitmaps ??= (async () => {
  const { url, image } = await shown(bitmapFile(2, 1, new Uint8ClampedArray([10, 200, 30, 255, 250, 20, 20, 0])))
  URL.revokeObjectURL(url)
  const x = Object.assign(document.createElement('canvas'), { width: 2, height: 1 }).getContext('2d', { willReadFrequently: true })
  if (!x || image.naturalWidth !== 2) return false
  x.drawImage(image, 0, 0)
  const d = x.getImageData(0, 0, 2, 1).data
  return Math.abs(d[0] - 10) < 4 && Math.abs(d[1] - 200) < 4 && Math.abs(d[2] - 30) < 4 && d[3] === 255 && d[7] === 0
})().catch(() => false)

/**
 * A canvas as an image URL, decoded before it is shown, so making the opening's faces does not stall the first frames of
 * the motion. The pixels go into the file as they are (23 Dec 2026): Chrome encodes PNG on the main thread in idle
 * slices, one picture after another (150 ms before the book could fly), and WebP on threads that a freshly started
 * browser runs slowly. The files live in memory only, until the opening is disposed.
 */
export async function canvasURL(c: HTMLCanvasElement, pixels?: ImageData): Promise<string> {
  if (c.width > 0 && c.height > 0 && await drawsBitmaps()) {
    const data = pixels ?? c.getContext('2d')!.getImageData(0, 0, c.width, c.height)
    return (await shown(bitmapFile(c.width, c.height, data.data as Uint8ClampedArray<ArrayBuffer>))).url
  }
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'))
  return blob ? (await shown(blob)).url : c.toDataURL('image/png')
}

const canvas = (w: number, h: number): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: w, height: h })

/**
 * The plate copied into memory once, for the opening's cuts. Each cut read the plate itself back from the graphics card,
 * which stopped the book's flight for 50 ms in all (Chrome, 25 Dec 2026). The plate on the page stays the card's own.
 */
export function plateInMemory(P: PlateSource): PlateSource {
  const c = canvas(P.canvas.width, P.canvas.height), x = c.getContext('2d', { willReadFrequently: true })
  if (!x) return P
  x.drawImage(P.canvas, 0, 0)
  return { ...P, canvas: c }
}

/** Where the left page's paper begins (CSS px from the page block's left): the board comes right up to it. */
export function edgeCut(G: BookGeom, P: PlateSource): number {
  const { dpr } = P, y = Math.round((P.oy + G.H / 2) * dpr), n = Math.round(G.mid / 3 * dpr)
  const d = P.canvas.getContext('2d')!.getImageData(Math.round(P.ox * dpr), y, n, 1).data
  let last = -1; for (let i = 0; i < n; i++) { const l = .3 * d[4 * i] + .59 * d[4 * i + 1] + .11 * d[4 * i + 2]; if (P.dark ? d[4 * i + 3] < 128 : l < 135) last = i }
  return Math.min(.03 * G.H, (last + 1) / dpr)
}

/** A whole page in its true shape (the bow by the spine included, the stack at the fore-edge left out), board transparent. */
export async function pageShape(G: BookGeom, P: PlateSource, side: 'l' | 'r', cut = edgeCut(G, P)): Promise<PageShape> {
  const { dpr } = P, w = G.mid - cut, c = canvas(Math.round(w * dpr), Math.round(G.H * dpr))
  const x = c.getContext('2d', { willReadFrequently: true })!, x0 = side === 'r' ? P.ox + G.mid : P.ox + cut
  x.drawImage(P.canvas, x0 * dpr, P.oy * dpr, w * dpr, G.H * dpr, 0, 0, c.width, c.height)
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data
  for (let i = 0; i < d.length; i += 4) {
    // In Dark the page is darker than the cutoff for leather. Keep its own alpha, excluding the cast shadow.
    if (P.dark) { if (d[i + 3] < 128) d[i + 3] = 0; continue }
    const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]
    d[i + 3] = Math.round(255 * clamp((l - 135) / 40))
  }
  x.putImageData(im, 0, 0)
  return { canvas: c, url: await canvasURL(c, im), w, h: G.H, cut }
}

const marbles = new Map<string, HTMLCanvasElement>()
/** A marble was made ahead (the second opening only): one within a tenth of the page's size is then used. */
let warmed = false
/**
 * The marble for a leather, made once (it is drawn pixel by pixel). Made at about the page's size in device px (D11,
 * 17 Dec 2026: at device resolution, `scale` = device px per CSS px) and drawn to the pasted sheet's size (printEndpaper
 * scales it), so it can be made ahead (`warmMarble`) while the book flies, not after the plate (D12, 17 Dec 2026: that wait
 * was part of the rest on the closed book).
 */
function marbleOnce(w: number, h: number, top: string, scale: number): HTMLCanvasElement {
  const m = marbles.get(top)
  const near = warmed ? .1 : 0
  if (m && Math.abs(m.width - w) <= w * near && Math.abs(m.height - h) <= h * near) return m
  const made = marble(w, h, top, undefined, scale, true); marbles.clear(); marbles.set(top, made)
  return made
}
/** The marble being made in the worker, by leather. Settles always; a worker that cannot run leaves it to marbleOnce. */
const making = new Map<string, Promise<void>>()
/** Makes the marbled endpaper ahead of the opening (see marbleOnce); w × h in CSS px, `dpr` device px per CSS px. */
export function warmMarble(w: number, h: number, top: string, dpr: number): void {
  warmed = true
  const W = Math.round(w * dpr), H = Math.round(h * dpr), have = marbles.get(top)
  if (have && have.width === W && have.height === H) return
  making.set(top, new Promise<void>(done => {
    let worker: Worker | null = null
    const end = () => { window.clearTimeout(timer); worker?.terminate(); making.delete(top); done() }
    const timer = window.setTimeout(end, 1500)
    try {
      worker = new Worker(new URL('./marble.worker.ts', import.meta.url), { type: 'module' })
      worker.onerror = end
      worker.onmessage = ({ data }: MessageEvent<Uint8ClampedArray<ArrayBuffer>>) => {
        const made = canvas(W, H)
        printMarble(made, data)
        marbles.clear(); marbles.set(top, made)
        end()
      }
      worker.postMessage({ w: W, h: H, top, scale: dpr })
    } catch { end() }
  }))
}
/** The same marble for the 3D book (book3d/attach.ts), when it is made. */
export async function marbleMade(w: number, h: number, top: string, dpr: number): Promise<HTMLCanvasElement> {
  if (!making.has(top)) warmMarble(w, h, top, dpr)
  await making.get(top)
  return marbleOnce(Math.round(w * dpr), Math.round(h * dpr), top, dpr)
}


/**
 * The print belongs to the board. Its edges are straight and its ink gets
 * no modelling from the page stack or gutter.
 */
export function boardPrintBox(w: number, h: number, cut: number) {
  const rim = Math.round(h * .024)
  return { left: Math.max(cut, rim), top: rim, width: w - Math.max(cut, rim), height: h - 2 * rim }
}

/** One bitmap for both the moving cover and the open board. */
export async function leftHalfURL(G: BookGeom, P: PlateSource, w: number, h: number, pastedown: { cut: number; top: string; bottom: string } | null): Promise<string> {
  const { dpr } = P, c = canvas(Math.round(w * dpr), Math.round(h * dpr))
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(P.canvas, (P.ox + G.mid - w) * dpr, (P.oy - G.ov.t) * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr)
  if (pastedown) {
    const cut = Math.floor((w - G.mid + pastedown.cut) * dpr)
    const b = boardPrintBox(c.width, c.height, cut)
    await making.get(pastedown.top)
    const ink = marbleOnce(b.width, b.height, pastedown.top, dpr)
    if (!P.dark) {
      // Render the same photographic binding without the white leaves.
      // Keep the original shadow and silhouette from the plate outside the print area.
      const rt = await import('../realism/plateRuntime')
      const leather = canvas(c.width, c.height)
      rt.drawBookPlate(leather, await rt.loadBookPlate(true, true), {
        pageBox: { x: w - G.mid, y: G.ov.t, w: G.W, h: G.H },
        paper: 'transparent', coverTop: pastedown.top, coverBottom: pastedown.bottom,
        insideCover: true, progress: 0, shadow: 0, dpr,
      })
      x.drawImage(leather, 0, 0)
    }
    x.drawImage(ink, b.left, b.top, b.width, b.height)
    if (P.dark) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(b.left, b.top, b.width, b.height) }
  }
  return canvasURL(c)
}
