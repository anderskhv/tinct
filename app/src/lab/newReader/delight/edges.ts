/**
 * The page's true shape, cut from the book's own plate (step 4b wiring), ported from the design reference
 * `docs/design/leather-book-2026-12-11/delight/delight.js` (`edgeCut`, `pageShape`, `shapeFace`, `leftHalfURL`).
 *
 * The reference reads its plate canvas with the page block at (160, 160) CSS px; production's plate (realism/
 * NrSpreadBook) is a canvas of its own size and place, so `PlateSource` says where the page block's top-left sits in
 * it (`ox`, `oy`, CSS px) and its device-pixel ratio. The pastedown is drawn inside that plate.
 */
import { clamp, type BookGeom } from './motion'
import { marble } from './cover'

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

/**
 * A canvas as an image URL. The reference uses data URLs; here the picture is encoded off the main thread (toBlob) and
 * decoded before it is shown, so making the opening's faces does not stall the first frames of the motion.
 */
export async function canvasURL(c: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'))
  const url = blob ? URL.createObjectURL(blob) : c.toDataURL('image/png')
  const i = new Image(); i.src = url
  try { await i.decode() } catch { /* shown anyway */ }
  return url
}

const canvas = (w: number, h: number): HTMLCanvasElement => Object.assign(document.createElement('canvas'), { width: w, height: h })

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
  const x = c.getContext('2d')!, x0 = side === 'r' ? P.ox + G.mid : P.ox + cut
  x.drawImage(P.canvas, x0 * dpr, P.oy * dpr, w * dpr, G.H * dpr, 0, 0, c.width, c.height)
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data
  for (let i = 0; i < d.length; i += 4) {
    // In Dark the page is darker than the cutoff for leather. Keep its own alpha, excluding the cast shadow.
    if (P.dark) { if (d[i + 3] < 128) d[i + 3] = 0; continue }
    const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]
    d[i + 3] = Math.round(255 * clamp((l - 135) / 40))
  }
  x.putImageData(im, 0, 0)
  return { canvas: c, url: await canvasURL(c), w, h: G.H, cut }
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
/** Makes the marbled endpaper ahead of the opening (see marbleOnce); w × h in CSS px, `dpr` device px per CSS px. */
export function warmMarble(w: number, h: number, top: string, dpr: number): void {
  warmed = true
  marbleOnce(Math.round(w * dpr), Math.round(h * dpr), top, dpr)
}


/**
 * Print directly into the paper footprint on the actual board. Preserve the
 * photographed leather, including its mitres, the bowed head and the foot.
 * The dark plate omits leather entirely and supplies its silhouette in alpha.
 */
export function printEndpaper(plate: ImageData, ink: ImageData, dark: boolean): void {
  const { width, height, data } = plate
  const fold = Math.max(2, Math.round(height * .045))
  for (let col = 0; col < width; col++) {
    const t = Math.max(0, 1 - (width - 1 - col) / fold)
    // The last few millimetres turn away from the light at the crease.
    const light = (dark ? .5 : 1) * (1 - .27 * t ** 4)
    const sourceX = Math.min(ink.width - 1, Math.floor(col * ink.width / width))
    for (let row = 0; row < height; row++) {
      const i = 4 * (row * width + col)
      const l = .3 * data[i] + .59 * data[i + 1] + .11 * data[i + 2]
      const coverage = dark ? (data[i + 3] >= 128 ? 1 : 0) : clamp((l - 135) / 40)
      if (!coverage) continue
      const j = 4 * (Math.floor(row * ink.height / height) * ink.width + sourceX)
      const gain = light * (dark ? 1 : l / 250)
      for (let c = 0; c < 3; c++) data[i + c] += coverage * (ink.data[j + c] * gain - data[i + c])
    }
  }
}

/** One bitmap for both the moving cover and the open board. */
export async function leftHalfURL(G: BookGeom, P: PlateSource, w: number, h: number, pastedown: { cut: number; top: string } | null): Promise<string> {
  const { dpr } = P, c = canvas(Math.round(w * dpr), Math.round(h * dpr))
  const x = c.getContext('2d')!
  x.drawImage(P.canvas, (P.ox + G.mid - w) * dpr, (P.oy - G.ov.t) * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr)
  if (pastedown) {
    const left = Math.max(0, Math.floor((w - G.mid + pastedown.cut - 3) * dpr))
    const page = x.getImageData(left, 0, c.width - left, c.height)
    const print = marbleOnce(page.width, page.height, pastedown.top, dpr)
    printEndpaper(page, print.getContext('2d')!.getImageData(0, 0, print.width, print.height), !!P.dark)
    x.putImageData(page, left, 0)
  }
  return canvasURL(c)
}
