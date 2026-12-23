/** The marbled endpaper's pixels, apart from any page or canvas, so a worker can make them (marble.worker.ts). */
import { clamp, lerp } from './motion'

/**
 * The marbled endpaper in the binding's colour (`top`), w × h px; w × h are device px, `scale` = device px per CSS px.
 *
 * The desktop pastedown uses a combed pattern, the narrow phone cover keeps its original veining.
 * A printed sheet (owner feedback 18 Dec 2026: "the marbled pages looks too shiny IMO. they need to look paler and more
 * printed - this goes for all colors"; the review's option B): the binding's colour let down with the paper's cream, the
 * veins cream with no gilt line and no grey sheen beside them, a narrower range from the shallows to the deeps, and the
 * paper's grain over the ink. The design reference's marble (delight.js `marble`) had a gilt vein and a grey sheen.
 */
export function marblePixels(w: number, h: number, top: string, scale = 1, combed = false): Uint8ClampedArray<ArrayBuffer> {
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
    [.42, pale], [.55, pale], [.63, deep],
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
  const data = new Uint8ClampedArray(w * h * 4)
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
      data[o] = col[0] * g; data[o + 1] = col[1] * g; data[o + 2] = col[2] * g; data[o + 3] = 255
    }
  }
  return data
}
