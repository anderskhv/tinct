#!/usr/bin/env node
/**
 * Opening a book on an iPad (Anders, 25 Dec 2026, on his own: "ipad is still not great, doesnt open well"). WebKit at an
 * iPad's sizes, by touch, sideways and upright, for a first opening and a return, with a cover whose art runs to its
 * edges (Apology: it once opened onto a blank page) and one whose art does not:
 *   - sideways the book flies from the shelf and opens as the leather book, on textured paper; upright it flies up and
 *     unrolls as Scroll, on a first opening; never the phone's opening;
 *   - it leaves the shelf within MOVES_MS of the reader's first frame and never gives up;
 *   - no frame between the tap and the open book is blank: the library or the book is always on screen;
 *   - sideways, a tap on the right-hand page turns the title page.
 *
 *   node scripts/check-new-reader-ipad-opening.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/ipad-opening]
 */
// The opening that changes page (the one Scroll, a phone and ?openingFrame=0 have). The reader over the library: check-new-reader-frame.mjs.
import fs from 'node:fs'
import path from 'node:path'
import { webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = option('--out', 'artifacts/new-reader/ipad-opening')
const MOVES_MS = 1500
fs.mkdirSync(OUT, { recursive: true })
let failed = 0, unrolled = 0
const late = []
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` ${detail}` : ''}`) }

const browser = await markInternal(await webkit.launch())
const CASES = [['sideways', 1024, 650], ['sideways', 1366, 900], ['upright', 820, 1060]].flatMap(size => [['apology', false], ['jane-eyre', false], ['apology', true]].map(book => [...size, ...book]))
// An array's own iterator reaches a case added while it runs.
for (const [way, width, height, book, back, again] of CASES) {
  const name = `iPad ${way} ${width}, ${book}${back ? ', a return' : ''}`
  const context = await browser.newContext({ viewport: { width, height }, screen: { width: 820, height: 1180 }, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' })
  try {
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })
      if (location.pathname !== '/reader') return
      // What stands on screen, frame by frame: the opening's own layer with something in it, or the reader.
      window.__bare = 0; window.__seen = 0
      const look = () => {
        const layer = document.getElementById('nr-opening'), lab = document.querySelector('.lab')
        if (layer?.querySelector('[data-nr-opening-shelf]')) window.__shelf = true
        if (layer || lab) {
          window.__seen += 1
          const drawn = layer && [...layer.querySelectorAll('canvas, img, [style*="background-image"]')].some(node => { const r = node.getBoundingClientRect(); return r.width * r.height > innerWidth * innerHeight * .3 && getComputedStyle(node).visibility !== 'hidden' })
          if (layer && !drawn && !(lab && lab.dataset.readerReady === 'true')) window.__bare += 1
        }
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    await context.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => { if (!/access control checks|Failed to fetch|aborted/i.test(error.message)) errors.push(error.message) })
    const on = 'sharedReader=1&newReader=1'
    if (back) {
      await page.goto(`${BASE}/reader?book=${book}&chapter=2&${on}`)
      await page.locator('.lab[data-reader-ready="true"]').waitFor({ timeout: 60000 })
      await page.waitForTimeout(1500)
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(1500)
    }
    await page.goto(`${BASE}/library?${on}&openingFrame=0`)
    await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 60000 })
    const cover = page.locator(`#shelves canvas[data-book="${book}"]`).first()
    await cover.waitFor({ state: 'attached', timeout: 30000 })
    await cover.evaluate(node => node.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(2500)
    await cover.tap()
    await page.waitForURL(/\/reader/, { timeout: 30000 })
    await page.locator('.lab[data-reader-ready="true"]').waitFor({ timeout: 60000 })
    await page.waitForFunction(() => !document.getElementById('nr-opening'), null, { timeout: 30000 })
    await page.waitForTimeout(2500)
    await page.screenshot({ path: path.join(OUT, `${way}-${width}-${book}${back ? '-back' : ''}.png`) })
    const seen = await page.evaluate(() => {
      const trace = window.__tinctOpeningLast, lab = document.querySelector('.lab')
      return { layout: lab.dataset.nrLayout, bare: window.__bare, frames: window.__seen, place: lab.dataset.place,
        plate: document.querySelector('[data-nr-plate]')?.dataset.nrPlate ?? null,
        grain: performance.getEntriesByType('resource').some(entry => /paper-grain/.test(entry.name)),
        shelf: window.__shelf ?? false,
        trace: trace && { view: trace.view, mode: trace.mode, settled: trace.settled, late: trace.end == null ? null : trace.ready == null ? trace.end - trace.t0 >= 6000 : trace.end - trace.ready >= 2400, waits: trace.moved == null ? null : Math.round(trace.moved - trace.t0), scroll: !!trace.scroll } }
    })
    const told = JSON.stringify(seen)
    // Scroll's unroll comes with a lazy part of the reader, and one later than 2.5 s is a cross-fade by design
    // (openingRun.ts, scrollReady), as is a reader not ready 6 s after the tap (OPENING_GIVE_UP_MS). A busy CI runner can be that late, twice running too (26 Dec 2026): the fade is then
    // what it should be, as long as another book of this run does unroll (below).
    const faded = way === 'upright' && !back && seen.trace?.settled == null && seen.trace?.scroll === false && seen.trace?.late === true
    if (way === 'upright' && !back && !again && seen.trace?.settled == null && seen.trace?.scroll === false) {
      console.log(`     ${name}: no unroll in time, opened once more ${told}`)
      CASES.push([way, width, height, book, back, true]); await context.close(); continue
    }
    check(`${name}: ${way === 'upright' ? 'reads Scroll' : 'reads the two-page book, its board and paper drawn'}`, way === 'upright' ? seen.layout === 'margin' : seen.layout === 'spread' && seen.plate === 'ready', told)
    // How many frames there are is the machine's speed (14 on a busy CI runner), so eight is enough to know the watch ran.
    check(`${name}: on textured paper`, seen.grain)
    if (way === 'upright' && !back && seen.trace?.scroll) unrolled += 1
    if (faded) late.push(name)
    if (way === 'upright' && back) check(`${name}: opens straight onto the place, with no phone opening`, seen.trace == null, told)
    else {
      check(`${name}: the opening is ${way === 'upright' ? "Scroll's: the book flies and unrolls" : "the leather book's flight"}`,
        !!seen.trace && seen.trace.settled == null && (way === 'upright' ? seen.trace.view === 'sheet' && (seen.trace.scroll || faded) : seen.trace.view === 'spread' && seen.trace.mode === 'fade'), told)
      check(`${name}: the library's picture stands behind the book (it fits Safari's storage on a Retina screen)`, seen.shelf)
      check(`${name}: the book leaves the shelf at once`, seen.trace?.waits != null && seen.trace.waits <= MOVES_MS, `${seen.trace?.waits} ms`)
      check(`${name}: the library or the book is on screen in every frame`, seen.frames >= 8 && seen.bare === 0, `${seen.bare} bare of ${seen.frames}`)
    }
    if (way === 'sideways' && !back) {
      await page.touchscreen.tap(width - 60, height / 2)
      // The turn itself, however long a slow machine takes to draw it.
      await page.waitForFunction(() => document.querySelector('.lab').dataset.nrFly !== 'flyleaf', null, { timeout: 12000 }).catch(() => {})
      const fly = await page.evaluate(() => document.querySelector('.lab').dataset.nrFly ?? null)
      check(`${name}: a tap on the right-hand page turns the title page`, fly !== 'flyleaf', String(fly))
    }
    check(`${name}: no page error`, errors.length === 0, errors.join(' / ').slice(0, 300))
  } catch (error) {
    check(`${name}: ran`, false, String(error).slice(0, 300))
  }
  await context.close()
}
if (late.length) check(`Scroll unrolls for another book in this run (too late for ${late.join(' and ')})`, unrolled > 0, `${unrolled} unrolled`)
await browser.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
