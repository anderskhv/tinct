#!/usr/bin/env node
/**
 * Read answers the tap (28 Dec 2026, live site): on a first visit nothing on the library changed for 1 to 3 s after it.
 * A first visit on a phone and a computer: two frames after Read is pressed the button is darker, the book then opens,
 * and back in the library the button is as before.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-library-read-press.mjs
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'

const dist = path.resolve(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }
const PAGES = { '/library': '/lab/library_2/index.html', '/': '/lab/library_2/index.html', '/reader': '/app.html' }
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://127.0.0.1'), file = path.join(dist, PAGES[pathname] ?? pathname)
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res)
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const label = `${engine} · ${width}`
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 700, isMobile: width < 700, serviceWorkers: 'block' })
    await context.route('**/*', route => { const url = new URL(route.request().url()); return url.origin !== origin ? route.abort() : url.pathname.startsWith('/api/') ? route.fulfill({ status: 404, json: {} }) : route.continue() })
    const page = await context.newPage()
    try {
      await page.goto(origin + '/library'); await page.waitForFunction(() => window.__library2HeroWired === true, null, { timeout: 30000 }); await page.waitForTimeout(2500)
      const button = page.locator('#read-featured'), look = () => button.evaluate(el => ({ busy: el.getAttribute('aria-busy'), filter: getComputedStyle(el).filter }))
      const before = await look()
      // Kept in the tab: a phone may have left the library by the time it is read.
      await button.evaluate(el => el.addEventListener('click', () => { requestAnimationFrame(() => requestAnimationFrame(() => sessionStorage.setItem('read-press', JSON.stringify({ busy: el.getAttribute('aria-busy'), filter: getComputedStyle(el).filter })))) }, { once: true }))
      await button[width < 700 ? 'tap' : 'click']()
      const opened = () => page.url().includes('/reader') || page.frames().some(frame => frame.url().includes('/reader'))
      for (let i = 0; i < 60 && !opened(); i++) await page.waitForTimeout(250)
      await page.waitForTimeout(6000)
      const pressed = await page.evaluate(() => JSON.parse(sessionStorage.getItem('read-press')))
      say(before.filter === 'none' && /brightness\(0?\.8\)/.test(pressed?.filter ?? ''), label + ': Read is darker at once', { before, pressed })
      say(opened(), label + ': the book opens', page.url())
      await page.goBack().catch(() => {}); await page.waitForTimeout(3000)
      const back = await look().catch(error => ({ error: String(error).slice(0, 120) }))
      say(back.busy == null && !back.error, label + ': back in the library, as before', back)
    } catch (error) { say(false, label + ': ran', String(error).slice(0, 300)) }
    await context.close()
  }
  await browser.close()
}
server.close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
