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
 * 17 Dec 2026: at device resolution, `scale` = device px per CSS px) and drawn to the pasted sheet's size (drawPastedown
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

/** The pastedown's place inside the board, CSS px from the page block's top-left (x from the block's left). */
export interface Pastedown { x0: number; x1: number; y0: number; y1: number; inset: number; joint: number }
/**
 * Where the pastedown lies (owner feedback 18 Dec 2026: "rn they look like a page you can turn due to the stitching and
 * 3d, it should look more like the backside of the hardcover front page"): the whole inside of the board from the
 * board's rim (`cut`, where the plate's paper began) to the spine and from the block's head to its foot is the leather
 * turned in over the board; the marbled sheet is pasted flat inside it, `inset` in from the head and tail,
 * with the plate’s existing leather counted at the fore-edge. It runs to the `joint` at the spine.
 */
export function pastedownBox(G: BookGeom, cut: number): Pastedown {
  return { x0: Math.max(0, cut - 3), x1: G.mid, y0: -Math.min(2, .4 * G.ov.t), y1: G.H + Math.min(3, .3 * G.ov.b), inset: Math.round(.025 * G.H), joint: Math.max(4, Math.round(.009 * G.H)) }
}

/**
 * The inside of the front board, drawn flat over the plate's left half in `x` (CSS px, the block's top-left at px, py):
 * the turn-in (the binding's leather, in shade), the marbled sheet pasted on it with the paper's edge showing as a
 * hairline, a soft shade into the joint, and the joint itself. No page shape, no stack of leaves, nothing that curls.
 */
function drawPastedown(x: CanvasRenderingContext2D, G: BookGeom, B: Pastedown, px: number, py: number, top: string, dpr: number, grain: CanvasImageSource, dim?: number): void {
  const hex = (q: string) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))
  const rgb = (c: number[], k: number) => `rgb(${c.map((v) => Math.round(v * k)).join(',')})`
  const leather = /^#[0-9a-f]{6}$/i.test(top) ? hex(top) : [70, 50, 34]
  const X0 = px + B.x0, X1 = px + B.x1, Y0 = py + B.y0, Y1 = py + B.y1
  x.save()
  // The head and foot of the photographed cover dip into the hinge.
  // Leave their original silhouette visible, including the rounded corners.
  const bend = Math.min(B.inset * 3, (X1 - X0) / 4)
  x.beginPath()
  x.moveTo(X0, Y0 + 4)
  x.quadraticCurveTo(X0, Y0, X0 + 4, Y0)
  x.lineTo(X1 - bend, Y0)
  x.bezierCurveTo(X1 - .45 * bend, Y0, X1 - .2 * bend, Y0 + B.inset * .37, X1, Y0 + B.inset * .37)
  x.lineTo(X1, Y1 - B.inset * .38)
  x.bezierCurveTo(X1 - .2 * bend, Y1 - B.inset * .38, X1 - .45 * bend, Y1, X1 - bend, Y1)
  x.lineTo(X0 + 4, Y1)
  x.quadraticCurveTo(X0, Y1, X0, Y1 - 4)
  x.closePath()
  x.clip()
  // Continue the cover's grain over the folded leather. The plate already supplies the outer rim at the fore-edge.
  const sx = X0 + Math.max(.5 * B.inset, B.inset - B.x0), sy = Y0 + B.inset
  const sw = X1 - B.joint - sx, sh = Y1 - B.inset - sy
  x.fillStyle = rgb(leather, 1.04)
  x.fillRect(X0, Y0, X1 - X0, Y1 - Y0)
  const texture = x.createPattern(grain, 'repeat')!
  texture.setTransform(new DOMMatrix().scale(.5 * G.H / 808))
  x.save()
  x.globalCompositeOperation = 'overlay'
  x.globalAlpha = .76
  x.fillStyle = texture
  x.fillRect(X0, Y0, X1 - X0, Y1 - Y0)
  x.restore()
  // Continue the softly rounded spine of the binding into the turn-in.
  const welt = x.createLinearGradient(X0, 0, X0 + .6 * B.inset, 0)
  welt.addColorStop(0, 'rgba(0,0,0,.26)')
  welt.addColorStop(.4, 'rgba(255,244,218,.08)')
  welt.addColorStop(1, 'rgba(255,244,218,0)')
  x.fillStyle = welt
  x.fillRect(X0, Y0, B.inset, Y1 - Y0)
  // The rounded board rim catches light at the head and casts a narrow shadow at the foot.
  const roll = x.createLinearGradient(0, Y0, 0, Y1)
  const lip = Math.min(.5, 6 / (Y1 - Y0))
  roll.addColorStop(0, 'rgba(255,244,218,.1)')
  roll.addColorStop(lip, 'rgba(255,244,218,0)')
  roll.addColorStop(1 - lip, 'rgba(0,0,0,0)')
  roll.addColorStop(1, 'rgba(0,0,0,.32)')
  x.fillStyle = roll
  x.fillRect(X0, Y0, X1 - X0, Y1 - Y0)
  // Mitres at the two folded corners. The thin light edge belongs to the fold, not the paper.
  for (const [y, dir] of [[Y0, 1], [Y1, -1]]) {
    for (const i of [0, 1]) {
      x.beginPath()
      x.moveTo(X0, y + dir * i)
      x.lineTo(sx, y + dir * (B.inset + i))
      x.lineWidth = .85
      x.strokeStyle = i ? 'rgba(255,244,218,.15)' : 'rgba(0,0,0,.5)'
      x.stroke()
    }
  }
  // The cut edge is a sliver of unprinted paper with a hairline of contact shade at the foot.
  x.fillStyle = 'rgba(0,0,0,.38)'
  x.fillRect(sx - 1, sy - 1, sw + 1, sh + 2.5)
  x.fillStyle = '#aca78f'
  x.fillRect(sx - .5, sy - .5, sw + .5, sh + .85)
  x.drawImage(marbleOnce(Math.round(sw * dpr), Math.round(sh * dpr), top, dpr), sx, sy, sw, sh)
  // The paper is pressed into the joint. The rest of the sheet stays flat.
  const shade = x.createLinearGradient(X1 - B.joint, 0, X1 - B.joint - 4 * B.joint, 0)
  shade.addColorStop(0, 'rgba(18,12,4,.54)')
  shade.addColorStop(.24, 'rgba(18,12,4,.18)')
  shade.addColorStop(.5, 'rgba(18,12,4,.06)')
  shade.addColorStop(1, 'rgba(18,12,4,0)')
  x.fillStyle = shade; x.fillRect(sx, sy, sw, sh)
  const joint = x.createLinearGradient(X1 - B.joint, 0, X1, 0)
  joint.addColorStop(0, rgb(leather, .64))
  joint.addColorStop(.36, rgb(leather, .9))
  joint.addColorStop(.7, rgb(leather, .71))
  joint.addColorStop(1, rgb(leather, .39))
  x.fillStyle = joint; x.fillRect(X1 - B.joint, Y0, B.joint, Y1 - Y0)
  // Dim inside the same contour. A rectangular shade would square off the corners again.
  if (dim) { x.fillStyle = `rgba(0,0,0,${dim})`; x.fillRect(X0, Y0, X1 - X0, Y1 - Y0) }
  x.restore()
}

/**
 * The left half of the open book as one picture (board, stack and page from the plate), w × h from the board's top
 * edge (−G.ov.t). pastedown: the inside of the board with the marbled endpaper pasted on it (`cut`: where the board's
 * rim ends).
 */
export async function leftHalfURL(G: BookGeom, P: PlateSource, w: number, h: number, pastedown: { cut: number; top: string; grain: CanvasImageSource; dim?: number } | null): Promise<string> {
  const { dpr } = P, c = canvas(Math.round(w * dpr), Math.round(h * dpr))
  const x = c.getContext('2d')!
  const copy = () => x.drawImage(P.canvas, (P.ox + G.mid - w) * dpr, (P.oy - G.ov.t) * dpr, w * dpr, h * dpr, 0, 0, w * dpr, h * dpr)
  copy()
  if (pastedown) {
    const B = pastedownBox(G, pastedown.cut)
    // The plate underneath already casts the shadow above the dipped hinge.
    // Suppress that faint duplicate without cutting into the opaque leather.
    x.save()
    x.beginPath()
    x.rect((w - 3 * B.inset) * dpr, 0, 3 * B.inset * dpr, B.inset * dpr)
    x.clip()
    x.globalCompositeOperation = 'destination-in'
    copy()
    x.restore()
    x.scale(dpr, dpr)
    drawPastedown(x, G, B, w - G.mid, G.ov.t, pastedown.top, dpr, pastedown.grain, pastedown.dim)
  }
  return canvasURL(c)
}
