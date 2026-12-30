// "Add your own" on a phone when a link fails (owner's iPhone, 30 Dec 2026): the reason and Cancel were drawn with no
// ground straight over "Featured" and the covers, and the line looked like a heading lying on the library.
//
// Loads the built site (dist/) at 393x852 in headless Chromium and WebKit, signed in, opens the library's +, pastes a
// link, presses Add, and answers /api/import-article with the site's refusal. Then asserts:
// 1. The panel is a surface: an opaque background of its own, and nothing of the library shows through it.
// 2. The reason and Cancel lie inside the panel's box, readable, and touch no cover and no heading behind it.
// 3. With the keyboard up (a smaller visualViewport, as iOS reports it), the panel, the reason and Cancel stay in
//    the part of the screen that is still showing, also once the page has moved under the layer as iOS moves it.
// Every /api call is answered here and nothing leaves the machine. Run after `npm run build`, from app/:
//   node scripts/check-add-own-phone-error.mjs   (ADD_OWN_PHONE_SHOTS=<dir> writes screenshots)
import { chromium, webkit } from '@playwright/test'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { markInternal } from './lib/internalTraffic.cjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(APP, 'dist')
const SHOTS = process.env.ADD_OWN_PHONE_SHOTS || ''
const USER = '00000000-0000-4000-8000-0000000add30'
const CSP = (await fs.readFile(path.join(APP, 'src/worker/routes/seo.ts'), 'utf8')).match(/'Content-Security-Policy': "([^"]+)"/)[1]
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wasm': 'application/wasm' }
const PAGES = { '/library': '/lab/library_2/index.html', '/library/': '/lab/library_2/index.html' }
const PHONE = { width: 393, height: 852 }
const REFUSAL = 'The site did not send the page. Try again later, or paste the article text instead.'
const LINK = 'https://notes.example.org/2026/a-winter-walk'

function serve() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local')
    let pathname = PAGES[url.pathname] || decodeURIComponent(url.pathname)
    if (pathname.endsWith('/')) pathname += 'index.html'
    const file = path.join(DIST, path.normalize(pathname))
    try {
      if (!file.startsWith(DIST + path.sep) || !(await fs.stat(file)).isFile()) throw new Error('missing')
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', ...(file.endsWith('.html') ? { 'content-security-policy': CSP } : {}) })
      res.end(await fs.readFile(file))
    } catch { res.writeHead(404); res.end() }
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)))
}
async function supabaseHost() {
  for (const name of await fs.readdir(path.join(DIST, 'assets'))) {
    if (!name.endsWith('.js')) continue
    const match = (await fs.readFile(path.join(DIST, 'assets', name), 'utf8')).match(/https:\/\/([a-z0-9]+)\.supabase\.co/)
    if (match) return { host: `${match[1]}.supabase.co`, ref: match[1] }
  }
  throw new Error('The build names no Supabase project')
}
const userRecord = { id: USER, aud: 'authenticated', role: 'authenticated', email: 'reader@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-10-01T00:00:00Z' }
function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, exp, role: 'authenticated' })}.fixture`, refresh_token: 'fixture', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: userRecord }
}
async function context(browser, origin, supabase, { engine }) {
  const c = await browser.newContext({ viewport: PHONE, baseURL: origin, serviceWorkers: 'block', reducedMotion: 'reduce', isMobile: engine === 'chromium', hasTouch: true, colorScheme: 'dark' })
  await c.route(url => /^https?:$/.test(url.protocol) && url.origin !== origin && url.hostname !== supabase.host, route => route.abort())
  await c.route('**/*.mp4', route => route.abort())
  await c.route(`${origin}/api/**`, async route => {
    const p = new URL(route.request().url()).pathname
    if (p === '/api/lab-position') return route.fulfill({ json: { books: {}, finished: {}, owner: USER, hidden: {}, updatedAt: 0 } })
    if (p === '/api/public-books/import/access') return route.fulfill({ json: { canAdd: true } })
    if (p === '/api/user-books') return route.fulfill({ json: { books: [] } })
    // The site refused Tinct's fetch: the Worker's http_error answer (routes/importArticle.ts).
    if (p === '/api/import-article') { await new Promise(r => setTimeout(r, 300)); return route.fulfill({ status: 502, json: { error: REFUSAL, code: 'http_error' } }) }
    return route.fulfill({ status: 204, body: '' })
  })
  await c.route(`https://${supabase.host}/**`, route => (new URL(route.request().url()).pathname.startsWith('/auth/v1/user') ? route.fulfill({ json: userRecord }) : route.fulfill({ json: [] })))
  await c.addCookies([{ name: 'tinct_auth', value: '1', url: origin }])
  await c.addInitScript(({ key, value }) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value) } catch { /* private */ } }, { key: `sb-${supabase.ref}-auth-token`, value: JSON.stringify(session()) })
  // The phone's keyboard, as iOS tells a page about it: the layout viewport stays, the visual viewport shrinks.
  await c.addInitScript(() => {
    const real = window.visualViewport
    const fake = new EventTarget()
    let height = null, pan = 0
    Object.defineProperty(fake, 'offsetTop', { get: () => pan })
    for (const key of ['width', 'offsetLeft', 'pageLeft', 'pageTop', 'scale']) Object.defineProperty(fake, key, { get: () => real ? real[key] : (key === 'scale' ? 1 : key === 'width' ? innerWidth : 0) })
    Object.defineProperty(fake, 'height', { get: () => height ?? (real ? real.height : innerHeight) })
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake })
    // `h`: the keyboard's height; `by`: how far iOS has panned the visible part down the layout viewport.
    window.__keyboard = (h, by = 0) => { height = h == null ? null : innerHeight - h; pan = h == null ? 0 : by; fake.dispatchEvent(new Event('resize')); fake.dispatchEvent(new Event('scroll')) }
  })
  return c
}
const box = loc => loc.evaluate(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height } })
const inside = (a, b) => a.x >= b.x - 0.5 && a.r <= b.r + 0.5 && a.y >= b.y - 0.5 && a.b <= b.b + 0.5
const fmt = r => `[${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}x${Math.round(r.h)}]`

/** Covers and headings of the library still on the screen, with what is drawn at the centre of each. */
// Only the part of each still showing counts: the visual viewport, above the keyboard if it is up.
const behind = page => page.evaluate(() => [...document.querySelectorAll('#shelves h2, #shelves .card-wrap')]
  .map(el => { const r = el.getBoundingClientRect(), y = Math.max(r.y, visualViewport.offsetTop), b = Math.min(r.bottom, visualViewport.offsetTop + visualViewport.height); return { name: `${el.tagName.toLowerCase()}.${String(el.className || '').split(' ')[0]} "${(el.textContent || '').trim().slice(0, 20)}"`, x: r.x, y, r: r.right, b, w: r.width, h: b - y } })
  .filter(r => r.w > 4 && r.h > 4))
const overlaps = (a, b) => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b

async function check(page, engine, phase) {
  const dialog = page.locator('.own-file-dialog')
  const panel = await box(dialog)
  const ground = await dialog.evaluate(el => {
    // The panel's own ground: the first opaque background from the dialog out to its layer.
    for (let node = el; node && node !== document.body; node = node.parentElement) {
      const color = getComputedStyle(node).backgroundColor, alpha = color.startsWith('rgba') ? Number(color.split(',')[3].replace(')', '')) : 1
      if (color !== 'transparent' && alpha >= 0.99) return { color, own: node === el }
    }
    return null
  })
  assert(ground && ground.own, `${engine} ${phase}: the panel has an opaque background of its own (${JSON.stringify(ground)})`)
  const error = await box(dialog.locator('.own-paste-error')), cancel = await box(dialog.locator('.own-file-close'))
  assert.equal((await dialog.locator('.own-paste-error').innerText()).trim(), REFUSAL, `${engine} ${phase}: the reason is shown`)
  assert(error.h > 0 && inside(error, panel), `${engine} ${phase}: the reason ${fmt(error)} lies inside the panel ${fmt(panel)}`)
  assert(cancel.h >= 44 && inside(cancel, panel), `${engine} ${phase}: Cancel ${fmt(cancel)} lies inside the panel ${fmt(panel)}`)
  // Nothing of the library under the reason, Cancel or the panel: the panel itself is what is drawn there.
  for (const [what, r] of [['the reason', error], ['Cancel', cancel]]) {
    const hit = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return el ? !!el.closest('.own-file-dialog') : false }, { x: r.x + Math.min(8, r.w / 2), y: r.y + r.h / 2 })
    assert(hit, `${engine} ${phase}: ${what} is the panel's, not the library's, at its own place`)
  }
  // A cover or heading hidden under the panel's own opaque ground is not behind the words; any other one, dimmed by
  // the layer or not, must keep clear of them.
  for (const item of await behind(page)) {
    const covered = ground?.own && await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); return !!el?.closest('.own-file-dialog') }, { x: Math.min(Math.max(item.x + item.w / 2, 1), PHONE.width - 1), y: item.y + item.h / 2 })
    if (covered) continue
    assert(!overlaps(error, item) && !overlaps(cancel, item), `${engine} ${phase}: the reason ${fmt(error)} and Cancel ${fmt(cancel)} keep clear of ${item.name} ${fmt(item)}`)
  }
  // Readable: the reason is lighter than the ground or darker, by a clear margin.
  const contrast = await dialog.locator('.own-paste-error').evaluate(el => {
    const rgb = c => c.match(/[\d.]+/g).slice(0, 3).map(Number)
    const lum = c => { const v = rgb(c).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
    const fg = getComputedStyle(el).color, bg = getComputedStyle(el.closest('.own-file-dialog')).backgroundColor
    const [a, b] = [lum(fg), lum(bg)].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05)
  })
  assert(contrast >= 4.5, `${engine} ${phase}: the reason reads against the panel (contrast ${contrast.toFixed(2)})`)
  return panel
}

async function main() {
  if (SHOTS) await fs.mkdir(SHOTS, { recursive: true })
  const server = await serve(), origin = `http://127.0.0.1:${server.address().port}`
  const supabase = await supabaseHost()
  const failures = []
  try {
    for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
      const browser = await markInternal(await type.launch(engine === 'chromium' ? { args: ['--mute-audio'] } : {}))
      try {
        const c = await context(browser, origin, supabase, { engine }), page = await c.newPage()
        const errors = []; page.on('pageerror', e => errors.push(e.message))
        try {
          await page.goto('/library?sharedReader=1')
          await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 60000 })
          await page.locator('#library-add:visible').click()
          const dialog = page.locator('.own-file-dialog')
          await page.locator('.own-file-dialog[data-step="choose"]').waitFor()
          await dialog.locator('.paste-box').evaluate((el, text) => {
            const clipboard = new DataTransfer(); clipboard.setData('text/plain', text)
            el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clipboard }))
          }, LINK)
          await dialog.locator('.own-paste-save').click()
          await page.waitForFunction(text => document.querySelector('.own-file-dialog .own-paste-error')?.textContent.trim() === text, REFUSAL, { timeout: 30000 })
          await page.waitForTimeout(300)
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `phone-error-${engine}.png`) })
          await check(page, engine, 'after the refusal')
          // The keyboard comes up (the reader taps the line to paste the text instead). First as a smaller visual
          // viewport alone; then as iOS also does it, the visible part panned down and the page moved under the fixed
          // layer (the owner's screenshot: "Featured" and the covers under the reason).
          const keyboard = 336
          for (const [phase, pan, scroll] of [['with the keyboard up', 0, 0], ['with the keyboard up and the page moved', keyboard, 200]]) {
            await page.evaluate(([h, by, top]) => { document.scrollingElement.scrollTop = top; window.__keyboard(h, by) }, [keyboard, pan, scroll])
            await page.waitForTimeout(200)
            if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `phone-error-keyboard${pan ? '-panned' : ''}-${engine}.png`) })
            const panel = await check(page, engine, phase)
            const top = pan, bottom = pan + PHONE.height - keyboard
            const error = await box(dialog.locator('.own-paste-error')), cancel = await box(dialog.locator('.own-file-close')), line = await box(dialog.locator('.add-entry__bar'))
            assert([line, error, cancel].every(r => r.y >= top && r.b <= bottom), `${engine} ${phase}: the line ${fmt(line)}, the reason ${fmt(error)} and Cancel ${fmt(cancel)} in the part still showing (${top}-${bottom})`)
            assert(panel.y >= top && panel.b <= bottom + 0.5, `${engine} ${phase}: the panel ${fmt(panel)} in the part still showing (${top}-${bottom})`)
          }
          await page.evaluate(() => window.__keyboard(null))
          assert.deepEqual(errors, [], `${engine}: no page errors`)
          console.log(`ok   ${engine}: the failed link stays in its panel on a phone`)
        } catch (error) {
          if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `phone-error-${engine}-fail.png`) }).catch(() => {})
          failures.push(engine); console.log(`FAIL ${engine}\n     ${String(error.message).split('\n').slice(0, 8).join('\n     ')}`)
        }
        await c.close()
      } finally { await browser.close() }
    }
  } finally { server.close() }
  if (failures.length) { console.log(`\n${failures.length} failed`); process.exit(1) }
  console.log('\nAdd your own on a phone: a failed link stays in its panel')
}

await main()
