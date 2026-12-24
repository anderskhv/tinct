#!/usr/bin/env node
/**
 * Bakes the plate's paper gain into `pages-shade.webp` (16 Dec 2026, plate speed without a pixel change).
 *
 * The drawer used to lift the pages photograph's RGB by PAGES_SHADE_GAIN (1.026) on first draw, in the browser: draw it
 * on a canvas, read every pixel back with getImageData, multiply, putImageData. That read-back costs 0.1–0.9 s on the
 * main thread. This script does the same steps once, in Chromium, and stores the result as a lossless WebP, so the
 * browser decodes the lifted photograph directly. The file is larger (about 354 KB against 73 KB for the lossy
 * photograph): lossless is what keeps every drawn pixel the same.
 *
 * Each engine reads the lossy photograph back a little differently, and a canvas keeps colour premultiplied by alpha, so
 * on the photograph's semi-transparent edge the value to store is chosen, per engine, from a table of what every
 * (value, alpha) reads back as after decoding: the value that gives every engine its own old result. Chromium is exact
 * (the most readers); measured 16 Dec 2026, WebKit differs in 9 of 12.3 M channel values, all on semi-transparent
 * edge pixels where no stored value suits both engines (at most 7 levels before the alpha, at most 3 levels on 5 of
 * 20.7 M values of a drawn plate), and Chromium's GPU canvas in 93 (its own draws differ run to run by more).
 *
 *   node scripts/bake-plate-gain.mjs            writes src/lab/newReader/realism/pages-shade.webp from the photograph
 *                                               in docs/design/leather-book-2026-12-11/plate/pages-shade.webp
 *   node scripts/bake-plate-gain.mjs --check    exit 1 unless the committed file decodes, in Chromium, to exactly the
 *                                               pixels the old in-browser gain produced (WebKit is reported)
 *   --gpu                                       also Chromium's GPU canvas (SwiftShader); reported, best effort
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SOURCE = path.join(HERE, '..', '..', 'docs', 'design', 'leather-book-2026-12-11', 'plate', 'pages-shade.webp')
const TARGET = path.join(HERE, '..', 'src', 'lab', 'newReader', 'realism', 'pages-shade.webp')
const GAIN = 1.026 // bookPlate.ts PAGES_SHADE_GAIN
const CHECK = process.argv.includes('--check')
const GPU_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-gpu-rasterization', '--ignore-gpu-blocklist']
const ENGINES = [
  { name: 'chromium', launch: () => chromium.launch({ headless: true }), required: true },
  { name: 'webkit', launch: () => webkit.launch({ headless: true }), required: false },
  ...(process.argv.includes('--gpu') ? [{ name: 'chromium-gpu', launch: () => chromium.launch({ headless: true, args: GPU_ARGS }), required: false }] : []),
]

const dataUrl = buffer => `data:image/webp;base64,${buffer.toString('base64')}`
const encode = (pixels, width, height) => sharp(Buffer.from(pixels), { raw: { width, height, channels: 4 } }).webp({ lossless: true, effort: 6 })

/** In a page: draw a WebP on a canvas as the drawer does and read it back (optionally after the old gain). */
async function readBack(page, src, gain) {
  const b64 = await page.evaluate(async ({ src, gain }) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    const x = c.getContext('2d')
    x.imageSmoothingEnabled = true
    x.imageSmoothingQuality = 'high'
    x.drawImage(img, 0, 0)
    if (gain) {
      // The old drawer's normalizePagesShade.
      const data = x.getImageData(0, 0, c.width, c.height)
      const d = data.data
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.min(255, Math.round(d[i] * gain))
        d[i + 1] = Math.min(255, Math.round(d[i + 1] * gain))
        d[i + 2] = Math.min(255, Math.round(d[i + 2] * gain))
      }
      x.putImageData(data, 0, 0)
    }
    const d = x.getImageData(0, 0, c.width, c.height).data
    let s = ''
    for (let i = 0; i < d.length; i += 0x8000) s += String.fromCharCode.apply(null, d.subarray(i, i + 0x8000))
    return btoa(s)
  }, { src, gain })
  return new Uint8Array(Buffer.from(b64, 'base64'))
}

const source = fs.readFileSync(SOURCE)
const { width, height } = await sharp(source).metadata()
const table = new Uint8Array(256 * 256 * 4)
for (let a = 0; a < 256; a++) for (let v = 0; v < 256; v++) table.set([v, v, v, a], (a * 256 + v) * 4)
const tableUrl = dataUrl(await encode(table, 256, 256).toBuffer())

const runs = []
for (const engine of ENGINES) {
  let browser
  try {
    browser = await engine.launch()
  } catch (error) {
    if (engine.required) throw error
    console.log(`note ${engine.name}: not installed here, skipped (${String(error.message).split('\n')[0]})`)
    continue
  }
  const page = await browser.newPage()
  await page.setContent('<!doctype html><title>bake</title>')
  const target = await readBack(page, dataUrl(source), GAIN)
  const t = await readBack(page, tableUrl, 0)
  const lookup = Uint8Array.from({ length: 256 * 256 }, (_, i) => t[i * 4])
  runs.push({ ...engine, browser, page, target, lookup })
}

if (!CHECK) {
  const stored = Uint8Array.from(runs[0].target)
  // Each edge channel value takes the stored value nearest the old one that reads back right in every engine; failing
  // that, in every required engine; failing that, in Chromium (the most readers) alone.
  const required = runs.filter(r => r.required)
  const tiers = [runs, required, [runs[0]]]
  const missed = new Map(tiers.map((_, n) => [n, 0]))
  let conflicts = 0
  for (let i = 0; i < stored.length; i += 4) {
    const a = runs[0].target[i + 3]
    if (runs.some(r => r.target[i + 3] !== a)) conflicts++
    if (a === 0) { stored.set([0, 0, 0, 0], i); continue }
    for (let k = 0; k < 3; k++) {
      const want = runs[0].target[i + k]
      let best = -1
      for (let n = 0; n < tiers.length && best < 0; n++) {
        for (let v = 0; v < 256; v++) {
          if (tiers[n].every(r => r.lookup[a * 256 + v] === r.target[i + k]) && (best < 0 || Math.abs(v - want) < Math.abs(best - want))) best = v
        }
        if (best >= 0 && n > 0) missed.set(n, missed.get(n) + 1)
      }
      if (best >= 0) stored[i + k] = best
      else missed.set(tiers.length, (missed.get(tiers.length) ?? 0) + 1)
    }
  }
  const unmatched = (missed.get(2) ?? 0) + (missed.get(3) ?? 0)
  const bestEffortMissed = missed.get(1) ?? 0
  console.log(`alpha disagreements ${conflicts}; channel values right in Chromium only ${unmatched}; best-effort misses ${bestEffortMissed}`)
  await encode(stored, width, height).toFile(TARGET)
  console.log(`wrote ${path.relative(process.cwd(), TARGET)} (${fs.statSync(TARGET).size} bytes)`)
}

/** The committed (or just written) file, drawn as bookPlate.ts's pagesSource does, against each engine's old result. */
let failed = false
const baked = dataUrl(fs.readFileSync(TARGET))
for (const run of runs) {
  const now = await readBack(run.page, baked, 0)
  let differ = 0, max = 0
  for (let i = 0; i < now.length; i++) if (now[i] !== run.target[i]) { differ++; max = Math.max(max, Math.abs(now[i] - run.target[i])) }
  if (differ && run.required) failed = true
  console.log(`${differ === 0 ? 'ok  ' : run.required ? 'FAIL' : 'note'} ${run.name}: pages-shade.webp decodes to the old in-browser gain's pixels: ${differ} of ${now.length} channel values differ${differ ? ` (at most ${max} levels)` : ''}`)
  await run.browser.close()
}
process.exit(failed ? 1 : 0)
