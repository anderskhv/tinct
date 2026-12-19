/**
 * The leather hardcover and the marbled endpaper (Anders, 16 Dec 2026), ported verbatim from the design reference
 * `delight.js` (`drawCover` style 'inset', `marble`, `endpaperURL`). The board: the book's leather (gradient top →
 * bottom, grain tile in overlay), a French groove by the spine, lit head and darker foot and fore-edge, and the book's
 * painting set into the leather inside a gilt fillet, recessed. The painting is never stretched or cropped. u = board
 * height / 808 (1 = the reader's closed book). The marble: twice domain-warped fbm noise in the binding's colour, printed
 * (see `marble`).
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
 * The marbled endpaper in the binding's colour (`top`), w × h px; w × h are device px, `scale` = device px per CSS px.
 *
 * The desktop pastedown uses a combed pattern, the narrow phone cover keeps its original veining.
 * A printed sheet (owner feedback 18 Dec 2026: "the marbled pages looks too shiny IMO. they need to look paler and more
 * printed - this goes for all colors"; the review's option B): the binding's colour let down with the paper's cream, the
 * veins cream with no gilt line and no grey sheen beside them, a narrower range from the shallows to the deeps, and the
 * paper's grain over the ink. The design reference's marble (delight.js `marble`) had a gilt vein and a grey sheen.
 */
export function marble(w: number, h: number, top: string, make: (w: number, h: number) => HTMLCanvasElement = (cw, ch) => Object.assign(document.createElement('canvas'), { width: cw, height: ch }), scale = 1, combed = false): HTMLCanvasElement {
  const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
  const noise = (px: number, py: number) => { const i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) }
  const fbm = (px: number, py: number) => { let a = 0, m = .5; for (let o = 0; o < 4; o++) { a += m * noise(px, py); px *= 2.03; py *= 2.03; m *= .5 } return a }
  const hex = (q: string) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16))
  const mix = (a: number[], b: number[], f: number) => a.map((v, i) => v + (b[i] - v) * f)
  const cream = [233, 224, 204], paper = [214, 204, 186]
  // The ink, printed: the binding's colour let down with the paper; its deeps a little darker, its shallows nearer the cream.
  const ink = mix(hex(top), paper, .38), deep = ink.map((v) => v * .9), pale = mix(ink, cream, .34)
  const wash = mix(ink, cream, .6), tint = mix(ink, cream, .16)
  const stops: Array<[number, number[]]> = combed ? [
    [0, tint], [.15, wash], [.18, tint], [.29, ink], [.34, wash], [.37, wash],
    [.42, pale], [.55, pale], [.63, mix(ink, [191, 129, 83], .72)],
    [.67, mix(wash, cream, .5)], [.72, pale], [.8, ink], [.86, tint], [.92, wash], [1, tint],
  ] : [[0, deep], [.42, ink], [.6, pale], [.632, cream], [.658, cream], [.69, pale], [.82, ink], [1, deep]]
  const pal = (t: number) => { t = clamp(t); for (let k = 1; k < stops.length; k++) if (t <= stops[k][0]) { const [a, ca] = stops[k - 1], [b, cb] = stops[k], f = (t - a) / (b - a); return ca.map((v, i) => v + (cb[i] - v) * f) } return stops[stops.length - 1][1] }
  // The comb has more bands. Mix the ink once per tone, then sample it without allocating an array per pixel.
  const tones = combed ? Array.from({ length: 1025 }, (_, i) => pal(i / 1024)) : null
  // Sample the comb every two CSS pixels at most. Keep the final print at device resolution.
  const ST = combed ? Math.min(4, Math.max(2, Math.round(2 * scale))) : 4, gw = Math.ceil(w / ST) + 1, gh = Math.ceil(h / ST) + 1, F = new Float32Array(gw * gh * 2), u = 1 / (2 * 38 * scale)
  for (let gj = 0; gj < gh; gj++) for (let gi = 0; gi < gw; gi++) {
    const px = gi * ST * u, py = gj * ST * u * 38 / 52
    const qx = fbm(px, py), qy = fbm(px + 5.2, py + 1.3)
    if (combed) {
      // Draw a comb through the floating pigment, then feather those arcs with a second, wider pass.
      const across = px + .53 * (qx - .5) + .18 * Math.sin(2.6 * py + qy)
      const along = py + .78 * (qy - .5)
      const teeth = Math.sin(10 * across + 2.2 * Math.sin(2.5 * along + qx))
      const o = (gj * gw + gi) * 2
      F[o] = along * 1.45 + .62 * Math.sqrt(1 + .98 * teeth) + .46 * Math.sin(4 * across + along * 3)
      F[o + 1] = qx
      continue
    }
    const rx = fbm(px + 3 * qx + 1.7, py + 3 * qy + 9.2), ry = fbm(px + 3 * qx + 8.3, py + 3 * qy + 2.8)
    const o = (gj * gw + gi) * 2; F[o] = fbm(px + 3.5 * rx, py + 3.5 * ry); F[o + 1] = rx
  }
  const out = make(w, h), ox = out.getContext('2d')!, im = ox.createImageData(w, h)
  // The paper's grain over the ink: a tooth of about one CSS px, from an integer hash (no trigonometry per pixel).
  const cell = Math.max(1, Math.round(scale))
  for (let j = 0; j < h; j++) {
    const gy = j / ST, j0 = Math.floor(gy), fy = gy - j0, cj = Math.floor(j / cell)
    for (let i = 0; i < w; i++) {
      const gx = i / ST, i0 = Math.floor(gx), fx = gx - i0, a = (j0 * gw + i0) * 2, b = a + gw * 2
      const v = lerp(lerp(F[a], F[a + 2], fx), lerp(F[b], F[b + 2], fx), fy), rx = lerp(lerp(F[a + 1], F[a + 3], fx), lerp(F[b + 1], F[b + 3], fx), fy)
      const t = combed ? (v * 1.24 + 1.6 * rx) % 1 : (v * 3.4 + .1 * Math.sin(j / (12 * scale) + rx * 5)) % 1
      let n = Math.imul(Math.floor(i / cell) + 1, 374761393) ^ Math.imul(cj + 1, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16
      const g = (combed ? .935 : .955) + (combed ? .115 : .075) * ((n >>> 0) / 4294967296)
      const tone = t < 0 ? t + 1 : t
      const col = tones ? tones[Math.round(tone * 1024)] : pal(tone), o = (j * w + i) * 4
      im.data[o] = col[0] * g; im.data[o + 1] = col[1] * g; im.data[o + 2] = col[2] * g; im.data[o + 3] = 255
    }
  }
  ox.putImageData(im, 0, 0)
  return out
}

/** The free endpaper's back (the phone's board): the marble, shaded into the gutter. */
export function endpaperURL(w: number, h: number, top: string): string {
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }), x = c.getContext('2d')!
  x.drawImage(marble(c.width, c.height, top), 0, 0)
  const g = x.createLinearGradient(w, 0, w - 46, 0); g.addColorStop(0, 'rgba(20,14,6,.34)'); g.addColorStop(1, 'rgba(20,14,6,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  return c.toDataURL('image/jpeg', .92)
}
