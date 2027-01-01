#!/usr/bin/env node
/**
 * The 3D book beside Folio (owner, 1 Jan 2027: "as fast as Folio, at least"). A measurement, not a check: it prints
 * numbers and never fails a build (the budgets taken from it are check-new-reader-book3d-folio-parity.mjs). The same
 * harness drives both books in Chromium, scale 1, and reads only what a reader would see.
 *
 * Software WebGL draws a frame of either book in a second or so, so nothing can be timed by the eye at full speed. Two
 * passes instead (lib/book3dSlowMotion.mjs):
 *   slow motion   the page's clocks and animations run `--slow` times slower, every frame drawn is waited for and its
 *                 pixels read: first visible motion, the time in the air, what changes after landing, how many leaves
 *                 a burst of keys turns, how much is sent to the graphics card on the way. Times are the page's own.
 *   full speed    every draw call dropped: the main thread's long tasks, and how long after the key the first frame is
 *                 issued. These are this machine's milliseconds.
 *
 *   key       ArrowRight / ArrowLeft            press   a press on the page's outer edge, 60 ms down
 *   hover     the pointer arrives at that edge  burst   five arrows 80 ms apart
 *   heavy     (ours) a turn onto a spread with six highlights
 *
 *   npm run build && node scripts/measure-book3d-vs-folio.mjs --label main          ours, from dist
 *   node scripts/measure-book3d-vs-folio.mjs --folio --scale 0.5 --slow 40           Folio's live site, a half-size window
 *   node scripts/measure-book3d-vs-folio.mjs --table out/folio.json out/main.json    the table
 *
 * --out <dir> (default the temp dir), --runs <n> (default 3), --dist <dir>, --only key,press,..., --slow <n> (default 100).
 * Folio is loaded only when --folio is given; nothing of ours is sent to it (the book it opens is made here).
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serveDist } from './lib/newReaderDist.mjs'
import { cost, cropOf, median, openOurs, RECORD, round, slowMotion, watch } from './lib/book3dSlowMotion.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
const OUT = path.resolve(arg('out', path.join(os.tmpdir(), 'book3d-vs-folio')))
const RUNS = Number(arg('runs', 3))
/** How many times slower the watched page's clocks run. */
const SLOW = Number(arg('slow', 100))
const FOLIO = process.argv.includes('--folio')
const LABEL = arg('label', FOLIO ? 'folio' : 'ours')
const FOLIO_URL = 'https://proclus381.github.io/folio/'
/** --scale 0.5 halves the window (Folio's frames, drawn in software, take a third of a second at full size). */
const K = Number(arg('scale', 1))
const VIEW = { width: Math.round(1440 * K), height: Math.round(900 * K) }
/** The book, without the bars that come and go above and below it. */
const CROP = cropOf(K)

// ---- The table -----------------------------------------------------------------------------------------------------------------
if (process.argv.includes('--table')) {
  const files = process.argv.slice(process.argv.indexOf('--table') + 1).filter(f => !f.startsWith('--'))
  const sets = files.map(f => JSON.parse(fs.readFileSync(f, 'utf8')))
  const rows = [
    ['Key → first visible motion, frames drawn', s => s.key?.firstMotionFrames], ['Key → first visible motion, ms', s => s.key?.firstMotionMs],
    ['Press → first visible motion, frames drawn', s => s.press?.firstMotionFrames], ['Press → first visible motion, ms from pointer down (released at 60)', s => s.press?.firstMotionMs],
    ['Hover → first lift, frames drawn', s => s.hover?.firstMotionFrames], ['Hover → first lift, ms', s => s.hover?.firstMotionMs],
    ['Key turn: in the air, ms', s => s.key?.airMs], ['Key turn: key → landed, ms', s => s.key?.landMs],
    ['Key turn: landed → the still it stays, ms', s => s.key?.sharpAfterLandMs], ['Key turn: crispness at landing against the still (1 = as sharp)', s => s.key?.crispAtLand],
    ['Key turn: textures sent while in the air, n / megapixels', s => s.key && `${s.key.loadsInAir} / ${s.key.loadedMPx}`],
    ['Pressed-edge turn: in the air, ms', s => s.press?.airMs], ['Pressed-edge turn: landed → the still it stays, ms', s => s.press?.sharpAfterLandMs],
    ['Five quick presses: leaves turned', s => s.burst?.turned?.map(Math.abs).join(', ')], ['Five quick presses: first key → all landed, ms', s => s.burst?.landMs],
    ['Five quick presses: textures sent while in the air, megapixels', s => s.burst?.loadedMPx],
    ['Heavy turn (six highlights): key → first motion, frames drawn', s => s.heavy?.firstMotionFrames], ['Heavy turn: landed → the still it stays, ms', s => s.heavy?.sharpAfterLandMs],
    ['Main thread, key turn: key → first frame issued, ms', s => s.keyCost?.firstDrawMs], ['Main thread, key turn: key → leaf in the air, ms', s => s.keyCost?.airMs],
    ['Main thread, key turn: long tasks, n / total ms / longest ms', s => s.keyCost && `${s.keyCost.longTasks} / ${s.keyCost.longTaskMs} / ${s.keyCost.maxLongTask}`],
    ['Main thread, heavy turn: long tasks, n / total ms / longest ms', s => s.heavyCost && `${s.heavyCost.longTasks} / ${s.heavyCost.longTaskMs} / ${s.heavyCost.maxLongTask}`],
  ]
  const cell = v => v === null || v === undefined ? 'n/a' : String(v)
  console.log(`| Metric (median of runs) | ${sets.map(s => s.label).join(' | ')} |`)
  console.log(`|---|${sets.map(() => '---').join('|')}|`)
  for (const [name, pick] of rows) console.log(`| ${name} | ${sets.map(s => cell(pick(s.summary))).join(' | ')} |`)
  process.exit(0)
}

// ---- The two books -------------------------------------------------------------------------------------------------------------
fs.mkdirSync(OUT, { recursive: true })
const GL = ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
const browser = await chromium.launch({ headless: true, args: GL, ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) })
async function openFolio() {
  // A plain text of its own making, so nothing of anyone's is sent: forty chapters of the same few words.
  const words = 'in the beginning was the word and the light shone over the deep waters of the first morning'.split(' ')
  let seed = 7
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const text = Array.from({ length: 40 }, (_, c) => [`Chapter ${c + 1}`, ...Array.from({ length: 30 }, () => Array.from({ length: 40 + Math.floor(next() * 80) }, () => words[Math.floor(next() * words.length)]).join(' ') + '.')].join('\n\n')).join('\n\n')
  const file = path.join(OUT, 'sample-book.txt')
  fs.writeFileSync(file, text)
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 })
  await context.addInitScript(RECORD, { crop: CROP })
  const page = await context.newPage()
  page.on('pageerror', error => console.log('page error:', error.message)); page.on('console', m => { if (m.type() === 'error') console.log('console error:', m.text().slice(0, 300)) })
  await page.goto(FOLIO_URL, { waitUntil: 'load', timeout: 60000 })
  await page.waitForTimeout(4000)
  await (await page.$$('input[type=file]'))[0].setInputFiles(file)
  await page.waitForTimeout(6000)
  // The one book on the shelf is opened by a click on it; it may still be arriving, so it is asked for until it opens.
  for (let i = 0; i < 10 && await page.evaluate(() => document.body.dataset.mode !== 'reading'); i++) { await page.mouse.click(VIEW.width / 2, VIEW.height / 2); await page.waitForTimeout(3000) }
  if (process.env.BENCH_SHOTS) await page.screenshot({ path: path.join(OUT, 'folio-open.png') })
  await page.waitForFunction(() => document.body.dataset.mode === 'reading', null, { timeout: 30000 })
  await page.waitForTimeout(8000)
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(2500) }
  await page.mouse.move(VIEW.width / 2, 30 * K)
  await page.waitForFunction(() => window.folio.reader.s >= 3 && !window.folio.reader.flights.length, null, { timeout: 60000 })
  await page.waitForTimeout(3000)
  return {
    page, context, close: () => {},
    at: () => page.evaluate(() => window.folio.reader.s),
    edge: async () => ({ x: Math.round(Number(arg('folio-edge-x', 1205)) * K), y: Math.round(450 * K) }),
    mark: null,
  }
}

// ---- The runs ------------------------------------------------------------------------------------------------------------------
const book = await slowMotion(FOLIO ? await openFolio() : await openOurs(browser, await serveDist(path.resolve(arg('dist', process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))), { view: VIEW, crop: CROP }), SLOW)
const { page } = book
const park = async () => { await page.mouse.move(VIEW.width / 2, 30 * K); await page.waitForTimeout(300) }
const results = { key: [], keyCost: [], press: [], hover: [], burst: [], heavy: [], heavyCost: [] }
const note = (kind, r) => { results[kind].push(r); const { curve, ...short } = r; console.log(kind, JSON.stringify(short)) }
const ONLY = arg('only', '').split(',').filter(Boolean), wanted = kind => !ONLY.length || ONLY.includes(kind)
try {
  await park()
  const gl = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), d = g?.getExtension('WEBGL_debug_renderer_info'); return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown' })
  console.log(`${LABEL}: drawn by ${gl}; slow motion ×${SLOW}`)
  const press = key => page.keyboard.press(key)
  const turned = async (kind, key, run) => { await park(); const from = await book.at(); const r = await run(); await page.waitForTimeout(1200); note(kind, { key, turned: (await book.at()) - from, ...r }) }
  if (wanted('key')) for (let i = 0; i < RUNS; i++) for (const key of ['ArrowRight', 'ArrowLeft']) await turned('key', key, () => watch(book, 'keydown', () => press(key)))
  const span = median(results.key.map(r => r.landMs)) ?? 900
  if (wanted('keyCost')) for (let i = 0; i < RUNS * 2; i++) for (const key of ['ArrowRight', 'ArrowLeft']) await turned('keyCost', key, () => cost(book, 'keydown', async () => { await book.airAfter?.(); await press(key) }, span))
  if (wanted('hover') || wanted('press')) {
    const edge = await book.edge()
    console.log('edge at', edge)
    for (let i = 0; i < RUNS; i++) {
      await park()
      note('hover', await watch(book, 'pointermove', () => page.mouse.move(edge.x, edge.y), { quiet: 400, longest: 1500 }))
      const from = await book.at()
      const r = await watch(book, 'pointerdown', async () => { await page.mouse.down(); await page.waitForTimeout(60 * SLOW); await page.mouse.up() })
      await page.waitForTimeout(1200)
      note('press', { turned: (await book.at()) - from, ...r })
      await park(); await press('ArrowLeft'); await page.waitForTimeout(3000)
    }
  }
  if (wanted('burst')) for (let i = 0; i < Math.min(2, RUNS); i++) for (const key of ['ArrowRight', 'ArrowLeft']) {
    await turned('burst', key, () => watch(book, 'keydown', async () => { for (let k = 0; k < 5; k++) { await press(key); await page.waitForTimeout(80 * SLOW) } }, { quiet: 700, longest: 6000 }))
  }
  if (book.mark && wanted('heavy')) {
    await park()
    console.log('highlights made', await book.mark())
    await page.waitForTimeout(1500)
    const away = async () => { await park(); await press('ArrowRight'); await page.waitForTimeout(3500) }
    for (let i = 0; i < RUNS; i++) { await away(); await turned('heavy', 'ArrowLeft', () => watch(book, 'keydown', () => press('ArrowLeft'))) }
    for (let i = 0; i < RUNS * 2; i++) { await away(); await turned('heavyCost', 'ArrowLeft', () => cost(book, 'keydown', async () => { await book.airAfter?.(); await press('ArrowLeft') }, span)) }
  }
} catch (error) {
  console.log('stopped:', String(error?.stack ?? error).slice(0, 800))
} finally {
  await browser.close()
  book.close()
}
const mid = (list, field) => median(list.map(r => r[field]))
const FIELDS = ['firstMotionFrames60', 'offAtLand', 'frameMs', 'loadsInAir', 'loadedMPx', 'firstDrawMs', 'gapsOver50', 'loads', 'loadMs', 'firstMotionMs', 'firstMotionFrames', 'landMs', 'airMs', 'sharpMs', 'sharpAfterLandMs', 'crispAtLand', 'frames', 'medianGapMs', 'maxGapMs', 'hitches', 'longTasks', 'longTaskMs', 'maxLongTask', 'readMsPerFrame']
const sum = list => list.length && !list.every(r => r.failed) ? {
  runs: list.length, failed: list.filter(r => r.failed).length,
  ...Object.fromEntries(FIELDS.map(f => [f, mid(list, f)])),
  shape: [0, 1, 2].map(i => median(list.filter(r => r.shape).map(r => r.shape[i]))), turned: list.map(r => r.turned),
} : null
const summary = Object.fromEntries(Object.entries(results).map(([kind, list]) => [kind, sum(list)]))
fs.writeFileSync(path.join(OUT, `${LABEL}.json`), JSON.stringify({ label: LABEL, at: new Date().toISOString(), runs: RUNS, summary, results }, null, 1))
console.log(JSON.stringify(summary, null, 1))
console.log(`written to ${path.join(OUT, `${LABEL}.json`)}`)
