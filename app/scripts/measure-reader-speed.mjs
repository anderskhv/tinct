#!/usr/bin/env node
/**
 * How long a reader waits in the new reader: opening a book, and every press after it (docs/reviews/reader-speed-2026-12-25.md).
 * A measurement, not a gate: it prints medians with their spread and exits 0 unless a step could not be taken.
 *
 *   node scripts/measure-reader-speed.mjs [--dist dist] [--runs 5] [--engines chromium,webkit] [--surfaces phone,book,scroll]
 *     [--only open,library,press,cards] [--compare <another dist>] [--out file.json] [--net 100/9] [--cpu 4]
 *
 * --net is round trip (ms) / line (Mbit/s) for the phone; desktop runs at 30/50. The slowing is in the server
 * (lib/shapedServer.mjs: HTTP/2, one shared line), so it is the same in both engines. --cpu slows Chromium's processor on
 * the phone (WebKit cannot be slowed: its phone numbers are this machine's own speed, on the slowed line).
 * --compare measures a second build in turn with the first (A, B, B, A, …), so a busy machine slows both alike.
 *
 * Built dist on 127.0.0.1, headless and muted; every /api/ route is answered here and every other host refused: no AI,
 * voice or account is ever reached. The service worker is off, so a warm load is the browser's own cache.
 *
 *   open     /reader at a saved place in Moby-Dick: cold (empty cache) and warm (the same browser again)
 *   library  a cover tapped in the library after it has been still 9 s (`warm`) or 0.7 s (`quick`), first opening: when the
 *            reader's document came, when it was ready under the picture, when the book moved, and when it had opened
 *   press    page turns, a swipe's fold, the next chapter, Contents, text size, Book to Scroll and back
 *   cards    the AI cards with an answer that costs nothing: from the press to the card, to the request, to the words
 * Times: `text` is the first frame with the book's words (or its title page) uncovered on screen; `ready` is the reader's
 * own flag; `calm` is the end of the last long task (≥ 50 ms) before the first second without one, when a press is
 * answered at once; `laidOut` is when the phone has every page of the chapter, `fitEnd` the time its last page took; `blocked` is the time long tasks held past 50 ms each, up to then.
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'
import { shapedServer } from './lib/shapedServer.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const list = (name, fallback) => option(name, fallback).split(',').filter(Boolean)
const RUNS = Number(option('--runs', '5')), ENGINES = list('--engines', 'chromium,webkit'), SURFACES = list('--surfaces', 'phone,book,scroll')
const ONLY = list('--only', 'open,library,press,cards'), OUT = option('--out', ''), CPU = Number(option('--cpu', '4'))
const [PHONE_RTT, PHONE_MBPS] = option('--net', '100/9').split('/').map(Number)
const builds = [['A', path.resolve(option('--dist', 'dist'))]]
if (option('--compare', '')) builds.push(['B', path.resolve(option('--compare', ''))])
const NET = { phone: { rtt: PHONE_RTT, mbps: PHONE_MBPS }, desk: { rtt: 30, mbps: 50 }, none: { rtt: 0, mbps: 0 } }
const wait = ms => new Promise(done => setTimeout(done, ms))
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
const ANSWER = 'A local answer for measuring the wait. No model was asked. These sentences give the card the length an answer has, so that it is laid out as one.'

const api = (url) => {
  const p = url.pathname
  if (p === '/api/lab-chat' || p === '/api/chat') return { sse: `${sse(ANSWER)}data: {"type":"message_stop"}\n\n` }
  if (p === '/api/lab-chapter-notes') return { json: { beats: [{ title: 'What happens', text: ANSWER }] } }
  if (p === '/api/edition-patches') return { json: [] }
  if (p === '/api/public-books') return { json: { books: [] } }
  return null
}

/** In the page, before any of its scripts: what is seen and when. */
function recorder() {
  const speed = window.__speed = { text: null, ready: null, settled: null, tasks: [], shifts: [], frames: [], paint: {} }
  const observe = (type, take) => { try { new PerformanceObserver(all => all.getEntries().forEach(take)).observe({ type, buffered: true }) } catch { /* not in this engine */ } }
  observe('longtask', entry => speed.tasks.push([Math.round(entry.startTime), Math.round(entry.duration)]))
  observe('layout-shift', entry => { if (!entry.hadRecentInput) speed.shifts.push([Math.round(entry.startTime), entry.value]) })
  observe('paint', entry => { speed.paint[entry.name] = Math.round(entry.startTime) })
  // The phone's paginator names its own steps (LabNativePaginator traceLayout): the whole chapter is laid out at the last one.
  observe('measure', entry => { if (/^tinct:paginator:(finish-publish|finish-fit-end)$/.test(entry.name)) { speed.laidOut ??= Math.round(entry.startTime + entry.duration); if (entry.name.endsWith('fit-end')) speed.fitEnd ??= Math.round(entry.duration) } })
  observe('largest-contentful-paint', entry => { speed.lcp = Math.round(entry.startTime) })
  if (location.pathname !== '/reader') return
  // A word of the book (or the title page) on top at one of these points, and at least half opaque: the first page fades in.
  const words = () => {
    for (const y of [.16, .22, .3, .4, .5, .6]) for (const x of [.25, .35, .5, .65, .75]) {
      const node = document.elementFromPoint(innerWidth * x, innerHeight * y)
      if (!node?.closest('[data-testid="lab-word"], .lab-hearing-word, [data-testid="nr-title-page"], .nr-front')) continue
      let opacity = 1
      for (let at = node; at; at = at.parentElement) { const style = getComputedStyle(at); if (style.visibility === 'hidden') return false; opacity *= Number(style.opacity) }
      return opacity > .5
    }
    return false
  }
  let last = 0
  const tick = now => {
    if (last && now - last > 34) speed.frames.push([Math.round(last), Math.round(now - last)])
    last = now
    const root = document.querySelector('[data-testid="lab-root"]')
    if (root) {
      if (speed.ready == null && root.dataset.readerReady === 'true') speed.ready = Math.round(performance.now())
      if (speed.settled == null && root.dataset.nrSettled === 'true') speed.settled = Math.round(performance.now())
      if (speed.text == null && words()) speed.text = Math.round(performance.now())
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  // The page's own calls to the AI routes, so a card's wait can be told from the reader's own work before asking.
  speed.calls = []
  const asked = window.fetch
  window.fetch = (input, init) => { if (/\/api\/(lab-chat|chat|lab-chapter-notes)/.test(typeof input === 'string' ? input : input.url ?? String(input))) speed.calls.push(performance.now()); return asked.call(window, input, init) }
  /**
   * From the next input event of `types` (its own time stamp) to the first frame in which each of `marks` holds, and how
   * the frames went for `watch` ms after the last.
   */
  window.__press = (marks, { watch = 0, types = ['pointerup', 'click', 'keydown'] } = {}) => new Promise(resolve => {
    let start = null, previous = null, all = null
    const at = {}, gaps = [], tasks = speed.tasks.length, calls = speed.calls.length, deadline = performance.now() + 20000
    const tests = Object.entries(marks).map(([name, source]) => [name, new Function(`return (${source})()`)])
    // (WebKit stamps a driven key or click by another clock: then the time it was heard.)
    const pressed = event => { const now = performance.now(); start ??= Math.abs(now - event.timeStamp) < 5000 ? event.timeStamp : now }
    for (const type of types) addEventListener(type, pressed, { capture: true, once: true })
    const step = now => {
      if (start != null) {
        if (previous != null) gaps.push(now - previous)
        previous = now
        for (const [name, test] of tests) if (!(name in at)) { try { if (test()) at[name] = Math.round(performance.now() - start) } catch { /* not yet */ } }
        if (all == null && tests.every(([name]) => name in at)) all = now
        if (all != null && now >= all + watch) {
          const ask = speed.calls[calls]
          resolve({ ...at, ...(ask ? { asked: Math.round(ask - start) } : {}), worst: Math.round(Math.max(0, ...gaps)), late: gaps.filter(gap => gap > 25).length, held: speed.tasks.slice(tasks).reduce((sum, task) => sum + task[1], 0) })
          return
        }
      }
      if (performance.now() > deadline) { resolve({ missing: tests.map(([name]) => name).filter(name => !(name in at)).join(), started: start != null }); return }
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
}

const median = values => { const s = values.filter(v => v != null).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null }
const rows = []
const note = (build, engine, surface, step, value) => { if (value) rows.push({ build, engine, surface, step, ...value }) }

const VIEW = { phone: 'layout=phone&paper=1', book: 'layout=desktop&view=two-page', scroll: 'layout=desktop&view=margin' }
const address = (surface, extra = '') => `/reader?${VIEW[surface]}&sharedReader=1&newReader=1${extra}`

async function context(browser, server, engine, surface, { chapter = 1, paragraph = 6, saved = true } = {}) {
  const phone = surface === 'phone'
  const made = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone && engine === 'chromium',
    deviceScaleFactor: phone ? 3 : 2, serviceWorkers: 'block', locale: 'en-US', ignoreHTTPSErrors: engine === 'webkit',
  })
  // Requests are never routed (that turns the browser's cache off): another host is refused by the page itself.
  await made.addInitScript(([place, origin]) => {
    if (location.origin !== origin) return
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct:new-reader', '1')
    if (place && location.pathname === '/reader') sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', ...place, wordIndex: 0, page: 0 } }))
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    const real = window.fetch
    window.fetch = (input, init) => {
      const url = new URL(typeof input === 'string' ? input : input.url ?? String(input), location.href)
      if (url.origin === origin) return real.call(window, input, init)
      return Promise.resolve(new Response(url.pathname.startsWith('/rest/v1/') ? '[]' : '{}', { status: url.pathname === '/auth/v1/user' ? 401 : 200, headers: { 'content-type': 'application/json' } }))
    }
  }, [saved ? { chapterNumber: chapter, paragraphIndex: paragraph } : null, server.origin])
  await made.addInitScript(recorder)
  return made
}

async function open(engine, server, surface, options) {
  const phone = surface === 'phone'
  const browser = await markInternal(await (engine === 'webkit' ? webkit : chromium).launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio', `--ignore-certificate-errors-spki-list=${server.spki}`] : [] }))
  const ctx = await context(browser, server, engine, surface, options)
  const page = await ctx.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  const cdp = engine === 'chromium' ? await ctx.newCDPSession(page) : null
  const slow = rate => cdp && phone && CPU > 1 ? cdp.send('Emulation.setCPUThrottlingRate', { rate }) : null
  await slow(CPU)
  const reading = () => page.waitForFunction(() => window.__speed?.text != null && window.__speed.ready != null, null, { timeout: 25000 })
  const calm = () => page.waitForFunction(() => { const { tasks, frames } = window.__speed, all = tasks.length ? tasks : frames, end = all.length ? all.at(-1)[0] + all.at(-1)[1] : 0; return performance.now() - end > 1500 }, null, { timeout: 30000 })
  return { browser, ctx, page, cdp, errors, slow, reading, calm }
}

/** What the page's load came to, once it is calm. */
async function load(page, server, from) {
  const speed = await page.evaluate(() => ({ ...window.__speed,
    requests: performance.getEntriesByType('resource').map(entry => ({ name: entry.name, start: entry.startTime, end: entry.responseEnd })) }))
  // Calm: the end of the last long task before the first second without one, after the words show.
  let calm = speed.text ?? speed.ready
  for (const [start, length] of speed.tasks) { if (start > calm + 1000) break; calm = Math.max(calm, start + length) }
  const sent = server.log.slice(from), before = speed.requests.filter(request => request.end <= (speed.text ?? speed.ready))
  const blocked = speed.tasks.filter(([start]) => start <= calm).reduce((sum, [, length]) => sum + length - 50, 0)
  return {
    text: speed.text, ready: speed.ready, settled: speed.settled, calm: Math.round(calm), blocked, longest: Math.max(0, ...speed.tasks.map(task => task[1])),
    fcp: speed.paint['first-contentful-paint'] ?? null, ...(speed.laidOut ? { laidOut: speed.laidOut, fitEnd: speed.fitEnd ?? 0 } : {}), shift: +speed.shifts.reduce((sum, [, value]) => sum + value, 0).toFixed(4),
    requests: sent.filter(item => item.status === 200).length, kb: Math.round(sent.reduce((sum, item) => sum + item.bytes, 0) / 1024), before: before.length,
  }
}

async function measureOpen(build, server, engine, surface, place, kinds = ['cold', 'warm']) {
  const reader = await open(engine, server, surface, place)
  try {
    for (const kind of kinds) {
      const from = server.log.length
      await reader.page.goto(server.origin + address(surface), { waitUntil: 'commit' })
      await reader.reading(); await reader.calm()
      if (!place || kind === 'warm') note(build, engine, surface, `open ${kind}${place ? ', a long chapter from its start' : ''}`, await load(reader.page, server, from))
      await reader.page.goto('about:blank')
    }
    if (reader.errors.length) throw new Error(reader.errors.join('; '))
  } finally { await reader.browser.close() }
}

async function measureLibrary(build, server, engine, surface, quick) {
  const reader = await open(engine, server, surface, { saved: false }), { page } = reader
  try {
    const from = server.log.length
    await page.goto(`${server.origin}/library?sharedReader=1&newReader=1`, { waitUntil: 'commit' })
    // The cover is painted before it is seen: it stays hidden, and takes no tap, until its binding is drawn (library_2/styles.css, data-await-binding).
    await page.waitForFunction(() => {
      const cover = document.querySelector('#hero-book canvas[data-painted]')
      return cover && document.documentElement.classList.contains('library-ready') && getComputedStyle(cover).visibility === 'visible'
    }, null, { timeout: 60000 })
    const libraryAt = await page.evaluate(() => Math.round(performance.now()))
    await wait(quick ? 700 : 9000)
    const libraryKb = Math.round(server.log.slice(from).reduce((sum, item) => sum + item.bytes, 0) / 1024)
    const at = await page.evaluate(() => { const box = document.querySelector('#hero-book canvas').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 } })
    await page.evaluate(() => addEventListener('click', () => sessionStorage.setItem('speed:tap', String(Date.now())), { capture: true, once: true }))
    const tapped = server.log.length
    if (surface === 'phone') await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y)
    await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 30000 })
    // The opening's own marks (__tinctOpeningLast): `end` is the frame the book has opened and the page is the reader's.
    await page.waitForFunction(() => window.__speed?.ready != null && window.__tinctOpeningLast?.end != null, null, { timeout: 40000 })
    const value = await load(page, server, tapped)
    const extra = await page.evaluate(() => { const trace = window.__tinctOpeningLast || {}; return { tap: Number(sessionStorage.getItem('speed:tap')), origin: Date.now() - performance.now(), mode: trace.mode ?? null, marks: Object.fromEntries(Object.entries(trace).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, Math.round(v)])) } })
    const offset = Math.round(extra.origin - extra.tap)
    note(build, engine, surface, `library ${quick ? 'quick' : 'warm'}`, { library: libraryAt, libraryKb, document: offset, ready: value.ready + offset, moves: extra.marks.moved == null ? null : extra.marks.moved + offset, opened: extra.marks.end + offset, blocked: value.blocked, kb: value.kb, requests: value.requests, mode: extra.mode, marks: extra.marks })
    if (reader.errors.length) throw new Error(reader.errors.join('; '))
  } finally { await reader.browser.close() }
}

/** A finger: real touches in Chromium, pointer events in WebKit (which has no other way to move one). */
function finger({ page, cdp }) {
  const send = (type, x, y) => cdp
    ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
    : page.evaluate(([type, x, y]) => {
      const on = window.__on = type === 'down' || !window.__on?.isConnected ? document.elementFromPoint(x, y) : window.__on
      on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 }))
      if (type === 'up') on.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }))
    }, [type, x, y])
  return { send, tap: async (x, y) => { await send('down', x, y); await wait(30); await send('up', x, y) } }
}

const press = async (page, marks, act, options) => {
  const result = page.evaluate(([marks, options]) => window.__press(marks, options), [Object.fromEntries(Object.entries(marks).map(([name, test]) => [name, String(test)])), options ?? {}])
  result.catch(() => {})
  await wait(120)
  await act()
  const value = await result
  if (value.missing) throw new Error(`never seen: ${value.missing}${value.started ? '' : ' (the press never reached the page)'}, after ${String(act).slice(0, 90)}`)
  return value
}
/** The words on the page now, for `turned` below to tell another page by. */
const remember = page => page.evaluate(() => {
  window.__words = () => [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] [data-testid="lab-word"]')].filter(word => !word.closest('.nr-slide-layer')).slice(0, 6).map(word => word.textContent).join(' ')
  window.__before = window.__words()
})
const turned = () => { const words = window.__words(); return !!words && words !== window.__before }
const quiet = page => wait(900).then(() => page.waitForFunction(() => !document.querySelector('.nr-slide-layer')?.childElementCount && !document.querySelector('[data-nr-calm],[data-nr-sliding]'), null, { timeout: 10000 }))

async function reading(build, server, engine, surface, place) {
  const reader = await open(engine, server, surface, place)
  await reader.page.goto(server.origin + address(surface), { waitUntil: 'commit' })
  await reader.reading(); await reader.calm(); await wait(500)
  await remember(reader.page)
  return reader
}

async function measurePresses(build, server, engine, surface, net) {
  const phone = surface === 'phone', scroll = surface === 'scroll'
  const paragraphs = JSON.parse(fs.readFileSync(path.join(builds.find(([name]) => name === build)[1], 'data/editions/moby-dick-original-en.json'), 'utf8')).chapters[1].paragraphs.length
  const took = (step, value) => note(build, engine, surface, step, value)
  // Loaded without the line's delay, then pressed with it: what a press waits for is what it must fetch.
  server.shape(NET.none)
  const reader = await reading(build, server, engine, surface, { chapter: 2, paragraph: 3 }), { page } = reader
  server.shape(net)
  try {
    const touch = phone ? finger(reader) : null
    const click = selector => { const control = page.locator(selector).first(); return phone ? control.tap({ timeout: 4000 }) : control.click({ timeout: 4000 }) }
    if (!scroll) for (let i = 0; i < 3; i++) {
      await remember(page)
      took('page turn', await press(page, { moves: () => window.__words() !== window.__before || !!document.querySelector('.nr-slide-layer')?.childElementCount || !!document.querySelector('[data-nr-sliding],.nr-leaf,.nr-turn'), lands: turned }, () => phone ? touch.tap(386, 430) : page.keyboard.press('ArrowRight'), { watch: 500 }))
      await quiet(page)
      await remember(page)
      if (phone) {
        // Back by a fold, taken in the margin (a finger slow to leave a word selects it): from the first move of the
        // finger to the first frame with a fold in it, then twenty moves more.
        await press(page, { moves: () => !!document.querySelector('.nr-fold') }, async () => {
          await touch.send('down', 8, 430)
          for (let step = 1; step <= 20; step++) { await touch.send('move', 8 + step * 14, 430); await wait(12) }
          await touch.send('up', 288, 430)
        }, { watch: 300, types: ['pointermove'] }).then(value => took('swipe fold', value))
        await quiet(page)
      }
    }
    // The phone's bar rests greyed after a turn: the first tap wakes it, the next one is the press.
    if (phone) { await click('[data-testid="nr-header-chapter"]'); await wait(700) }
    took('contents opens', await press(page, { shows: () => !!document.querySelector('[data-testid="nr-contents-row"]') }, () => click('[data-testid="nr-header-chapter"]'), { watch: 400 }))
    await wait(900)
    await remember(page)
    took('contents jump', await press(page, { lands: scroll ? () => document.querySelector('[data-testid="lab-root"]').dataset.chapter === '4' : turned }, () => click('[data-testid="nr-contents-row"][data-chapter="4"]'), { watch: 300 }))
    await reader.calm()
    const resize = async () => {
      if (phone) return
      await click('[data-testid="nr-header-aa"]'); await page.waitForSelector('[data-setting="text-size"] input'); await wait(700)
      await page.evaluate(() => { window.__size = () => { const word = document.querySelector('.lab-page-wrap[data-nr-surface] [data-testid="lab-word"], [data-testid="lab-word"]'); return word && getComputedStyle(word).fontSize }; window.__was = window.__size() })
      await page.locator('[data-setting="text-size"] input').focus()
      took('text size', await press(page, { shows: () => window.__size() && window.__size() !== window.__was }, () => page.keyboard.press('ArrowRight'), { watch: 500 }))
      await reader.calm()
      const other = scroll ? 'two-page' : 'margin'
      took(scroll ? 'Scroll to book' : 'book to Scroll', await press(page, { chosen: scroll ? () => document.querySelector('[data-testid="lab-root"]').dataset.nrLayout === 'spread' : () => document.querySelector('[data-testid="lab-root"]').dataset.nrLayout === 'margin', lands: () => document.querySelector('[data-testid="lab-root"]').dataset.readerReady === 'true' && [.3, .4, .5, .6].some(y => [.35, .65].some(x => document.elementFromPoint(innerWidth * x, innerHeight * y)?.closest('[data-testid="lab-word"], .lab-hearing-word'))) }, () => click(`[data-testid="nr-option"][data-option="${other}"]`), { watch: 300 }))
    }
    await resize()
    if (reader.errors.length) throw new Error(reader.errors.join('; '))
  } finally { await reader.browser.close() }
  if (scroll) return
  // The next chapter, from the last page of this one.
  server.shape(NET.none)
  const end = await reading(build, server, engine, surface, { chapter: 2, paragraph: paragraphs - 1 })
  server.shape(net)
  try {
    const touch = phone ? finger(end) : null, from = () => end.page.evaluate(() => document.querySelector('[data-testid="lab-root"]').dataset.chapter)
    const turn = () => phone ? touch.tap(386, 430) : end.page.keyboard.press('ArrowRight')
    for (let i = 0; i < 4 && await from() === '2'; i++) {
      await remember(end.page)
      const value = await press(end.page, { lands: turned }, turn, { watch: 500 })
      await quiet(end.page)
      if (await from() === '3') took('next chapter', value)
    }
  } finally { await end.browser.close() }
}

async function measureCards(build, server, engine, surface, net) {
  const phone = surface === 'phone'
  server.shape(NET.none)
  const reader = await reading(build, server, engine, surface, { chapter: 2, paragraph: 3 }), { page } = reader
  server.shape(net)
  try {
    await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
    for (const [index, kind] of ['explain', 'simplify'].entries()) {
      const at = await page.evaluate(([from, to, phone]) => {
        const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"], [data-testid="lab-word"]')].filter(word => { const box = word.getBoundingClientRect(); return box.width && box.top > 120 && box.bottom < innerHeight - 140 && box.left > 0 && box.right < innerWidth })
        const first = words[from], last = words[to]
        if (phone) {
          const range = document.createRange(); range.setStart(first, 0); range.setEnd(last, last.childNodes.length)
          const chosen = getSelection(); chosen.removeAllRanges(); chosen.addRange(range)
          last.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
        }
        const a = first.getBoundingClientRect(), b = last.getBoundingClientRect()
        return { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 }
      }, [4 + index * 12, 11 + index * 12, phone])
      if (!phone) { await page.mouse.move(at.x0, at.y0); await page.mouse.down(); await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up() }
      const button = `[data-testid="nr-selection-${kind}"]`
      await page.waitForSelector(button, { timeout: 8000 }); await wait(400)
      const value = await press(page, { card: () => !!document.querySelector('[data-testid="nr-card"]'), words: () => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('laid out as one') }, () => phone ? page.locator(button).tap() : page.locator(button).click(), { watch: 400 })
      note(build, engine, surface, `card ${kind}`, value)
      await wait(500); await page.keyboard.press('Escape'); await page.waitForSelector('[data-testid="nr-card"]', { state: 'detached', timeout: 4000 }).catch(() => {}); await wait(700)
    }
    if (reader.errors.length) throw new Error(reader.errors.join('; '))
  } finally { await reader.browser.close() }
}

async function main() {
  const servers = {}
  for (const [name, dist] of builds) servers[name] = await shapedServer(dist, { ...NET.phone, api })
  let failed = 0
  const attempt = async (label, run) => {
    // One more try: a machine under other work can hold a headless page past its wait.
    for (let i = 0; i < 2; i++) { try { await run(); return } catch (error) { console.error(`! ${label}: ${String(error).slice(0, 400)}`) } }
    failed++
  }
  for (let run = 0; run < RUNS; run++) {
    const order = run % 2 ? [...builds].reverse() : builds
    for (const engine of ENGINES) for (const surface of SURFACES) for (const [build] of order) {
      const server = servers[build], net = surface === 'phone' ? NET.phone : NET.desk, label = `${build} ${engine} ${surface} run ${run + 1}`
      server.shape(net)
      if (ONLY.includes('open')) await attempt(`${label} open`, () => measureOpen(build, server, engine, surface))
      if (ONLY.includes('open') && surface === 'phone') await attempt(`${label} open long`, () => measureOpen(build, server, engine, surface, { chapter: 54, paragraph: 0 }))
      if (ONLY.includes('library') && surface !== 'scroll') for (const quick of [false, true]) await attempt(`${label} library`, () => measureLibrary(build, server, engine, surface, quick))
      if (ONLY.includes('press')) await attempt(`${label} press`, () => measurePresses(build, server, engine, surface, net))
      if (ONLY.includes('cards')) await attempt(`${label} cards`, () => measureCards(build, server, engine, surface, net))
      server.log.length = 0
    }
    console.error(`run ${run + 1}/${RUNS} done`)
  }
  const groups = new Map()
  for (const { build, engine, surface, step, ...value } of rows) { const key = [engine, surface, step, build].join(' | '); groups.set(key, [...(groups.get(key) || []), value]) }
  console.log(`Medians (lowest–highest); phone ${PHONE_RTT} ms round trip, ${PHONE_MBPS} Mbit/s, Chromium's processor ×1/${CPU}; desktop 30 ms, 50 Mbit/s; ${RUNS} runs`)
  for (const [key, values] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const fields = Object.keys(values[0]).filter(field => values.some(value => typeof value[field] === 'number'))
    console.log(`${key}: ${fields.map(field => { const v = values.map(value => value[field]).filter(x => typeof x === 'number'); return `${field} ${median(v)}${Math.min(...v) === Math.max(...v) ? '' : ` (${Math.min(...v)}–${Math.max(...v)})`}` }).join(', ')}${values[0].mode !== undefined ? `, opening ${values.map(value => value.mode).join('/')}` : ''}`)
  }
  if (OUT) { fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify({ builds, net: NET, cpu: CPU, runs: RUNS, rows }, null, 1)) }
  if (failed) { console.error(`${failed} step(s) could not be measured`); process.exitCode = 1 }
  process.exit(process.exitCode ?? 0)
}

await main()
