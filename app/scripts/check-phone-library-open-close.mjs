#!/usr/bin/env node
/**
 * The phone's way into a book and out of it, from the library's search (Anders's iPhone, 30 Dec 2026: "as you jump out of
 * a book to library, you shouldn't see it close - just go straight to library IMO... it's only the opening and
 * finishing"; "book openings on mobile are super fickle rn"). At 393 × 852, Chromium and WebKit, on the built app:
 *
 *   1. Leaving a book goes straight to the library: back on the reader's title page reaches /library at once, and no
 *      book closes over the reader on the way (the reverse opening, newReader/opening/phoneReturn.ts, is gone).
 *   2. The library is never white: its first paint, before its stylesheets and scripts have come, is already its dark
 *      ground (library_2/index.html; a load of /library on his iPhone showed white for most of a second), and closing
 *      search keeps the dark ground on every frame (the colour sampled per animation frame) without a page load.
 *   3. Search covers the library completely with the keyboard up: the sheet's ground is opaque and goes on below the
 *      visible part, under iOS's see-through bar and the keys (the hero showed through there).
 *   4. The picture of the library the opening holds behind the book (library_2/shelf-picture.js) shows the search as it
 *      is: the field's words, not its screen-reader label drawn over the × ("Search" in a serif, the typed words gone).
 *
 *   node scripts/check-phone-library-open-close.mjs [--base http://127.0.0.1:3210] [--engines chromium,webkit] [--out dir]
 * Without --base it serves dist/ itself (scripts/reader-states/serve.mjs). No request leaves the machine; /api/ answers {}.
 */
import { chromium, webkit, devices } from '@playwright/test'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
// Without --base the built app (dist/) is served here, by the state page's server (scripts/reader-states/serve.mjs).
let server = null
if (!option('--base', '')) {
  const port = Number(option('--port', '3297'))
  server = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'reader-states/serve.mjs'), '--port', String(port)], { stdio: 'ignore' })
  const until = Date.now() + 20000
  for (;;) {
    try { if ((await fetch(`http://127.0.0.1:${port}/library`)).ok) break } catch { /* not up yet */ }
    if (Date.now() > until) { console.error('the built app could not be served (npm run build first)'); server.kill(); process.exit(2) }
    await new Promise(resolve => setTimeout(resolve, 200))
  }
}
const BASE = (option('--base', '') || `http://127.0.0.1:${option('--port', '3297')}`).replace(/\/$/, '')
const ENGINES = option('--engines', 'chromium,webkit').split(',')
const OUT = path.resolve(option('--out', 'artifacts/phone-library-open-close'))
fs.mkdirSync(OUT, { recursive: true })
const LIBRARY = `${BASE}/library?sharedReader=1&newReader=1`
const results = []
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }
const IPHONE = devices['iPhone 15']

async function phone(browser, { holdFirstPaint = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, screen: { width: 393, height: 852 }, deviceScaleFactor: 1,
    isMobile: true, hasTouch: true, userAgent: IPHONE.userAgent, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' })
  await context.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await context.addInitScript(() => {
    try { localStorage.setItem('tinct:new-reader', '1') } catch { /* storage is optional */ }
    // Anything that closes a book over the reader on the way out is seen, however briefly.
    if (location.pathname === '/reader') {
      window.__returnSeen = false
      new MutationObserver(() => { if (document.getElementById('nr-phone-return')) window.__returnSeen = true })
        .observe(document, { childList: true, subtree: true })
    }
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => { if (!/due to access control checks/.test(e.message)) errors.push(e.message) })
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort())
  return { context, page, errors }
}
const libraryReady = page => page.waitForFunction(() => document.documentElement.classList.contains('library-ready')
  && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {})
const white = c => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return true; const [r, g, b, a = 1] = m[1].split(',').map(Number); return a < .5 || (r > 200 && g > 200 && b > 200) }

async function search(page, text) {
  await page.locator('#search-toggle').tap()
  await page.locator('#search-input').fill(text)
  await page.waitForFunction(() => document.querySelector('#search-results canvas, #search-results img'), null, { timeout: 10000 })
  await page.waitForTimeout(500)
}

for (const engine of ENGINES) {
  const browser = await markInternal(await (engine === 'webkit' ? webkit : chromium).launch({ headless: true, args: engine === 'webkit' ? [] : ['--mute-audio'] }))
  // 2a. The first paint, while the page's scripts and stylesheets are still on their way.
  try {
    const { context, page } = await phone(browser)
    let release
    const held = new Promise(resolve => { release = resolve })
    await page.route(/\/lab\/library_2\/boot\.js/, async route => { await held; await route.continue() })
    const going = page.goto(LIBRARY, { waitUntil: 'commit' })
    await going
    await page.waitForFunction(() => !!document.documentElement, null, { timeout: 10000 })
    await page.waitForTimeout(300)
    const ground = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
    check(`${engine}: the library's first paint is its dark ground, before its scripts and styles`, !white(ground), ground)
    release()
    await context.close()
  } catch (error) { check(`${engine}: first paint ran`, false, String(error).slice(0, 300)) }

  // 2b, 3, 4. Search: closing it, the keyboard, and the opening's picture of it.
  try {
    const { context, page, errors } = await phone(browser)
    await page.goto(LIBRARY, { waitUntil: 'domcontentloaded' })
    await libraryReady(page)
    await page.waitForTimeout(800)
    await search(page, 'Jungle')

    // 4. The picture the phone opening holds behind the book, against the page itself, over the search field's row.
    const picture = await page.evaluate(async () => {
      const { shelfPicture } = await import('/lab/library_2/shelf-picture.js')
      return shelfPicture({ scale: 1, type: 'image/png' })
    })
    const shot = await page.screenshot()
    const band = await page.evaluate(async ([a, b]) => {
      const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src })
      const [ia, ib] = await Promise.all([load(a), load(b)])
      const field = document.getElementById('search-input').getBoundingClientRect()
      const box = { x: 0, y: Math.max(0, Math.floor(field.top - 6)), w: innerWidth, h: Math.ceil(field.height + 12) }
      // A 5 × 5 box blur done here, not with the canvas's `filter`: CI's WebKit draws with `filter = 'blur(2px)'` ignored, and
      // unblurred text edges alone differ by about 2.2 % between a canvas picture and a screenshot of the same page (30 Dec 2026).
      const px = im => {
        const c = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight }), x = c.getContext('2d')
        x.drawImage(im, 0, 0, innerWidth, innerHeight)
        const W = innerWidth, H = innerHeight, src = x.getImageData(0, 0, W, H).data, out = new Uint8ClampedArray(box.w * box.h * 4)
        for (let y = 0; y < box.h; y++) for (let xx = 0; xx < box.w; xx++) {
          const sum = [0, 0, 0, 0]; let n = 0
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const sy = box.y + y + dy, sx = box.x + xx + dx
            if (sy < 0 || sy >= H || sx < 0 || sx >= W) continue
            const k = (sy * W + sx) * 4; sum[0] += src[k]; sum[1] += src[k + 1]; sum[2] += src[k + 2]; sum[3] += src[k + 3]; n++
          }
          const o = (y * box.w + xx) * 4; for (let ch = 0; ch < 4; ch++) out[o + ch] = sum[ch] / n
        }
        return out
      }
      const pa = px(ia), pb = px(ib)
      let far = 0
      for (let i = 0; i < pa.length; i += 4) if (Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])) > 60) far++
      return { far: far / (pa.length / 4), box }
    }, [picture, `data:image/png;base64,${shot.toString('base64')}`])
    if (picture) fs.writeFileSync(path.join(OUT, `${engine}-search-picture.png`), Buffer.from(picture.split(',')[1], 'base64'))
    fs.writeFileSync(path.join(OUT, `${engine}-search-page.png`), shot)
    check(`${engine}: the opening's picture of the search shows its field as it is (≤ 1.5 % of the field's row far off the page)`, !!picture && band.far <= 0.015, `${(band.far * 100).toFixed(2)} % far off`)

    // 3. The keyboard up, as iOS has it: the visible part ends above the keys (and its see-through bar).
    const keyboard = 852 - 336
    // What app.js fitKeyboard writes from visualViewport when the keys come up (a headless browser has no keyboard).
    await page.evaluate(height => {
      document.documentElement.style.setProperty('--visual-height', `${height}px`)
      document.documentElement.style.setProperty('--visual-top', '0px')
    }, keyboard)
    await page.waitForTimeout(300)
    const panel = await page.evaluate(() => { const p = document.getElementById('search-panel'), r = p.getBoundingClientRect(); return { bg: getComputedStyle(p).backgroundColor, bottom: r.bottom } })
    const covered = await page.screenshot({ clip: { x: 0, y: keyboard, width: 393, height: 852 - keyboard } })
    fs.writeFileSync(path.join(OUT, `${engine}-under-keyboard.png`), covered)
    const under = await page.evaluate(async src => {
      const i = new Image(); await new Promise(ok => { i.onload = ok; i.src = src })
      const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }), x = c.getContext('2d'); x.drawImage(i, 0, 0)
      const d = x.getImageData(0, 0, i.width, i.height).data
      let off = 0
      for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - 17) > 6 || Math.abs(d[k + 1] - 22) > 6 || Math.abs(d[k + 2] - 16) > 6) off++
      return off / (d.length / 4)
    }, `data:image/png;base64,${covered.toString('base64')}`)
    check(`${engine}: with the keyboard up the sheet follows the visible part`, Math.abs(panel.bottom - keyboard) < 2, JSON.stringify(panel))
    check(`${engine}: the sheet's ground is opaque`, /^rgb\(/.test(panel.bg) || /,\s*1\)$/.test(panel.bg), panel.bg)
    check(`${engine}: under the keys and their bar the library does not show (≤ 1 % of pixels off the sheet's ground)`, under <= 0.01, `${(under * 100).toFixed(2)} % off`)
    await page.evaluate(() => { document.documentElement.style.setProperty('--visual-height', `${innerHeight}px`) })

    // 2b. Closing search: the ground on every frame, and the same document.
    await page.evaluate(() => {
      window.__stay = true
      window.__grounds = []
      const until = performance.now() + 1200
      const sample = () => {
        const html = getComputedStyle(document.documentElement).backgroundColor, body = getComputedStyle(document.body).backgroundColor
        window.__grounds.push(/rgba\(0, 0, 0, 0\)|transparent/.test(body) ? html : body)
      }
      // Every animation frame, and every 16 ms besides (a headless WebKit gives few frames).
      const tick = () => { sample(); if (performance.now() < until) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
      const timer = setInterval(() => { sample(); if (performance.now() >= until) clearInterval(timer) }, 16)
    })
    await page.locator('#search-cancel').tap()
    await page.waitForTimeout(1400)
    const closed = await page.evaluate(() => ({ stay: window.__stay === true, grounds: window.__grounds || [], hidden: document.getElementById('search-panel').hidden }))
    const lit = closed.grounds.filter(white)
    check(`${engine}: closing search keeps the page (no load) and closes the sheet`, closed.stay && closed.hidden)
    check(`${engine}: closing search is never white (${closed.grounds.length} frames sampled)`, closed.grounds.length > 10 && !lit.length, lit.slice(0, 3).join(' '))
    const shotAfter = await page.screenshot()
    fs.writeFileSync(path.join(OUT, `${engine}-search-closed.png`), shotAfter)

    // 1. Into a book from search and straight back out.
    await search(page, 'Jungle')
    // A row's Read (a device that can add books lists rows), or the cover itself (the grid).
    const read = page.locator('#search-results button').filter({ hasText: /^\s*Read\s*$/ }).first()
    const target = await read.count() ? read : page.locator('#search-results canvas, #search-results img').first()
    const cover = await target.boundingBox()
    await page.touchscreen.tap(cover.x + cover.width / 2, cover.y + cover.height / 2)
    await page.waitForURL(/\/reader/, { timeout: 20000 })
    const back = page.locator('[data-testid="nr-title-back"]').first()
    await back.waitFor({ state: 'visible', timeout: 30000 })
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null || !document.getElementById('nr-opening'), null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(800)
    const tapped = Date.now()
    await back.tap()
    let reached = true
    await page.waitForURL(/\/library/, { timeout: 2500, waitUntil: 'commit' }).catch(() => { reached = false })
    const took = Date.now() - tapped
    const seen = reached ? false : await page.evaluate(() => window.__returnSeen === true || !!document.getElementById('nr-phone-return'))
    check(`${engine}: leaving the book goes straight to the library (no book closing over the reader)`, reached && !seen, reached ? `${took} ms` : `still on the reader after 2.5 s; a book closing over it: ${seen}`)
    await libraryReady(page)
    check(`${engine}: no page errors`, errors.length === 0, errors.join(' | ').slice(0, 300))
    await context.close()
  } catch (error) { check(`${engine}: search, open and leave ran`, false, String(error).slice(0, 400)) }
  await browser.close()
}
const failed = results.filter(ok => !ok).length
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`)
server?.kill()
process.exit(failed ? 1 : 0)
