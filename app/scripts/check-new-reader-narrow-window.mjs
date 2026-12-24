#!/usr/bin/env node
/**
 * A desktop window narrowed and widened again (Anders, 17 Dec 2026: "I think we should stick with 2 page book until it's
 * small enough we go to mobile style... if you like eg light theme on desktop and dark on mobile, we should not switch
 * themes, so a mobile style UI on desktop should retain desktop settings even when small"). Layout follows the window's
 * width; settings follow the device.
 *
 * One desktop browser (a mouse: fine pointer, hover, no touch) with a light desktop appearance in Libre Baskerville and
 * a dark phone appearance in Literata stored, reading Frankenstein chapter 10 a few pages in on the two-page spread. The
 * window steps down to 500 px wide and back up to 1440 px. At every width:
 *
 *   W1  the layout the width asks for: the two-page spread from 940 px (labChrome NR_SPREAD_MIN_WIDTH), the phone
 *       layout under it, and nothing in between (no one-page pane at any width);
 *   W2  the desktop's theme (light paper, not night) and face (Libre Baskerville) in every layout, the phone layout too;
 *   W3  the paragraph the reader was at is on screen, in the same chapter, and the stored place stays in that chapter;
 *   W4  nothing is written to the phone's appearance, and no page error;
 *   W5  a reload in a window narrow enough for the phone layout paints the desktop's paper from the first frame (the
 *       boot script) and opens in the desktop's theme and face at the place.
 *
 * Built dist, every /api/ and every other host stubbed; service workers blocked.
 *   node scripts/check-new-reader-narrow-window.mjs [--engines chromium,webkit]
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_PLACE_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-narrow-window: no ${DIST}/app.html; run npm run build`); process.exit(2) }
const args = process.argv.slice(2)
const enginesAt = args.indexOf('--engines')
const ENGINES = (enginesAt >= 0 ? args[enginesAt + 1] : 'chromium').split(',').filter(Boolean)

/** The window's widths, narrowing and then widening again, and the layout each asks for. */
const SPREAD_FROM = 940
const WIDTHS = [1440, 1280, 1100, 1070, 1069, 1000, 942, 940, 939, 900, 899, 760, 500, 760, 899, 939, 940, 942, 1000, 1069, 1070, 1100, 1440]
// Include a tall split desktop at the same widths that would be single-page on an upright tablet.
const HEIGHT = 800
const expected = width => width >= SPREAD_FROM ? { layout: 'spread', pane: 'none' } : { layout: 'phone', pane: 'none' }

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.startsWith('/api/')) {
    const body = pathname === '/api/edition-patches' ? '[]' : '{}'
    res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(body); return
  }
  if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
  const file = path.join(DIST, pathname)
  if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }[path.extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    fs.createReadStream(file).pipe(res)
    return
  }
  if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(DIST, 'app.html')).pipe(res); return }
  res.writeHead(404); res.end()
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

/** Light Baskerville on the desktop, dark Literata on the phone: the two must never be mixed up. */
const appearance = (theme, fontFamily) => ({ theme, fontFamily, fontSize: 1.2, fontSizeExplicit: true, alignment: 'justify', alignmentExplicit: false, lineSpacing: 'comfortable', margins: 'medium', paragraphSpacing: 'standard', progressDisplay: {} })
const PREFS = { version: 2, shared: { primaryEdition: 'original-en', compareEdition: 'modern-en', audioEdition: 'original-en', audioSpeed: 1, compareOpen: false, compareChosen: true, voicePersona: 'female' }, phone: appearance('dark', 'literata'), desktop: appearance('light', 'baskerville'), seenOnce: {} }

/** What the reader shows now: its layout, pane, theme, face, place and the paragraphs of the words on screen. */
const look = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const words = [...document.querySelectorAll('[data-testid="lab-word"][data-paragraph-index][data-word-index]')].filter(word => {
    if (word.closest('[aria-hidden="true"], [inert], [data-compare-side="compare"], .lab-desktop-measure')) return false
    const r = word.getBoundingClientRect()
    if (!(r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight)) return false
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return !!hit && (hit === word || word.contains(hit) || hit.contains(word))
  })
  const face = words.length ? getComputedStyle(words[0]).fontFamily : null
  const paragraphs = words.map(word => Number(word.dataset.paragraphIndex))
  let stored = null, phone = null
  try { const b = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.frankenstein; stored = b ? { chapter: b.chapterNumber, paragraph: b.paragraphIndex } : null } catch { stored = null }
  try { phone = JSON.parse(localStorage.getItem('tinct-lab-prefs') || 'null')?.phone ?? null } catch { phone = null }
  return {
    layout: root?.dataset.nrLayout ?? null,
    pane: root?.getAttribute('data-nr-pane') ?? 'none',
    pages: ['nr-page-left', 'nr-page-right'].filter(id => { const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0 }).length,
    theme: document.documentElement.getAttribute('data-theme'),
    night: !!root?.classList.contains('is-night'),
    face,
    chapter: root?.dataset.chapter ?? null,
    place: root?.dataset.place ?? null,
    shown: paragraphs.length ? [Math.min(...paragraphs), Math.max(...paragraphs)] : null,
    stored,
    phone: phone ? { theme: phone.theme, fontFamily: phone.fontFamily } : null,
  }
})

for (const engine of ENGINES) {
  const browser = await markInternal(await playwright[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] }))
  const context = await browser.newContext({ viewport: { width: WIDTHS[0], height: HEIGHT }, deviceScaleFactor: 1, serviceWorkers: 'block', hasTouch: false, isMobile: false })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(prefs => {
    try {
      localStorage.setItem('tinct:selection-actions-used', '1')
      if (!localStorage.getItem('tinct-lab-prefs')) localStorage.setItem('tinct-lab-prefs', prefs)
    } catch { /* blocked storage */ }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, JSON.stringify(PREFS))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?book=frankenstein&chapter=10&newReader=1&sharedReader=1&view=two-page`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 90000 })
  await page.waitForTimeout(3000)
  // A spread inside the chapter, not its opening one.
  for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500) }
  const start = await look(page)
  const paragraph = Number(String(start.place).split(':')[0])
  ok(`${engine} set-up: the spread at ${WIDTHS[0]} px, a few pages into chapter 10`, start.layout === 'spread' && start.chapter === '10' && paragraph > 0 && !!start.shown, start)
  for (const { width, height } of [...WIDTHS.slice(1).map(width => ({ width, height: HEIGHT })),
    ...[1024, 942, 940, 939, 800, 942].map(width => ({ width, height: 1050 }))]) {
    await page.setViewportSize({ width, height })
    const want = expected(width)
    // A view change lays the chapter out again: wait until the layout and the paragraph on screen have settled.
    const until = Date.now() + 8000
    let now = await look(page)
    const settled = got => got.layout === want.layout && got.pane === want.pane && !!got.shown && got.shown[0] <= paragraph && paragraph <= got.shown[1]
    while (!settled(now) && Date.now() < until) { await page.waitForTimeout(400); now = await look(page) }
    await page.waitForTimeout(600)
    now = await look(page)
    ok(`${engine} W1 ${width}×${height} px: ${want.layout === 'spread' ? 'the two-page spread (both pages shown)' : 'the phone layout'}, no pane`,
      now.layout === want.layout && now.pane === 'none' && (want.layout !== 'spread' || now.pages === 2), { layout: now.layout, pane: now.pane, pages: now.pages })
    ok(`${engine} W2 ${width} px: the desktop's light theme and Libre Baskerville`, now.theme === 'light' && !now.night && /Libre Baskerville/.test(now.face || ''), { theme: now.theme, night: now.night, face: now.face })
    ok(`${engine} W3 ${width} px: paragraph ${paragraph} of chapter 10 on screen, stored in chapter 10`,
      now.chapter === '10' && !!now.shown && now.shown[0] <= paragraph && paragraph <= now.shown[1] && now.stored?.chapter === 10,
      { chapter: now.chapter, shown: now.shown, place: now.place, stored: now.stored })
  }
  // W5: a reload in a window already narrow enough for the phone layout paints the desktop's paper from the first
  // frame (the boot script, readerBootEntry.ts) and opens at the place.
  await page.setViewportSize({ width: 700, height: HEIGHT })
  await page.waitForTimeout(1500)
  await page.reload({ waitUntil: 'domcontentloaded' })
  const firstPaint = await page.evaluate(() => document.documentElement.getAttribute('data-theme'))
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 90000 })
  await page.waitForTimeout(2500)
  const reloaded = await look(page)
  ok(`${engine} W5: reloaded at 700 px, the first paint is the desktop's light paper`, firstPaint === 'light', { firstPaint })
  ok(`${engine} W5: reloaded at 700 px, the phone layout in the desktop's light theme and Libre Baskerville at paragraph ${paragraph}`,
    reloaded.layout === 'phone' && reloaded.theme === 'light' && !reloaded.night && /Libre Baskerville/.test(reloaded.face || '') && reloaded.chapter === '10' && !!reloaded.shown && reloaded.shown[0] <= paragraph && paragraph <= reloaded.shown[1],
    reloaded)
  const end = await look(page)
  ok(`${engine} W4: the phone's own appearance is untouched (dark, Literata)`, end.phone?.theme === 'dark' && end.phone?.fontFamily === 'literata', end.phone)
  ok(`${engine} W4: no page error`, errors.length === 0, errors)
  await context.close()
  await browser.close()
}
server.close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} checks failed` : `\nall ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
