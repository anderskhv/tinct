#!/usr/bin/env node
/**
 * The page facing a book's first chapter is the back of its title page: the same page while the title page turns, at
 * rest, while chapter 1 turns away, on the way back, and from a link. In a book of parts it changed: clean paper at
 * first, "INFERNO" the moment the page turned (Anders, 26 Dec 2026). A later part still opens facing its title.
 * Run against scripts/reader-states/serve.mjs with --base http://127.0.0.1:3210.
 */
import { chromium, webkit } from '@playwright/test'
import { readerContext } from './lib/newReaderDist.mjs'

const arg = process.argv.indexOf('--base')
const { origin, hostname } = new URL(arg < 0 ? 'http://127.0.0.1:3210' : process.argv[arg + 1])
if (!['127.0.0.1', 'localhost'].includes(hostname)) throw new Error('Use the local state server')
let failed = 0
const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) failed++ }

/** Every frame from now: is a part's title seen, and at rest, is the engraving. */
const watch = page => page.evaluate(() => {
  const seen = window.__seen = { frames: 0, title: 0 }
  const shown = element => { const box = element.getBoundingClientRect(); return box.width > 0 && getComputedStyle(element).visibility === 'visible' }
  const look = () => { if (window.__seen !== seen) return; seen.frames++; if ([...document.querySelectorAll('.nr-part-title')].some(shown)) seen.title++; requestAnimationFrame(look) }
  look()
})
const seen = page => page.evaluate(() => window.__seen)
const engraved = page => page.evaluate(() => {
  const ink = document.querySelector('.nr-book > .nr-page.is-left > .nr-frontispiece')
  return !!ink?.dataset.ink && ink.getBoundingClientRect().width > 0 && getComputedStyle(ink).visibility === 'visible'
})
/** Past the longest of the turns (the title page's, drawn by script, 0.8 s): a key pressed during it is not taken. */
const settled = page => page.waitForTimeout(1500)
/** Frames read over the turns: more than this, or the check has not looked. */
const MIN_FRAMES = 60, EXTRA_PAIRS = 4

async function run(engine, book) {
  const browser = await engine.launch({ headless: true, ...(engine === chromium ? { args: ['--mute-audio'] } : {}) })
  const name = `${engine.name()} ${book}`
  try {
    const context = await readerContext(browser, origin, { init: { local: { 'tinct:new-reader': '1' } } })
    await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
    const page = await context.newPage()
    // The title page is what a first opening from the library lands on (?openingFrame=0: the reader is the page itself).
    await page.goto(`${origin}/library?newReader=1&sharedReader=1&openingFrame=0`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 20_000 })
    const cover = page.locator(`#shelves canvas[data-book="${book}"]`).first()
    await cover.evaluate(element => element.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(800)
    await cover.click()
    await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-fly="flyleaf"]', { state: 'attached', timeout: 20_000 })
    await page.waitForTimeout(800)
    await watch(page)
    const at = async (key, state, label) => {
      await page.keyboard.press(key)
      await page.waitForSelector(state, { state: 'attached', timeout: 10_000 })
      await settled(page)
      if (label) check(await engraved(page), `${name}: ${label}, the page facing chapter 1 has the engraving`)
    }
    const first = '.lab [data-nr-opening="right"]'
    const away = '.lab:not(:has([data-nr-opening="right"]))'
    await at('ArrowRight', '.lab[data-nr-fly="first"]', 'the title page turned')
    await at('ArrowRight', away)
    await at('ArrowLeft', first, 'back from the next page')
    await at('ArrowLeft', '.lab[data-nr-fly="flyleaf"]')
    await at('ArrowRight', '.lab[data-nr-fly="first"]', 'the title page turned again')
    // At least MIN_FRAMES frames are read, however fast the runner draws: a slow one draws fewer a turn (verify
    // 53059950446, WebKit: 59 over the five turns), so the title page is turned back and over again, the turn the part's
    // title once appeared on, until there are enough (at most EXTRA_PAIRS more times).
    let turns = 5
    for (let pair = 0; pair < EXTRA_PAIRS && (await seen(page)).frames <= MIN_FRAMES; pair++) {
      await at('ArrowLeft', '.lab[data-nr-fly="flyleaf"]')
      await at('ArrowRight', '.lab[data-nr-fly="first"]', `the title page turned over once more (${pair + 1})`)
      turns += 2
    }
    const { frames, title } = await seen(page)
    check(frames > MIN_FRAMES && title === 0, `${name}: no part title on it in any frame of the ${turns} turns (${title} of ${frames}${frames > MIN_FRAMES ? '' : `, under the ${MIN_FRAMES + 1} frames needed`})`)

    await page.goto(`${origin}/reader?book=${book}&chapter=1&newReader=1&sharedReader=1`, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector(`.lab[data-reader-ready="true"] [data-nr-opening="right"]`, { timeout: 20_000 })
    await page.waitForTimeout(1200)
    check(await engraved(page) && !(await page.locator('.nr-part-title').count()), `${name}: opened from a link to chapter 1, the same page`)

    if (book === 'divine-comedy') {
      await page.goto(`${origin}/reader?book=${book}&chapter=35&newReader=1&sharedReader=1`, { waitUntil: 'domcontentloaded' })
      await page.waitForSelector(`.lab[data-reader-ready="true"] [data-nr-opening="right"]`, { timeout: 20_000 })
      await page.waitForTimeout(1200)
      const unit = await page.locator('.nr-part-title-unit').evaluateAll(all => all.filter(e => getComputedStyle(e).visibility === 'visible').map(e => e.textContent))
      check(/purgatorio/i.test(unit.join()), `${name}: Purgatorio still opens facing its title (${unit.join() || 'none'})`)
    }
  } catch (error) { check(false, `${name}: ${String(error).slice(0, 300)}`) } finally { await browser.close() }
}

await Promise.all([chromium, webkit].map(async engine => { for (const book of ['divine-comedy', 'fear-and-trembling']) await run(engine, book) }))
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
