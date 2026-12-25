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
 * reader. Then, with only the marking chunk held back by 3 s, every highlight must be drawn in its new ink within
 * 100 ms of the text's first visible frame, and never in another ink first (a note never with the marker): the inks
 * are in the first page's code (src/lab/newReaderInks.ts), the `--nr-hl-*` tokens in the core's stylesheet, which
 * main.tsx awaits before the first render. Built dist, every /api/ and every other host stubbed; service workers blocked. Engines: chromium, and webkit
 * with TINCT_PHONE_WEBKIT=1 (or TINCT_WEBKIT=1).
 * Run: npm run build && node scripts/check-new-reader-highlight-inks.mjs [--shots <dir>]
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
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
/** Three words each, apart, in Moby-Dick's chapter 1, paragraphs 3 to 5 (on the first spread and the first sheet).
 * Release 2: since leather step 3 the spread opened at paragraph 3 ends a dozen words into paragraph 5, so the last two
 * slots are later words of paragraph 4 (wholly on that spread) instead of paragraph 5's words 12 and 18. */
const SLOTS = [[3, 0], [3, 6], [3, 12], [3, 18], [4, 0], [4, 6], [4, 12], [5, 0], [5, 6], [4, 30], [4, 36]]
const highlights = MARKS.map(([color], index) => {
  const [paragraph, from] = SLOTS[index]
  return { id: `ink-${color}`, bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 1, paragraphIndex: paragraph, fromWord: from, endParagraphIndex: paragraph, toWord: from + 3, color, updatedAt: now }
})
/** And a note (a mark with note text): drawn as its underline (with the marking chunk, which holds it and its
 * styles), never with the marker, not even before that chunk is there (marks.ts). */
highlights.push({ id: 'ink-note', bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 4, fromWord: 18, endParagraphIndex: 4, toWord: 21, color: 'gold', note: 'Water and meditation', updatedAt: now })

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

/** The built file a request asks for, read once from dist (or, against a deployed site, fetched once by Node), not
 * fetched through the route: a route fetch that failed was aborted, and an aborted module left the page at "Opening
 * your book" (about one load in ten). The request itself then goes on unchanged after the hold. */
const builtFiles = new Map()
function builtFile(route) {
  const url = new URL(route.request().url())
  if (!builtFiles.has(url.pathname)) {
    const file = path.join(DIST, url.pathname)
    builtFiles.set(url.pathname, file.startsWith(DIST + path.sep) && existsSync(file) ? Promise.resolve(readFileSync(file, 'utf8')) : fetch(url).then(response => response.text()).catch(() => ''))
  }
  return builtFiles.get(url.pathname)
}

/** Opens the reader with the marking chunk and the new reader's stylesheet held back by `delay` ms each. */
async function open(browser, view, delay) {
  const context = await readerContext(browser, origin, {
    viewport: { width: 1440, height: 900 },
    init: { handoff: handoffAt('moby-dick', 1, 3, 0), local: { 'tinct-lab-highlights': JSON.stringify(highlights) } },
  })
  // Hold back the files that carry the inks (the marking chunk, the new reader's stylesheet), as a slow network or a
  // busy main thread on a refresh does. Registered after readerContext's own route, so it is asked first.
  await context.route(/\/assets\/.*\.(js|css)$/, async route => {
    if (delay.ms && (await builtFile(route)).includes('--nr-hl-first-pass')) await new Promise(resolve => setTimeout(resolve, delay.ms))
    await route.fallback().catch(() => {}) // the page went (a reload) while the file was held back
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

const FIRST_PAINT_SLACK_MS = 100
/** Opens the reader with only the marking chunk held back (3 s) and records, every frame from the document's start,
 * when the text first shows and when each seeded highlight is first drawn wholly in its new ink. */
async function openFirstPaint(browser, view) {
  const held = new Set()
  const context = await readerContext(browser, origin, {
    viewport: { width: 1440, height: 900 },
    init: { handoff: handoffAt('moby-dick', 1, 3, 0), local: { 'tinct-lab-highlights': JSON.stringify(highlights) } },
  })
  await context.route(/\/assets\/.*\.js$/, async route => {
    // The marking chunk (newReader/marking): the selection bar and the mark wrapper (`nr-mark`) together.
    const body = await builtFile(route)
    if (body.includes('nr-selection-bar is-') && body.includes('"nr-mark"')) { held.add(new URL(route.request().url()).pathname); await new Promise(resolve => setTimeout(resolve, 3000)) }
    await route.fallback().catch(() => {})
  })
  await context.addInitScript(([marks, inksSource]) => {
    const inks = new Function(`return (${inksSource})`)()
    const state = { textAt: null, markingAt: null, noteAt: null, marks: marks.map(([color]) => ({ color, at: null })), wrong: [] }
    window.__inkTiming = state
    const tick = () => {
      const now = performance.now()
      const host = document.querySelector('.lab[data-new-reader="1"]')
      if (host && state.textAt === null) {
        // A word the reader can see: laid out on screen, visible (the measuring pass before the page is ready is
        // hidden) and not faded out.
        const seen = w => {
          const r = w.getBoundingClientRect()
          if (!(r.width > 0 && r.bottom > 0 && r.top < innerHeight) || getComputedStyle(w).visibility !== 'visible') return false
          for (let el = w; el; el = el.parentElement) if (Number(getComputedStyle(el).opacity) === 0) return false
          return true
        }
        const word = [...host.querySelectorAll('[data-paragraph-index][data-word-index]')].find(seen)
        if (word) state.textAt = now
      }
      if (state.markingAt === null && document.documentElement.getAttribute('data-nr-marking') !== 'loading' && state.textAt !== null) state.markingAt = now
      if (host && state.noteAt === null && document.querySelector('.nr-note-underline[data-highlight-id="ink-note"]')) state.noteAt = now
      if (host && document.querySelector('.lab-highlight-stroke[data-highlight-id="ink-note"]') && state.wrong.length < 20) state.wrong.push({ color: 'note drawn with the marker', at: Math.round(now) })
      if (host) {
        for (const mark of inks(marks)) {
          const entry = state.marks.find(m => m.color === mark.color)
          if (!mark.drawn.length) continue
          const right = !!mark.want && mark.drawn.every(ink => ink && ink.rgb === mark.want.rgb && Math.abs(ink.a - mark.want.a) < 0.002)
          if (right && entry.at === null) entry.at = now
          if (!right && state.wrong.length < 20) state.wrong.push({ color: mark.color, at: Math.round(now), drawn: mark.drawn[0], want: mark.want })
        }
      }
      if (state.marks.some(m => m.at === null) || state.noteAt === null || state.markingAt === null) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }, [MARKS, inks.toString()])
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await settled(page)
  return { context, page, held }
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
  // First paint: with the marking chunk held back by 3 s, every saved highlight is drawn in its new ink in the frame
  // the text first shows (within 100 ms of it), and never in another ink first. The inks used to come only with that
  // chunk, so highlights appeared 1-2 s after the text on a normal load (and 3 s here).
  for (const view of ['two-page', 'margin']) {
    const { context, page, held } = await openFirstPaint(browser, view)
    // The record is taken on animation frames: let one more frame run so it has seen the page as it now stands (CI
    // 17 Dec 2026, WebKit: the underline went in within 30 ms of the marking chunk, then a 2-3 s task held the next
    // frame, and the record was read before that frame).
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const timing = await page.evaluate(() => window.__inkTiming)
    ok(`${name} ${view}, first paint: exactly one script (the marking chunk) was held back`, held.size === 1, [...held])
    const late = timing.marks.filter(mark => mark.at === null || mark.at - timing.textAt > FIRST_PAINT_SLACK_MS)
    ok(`${name} ${view}, first paint (marking held back 3 s): the text paints`, timing.textAt !== null, timing)
    ok(`${name} ${view}, first paint: every highlight is in its new ink within ${FIRST_PAINT_SLACK_MS} ms of the text`, timing.textAt !== null && !late.length, { textAt: timing.textAt, markingAt: timing.markingAt, late })
    ok(`${name} ${view}, first paint: the note's underline is drawn once the marking chunk is there`, timing.noteAt !== null && timing.markingAt !== null, { noteAt: timing.noteAt, markingAt: timing.markingAt })
    ok(`${name} ${view}, first paint: no highlight is drawn in another ink (or a note with the marker) first`, !timing.wrong.length, timing.wrong)
    console.log(`     ${name} ${view}: text at ${Math.round(timing.textAt)} ms, highlights in their inks at +${Math.round(Math.max(...timing.marks.map(mark => (mark.at ?? Infinity) - timing.textAt)))} ms, marking chunk at ${Math.round(timing.markingAt ?? -1)} ms`)
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `check-new-reader-highlight-inks: ${failed} failed` : 'check-new-reader-highlight-inks: all passed')
process.exit(failed ? 1 : 0)
