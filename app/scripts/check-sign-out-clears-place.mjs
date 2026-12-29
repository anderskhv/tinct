#!/usr/bin/env node
// Sign-out leaves no reader place behind (privacy.html: signing out clears Tinct's reader data; 8 Dec 2026 bug).
// A signed-in reader (synthetic session, every /api route and Supabase answered here) opens Moby-Dick at
// chapter 3, paragraph 7, then signs out from inside the reader: t › Profile › Settings › Sign out. On the page it
// lands on, no localStorage key in Tinct's namespace may name the book or the account: not the place record
// (`tinct-lab-position`), not reading memory, the library snapshot or the reading year. Device settings
// (`tinct-lab-prefs`) stay. Before the fix the reader's pagehide / visibilitychange save wrote the place back
// after the wipe (services/signOutSeal.ts). Desktop 1440×900 and phone 390×844, headless Chromium, muted.
//   cd app && npm run build && node scripts/check-sign-out-clears-place.mjs   (TINCT_DIST=<dir>)
import fs from 'node:fs/promises'
import path from 'node:path'
import { createServer } from 'node:http'
import { markInternal } from './lib/internalTraffic.cjs'

const playwright = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test')
const { chromium } = playwright.chromium ? playwright : playwright.default

const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const PAGES = { '/reader': '/app.html', '/': '/index.html', '/library': '/lab/library_2/index.html', '/sign-in': '/lab/sign-in/index.html' }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm' }
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  const file = path.resolve(dist, '.' + (PAGES[url.pathname] || url.pathname))
  if (!file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return }
  try {
    const body = await fs.readFile(file)
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); res.end(body)
  } catch { res.writeHead(404); res.end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

// The built client's own session key (sb-<project>-auth-token): only that one, so sign-out can remove it.
const sessionKeys = new Set()
for (const name of await fs.readdir(path.join(dist, 'assets'))) {
  if (!name.endsWith('.js')) continue
  for (const match of (await fs.readFile(path.join(dist, 'assets', name), 'utf8')).matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) sessionKeys.add(`sb-${match[1]}-auth-token`)
}
if (!sessionKeys.size) { console.error('check-sign-out-clears-place: no Supabase project in the build; build with the public client env'); process.exit(2) }

const USER = { id: '00000000-0000-4000-8000-0000000000ab', email: 'sign-out-check@example.test', aud: 'authenticated', role: 'authenticated', user_metadata: {}, app_metadata: {} }
const DEVICE = 'sign-out-check-device'
/** Device-level keys sign-out keeps (services/storage.ts PRESERVED_KEYS) and the signed-out library's own guest keys. */
const ALLOWED_AFTER = /^(tinct-lab-prefs|tinct:device-preferences|tinct:internal|tinct:new-reader|tinct:library-2-(saved|table):guest|tinct:continue-gate:guest)$/

const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--autoplay-policy=user-gesture-required'] }))
try {
  // Today's reader and the new one (`fresh`), each on a desktop and a phone, side by side.
  await Promise.all([[false, false], [true, false], [false, true], [true, true]].map(async ([phone, fresh]) => {
    const name = `${fresh ? 'new ' : ''}${phone ? 'phone' : 'desktop'}`
    const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, serviceWorkers: 'block', reducedMotion: 'reduce' })
    const page = await context.newPage()
    const errors = [], calls = []
    page.on('pageerror', error => errors.push(error.message))
    await context.route('**/*', async route => {
      const request = route.request(), u = new URL(request.url())
      const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
      if (u.hostname.endsWith('.supabase.co')) {
        calls.push(`${request.method()} supabase${u.pathname}`)
        if (u.pathname === '/auth/v1/user') return json(200, USER)
        if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204, body: '' })
        if (u.pathname.startsWith('/rest/v1/') && !u.pathname.startsWith('/rest/v1/rpc/')) return json(200, [])
        return json(200, {})
      }
      if (u.origin !== origin) return route.abort()
      if (!u.pathname.startsWith('/api/')) return route.continue()
      calls.push(`${request.method()} ${u.pathname}`)
      if (u.pathname === '/api/lab-position') return json(200, request.method() === 'GET' ? {} : { ok: true })
      if (u.pathname === '/api/profile') return json(200, { enabled: true, available: true, profile: { handle: 'signoutcheck', name: 'Sign-out check', picture: { kind: 'initial', value: null, url: null }, background: { kind: 'none', value: null, url: null }, visibility: 'only_me', setUp: true, socialEnabled: false } })
      if (u.pathname === '/api/events') return route.fulfill({ status: 204, body: '' })
      return json(404, { error: 'not offered by this check' })
    })
    await page.addInitScript(({ keys, user, device }) => {
      if (sessionStorage.getItem('sign-out-check-seeded')) return
      sessionStorage.setItem('sign-out-check-seeded', '1')
      localStorage.setItem('tinct:wipe-v1-done', '1')
      localStorage.setItem('tinct-lab-device-id', device)
      const now = Date.now()
      localStorage.setItem('tinct-lab-position', JSON.stringify({
        version: 1, deviceId: device, owner: user.id, updatedAt: now,
        books: { 'moby-dick': { bookId: 'moby-dick', headerBook: 'Moby-Dick', chapterNumber: 3, sequentialChapter: 3, paragraphIndex: 7, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'original-en', updatedAt: now, deviceId: device, rev: 1 } },
        lastSettledBookId: 'moby-dick', lastSettledAt: now,
      }))
      const value = JSON.stringify({ access_token: 'qa-token', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user })
      for (const key of keys) localStorage.setItem(key, value)
      document.cookie = 'tinct_auth=1; path=/'
    }, { keys: [...sessionKeys], user: USER, device: DEVICE })

    await page.goto(`${origin}/reader?${fresh ? 'sharedReader=1&newReader=1&' : 'newReader=0&'}book=moby-dick&layout=${name.replace('new ', '')}`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 60000 })
    if (await page.getByTestId('lab-chapter-cover').isVisible().catch(() => false)) await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1500)
    const before = await page.evaluate(() => {
      const record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')
      return { place: record?.books?.['moby-dick'] ?? null, shown: document.querySelector('.lab')?.dataset.place ?? null }
    })
    ok(`${name}: signed in, the reader keeps the place (chapter 3, paragraph 7)`, before.place?.sequentialChapter === 3 && before.place?.paragraphIndex === 7, before)

    // t › Profile › Settings › Sign out.
    const menu = page.getByTestId(fresh ? 'nr-header-t' : 'lab-super')
    if (!(await menu.isVisible().catch(() => false))) {
      const header = await page.locator(fresh ? '.nr-header' : '.lab-header').first().boundingBox()
      if (header) await page.mouse.click(header.x + header.width / 2, header.y + Math.min(20, header.height / 2))
      await menu.waitFor({ state: 'visible', timeout: 5000 })
    }
    await menu.click()
    await (fresh ? page.locator('[data-testid="nr-menu-row"][data-row="profile"]') : page.getByTestId('lab-super-row-account')).click()
    await page.locator('[data-testid="you-settings"]').click()
    await page.locator('[data-testid="settings-sign-out"]').click()
    await page.waitForURL(url => url.pathname === '/library', { timeout: 20000 })
    await page.waitForLoadState('load')
    await page.waitForTimeout(2500)

    const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(key => key.startsWith('tinct')).map(key => [key, localStorage.getItem(key)])))
    const sessionLeft = await page.evaluate(() => Object.keys(localStorage).filter(key => /^sb-.*-auth-token$/.test(key)))
    ok(`${name}: sign-out ended the session`, calls.includes('POST supabase/auth/v1/logout') && sessionLeft.length === 0, { calls, sessionLeft })
    ok(`${name}: no place record is left (tinct-lab-position)`, after['tinct-lab-position'] === undefined, after['tinct-lab-position'])
    const leftovers = Object.keys(after).filter(key => !ALLOWED_AFTER.test(key))
    ok(`${name}: only device settings and the signed-out library's own keys remain`, leftovers.length === 0, Object.fromEntries(leftovers.map(key => [key, after[key]?.slice(0, 200)])))
    const naming = Object.entries(after).filter(([key, value]) => key !== 'tinct-lab-prefs' && /moby-dick|Moby|Spouter/i.test(String(value)) || String(value).includes(USER.id) || key.includes(USER.id))
    ok(`${name}: nothing left names the book or the account`, naming.length === 0, naming)
    const shelf = JSON.parse(after['tinct:library-2-table:guest'] || '{"reading":[]}')
    ok(`${name}: the library opens as for a new guest`, shelf.mode === 'new' && (shelf.reading || []).length === 0 && (shelf.shelfReading || []).length === 0, shelf)
    ok(`${name}: no page error`, errors.length === 0, errors)
    await context.close()
  }))
} finally {
  await browser.close()
  server.close()
}
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
