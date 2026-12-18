/**
 * The page's true shape, cut from the book's own plate (step 4b wiring), ported verbatim from the design reference
 * `docs/design/leather-book-2026-12-11/delight/delight.js` (`edgeCut`, `pageShape`, `shapeFace`, `leftHalfURL`).
 *
 * The reference reads its plate canvas with the page block at (160, 160) CSS px; production's plate (realism/
 * NrSpreadBook) is a canvas of its own size and place, so `PlateSource` says where the page block's top-left sits in
 * it (`ox`, `oy`, CSS px) and its device-pixel ratio. Everything else is the reference's arithmetic, unchanged.
 */
import { clamp, type BookGeom } from './motion'
import { marble } from './cover'

export interface PlateSource {
  canvas: HTMLCanvasElement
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
  let last = -1; for (let i = 0; i < n; i++) { const l = .3 * d[4 * i] + .59 * d[4 * i + 1] + .11 * d[4 * i + 2]; if (l < 135) last = i }
  return Math.min(.03 * G.H, (last + 1) / dpr)
}

/** A whole page in its true shape (the bow by the spine included, the stack at the fore-edge left out), board transparent. */
export async function pageShape(G: BookGeom, P: PlateSource, side: 'l' | 'r', cut = edgeCut(G, P)): Promise<PageShape> {
  const { dpr } = P, w = G.mid - cut, c = canvas(Math.round(w * dpr), Math.round(G.H * dpr))
  const x = c.getContext('2d')!, x0 = side === 'r' ? P.ox + G.mid : P.ox + cut
  x.drawImage(P.canvas, x0 * dpr, P.oy * dpr, w * dpr, G.H * dpr, 0, 0, c.width, c.height)
  const im = x.getImageData(0, 0, c.width, c.height), d = im.data
  for (let i = 0; i < d.length; i += 4) { const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; d[i + 3] = Math.round(255 * clamp((l - 135) / 40)) }
  x.putImageData(im, 0, 0)
  return { canvas: c, url: await canvasURL(c), w, h: G.H, cut }
}

const marbles = new Map<string, HTMLCanvasElement>()
/** A marble was made ahead (the second opening only): one within a tenth of the page's size is then used. */
let warmed = false
/**
 * The marble for a leather, made once (it is drawn pixel by pixel). Made at about the page's size in device px (D11,
 * 17 Dec 2026: at device resolution, `scale` = device px per CSS px) and drawn to the pasted sheet's size (drawPastedown
 * scales it), so it can be made ahead (`warmMarble`) while the book flies, not after the plate (D12, 17 Dec 2026: that wait
 * was part of the rest on the closed book).
 */
function marbleOnce(w: number, h: number, top: string, scale: number): HTMLCanvasElement {
  const m = marbles.get(top)
  const near = warmed ? .1 : 0
  if (m && Math.abs(m.width - w) <= w * near && Math.abs(m.height - h) <= h * near) return m
  const made = marble(w, h, top, undefined, scale); marbles.clear(); marbles.set(top, made)
  return made
}
/** Makes the marbled endpaper ahead of the opening (see marbleOnce); w × h in CSS px, `dpr` device px per CSS px. */
export function warmMarble(w: number, h: number, top: string, dpr: number): void {
  warmed = true
  marbleOnce(Math.round(w * dpr), Math.round(h * dpr), top, dpr)
}

/** The pastedown's place inside the board, CSS px from the page block's top-left (x from the block's left). */
export interface Pastedown { x0: number; x1: number; y0: number; y1: number; inset: number; joint: number }
/**
 * Where the pastedown lies (owner feedback 18 Dec 2026: "rn they look like a page you can turn due to the stitching and
 * 3d, it should look more like the backside of the hardcover front page"): the whole inside of the board from the
 * board's rim (`cut`, where the plate's paper began) to the spine and from the block's head to its foot is the leather
 * turned in over the board; the marbled sheet is pasted flat inside it, `inset` in from the head, the fore-edge and the
 * tail, and runs to the `joint` at the spine.
 */
export function pastedownBox(G: BookGeom, cut: number): Pastedown {
  return { x0: cut, x1: G.mid, y0: -Math.min(2, .4 * G.ov.t), y1: G.H + Math.min(3, .3 * G.ov.b), inset: Math.round(.014 * G.H), joint: Math.max(3, Math.round(.0065 * G.H)) }
}

/**
 * The inside of the front board, drawn flat over the plate's left half in `x` (CSS px, the block's top-left at px, py):
 * the turn-in (the binding's leather, in shade), the marbled sheet pasted on it with the paper's edge showing as a
 * hairline, a soft shade into the joint, and the joint itself. No page shape, no stack of leaves, nothing that curls.
 */
function drawPastedown(x: CanvasRenderingContext2D, G: BookGeom, B: Pastedown, px: number, py: number, top: string, dpr: number): void {
  const hex = (q: string) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))
  const rgb = (c: number[], k: number) => `rgb(${c.map((v) => Math.round(v * k)).join(',')})`
  const leather = /^#[0-9a-f]{6}$/i.test(top) ? hex(top) : [70, 50, 34]
  const X0 = px + B.x0, X1 = px + B.x1, Y0 = py + B.y0, Y1 = py + B.y1
  x.save()
  // the turn-in: the leather folded over the board's edges, lying in the board's own shade
  x.fillStyle = rgb(leather.map((v) => v + 10), .8); x.fillRect(X0, Y0, X1 - X0, Y1 - Y0)
  const band = (x0: number, y0: number, x1: number, y1: number, c0: string) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c0); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X0, Y0, X1 - X0, Y1 - Y0) }
  band(X0, 0, X0 + 4, 0, 'rgba(0,0,0,.2)'); band(0, Y0, 0, Y0 + 4, 'rgba(0,0,0,.2)'); band(0, Y1, 0, Y1 - 3, 'rgba(0,0,0,.14)')
  // the sheet, pasted flat: three sides in from the turn-in, the fourth at the joint
  const sx = X0 + B.inset, sy = Y0 + B.inset, sw = X1 - B.joint - sx, sh = Y1 - B.inset - sy
  x.drawImage(marbleOnce(Math.round(sw * dpr), Math.round(sh * dpr), top, dpr), sx, sy, sw, sh)
  // the paper's cut edge on the leather, and the light the lamp leaves along its head
  x.strokeStyle = 'rgba(20,12,4,.34)'; x.lineWidth = 1 / Math.max(1, dpr); x.strokeRect(sx, sy, sw, sh)
  const shade = x.createLinearGradient(X1 - B.joint, 0, X1 - B.joint - 16, 0); shade.addColorStop(0, 'rgba(30,20,8,.24)'); shade.addColorStop(1, 'rgba(30,20,8,0)')
  x.fillStyle = shade; x.fillRect(sx, sy, sw, sh)
  // the joint: where the board hinges on the spine
  const joint = x.createLinearGradient(X1 - B.joint, 0, X1, 0); joint.addColorStop(0, rgb(leather, .42)); joint.addColorStop(.5, rgb(leather, .6)); joint.addColorStop(1, rgb(leather, .36))
  x.fillStyle = joint; x.fillRect(X1 - B.joint, Y0, B.joint, Y1 - Y0)
  x.restore()
}

/**
 * The left half of the open book as one picture (board, stack and page from the plate), w × h from the board's top
 * edge (−G.ov.t). pastedown: the inside of the board with the marbled endpaper pasted on it (`cut`: where the board's
 * rim ends).
 */
export async function leftHalfURL(G: BookGeom, P: PlateSource, w: number, h: number, pastedown: { cut: number; top: string; dim?: number } | null): Promise<string> {
  const { dpr } = P, c = canvas(Math.round(w * dpr), Math.round(h * dpr))
  const x = c.getContext('2d')!
  x.drawImage(P.canvas, (P.ox + G.mid - w) * dpr, (P.oy - G.ov.t) * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr)
  if (pastedown) {
    x.scale(dpr, dpr)
    const B = pastedownBox(G, pastedown.cut)
    drawPastedown(x, G, B, w - G.mid, G.ov.t, pastedown.top, dpr)
    // Dark: the pale sheet lies in the dim room's light (owner feedback 18 Dec 2026: Dark "should feel dark").
    if (pastedown.dim) { x.fillStyle = `rgba(0,0,0,${pastedown.dim})`; x.fillRect(w - G.mid + B.x0, G.ov.t + B.y0, B.x1 - B.x0, B.y1 - B.y0) }
  }
  return canvasURL(c)
}
