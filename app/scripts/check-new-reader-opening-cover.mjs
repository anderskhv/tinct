#!/usr/bin/env node
/**
 * The opening's cover is one picture from its first frame (owner feedback, Anders, 18 Dec 2026: "the cover image is
 * first low res, then transforms into higher res. we should never see the lower res imo, we need to resolve this
 * whilst not adding latency"). The book opening the library draws (library_2/app.js `leatherFlight`, the default
 * opening with the new reader's switch on) flew a book painted from the shelf's 480 px texture, and the reader's page
 * then drew the 960 px copy over it.
 *
 * On the library (the state page's server, every other host refused), the flight is held (`?animClock=manual`) and every
 * picture drawn into the flying book's cover is recorded:
 *   O1  the cover's painting is drawn from the full-size copy (an image at least 900 px wide, the file the reader's own
 *       opening draws: the hand-off record's `cover`), in every frame of the flight, never from a smaller canvas;
 *   O2  it is one picture throughout: the flight never changes its source;
 *   O3  no latency at the tap for a card the pointer came over first: the flight's first frame is drawn within 400 ms
 *       of the press (the copy was decoded at the hover).
 *
 *   node scripts/check-new-reader-opening-cover.mjs [--base http://127.0.0.1:3210]
 */
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const BASE = (at >= 0 ? args[at + 1] : 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

// The Worker can supply a plain painting before the binding module arrives.
// Sample every paint through a delayed cold load, including the 500ms shelf fallback.
const cold = await browser.newContext({ viewport: { width: 1470, height: 805 }, serviceWorkers: 'block' })
const firstPage = await cold.newPage()
await firstPage.addInitScript(() => {
  window.__covers = []
  function sample() {
    const hero = document.querySelector('#hero-book')
    const visible = el => el && el.getBoundingClientRect().width && getComputedStyle(el).visibility === 'visible' && Number(getComputedStyle(el).opacity) > 0
    if (visible(hero)) {
      const painting = hero.querySelector('#hero-cover-preview')
      const canvas = hero.querySelector('canvas')
      if (visible(canvas) && canvas.dataset.leather) window.__covers.push('bound')
      else if ((visible(painting) && painting.naturalWidth) || (visible(canvas) && canvas.dataset.painted)) window.__covers.push('plain')
    }
    requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
})
await firstPage.route('**/leather-book.js*',async route => {
  await new Promise(resolve => setTimeout(resolve,850))
  await route.continue()
})
await firstPage.goto(BASE+'/library?book=frankenstein&newReader=1&sharedReader=1&opening=2', { waitUntil: 'domcontentloaded' })
await firstPage.waitForFunction(() => window.__covers.filter(v => v==='bound').length>=8)
const painted = await firstPage.evaluate(() => [window.__covers.length,window.__covers.filter(v => v==='plain').length,document.querySelector('#hero-book canvas')?.dataset.book])
ok('Cold Frankenstein link shows the bound cover from the first visible frame',painted[0]>=8 && painted[1]===0 && painted[2]==='frankenstein',painted)
await cold.close()

const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
await context.addInitScript(() => {
  try { localStorage.setItem('tinct:opening-version', '1') } catch { /* storage is optional */ }
  window.__drawn = []
  const drawImage = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (source, ...rest) {
    if (this.canvas?.classList?.contains('front') && this.canvas.closest?.('.flybook')) {
      const image = source instanceof HTMLImageElement
      window.__drawn.push({ at: performance.now(), kind: image ? 'image' : source?.constructor?.name ?? 'other', src: image ? new URL(source.currentSrc || source.src, location.href).pathname : null, width: image ? source.naturalWidth : source?.width ?? 0 })
    }
    return drawImage.call(this, source, ...rest)
  }
})
const page = await context.newPage()
const errors = []
page.on('pageerror', error => errors.push(error.message))
await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort())
await page.goto(`${BASE}/library?sharedReader=1&newReader=1&animClock=manual`, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {})
await page.waitForTimeout(800)
ok('the featured cover is already bound before opening', await page.locator('#hero-book canvas').first().getAttribute('data-leather') === '1')
// A card of the first shelf, brought into the window as a reader scrolls to it.
await page.evaluate(() => document.querySelector('.book-card canvas[data-book]')?.scrollIntoView({ block: 'center' }))
await page.waitForTimeout(900)
const card = await page.evaluate(() => {
  const seen = c => { const b = c.getBoundingClientRect(); return b.width > 20 && b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && c.width > 0 }
  const c = [...document.querySelectorAll('.book-card canvas[data-book]')].find(seen)
  if (!c) return null
  const b = c.getBoundingClientRect()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, book: c.dataset.book, shown: Math.round(b.width), bound: c.dataset.leather === '1' }
})
ok('a shelf card of the library is on screen', !!card, card)
if (card) {
  ok('the card is already bound before hover or takeoff', card.bound)
  // The pointer comes over the card, rests as a hand does, then presses.
  await page.mouse.move(card.x, card.y, { steps: 4 })
  await page.waitForTimeout(700)
  const pressed = await page.evaluate(() => performance.now())
  await page.mouse.click(card.x, card.y)
  const held = await page.waitForFunction(() => !!window.__tinctAnim, null, { timeout: 15000 }).then(() => true, () => false)
  ok('the flight is held for stepping', held)
  if (held) {
    for (const t of [500, 700, 900, 1100, 1300, 1520]) { await page.evaluate(t => window.__tinctAnim.frame('flight', t), t); await page.evaluate(() => new Promise(r => requestAnimationFrame(r))) }
    const drawn = await page.evaluate(() => window.__drawn)
    const record = await page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('tinct:opening') || 'null') } catch { return null } })
    const art = drawn.filter(d => d.kind === 'image' && /\/covers\//.test(d.src || ''))
    const small = drawn.filter(d => d.kind !== 'image' && d.width > 0 && d.width < 900)
    const sources = [...new Set(art.map(d => d.src))]
    const size = await page.evaluate(() => { const c = document.querySelector('.flybook canvas.front'); return c ? { w: c.width, h: c.height } : null })
    ok('O1: the flying book\'s painting is the full-size copy (≥ 900 px wide) in every frame, never a smaller canvas', art.length >= 6 && art.every(d => d.width >= 900) && small.length === 0, { draws: drawn.length, art: art.length, widths: [...new Set(art.map(d => d.width))], small: small.slice(0, 3), flying: size })
    ok('O2: one picture throughout the flight', sources.length === 1, sources)
    const first = art[0]?.at ?? Infinity
    ok('O3: no latency at the press for a card the pointer came over: the first frame is drawn within 400 ms', first - pressed <= 400, { ms: Math.round(first - pressed) })
    void record
  }
}
ok('no page error', errors.length === 0, errors)
await browser.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
