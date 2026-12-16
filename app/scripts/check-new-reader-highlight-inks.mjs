#!/usr/bin/env node
/**
 * Saved highlights keep the new reader's inks through a refresh (Anders, 16 Dec 2026, production, Safari, the Bible
 * BSB, Philippians 1: "I refreshed the page and the highlights changed into some less pleasant colors btw.. strange").
 *
 * The cause: the marking module (newReader/marking, which holds the inks) arrives after the first paint, on an idle
 * callback. The first paint drew saved strokes in today's careful-hand inks (careHighlight.ts CARE_INKS: saturated
 * yellow, green, blue) and nothing painted them again when the module arrived, so a refresh left them in the old inks.
 *
 * Seeds highlights under every stored name (the five of today and the old reader's names: yellow, green, blue, pink,
 * red, purple), opens the reader with the marking chunk and the new reader's stylesheet slowed, refreshes, and asserts
 * every stroke of every highlight is drawn in `--nr-hl-<token>` of its mapped colour, in the spread and in the margin
 * reader. Built dist, every /api/ and every other host stubbed; service workers blocked. Engines: chromium, and webkit
 * with TINCT_PHONE_WEBKIT=1 (or TINCT_WEBKIT=1).
 * Run: npm run build && node scripts/check-new-reader-highlight-inks.mjs [--shots <dir>]
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const shotsAt = process.argv.indexOf('--shots')
const SHOTS = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-highlight-inks: ${error.message}`); process.exit(2) })
const engines = [['chromium', chromium], ...(process.env.TINCT_PHONE_WEBKIT === '1' || process.env.TINCT_WEBKIT === '1' ? [['webkit', webkit]] : [])]
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

/** Stored name → the new reader's ink token it is drawn in. */
const MARKS = [
  ['gold', 'ochre'], ['rose', 'rose'], ['sage', 'sage'], ['sky', 'sky'], ['lavender', 'lavender'],
  ['yellow', 'ochre'], ['pink', 'rose'], ['green', 'sage'], ['blue', 'sky'], ['purple', 'lavender'], ['red', 'rose'],
]
const now = Date.now()
/** Three words each, apart, in Moby-Dick's chapter 1, paragraphs 3 to 5 (on the first spread and the first sheet). */
const SLOTS = [[3, 0], [3, 6], [3, 12], [3, 18], [4, 0], [4, 6], [4, 12], [5, 0], [5, 6], [5, 12], [5, 18]]
const highlights = MARKS.map(([color], index) => {
  const [paragraph, from] = SLOTS[index]
  return { id: `ink-${color}`, bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 1, paragraphIndex: paragraph, fromWord: from, endParagraphIndex: paragraph, toWord: from + 3, color, updatedAt: now }
})

/** In the page: for each seeded mark, the ink its strokes are drawn in and the ink the theme names for it. */
const inks = marks => {
  const host = document.querySelector('.lab[data-new-reader="1"]')
  const style = host ? getComputedStyle(host) : null
  const parse = value => {
    const m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/.exec(value || '')
    return m ? { rgb: `${Math.round(+m[1])},${Math.round(+m[2])},${Math.round(+m[3])}`, a: m[4] === undefined ? 1 : +m[4] } : null
  }
  return marks.map(([color, token]) => {
    const want = parse(style?.getPropertyValue(`--nr-hl-${token}`).trim())
    const strokes = [...document.querySelectorAll(`.lab-highlight-stroke[data-highlight-id="ink-${color}"]`)].filter(s => s.getBoundingClientRect().width > 0)
    const drawn = strokes.map(stroke => {
      const stop = stroke.querySelector('linearGradient stop[offset=".16"]')
      return stop ? { rgb: parse(stop.getAttribute('stop-color'))?.rgb, a: Math.round(Number(stop.getAttribute('stop-opacity')) * 1000) / 1000 } : null
    })
    return { color, token, want, drawn }
  })
}

const matches = ({ want, drawn }) => !!want && drawn.length > 0 && drawn.every(ink => ink && ink.rgb === want.rgb && Math.abs(ink.a - want.a) < 0.002)

/** Opens the reader with the marking chunk and the new reader's stylesheet held back by `delay` ms each. */
async function open(browser, view, delay) {
  const context = await readerContext(browser, origin, {
    viewport: { width: 1440, height: 900 },
    init: { handoff: handoffAt('moby-dick', 1, 3, 0), local: { 'tinct-lab-highlights': JSON.stringify(highlights) } },
  })
  // Hold back the files that carry the inks (the marking chunk, the new reader's stylesheet), as a slow network or a
  // busy main thread on a refresh does. Registered after readerContext's own route, so it is asked first.
  await context.route(/\/assets\/.*\.(js|css)$/, async route => {
    if (!delay.ms) return route.fallback()
    try {
      const response = await route.fetch()
      const body = await response.text()
      if (body.includes('--nr-hl-first-pass')) await new Promise(resolve => setTimeout(resolve, delay.ms))
      await route.fulfill({ response, body })
    } catch { await route.abort().catch(() => {}) } // the page went (a reload) while the file was held back
  })
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await settled(page)
  return { context, page }
}

/** The reader is ready and its marking (the inks) has arrived (data-nr-marking leaves the root), then a frame's paint. */
async function settled(page) {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(800)
}

const assertInks = async (page, label) => {
  const got = await page.evaluate(inks, MARKS)
  for (const mark of got) ok(`${label}: "${mark.color}" is drawn in --nr-hl-${mark.token}`, matches(mark), mark)
}

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true })
  for (const view of ['two-page', 'margin']) {
    const delay = { ms: 1500 }
    const { context, page } = await open(browser, view, delay)
    await assertInks(page, `${name} ${view}, first load (inks held back)`)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-${view}-load.png`) })
    // A refresh with the inks held back again, then one with nothing held back.
    await page.reload({ waitUntil: 'domcontentloaded' }); await settled(page)
    await assertInks(page, `${name} ${view}, refresh (inks held back)`)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-${view}-refresh.png`) })
    delay.ms = 0
    await page.reload({ waitUntil: 'domcontentloaded' }); await settled(page)
    await assertInks(page, `${name} ${view}, refresh`)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').map(mark => `${mark.id}:${mark.color}`).sort())
    ok(`${name} ${view}: the stored colour names are untouched`, JSON.stringify(stored) === JSON.stringify(highlights.map(mark => `${mark.id}:${mark.color}`).sort()), stored)
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `check-new-reader-highlight-inks: ${failed} failed` : 'check-new-reader-highlight-inks: all passed')
process.exit(failed ? 1 : 0)
