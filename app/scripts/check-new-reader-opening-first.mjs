#!/usr/bin/env node
/**
 * A first book opening does the same work under the moving book as a later one (Anders, 18 Dec 2026, iPhone: "my first
 * book opening on phone was rather choppy, my second one was smooth"; and for the desktop: "is there a similar trick we
 * can pull on desktop?"). Behind ?opening=2 the first frame stands until the reader is laid out and the page has gone
 * quiet (newReader/opening/phoneHold.ts, phoneOpening.ts, openingRun.ts), the library warms what the opening needs
 * (library_2/app.js warmReader, lab/reader-warm.json `opening`, `openingDesk`), and the reader starts none of its later
 * loads until the opening is over (src/lab/useNrOpeningBusy.ts).
 *
 * On a built app, in one fresh browser profile per case, the library's cover is opened twice: the first time nothing of
 * the reader has ever run in this profile (its files are in the HTTP cache only because the library warmed them; nothing
 * is compiled, decoded or laid out yet), the second time everything has. Three cases: the phone (390 × 844, touch), the
 * desktop's Book mode and the desktop's Scroll mode (1440 × 900). For both openings of each case, between the moment the
 * book starts to move and the end of the motion:
 *   1. the motion is the full one (never the settle or the give-up), and on the phone the book did not move before the
 *      reader was laid out. The desktop's book is flown by the compositor and leaves the shelf at once instead (Anders,
 *      25 Dec 2026: "the opening is still gradual"; openingRun.ts `deskHeld`): it moves within DESK_LEAVES_MS of the
 *      first frame, and 2 and 3 are reported for it, not held;
 *   2. no request is answered by the network (what the animation needs was fetched before it; `/api/` aside, which the
 *      server here answers empty);
 *   3. no long task over 50 ms (Chromium's own measure);
 * so the first opening's work under the motion is the later one's: none. There is no GPU here: this is the work on the
 * main thread and the network, not the frames drawn.
 *
 * The browser's HTTP cache is the thing measured, and Playwright's routing turns it off. So no route is installed:
 * the server here answers every /api/ itself (empty), and the browser can resolve no host but this one
 * (--host-resolver-rules). Service workers are blocked. Nothing leaves the machine.
 *
 *   node scripts/check-new-reader-opening-first.mjs [--out artifacts/new-reader/opening-first] [--only phone,book,scroll,touch]
 *   (NEW_READER_DIST=<dir> for another build)
 */
// The opening that changes page (the one Scroll, a phone and ?openingFrame=0 have). The reader over the library: check-new-reader-frame.mjs.
import { chromium, devices, webkit } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const OUT = path.resolve(option('--out', 'artifacts/new-reader/opening-first'))
const ONLY = option('--only', 'phone,book,scroll,touch').split(',')
fs.mkdirSync(OUT, { recursive: true })
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(dist, 'app.html'))) throw new Error(`no ${dist}/app.html; run npm run build`)
const results = []
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` ${detail}` : ''}`) }

/** The longest a task may run under the motion (TESTS.md § 6 V4's measure). */
/** The book's own board is drawn first (openingRun.ts DESK_BOARD_CAP_MS, 700 ms), with room for a slow machine. */
const DESK_LEAVES_MS = 1200
const LONG_TASK_MS = 50
/** After the overlay has gone the reader finishes the opening itself: Book mode's board (bookOpening.ts OPEN_REST), Scroll
 *  mode's unroll (scrollHandOver.ts SCROLL_OPEN: lift 500 to end 3600). */
const BOOK_REST_MS = 1800
const SCROLL_MS = 3100

// The built app, as the host serves it: pages revalidate, everything else is kept by the browser; text gzipped.
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }
const zipped = new Map()
const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.startsWith('/api/')) { res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(pathname === '/api/edition-patches' ? '[]' : '{}'); return }
  const page = pathname === '/reader' || pathname === '/library' || pathname === '/'
  if (pathname === '/reader') pathname = '/app.html'
  else if (pathname === '/library' || pathname === '/') pathname = '/lab/library_2/index.html'
  const file = path.join(dist, pathname)
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return }
  const type = TYPES[path.extname(file)] || 'application/octet-stream'
  const headers = { 'content-type': type, 'cache-control': page ? 'no-cache' : 'public, max-age=86400' }
  if (/^(text|application\/json)/.test(type) && /gzip/.test(String(req.headers['accept-encoding']))) {
    if (!zipped.has(file)) zipped.set(file, zlib.gzipSync(fs.readFileSync(file)))
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip' }); res.end(zipped.get(file)); return
  }
  res.writeHead(200, headers); fs.createReadStream(file).pipe(res)
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

const CASES = [
  { name: 'phone', label: 'phone', desk: false, layout: null },
  { name: 'book', label: 'desktop Book mode', desk: true, layout: 'two-page' },
  { name: 'scroll', label: 'desktop Scroll mode', desk: true, layout: 'margin' },
].filter(item => ONLY.includes(item.name))

/** In the reader's page, from its first script: long tasks and the actual desktop cover keyframes. */
function readerProbe() {
  try { localStorage.setItem('tinct:new-reader', '1'); localStorage.setItem('tinct:opening-version', '2'); localStorage.setItem('tinct:wipe-v1-done', '1') } catch { /* storage is optional */ }
  if (location.pathname !== '/reader') return
  window.__longTasks = []
  const observer = new MutationObserver(() => {
    const print = document.querySelector('[data-nr-flight-print]')
    if (!print) return
    const frames = el => el.getAnimations()[0]?.effect.getKeyframes()
    const board = frames(print.parentElement), ink = frames(print)
    if (!ink || !board) return
    observer.disconnect()
    // A busy compositor can present the underlying canvas before taking over
    // its track. Both the board and its print must already be in frame zero.
    // The print is placed in shares of the board, which a matrix cannot read: as pixels of the landed board.
    const px = value => value.replace(/translate\((-?[\d.e-]+)%, (-?[\d.e-]+)%\)/, (_, x, y) => `translate(${x / 100 * print.offsetWidth}px, ${y / 100 * print.offsetHeight}px)`)
    const delta = (node, track) => {
      const initial = new DOMMatrix(px(node.style.transform || 'none')).toFloat64Array()
      const first = new DOMMatrix(px(track[0].transform)).toFloat64Array()
      return Math.max(...first.map((v, i) => Math.abs(v - initial[i])))
    }
    window.__unanimated = [delta(print.parentElement, board), delta(print, ink)]
    // Check intrinsic proportions before the intentional perspective of the turn.
    window.__printErrors = board.map((f, i) => {
      const b = new DOMMatrix(f.transform.replace(/perspective\([^)]+\)|rotateY\([^)]+\)/g, ''))
      const a = new DOMMatrix(px(ink[i].transform))
      return Math.abs(b.a * a.a / (b.d * a.d) - 1)
    })
  })
  observer.observe(document, { childList: true, subtree: true })
  try { new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__longTasks.push({ start: entry.startTime, duration: entry.duration }) }).observe({ type: 'longtask', buffered: true }) } catch { /* no long tasks API */ }
}

for (const item of CASES) {
  // A profile of its own: no file, no compiled code and no decoded picture from another case.
  const browser = await markInternal(await chromium.launch({ headless: true, executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--mute-audio', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] }))
  const context = await browser.newContext({
    serviceWorkers: 'block',
    ...(item.desk ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }),
  })
  await context.addInitScript(readerProbe)
  const page = await context.newPage()
  const errors = []
  // The library's own warm-up fetches, cut off by the navigation to the reader, are not the reader's errors.
  page.on('pageerror', error => { if (!/access control checks|Failed to fetch|aborted/i.test(error.message)) errors.push(error.message) })
  const runs = []
  try {
    for (const turn of ['first', 'later']) {
      const tag = `${item.label}, ${turn} opening`
      // A slow opening used to credit the chapter hidden behind the title
      // as read. Stay on the title past the reading-memory dwell time.
      if (turn === 'later' && !item.desk) await page.waitForTimeout(6000)
      await page.goto(`${origin}/library?sharedReader=1&newReader=1&opening=2&openingFrame=0`, { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 60000 })
      // The library's warm-up is done: every file of its list for this device has been fetched (idle, on this device).
      const warmed = await page.waitForFunction(async desk => {
        const list = await (window.__warmList ??= fetch('/lab/reader-warm.json').then(response => response.json()))
        const want = [...list.files, ...list.newReader, ...(list.opening || []), ...(desk ? list.openingDesk || [] : [])].map(url => new URL(url, location.href).href)
        const have = new Set(performance.getEntriesByType('resource').filter(entry => entry.responseEnd > 0).map(entry => entry.name))
        return want.length > 0 && want.every(url => have.has(url))
      }, item.desk, { timeout: 90000, polling: 250 }).then(() => true, () => false)
      if (turn === 'first') check(`${item.label}: the library warmed the reader's files and the opening's before the tap`, warmed)
      const card = await page.evaluate(layout => {
        const canvas = document.querySelector('#hero-book canvas'), box = canvas.getBoundingClientRect()
        // The desktop layout this book opens in (labDesktopLayout.ts), as a reader's own choice stores it.
        if (layout) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [canvas.dataset.book]: layout }))
        return { x: box.x + box.width / 2, y: box.y + box.height / 2, book: canvas.dataset.book }
      }, item.layout)
      await page.waitForTimeout(600)
      if (item.desk) { await page.mouse.move(card.x, card.y); await page.waitForTimeout(400); await page.mouse.click(card.x, card.y) }
      else await page.touchscreen.tap(card.x, card.y)
      await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 30000 })
      await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 60000 })
      // The reader's own part of the desktop's openings, and a moment past the end.
      await page.waitForTimeout((item.name === 'phone' ? 0 : item.name === 'book' ? BOOK_REST_MS : SCROLL_MS) + 800)
      if (!item.desk) check(`${tag}: the unread book still opens at its title`,
        await page.locator('.lab[data-nr-front="open"] [data-testid="nr-title-page"]').first().isVisible())
      const seen = await page.evaluate(() => ({
        trace: { ...(window.__tinctOpeningLast || {}), control: undefined, boxes: undefined },
        requests: performance.getEntriesByType('resource').map(entry => ({ url: entry.name.replace(location.origin, ''), start: entry.startTime, end: entry.responseEnd, bytes: entry.transferSize })),
        longTasks: window.__longTasks || [],
        place: document.querySelector('[data-testid="lab-root"]')?.dataset.place ?? null,
      }))
      if (item.name === 'book') {
        const errors = await page.evaluate(() => window.__printErrors || [])
        const pose = await page.evaluate(() => window.__unanimated || [])
        check(`${tag}: before the compositor starts, the board and print match frame zero`,
          pose.length === 2 && Math.max(...pose) < .001, JSON.stringify(pose))
        check(`${tag}: print keeps its proportions from lift to landing`, errors.length >= 35 && Math.max(...errors) < .001, JSON.stringify(errors))
      }
      const { trace } = seen
      const from = trace.moved ?? null
      const to = from == null ? null : item.name === 'phone' ? trace.end : item.name === 'book' ? (trace.handover ?? trace.end) + BOOK_REST_MS : from + SCROLL_MS
      const within = from != null && to != null
      const network = within ? seen.requests.filter(request => request.end > from && request.start < to && request.bytes > 0 && !request.url.startsWith('/api/')) : []
      const long = within ? seen.longTasks.filter(task => task.start + task.duration > from && task.start < to && task.duration > LONG_TASK_MS) : []
      const before = seen.requests.filter(request => from != null && request.end <= from && request.bytes > 0 && !request.url.startsWith('/api/'))
      runs.push({ turn, trace, network, long, before: before.length })
      fs.writeFileSync(path.join(OUT, `${item.name}-${turn}.json`), JSON.stringify({ book: card.book, trace, window: [from, to], network, long, requests: seen.requests, longTasks: seen.longTasks }, null, 1))
      await page.screenshot({ path: path.join(OUT, `${item.name}-${turn}-landed.png`) })
      const full = item.name === 'phone' ? trace.mode === 'cover' && trace.swing != null : trace.mode === 'fade' || trace.mode === 'settle'
      check(`${tag}: the motion is the full one`, within && full && !trace.settled && (item.name !== 'scroll' || !!trace.scroll), JSON.stringify({ mode: trace.mode, settled: trace.settled, moved: from, scroll: trace.scroll ?? null }))
      if (item.desk) {
        const waited = Math.round((from ?? Infinity) - (trace.t0 ?? 0))
        check(`${tag}: the book leaves the shelf within ${DESK_LEAVES_MS} ms of the first frame`, within && waited <= DESK_LEAVES_MS, `${waited} ms; reader laid out ${Math.round(trace.ready ?? -1)}`)
        console.log(`     ${tag}: under the motion, ${network.length} files from the network and ${long.length} long tasks (the compositor flies the book over them)`)
      } else {
        check(`${tag}: the book did not move before the reader was laid out`, within && trace.ready != null && from >= trace.ready, `first frame ${Math.round(trace.t0 ?? -1)}, laid out ${Math.round(trace.ready ?? -1)}, moved ${Math.round(from ?? -1)}, over ${Math.round(to ?? -1)} ms`)
        check(`${tag}: nothing is fetched from the network under the motion`, within && network.length === 0, JSON.stringify(network.map(request => `${request.url} ${Math.round(request.start)}-${Math.round(request.end)} ${request.bytes} B`)).slice(0, 900))
        check(`${tag}: no long task over ${LONG_TASK_MS} ms under the motion`, within && long.length === 0, JSON.stringify(long.map(task => [Math.round(task.start), Math.round(task.duration)])))
      }
      console.log(`     ${tag}: held ${Math.round((from ?? 0) - (trace.t0 ?? 0))} ms on its first frame; ${before.length} files came over the network before the book moved`)
    }
    const [first, later] = runs
    if (first && later && !item.desk) check(`${item.label}: the first opening's work under the motion is the later one's (none)`, first.network.length === later.network.length && first.long.length === later.long.length && first.network.length === 0 && first.long.length === 0,
      JSON.stringify({ first: { network: first.network.length, long: first.long.length }, later: { network: later.network.length, long: later.long.length } }))
    if (item.name === 'book') {
      await resizeFlight(browser)
      await withoutPhoto(browser)
      await withoutPhoto(browser, true)
      await photoDecode(browser, 'slow')
      await photoDecode(browser, 'broken')
      await photoDecode(browser, 'stale')
      await cancelledFlight(browser)
    }
    check(`${item.label}: no page error`, errors.length === 0, JSON.stringify(errors).slice(0, 600))
  } catch (error) {
    check(`${item.label}: both openings ran`, false, String(error).slice(0, 400))
  } finally {
    await browser.close()
  }
}
if (ONLY.includes('touch')) {
  const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], executablePath: process.env.PW_CHROMIUM }))
  try {
    const context = await readerContext(browser, origin, { phone: true, viewport: { width: 810, height: 986 }, userAgent: devices['iPad Pro 11'].userAgent })
    const page = await context.newPage()
    const session = await context.newCDPSession(page)
    const swipe = async (from, to) => {
      const point = y => [{ x: 175, y }]
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) })
      for (let i = 1; i <= 8; i++) {
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(from + (to - from) * i / 8) })
        await page.waitForTimeout(35)
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(500)
    }
    await page.goto(`${origin}/library?book=frankenstein&sharedReader=1&newReader=1`)
    await page.locator('#hero-book canvas[data-painted]').tap()
    const sheet = page.locator('.nr-front.is-sheet')
    await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-scroll="1"]:not([data-nr-scroll-open]) .nr-front.is-sheet')
    await page.waitForSelector('#nr-opening', { state: 'detached' })
    await sheet.evaluate(el => { el.scrollTop = 0 })
    const scrolls = await sheet.evaluate(el => el.scrollHeight > el.clientHeight + 2)
    if (scrolls) {
      await swipe(620, 200)
      check('iPad: the swipe that scrolls to the foot does not also leave the title', await sheet.isVisible())
    }
    await page.touchscreen.tap(175, 620)
    check('iPad: a tap stays on the sheet, with no reading position', await sheet.isVisible() &&
      await page.evaluate(() => !JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.frankenstein))
    await swipe(620, 200)
    const first = await page.evaluate(() => !document.querySelector('.nr-front.is-sheet') &&
      document.querySelector('.continuous-reader')?.scrollTop === 0 && document.querySelector('.lab')?.dataset.chapter === '1')
    check('iPad: an upward swipe at the foot opens the first line of the first chapter', first)
    if (first) {
      await swipe(200, 620)
      check('iPad: a downward swipe at the start returns to the foot of the title', await sheet.isVisible() &&
        await sheet.evaluate(el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2))
    }
  } catch (error) {
    check('iPad: the touch opening ran', false, String(error).slice(0, 400))
  } finally { await browser.close() }
}
// Safari lays the board out at each size of the flight instead of scaling it: the painting must stay on it (23 Dec 2026:
// placed in pixels of the landed board, it flew beside the board's left edge).
if (ONLY.includes('book')) {
  const browser = await markInternal(await webkit.launch({ headless: true }))
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1470, height: 816 } })
  await context.addInitScript(() => {
    localStorage.setItem('tinct:new-reader', '1')
    if (location.pathname !== '/reader') return
    const seen = window.__board = []
    const tick = () => {
      const board = document.querySelector('.flybook'), print = board?.querySelector('[data-nr-flight-print]')
      const measure = () => { const b = board.getBoundingClientRect(), p = print.getBoundingClientRect(); seen.push([(p.left - b.left) / b.width, (p.right - b.right) / b.width]) }
      const flights = print ? [board, print].flatMap(el => el.getAnimations()) : []
      if (flights.length && !window.__stepped) {
        // The whole flight in 25 steps, read in one frame: a slow machine draws only a few of its own.
        window.__stepped = flights.length
        const at = flights.map(a => a.currentTime), end = Math.max(...flights.map(a => a.effect.getComputedTiming().endTime))
        for (let i = 0; i <= 24; i++) { flights.forEach(a => { a.currentTime = end * Math.min(i / 24, .999) }); measure() }
        flights.forEach((a, i) => { a.currentTime = at[i] })
      } else if (print) measure()
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const page = await context.newPage()
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort())
  await page.goto(`${origin}/library?sharedReader=1&newReader=1&openingFrame=0`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 60000 })
  await page.waitForTimeout(1500)
  const cover = page.locator('canvas[data-book="phaedrus"]').first()
  await cover.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(900)
  const box = await cover.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(300)
  await page.mouse.down(); await page.mouse.up()
  await page.waitForURL(/\/reader/, { waitUntil: 'commit' }); await page.waitForTimeout(4500)
  const { seen, stepped } = await page.evaluate(() => ({ seen: window.__board, stepped: window.__stepped }))
  // How far the painting's middle strays from the board's, as a share of the board's width.
  const worst = Math.max(0, ...seen.map(([l, r]) => Math.abs(l + r) / 2))
  check('WebKit, Book mode: the painting stays on its board through the whole flight', stepped >= 1 && seen.length >= 25 && worst < .05, JSON.stringify({ stepped, frames: seen.length, worst, first: seen[0], last: seen.at(-1) }))
  await browser.close()
}

server.close()
const failed = results.filter(ok => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed || !results.length ? 1 : 0)

/** Change the window while the flight is on the compositor. The photographed shelf
 * must remain full bleed and its one flying book must stay entirely inside it. */
async function resizeFlight(browser) {
  const view = await browser.newContext({ viewport: { width: 942, height: 729 }, serviceWorkers: 'block' })
  try {
    await view.addInitScript(readerProbe)
    const page = await view.newPage()
    await page.goto(origin + '/library?newReader=1&sharedReader=1&opening=2&book=frankenstein&openingFrame=0')
    await page.waitForSelector('#hero-book canvas[data-painted]')
    await page.evaluate(() => {
      localStorage.setItem('tinct:reader-desktop-layout', '{"frankenstein":"two-page"}')
    })
    await page.locator('#hero-book canvas').first().click()
    await page.waitForURL(/\/reader/, { waitUntil: 'commit' })
    await page.waitForFunction(() => {
      const book = document.querySelector('.flybook')
      // The board is prepared hidden and paused for a paint before takeoff.
      // Freeze the visible flight only after its own startup has released it.
      if (!book || getComputedStyle(book).visibility !== 'visible' ||
          !book.getAnimations().some(a => a.playState === 'running' && a.currentTime > 0)) return false
      window.__flown = document.getElementById('nr-opening').getAnimations({ subtree: true })
      for (const a of window.__flown) { a.pause(); a.currentTime = 480 }
      return true
    })
    for (const [width, height] of [[1440, 850], [942, 729], [1440, 850]]) {
      await page.setViewportSize({ width, height })
      const boxes = await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const box = selector => {
          const r = document.querySelector(selector).getBoundingClientRect()
          return [r.left, r.top, r.right, r.bottom].map(Math.round)
        }
        return [box('#nr-opening'), box('[data-nr-opening-shelf="over"]'), box('.flybook')]
      })
      const full = boxes.slice(0, 2).every(([x,y,r,b]) => x === 0 && y === 0 && r === width && b === height)
      const [x,y,r,b] = boxes[2]
      check(`Book resize to ${width}: one cover on a full shelf`, full && x >= 0 && y >= 0 && r <= width && b <= height && r > x && b > y, JSON.stringify(boxes))
      await page.screenshot({path: path.join(OUT, `resize-${width}.png`)})
    }
    await page.waitForTimeout(600)
    await page.evaluate(() => window.__flown.forEach(a => a.play()))
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null)
    await page.waitForTimeout(1400)
    const rest = await page.evaluate(() => {
      const title = document.querySelector('.nr-front-title')?.getBoundingClientRect()
      const marble = document.querySelector('.pastedown')?.getBoundingClientRect()
      return [title?.left, marble?.right, document.querySelectorAll('.nr-delight-fx').length]
    })
    check('Book resize: one open book, title and endpaper meet at the spine',
      rest[2] === 1 && rest.slice(0,2).every(x => x != null && Math.abs(x - 720) < 1), JSON.stringify(rest))
  } finally { await view.close() }
}

// A missing desk photograph must not leave the old document on top of
// the moving board until the handover. Quota errors are one real path.
async function withoutPhoto(browser, noTransition = false) {
  const view = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  try {
    if (noTransition) await view.addInitScript(() => {
      Object.defineProperty(window, 'PageSwapEvent', { value: undefined, configurable: true })
    })
    await view.addInitScript(() => {
      if (location.pathname !== '/library') return
      const put = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'tinct:desk-shelf' && JSON.parse(value).picture) {
          put.call(this, 'qa-denied-desk', '1')
          throw new DOMException('No space for the picture', 'QuotaExceededError')
        }
        return put.call(this, key, value)
      }
    })
    const page = await view.newPage()
    await page.goto(origin + '/library?newReader=1&sharedReader=1&opening=2&book=frankenstein&openingFrame=0')
    await page.waitForSelector('#hero-book canvas[data-painted]')
    await page.evaluate(() => localStorage.setItem('tinct:reader-desktop-layout', '{"frankenstein":"two-page"}'))
    await page.locator('#hero-book canvas').first().click()
    await page.waitForURL(/\/reader/, { waitUntil: 'commit' })
    if (noTransition) {
      await page.waitForFunction(() => window.__tinctOpeningLast?.t0 != null)
      const held = await page.evaluate(() => ({
        vt: window.__tinctOpeningLast.viewTransition, moved: window.__tinctOpeningLast.moved,
        jacket: !!document.querySelector('[data-nr-opening-card], .flybook'),
      }))
      check('Without photos or a view transition the wait does not show a bare room',
        !held.vt && (held.jacket || held.moved != null), JSON.stringify(held))
      return
    }
    const state = await page.waitForFunction(() => {
      const track = document.querySelector('.flybook')?.getAnimations()[0]
      if (!track || track.currentTime < 40) return false
      return { t: track.currentTime, blocked: !!document.activeViewTransition, transition: window.__tinctOpeningLast?.viewTransition,
        denied: sessionStorage.getItem('qa-denied-desk') === '1', picture: !!document.querySelector('[data-nr-opening-shelf]') }
    }).then(h => h.jsonValue())
    check('Desktop without a shelf picture: the flight is in front before landing',
      state.denied && !state.picture && state.transition && !state.blocked && state.t < 900, JSON.stringify(state))
    await page.setViewportSize({ width: 1660, height: 980 })
    const width = await page.locator('#nr-opening').evaluate(e => e.getBoundingClientRect().width)
    check('Without photos the stage still fills a resized window', width === 1660, String(width))
    await page.screenshot({path: path.join(OUT, 'flight-without-photo.png')})
  } finally { await view.close() }
}

// A photo can fit in storage and still be corrupt, or take longer than the
// lift animation to decode. The paired shelf and card must be ready together.
async function photoDecode(browser, fault) {
  const view = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  try {
    await view.addInitScript(fault => {
      if (location.pathname !== '/reader') return
      if (fault === 'stale') {
        const key = 'tinct:desk-shelf'
        const desk = JSON.parse(sessionStorage.getItem(key) || '{}')
        window.__hadPair = !!(desk.picture && desk.card)
        sessionStorage.setItem(key, JSON.stringify({ ...desk, bookId: 'moby-dick' }))
        return
      }
      const decode = HTMLImageElement.prototype.decode
      HTMLImageElement.prototype.decode = async function () {
        if (this.hasAttribute('data-nr-opening-card')) {
          if (fault === 'slow') {
            // Until the window has changed size (below), however slow the machine; a fixed wait ran out on CI, 26 Dec 2026.
            await new Promise(resolve => { window.__decoded = resolve; setTimeout(resolve, 20000) })
            window.__earlyLift = this.getAnimations().length
          } else {
            this.src = 'data:image/png;base64,AAAA'
            window.__badCard = true
          }
        }
        return decode.call(this)
      }
    }, fault)
    const page = await view.newPage()
    await page.goto(origin + '/library?newReader=1&sharedReader=1&opening=2&book=frankenstein&openingFrame=0')
    await page.waitForSelector('#hero-book canvas[data-painted]')
    await page.evaluate(() => localStorage.setItem('tinct:reader-desktop-layout', '{"frankenstein":"two-page"}'))
    await page.locator('#hero-book canvas').first().click()
    await page.waitForURL(/\/reader/, { waitUntil: 'commit' })
    if (fault === 'stale') {
      await page.waitForFunction(() => window.__tinctOpeningLast?.t0 != null)
      const ignored = await page.evaluate(() => window.__hadPair &&
        !sessionStorage.getItem('tinct:desk-shelf') &&
        !document.querySelector('[data-nr-opening-shelf], [data-nr-opening-card]'))
      check('A photo pair from a different book is discarded before display', ignored)
      return
    }
    if (fault === 'slow') {
      const photo = page.locator('[data-nr-opening-card]')
      const before = await photo.evaluate(e => e.getBoundingClientRect().width)
      await page.setViewportSize({ width: 1440, height: 600 })
      const after = await photo.evaluate(e => e.getBoundingClientRect().width)
      check('The cover tracks its shelf cutout during resize', Math.abs(after - before) < 2, JSON.stringify({before, after}))
      await page.waitForFunction(() => window.__decoded)
      await page.evaluate(() => window.__decoded())
    }
    await page.waitForFunction(() => window.__tinctOpeningLast?.moved != null)
    const state = await page.evaluate(() => ({
      bad: window.__badCard, early: window.__earlyLift,
      shelf: !!document.querySelector('[data-nr-opening-shelf]'),
    }))
    check('Book photo ' + fault + ': complete pair before lift or neither photo',
      fault === 'slow' ? state.early === 0 && state.shelf : state.bad && !state.shelf, JSON.stringify(state))
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null)
  } finally { await view.close() }
}

// Cancel after both pictures have been written. The same shelf must accept another tap immediately.
async function cancelledFlight(browser) {
  const view = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  try {
    await view.addInitScript(readerProbe)
    const page = await view.newPage()
    await page.goto(origin + '/library?newReader=1&sharedReader=1&opening=2&book=frankenstein&openingFrame=0')
    const card = page.locator('#hero-book canvas[data-painted]').first()
    await card.waitFor()
    await page.evaluate(() => {
      localStorage.setItem('tinct:reader-desktop-layout', '{"frankenstein":"two-page"}')
      const styles = () => [...document.head.querySelectorAll('style')].filter(s => s.textContent.includes('@view-transition')).length
      const before = styles()
      window.navigation.addEventListener('navigate', function cancel(event) {
        if (new URL(event.destination.url).pathname !== '/reader') return
        window.navigation.removeEventListener('navigate', cancel)
        const photo = JSON.parse(sessionStorage.getItem('tinct:desk-shelf') || '{}')
        event.preventDefault()
        setTimeout(() => {
          window.__cancelled = { photographed: !!(photo.picture && photo.card), leaked: styles() - before,
            opening: !!sessionStorage.getItem('tinct:opening'), shelf: !!sessionStorage.getItem('tinct:desk-shelf') }
        }, 0)
      })
    })
    await card.click({ noWaitAfter: true })
    const state = await page.waitForFunction(() => window.__cancelled).then(h => h.jsonValue())
    check('Cancelled flight releases its pictures and transition style',
      state.photographed && !state.leaked && !state.opening && !state.shelf, JSON.stringify(state))
    await card.click()
    await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 5000 })
    check('The same book opens on the next tap', true)
  } finally { await view.close() }
}
