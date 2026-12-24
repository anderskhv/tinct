#!/usr/bin/env node
/**
 * The phone's book opening (leather book step 6; docs/design/leather-book-2026-12-11/delight/PROPOSAL.md § 4 and
 * CODER-PROMPT.md "Proof"): the reference `S.phonemorph` ported (delight/phoneView.ts on motion.ts `phoneFrame`) and wired
 * from the library's phone shelf into the phone reader's title page (opening/phoneOpening.ts). Every frame is shown with
 * the manual animation clock (`?animClock=manual`, `window.__tinctAnim.frame('phone', t)`, t in the reference's ms).
 *
 *   1. Pixel parity with the reference (Chromium, 390 × 844, dpr 1): the reference page renders `S.phonemorph` at 24
 *      timestamps; the port (PhoneView, cover.ts) renders the same moments in the same page with the same card, art,
 *      leather and page picture. Both blurred 3 px. Pass: mean |Δ| < 2/255 and no 32 × 32 block above 12/255.
 *   2. The app, iPhone 15 profile, in Chromium and WebKit: tap the library's cover, the reader's opening registers
 *      `phone`; at 24 timestamps the book's box, the board's angle and the page's box are the reference's numbers
 *      (motion.ts phoneFrame, which delight.parity.test.ts holds to the reference at 1e-6); the last frame is the reader
 *      (≤ 3 % of pixels differ at all, ≤ 0.3 % by more than 96 levels); it lands on the title page; no place is written
 *      while it is up; the overlay goes.
 *   3. Reduced motion: a cross-fade (no book).  4. The leather cannot load: no book, the reader directly.
 *   5. Back to the library (phoneReturn.ts): the opening in reverse, `phone-return` frames 3900 → 380 against the same
 *      timeline; its last frame against the library that loads (the shelf's picture, library_2/shelf-picture.js). In
 *      WebKit (no view transition) the shelf behind the book is that picture.  6. Reduced motion: no return motion.
 *
 *   node scripts/check-new-reader-phone-opening.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/phone-opening]
 *     [--engines chromium,webkit] [--no-parity]
 * --base serves the built app (scripts/reader-states/serve.mjs). Contact sheets and diffs go to --out.
 */
import { chromium, webkit, devices } from '@playwright/test'
import { buildSync } from 'esbuild'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const APP = path.resolve(HERE, '..')
const DESIGN = path.resolve(APP, '../docs/design/leather-book-2026-12-11')
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/$/, '')
const OUT = path.resolve(option('--out', 'artifacts/new-reader/phone-opening'))
const ENGINES = option('--engines', 'chromium,webkit').split(',')
fs.mkdirSync(OUT, { recursive: true })
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }
const DUR = 3900
const TIMES = Array.from({ length: 24 }, (_, i) => Math.round((DUR * i) / 23))
const APP_TIMES = Array.from({ length: 24 }, (_, i) => Math.round(520 + ((DUR - 520) * i) / 23))
const launch = engine => (engine === 'webkit' ? webkit : chromium).launch({ headless: true })

// The port, bundled for a page: PhoneView, its styles, the cover and the marble, and the motion for the numbers.
const MINE = buildSync({
  stdin: { contents: `export { PhoneView, PHONE_CSS } from './delight/phoneView'\nexport { drawCover, endpaperURL } from './delight/cover'\nexport { phoneFrame, phoneBookRect } from './delight/motion'`, resolveDir: path.join(APP, 'src/lab/newReader'), loader: 'ts' },
  bundle: true, format: 'iife', globalName: '__mine', write: false, target: 'es2019',
}).outputFiles[0].text
const motion = await import(`data:text/javascript;base64,${Buffer.from(buildSync({ entryPoints: [path.join(APP, 'src/lab/newReader/delight/motion.ts')], bundle: true, format: 'esm', write: false }).outputFiles[0].text).toString('base64')}`)

/** Mean |Δ| and the worst 32 × 32 block (0–255), both pictures blurred 3 px, in a blank page's canvas. */
async function diff(browser, a, b, out) {
  const page = await browser.newPage()
  const r = await page.evaluate(async ([a, b, wantOut]) => {
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
    const [ia, ib] = await Promise.all([load(a), load(b)])
    const w = ia.width, h = ia.height
    const px = img => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'); x.filter = 'blur(3px)'; x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data }
    const da = px(ia), db = px(ib)
    const d = new Float32Array(w * h)
    let sum = 0
    for (let i = 0, j = 0; i < da.length; i += 4, j++) { d[j] = (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])) / 3; sum += d[j] }
    let worst = 0
    for (let by = 0; by < h; by += 32) for (let bx = 0; bx < w; bx += 32) {
      let s = 0, n = 0
      for (let y = by; y < Math.min(h, by + 32); y++) for (let x = bx; x < Math.min(w, bx + 32); x++) { s += d[y * w + x]; n++ }
      worst = Math.max(worst, s / n)
    }
    let image = null
    if (wantOut) {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), im = x.createImageData(w, h)
      for (let j = 0; j < d.length; j++) { const v = Math.min(255, d[j] * 8); im.data[j * 4] = v; im.data[j * 4 + 1] = v; im.data[j * 4 + 2] = v; im.data[j * 4 + 3] = 255 }
      x.putImageData(im, 0, 0); image = c.toDataURL('image/png')
    }
    return { mean: sum / (w * h), worst, image }
  }, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`, !!out])
  await page.close()
  if (out && r.image) fs.writeFileSync(out, Buffer.from(r.image.split(',')[1], 'base64'))
  return { mean: r.mean, worst: r.worst }
}

/** A contact sheet: rows of pictures, each scaled to `w` px wide, labelled. */
async function sheet(browser, rows, file, w = 130) {
  const page = await browser.newPage()
  // Full-resolution return frames can exceed Chromium's 100 MiB DevTools
  // message limit when encoded together. Draw one small batch at a time.
  const cols = Math.max(...rows.map(row => row.pics.length))
  const batch = 4
  for (const [k, row] of rows.entries()) {
    for (let start = 0; start < row.pics.length; start += batch) {
      const pics = row.pics.slice(start, start + batch).map(p => `data:image/png;base64,${p.toString('base64')}`)
      await page.evaluate(async ({ pics, label, times, k, start, w, cols, count }) => {
        const imgs = await Promise.all(pics.map(async src => {
          const image = new Image()
          image.src = src
          await image.decode()
          return image
        }))
        const lab = 18
        let canvas = document.querySelector('canvas')
        if (!canvas) {
          canvas = document.body.appendChild(document.createElement('canvas'))
          canvas.width = 110 + cols * (w + 4)
          canvas.height = count * (Math.round(w * imgs[0].height / imgs[0].width) + lab + 6) + lab
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          ctx.fillStyle = '#222'
          ctx.font = '12px sans-serif'
          times?.forEach((t, i) => ctx.fillText(`${t} ms`, 110 + i * (w + 4), 13))
        }
        const ctx = canvas.getContext('2d')
        const h = (canvas.height - lab) / count - lab - 6
        const y = lab + k * (h + lab + 6)
        if (!start) ctx.fillText(label, 4, y + h / 2)
        imgs.forEach((im, i) => ctx.drawImage(im, 110 + (start + i) * (w + 4), y, w, h))
      }, { pics, label: row.label, times: row.times, k, start, w, cols, count: rows.length })
    }
  }
  const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))
  await page.close()
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'))
}

// ── 1. Parity with the reference ─────────────────────────────────────────────────────────────────────────────────────
function serveDesign() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css', '.woff2': 'font/woff2' }
  const server = http.createServer((req, res) => {
    const file = path.join(DESIGN, decodeURIComponent((req.url || '/').split('?')[0]))
    if (!file.startsWith(DESIGN) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file))
  })
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ origin: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })))
}

async function parity() {
  const { origin, close } = await serveDesign()
  const browser = await chromium.launch({ headless: true })
  const shots = { ref: [], mine: [] }
  for (const who of ['ref', 'mine']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort())
    page.on('pageerror', e => console.log(who, 'page error', e.message))
    await page.goto(`${origin}/delight/index.html?clean=1&phone=1&nolabel=1&covers=inset`)
    await page.waitForSelector('body[data-delight="1"]', { timeout: 30000 })
    await page.evaluate(() => window.study.setup('phonemorph', 'after'))
    // The reference's demo pointer is no part of the app (the finger is real there): hidden in both.
    await page.addStyleTag({ content: '.fake-cursor { display: none !important }' })
    if (who === 'mine') {
      await page.addScriptTag({ content: MINE })
      await page.evaluate(async () => {
        const M = window.__mine
        const ref = document.querySelector('.pho')
        const lib = document.querySelector('.lib'), card = lib.querySelectorAll('canvas')[2]
        const img = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src })
        const [art, leather] = await Promise.all([img('/delight/library/romeo-and-juliet.png'), img('/handoff/leather-grain.webp')])
        const covers = (await (await fetch('/plate/covers.json')).json()).covers
        const map = (await (await fetch('/plate/cover-map.json')).json()).books
        const c = covers.find(c => c.id === (map['romeo-and-juliet'] || 'forest'))
        const top = document.getElementById('cover').value.split(',')[0]
        const A = { x: 20.2 + 2 * 116.1, y: 594.9, w: 106.25, h: 159.4 }, R = M.phoneBookRect(A, innerWidth, innerHeight)
        const st = document.createElement('style'); st.textContent = M.PHONE_CSS; document.head.append(st)
        // The board's back is the reference's own picture here: the app's marble is paler and printed since 18 Dec 2026
        // (owner feedback: "Lets go paler, printed"), and this is the motion's parity, not the marble's.
        const endpaper = getComputedStyle(ref.querySelector('.board .b')).backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1] ?? M.endpaperURL(R.w, R.h, top)
        const v = new M.PhoneView({ A, W: innerWidth, H: innerHeight, leatherBottom: c.bottom, endpaper, card,
          paintCover: (x, w, h, unit) => M.drawCover(x, w, h, { art, colours: { top: c.top, bottom: c.bottom }, leather, unit }),
          shelf: (filter, opacity) => { lib.style.filter = filter; lib.style.opacity = String(opacity) },
          patch: shown => { v.inner.querySelector('.patch').style.display = shown ? '' : 'none' } })
        // The page inside: the reference's own picture of today's title page (the app's is the reader itself).
        for (const n of ref.querySelector('.sheet .in').children) v.inner.append(n.cloneNode(true))
        ref.replaceWith(v.root)
        window.__frame = t => v.frame(t)
      })
    }
    for (const t of TIMES) {
      await page.evaluate(t => (window.__frame ?? (t => window.study.frame(t)))(t), t)
      await page.waitForTimeout(60)
      shots[who].push(await page.screenshot())
    }
    await page.close()
  }
  let worstMean = 0, worstBlock = 0
  const report = []
  for (let i = 0; i < TIMES.length; i++) {
    const d = await diff(browser, shots.ref[i], shots.mine[i], path.join(OUT, `parity-diff-${String(TIMES[i]).padStart(4, '0')}.png`))
    report.push({ t: TIMES[i], mean: +d.mean.toFixed(3), worst: +d.worst.toFixed(3) })
    worstMean = Math.max(worstMean, d.mean); worstBlock = Math.max(worstBlock, d.worst)
  }
  fs.writeFileSync(path.join(OUT, 'parity.json'), JSON.stringify(report, null, 1))
  await sheet(browser, [{ label: 'reference', pics: shots.ref, times: TIMES }, { label: 'port', pics: shots.mine }], path.join(OUT, 'parity-sheet.png'), 120)
  check('parity with the reference S.phonemorph, 24 frames, blurred 3 px: mean < 2/255, no 32 × 32 block > 12/255', worstMean < 2 && worstBlock <= 12,
    `worst mean ${worstMean.toFixed(3)}, worst block ${worstBlock.toFixed(3)}`)
  await browser.close(); close()
  return { ref: shots.ref }
}

// ── 2–4. The app ─────────────────────────────────────────────────────────────────────────────────────────────────────
const IPHONE = devices['iPhone 15']
async function open(browser, engine, { reduced = false, failLeather = false, fromRow = false } = {}) {
  const context = await browser.newContext({
    viewport: IPHONE.viewport, screen: IPHONE.screen, deviceScaleFactor: IPHONE.deviceScaleFactor, isMobile: engine !== 'firefox', hasTouch: true, userAgent: IPHONE.userAgent,
    serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC', reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  // Zero AI spend: nothing reaches an API.
  await context.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  if (failLeather) await context.route('**/lab/delight/leather-grain.webp', r => r.fulfill({ status: 404, body: '' }))
  await context.addInitScript(() => {
    try {
      if (location.pathname === '/library' && !sessionStorage.getItem('check-phone-opening')) { sessionStorage.setItem('check-phone-opening', '1'); localStorage.setItem('tinct:new-reader', '1') }
      // The reader's frames are the check's to show (delight/clock.ts): the query goes on before any script reads it.
      if (location.pathname === '/reader' && !/animClock=/.test(location.search)) history.replaceState(history.state, '', `${location.pathname}${location.search}${location.search ? '&' : '?'}animClock=manual${location.hash}`)
    } catch { /* storage is optional */ }
  })
  const page = await context.newPage()
  const errors = []
  // WebKit reports the library's own warm-up fetches, cut off by the navigation to the reader, as access-control errors.
  page.on('pageerror', e => { if (!/due to access control checks/.test(e.message)) errors.push(e.message) })
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort())
  await page.goto(`${BASE}/library?sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(800)
  const source = fromRow ? page.locator('#shelves .book-row[aria-label="Featured"] canvas[data-book]').nth(4) : page.locator('#hero-book canvas').first()
  if (fromRow) {
    await source.evaluate(c => c.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }))
    await page.waitForFunction(() => document.querySelector('#shelves .book-row').scrollLeft > 0 && scrollY > 0, null, { timeout: 5000 })
  }
  if (!failLeather) {
    await source.and(page.locator('[data-painted]')).waitFor({ state: 'visible', timeout: 5000 })
    check(`${engine}: the ${fromRow ? 'shelf card' : 'hero'} is bound before the tap`, await source.getAttribute('data-leather') === '1')
  }
  const card = await source.evaluate(c => { const b = c.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
  await page.touchscreen.tap(card.x + card.w / 2, card.y + card.h / 2)
  await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 20000 })
  return { context, page, card, errors }
}
const placeOf = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.frankenstein ?? null } catch { return null } })
const traceOf = page => page.evaluate(() => ({ ...(window.__tinctOpeningLast || {}), control: undefined }))
const visible = (page, selector) => page.evaluate(sel => [...document.querySelectorAll(sel)].some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight }), selector)

async function appRun(engine) {
  const browser = await launch(engine)
  const shots = []
  const returnShots = []
  try {
    const { context, page, card, errors } = await open(browser, engine)
    await page.waitForFunction(() => window.__tinctOpeningLast && (window.__tinctOpeningLast.ready != null || window.__tinctOpeningLast.end != null), null, { timeout: 60000 })
    const trace = await traceOf(page)
    check(`${engine}: the phone opening runs (the book lifts, not settled)`, trace.view === 'page' && trace.mode === 'cover' && !trace.settled && trace.end == null, JSON.stringify(trace))
    check(`${engine}: it registers with the manual clock as 'phone'`, await page.evaluate(() => window.__tinctAnim?.dur('phone') === 3900))
    const placeDuring = await placeOf(page)
    const openingBackdrop = await page.evaluate(() => { const room = document.querySelector('#nr-opening > div'); return room?.firstElementChild?.tagName ?? null })
    const { W, H } = await page.evaluate(() => ({ W: innerWidth, H: innerHeight }))
    let worst = 0, where = ''
    for (const t of APP_TIMES) {
      await page.evaluate(t => window.__tinctAnim.frame('phone', t), t)
      const got = await page.evaluate(() => {
        const s = n => document.querySelector(`#nr-opening .pho ${n}`)?.style
        const n = v => parseFloat(v)
        const bk = s('.bk'), sheet = s('.sheet'), board = s('.board')
        return { box: { x: n(bk.left), y: n(bk.top), w: n(bk.width), h: n(bk.height) }, ang: n(/rotateY\(([-\d.e]+)deg\)/.exec(board.transform)?.[1]), sheetShown: sheet.display !== 'none',
          sheet: { x: n(sheet.left), y: n(sheet.top), w: n(sheet.width), h: n(sheet.height) } }
      })
      const f = motion.phoneFrame(t, card, W, H)
      const d = Math.max(...['x', 'y', 'w', 'h'].map(k => Math.abs(got.box[k] - f.box[k])), Math.abs(got.ang - f.ang),
        f.sheetShown ? Math.max(...['x', 'y', 'w', 'h'].map(k => Math.abs(got.sheet[k] - f.sheet[k]))) : 0, got.sheetShown === f.sheetShown ? 0 : 1e9)
      if (d > worst) { worst = d; where = `@${t}: ${JSON.stringify(got)}` }
      await page.waitForTimeout(40)
      shots.push(await page.screenshot())
    }
    check(`${engine}: the book's box, the board's angle and the page's box are the reference's at 24 moments (from the card ${JSON.stringify(card)})`, worst < 1e-3, `worst ${worst.toExponential(2)} ${worst > 1e-3 ? where : ''}`)
    // The last frame is the reader.
    await page.evaluate(() => window.__tinctAnim.frame('phone', 3900))
    await page.waitForTimeout(150)
    const last = await page.screenshot()
    fs.writeFileSync(path.join(OUT, `${engine}-last-frame.png`), last)
    // Under the manual clock the overlay waits for the check: a key finishes it (the opening's own interruption; a tap
    // would land on the view transition's pseudo-elements in Chromium, not on the overlay).
    await page.keyboard.press('Shift')
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 10000 }).catch(() => {})
    await page.waitForTimeout(300)
    const landed = await page.screenshot()
    fs.writeFileSync(path.join(OUT, `${engine}-landed.png`), landed)
    const levels = await page.evaluate(async ([a, b]) => {
      const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src })
      const [ia, ib] = await Promise.all([load(a), load(b)])
      const px = im => { const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }), x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data }
      const pa = px(ia), pb = px(ib); let n16 = 0, n96 = 0
      for (let i = 0; i < pa.length; i += 4) { const d = Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])); if (d > 16) n16++; if (d > 96) n96++ }
      return [n16 / (pa.length / 4), n96 / (pa.length / 4)]
    }, [`data:image/png;base64,${last.toString('base64')}`, `data:image/png;base64,${landed.toString('base64')}`])
    check(`${engine}: the last frame is the reader (≤ 3 % of pixels differ at all, ≤ 0.3 % by more than 96 levels)`, levels[0] <= 0.03 && levels[1] <= 0.003, levels.map(v => `${(v * 100).toFixed(2)} %`).join(' / '))
    check(`${engine}: the overlay has gone`, !(await page.evaluate(() => !!document.getElementById('nr-opening') || document.documentElement.hasAttribute('data-nr-book-opening'))))
    check(`${engine}: it lands on the title page`, await visible(page, '[data-testid="nr-title-page"]'))
    check(`${engine}: no place written while the opening was up`, placeDuring === null, JSON.stringify(placeDuring))
    check(`${engine}: no page errors`, errors.length === 0, errors.join(' | ').slice(0, 300))
    if (!trace.viewTransition) check(`${engine}: without a view transition the shelf behind the book is the library's own picture (shelf-picture.js), not the paper`, openingBackdrop === 'IMG', openingBackdrop)

    // 5. Back to the library: the opening in reverse (3900 → 380 ms), then the library.
    await page.locator('[data-testid="nr-title-back"]').first().tap()
    await page.waitForFunction(() => window.__tinctAnim?.dur('phone-return') === 3900, null, { timeout: 20000 })
    let back = 0, at = ''
    for (const t of [...APP_TIMES].reverse().concat([450, 380])) {
      await page.evaluate(t => window.__tinctAnim.frame('phone-return', t), t)
      const got = await page.evaluate(() => {
        const s = n => document.querySelector(`#nr-phone-return .pho ${n}`)?.style
        const n = v => parseFloat(v)
        const bk = s('.bk'), board = s('.board'), root = document.querySelector('#nr-phone-return .pho')
        return { shown: root.style.display !== 'none', box: { x: n(bk.left), y: n(bk.top), w: n(bk.width), h: n(bk.height) }, ang: n(/rotateY\(([-\d.e]+)deg\)/.exec(board.transform)?.[1]) }
      })
      const f = motion.phoneFrame(t, card, W, H)
      const d = !f.shown ? (got.shown ? 1e9 : 0) : Math.max(...['x', 'y', 'w', 'h'].map(k => Math.abs(got.box[k] - f.box[k])), Math.abs(got.ang - f.ang))
      if (d > back) { back = d; at = `@${t}: ${JSON.stringify(got)}` }
      await page.waitForTimeout(40)
      returnShots.push(await page.screenshot())
    }
    check(`${engine}: back to the library, the book's box and the board's angle are the opening's in reverse at 26 moments`, back < 1e-3, `worst ${back.toExponential(2)} ${back > 1e-3 ? at : ''}`)
    const backLast = returnShots[returnShots.length - 1]
    await page.evaluate(() => window.__tinctPhoneReturnGo())
    await page.waitForURL(/\/library/, { timeout: 20000 })
    await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1200)
    const library = await page.screenshot()
    fs.writeFileSync(path.join(OUT, `${engine}-return-last-frame.png`), backLast)
    fs.writeFileSync(path.join(OUT, `${engine}-return-library.png`), library)
    const seam = await diff(browser, backLast, library, path.join(OUT, `${engine}-return-seam-diff.png`))
    // The picture is drawn from the page's parts (shelf-picture.js), not taken by the browser: its scene has moved on, the
    // page's dots and shadows are not in it. A gross failure (another layout, another book, no shelf) is well above this.
    check(`${engine}: the return ends on the shelf the library then shows (its picture against the library, blurred 3 px: mean < 12/255)`, seam.mean < 12, `mean ${seam.mean.toFixed(2)}, worst block ${seam.worst.toFixed(1)}`)
    await context.close()
  } catch (error) {
    check(`${engine}: ran`, false, String(error).slice(0, 400))
  }
  // 3. Reduced motion: a cross-fade, no book.
  try {
    const { context, page } = await open(browser, engine, { reduced: true })
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 60000 })
    const trace = await traceOf(page)
    check(`${engine}: reduced motion is a cross-fade (no book)`, trace.mode === 'fade' && !(await page.evaluate(() => !!document.querySelector('.pho'))), JSON.stringify(trace))
    await context.close()
  } catch (error) { check(`${engine}: reduced motion ran`, false, String(error).slice(0, 300)) }
  // 4. The leather cannot load: the reader directly.
  try {
    const { context, page } = await open(browser, engine, { failLeather: true })
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 60000 })
    const trace = await traceOf(page)
    await page.waitForTimeout(400)
    check(`${engine}: when the leather cannot load, no book: the reader appears`, trace.mode === 'settle' && !(await page.evaluate(() => !!document.getElementById('nr-opening'))) && await visible(page, '[data-testid="nr-title-page"]'), JSON.stringify(trace))
    await context.close()
  } catch (error) { check(`${engine}: a missing leather ran`, false, String(error).slice(0, 300)) }
  // 6. Reduced motion: no return motion, the library directly.
  try {
    const { context, page } = await open(browser, engine, { reduced: true })
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 60000 })
    await page.waitForTimeout(600)
    await page.locator('[data-testid="nr-title-back"]').first().tap()
    await page.waitForURL(/\/library/, { timeout: 20000 })
    check(`${engine}: reduced motion leaves for the library with no return motion`, true)
    // A book opened in library search returns to its results, without reopening the keyboard.
    await page.locator('#search-toggle').tap()
    await page.locator('#search-input').fill('Moby')
    await page.locator('#search-results').getByRole('button', { name: /Open Moby/i }).first().tap()
    await page.waitForURL(/\/reader/, { timeout: 20000 })
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 60000 })
    await page.locator('[data-testid="nr-title-back"]').first().tap()
    await page.waitForURL(/\/library/, { timeout: 20000 })
    await page.locator('#search-results').getByRole('button', { name: /Open Moby/i }).first().waitFor({ state: 'visible', timeout: 10000 })
    check(`${engine}: search returns to Moby without focusing the field or retaining the handoff`, await page.evaluate(() => {
      const field = document.getElementById('search-input')
      return field.value === 'Moby' && field !== document.activeElement && !sessionStorage.getItem('tinct:library-search-return')
    }))
    await page.keyboard.press('Escape')
    check(`${engine}: dismissing search clears the query`, await page.locator('#search-panel').isHidden() && await page.locator('#search-input').inputValue() === '')
    await context.close()
  } catch (error) { check(`${engine}: reduced motion return ran`, false, String(error).slice(0, 300)) }
  // A correct reverse animation alone can hide a jump when the live shelf replaces its picture.
  try {
    const { context, page, card } = await open(browser, engine, { reduced: true, fromRow: true })
    await page.waitForFunction(() => window.__tinctOpeningLast?.end != null, null, { timeout: 60000 })
    await page.locator('[data-testid="nr-title-back"]').first().tap()
    await page.waitForURL(/\/library/, { timeout: 20000 })
    await page.waitForFunction(() => document.documentElement.matches('.library-ready:not(.restoring-row)'))
    await page.waitForTimeout(800)
    const after = await page.locator('#shelves .book-row[aria-label="Featured"] canvas[data-book]').nth(4).boundingBox()
    check(`${engine}: the live shelf restores both axes after a row opening`, after && Math.abs(after.x - card.x) < 2 && Math.abs(after.y - card.y) < 2, JSON.stringify({ card, after }))
    await context.close()
  } catch (error) { check(`${engine}: shelf return ran`, false, String(error).slice(0, 300)) }
  await browser.close()
  return { shots, returnShots }
}

const ref = args.includes('--no-parity') ? null : await parity()
const rows = []
const returnRows = []
for (const engine of ENGINES) {
  const { shots, returnShots } = await appRun(engine)
  if (shots.length) rows.push({ label: `app ${engine}`, pics: shots, times: APP_TIMES })
  if (returnShots.length) returnRows.push({ label: `return ${engine}`, pics: returnShots, times: [...APP_TIMES].reverse().concat([450, 380]) })
}
if (rows.length) {
  const browser = await chromium.launch({ headless: true })
  await sheet(browser, rows, path.join(OUT, 'app-sheet.png'), 110)
  if (returnRows.length) await sheet(browser, returnRows, path.join(OUT, 'return-sheet.png'), 110)
  // The reference at the app's moments, above the app (its page is the mock-up's; the app's is the reader's own).
  if (ref) {
    const { origin, close } = await serveDesign()
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
    await page.goto(`${origin}/delight/index.html?clean=1&phone=1&nolabel=1&covers=inset`)
    await page.waitForSelector('body[data-delight="1"]', { timeout: 30000 })
    await page.evaluate(() => window.study.setup('phonemorph', 'after'))
    await page.addStyleTag({ content: '.fake-cursor { display: none !important }' })
    const refShots = []
    for (const t of APP_TIMES) { await page.evaluate(t => window.study.frame(t), t); await page.waitForTimeout(40); refShots.push(await page.screenshot()) }
    await sheet(browser, [{ label: 'reference', pics: refShots, times: APP_TIMES }, ...rows.map(r => ({ ...r, times: undefined }))], path.join(OUT, 'app-vs-reference-sheet.png'), 110)
    close()
  }
  await browser.close()
}
const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
