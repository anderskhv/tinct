// "Add your own" (style D, Anders, 27 Dec 2026: "lets do that style"): the library's front turned into one line that
// expands if you insert text, and /byob's three choices.
//
// Loads the built site (dist/) in headless Chromium at desktop 1440 and phone 390 and asserts:
// 1. The library, signed in, and its hero's button, signed out: the hero's words give way to the title, one line to paste
//    on with "Choose a file" in it, and Cancel; no window. It stands at the hero's left edge, above the shelf. A pointer:
//    ready to type. Phone: the same on a sheet of its own at the foot (30 Dec 2026), the keyboard down. Opened further down, it goes up to the front; Cancel brings the place back.
// 2. A link keeps to the line, and the title does not move; Add shows once there is something to add.
// 3. Text opens the line into a page inside the screen, its title in the heading.
// 4. /byob: the same three choices in its approved page, and its Insert link step.
// Every /api call is answered here and nothing leaves the machine. Run after `npm run build`, from app/ or
// app/scripts: node scripts/check-add-three-choices.mjs   (ADD3_ARTIFACTS=<dir> writes screenshots)
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { markInternal } from './lib/internalTraffic.cjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(APP, 'dist')
const ARTIFACTS = process.env.ADD3_ARTIFACTS || ''
const USER = '00000000-0000-4000-8000-0000000add03'
const CSP = (await fs.readFile(path.join(APP, 'src/worker/routes/seo.ts'), 'utf8')).match(/'Content-Security-Policy': "([^"]+)"/)[1]
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wasm': 'application/wasm' }
const PAGES = { '/library': '/lab/library_2/index.html', '/library/': '/lab/library_2/index.html', '/byob': '/byob.html', '/byob/': '/byob.html' }
const DESKTOP = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 }
const LABELS = ['Upload', 'Insert link', 'Paste text'], LINES = ['PDF, EPUB, text', 'An article online', 'Any text you copied']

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
async function context(browser, origin, supabase, { signedIn, viewport }) {
  const c = await browser.newContext({ viewport, baseURL: origin, serviceWorkers: 'block', reducedMotion: 'reduce', isMobile: viewport.width < 700, hasTouch: viewport.width < 700 })
  await c.route(url => /^https?:$/.test(url.protocol) && url.origin !== origin && url.hostname !== supabase.host, route => route.abort())
  await c.route('**/*.mp4', route => route.abort())
  await c.route(`${origin}/api/**`, route => {
    const p = new URL(route.request().url()).pathname
    if (p === '/api/lab-position') return route.fulfill({ json: { books: {}, finished: {}, owner: USER, hidden: {}, updatedAt: 0 } })
    if (p === '/api/public-books/import/access') return route.fulfill({ json: { canAdd: true } })
    if (p === '/api/user-books') return route.fulfill({ json: { books: [] } })
    if (p === '/api/import-article') return route.fulfill({ status: 500, json: { error: 'not in this check' } })
    return route.fulfill({ status: 204, body: '' })
  })
  await c.route(`https://${supabase.host}/**`, route => (new URL(route.request().url()).pathname.startsWith('/auth/v1/user') ? route.fulfill({ json: userRecord }) : route.fulfill({ json: [] })))
  if (signedIn) {
    await c.addCookies([{ name: 'tinct_auth', value: '1', url: origin }])
    await c.addInitScript(({ key, value }) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value) } catch { /* private */ } }, { key: `sb-${supabase.ref}-auth-token`, value: JSON.stringify(session()) })
  }
  return c
}
const shot = async (page, name) => { if (ARTIFACTS) await page.screenshot({ path: path.join(ARTIFACTS, `${name}.png`) }) }
const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
const libraryReady = page => page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 60000 })
const rect = loc => loc.evaluate(el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom) } })
const rects = loc => loc.evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } }))
const family = loc => loc.evaluate(el => getComputedStyle(el).fontFamily)

/** The page as it opens in `dialog` (a .tui-dialog), for this viewport. */
async function assertEntry(page, dialog, viewport, label) {
  assert.equal(await dialog.getAttribute('aria-label'), 'Add your own', `${label}: its name`)
  assert.equal(await dialog.locator('.paste-title__text').getAttribute('data-placeholder'), 'Add your own', `${label}: the title`)
  assert.match(await family(dialog.locator('.paste-title__text')), /Georgia/, `${label}: the title in the front's own face`)
  assert.equal((await dialog.innerText()).replace(/\s+/g, ' ').trim(), 'Choose a file Cancel', `${label}: nothing else`)
  assert.equal(await dialog.locator('a, .paste-quiet-link, .add-choice').count(), 0, `${label}: no links or tiles`)
  // Desktop: no window. A phone: a sheet of its own at the screen's foot (owner's iPhone, 30 Dec 2026: with no ground,
  // the line's words lay over the shelf once the keyboard moved the page; check-add-own-phone-error.mjs).
  if (viewport.width >= 700) assert.deepEqual(await dialog.evaluate(el => { const box = getComputedStyle(el), layer = getComputedStyle(el.closest('.tui-scrim')); return [box.backgroundColor, box.boxShadow, layer.backgroundColor] }), ['rgba(0, 0, 0, 0)', 'none', 'rgba(0, 0, 0, 0)'], `${label}: no window`)
  else {
    const sheet = await dialog.evaluate(el => { const r = el.getBoundingClientRect(); return { bg: getComputedStyle(el).backgroundColor, x: r.x, w: r.width, b: Math.round(r.bottom) } })
    assert(/^rgb\(/.test(sheet.bg) && sheet.x === 0 && sheet.w === viewport.width && sheet.b === viewport.height, `${label}: a sheet of its own at the foot (${JSON.stringify(sheet)})`)
  }
  assert.equal(await page.locator('.hero-copy').first().evaluate(el => getComputedStyle(el).visibility), 'hidden', `${label}: the hero's words stand aside`)
  assert.equal(await dialog.locator('.own-paste-save').isVisible(), false, `${label}: no Add with nothing to add`)
  const box = await rect(dialog.locator('.add-entry__bar')), cancel = await rect(dialog.locator('.own-file-close')), field = await rect(dialog.locator('.paste-box'))
  assert(field.h <= 44, `${label}: one line (${field.h})`)
  const shelf = await page.locator('#shelves h2').first().evaluate(el => el.getBoundingClientRect().top)
  const sheet = await rect(dialog)
  assert(cancel.h >= 44 && (viewport.width >= 700 ? cancel.b <= shelf : cancel.b <= sheet.b), `${label}: ${viewport.width >= 700 ? 'above the shelf' : 'on its sheet'} (${cancel.b} / ${viewport.width >= 700 ? shelf : sheet.b})`)
  assert.equal(cancel.x, box.x, `${label}: one left edge`)
  assert(viewport.width >= 700 ? box.x >= 32 && box.w <= 560 : box.x === 20 && box.x + box.w <= viewport.width - 12, `${label}: at the hero's edge (${JSON.stringify(box)})`)
  assert.equal(await dialog.locator('.paste-box').evaluate(el => el === document.activeElement), viewport.width >= 700, `${label}: ready to type with a pointer, the keyboard down on a phone`)
  assert(await noSideScroll(page), `${label}: no sideways scroll`)
}
const paste = (dialog, text) => dialog.locator('.paste-box').evaluate((el, text) => {
  const clipboard = new DataTransfer(); clipboard.setData('text/plain', text)
  el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clipboard }))
}, text)
async function assertLinkThenText(page, dialog, viewport, label, action, picture) {
  const before = await rect(dialog)
  await paste(dialog, 'https://news.example.org/otters')
  assert.equal(await dialog.locator('.paste-wrap').getAttribute('data-lines'), 'one')
  assert.deepEqual(await dialog.locator('button:visible').allInnerTexts().then(t => t.filter(Boolean)), [action, 'Cancel'], `${label}: one button, ${action}`)
  const after = await rect(dialog)
  assert(Math.abs(after.h - before.h) <= 6, `${label}: the page keeps its place for a link (${before.h} -> ${after.h})`)
  await shot(page, `${picture}-link`)
  await dialog.locator('.paste-box').evaluate(el => { el.replaceChildren(); el.dispatchEvent(new Event('input', { bubbles: true })) })
  await paste(dialog, 'Harbour notes\n\n' + 'The harbour wall was rebuilt after the storm of 1901, and the boats came back in the spring.\n\n'.repeat(40))
  assert.equal(await dialog.locator('.paste-title__text').innerText(), 'Harbour notes', `${label}: its title in the heading`)
  const page_ = await rect(dialog), button = await rect(dialog.locator('.own-paste-save'))
  assert(page_.h > before.h + 100 && page_.y >= 0 && page_.b <= viewport.height + 1 && button.b <= page_.b, `${label}: a page inside the screen, its button on it (${JSON.stringify(page_)})`)
  assert(await noSideScroll(page))
  await shot(page, `${picture}-text`)
}

async function main() {
  if (ARTIFACTS) await fs.mkdir(ARTIFACTS, { recursive: true })
  const server = await serve(), origin = `http://127.0.0.1:${server.address().port}`
  const supabase = await supabaseHost()
  const browser = await markInternal(await chromium.launch({ args: ['--mute-audio'] }))
  const failures = []
  const run = async (label, fn) => { try { await fn(); console.log(`ok   ${label}`) } catch (error) { failures.push(label); console.log(`FAIL ${label}\n     ${String(error.message).split('\n').slice(0, 8).join('\n     ')}`) } }
  try {
    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      await run(`library pop-up, signed in, ${name}: one line, a link, a text`, async () => {
        const c = await context(browser, origin, supabase, { signedIn: true, viewport }), page = await c.newPage()
        const errors = []; page.on('pageerror', e => errors.push(e.message))
        await page.goto('/library?sharedReader=1')
        await libraryReady(page)
        await page.locator('#library-add:visible').click()
        const dialog = page.locator('.own-file-dialog')
        await page.locator('.own-file-dialog[data-step="choose"]').waitFor()
        await page.waitForTimeout(400)
        await page.mouse.move(0, 0)
        await assertEntry(page, dialog, viewport, 'library pop-up')
        await shot(page, `library-choose-${name}`)
        await assertLinkThenText(page, dialog, viewport, 'library pop-up', 'Add', `library-${name}`)
        assert.deepEqual(errors, [])
        await c.close()
      })
      await run(`library hero, signed out, ${name}: the same page`, async () => {
        const c = await context(browser, origin, supabase, { signedIn: false, viewport }), page = await c.newPage()
        await page.goto('/library')
        await libraryReady(page)
        await page.locator('#hero-own').click()
        const sheet = page.locator('[data-testid="own-start"] .own-start')
        await sheet.waitFor()
        await page.waitForTimeout(400)
        await page.mouse.move(0, 0)
        await assertEntry(page, sheet, viewport, 'signed-out sheet')
        await shot(page, `hero-choose-${name}`)
        await assertLinkThenText(page, sheet, viewport, 'signed-out sheet', 'Continue', `hero-${name}`)
        // From further down: up to the front, and back to the reader's place on Cancel.
        await sheet.locator('.own-file-close').click()
        await page.evaluate(() => scrollTo(0, 700))
        const down = await page.evaluate(() => scrollY)
        await page.evaluate(() => document.querySelector('#hero-own').click())
        await sheet.waitFor()
        assert.equal(await page.evaluate(() => scrollY), 0, 'up to the front')
        await sheet.locator('.own-file-close').click()
        assert.equal(await page.evaluate(() => scrollY), down, 'Cancel brings the place back')
        assert.equal(await page.locator('.hero-copy').first().evaluate(el => getComputedStyle(el).visibility), 'visible', "the hero's words are back")
        await c.close()
      })
      await run(`/byob, signed out, ${name}: the three choices in the page; Insert link in place`, async () => {
        const c = await context(browser, origin, supabase, { signedIn: false, viewport }), page = await c.newPage()
        await page.goto('/byob')
        await page.locator('.add-choices').waitFor()
        assert.deepEqual(await page.locator('.add-choice__label').allInnerTexts(), LABELS)
        assert.deepEqual(await page.locator('.add-choice__line').allInnerTexts(), LINES)
        const tiles = await rects(page.locator('.add-choice'))
        assert(tiles.every((t, i) => t.x === tiles[0].x && t.w === tiles[0].w && (i === 0 || t.y > tiles[i - 1].y)), `three full-width rows (${JSON.stringify(tiles)})`)
        const labels = await rects(page.locator('.add-choice__label'))
        assert(labels.every(l => l.x === labels[0].x), `the labels line up (${JSON.stringify(labels)})`)
        assert(await noSideScroll(page))
        await page.mouse.move(0, 0)
        await shot(page, `byob-choose-${name}`)
        await page.locator('#link').click()
        await page.locator('#link-area').waitFor()
        assert.equal(await page.locator('#link-title').innerText(), 'Insert link')
        assert.equal(await page.locator('#link-area .add-link__label').innerText(), 'Link to an article')
        assert(await page.locator('#link-back').isVisible())
        assert.equal(await page.locator('.foot:visible').count(), 0, 'no link at the foot')
        assert(await noSideScroll(page))
        await shot(page, `byob-link-${name}`)
        await page.locator('#link-back').click()
        await page.locator('#link-area').waitFor({ state: 'hidden' })
        assert(await page.locator('.add-choices').isVisible(), 'back on the three choices')
        await c.close()
      })
    }
  } finally {
    await browser.close()
    server.close()
  }
  if (failures.length) { console.log(`\n${failures.length} failed`); process.exit(1) }
  console.log('\nAll add-your-own checks passed')
}

await main()
