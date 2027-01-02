#!/usr/bin/env node
// Run against scripts/reader-states/serve.mjs. Real clocks for timings, then step the two windows together
// at 60 Hz for the strip: screenshot time and the speed of software WebGL must not decide which frames we see.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chromium, webkit } from '@playwright/test'
import sharp from 'sharp'
import { markInternal } from './lib/internalTraffic.cjs'

const origin = 'http://127.0.0.1:3210', frameMs = 1000 / 60
const shelf = '#shelves canvas[data-book="king-lear"]', hero = '#hero-book canvas'
const viewport = { width: 1440, height: 900 }
const inside = page => page.frames().find(f => f.parentFrame() && f.url().startsWith(origin + '/reader'))
const until = (page, fn) => page.waitForFunction(fn, null, { timeout: 120000, polling: 150 })

const CLOCK = () => {
  const real = performance.now.bind(performance), date0 = Date.now() - real()
  const c = window.__clk = { stepped: false, now: 0, off: 0 }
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
      if (a.playState === 'idle') { held.delete(a); continue }
      try {
        const to = Number(a.currentTime ?? 0) + ms, end = a.effect?.getComputedTiming().endTime
        if (Number.isFinite(end) && to >= end) { a.finish(); held.delete(a) } else a.currentTime = to
      } catch { held.delete(a) }
    }
    for (const [id, it] of [...timers].sort((a, b) => a[1].due - b[1].due)) if (it.due <= c.now && timers.has(id)) ring(id)
    return new Promise(done => request(() => { draw(); request(() => done()) }))
  }
  // A reader that starts in a frame of a stepped library is stepped from its first line.
  try { if (parent !== window && parent.__clk?.stepped) c.hold() } catch { /* another origin */ }
}

async function library(browser, theme, mode = 'strip') {
  const context = await browser.newContext({ viewport, colorScheme: theme, serviceWorkers: 'block' })
  // The state server sends no-store. Replay only static bytes already fetched in this context for the warm run.
  const cache = new Map()
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin || url.pathname.startsWith('/api/')) return route.fulfill({ json: {} })
    if (mode === 'baseline' && /\/library_2\/(app|reader-frame)\.js$/.test(url.pathname)) {
      const body = execFileSync('git', ['show', 'HEAD^1:app/public' + url.pathname], { cwd: '..' })
      return route.fulfill({ body, contentType: 'text/javascript' })
    }
    if (mode === 'timeout' && /\/attach-[^/]+\.js$/.test(url.pathname)) await new Promise(done => setTimeout(done, 8500))
    if (mode !== 'time' || !url.pathname.startsWith('/assets/')) return route.continue()
    if (cache.has(url.href)) return route.fulfill(cache.get(url.href))
    const response = await route.fetch()
    const saved = { body: await response.body(), contentType: response.headers()['content-type'], status: response.status() }
    if (response.ok()) cache.set(url.href, saved)
    return route.fulfill(saved)
  })
  await context.addInitScript(CLOCK)
  await context.addInitScript(({ theme, mode }) => {
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    localStorage.setItem('tinct:book3d-on', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, seenOnce: { 'intro:device': true } }))
    if (mode === 'flat') {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (k, ...args) { return k === 'webgl2' ? null : get.call(this, k, ...args) }
    }
    if (window !== top) return
    const animate = Element.prototype.animate
    window.timings = []
    addEventListener('click', () => { window.clicked = performance.now() }, true)
    Element.prototype.animate = function (keys, opts) {
      const a = animate.call(this, keys, opts)
      // Waiting until the next real frame to pause can miss the whole fade while software GL draws.
      if (window.__clk.stepped) { a.pause(); a.currentTime = 0 }
      if (this.matches('[data-tinct-reader]')) {
        const click = window.clicked, { duration, delay } = a.effect.getTiming()
        const at = performance.now()
        a.finished.then(() => {
          const start = (a.startTime ?? at) + delay
          window.timings.push({ start: start - click, duration, elapsed: performance.now() - start })
        }, () => {}) // readiness cancelled the scheduled fallback
      }
      return a
    }
  }, { theme, mode })
  const page = await context.newPage()
  page.on('pageerror', e => console.error('page error', e.message.slice(0, 180)))
  await page.goto(origin + '/library?newReader=1&sharedReader=1&book3d=1')
  await until(page, () => document.documentElement.classList.contains('library-ready'))
  return page
}

async function aim(page, selector) {
  const cover = page.locator(selector).first()
  await cover.evaluate(c => c.scrollIntoView({ block: 'center' }))
  await cover.hover()
  await page.waitForTimeout(1000)
  return cover
}

const read = page => page.evaluate(() => {
  const f = document.querySelector('[data-tinct-reader]'), w = f?.contentWindow, d = w?.document
  const lab = d?.querySelector('.lab'), stage = w?.__book3d?.stage, veil = document.querySelector('[data-reader-dim]')
  const visible = el => {
    if (!el.getClientRects().length || w.getComputedStyle(el).visibility === 'hidden') return false
    for (let p = el; p; p = p.parentElement) if (+w.getComputedStyle(p).opacity === 0) return false
    return true
  }
  return {
    dim: veil ? +getComputedStyle(veil).opacity : 0, opacity: f ? +getComputedStyle(f).opacity : 0,
    flight: !!document.querySelector('.nr-opening') || !!d?.querySelector('#nr-opening,.flybook,[data-nr-opening-shelf]'),
    flat: !!d && [...d.querySelectorAll('.nr-book-plate,.nr-b3-still,.nr-delight-fx,.lab-page-wrap > .nr-book')].some(visible),
    stage: !!w?.__book3d?.on && !!lab?.hasAttribute('data-nr-b3') && !!d?.querySelector('.nr-b3-stage') && visible(d.querySelector('.nr-b3-stage')),
    angle: stage?.openingAngle, corners: stage && w.__book3d.on ? [stage.seenAt(1, 0, 0), stage.seenAt(1, 1, 1)].flat() : null,
    ready: lab?.dataset.readerReady === 'true', book: lab?.dataset.bookId, place: lab?.dataset.place,
    chapter: lab?.dataset.chapter, theme: lab?.dataset.theme, title: lab?.dataset.nrLanding === 'title' && !!d.querySelector('[data-testid="nr-title-page"]'),
  }
})

async function strip(page, theme, selector) {
  const cover = await aim(page, selector), book = await cover.getAttribute('data-book'), box = await cover.boundingBox()
  await page.evaluate(() => __clk.hold())
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  const log = []
  for (let i = 0; i < 480; i++) {
    await page.evaluate(ms => __clk.step(ms), frameMs)
    const reader = inside(page)
    if (reader) await reader.evaluate(ms => __clk.step(ms), frameMs)
    const s = await read(page)
    assert(!s.flight, 'flat flight at frame ' + i)
    if (s.opacity > 0) assert(s.stage && !s.flat && s.book === book, JSON.stringify({ i, book, s }))
    // Sample the whole viewport for a cut. The board sweeps past the side edges, so measure the light
    // on the exposed table in the four corners (40 x 20 px each), clear of the board and its moving shadow.
    {
      const image = sharp(await page.screenshot({ timeout: 90000 })).resize(144, 90).greyscale()
      const pixels = await image.raw().toBuffer()
      let all = 0, edge = 0
      pixels.forEach((v, j) => {
        all += v
        if ((j < 288 || j >= 88 * 144) && (j % 144 < 4 || j % 144 >= 140)) edge += v
      })
      s.mean = all / pixels.length
      s.light = edge / 32
    }
    log.push(s)
    if (s.opacity === 1 && s.angle === 1 && s.ready) break
  }
  const fade = log.findIndex(s => s.opacity > 0), full = log.findIndex(s => s.opacity === 1)
  const swing = log.findIndex((s, i) => i >= full && s.angle > 0), last = log.at(-1)
  const { duration } = await page.evaluate(() => window.timings[0])
  console.log('handover', log.slice(Math.max(0, fade - 1), full + 2).map(s => [s.opacity, s.mean]))
  console.log(theme, book, { fade, full, swing, land: log.length - 1, duration, last })
  assert(log[1].dim > 0 && fade > 0 && log[fade - 1].dim > 0 && Math.max(...log.map(s => s.dim)) <= .601)
  assert(full > fade && duration > 0 && duration <= 180 && (full - fade) * frameMs <= 180)
  assert(swing > full && (swing - full) * frameMs >= 200 && (swing - full) * frameMs <= 250)
  assert(Math.abs((log.length - swing) * frameMs - 1000) <= 2 * frameMs)
  assert(last.ready && last.title && last.theme === theme && last.book === book && last.angle === 1)
  for (let i = fade; i < log.length; i++) {
    const a = log[i - 1], b = log[i]
    assert(b.opacity >= a.opacity && (i === fade || b.angle >= a.angle))
    if (i < swing) assert(b.angle === 0 && b.corners.every((v, j) => Math.abs(v - log[fade].corners[j]) < 1))
    // At 60 Hz a 180 ms dissolve advances by 9.3%. Even a 100-level difference between scenes costs <10
    // levels per frame. A white flash or a hard cut across that interval cannot fit this budget.
    if (i <= full + 1) assert(Math.abs(b.mean - a.mean) <= 10, 'handover ' + JSON.stringify([a, b]))
  }
  const warm = log.slice(swing - 1).map(s => s.light)
  console.log('table luminance', warm.map(Math.round).join(' '))
  // Five-frame means discount grain, the lamp's small flicker and moving shadows, never a reversal of the ramp.
  const bins = Array.from({ length: 12 }, (_, i) => warm.slice(i * 5, i * 5 + 5).reduce((a, b) => a + b, 0) / 5)
  assert(bins.at(-1) > bins[0] + 5 && bins.every((v, i) => !i || v >= bins[i - 1] - 3))
  await page.context().close()
}

async function timed(browser, name) {
  const page = await library(browser, 'light', 'time')
  let saved
  for (const visit of ['cold', 'warm']) {
    const cover = await aim(page, shelf)
    await cover.click()
    await until(page, () => {
      const f = document.querySelector('[data-tinct-reader]'), w = f?.contentWindow
      return f && +getComputedStyle(f).opacity === 1 && w.__book3d?.on && !w.__book3d.stage.shut && w.document.querySelector('.lab[data-reader-ready="true"]')
    })
    const s = await read(page), t = await page.evaluate(() => timings.at(-1))
    console.log(name, visit, 'click to fade / duration / completion callback (ms)', t.start, t.duration, t.elapsed)
    assert(s.book === 'king-lear' && s.stage && !s.flight && !s.flat)
    assert(t.duration > 0 && t.duration <= 180)
    if (saved) {
      assert(!s.title && s.place === saved.place && s.chapter === saved.chapter, JSON.stringify({ saved, s }))
      break
    }
    assert(s.title)
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(1500)
      await page.keyboard.press('ArrowRight')
      await until(page, () => !document.querySelector('[data-tinct-reader]').contentWindow.__book3d.stage.airborne)
    }
    await page.waitForTimeout(2500)
    saved = await read(page)
    assert(!saved.title && saved.place && saved.place !== '0:0', JSON.stringify(saved))
    await page.goBack()
    await until(page, () => !document.querySelector('[data-tinct-reader]'))
    assert.equal(new URL(page.url()).pathname, '/library')
    assert.equal(await page.evaluate(() => timings.at(-1).duration), 180)
  }
  await page.context().close()
}

async function fallback(browser, mode) {
  const page = await library(browser, 'light', mode)
  let loads = 0
  // framenavigated includes replaceState. Only a document request actually reloads the reader.
  page.on('request', req => { if (req.resourceType() === 'document' && new URL(req.url()).pathname === '/reader') loads++ })
  await (await aim(page, shelf)).click()
  if (mode === 'timeout') {
    await until(page, () => document.querySelector('[data-tinct-reader]')?.contentDocument?.location.pathname === '/reader')
    await page.evaluate(() => { window.originalReader = document.querySelector('[data-tinct-reader]').contentDocument })
    await until(page, () => window.timings.length > 0)
    const timing = await page.evaluate(() => timings[0])
    console.log('deadline with late attach', timing)
    assert(timing.start >= 5900 && timing.start < 8000)
    await page.waitForTimeout(9000)
    await until(page, () => document.querySelector('[data-tinct-reader]')?.contentDocument.querySelector('.lab[data-reader-ready="true"]'))
    assert.equal(loads, 1)
    assert(await page.evaluate(() => window.originalReader === document.querySelector('[data-tinct-reader]').contentDocument))
    assert.equal((await read(page)).book, 'king-lear')
  } else {
    await until(page, () => document.querySelector('.nr-opening') || document.querySelector('[data-tinct-reader]'))
    const s = await read(page)
    assert(s.flight && !s.dim, mode + ' must take the flat flight')
    if (mode === 'baseline') {
      assert.throws(() => assert(!s.flight, 'flat flight'), /flat flight/)
      console.log('negative control: PR base library fails the no-flight assertion')
    } else {
      await until(page, () => document.documentElement.classList.contains('reader-open'))
      const flat = await read(page)
      assert(!flat.stage && flat.book === 'king-lear')
    }
  }
  await page.context().close()
}

const engines = { chromium, webkit }
for (const engine of process.argv[2] ? [engines[process.argv[2]]] : Object.values(engines)) {
  const name = engine.name()
  const browser = await markInternal(await engine.launch({ headless: true, args: name === 'chromium' ? ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : [] }))
  try {
    const cases = { timings: () => timed(browser, name), light: async () => strip(await library(browser, 'light'), 'light', hero),
      dark: async () => strip(await library(browser, 'dark'), 'dark', shelf), flat: () => fallback(browser, 'flat'), timeout: () => fallback(browser, 'timeout') }
    if (process.env.GITHUB_EVENT_NAME === 'pull_request' && !execFileSync('git', ['show', 'HEAD^1:app/public/lab/library_2/app.js'], { cwd: '..', encoding: 'utf8' }).includes('fadesToBook')) {
      cases.baseline = () => fallback(browser, 'baseline')
    }
    for (const [label, run] of Object.entries(cases)) {
      try { await run(); console.log('ok', name, label) }
      catch (error) { console.error('FAIL', name, label, error); process.exitCode = 1 }
      finally { for (const c of browser.contexts()) await c.close() }
    }
  } finally { await browser.close() }
}
