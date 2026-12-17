/**
 * The leather hardcover and the marbled endpaper (Anders, 16 Dec 2026), ported verbatim from the design reference
 * `delight.js` (`drawCover` style 'inset', `marble`, `endpaperURL`). The board: the book's leather (gradient top →
 * bottom, grain tile in overlay), a French groove by the spine, lit head and darker foot and fore-edge, and the book's
 * painting set into the leather inside a gilt fillet, recessed. The painting is never stretched or cropped. u = board
 * height / 808 (1 = the reader's closed book). The marble: twice domain-warped fbm noise in the binding's colour.
 */
import { clamp, lerp } from './motion'

export interface Leather { top: string; bottom: string }

/** Draws the front board into `x` (a 2D context already scaled to CSS px). `unit`: the height `u` is measured against. */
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

/**
 * The marbled endpaper in the binding's colour (`top`), w × h px, drawn `scale` times as fine (the device's pixels). The
 * marble's field is smooth, so it is worked out at half size; with a `scale` its colours, whose veins are narrow, are
 * laid on at full size, so the veins stay sharp on a high-density screen (Anders, 17 Dec 2026: "the marble page looks kinda low
 * resolution"; it was coloured at half the CSS size and scaled up, four times on a retina screen).
 */
export function marble(w: number, h: number, top: string, make: (w: number, h: number) => HTMLCanvasElement = (cw, ch) => Object.assign(document.createElement('canvas'), { width: cw, height: ch }), scale?: number): HTMLCanvasElement {
  const sw = Math.ceil(w / 2) + 1, sh = Math.ceil(h / 2) + 1, field = new Float32Array(sw * sh)
  const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
  const noise = (px: number, py: number) => { const i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) }
  const fbm = (px: number, py: number) => { let a = 0, m = .5; for (let o = 0; o < 4; o++) { a += m * noise(px, py); px *= 2.03; py *= 2.03; m *= .5 } return a }
  const hex = (q: string) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))
  const base = hex(top), tint = base.map((v) => v * .55 + 255 * .25), cream = [236, 226, 204], gold = [201, 165, 96]
  const dark = base.map((v) => v * .78)
  const stops: Array<[number, number[]]> = [[0, dark], [.42, base], [.58, tint], [.625, cream], [.645, gold], [.665, cream], [.7, tint], [.82, base], [1, dark]]
  const pal = (t: number) => { t = clamp(t); for (let k = 1; k < stops.length; k++) if (t <= stops[k][0]) { const [a, ca] = stops[k - 1], [b, cb] = stops[k], f = (t - a) / (b - a); return ca.map((v, i) => v + (cb[i] - v) * f) } return stops[stops.length - 1][1] }
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const px = i / 38, py = j / 52
    const qx = fbm(px, py), qy = fbm(px + 5.2, py + 1.3)
    const rx = fbm(px + 3 * qx + 1.7, py + 3 * qy + 9.2), ry = fbm(px + 3 * qx + 8.3, py + 3 * qy + 2.8)
    const v = fbm(px + 3.5 * rx, py + 3.5 * ry)
    field[j * sw + i] = v * 3.4 + .1 * Math.sin(j / 6 + rx * 5)
  }
  if (!scale) {
    // The phone's endpaper as the reference draws it (check-new-reader-phone-opening.mjs holds it to the reference):
    // coloured at half size and scaled up.
    const hw = sw - 1, hh = sh - 1, c = make(hw, hh), x = c.getContext('2d')!, im = x.createImageData(hw, hh)
    for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) {
      const t = field[j * sw + i] % 1, col = pal(t < 0 ? t + 1 : t), o = (j * hw + i) * 4
      im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255
    }
    x.putImageData(im, 0, 0)
    const big = make(w, h); const bx = big.getContext('2d')!; bx.imageSmoothingQuality = 'high'; bx.drawImage(c, 0, 0, w, h)
    return big
  }
  const N = 1024, lut = new Uint8ClampedArray(N * 3)
  for (let k = 0; k < N; k++) lut.set(pal(k / (N - 1)), k * 3)
  const W = Math.round(w * scale), H = Math.round(h * scale), big = make(W, H), bx = big.getContext('2d')!, im = bx.createImageData(W, H), d = im.data
  const step = 1 / (2 * scale)
  for (let Y = 0; Y < H; Y++) {
    const gy = Math.min(sh - 1.001, (Y + .5) * step), j = Math.floor(gy), fy = gy - j
    for (let X = 0; X < W; X++) {
      const gx = Math.min(sw - 1.001, (X + .5) * step), i = Math.floor(gx), fx = gx - i, o = j * sw + i
      const t = lerp(lerp(field[o], field[o + 1], fx), lerp(field[o + sw], field[o + sw + 1], fx), fy) % 1
      const k = Math.round((t < 0 ? t + 1 : t) * (N - 1)) * 3, p = (Y * W + X) * 4
      d[p] = lut[k]; d[p + 1] = lut[k + 1]; d[p + 2] = lut[k + 2]; d[p + 3] = 255
    }
  }
  bx.putImageData(im, 0, 0)
  return big
}

/** The free endpaper's back (the phone's board): the marble, shaded into the gutter. */
export function endpaperURL(w: number, h: number, top: string): string {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }), x = c.getContext('2d')!
  x.drawImage(marble(c.width, c.height, top), 0, 0)
  const g = x.createLinearGradient(w, 0, w - 46, 0); g.addColorStop(0, 'rgba(20,14,6,.34)'); g.addColorStop(1, 'rgba(20,14,6,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  return c.toDataURL('image/jpeg', .92)
}
