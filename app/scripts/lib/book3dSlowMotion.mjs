/**
 * Seeing the 3D book (or any WebGL book) frame by frame where WebGL is drawn in software: the page's clocks slowed, every
 * frame it draws waited for and read. Shared by measure-book3d-vs-folio.mjs (the measurement beside Folio) and
 * check-new-reader-book3d-folio-parity.mjs (the budgets taken from it).
 */
import { handoffAt, readerContext, readerReady } from './newReaderDist.mjs'

export const median = list => { const s = list.filter(v => Number.isFinite(v)).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null }
export const round = (v, d = 0) => v === null || v === undefined || !Number.isFinite(v) ? null : +v.toFixed(d)
/** The book in a 1440 × 900 window, without the bars that come and go above and below it; `k` scales it to another window. */
export const cropOf = (k = 1) => Object.fromEntries(Object.entries({ x: 150, y: 90, w: 1140, h: 720 }).map(([key, v]) => [key, Math.round(v * k)]))

/**
 * What every page records of itself: its animation frames, its long tasks, the input events, the textures it sends to the
 * graphics card, and, while it is watched, the book's pixels after each frame it draws. Those are read from the WebGL
 * drawing buffer (readPixels) right after the callback that drew them, before the frame is shown.
 *
 * Software WebGL takes a second or more to draw one frame of either book, while the page's own frames tick on every
 * 16.7 ms (the drawing is queued), and a screencast is sent no frame of such a canvas. So the pixels are read in slow
 * motion: the page's clocks (performance.now, Date.now, the animation frame's time, timers, event time stamps) run
 * `slow` times slower, and the browser's animations with them (CDP Animation.setPlaybackRate). Every frame drawn is
 * waited for and read, and its time is the page's slowed time: the timeline a machine that never misses a frame shows.
 * What the processor costs is not in it; that is the plain pass, at full speed, nothing read.
 */
export const RECORD = ({ crop }) => {
  const log = window.__bench = { raf: [], long: [], input: [], loads: [], issued: [], reads: [], watching: false, seen: [], changed: 0, draws: 0 }
  const real = performance.now.bind(performance), date0 = Date.now() - real()
  const clock = { rate: 1, base: real(), from: real() }
  const slowed = r => clock.base + (r - clock.from) / clock.rate
  performance.now = () => slowed(real())
  Date.now = () => Math.round(date0 + slowed(real()))
  const stamp = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp').get
  Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get() { return slowed(stamp.call(this)) } })
  // Timers wait in the page's time: one set before the clock changes pace still rings when its own time has come.
  const timers = new Map(), set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window)
  let ids = 1 << 28
  const arm = id => { const it = timers.get(id); it.real = set(() => { if (it.every === null) timers.delete(id); else { it.due = performance.now() + it.every; arm(id) } it.then(...it.rest) }, Math.max(0, (it.due - performance.now()) * clock.rate)) }
  const later = every => (then, ms = 0, ...rest) => { if (typeof then !== 'function') return 0; const id = ids++; timers.set(id, { then, rest, due: performance.now() + Number(ms || 0), every: every ? Math.max(4, Number(ms || 0)) : null, real: 0 }); arm(id); return id }
  const drop = id => { const it = timers.get(id); if (it) { clear(it.real); timers.delete(id) } else clear(id) }
  window.setTimeout = later(false); window.setInterval = later(true); window.clearTimeout = drop; window.clearInterval = drop
  log.slow = rate => { const r = real(); clock.base = slowed(r); clock.from = r; clock.rate = rate; for (const [id, it] of timers) { clear(it.real); arm(id) } }

  const stages = new Set()
  let drawn = null
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const gl = getContext.call(this, type, attrs)
    if (gl && /^webgl/.test(type) && !stages.has(gl)) {
      stages.add(gl)
      for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
        const draw = gl[name]
        if (draw) gl[name] = function (...args) { if (!drawn && this.getParameter(this.DRAW_FRAMEBUFFER_BINDING ?? this.FRAMEBUFFER_BINDING) === null) drawn = this; return log.dry ? undefined : draw.apply(this, args) }
      }
      // What is sent to the card, in pixels: the size given, or the picture's own.
      for (const name of ['texImage2D', 'texSubImage2D']) {
        const load = gl[name]
        gl[name] = function (...args) {
          const from = real(), source = args[args.length - 1], sized = source && typeof source === 'object' && 'width' in source
          const at = name === 'texImage2D' ? 3 : 4, px = sized && args.length <= 7 ? source.width * source.height : Number(args[at]) * Number(args[at + 1])
          try { return load.apply(this, args) } finally { if (source) log.loads.push([performance.now(), px || 0, real() - from]) }
        }
      }
    }
    return gl
  }
  const sample = (gl, at) => {
    const canvas = gl.canvas
    if (!canvas.isConnected || canvas.width * canvas.height < 100000) return
    const box = canvas.getBoundingClientRect(), kx = canvas.width / box.width, ky = canvas.height / box.height
    const w = Math.round(crop.w * kx), h = Math.round(crop.h * ky), x = Math.round((crop.x - box.left) * kx), y = canvas.height - Math.round((crop.y - box.top) * ky) - h
    const px = new Uint8Array(w * h * 4)
    const two = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext
    const bound = gl.getParameter(two ? gl.READ_FRAMEBUFFER_BINDING : gl.FRAMEBUFFER_BINDING), pack = two ? gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING) : null
    if (bound) gl.bindFramebuffer(two ? gl.READ_FRAMEBUFFER : gl.FRAMEBUFFER, null)
    if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    const from = real()
    gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    log.reads.push(real() - from) // (what drawing this frame took: the read waits for it)
    if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack)
    if (bound) gl.bindFramebuffer(two ? gl.READ_FRAMEBUFFER : gl.FRAMEBUFFER, bound)
    const grey = new Uint8Array(w * h)
    for (let i = 0, j = 0; j < grey.length; i += 4, j++) grey[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8
    const before = log.seen[log.seen.length - 1]
    let same = !!before && before.w === w && before.h === h
    if (same) for (let i = 0; i < grey.length; i++) if (grey[i] !== before.grey[i]) { same = false; break }
    log.draws++
    if (same) before.until = at; else { log.seen.push({ at, until: at, n: log.draws, grey, w, h }); log.changed = real() }
  }
  // Every animation-frame callback is followed by a look at what it drew: still inside the frame, its drawing whole.
  const request = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = callback => request(() => {
    drawn = null
    // (the frame's own time follows the browser's slowed animations from another start: the page's clock is given instead)
    const at = performance.now()
    try { return callback(at) } finally { if (drawn) { log.issued.push(performance.now()); if (log.watching) sample(drawn, at) } drawn = null }
  })
  const tick = () => { log.raf.push(performance.now()); request(tick) }
  request(tick)
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) log.long.push([slowed(e.startTime), e.duration / clock.rate]) }).observe({ type: 'longtask', buffered: true }) } catch { /* not told */ }
  for (const type of ['keydown', 'pointerdown', 'pointermove', 'click']) window.addEventListener(type, e => log.input.push([type, e.timeStamp, log.draws]), { capture: true, passive: true })
  /** Real ms since the book last changed on the canvas. */
  log.quiet = () => real() - log.changed
  log.reset = (watching, dry = false) => { log.dry = dry; for (const list of [log.raf, log.long, log.input, log.loads, log.issued, log.reads, log.seen]) list.length = 0; log.draws = 0; log.changed = real(); log.watching = watching }
  /** The frames from the act at `t0` on, weighed against the still before it and the still it ends as. */
  log.weigh = t0 => {
    // The share of the book's pixels that differ by more than 16 levels. Drawn at another size (a stage that draws
    // smaller while a leaf is in the air), the other is read at the nearest pixel.
    const differ = (a, b) => {
      let n = 0
      if (a.w === b.w && a.h === b.h) { for (let i = 0; i < a.grey.length; i++) { const d = a.grey[i] - b.grey[i]; if (d > 16 || d < -16) n++ } return n / a.grey.length }
      for (let y = 0; y < a.h; y++) { const row = Math.min(b.h - 1, Math.floor(y * b.h / a.h)) * b.w; for (let x = 0; x < a.w; x++) { const d = a.grey[y * a.w + x] - b.grey[row + Math.min(b.w - 1, Math.floor(x * b.w / a.w))]; if (d > 16 || d < -16) n++ } }
      return n / a.grey.length
    }
    // How crisp: the mean step from a pixel to the next. A soft print has less of it than the same page sharp.
    const crisp = a => { let sum = 0; for (let i = 1; i < a.grey.length; i++) sum += Math.abs(a.grey[i] - a.grey[i - 1]); return sum / a.grey.length }
    const base = log.seen.findLast(s => s.at <= t0) ?? log.seen[0], final = log.seen[log.seen.length - 1]
    return log.seen.filter(s => s.at > t0).map(s => ({ at: s.at - t0, until: s.until - t0, n: s.n, base: differ(s, base), final: differ(s, final), crisp: crisp(s), size: [s.w, s.h] }))
  }
}


/** Our 3D book, open at Genesis 1 on a built dist, its first-visit work over. `view` is the window, `crop` the book in it. */
export async function openOurs(browser, { origin, close }, { view, crop }) {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 1, 0, 0), local: {} }, viewport: view, scale: 1 })
  await context.addInitScript(() => { sessionStorage.setItem('tinct:book3d-opened', 'bible') })
  await context.addInitScript(RECORD, { crop })
  const page = await context.newPage()
  page.on('pageerror', error => console.log('page error:', error.message)); page.on('console', m => { if (m.type() === 'error') console.log('console error:', m.text().slice(0, 300)) })
  await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`)
  await readerReady(page)
  await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 45000 })
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 }).catch(() => {})
  // A first visit checks the book's character cards against the whole text, in small tasks, for up to a minute here
  // (characterCards.ts; its verdict is kept after). Nothing is timed until it is over.
  await page.waitForFunction(() => !!localStorage.getItem('tinct:character-verdicts:v1'), null, { timeout: 180000, polling: 500 }).catch(() => console.log('the character check did not finish'))
  await page.waitForTimeout(4000)
  return {
    page, context, close,
    at: () => page.evaluate(() => Math.max(...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0))) / 2),
    edge: () => page.evaluate(() => { const s = window.__book3d.stage, [x0, y0] = s.seenAt(1, 1, 0), [x1, y1] = s.seenAt(1, 1, 1); return { x: Math.round(Math.min(x0, x1) - 8), y: Math.round((y0 + y1) / 2) } }),
    /** The plain pass: when the stage first says a leaf is in the air. */
    airAfter: () => page.evaluate(() => { const b = window.__bench; b.air = null; const look = () => { if (window.__book3d.stage?.airborne) b.air = performance.now(); else requestAnimationFrame(look) }; requestAnimationFrame(look) }),
    /** Six highlights on the spread that is open. */
    async mark() {
      let made = 0
      for (const p of [1, 2, 3, 4, 5, 6]) {
        const box = await page.evaluate(p => {
          const w = [...document.querySelectorAll(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${p}"]`)].filter(e => e.getBoundingClientRect().width)
          const a = w[0]?.getBoundingClientRect(), b = w[Math.min(9, w.length - 1)]?.getBoundingClientRect()
          return a && b ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } : null
        }, p)
        if (!box) continue
        await page.mouse.move(box.x0, box.y0); await page.mouse.down()
        for (let i = 1; i <= 10; i++) { await page.mouse.move(box.x0 + (box.x1 - box.x0) * i / 10, box.y0 + (box.y1 - box.y0) * i / 10); await page.waitForTimeout(20) }
        await page.mouse.up()
        if (await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 5000 }).then(() => true, () => false)) { await page.click('[data-testid="nr-selection-highlight"]', { timeout: 5000 }).then(() => made++, () => {}) }
        await page.keyboard.press('Escape'); await page.waitForTimeout(500)
      }
      return made
    },
  }
}

// ---- Watching an act -----------------------------------------------------------------------------------------------------------
export const MOVED = 0.0002, LANDED = 0.01, STILL = 0.0005
/**
 * One act, seen in slow motion: what the canvas held after each frame from the act to stillness. `first` names the input
 * event the clock starts at; every time is the page's slowed time, in ms.
 */
export async function watch(book, first, act, { quiet = 500, longest = 2500, until = 'still' } = {}) {
  const { page, cdp } = book, SLOW = book.slow
  const still = async (ms, cap) => { const end = Date.now() + cap * SLOW; while (Date.now() < end && await page.evaluate(() => window.__bench.quiet()) < ms * SLOW) await page.waitForTimeout(200) }
  await page.evaluate(() => window.__bench.reset(true))
  await page.evaluate(() => window.__bench.quiet()) // (one frame of the still, if the book draws one)
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW })
  await page.evaluate(slow => window.__bench.slow(slow), SLOW)
  await still(150, 1000)
  await act()
  if (until === 'motion') {
    // Only how soon it moves: watched until it does (400 ms of the page's time at most), then let go at full speed.
    const end = Date.now() + 400 * SLOW
    let seen = null
    while (!seen && Date.now() < end) {
      await page.waitForTimeout(250)
      seen = await page.evaluate(({ first, MOVED }) => {
        const b = window.__bench, heard = b.input.find(([type]) => type === first)
        if (!heard || !b.seen.length) return null
        const moved = b.weigh(heard[1]).find(w => w.base > MOVED)
        return moved ? { at: moved.at, frames: moved.n - heard[2] } : null
      }, { first, MOVED })
    }
    await page.evaluate(() => window.__bench.slow(1))
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
    // Still watched while it finishes: each frame is read as it is drawn, so none is left waiting to be drawn when the
    // next act is watched (left unwatched, the frames of the rest of a turn were still being drawn 27 s later).
    const rest = 3 * (book.frameCost ?? 1500) + 500, stop = Date.now() + 120000
    while (Date.now() < stop && await page.evaluate(() => window.__bench.quiet()) < rest) await page.waitForTimeout(300)
    await page.evaluate(() => { window.__bench.watching = false })
    return seen ? { firstMotionMs: round(seen.at, 1), firstMotionFrames: seen.frames } : { failed: 'nothing moved' }
  }
  await page.waitForTimeout(100 * SLOW)
  await still(quiet, longest)
  const log = await page.evaluate(first => {
    const b = window.__bench
    b.watching = false
    const heard = b.input.filter(([type]) => type === first), [, t0, n0] = (first === 'pointermove' ? heard[heard.length - 1] : heard[0]) ?? []
    return { t0, n0, draws: b.draws, samples: b.seen.length, loads: b.loads, weighed: t0 && b.seen.length ? b.weigh(t0) : [] }
  }, first)
  await page.evaluate(() => window.__bench.slow(1))
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 })
  const { t0, n0, weighed } = log
  if (!t0) return { failed: `no ${first} heard` }
  const moved = weighed.find(w => w.base > MOVED)
  if (!moved) return { failed: 'nothing moved', samples: log.samples, draws: log.draws }
  // Landed: after the last frame still far from the still it ends as. Sharp: after the last that differs from it at all.
  const lastFar = weighed.findLast(w => w.final > LANDED), lastOff = weighed.findLast(w => w.final > STILL)
  const landed = weighed[weighed.indexOf(lastFar) + 1] ?? weighed[weighed.length - 1], sharp = weighed[weighed.indexOf(lastOff) + 1] ?? weighed[weighed.length - 1]
  const landMs = lastFar ? landed.at : moved.at, sharpMs = lastOff ? sharp.at : moved.at
  // The way gone: the share of what the turn changes that already looks as it will (a leaf uncovers the page under
  // it as it goes, and covers the facing one only as it lands). 0 to 1, read at quarters of the time in the air.
  const apart = weighed[weighed.length - 1].base
  const way = w => apart > 0 ? Math.max(0, Math.min(1, 1 - w.final / apart)) : 1
  const wayAt = q => { const t = moved.at + (landMs - moved.at) * q; return round(way(weighed.findLast(x => x.at <= t) ?? moved), 2) }
  const end = weighed[weighed.length - 1], drawnInAir = landed.n - moved.n
  const loads = log.loads.map(([at, px]) => [at - t0, px]).filter(([at]) => at >= 0 && at <= landMs)
  return {
    firstMotionMs: round(moved.at, 1), firstMotionFrames: moved.n - n0, firstMotionFrames60: Math.floor(moved.at / (1000 / 60)) + 1,
    landMs: round(landMs), airMs: round(landMs - moved.at), sharpMs: round(sharpMs), sharpAfterLandMs: round(sharpMs - landMs),
    shape: [wayAt(0.25), wayAt(0.5), wayAt(0.75)],
    // Under 1: the page lay there softer than the still it became.
    crispAtLand: round(end.crisp > 0.2 ? landed.crisp / end.crisp : 1, 3), offAtLand: round(landed.final, 4),
    drawn: log.draws, frameMs: round((landMs - moved.at) / Math.max(1, drawnInAir), 1), size: end.size,
    loadsInAir: loads.length, loadedMPx: round(loads.reduce((a, [, px]) => a + px, 0) / 1e6, 2),
    curve: weighed.map(w => [round(w.at), round(way(w), 3), round(w.final, 4), round(w.crisp, 2)]),
  }
}

/** The page's frames come evenly again: what software WebGL still had to draw from before is drawn. */
export const answers = page => page.waitForFunction(() => { const r = window.__bench.raf, n = r.length; return n > 12 && performance.now() - r[n - 1] < 40 && r[n - 1] - r[n - 12] < 300 }, null, { timeout: 90000, polling: 200 }).catch(() => {})

/**
 * The same act at full speed, nothing read and nothing drawn: every draw call is dropped, so software WebGL holds nothing
 * up and what is left is the page's own work on the main thread (its script, layout, printing, and sending textures)
 * between the act and `span` ms after it. One full frame is drawn again after.
 */
export async function cost(book, first, act, span) {
  const { page } = book
  await answers(page)
  await page.evaluate(() => window.__bench.reset(false, true))
  await page.waitForTimeout(600)
  await act()
  await page.waitForTimeout(span + 1500)
  await page.evaluate(() => { window.__bench.dry = false })
  await answers(page)
  const log = await page.evaluate(first => { const b = window.__bench; return { t0: b.input.find(([type]) => type === first)?.[1], raf: b.raf, long: b.long, issued: b.issued, loads: b.loads, air: b.air ?? null } }, first)
  if (!log.t0) return { failed: `no ${first} heard` }
  const { t0 } = log, raf = log.raf.map(t => t - t0).filter(t => t >= 0 && t <= span), gaps = raf.slice(1).map((t, i) => t - raf[i])
  const long = log.long.map(([at, d]) => [at - t0, d]).filter(([at, d]) => at + d >= 0 && at <= span)
  const loads = log.loads.map(([at, px, ms]) => [at - t0, px, ms]).filter(([at]) => at >= 0 && at <= span)
  return {
    firstDrawMs: round(log.issued.map(t => t - t0).find(t => t >= 0), 1), airMs: log.air === null ? null : round(log.air - t0, 1),
    frames: raf.length, maxGapMs: round(Math.max(0, ...gaps), 1), gapsOver50: gaps.filter(g => g > 50).length,
    longTasks: long.length, longTaskMs: round(long.reduce((a, [, d]) => a + d, 0)), maxLongTask: round(Math.max(0, ...long.map(([, d]) => d))),
    loads: loads.length, loadedMPx: round(loads.reduce((a, [, px]) => a + px, 0) / 1e6, 2), loadMs: round(loads.reduce((a, [, , ms]) => a + ms, 0), 1),
  }
}

/**
 * The session the slowed animations are asked through; `slow` is how many times slower the watched page's clocks run.
 * Not given, it is taken from this machine: `stir` makes the book draw a few frames, and the page is slowed until one of
 * them costs about 16 ms of its own time, so a slower runner sees the same timeline in the same number of frames.
 */
export async function slowMotion(book, slow, stir) {
  book.cdp = await book.context.newCDPSession(book.page)
  await book.cdp.send('Animation.enable')
  if (!slow) {
    await book.page.evaluate(() => window.__bench.reset(true))
    await stir()
    await book.page.waitForTimeout(2500)
    const reads = await book.page.evaluate(() => { const b = window.__bench; b.watching = false; return b.reads.slice() })
    book.frameCost = round(median(reads) ?? 1200)
    slow = Math.max(25, Math.min(160, Math.ceil(book.frameCost / 16)))
  }
  book.slow = slow
  return book
}
