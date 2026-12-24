// Builds realism/board-foot.webp: the leather of the board's deeper foot (the audio and Talk controls sit on it).
// It is made from the plate's own leather and nothing else: the two side margins of board-shade.webp (the photographed
// cover, x 5…23 from each edge), kept the way they lie (the grain's creases run across the book, on the foot as on the sides), their across-the-margin
// shading taken out (the foot is a flat face), and laid side by side in overlapping pieces, so the grain, its size and
// its contrast are the side margins' own.
// Greyscale, tileable left to right. Run: node scripts/build-plate-foot.mjs   (Anders, 17 Dec 2026: "the bottom bar
// looks inserted, not like an organic piece".)
import sharp from 'sharp'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lab', 'newReader', 'realism')
const { data, info } = await sharp(path.join(DIR, 'board-shade.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const GW = info.width
const at = (x, y) => data[(y * GW + x) * 4]
const X0 = 5, DEPTH = 18, Y0 = 150, LEN = 1064, H = 72, STEP = 11, OVER = DEPTH - STEP, N = 48, W = N * STEP

// One side margin, its shading across the margin taken out: cols[v][u], v across the margin, u down the book.
function strip(right) {
  const cols = []
  let sum = 0, sq = 0
  for (let v = 0; v < DEPTH; v++) {
    const x = right ? GW - 1 - X0 - v : X0 + v
    const col = new Float64Array(LEN)
    let mean = 0
    for (let u = 0; u < LEN; u++) { col[u] = at(x, Y0 + u); mean += col[u] }
    mean /= LEN
    for (let u = 0; u < LEN; u++) { col[u] -= mean; sq += col[u] * col[u] }
    sum += mean
    cols.push(col)
  }
  return { cols, mean: sum / DEPTH, sd: Math.sqrt(sq / (DEPTH * LEN)) }
}
const L = strip(false), R = strip(true)
const MEAN = (L.mean + R.mean) / 2
const SD = (L.sd + R.sd) / 2

// Piece k: H px of one margin from a height of its own, the two margins in turn, every other pair mirrored.
let seed = 17
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
const pieces = Array.from({ length: N }, (_, k) => ({ s: k % 2 ? R : L, from: Math.floor(rand() * (LEN - H)), mirror: (k >> 1) % 2 === 1 }))
const sample = (k, v, y) => { const p = pieces[(k + N) % N]; return p.s.cols[p.mirror ? DEPTH - 1 - v : v][p.from + y] * (SD / p.s.sd) }
const px = Buffer.alloc(W * H)
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const k = Math.floor(x / STEP)
    const v = x - k * STEP
    let a = sample(k, v, y)
    if (v < OVER) {
      const w = (v + 0.5) / OVER
      a = (a * w + sample(k - 1, v + STEP, y) * (1 - w)) / Math.hypot(w, 1 - w)
    }
    px[y * W + x] = Math.max(0, Math.min(255, Math.round(MEAN + a)))
  }
}
await sharp(px, { raw: { width: W, height: H, channels: 1 } }).webp({ quality: 92, smartSubsample: false }).toFile(path.join(DIR, 'board-foot.webp'))
console.log(`board-foot.webp ${W}×${H}, mean ${MEAN.toFixed(1)}, sd ${SD.toFixed(1)}`)
