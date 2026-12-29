#!/usr/bin/env node
/**
 * Settings on a phone names the account whole (28 Dec 2026, live site): in the free first month the words beside it
 * squeezed "Account" onto two lines, "Accoun" and "t". A signed-in reader (synthetic, every call answered here) opens
 * Settings from the library, in the free month and without it, at 375 and 390 px and on a computer.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-settings-account-row.mjs [--out <dir>]
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'

const dist = path.resolve(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null
if (out) fs.mkdirSync(out, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }
const server = http.createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://127.0.0.1'), file = path.join(dist, pathname === '/library' ? '/lab/library_2/index.html' : pathname)
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res)
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
const keys = new Set()
for (const name of fs.readdirSync(path.join(dist, 'assets'))) if (name.endsWith('.js')) {
  for (const match of fs.readFileSync(path.join(dist, 'assets', name), 'utf8').matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) keys.add(`sb-${match[1]}-auth-token`)
}
const user = { id: '00000000-0000-4000-8000-0000000000ac', email: 'settings-row-check@example.test', aud: 'authenticated', role: 'authenticated', user_metadata: {}, app_metadata: {} }
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const [width, height] of [[375, 812], [390, 844], [1440, 900]]) for (const free of [true, false]) {
    const label = `${engine} · ${width} · ${free ? 'free month' : 'premium'}`
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 700, isMobile: width < 700, serviceWorkers: 'block', reducedMotion: 'reduce' })
    await context.route('**/*', route => {
      const url = new URL(route.request().url()), json = body => route.fulfill({ json: body })
      if (url.hostname.endsWith('.supabase.co')) return json(url.pathname === '/auth/v1/user' ? user : url.pathname.startsWith('/rest/') ? [] : {})
      if (url.origin !== origin) return route.abort()
      if (!url.pathname.startsWith('/api/')) return route.continue()
      if (url.pathname === '/api/profile') return json({ enabled: true, available: true, profile: { handle: 'rowcheck', name: 'Row Check', visibility: 'only_me', setUp: true, socialEnabled: false } })
      if (url.pathname === '/api/subscription-info') return json({ premium: true, lifetime: false, first_month_free_until: free ? new Date(Date.now() + 20 * 86400e3).toISOString() : null, stripe: free ? null : { status: 'active' } })
      return json({})
    })
    await context.addInitScript(({ keys, user }) => {
      const value = JSON.stringify({ access_token: 'qa-token', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user })
      for (const key of keys) localStorage.setItem(key, value)
      document.cookie = 'tinct_auth=1; path=/'
    }, { keys: [...keys], user })
    const page = await context.newPage()
    try {
      await page.goto(origin + '/library'); await page.waitForTimeout(2500)
      await page.locator('#sign-in').click()
      await page.locator('[data-testid="you-settings"]').click({ timeout: 8000 })
      const row = page.locator('[data-testid="settings-account"]'); await row.waitFor({ timeout: 8000 }); await page.waitForTimeout(1200)
      const seen = await row.evaluate(el => {
        const lines = node => { const range = document.createRange(); range.selectNodeContents(node); return new Set([...range.getClientRects()].map(r => Math.round(r.top))).size }
        const [name, value] = [el.querySelector('.tc-lt'), el.querySelector('.tc-v')], a = name.getBoundingClientRect(), b = value.getBoundingClientRect(), box = el.getBoundingClientRect()
        return { name: name.textContent, value: value.textContent.replace(/\u00a0/g, ' '), nameLines: lines(name), valueLines: lines(value), apart: b.left - a.right, inside: b.right <= box.right && box.right <= innerWidth && value.scrollWidth <= value.clientWidth + 1 }
      })
      say(seen.name === 'Account' && seen.nameLines === 1 && seen.valueLines <= 2 && seen.apart >= 8 && seen.inside && /first month free/.test(seen.value) === free, label + ': "Account" on one line, its plan beside it', seen)
      if (out) await page.screenshot({ path: `${out}/${engine}-${width}-${free ? 'free' : 'premium'}.png` })
    } catch (error) { say(false, label + ': ran', String(error).slice(0, 300)); if (out) await page.screenshot({ path: `${out}/${engine}-${width}-error.png` }).catch(() => {}) }
    await context.close()
  }
  await browser.close()
}
server.close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
