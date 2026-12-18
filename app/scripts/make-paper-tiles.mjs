#!/usr/bin/env node
/**
 * Draws the new reader's paper tiles (owner feedback 18 Dec 2026: "On White we go A, on 'Paper' we go B warm").
 *
 *   node scripts/make-paper-tiles.mjs [--check]        needs ffmpeg with libwebp; PW_CHROMIUM names the browser
 *
 * Each tile is 1024 × 1024 px, shown at 512 × 512 CSS px, seamless, and multiplied over the theme's lifted paper
 * (--nr-paper-lift, realism/styles.css), so that the textured page's mean is the theme's --nr-paper:
 *   paper-grain-white.webp  A: a fine neutral tooth.
 *   paper-grain-warm.webp   B: a warm stock, a stronger grain with soft mottling.
 * Both are the leather book's own paper photograph (realism/paper-grain.webp, kept as the source and no longer
 * shipped), its grain deepened about its mean; B adds soft seeded clouds and takes more of the blue. No model call.
 * `--check` prints each tile's mean and range without writing.
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/lab/newReader/realism')
const check = process.argv.includes('--check')

const TILES = [
  // mean: the tile's mean per channel (share of the lift); gain: how much deeper the grain is than the source's;
  // mottle: depth of the soft clouds (cells of 128 to 512 px, at a seam-free period of the whole tile).
  { name: 'paper-grain-white.webp', mean: [0.982, 0.982, 0.982], gain: 1.7, mottle: 0, floor: 0.945 },
  { name: 'paper-grain-warm.webp', mean: [0.966, 0.966, 0.958], gain: 2.6, mottle: 0.006, floor: 0.936 },
]

function draw({ src, mean, gain, mottle, floor }) {
  const N = 1024
  let s = 23
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  // Periodic value noise on a lattice of `cell` px (cell divides N), smooth between the lattice points.
  const lattice = (cell) => {
    const n = N / cell, g = new Float32Array(n * n)
    for (let i = 0; i < g.length; i++) g[i] = rnd()
    const out = new Float32Array(N * N)
    for (let y = 0; y < N; y++) {
      const fy = y / cell, y0 = Math.floor(fy) % n, y1 = (y0 + 1) % n, ty = fy - Math.floor(fy), v = ty * ty * (3 - 2 * ty)
      for (let x = 0; x < N; x++) {
        const fx = x / cell, x0 = Math.floor(fx) % n, x1 = (x0 + 1) % n, tx = fx - Math.floor(fx), u = tx * tx * (3 - 2 * tx)
        const a = g[y0 * n + x0] + (g[y0 * n + x1] - g[y0 * n + x0]) * u, b = g[y1 * n + x0] + (g[y1 * n + x1] - g[y1 * n + x0]) * u
        out[y * N + x] = a + (b - a) * v
      }
    }
    return out
  }
  const clouds = [lattice(128), lattice(256), lattice(512)]
  return new Promise((ok, fail) => {
    const img = new Image()
    img.onerror = fail
    img.onload = () => {
      const c = Object.assign(document.createElement('canvas'), { width: N, height: N }), x = c.getContext('2d')
      x.drawImage(img, 0, 0, N, N)
      const im = x.getImageData(0, 0, N, N), d = im.data
      const L = new Float32Array(N * N); let m = 0
      for (let i = 0; i < N * N; i++) { L[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765; m += L[i] }
      m /= N * N
      const sum = [0, 0, 0]; let lo = 1, hi = 0
      for (let i = 0; i < N * N; i++) {
        const cloud = (clouds[0][i] * 0.3 + clouds[1][i] * 0.4 + clouds[2][i] * 0.3) - 0.5
        const grain = gain * (L[i] - m) + mottle * 2 * cloud
        for (let k = 0; k < 3; k++) {
          const v = Math.max(floor, Math.min(1, mean[k] + grain)), q = Math.round(v * 255)
          d[i * 4 + k] = q; sum[k] += q
        }
        const l = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255
        if (l < lo) lo = l; if (l > hi) hi = l
      }
      x.putImageData(im, 0, 0)
      c.toBlob(async blob => {
        const bytes = new Uint8Array(await blob.arrayBuffer())
        let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192))
        ok({ b64: btoa(bin), mean: sum.map(v => +(v / (N * N) / 255).toFixed(4)), lo: +lo.toFixed(3), hi: +hi.toFixed(3) })
      }, 'image/png')
    }
    img.src = src
  })
}

const src = `data:image/webp;base64,${fs.readFileSync(path.join(OUT, 'paper-grain.webp')).toString('base64')}`
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined })
const page = await browser.newPage()
for (const tile of TILES) {
  const made = await page.evaluate(draw, { ...tile, src })
  console.log(`${tile.name}: mean ${made.mean.join(', ')}; range ${made.lo}–${made.hi}`)
  if (check) continue
  // The canvas gives the exact pixels as a PNG; ffmpeg's libwebp writes the file (a canvas's own WebP blocked the grain).
  const png = path.join(os.tmpdir(), `${tile.name}.png`)
  fs.writeFileSync(png, Buffer.from(made.b64, 'base64'))
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', '88', '-compression_level', '6', '-preset', 'photo', path.join(OUT, tile.name)])
  fs.rmSync(png)
  console.log(`  ${fs.statSync(path.join(OUT, tile.name)).size} bytes`)
}
await browser.close()
