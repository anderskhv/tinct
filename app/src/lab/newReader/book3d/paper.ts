/**
 * A sheet of book paper, made once: how high it stands at each spot (green), and what lies in it (red: fibres and the
 * odd fleck, grey where there is nothing). It repeats without a seam. The shader lays it along the sheet itself, a
 * different part of it on each leaf, and lets the lamp find the relief.
 */
const N = 1024
/** What one tile covers, in the book's cm. */
export const SHEET_CM = 11
let sheet: HTMLCanvasElement | null = null, making: Promise<void> | null = null
export const paperSheet = () => sheet
/** It takes a fifth of a second to make: a piece at a time, so that the reader answers meanwhile. */
export const makePaper = () => making ??= make().then(made => { sheet = made })
/** Lets a key or a press in, and keeps its place before the reader's later work where the browser can (scheduler.yield). */
const pause = () => (window as { scheduler?: { yield?: () => Promise<void> } }).scheduler?.yield?.() ?? new Promise<void>(done => { setTimeout(done) })
async function make(): Promise<HTMLCanvasElement> {
  let seed = 20261230
  const rnd = () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296 }
  const height = new Float32Array(N * N)
  for (const [cells, strength] of [[9, 0.5], [23, 0.55], [61, 0.75], [139, 0.8], [311, 0.6]] as const) {
    const g = Float32Array.from({ length: cells * cells }, rnd), stretch = cells // felt runs a little along the sheet
    for (let y = 0; y < N; y++) {
      const v = (y / N) * stretch, j = Math.floor(v), fy = v - j, wy = fy * fy * (3 - 2 * fy), a = (j % cells) * cells, b = ((j + 1) % cells) * cells
      for (let x = 0; x < N; x++) {
        const u = (x / N) * cells, i = Math.floor(u), fx = u - i, wx = fx * fx * (3 - 2 * fx), i0 = i % cells, i1 = (i + 1) % cells
        const top = g[a + i0] + (g[a + i1] - g[a + i0]) * wx, foot = g[b + i0] + (g[b + i1] - g[b + i0]) * wx
        height[y * N + x] += (top + (foot - top) * wy - 0.5) * strength
      }
    }
    await pause()
  }
  const strands = (count: number, long: number, wide: number, ink: () => string, ground: string) => {
    const c = document.createElement('canvas'); c.width = c.height = N
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.fillStyle = ground; x.fillRect(0, 0, N, N); x.lineCap = 'round'
    for (let k = 0; k < count; k++) {
      const px = rnd() * N, py = rnd() * N, a = rnd() * 6.283, l = long * (0.3 + rnd()), bend = (rnd() - 0.5) * l * 0.9
      x.strokeStyle = ink(); x.lineWidth = wide * (0.6 + rnd() * 0.8)
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
        const sx = px + ox, sy = py + oy
        if (sx < -l || sy < -l || sx > N + l || sy > N + l) continue
        const ex = sx + Math.cos(a) * l, ey = sy + Math.sin(a) * l
        x.beginPath(); x.moveTo(sx, sy); x.quadraticCurveTo((sx + ex) / 2 - Math.sin(a) * bend, (sy + ey) / 2 + Math.cos(a) * bend, ex, ey); x.stroke()
      }
    }
    return x
  }
  const fibres = strands(5200, 34, 2.2, () => (rnd() < 0.5 ? 'rgb(255 255 255 / 13%)' : 'rgb(0 0 0 / 13%)'), '#808080'), felt = fibres.getImageData(0, 0, N, N).data
  fibres.canvas.width = fibres.canvas.height = 0 // its room given back at once
  await pause()
  const inIt = strands(150, 26, 1.1, () => `rgb(${rnd() < 0.7 ? '70 52 34' : '255 255 255'} / ${10 + rnd() * 20}%)`, '#808080')
  for (let k = 0; k < 190; k++) { inIt.fillStyle = `rgb(60 44 28 / ${12 + rnd() * 26}%)`; inIt.beginPath(); inIt.ellipse(4 + rnd() * (N - 8), 4 + rnd() * (N - 8), 0.7 + rnd() * 1.2, 0.6 + rnd() * 0.8, rnd() * 3, 0, 7); inIt.fill() }
  await pause()
  const out = inIt.getImageData(0, 0, N, N), d = out.data
  for (let i = 0; i < N * N; i++) d[i * 4 + 1] = Math.max(0, Math.min(255, 128 + height[i] * 62 + (felt[i * 4] - 128) * 0.85))
  inIt.putImageData(out, 0, 0)
  return inIt.canvas
}

/** The same sheet for Scroll, where the words are the reader's own: its relief under a light from the upper left, as a thin veil of light and shade that moves with them. */
let tile = ''
export function paperTile(ready: (url: string) => void) {
  if (tile) { ready(tile); return }
  const canvas = document.createElement('canvas'), from = paperSheet()!.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, N, N).data
  canvas.width = canvas.height = N
  // Kept in memory: read back (toBlob) from the graphics card, it waited on the main thread for the book's first frames (1.2 s where drawing is slow).
  const x = canvas.getContext('2d', { willReadFrequently: true })!, out = x.createImageData(N, N), d = out.data
  const at = (i: number, j: number) => from[(((j + N) % N) * N + ((i + N) % N)) * 4 + 1]
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const m = (j * N + i) * 4, slope = (at(i + 2, j) - at(i - 2, j)) * .8 + (at(i, j + 2) - at(i, j - 2)) * .6, fleck = from[m] - 128, v = slope * .30 + fleck * .6
    d[m] = v > 0 ? 255 : 58; d[m + 1] = v > 0 ? 255 : 46; d[m + 2] = v > 0 ? 255 : 32; d[m + 3] = Math.min(120, Math.abs(v) * (v > 0 ? 1.4 : 1))
  }
  x.putImageData(out, 0, 0)
  canvas.toBlob(blob => { canvas.width = canvas.height = 0; if (blob) ready(tile = URL.createObjectURL(blob)) }, 'image/webp', .82) // by its address: Safari writes only PNG, too long for a style value
}
