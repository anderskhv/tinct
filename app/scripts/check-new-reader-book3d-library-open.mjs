#!/usr/bin/env node
/**
 * A book opened from the library into the 3D book, and left again (Anders, 2 Jan 2027: "one smooth continuous motion...
 * no surprise frames. no lagging"; opening (a): the library fades to the book's table while the book holds still at its
 * cover, then it is leant in to and opens; leaving goes straight to the library, no closing motion, his rule of 30 Dec).
 *
 * Every frame is seen. The page's clocks and animations are stepped, 16.7 ms at a time (a frame of a screen that misses
 * none), and after each step the page says where everything is and a picture of the window is taken. Software WebGL
 * draws a frame in seconds; stepped, that costs time and changes nothing seen.
 *
 * Opening, in each frame from the press to half a second after the book lies open:
 *  1. the press is answered within 6 frames (100 ms);
 *  2. nothing of the flat opening is anywhere: no book flown over the library, and in the reader no flown book, no shelf
 *     picture, no plate (`#nr-opening`, `.flybook`, `[data-nr-opening-shelf]`), and no flat page seen that the 3D book
 *     has not taken;
 *  3. the library's light goes down from the press on and only goes down; the reader is not seen before its book lies
 *     shut with its painting on the cover's painting, every side within 2 px, and is seen within 12 frames (200 ms) of
 *     the 3D book having the page (no wait is made: 2 frames to draw it, 3 for the library to look, a 40 ms poll);
 *  4. the library gives way in one fade that only rises, the book still meanwhile; then the book comes nearer without a
 *     step back and only opens, no corner of its page stepping more than 4 % of the window in a frame;
 *  5. in the pictures: no frame differs from the one before in more than 20 % of the window (a cut, a second book, a
 *     flash; the swinging cover over two printed pages changes 13 % at its fastest, the cut this replaces changed 96 %),
 *     no frame is blank, the open pages carry ink, and the frame it lands in is the frame it stays in.
 * Leaving (browser Back, stepped; the reader's Library button, as the clock goes): no frame of the book closing, the frame
 * only fades and is gone within 15 frames, the library answers a press again, and the book reopens at the place it was
 * left at.
 * Chromium and WebKit at 1440 wide, a short book with no place and then with one (`--engine chromium|webkit` runs one);
 * in Chromium also a narrow window (1000 wide), dark, a long book; the library's featured book (a plain cover, no
 * leather round it); and the Scroll layout: the scroll's own opening, never
 * a 3D book. With reduced motion the book opens with no animation; where the 3D book is not shown the flat opening is
 * handed over as before.
 *
 *   node scripts/check-new-reader-book3d-library-open.mjs --base http://127.0.0.1:3210 [--engine webkit] [--sheets DIR]
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'

const arg = name => { const at = process.argv.indexOf(`--${name}`); return at > 0 ? process.argv[at + 1] : null }
const BASE = arg('base') ?? 'http://127.0.0.1:3210', ONLY = arg('engine'), SHEETS = arg('sheets'), QUICK = process.argv.includes('--quick')
const ON = 'sharedReader=1&newReader=1&book3d=1', FRAME = 1000 / 60
let failed = 0
const numbers = {}

/**
 * The page's time, in every frame of it: as the clock goes, or held and stepped. Timers ring when their stepped time has
 * come, animation frames are told the stepped time, and the browser's animations and transitions are held and moved on
 * with it.
 */
const CLOCK = () => {
  const real = performance.now.bind(performance), date0 = Date.now() - real()
  const c = window.__clk = { stepped: false, now: 0, off: 0, long: [] }
  const now = () => c.stepped ? c.now : real() - c.off
  performance.now = now
  Date.now = () => Math.round(date0 + now())
  const timers = new Map(), set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window)
  let ids = 1 << 28
  const ring = id => { const it = timers.get(id); if (!it) return; if (it.every === null) timers.delete(id); else { it.due = now() + it.every; arm(id) } try { it.then(...it.rest) } catch (error) { console.error(error) } }
  const arm = id => { const it = timers.get(id); if (it && !c.stepped) it.real = set(() => ring(id), Math.max(0, it.due - now())) }
  const later = every => (then, ms = 0, ...rest) => { if (typeof then !== 'function') return 0; const id = ids++; timers.set(id, { then, rest, due: now() + Number(ms || 0), every: every ? Math.max(4, Number(ms || 0)) : null, real: 0 }); arm(id); return id }
  const drop = id => { const it = timers.get(id); if (it) { clear(it.real); timers.delete(id) } else clear(id) }
  window.setTimeout = later(false); window.setInterval = later(true); window.clearTimeout = drop; window.clearInterval = drop
  const request = window.requestAnimationFrame.bind(window)
  c.request = request
  // Stepped, a frame is drawn for each step and no other: what asks for one waits for the next step.
  const cancel = window.cancelAnimationFrame.bind(window)
  let waiting = new Map(), asks = 1 << 28
  window.requestAnimationFrame = callback => { if (!c.stepped) return request(() => callback(now())); const id = asks++; waiting.set(id, callback); return id }
  window.cancelAnimationFrame = id => { if (!waiting.delete(id)) cancel(id) }
  const draw = () => { const run = waiting; waiting = new Map(); for (const callback of run.values()) { try { callback(now()) } catch (error) { console.error(error) } } }
  const held = new Set()
  const hold = () => { for (const a of document.getAnimations()) if (!held.has(a) && a.playState !== 'finished' && a.playState !== 'idle') { try { a.pause(); held.add(a) } catch { /* gone */ } } }
  const watch = () => { if (c.stepped) { hold(); request(watch) } }
  c.hold = () => { if (c.stepped) return; c.now = now(); c.stepped = true; for (const it of timers.values()) clear(it.real); watch() }
  c.step = ms => {
    hold()
    c.now += ms
    for (const a of held) {
      try {
        const to = Number(a.currentTime ?? 0) + ms, end = a.effect?.getComputedTiming().endTime
        if (Number.isFinite(end) && to >= end) { a.finish(); held.delete(a) } else a.currentTime = to
      } catch { held.delete(a) }
    }
    for (const [id, it] of [...timers].sort((a, b) => a[1].due - b[1].due)) if (it.due <= c.now && timers.has(id)) ring(id)
    return new Promise(done => request(() => { draw(); request(() => done()) }))
  }
  c.free = () => { if (!c.stepped) return; c.off = real() - c.now; c.stepped = false; const run = waiting; waiting = new Map(); for (const callback of run.values()) request(() => callback(now())); for (const a of held) { try { a.play() } catch { /* gone */ } } held.clear(); for (const id of timers.keys()) arm(id) }
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) c.long.push(Math.round(e.duration)) }).observe({ type: 'longtask', buffered: true }) } catch { /* WebKit does not tell */ }
  // A reader that starts in a frame of a stepped library is stepped from its first line.
  try { if (parent !== window && parent.__clk?.stepped) c.hold() } catch { /* another origin */ }
}

/** Where everything is, now: the library's cover and frame, and the reader inside it (or this page, when it is the reader). */
const SEEN = book => {
  const frame = document.querySelector('[data-tinct-reader]')
  const cover = window.__cover ?? document.querySelector(`#shelves canvas[data-book="${book}"]`)
  const r = cover?.isConnected ? cover.getBoundingClientRect() : null
  const inside = frame ? frame.contentWindow : document.querySelector('.lab') ? window : null
  const doc = inside?.document, lab = doc?.querySelector('.lab'), b3 = inside?.__book3d, stage = b3?.stage
  const shown = e => { if (!e) return false; const s = inside.getComputedStyle(e), box = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > .01 && box.width > 2 && box.height > 2 }
  let page = null, board = null
  try { if (stage) { page = [stage.seenAt(1, 0, 0), stage.seenAt(1, 1, 0), stage.seenAt(1, 1, 1), stage.seenAt(1, 0, 1)].map(p => [p[0], p[1]]) } } catch { page = null }
  try { if (stage?.shut && window.__wantBoard) { const at = stage.shutAt(); board = { left: Math.min(at[0][0], at[3][0]), right: Math.max(at[1][0], at[2][0]), top: Math.min(at[0][1], at[1][1]), bottom: Math.max(at[2][1], at[3][1]) } } } catch { board = null }
  // The painting on a cover `w` by `h` (delight/cover.ts coverFace; the library's leather covers and the 3D book's board).
  const faceOf = (box, aw) => { const w = box.right - box.left, h = box.bottom - box.top, gx = Math.max(4, w * .045), m = Math.max(6, Math.min(w, h) * .085); let ph = h - m * 2.25, pw = ph * aw; if (pw > w - gx - 2 * m) { pw = w - gx - 2 * m; ph = pw / aw } const left = box.left + gx + (w - gx - pw) / 2, top = box.top + (h - ph) / 2 - m * .14; return { left, top, right: left + pw, bottom: top + ph } }
  const shelfFace = r ? cover.dataset.leather === '1' ? faceOf(r, r.width / r.height) : { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null
  const veil = document.querySelector('[data-tinct-reader-dim]')
  return {
    face: shelfFace, bookFace: board && shelfFace ? faceOf(board, (shelfFace.right - shelfFace.left) / (shelfFace.bottom - shelfFace.top)) : null,
    dim: veil ? Number(getComputedStyle(veil).opacity) : 0,
    cover: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null,
    flight: !!document.querySelector('.nr-opening'),
    frame: !!frame, opacity: frame ? Number(getComputedStyle(frame).opacity) : inside ? 1 : 0,
    open: document.documentElement.classList.contains('reader-open'),
    host3d: !!window.__tinctReaderFrame?.book3d,
    ready: lab?.dataset.readerReady === 'true',
    flat: doc ? ['#nr-opening', '.flybook', '[data-nr-opening-shelf]'].filter(q => [...doc.querySelectorAll(q)].some(shown)) : [],
    wants3d: doc?.documentElement ? doc.documentElement.dataset.book3d !== undefined : false,
    took: lab ? lab.dataset.nrB3 !== undefined : false,
    stills: doc ? doc.querySelectorAll('.nr-b3-still').length : 0,
    stage: stage ? { light: stage.lightProgress, shut: !!stage.shut, still: !!stage.still, frames: stage.frames } : null,
    page, board,
    place: lab?.dataset.place ?? null,
    bookId: lab?.dataset.bookId ?? null,
    title: !!doc?.querySelector('.nr-front.is-landing'),
  }
}

const sleep = ms => new Promise(done => setTimeout(done, ms))

for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  if (ONLY && ONLY !== name) continue
  const check = (what, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}${detail === '' ? '' : ` — ${detail}`}`) }
  const browser = await markInternal(await engine.launch({ headless: true, args: name === 'chromium' ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [] }))
  // Pictures are weighed in a page of their own: grey, 480 wide.
  const bench = await (await browser.newContext()).newPage()
  const grey = async (png, width) => bench.evaluate(async ({ data, width }) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    const w = 480, h = Math.round(bitmap.height * w / bitmap.width), canvas = new OffscreenCanvas(w, h), ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(bitmap, 0, 0, w, h)
    const px = ctx.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h)
    for (let i = 0, j = 0; j < out.length; i += 4, j++) out[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8
    // (kept small: a strip of whole pictures is more than a page may hold)
    const small = canvas.transferToImageBitmap(); bitmap.close()
    ;(window.__shots ??= []).push({ grey: out, w, h, k: w / width, bitmap: small })
    return window.__shots.length - 1
  }, { data: png.toString('base64'), width })
  /** Two pictures: the share of the window (or of `box`, in window px) that differs by more than `by` levels, and the mean difference. */
  const differ = (a, b, by = 40, box = null) => bench.evaluate(({ a, b, by, box }) => {
    const A = window.__shots[a], B = window.__shots[b]
    const x0 = box ? Math.max(0, Math.floor(box.left * A.k)) : 0, x1 = box ? Math.min(A.w, Math.ceil(box.right * A.k)) : A.w, y0 = box ? Math.max(0, Math.floor(box.top * A.k)) : 0, y1 = box ? Math.min(A.h, Math.ceil(box.bottom * A.k)) : A.h
    let n = 0, sum = 0, all = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const d = Math.abs(A.grey[y * A.w + x] - B.grey[y * A.w + x]); if (d > by) n++; sum += d; all++ }
    return all ? { share: n / all, mean: sum / all } : { share: 0, mean: 0 }
  }, { a, b, by, box })
  /** One picture: how far its greys spread (a blank frame has none), and the share of `box` that is ink. */
  const weigh = (a, box = null) => bench.evaluate(({ a, box }) => {
    const A = window.__shots[a]
    let sum = 0, sq = 0
    for (const v of A.grey) { sum += v; sq += v * v }
    const mean = sum / A.grey.length, spread = Math.sqrt(Math.max(0, sq / A.grey.length - mean * mean))
    let ink = 0, all = 0
    if (box) {
      const light = []
      for (let y = Math.max(0, Math.floor(box.top * A.k)); y < Math.min(A.h, Math.ceil(box.bottom * A.k)); y++) for (let x = Math.max(0, Math.floor(box.left * A.k)); x < Math.min(A.w, Math.ceil(box.right * A.k)); x++) light.push(A.grey[y * A.w + x])
      const sorted = [...light].sort((p, q) => p - q), paper = sorted[Math.floor(sorted.length * .8)] ?? 0
      for (const v of light) { if (Math.abs(v - paper) > 60) ink++; all++ }
    }
    return { spread, ink: all ? ink / all : 0 }
  }, { a, box })
  const sheet = async (list, file, cols = 8) => {
    if (!SHEETS || !list.length) return
    const data = await bench.evaluate(({ list, cols }) => {
      const first = window.__shots[list[0].shot], w = 300, h = Math.round(first.h * w / first.w), rows = Math.ceil(list.length / cols)
      const canvas = new OffscreenCanvas(cols * w, rows * (h + 14)), ctx = canvas.getContext('2d')
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.font = '11px sans-serif'
      list.forEach((item, i) => { const x = (i % cols) * w, y = Math.floor(i / cols) * (h + 14); ctx.drawImage(window.__shots[item.shot].bitmap, x, y + 14, w, h); ctx.fillStyle = '#000'; ctx.fillText(item.label, x + 3, y + 11) })
      return canvas.convertToBlob({ type: 'image/png' }).then(blob => blob.arrayBuffer()).then(buffer => { let s = ''; const bytes = new Uint8Array(buffer); for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s) })
    }, { list, cols })
    fs.mkdirSync(SHEETS, { recursive: true }); fs.writeFileSync(path.join(SHEETS, file), Buffer.from(data, 'base64'))
  }
  const forget = () => bench.evaluate(() => { for (const s of window.__shots ?? []) s.bitmap.close(); window.__shots = [] })

  const errors = []
  const fresh = async ({ width = 1440, height = 900, dark = false, still = false, flat = false } = {}) => {
    const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light', reducedMotion: still ? 'reduce' : 'no-preference' })
    await context.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
    await context.addInitScript(CLOCK)
    await context.addInitScript(({ dark, flat }) => {
      try {
        localStorage.setItem('tinct:new-reader', '1'); if (dark && !localStorage.getItem('tinct-lab-prefs')) localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'dark' }))
        if (!flat) localStorage.setItem('tinct:book3d-on', '1')
      } catch { /* no storage */ }
      // A build that has no library side to the 3D book only draws it on a graphics card it knows by name.
      if (!flat) for (const C of [self.WebGLRenderingContext, self.WebGL2RenderingContext].filter(Boolean)) { const get = C.prototype.getParameter; C.prototype.getParameter = function (n) { return n === 0x9246 ? 'Test GPU' : get.call(this, n) } }
    }, { dark, flat })
    const page = await context.newPage()
    page.on('pageerror', error => { if (!/access control checks|Failed to fetch|aborted/i.test(error.message)) errors.push(error.message.slice(0, 160)) })
    return page
  }
  const inner = page => page.frames().find(frame => frame !== page.mainFrame() && /\/reader/.test(frame.url())) ?? null
  /** What the page's thread is in, when it does not answer (Chromium): its script's stack, or none when it is not in script. */
  const stuck = async page => {
    if (name !== 'chromium') return ''
    try {
      const cdp = await page.context().newCDPSession(page), got = new Promise(done => { cdp.once('Debugger.paused', e => done(e.callFrames.slice(0, 8).map(f => `${f.functionName || '(anonymous)'} ${f.url.split('/').pop()}:${f.location.lineNumber}:${f.location.columnNumber}`).join(' < '))); setTimeout(done, 10000, 'not in script') })
      cdp.send('Debugger.enable').then(() => cdp.send('Debugger.pause')).catch(() => {})
      return `; its thread: ${await got}`
    } catch (error) { return `; its thread could not be asked (${String(error).slice(0, 80)})` }
  }
  const seen = (page, book, board = false) => within('the page, asked what it holds,', page.evaluate(({ fn, book, board }) => { window.__wantBoard = board; return (0, eval)(`(${fn})`)(book) }, { fn: SEEN.toString(), book, board })).catch(async error => { throw new Error(`${error.message}${/did not answer/.test(error.message) ? await stuck(page) : ''}`) })
  const hold = page => Promise.all([page.mainFrame(), inner(page)].filter(Boolean).map(f => f.evaluate(() => window.__clk.hold()).catch(() => {})))
  const free = page => Promise.all([page.mainFrame(), inner(page)].filter(Boolean).map(f => f.evaluate(() => window.__clk.free()).catch(() => {})))
  const within = (what, promise, ms = 90000) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error(`${what} did not answer in ${ms / 1000} s`)), ms))])
  /** Whether a frame's thread still answers, and whether it still draws: said when a step is not answered. */
  const alive = async f => { const quick = (what, p) => Promise.race([p.then(() => `${what} yes`, () => `${what} threw`), sleep(8000).then(() => `${what} no`)]); return [await quick('answers', f.evaluate(() => 1)), await quick('draws', f.evaluate(() => new Promise(done => window.__clk.request(() => done())))), await quick('state', f.evaluate(() => document.visibilityState).then(v => { throw new Error(v) }).catch(e => { console.log(`   (${e.message})`) }))].join(', ') }
  const step = async page => {
    for (const f of [page.mainFrame(), inner(page)]) {
      if (!f) continue
      const who = f === page.mainFrame() ? 'the library' : 'the reader'
      try { await within(`a step of ${who}`, f.evaluate(ms => window.__clk.step(ms), FRAME).catch(() => {})) } catch (error) { throw new Error(`${error.message}${await stuck(page)}; ${who}: ${await alive(f)}; the library: ${await alive(page.mainFrame())}`) }
    }
  }
  const library = async (page, query = ON) => {
    await page.goto(`${BASE}/library?${query}`)
    await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && !document.querySelector('[data-tinct-reader]'), null, { timeout: 60000 })
  }
  const aim = async (page, book, selector = `#shelves canvas[data-book="${book}"]`) => {
    const cover = page.locator(selector).first()
    await cover.waitFor({ state: 'attached', timeout: 30000 })
    await cover.evaluate(node => { node.scrollIntoView({ block: 'center' }); window.__cover = node })
    await page.waitForTimeout(1500)
    await cover.hover(); await page.waitForTimeout(2500)
    return cover
  }
  /** The book lying open and still, in real time. */
  const landed = (page, book) => page.waitForFunction(({ fn, book }) => { const s = (0, eval)(`(${fn})`)(book); return s.ready && s.stage && !s.stage.shut && !s.flat.length && s.opacity === 1 }, { fn: SEEN.toString(), book }, { timeout: 240000, polling: 500 }).then(() => page.waitForTimeout(3000))

  /**
   * One opening, stepped. `shots`: a picture of every frame (else the numbers alone, and a picture of the frames named).
   * Returns the frames, with what each held.
   */
  const opening = async (page, book, { shots = true, tag = '', selector } = {}) => {
    const cover = await aim(page, book, selector), view = page.viewportSize()
    const box = await cover.boundingBox()
    await hold(page)
    const log = []
    const take = async (note = {}) => {
      const s = await seen(page, book, true), png = shots || note.shot ? await page.screenshot({ timeout: 300000 }) : null
      s.shot = png ? await grey(png, view.width) : null
      // The hand-over, whole, for the eye: the last frame before the reader is seen, the first it is full in, and a few after.
      if (SHEETS && png && tag) { const full = log.findIndex(f => f.opacity === 1 && f.frame); if (s.opacity < .01 && !s.flight) s.png = png; else if (full < 0 || log.length - full < 3 || (log.length - full) % 20 === 0) { fs.mkdirSync(SHEETS, { recursive: true }); const before = log.findLast(f => f.png); if (before && full < 0 && s.opacity >= .01) { fs.writeFileSync(path.join(SHEETS, `${name}-${tag}-before-fade.png`), before.png) } fs.writeFileSync(path.join(SHEETS, `${name}-${tag}-frame-${String(log.length).padStart(3, '0')}.png`), png) } for (const f of log.slice(0, -1)) delete f.png }
      log.push(s); return s
    }
    const rest = await take({ shot: true })
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down(); await page.mouse.up()
    let lying = 0, still = 0, dead = 0
    const LIMIT = 900
    for (let i = 0; i < LIMIT; i++) {
      // A missing child paint can strand a step before TRACE gets a sample.
      // Keep the last complete frame in the log without changing its timing.
      const slow = setTimeout(() => {
        const prev = log.at(-1)
        console.log('Waiting for opening paint', JSON.stringify({ name, tag, frame: i + 1, opacity: prev.opacity,
          dim: prev.dim, stage: prev.stage, ready: prev.ready, took: prev.took, wants3d: prev.wants3d }))
      }, 5000)
      try { await step(page) } finally { clearTimeout(slow) }
      const early = i < 12, before = log[log.length - 1]
      // While the cover waits for its book nothing is drawn anew: the wait is stepped through with a picture now and then.
      const waiting = !early && before.opacity < .01 && !before.flight
      if (waiting) { await sleep(250); dead++ } else dead = 0
      const s = await take({ shot: !waiting || dead % 12 === 1 })
      if (process.env.TRACE) console.log(`  ${tag} frame ${i + 1}: ${JSON.stringify({ o: +s.opacity.toFixed(3), fl: s.flight, flat: s.flat, took: s.took, st: s.stage, stills: s.stills, ready: s.ready, cov: s.cover && Math.round(s.cover.top), pg: s.page && s.page[0].map(Math.round), shot: s.shot !== null })}`)
      if (s.stage && !s.stage.shut && s.ready && s.opacity === 1 && !s.flat.length && !s.flight) still++; else still = 0
      if (s.stage?.shut && s.opacity >= .01) lying++
      if (still >= 30) break
      // An opening as a page of its own (no frame): this window is the reader now.
      if (!s.frame && !s.cover && i > 12 && !page.url().includes('/library')) { await page.waitForLoadState('domcontentloaded').catch(() => {}); await hold(page) }
    }
    await free(page)
    return { log, rest, view, coverBox: box, tag }
  }

  /** What an opening's frames are held to. */
  const judge = async (label, { log, view }, { pictures = true, firstPlace = true } = {}) => {
    const n = { frames: log.length - 1 }
    const last = log[log.length - 1]
    const landedAt = (() => { let i = log.length - 1; while (i > 0 && log[i - 1].stage && !log[i - 1].stage.shut && log[i - 1].opacity === 1) i--; return i })()
    check(`${label}: the book lies open and still in the end`, !!last.stage && !last.stage.shut && last.opacity === 1 && last.ready, JSON.stringify({ stage: last.stage, opacity: last.opacity, frames: n.frames }))
    // 1. The press is answered.
    const moved = log.findIndex((s, i) => i > 0 && s.cover && log[0].cover && (Math.abs(s.cover.top - log[0].cover.top) > .2 || Math.abs(s.cover.right - s.cover.left - (log[0].cover.right - log[0].cover.left)) > .2 || s.flight || s.dim > .005))
    n.firstMotionFrames = moved
    check(`${label}: the press is answered within 6 frames (the cover moves, or the library's light begins to go down)`, moved > 0 && moved <= 6, `frame ${moved}`)
    const dims = log.filter(s => s.frame && s.opacity < .01), deepens = dims.every((s, i) => i === 0 || s.dim >= dims[i - 1].dim - 1e-6)
    n.dimAtHandOver = dims.length ? +dims[dims.length - 1].dim.toFixed(2) : null
    check(`${label}: the library's light only goes down while the book is waited for`, dims.length > 0 && deepens && dims[Math.min(dims.length - 1, 3)].dim > 0, `${n.dimAtHandOver} when the reader is first seen`)
    // 2. Nothing of the flat opening.
    const flown = log.filter(s => s.flight).length, flat = log.filter(s => s.opacity >= .01 && s.flat.length), bare = log.filter(s => s.opacity >= .01 && s.frame && (!s.took || !s.stage))
    n.flownFrames = flown; n.flatFrames = flat.length; n.untakenFrames = bare.length
    check(`${label}: no book is flown over the library`, flown === 0, `${flown} frames`)
    check(`${label}: the reader shows no flown book, shelf picture or plate`, flat.length === 0, `${flat.length} frames: ${[...new Set(flat.flatMap(s => s.flat))].join(' ')}`)
    check(`${label}: the reader is never seen before the 3D book has its page`, bare.length === 0, `${bare.length} frames`)
    check(`${label}: the library handed the reader no flat opening`, log.some(s => s.host3d), 'no 3D hand-over in the frame host')
    // 3. The book lies under the cover when the reader is first seen.
    const firstSeen = log.findIndex(s => s.opacity >= .01 && s.frame)
    n.clickToFadeMs = Math.round(firstSeen * FRAME)
    check(`${label}: the reader fade starts within 300 ms of the click (stepped clock)`, firstSeen > 0 && n.clickToFadeMs <= 300, `${n.clickToFadeMs} ms`)
    const at = log[firstSeen], under = at?.bookFace && at.face ? Math.max(...['left', 'top', 'right', 'bottom'].map(k => Math.abs(at.bookFace[k] - at.face[k]))) : null
    n.coverToBookPx = under === null ? null : +under.toFixed(2)
    check(`${label}: the shut book's painting lies on the cover's painting when the reader is first seen, every side within 2 px`, under !== null && under <= 2 && at.stage?.shut === true && at.stills === 0, `off by ${under === null ? 'no book' : under.toFixed(2)} px${at?.stills ? `, ${at.stills} stills` : ''}; cover's painting ${JSON.stringify(at?.face && Object.values(at.face).map(v => +v.toFixed(1)))}, book's ${JSON.stringify(at?.bookFace && Object.values(at.bookFace).map(v => +v.toFixed(1)))}`)
    // No wait is made: from the frame the 3D book has the page to the frame the reader is first seen.
    const tookAt = log.findIndex(s => s.took && s.stage)
    n.tookToSeenFrames = tookAt < 0 ? null : firstSeen - tookAt
    check(`${label}: the reader is seen within 12 frames (200 ms) of its 3D book having the page`, tookAt >= 0 && firstSeen - tookAt <= 12, `${n.tookToSeenFrames} frames`)
    // 4. One fade that only rises, the book still; then the book only nearer and only open.
    const fade = log.slice(firstSeen).filter(s => s.frame), rises = fade.every((s, i) => i === 0 || s.opacity >= fade[i - 1].opacity - 1e-6)
    const full = log.findIndex((s, i) => i >= firstSeen && s.opacity === 1)
    n.fadeFrames = full - firstSeen
    check(`${label}: the library gives way in one fade that only rises`, rises && full > 0 && n.fadeFrames >= 6 && n.fadeFrames <= 14, `${n.fadeFrames} frames`)
    // How large the page is seen: the square root of its area on the screen, px.
    const width = s => { if (!s.page) return null; let sum = 0; for (let i = 0; i < 4; i++) { const [x0, y0] = s.page[i], [x1, y1] = s.page[(i + 1) % 4]; sum += x0 * y1 - x1 * y0 } return Math.sqrt(Math.abs(sum) / 2) }
    const heldStill = log.slice(firstSeen, full + 1).every(s => s.page && Math.max(...s.page.flatMap((p, i) => [Math.abs(p[0] - at.page[i][0]), Math.abs(p[1] - at.page[i][1])])) < .5)
    check(`${label}: the book holds still while the library fades`, heldStill)
    const light = log.slice(full).map(s => s.stage?.light)
    check(`${label}: the light rises throughout the lean without a step`, light[0] === 0 && light.at(-1) === 1 &&
      light.every((v, i) => !i || (v >= light[i - 1] && v - light[i - 1] < .06)) &&
      light.filter(v => v > 0 && v < 1).length >= 40)
    const after = log.slice(full).filter(s => s.page), widths = after.map(width)
    let back = 0, jump = 0
    for (let i = 1; i < after.length; i++) {
      back = Math.max(back, (widths[i - 1] - widths[i]) / widths[i - 1])
      jump = Math.max(jump, ...after[i].page.flatMap((p, k) => [Math.abs(p[0] - after[i - 1].page[k][0]), Math.abs(p[1] - after[i - 1].page[k][1])]))
    }
    n.largestStepPx = +jump.toFixed(1); n.stepBackShare = +back.toFixed(4); n.grows = +(widths[widths.length - 1] / widths[0]).toFixed(2)
    // (as the cover swings the eye comes over the open spread, and the page is seen a little smaller for a while: the 3D
    // book's own opening, and smooth)
    check(`${label}: the book comes nearer and never steps back (its page at most 1 % smaller than the frame before, and at least twice as large in the end)`, back <= .01 && widths[widths.length - 1] >= 2 * widths[0], `steps back ${(back * 100).toFixed(2)} % at most; ${widths[0]?.toFixed(0)} → ${widths[widths.length - 1]?.toFixed(0)} px`)
    check(`${label}: no corner of the page steps more than 4 % of the window in a frame`, jump <= view.width * .04, `${jump.toFixed(1)} px`)
    const opens = log.slice(full).map(s => s.stage?.shut), shutAgain = opens.some((shut, i) => i > 0 && shut && !opens[i - 1])
    check(`${label}: once open the book is not shut again`, !shutAgain)
    n.openFrames = landedAt - full
    // The place it lands at.
    check(`${label}: it lands on the book's ${firstPlace ? 'title page' : 'saved place'}`, firstPlace ? last.title : !last.title && !!last.place, `place ${last.place}`)
    // 5. The pictures.
    if (pictures) {
      const shot = log.filter(s => s.shot !== null)
      let cut = 0, cutAt = -1
      for (let i = 1; i < shot.length; i++) { const d = await differ(shot[i].shot, shot[i - 1].shot); if (d.share > cut) { cut = d.share; cutAt = log.indexOf(shot[i]) } }
      n.largestChange = +cut.toFixed(3)
      check(`${label}: no frame differs from the one before in more than 20 % of the window`, cut <= .2, `${(cut * 100).toFixed(1)} % at frame ${cutAt}`)
      let blank = 0
      for (const s of shot) if ((await weigh(s.shot)).spread < 6) blank++
      n.blankFrames = blank
      check(`${label}: no frame is blank`, blank === 0, `${blank} frames`)
      const rightPage = s => ({ left: Math.min(...s.page.map(p => p[0])) + 20, right: Math.max(...s.page.map(p => p[0])) - 20, top: Math.min(...s.page.map(p => p[1])) + 20, bottom: Math.max(...s.page.map(p => p[1])) - 20 })
      const ink = (await weigh(last.shot, rightPage(last))).ink
      n.ink = +ink.toFixed(3)
      check(`${label}: the open page carries ink`, ink > .01, `${(ink * 100).toFixed(1)} % of the right page`)
      const land = await differ(log[landedAt].shot, last.shot, 16)
      n.landingChange = +land.share.toFixed(4)
      check(`${label}: the frame it lands in is the frame it stays in`, land.share <= .01, `${(land.share * 100).toFixed(2)} % differs half a second on`)
    }
    numbers[`${name} ${label}`] = n
    return n
  }

  /** Leaving, stepped: `way` does it. No closing motion; the frame fades and goes; the library is there. */
  const leaving = async (page, book, label, way) => {
    const view = page.viewportSize()
    await hold(page)
    const log = [], take = async () => { const s = await seen(page, book); s.shot = await grey(await page.screenshot({ timeout: 300000 }), view.width); log.push(s); return s }
    const open = await take()
    await way()
    let gone = -1
    for (let i = 0; i < 40; i++) { await step(page); const s = await take(); if (!s.frame && gone < 0) gone = i + 1; if (gone > 0 && i + 1 >= gone + 3) break }
    await free(page)
    const inFrame = log.filter(s => s.frame)
    check(`${label}: no frame of the book closing`, inFrame.every(s => !s.stage || !s.stage.shut), `${inFrame.filter(s => s.stage?.shut).length} frames shut`)
    const moved = Math.max(0, ...inFrame.filter(s => s.page && open.page).map(s => Math.max(...s.page.flatMap((p, i) => [Math.abs(p[0] - open.page[i][0]), Math.abs(p[1] - open.page[i][1])]))))
    check(`${label}: the book does not move as it goes`, moved < 1, `${moved.toFixed(1)} px`)
    check(`${label}: the frame only fades, and is gone within 15 frames`, gone > 0 && gone <= 15 && inFrame.every((s, i) => i === 0 || s.opacity <= inFrame[i - 1].opacity + 1e-6), `gone at frame ${gone}`)
    const end = log[log.length - 1]
    check(`${label}: the library is there, its cover back on the shelf`, !end.frame && !end.open && !!end.cover && new URL(page.url()).pathname === '/library')
    numbers[`${name} ${label}`] = { goneAtFrame: gone }
    return log
  }
  const turn = async (page, times) => { for (let i = 0; i < times; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500) } await page.waitForFunction(({ fn }) => (0, eval)(`(${fn})`)('').stage, { fn: SEEN.toString() }, { timeout: 120000, polling: 500 }).catch(() => {}); await page.waitForTimeout(3000) }
  const place = async page => (await seen(page, '')).place

  try {
    // Real time, including fetching and compiling. The stepped clock below measures
    // animation, not wall time. Do not mask a software renderer with a fake GPU here.
    for (const cold of [true, false]) {
      const page = await fresh({ flat: true })
      const BOOK = 'king-lear'
      if (cold) {
        // A slow chunk after the title page has mounted must not choose the flat plate.
        await page.route('**/assets/attach-*.js', async route => { await sleep(350); await route.continue() })
      }
      await library(page)
      const selector = cold ? '#hero-book canvas' : `#shelves canvas[data-book="${BOOK}"]`
      const cover = cold ? page.locator(selector).first() : await aim(page, BOOK, selector)
      await cover.waitFor({ state: 'visible' })
      const id = await cover.getAttribute('data-book')
      check('the library has not booted a reader before the click', !inner(page) && !!id)
      await page.evaluate(() => {
        document.addEventListener('click', () => {
          const ms = window.__times = {}, from = performance.now()
          const sample = () => {
            const frame = document.querySelector('[data-tinct-reader]'), dim = document.querySelector('[data-tinct-reader-dim]')
            const stage = frame?.contentWindow?.__book3d?.stage
            const t = Math.round(performance.now() - from)
            if (dim && Number(getComputedStyle(dim).opacity) > 0) ms.dim ??= t
            if (frame && Number(getComputedStyle(frame).opacity) >= .01) ms.fade ??= t
            if (stage?.lightProgress > 0 && ms.fade != null) ms.lean ??= t
            if (stage && ms.lean != null && !stage.shut &&
                frame.contentDocument.querySelector('.lab[data-reader-ready="true"][data-nr-b3]')) ms.open = t
            else if (t < 30000) requestAnimationFrame(sample)
          }
          requestAnimationFrame(sample)
        }, { capture: true, once: true })
      })
      await cover.click()
      const opened = await page.waitForFunction(() => window.__times?.open, null, { timeout: 30000 }).then(() => true, () => false)
      const actual = await seen(page, id), ms = await page.evaluate(() => window.__times)
      const label = `${cold ? 'cold featured with 350 ms script delay' : 'warm shelf'}, real clock`
      numbers[`${name} ${label}`] = ms
      check(`${label}: the selected book opens in its frame`, opened && actual.frame && actual.bookId === id && actual.took && actual.opacity === 1 && !actual.flat.length, JSON.stringify({ id, actual: actual.bookId, ms }))
      await page.context().close()
    }
    if (name === 'chromium') {
      const page = await fresh(), book = 'king-lear'
      // The library passed the probe but the reader cannot load its renderer.
      await page.route('**/assets/attach-*.js', route => route.abort())
      await library(page)
      await (await aim(page, book)).click()
      await page.waitForFunction(book => {
        const f = document.querySelector('[data-tinct-reader]'), doc = f?.contentDocument
        const lab = doc?.querySelector('.lab[data-reader-ready="true"]')
        return lab?.dataset.bookId === book && !doc.documentElement.hasAttribute('data-book3d') &&
          !doc.documentElement.hasAttribute('data-book3d-wait') && Number(getComputedStyle(f).opacity) === 1
      }, book, { timeout: 30000 })
      const s = await seen(page, book)
      check('Chromium: a failed 3D import shows the correct flat book', s.frame && s.bookId === book && s.ready && !s.took)
      await page.context().close()
    }
    // ---- A short book with no place, 1440 wide, light: every frame pictured; left by Back; reopened at its place -------
    if (!process.argv.includes('--rest')) {
      const page = await fresh(), BOOK = 'king-lear'
      await library(page)
      const first = await opening(page, BOOK, { tag: 'open-1440' })
      const strip = first.log.filter(s => s.shot !== null)
      await sheet(strip.filter((_, i) => i % Math.max(1, Math.ceil(strip.length / 64)) === 0).map(s => ({ shot: s.shot, label: `frame ${first.log.indexOf(s)}` })), `${name}-open-1440-light.png`)
      await judge('a short book, first opening, 1440', first)
      if (process.argv.includes('--first')) throw new Error('only the first opening was asked for')
      await forget()
      await landed(page, BOOK)
      await turn(page, 3)
      const left = await place(page)
      check('the reader has a place to leave', !!left && left !== '0:0', left)
      const back = await leaving(page, BOOK, 'leaving by Back', () => page.evaluate(() => history.back()))
      await sheet(back.map((s, i) => ({ shot: s.shot, label: `frame ${i}` })), `${name}-close-1440-light.png`)
      await forget()
      // The library answers again, and the book opens where it was left.
      await page.waitForTimeout(800)
      const again = await opening(page, BOOK, { shots: !QUICK })
      const strip2 = again.log.filter(s => s.shot !== null)
      await sheet(strip2.filter((_, i) => i % Math.max(1, Math.ceil(strip2.length / 64)) === 0).map(s => ({ shot: s.shot, label: `frame ${again.log.indexOf(s)}` })), `${name}-reopen-1440-light.png`)
      await judge('the same book, at its saved place', again, { firstPlace: false, pictures: !QUICK })
      await forget()
      await landed(page, BOOK)
      check('it reopens at the place it was left at', await place(page) === left, `${left} and ${await place(page)}`)
      // The reader's own way out.
      const way = (inner(page) ?? page.mainFrame()).locator('[data-testid="nr-library"], [aria-label="Library"], [aria-label="Back to library"], [aria-label="Back to the library"]').first()
      if (await way.count()) {
        // As the clock goes: every frame this window draws until the reader's frame is gone.
        await page.evaluate(() => { const seen = window.__leave = { shut: 0, frames: 0, gone: false }; const look = () => { const frame = document.querySelector('[data-tinct-reader]'); if (!frame) { seen.gone = true; return } seen.frames++; try { if (frame.contentWindow.__book3d?.stage?.shut) seen.shut++ } catch { /* leaving */ } requestAnimationFrame(look) }; look() })
        await page.mouse.move(720, 12); await page.waitForTimeout(600)
        await way.click({ force: true, noWaitAfter: true })
        const went = await page.waitForFunction(() => window.__leave.gone, null, { timeout: 30000 }).then(() => true, () => false)
        const leave = await page.evaluate(() => window.__leave)
        check('leaving by the Library button: the reader goes, with no frame of the book closing', went && leave.shut === 0, JSON.stringify(leave))
        check('leaving by the Library button: the library is there', new URL(page.url()).pathname === '/library' && !(await seen(page, BOOK)).open)
        await page.waitForTimeout(800)
        const cover = await aim(page, BOOK)
        await cover.click(); await landed(page, BOOK)
        check('after the Library button it reopens at the same place', await place(page) === left, `${left} and ${await place(page)}`)
      } else check('the Library button is found', false)
      await page.context().close()
    }
    // ---- Other windows, the dark theme, a long book: every frame's numbers, the pictures of the hand-over -----------------
    for (const [label, options, BOOK] of name === 'chromium' && !process.argv.includes('--rest') ? [['a narrow window (1000), dark, a long book', { width: 1000, height: 552, dark: true }, 'bible']] : []) {
      const page = await fresh(options)
      await library(page)
      const run = await opening(page, BOOK, { shots: true })
      const strip = run.log.filter(s => s.shot !== null)
      await sheet(strip.filter((_, i) => i % Math.max(1, Math.ceil(strip.length / 40)) === 0).map(s => ({ shot: s.shot, label: `frame ${run.log.indexOf(s)}` })), `${name}-open-${options.width}-${options.dark ? 'dark' : 'light'}.png`)
      await judge(label, run)
      await forget()
      await page.context().close()
    }
    // ---- The library's featured book, its large plain cover (no leather round it): the same motion from it -----------------
    if (name === 'chromium' && !process.argv.includes('--rest')) {
      const page = await fresh()
      await library(page)
      await page.evaluate(() => scrollTo(0, 0))
      const run = await opening(page, '', { shots: false, selector: '#hero-book canvas', tag: 'open-hero' })
      await judge('the featured book', run, { pictures: false })
      await forget()
      await page.context().close()
    }
    // ---- The Scroll layout: the scroll's own opening, as a page of its own; never a 3D book ---------------------------------
    if (name === 'chromium') {
      const page = await fresh(), BOOK = 'king-lear'
      // The reader's own choice of layout for this book, as it keeps it.
      await page.context().addInitScript(book => { try { if (!localStorage.getItem('tinct:reader-desktop-layout')) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [book]: 'margin' })) } catch { /* no storage */ } }, BOOK)
      await library(page)
      const cover = await aim(page, BOOK)
      // Every frame either page draws: is a 3D book (the 3D stage over two pages; it draws the scroll too), or a frame
      // for one, anywhere?
      const WATCH = () => { const seen = window.__scroll ??= { frames: 0, book3d: 0, host3d: 0 }; const look = () => { seen.frames++; if (window.__tinctReaderFrame?.book3d) seen.host3d++; const lab = document.querySelector('.lab'); if (lab && lab.dataset.nrB3 !== undefined && lab.dataset.nrLayout === 'spread') seen.book3d++; requestAnimationFrame(look) }; requestAnimationFrame(look) }
      await page.context().addInitScript(`(${WATCH.toString()})()`)
      await page.evaluate(`(${WATCH.toString()})()`)
      await cover.click()
      await page.waitForURL(/\/reader/, { timeout: 60000 })
      await page.waitForFunction(({ fn }) => { const s = (0, eval)(`(${fn})`)(''); return s.ready && !s.flat.length }, { fn: SEEN.toString() }, { timeout: 180000, polling: 500 })
      await page.waitForTimeout(2500)
      const s = await seen(page, BOOK), during = await page.evaluate(() => ({ ...window.__scroll, layout: document.querySelector('.lab')?.dataset.nrLayout }))
      check('Scroll: the book opens as a scroll, in a page of its own', !s.frame && s.bookId === BOOK && during.layout === 'margin' && s.flat.length === 0, JSON.stringify({ frame: s.frame, book: s.bookId, layout: during.layout, flat: s.flat }))
      check('Scroll: no 3D book, and no hand-over to one, in any frame', during.book3d === 0 && during.host3d === 0, JSON.stringify(during))
      await page.context().close()
    }
    // ---- Reduced motion: no animation, straight to the book --------------------------------------------------------------
    {
      const page = await fresh({ still: true }), BOOK = 'king-lear'
      await library(page)
      const cover = await aim(page, BOOK)
      const moves = page.evaluate(() => new Promise(done => { let n = 0; const from = performance.now(); const look = () => { n += document.getAnimations().filter(a => a.playState === 'running').length + (document.querySelector('.nr-opening, [data-tinct-reader]') ? 1 : 0); if (performance.now() - from < 1500 && location.pathname === '/library') requestAnimationFrame(look); else done(n) }; look() })).catch(() => 0)
      await cover.click()
      check('reduced motion: nothing is animated in the library', await moves === 0, `${await moves}`)
      await page.waitForURL(/\/reader/, { timeout: 60000 })
      await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 120000 })
      await page.waitForFunction(({ fn }) => !(0, eval)(`(${fn})`)('').flat.length, { fn: SEEN.toString() }, { timeout: 30000, polling: 250 }).catch(() => {})
      const s = await seen(page, BOOK)
      check('reduced motion: the book is open, with no flat opening over it', !s.frame && s.bookId === BOOK && s.flat.length === 0, JSON.stringify({ frame: s.frame, book: s.bookId, flat: s.flat }))
      await page.context().close()
    }
    // ---- Where the 3D book is not shown: the flat opening, handed over as before ----------------------------------------
    {
      const page = await fresh({ flat: true }), BOOK = 'king-lear'
      await library(page, 'sharedReader=1&newReader=1')
      const cover = await aim(page, BOOK)
      await cover.click()
      await page.waitForFunction(() => !!document.querySelector('[data-tinct-reader]') || location.pathname === '/reader', null, { timeout: 60000 })
      const handed = await page.evaluate(() => ({ host3d: !!window.__tinctReaderFrame?.book3d, record: !!sessionStorage.getItem('tinct:opening'), flight: !!document.querySelector('.nr-opening') }))
      check('without the 3D book the flat opening is handed over as before (its record, its flight, no 3D hand-over)', !handed.host3d && handed.record && handed.flight, JSON.stringify(handed))
      await page.waitForFunction(({ fn }) => { const s = (0, eval)(`(${fn})`)(''); return s.ready && !s.flat.length && !s.wants3d }, { fn: SEEN.toString() }, { timeout: 120000, polling: 500 })
      check('without the 3D book the flat reader opens', true)
      await page.context().close()
    }
  } catch (error) {
    check('the run completes', false, String(error?.stack ?? error).slice(0, 600))
  }
  check('no page error', errors.length === 0, errors.slice(0, 3).join(' | '))
  await browser.close()
}

console.log(`\nnumbers: ${JSON.stringify(numbers, null, 1)}`)
console.log(failed ? `\n${failed} FAILED` : '\nall passed')
process.exit(failed ? 1 : 0)
