#!/usr/bin/env node
/**
 * The 3D book on by default where supported, with its remote off switch (lab/book3dSeam.ts, lab/book3dSwitch.ts,
 * newReader/book3d/book3dStart.ts, worker routes/readerSwitches.ts). Against the built dist/, Chromium.
 *
 * A "supported desktop" is made here as a reader's machine is: not driven by automation (navigator.webdriver false) and
 * a graphics card that is not a software renderer (the WebGL renderer's name and the performance-caveat flag are those
 * of a real card; the drawing itself is still software, so the book is slow to draw but stands).
 *
 *   D1  supported desktop, switch on: the 3D code is fetched and the 3D book stands (`data-nr-b3`)
 *   D2  the same with ?book3d=0: the flat book; nothing of the 3D book is fetched
 *   D3  switch off, fresh visit: the flat book, no 3D code fetched, "off" kept on the device
 *   D4  switch off, next visit: the flat book, and not even the 3D start file is fetched (the kept "off" decides)
 *   D5  switch back on: the next answer clears what was kept
 *   D6  switch off beats a device's own ?book3d=1 kept from before; ?book3d=1 in the address itself beats the switch
 *   D7  no WebGL 2 at all: the flat book, nothing of it fetched, no error
 *   D8  WebGL 2 there but no context (a blocked card): the flat book, nothing of it fetched, no error; asked for
 *       in the address, it is fetched and gives up to the flat book, no error
 *   D9  a software renderer (the card's own name): the flat book, nothing of it fetched
 *   D10 a phone: nothing of the 3D book is fetched
 *   D11 a browser driven by automation (every other check): the flat book, nothing fetched, as before this change
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_BOOK3D_DEFAULT_DIST || path.join(HERE, '..', 'dist'))
const ASSETS = path.join(DIST, 'assets')
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-book3d-default: no ${DIST}/app.html; run npm run build`); process.exit(2) }

let switchAnswer = 'on'
let switchAsked = 0
const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname === '/api/reader-switches') {
    switchAsked++
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify({ book3d: switchAnswer })); return
  }
  if (pathname.startsWith('/api/')) {
    const body = pathname === '/api/edition-patches' ? '[]' : '{}'
    res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(body); return
  }
  if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
  const file = path.join(DIST, pathname)
  if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }[path.extname(file)] || 'application/octet-stream'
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
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

// The 3D book's own code, whatever its files are called (as verify-bundle finds it), and its small start file.
const threeD = new Set(fs.readdirSync(ASSETS).filter(name => /\.(?:js|css)$/.test(name) && /WebGLRenderer|nr-book3d-lies|nr-b3-fit/.test(fs.readFileSync(path.join(ASSETS, name), 'utf8'))))
const start = new Set(fs.readdirSync(ASSETS).filter(name => /^book3dStart-[\w-]+\.js$/.test(name)))
if (!threeD.size || start.size !== 1) { console.error(`check-new-reader-book3d-default: 3D files ${threeD.size}, start files ${start.size} in ${ASSETS}`); process.exit(2) }

const READER = `${origin}/reader?book=bible&chapter=1&newReader=1&sharedReader=1&layout=desktop&view=two-page`
const browser = await playwright.chromium.launch()

/**
 * gpu: 'card' (a real card's name, no caveat), 'software' (the runner's own, named as such), 'none' (no WebGL 2
 * at all), 'lost' (the constructor is there, no context is given). automated: leave navigator.webdriver as it is.
 */
async function openContext({ gpu = 'card', automated = false, phone = false } = {}) {
  const context = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' }
    : { viewport: { width: 1440, height: 900 }, screen: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ gpu, automated }) => {
    try { localStorage.setItem('tinct:selection-actions-used', '1') } catch { /* blocked storage */ }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    if (!automated) Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true })
    if (gpu === 'none') { delete window.WebGL2RenderingContext; const own = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : own.call(this, kind, ...rest) } }
    if (gpu === 'lost') { const own = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : own.call(this, kind, ...rest) } }
    if (gpu === 'card') {
      const own = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, options, ...rest) { return own.call(this, kind, kind === 'webgl2' && options ? { ...options, failIfMajorPerformanceCaveat: false } : options, ...rest) }
      const param = WebGL2RenderingContext.prototype.getParameter
      WebGL2RenderingContext.prototype.getParameter = function (name) { return name === 0x9246 ? 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)' : param.call(this, name) }
    }
    if (gpu === 'software') {
      const own = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (kind, options, ...rest) { return own.call(this, kind, kind === 'webgl2' && options ? { ...options, failIfMajorPerformanceCaveat: false } : options, ...rest) }
    }
  }, { gpu, automated })
  const page = await context.newPage()
  const errors = [], fetched = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { const match = new URL(request.url()).pathname.match(/^\/assets\/(.+)$/); if (match) fetched.push(match[1]) })
  return { context, page, errors, fetched }
}
const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 120000 })
const b3 = page => page.evaluate(() => !!document.querySelector('.lab[data-nr-b3]'))
const kept = page => page.evaluate(() => localStorage.getItem('tinct:book3d-remote-off'))
const fetchedOf = (list, set) => list.filter(name => set.has(name))
/** Long enough after the reader is ready for anything the 3D book would fetch to have been asked for. */
const quiet = page => page.waitForTimeout(2500)

async function flatVisit(label, context, page, errors, fetched, url, { startFetched } = {}) {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await ready(page); await quiet(page)
  const state = { b3: await b3(page), book3dAttr: await page.evaluate(() => 'book3d' in document.documentElement.dataset), wait: await page.evaluate(() => 'book3dWait' in document.documentElement.dataset), threeD: fetchedOf(fetched, threeD), start: fetchedOf(fetched, start), errors: [...errors] }
  ok(`${label}: the flat book, no 3D code fetched, no error`, !state.b3 && !state.book3dAttr && !state.wait && state.threeD.length === 0 && state.errors.length === 0 && (startFetched === undefined || (state.start.length > 0) === startFetched), state)
  return state
}

try {
  // D1 · supported desktop, switch on
  {
    switchAnswer = 'on'; switchAsked = 0
    const { context, page, errors, fetched } = await openContext()
    await page.goto(READER, { waitUntil: 'domcontentloaded' })
    await ready(page)
    const stood = await page.waitForFunction(() => !!document.querySelector('.lab[data-nr-b3]'), null, { timeout: 180000 }).then(() => true, () => false)
    ok('D1 supported desktop, by default: the 3D book stands, its code fetched, the switch asked once, no error', stood && fetchedOf(fetched, threeD).length > 0 && switchAsked === 1 && errors.length === 0, { stood, threeD: fetchedOf(fetched, threeD), switchAsked, errors })
    // D2 · ?book3d=0 on the same device
    fetched.length = 0
    await flatVisit('D2 the same device with ?book3d=0', context, page, errors, fetched, `${READER}&book3d=0`, { startFetched: false })
    await context.close()
  }
  // D3–D5 · the remote switch
  {
    switchAnswer = 'off'; switchAsked = 0
    const { context, page, errors, fetched } = await openContext()
    await flatVisit('D3 switch off, fresh visit', context, page, errors, fetched, READER)
    ok('D3 switch off: "off" is kept on the device', await kept(page) === '1' && switchAsked === 1, { kept: await kept(page), switchAsked })
    fetched.length = 0; switchAsked = 0
    await flatVisit('D4 switch off, next visit', context, page, errors, fetched, READER, { startFetched: false })
    ok('D4 the next visit still asks whether it is back on', switchAsked === 1, { switchAsked })
    switchAnswer = 'on'; fetched.length = 0
    await page.goto(READER, { waitUntil: 'domcontentloaded' })
    await ready(page); await quiet(page)
    ok('D5 switch back on: what was kept is cleared (the visit after has the 3D book)', await kept(page) === null, { kept: await kept(page) })
    await context.close()
  }
  // D6 · the switch beats what the device kept; the address itself beats the switch
  {
    switchAnswer = 'off'
    const { context, page, errors, fetched } = await openContext()
    await context.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('tinct:book3d-on', '1') } })
    await flatVisit('D6 switch off beats the device\'s kept ?book3d=1', context, page, errors, fetched, READER)
    fetched.length = 0
    await page.goto(`${READER}&book3d=1`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    const stood = await page.waitForFunction(() => !!document.querySelector('.lab[data-nr-b3]'), null, { timeout: 180000 }).then(() => true, () => false)
    ok('D6 ?book3d=1 in the address beats the switch (a fix can be tried, the 3D checks run)', stood && errors.length === 0, { stood, errors })
    switchAnswer = 'on'
    await context.close()
  }
  // D7–D9 · machines that do not draw it
  for (const [label, gpu, startFetched] of [['D7 no WebGL 2 at all', 'none', false], ['D8 WebGL 2 but no context', 'lost', false], ['D9 a software renderer', 'software', false]]) {
    const { context, page, errors, fetched } = await openContext({ gpu })
    await flatVisit(label, context, page, errors, fetched, READER, { startFetched })
    await context.close()
  }
  // D8b · asked for in the address with no context: attach's own fallback, still no error
  {
    const { context, page, errors, fetched } = await openContext({ gpu: 'lost' })
    await page.goto(`${READER}&book3d=1`, { waitUntil: 'domcontentloaded' })
    await ready(page); await quiet(page)
    const gaveUp = await page.waitForFunction(() => !('book3d' in document.documentElement.dataset), null, { timeout: 60000 }).then(() => true, () => false)
    ok('D8 asked for with no context: it gives up to the flat book, no error', gaveUp && !await b3(page) && errors.length === 0, { gaveUp, errors, threeD: fetchedOf(fetched, threeD) })
    await context.close()
  }
  // D10 · a phone
  {
    const { context, page, errors, fetched } = await openContext({ phone: true })
    await page.goto(`${origin}/reader?book=bible&chapter=1&newReader=1&sharedReader=1`, { waitUntil: 'domcontentloaded' })
    await ready(page); await quiet(page)
    ok('D10 a phone: nothing of the 3D book fetched, no error', fetchedOf(fetched, threeD).length === 0 && fetchedOf(fetched, start).length === 0 && errors.length === 0, { threeD: fetchedOf(fetched, threeD), start: fetchedOf(fetched, start), errors })
    await context.close()
  }
  // D11 · automation, as every other check runs
  {
    const { context, page, errors, fetched } = await openContext({ gpu: 'software', automated: true })
    await flatVisit('D11 a browser driven by automation', context, page, errors, fetched, READER, { startFetched: false })
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`)
process.exit(failed ? 1 : 0)
