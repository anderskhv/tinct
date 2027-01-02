/**
 * The leather hardcover and the marbled endpaper (Anders, 16 Dec 2026), ported verbatim from the design reference
 * `delight.js` (`drawCover` style 'inset', `marble`, `endpaperURL`). The board: the book's leather (gradient top →
 * bottom, grain tile in overlay), a French groove by the spine, lit head and darker foot and fore-edge, and the book's
 * painting set into the leather inside a gilt fillet, recessed. The painting is never stretched or cropped. u = board
 * height / 808 (1 = the reader's closed book). The marble: twice domain-warped fbm noise in the binding's colour, printed
 * (see `marble`).
 */
import { marblePixels } from './marblePixels'

export interface Leather { top: string; bottom: string }

/** Draws the front board into `x` (a 2D context already scaled to CSS px). `unit`: the height `u` is measured against. */
/**
 * Where the painting stands on a cover `w` by `h`, the painting `aw` wide for its height: as `drawCover` sets it. The 3D
 * book is laid so that this is the cover pressed in the library (book3d/attach.ts `flyIn`).
 */
export function coverFace(w: number, h: number, aw: number) {
  const gx = Math.max(4, w * .045), m = Math.max(6, Math.min(w, h) * .085)
  let ph = h - m * 2.25, pw = ph * aw
  if (pw > w - gx - 2 * m) { pw = w - gx - 2 * m; ph = pw / aw }
  return { left: gx + (w - gx - pw) / 2, top: (h - ph) / 2 - m * .14, width: pw, height: ph }
}
export function drawCover(x: CanvasRenderingContext2D, w: number, h: number, { art, colours, leather, unit = h, stamp }: { art: CanvasImageSource & { width: number; height: number }; colours: Leather; leather: CanvasImageSource; unit?: number; stamp?: string }): void {
  x.save()
  const r = Math.min(w, h) * .014, { top, bottom } = colours, u = unit / 808
  x.beginPath(); x.roundRect(0, 0, w, h, [2 * u, r, r, 2 * u]); x.clip()
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, w, h)
  const pat = x.createPattern(leather, 'repeat')!
  pat.setTransform(new DOMMatrix().scale(.5 * Math.max(.25, u))); x.globalCompositeOperation = 'overlay'; x.fillStyle = pat; x.fillRect(0, 0, w, h)
  x.globalCompositeOperation = 'source-over'
  const edge = (x0: number, y0: number, x1: number, y1: number, c0: string) => { const e = x.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, c0); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(0, 0, w, h) }
  edge(0, 0, 0, 10 * u, 'rgba(255,245,220,.16)'); edge(0, h, 0, h - 12 * u, 'rgba(0,0,0,.28)'); edge(w, 0, w - 10 * u, 0, 'rgba(0,0,0,.18)')
  const gx = Math.max(4, w * .045); x.fillStyle = 'rgba(0,0,0,.32)'; x.fillRect(gx, 0, 2.2 * Math.max(.4, u), h); x.fillStyle = 'rgba(255,240,210,.10)'; x.fillRect(gx + 2.2 * Math.max(.4, u), 0, 1.2 * Math.max(.4, u), h)
  edge(0, 0, gx, 0, 'rgba(0,0,0,.22)')
  const gold = (y0: number, y1: number) => { const q = x.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#f6e3a6'); q.addColorStop(.45, '#c9a14f'); q.addColorStop(.55, '#a9832f'); q.addColorStop(1, '#ecd290'); return q }
  const cx = gx + (w - gx) / 2
  const text = (t: string, size: number, y: number, { italic = false, spacing = 0, weight = 500 } = {}) => {
    x.font = `${italic ? 'italic ' : ''}${weight} ${size}px "EB Garamond"`; (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = spacing + 'px'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillText(t, cx, y + 1.2 * u)
    x.fillStyle = gold(y - size * .8, y); x.fillText(t, cx, y)
  }
  // the painting, sunk into the board: a margin of leather all round (wider at the foot for the stamp), a gilt fillet
  const m = Math.max(6, Math.min(w, h) * .085), aw = art.width / art.height
  let ph = h - m * 2.25, pw = ph * aw
  if (pw > w - gx - 2 * m) { pw = w - gx - 2 * m; ph = pw / aw }
  const px = gx + (w - gx - pw) / 2, py = (h - ph) / 2 - m * .14
  const k = Math.max(.35, u)
  x.lineWidth = 1.3 * k; x.strokeStyle = gold(py - 6 * k, py + ph + 6 * k); x.strokeRect(px - 5.5 * k, py - 5.5 * k, pw + 11 * k, ph + 11 * k)
  x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(px - 1.5 * k, py - 1.5 * k, pw + 3 * k, ph + 3 * k)
  x.drawImage(art, px, py, pw, ph)
  const sh = (x0: number, y0: number, x1: number, y1: number, c0: string) => { const e = x.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, c0); e.addColorStop(1, 'rgba(0,0,0,0)'); return e }
  x.fillStyle = sh(0, py, 0, py + 9 * k, 'rgba(0,0,0,.42)'); x.fillRect(px, py, pw, 9 * k)
  x.fillStyle = sh(px, 0, px + 7 * k, 0, 'rgba(0,0,0,.30)'); x.fillRect(px, py, 7 * k, ph)
  x.fillStyle = 'rgba(255,240,210,.22)'; x.fillRect(px, py + ph - .8 * k, pw, .8 * k); x.fillRect(px + pw - .8 * k, py, .8 * k, ph)
  if (stamp) text(stamp, Math.max(8, w * .024), h - m * .42, { italic: true, weight: 400 })
  x.restore()
}

/** The marbled endpaper (marblePixels.ts) on a canvas of its own. */
export function marble(w: number, h: number, top: string, make: (w: number, h: number) => HTMLCanvasElement = (cw, ch) => Object.assign(document.createElement('canvas'), { width: cw, height: ch }), scale = 1, combed = false): HTMLCanvasElement {
  const out = make(w, h)
  printMarble(out, marblePixels(w, h, top, scale, combed))
  return out
}
/** Puts made pixels on a canvas of their size. */
export function printMarble(canvas: HTMLCanvasElement, pixels: Uint8ClampedArray<ArrayBuffer>): void {
  const x = canvas.getContext('2d')!, image = x.createImageData(canvas.width, canvas.height)
  image.data.set(pixels)
  x.putImageData(image, 0, 0)
}

/** The free endpaper's back (the phone's board): the marble, shaded into the gutter. */
export function endpaperURL(w: number, h: number, top: string): string {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }), x = c.getContext('2d')!
  x.drawImage(marble(c.width, c.height, top), 0, 0)
  const g = x.createLinearGradient(w, 0, w - 46, 0); g.addColorStop(0, 'rgba(20,14,6,.34)'); g.addColorStop(1, 'rgba(20,14,6,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  return c.toDataURL('image/jpeg', .92)
}
