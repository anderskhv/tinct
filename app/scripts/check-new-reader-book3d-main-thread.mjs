#!/usr/bin/env node
/**
 * The 3D book's turn leaves the main thread alone (Anders, 1 Jan 2027: the turn is to be "as fast and smooth as Folio").
 * Folio has no long task in a turn; ours had five or six (350 to 465 ms), a page-sized texture sent five to seven
 * times, and the drawing buffer resized, all while the leaf was in the air. With `?book3d=1`, Genesis, desktop, Chromium:
 *
 * A turn where the pages it leads to are printed ahead (the usual turn: one made after the book has been still for a
 * moment), by a key, by a click on the page's edge, and by a key onto a spread with six highlights and two notes:
 *
 * 1. The leaf is in the air within 50 ms of the key or click, before the reader has turned its own page.
 * 2. From the key to the frame the leaf lies in, the main thread has no long task (over 50 ms, as the browser's
 *    PerformanceObserver reports them).
 * 3. In that time no texture larger than 0.5 megapixels is sent to the graphics card.
 * 4. In that time the drawing buffer is not resized, and the frame the leaf lies in is drawn at the full size.
 * 5. The reader then turns its own page, once: it is one spread on, the 3D book shows those pages printed whole, and
 *    the place the reader saves is the new page's.
 * 6. Pages printed ahead are not kept through a change of theme: the turn after one shows pages printed on the new paper.
 * 7. The place. With the leaf in the air (the clock slowed, so it stays there): the book switcher opened, the page
 *    reloaded as the leaf lies, Scroll chosen, a chapter pressed in the contents, the page left (as when its tab is
 *    closed). Each time the place kept is the page the leaf went to, and the reader opens there again.
 * 8. At rest after turns the page goes on answering (2 Jan 2027: the show-through's picture was read back from the
 *    graphics card once the wait for the card had given up, half a minute after the turns, and the page stopped for 13
 *    to 35 s; the speed check's first edge lift then missed its time). In a page of its own, drawn for real in
 *    software: two turns, then 50 s at rest with the pointer lifting a page's edge every few seconds. A heartbeat
 *    every 100 ms is never more than 5 s late. The watch is longer than the half minute the wait lasts.
 *
 * How it is measured. Headless Chromium draws WebGL in software, a second a frame: every draw call is dropped here
 * (the stage's own work for a frame is all still done), so what is timed is the main thread, as on a machine whose card
 * keeps up. A long task is a task of the page's main thread that took over 50 ms and had the processor for over 50 ms
 * of them (the browser's own trace gives both for every task): a task that only waited its turn on a busy runner is
 * not the book's work. What the page's PerformanceObserver reported is printed beside it. Each kind of turn is made
 * three times; 2 to 5 hold for every one, 1 (a clock's 50 ms) for two of the three at least. Written before the fix
 * was measured; on main 1 and 2 fail for every turn (the reader laid its new spread out in the key's own task, 85 to
 * 120 ms of the processor, and printed both pages in the air).
 *
 * The leaf going first (1, 7, and 2 counted from the key) is behind a switch, attach.ts LEAF_FIRST, off since 2 Jan 2027:
 * a second key within a second of the first then paid the first turn's commit too. The page says which way it is
 * (`__book3d.leafFirst`). With it off the reader turns its page at the key as it always did, and what is asserted is
 * the leaf's time in the air: 3 and 4 from the leaf going up to the frame it lies in, and no page printed in that
 * time; 5 without "after the leaf lay"; 6 as it is. 1 and 2 are printed, not asserted (the reader's turn, made at the
 * key, lays out pages and renders under the leaf, as before), and 7 is not run (the place is saved at the key, as the
 * position checks assert).
 *
 * Built dist served on 127.0.0.1; every other host stubbed.
 *
 *   npm run build && node scripts/check-new-reader-book3d-main-thread.mjs [--only place|rest]
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

/** Megapixels: the largest texture that may be sent while a leaf is in the air. */
const LOAD_MAX = 0.5
/** ms: a long task, as the browser names it; and how soon after the key the leaf is in the air. */
const LONG = 50
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '', ONLY_PLACE = ONLY === 'place', ONLY_REST = ONLY === 'rest'

/** What the page records of itself: long tasks, what is sent to the card, the stage's size, its marks, what is pressed. */
const RECORD = () => {
  const log = window.__mt = { long: [], loads: [], sizes: [], marks: [], input: [], dry: false }
  const getContext = HTMLCanvasElement.prototype.getContext, seen = new WeakSet()
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const gl = getContext.call(this, type, attrs)
    if (gl && /^webgl/.test(type) && !seen.has(gl)) {
      seen.add(gl)
      for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
        const draw = gl[name]
        if (draw) gl[name] = function (...args) { return log.dry ? undefined : draw.apply(this, args) }
      }
      // What is sent to the card, in pixels: the size given, or the picture's own.
      for (const name of ['texImage2D', 'texSubImage2D']) {
        const load = gl[name]
        gl[name] = function (...args) {
          const source = args[args.length - 1], sized = source && typeof source === 'object' && 'width' in source
          const at = name === 'texImage2D' ? 3 : 4, px = sized && args.length <= 7 ? source.width * source.height : Number(args[at]) * Number(args[at + 1])
          if (source) log.loads.push([performance.now(), px || 0])
          return load.apply(this, args)
        }
      }
      const canvas = this, width = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')
      Object.defineProperty(canvas, 'width', { configurable: true, get() { return width.get.call(this) }, set(v) { if (v !== width.get.call(this)) log.sizes.push([performance.now(), v]); width.set.call(this, v) } })
    }
    return gl
  }
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) log.long.push([e.startTime, e.duration]) }).observe({ type: 'longtask' }) } catch { log.noLong = true }
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) log.marks.push([e.name, e.startTime]) }).observe({ type: 'mark' }) } catch { /* then nothing is marked, and the check says so */ }
  for (const type of ['keydown', 'click']) window.addEventListener(type, e => { if (e.isTrusted) { log.input.push([type, performance.now()]); performance.mark(`mt-${type}`) } }, { capture: true, passive: true })
  // The page's clock, slowed: a leaf then stays in the air long enough for something to be done under it.
  const real = performance.now.bind(performance)
  let base = 0, since = 0, rate = 1
  performance.now = () => base + (real() - since) / rate
  log.slow = to => { const now = real(); base += (now - since) / rate; since = now; rate = to }
  log.reset = () => { for (const k of ['long', 'loads', 'sizes', 'marks', 'input']) log[k].length = 0 }
}

try {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 1, 0, 0), local: {} } })
  await context.addInitScript(() => { sessionStorage.setItem('tinct:book3d-opened', 'bible') })
  await context.addInitScript(RECORD)
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  page.on('pageerror', error => ok('no page error', false, error.message))
  await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`)
  await readerReady(page)
  const stands = await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 45000 }).then(() => true, () => false)
  ok('the 3D book stands', stands)
  if (!stands) throw new Error('no 3D book')
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 }).catch(() => {})
  // A first visit checks the book's character cards against the whole text, in small tasks, for up to a minute on a
  // runner (characterCards.ts; its verdict is kept after). Nothing is timed until it is over.
  await page.waitForFunction(() => !!localStorage.getItem('tinct:character-verdicts:v1'), null, { timeout: 180000, polling: 500 }).catch(() => console.log('the character check did not finish'))
  await page.evaluate(() => { window.__mt.dry = true })
  ok('the browser reports long tasks', await page.evaluate(() => !window.__mt.noLong))
  // Whether the leaf goes before the reader's own turn (attach.ts LEAF_FIRST): what is asserted of a turn follows it.
  const LEAF_FIRST = await page.evaluate(() => window.__book3d.leafFirst === true)
  console.log(`     the leaf goes first: ${LEAF_FIRST}`)

  const folio = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0))))
  const park = async () => { await page.mouse.move(720, 30); await page.waitForTimeout(200) }
  /** The book lies still, its pages printed, and the spread the way `dir` is printed ahead. */
  const rested = async dir => {
    await page.waitForFunction(() => { const B = window.__book3d; return B.on && !B.stage.airborne && !document.querySelector('.nr-leaf-layer > *') }, null, { timeout: 60000 }).catch(() => {})
    return page.waitForFunction(dir => (window.__book3d.ahead ?? []).includes(dir), dir, { timeout: 90000, polling: 100 }).then(() => true, () => false)
  }
  /** The place the reader keeps: chapter, paragraph, word. */
  const placeOf = on => on.evaluate(() => { try { const at = Object.values(JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books ?? {})[0]; return at ? `${at.chapterNumber}:${at.paragraphIndex}:${at.wordIndex}` : null } catch { return null } })
  const savedPlace = () => placeOf(page)

  /** One turn the way `dir`, asked for by `act`; what the page recorded from the act to well after the leaf lies. */
  async function turn(label, dir, first, act) {
    const ahead = await rested(dir)
    await park()
    await page.waitForTimeout(600)
    const from = await folio(), placeBefore = await savedPlace()
    const before = await page.evaluate(() => { window.__mt.reset(); const B = window.__book3d, S = B.stage, seen = window.__sharp = { atRest: null }; let was = false; const look = () => { if (S.airborne) was = true; else if (was) { seen.atRest = S.crisp; return } requestAnimationFrame(look) }; requestAnimationFrame(look); return { ...B.counts } })
    const events = [], heard = ({ value }) => events.push(...value)
    cdp.on('Tracing.dataCollected', heard)
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['toplevel', 'blink.user_timing'] } })
    await act()
    await page.waitForFunction(() => window.__mt.marks.some(([name]) => name === 'nr-b3-leaf-down'), null, { timeout: 30000 }).catch(() => {})
    await page.waitForFunction(() => { const B = window.__book3d; return !B.stage.airborne && !document.querySelector('.nr-leaf-layer > *') }, null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1200)
    const traced = new Promise(done => cdp.once('Tracing.tracingComplete', done))
    await cdp.send('Tracing.end'); await traced
    cdp.off('Tracing.dataCollected', heard)
    // The page's own marks, on its main thread, in the trace: the input, and the frame the leaf lies in.
    const marked = name => events.filter(e => e.name === name && String(e.cat).includes('blink.user_timing')), input = marked(`mt-${first}`)[0]
    const lies = input && marked('nr-b3-leaf-down').find(e => e.ts >= input.ts)
    // With the leaf going first the turn is the key's to the frame the leaf lies in; without, the reader turns its page
    // at the key as it always did, and what is asserted is the leaf's time in the air.
    const from0 = LEAF_FIRST ? input : input && marked('nr-b3-leaf-up').find(e => e.ts >= input.ts)
    const busy = []
    if (from0 && lies) {
      let end = -1
      for (const e of events.filter(e => e.pid === input.pid && e.tid === input.tid && e.ph === 'X' && /RunTask$/.test(e.name)).sort((a, b) => a.ts - b.ts || b.dur - a.dur)) {
        if (e.ts < end) continue // one task under two names
        end = e.ts + (e.dur ?? 0)
        if (end > from0.ts && e.ts < lies.ts && Math.min(e.dur ?? 0, e.tdur ?? e.dur ?? 0) > LONG * 1000) busy.push([Math.round((e.ts - from0.ts) / 1000), Math.round(e.dur / 1000), Math.round((e.tdur ?? e.dur) / 1000)])
      }
    }
    const log = await page.evaluate(first => {
      const m = window.__mt, B = window.__book3d, t0 = m.input.find(([type]) => type === first)?.[1]
      const at = name => m.marks.find(([n, t]) => n === name && t >= t0 - 1)?.[1]
      const up = at('nr-b3-leaf-up'), down = at('nr-b3-leaf-down'), turned = at('nr-b3-page-turned')
      const inAir = list => list.filter(([t, d = 0]) => t + d > (B.leafFirst ? t0 : up) && t < down)
      return {
        t0, up: up - t0, down: down - t0, turned: turned === undefined ? null : turned - t0, counts: { ...B.counts }, sharp: window.__sharp.atRest,
        long: inAir(m.long).map(([t, d]) => [Math.round(t - t0), Math.round(d)]), loads: inAir(m.loads).map(([, px]) => +(px / 1e6).toFixed(2)), sizes: inAir(m.sizes).length,
        lies: [0, 1].map(sd => { const p = B.pictures.find(q => q.texture === B.stage.showing(sd)); return p ? { whole: !p.missing && !!p.print && !p.texture.userData.blank, leaf: p.texture.userData.leaf } : null }),
      }
    }, first)
    const to = await folio(), placeAfter = await savedPlace()
    const went = !LEAF_FIRST || log.counts.first - before.first === 1
    ok(`${label}: its pages were printed ahead${LEAF_FIRST ? ', and the leaf went first' : ''}`, ahead && went, { ahead, first: log.counts.first - before.first, lost: log.counts.firstLost - before.firstLost })
    ok(`${label}: no texture over ${LOAD_MAX} megapixels is sent while the leaf is in the air`, log.loads.every(px => px <= LOAD_MAX), { megapixels: log.loads })
    ok(`${label}: the drawing buffer is not resized in the air, and the leaf lies in a frame drawn at full size`, log.sizes === 0 && log.sharp === true, { resized: log.sizes, sharp: log.sharp })
    ok(`${label}: no page is printed while the leaf is in the air`, log.counts.leafPrints === before.leafPrints, { leafPrints: log.counts.leafPrints - before.leafPrints })
    ok(`${label}: the reader turned one spread${LEAF_FIRST ? ', after the leaf lay' : ''}`, to === from + 2 * dir && (!LEAF_FIRST || log.turned !== null && log.turned >= log.down), { from, to, leafDown: Math.round(log.down), pageTurned: log.turned === null ? null : Math.round(log.turned) })
    ok(`${label}: the pages it turned to lie there, printed whole`, log.lies.every(f => f?.whole) && log.lies[0].leaf === log.lies[1].leaf - 1, log.lies)
    ok(`${label}: the place the reader keeps is the new page's`, placeBefore !== null && placeAfter !== placeBefore, { kept: placeBefore !== null })
    // Without the leaf going first the reader has turned its own page before the leaf flies, and what that turn sets
    // off (the next pages laid out, LabDesktopPaginator; React's own later work) runs under the leaf, as it did before
    // this check: counted and printed, asserted only with the leaf going first.
    if (LEAF_FIRST) ok(`${label}: no long task from the ${first === 'click' ? 'click' : 'key'} to the frame the leaf lies in`, went && !!from0 && !!lies && busy.length === 0, { 'at, ms, of the processor': busy, 'as the page saw them (at, ms)': log.long })
    else { ok(`${label}: the leaf's time in the air is in the trace`, !!from0 && !!lies); console.log(`     ${label}: long tasks under the leaf (at, ms, of the processor; not asserted, the reader's own work after its turn): ${JSON.stringify(busy)}`) }
    console.log(`     ${label}: pages printed again for a drawing that came late: ${log.counts.late - before.late}`)
    return { soon: went && log.up >= 0 && log.up <= LONG, up: Math.round(log.up) }
  }
  /** Three turns of one kind: the leaf up at once in two of them at least. */
  async function turns(label, dir, first, act, before = async () => {}) {
    const runs = []
    for (let i = 0; i < 3; i++) { await before(i); runs.push(await turn(`${label} ${i + 1}`, dir, first, act)) }
    if (LEAF_FIRST) ok(`${label}: the leaf is in the air within ${LONG} ms`, runs.filter(r => r.soon).length >= 2, runs.map(r => r.up))
    else console.log(`     ${label}: ${first} to the leaf going up, ms: ${runs.map(r => r.up).join(', ')} (not asserted: the reader turns its page first)`)
  }

  // The way the reader goes is forward: one turn by the old road, after which the spread ahead is printed.
  await page.keyboard.press('ArrowRight')
  await rested(1)
  // --only place, --only rest: that part alone (the turns before it take most of the check's time).
  if (!ONLY_PLACE && !ONLY_REST) {

  // ---- A key
  await turns('a key turn', 1, 'keydown', () => page.keyboard.press('ArrowRight'))

  // ---- A click on the page's edge
  const edge = () => page.evaluate(() => { const s = window.__book3d.stage, [x0, y0] = s.seenAt(1, 1, 0), [x1, y1] = s.seenAt(1, 1, 1); return { x: Math.round(Math.min(x0, x1) - 8), y: Math.round((y0 + y1) / 2) } })
  await turns('a click on the edge', 1, 'click', async () => { const at = await edge(); await page.mouse.move(at.x, at.y); await page.waitForTimeout(500); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up() })

  // ---- A spread full of marks: six highlights and two notes on the spread ahead, then turned to from the one before it
  await park()
  const wordsAt = (p, fromWord, toWord) => page.evaluate(({ p, fromWord, toWord }) => {
    const all = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index]')].filter(e => e.getBoundingClientRect().width)
    const paragraphs = [...new Set(all.map(e => e.dataset.paragraphIndex))], w = all.filter(e => e.dataset.paragraphIndex === paragraphs[p])
    const a = w[fromWord]?.getBoundingClientRect(), b = w[Math.min(toWord, w.length - 1)]?.getBoundingClientRect()
    return a && b && Math.abs(a.top - b.top) < 4 ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } : a ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: a.right + 40, y1: a.top + a.height / 2 } : null
  }, { p, fromWord, toWord })
  const drag = async at => {
    await page.mouse.move(at.x0, at.y0); await page.mouse.down()
    for (let i = 1; i <= 10; i++) { await page.mouse.move(at.x0 + (at.x1 - at.x0) * i / 10, at.y0 + (at.y1 - at.y0) * i / 10); await page.waitForTimeout(25) }
    await page.mouse.up()
    return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 5000 }).then(() => true, () => false)
  }
  async function markSpread() {
    let highlights = 0, notes = 0
    for (const p of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const at = await wordsAt(p, 0, 5)
      if (!at || !await drag(at)) { await page.keyboard.press('Escape'); continue }
      if (highlights < 6) { if (await page.click('[data-testid="nr-selection-highlight"]', { timeout: 5000 }).then(() => true, () => false)) highlights++ }
      else if (await page.click('[data-testid="nr-selection-note"]', { timeout: 5000 }).then(() => true, () => false)) {
        if (await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)) { await page.keyboard.type('A note of my own'); await page.waitForTimeout(300); await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]').catch(() => {}); notes++ }
      }
      await page.keyboard.press('Escape'); await page.waitForTimeout(500); await park()
    }
    return { highlights, notes }
  }
  const still = () => page.waitForFunction(() => { const B = window.__book3d; return B.on && !B.stage.airborne && !document.querySelector('.nr-leaf-layer > *') }, null, { timeout: 60000 }).catch(() => {})
  /** A turn that is only to get somewhere: made, and lain. */
  const go = async key => { await still(); await page.waitForTimeout(400); const from = await folio(); await page.keyboard.press(key); await page.waitForFunction(from => Math.max(...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0))) !== from, from, { timeout: 30000 }).catch(() => {}); await still(); await page.waitForTimeout(800) }
  const marked = await markSpread()
  ok('the spread ahead carries six highlights and two notes', marked.highlights === 6 && marked.notes === 2, marked)
  const drawn = await page.evaluate(() => ({ strokes: document.querySelectorAll('.lab-page-wrap .lab-highlight-stroke:not([data-highlight-id="nr-first-pass"])').length, notes: document.querySelectorAll('.nr-margin-number[data-kind="note"]').length }))
  ok('and they are drawn on it', drawn.strokes >= 6 && drawn.notes >= 2, drawn)
  // Back two spreads and on one: the marked spread is then the one ahead, the way the reader goes.
  await turns('a key turn onto the marked spread', 1, 'keydown', () => page.keyboard.press('ArrowRight'), async () => { await go('ArrowLeft'); await go('ArrowLeft'); await go('ArrowRight') })
  {
    const shown = await page.evaluate(() => ({ strokes: document.querySelectorAll('.lab-page-wrap .lab-highlight-stroke:not([data-highlight-id="nr-first-pass"])').length, notes: document.querySelectorAll('.nr-margin-number[data-kind="note"]').length }))
    ok('the marked spread lies there with its marks', shown.strokes >= 6 && shown.notes >= 2, shown)
  }

  // ---- A change of theme: what was printed ahead was printed on the other paper
  await rested(1)
  {
    const ground = () => page.evaluate(() => { const B = window.__book3d; return [0, 1].map(sd => { const p = B.pictures.find(q => q.texture === B.stage.showing(sd)); if (!p) return null; const d = p.canvas.getContext('2d').getImageData(6, 6, 1, 1).data; return Math.round((d[0] + d[1] + d[2]) / 3) }) })
    const light = await ground()
    const left = await page.evaluate(() => { const B = window.__book3d, had = B.ahead.length; document.querySelector('.lab').dataset.theme = 'dark'; return { had, has: B.ahead.length } })
    ok('a change of theme leaves no spread printed ahead', left.had === 1 && left.has === 0, left)
    const again = await rested(1)
    const before = await page.evaluate(() => ({ ...window.__book3d.counts }))
    await park()
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(first => window.__book3d.counts.first > first && !window.__book3d.stage.airborne && !document.querySelector('.nr-leaf-layer > *'), before.first, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1200)
    const dark = await ground()
    ok('the spread is printed ahead again on the new paper, and the turn after shows it', again && light.every(v => v > 150) && dark.every(v => v !== null && v < 90), { again, light, dark })
  }

  }

  // ---- The place. The reader's page turns when the leaf lies: whatever is done while it is in the air, the place kept
  // is the page the leaf went to, as it was when the turn was made at the key. Only with the leaf going first: without,
  // the turn is made at the key, and the place with it, as the reader's own position checks assert.
  if (!LEAF_FIRST) console.log('     the place under a leaf gone first: not run, the leaf does not go first')
  else if (!ONLY_REST) {
    const URL3D = `${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`
    const parts = at => at?.split(':').map(Number) ?? []
    const before = (a, b) => { const [ac, ap, aw] = parts(a), [bc, bp, bw] = parts(b); return ac < bc || (ac === bc && (ap < bp || (ap === bp && aw < bw))) }
    const folioOf = on => on.evaluate(() => Math.max(...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0))))
    const lain = on => on.waitForFunction(() => { const B = window.__book3d; return B?.on && !B.stage.airborne && !document.querySelector('.nr-leaf-layer > *') }, null, { timeout: 60000 }).catch(() => {})
    /** A turn that is only to get somewhere, on any tab. */
    const step = async (on, key) => { await lain(on); await on.waitForTimeout(400); const from = await folioOf(on); await on.keyboard.press(key); await on.waitForFunction(from => Math.max(...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0))) !== from, from, { timeout: 30000 }).catch(() => {}); await lain(on); await on.waitForTimeout(800) }
    /** Three spreads running from the next one, A, B, C: their places and A's and B's numbers; the reader is left on A, come to by a turn forward (so B is the spread printed ahead). */
    const three = async on => {
      await step(on, 'ArrowRight'); const A = await placeOf(on), folioA = await folioOf(on)
      await step(on, 'ArrowRight'); const B = await placeOf(on), folioB = await folioOf(on)
      await step(on, 'ArrowRight'); const C = await placeOf(on)
      for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowRight']) await step(on, key)
      return { A, B, C, folioA, folioB, told: !!A && !!B && !!C && before(A, B) && before(B, C) && await placeOf(on) === A }
    }
    /** From B back to A by a turn forward (back two, on one). */
    const again = async on => { for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowRight']) await step(on, key) }
    /** On A with B printed ahead: the key, the clock slowed so the leaf stays up; what is so a quarter second after. */
    const up = async on => {
      await lain(on)
      const ahead = await on.waitForFunction(() => window.__book3d.ahead.includes(1), null, { timeout: 90000, polling: 100 }).then(() => true, () => false)
      await on.mouse.move(720, 30); await on.waitForTimeout(600)
      const first = await on.evaluate(() => { window.__mt.slow(12); return window.__book3d.counts.first })
      await on.keyboard.press('ArrowRight')
      await on.waitForTimeout(250)
      return { ahead, ...await on.evaluate(first => ({ went: window.__book3d.counts.first - first === 1, inAir: window.__book3d.stage.airborne > 0 }), first), place: await placeOf(on) }
    }
    const down = async on => { await on.evaluate(() => window.__mt?.slow(1)).catch(() => {}); await on.waitForFunction(() => { const B = window.__book3d; return !B?.stage || (!B.stage.airborne && !document.querySelector('.nr-leaf-layer > *')) }, null, { timeout: 30000 }).catch(() => {}); await on.waitForTimeout(1500) }
    const open3d = async on => { await readerReady(on); await on.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 45000 }).catch(() => {}); await on.evaluate(() => { window.__mt.dry = true }); await on.waitForTimeout(1500) }
    const flying = air => air.ahead && air.went && air.inAir

    await page.evaluate(() => { document.querySelector('.lab').dataset.theme = 'light' })
    let at = await three(page)
    ok('the places of three spreads running are told apart', at.told, at)

    // The book switcher opened under the leaf.
    let air = await up(page)
    await page.mouse.move(720, 30, { steps: 3 }); await page.waitForTimeout(300)
    await page.click('[data-testid="nr-header-title"]', { timeout: 8000 }).catch(() => {})
    const atPress = await savedPlace()
    await down(page)
    ok('the book switcher opened with the leaf in the air: the place is the page it went to', flying(air) && air.place === at.A && atPress === at.B && await savedPlace() === at.B, { air, atPress, after: await savedPlace(), B: at.B })
    await page.keyboard.press('Escape'); await page.waitForTimeout(800)

    // Reloaded as the leaf lies.
    await again(page)
    air = await up(page)
    await page.evaluate(() => window.__mt.slow(1))
    await page.waitForFunction(() => window.__mt.marks.some(([name]) => name === 'nr-b3-leaf-down'), null, { timeout: 30000, polling: 'raf' }).catch(() => {})
    await page.reload(); await open3d(page)
    ok('reloaded as the leaf lies: the reader opens on the page it went to', air.ahead && air.went && air.place === at.A && await savedPlace() === at.B && await folioOf(page) === at.folioB, { air, place: await savedPlace(), folio: await folioOf(page), B: at.B, folioB: at.folioB })

    // Scroll chosen under the leaf.
    at = await three(page)
    air = await up(page)
    await page.mouse.move(720, 30, { steps: 3 }); await page.waitForTimeout(300)
    await page.click('[data-testid="nr-header-aa"]', { timeout: 8000 }).catch(() => {})
    await page.click('[data-testid="nr-option"][data-option="margin"]', { timeout: 15000 }).catch(() => {})
    await page.evaluate(() => window.__mt.slow(1)); await page.waitForTimeout(3500)
    const scrolled = await savedPlace(), layout = await page.evaluate(() => document.querySelector('.lab')?.dataset.nrLayout)
    ok('Scroll chosen with the leaf in the air: the place is on the pages it went to', at.told && flying(air) && air.place === at.A && layout !== 'spread' && !!scrolled && !before(scrolled, at.B) && before(scrolled, at.C), { air, layout, scrolled, ...at })
    await page.keyboard.press('Escape').catch(() => {})
    await page.evaluate(() => localStorage.removeItem('tinct:reader-desktop-layout'))
    await page.goto(URL3D); await open3d(page)

    // A chapter chosen from the contents under the leaf.
    at = await three(page)
    air = await up(page)
    await page.mouse.move(720, 30, { steps: 3 }); await page.waitForTimeout(300)
    await page.click('[data-testid="nr-header-chapter"]', { timeout: 8000 }).catch(() => {})
    const opened = await savedPlace()
    const row = page.locator('[data-testid="nr-contents-row"]:not(.is-front)').nth(4)
    await row.waitFor({ timeout: 8000 }).catch(() => {})
    const named = Number(await row.getAttribute('data-chapter', { timeout: 3000 }).catch(() => null))
    await row.click({ timeout: 8000 }).catch(() => {})
    await down(page); await page.waitForTimeout(2500)
    const chosen = await savedPlace()
    ok('the contents opened and a chapter pressed with the leaf in the air: the page it went to is kept first, and never the page before it again', at.told && flying(air) && air.place === at.A && opened === at.B && !!chosen && chosen !== at.A && (chosen === at.B || parts(chosen)[0] !== parts(at.B)[0] || !before(chosen, at.B)), { air, opened, chosen, named, A: at.A, B: at.B })
    await page.keyboard.press('Escape').catch(() => {}); await lain(page)

    // The page left with the leaf in the air (a tab closed, a link followed: the page is told it is hidden).
    at = await three(page)
    air = await up(page)
    await page.goto(`${origin}/about.html`)
    await page.waitForTimeout(1000)
    await page.goto(URL3D); await open3d(page)
    ok('the page left with the leaf in the air: the place kept is the page it went to, and the reader opens there', at.told && flying(air) && air.place === at.A && await savedPlace() === at.B && await folioOf(page) === at.folioB, { air, place: await savedPlace(), folio: await folioOf(page), B: at.B, folioB: at.folioB })
  }
  // ---- 8. At rest after turns: the page goes on answering
  if (!ONLY_PLACE) {
    const REST_MS = 50_000, LATE_MS = 5000
    const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 1, 0, 0), local: {} } })
    await context.addInitScript(() => { sessionStorage.setItem('tinct:book3d-opened', 'bible') })
    const page = await context.newPage()
    page.on('pageerror', error => ok('at rest: no page error', false, error.message))
    await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`)
    await readerReady(page)
    const stands = await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 60000 }).then(() => true, () => false)
    ok('at rest: the 3D book stands, drawn for real', stands)
    if (stands) {
      const lain = () => page.waitForFunction(() => !window.__book3d.stage.airborne && !document.querySelector('.nr-leaf-layer > *'), null, { timeout: 120000 }).catch(() => {})
      await page.waitForTimeout(3000)
      for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500); await lain() }
      await page.evaluate(() => { const beat = window.__beat = { last: performance.now(), late: [], beats: 0 }; setInterval(() => { const now = performance.now(); beat.beats++; if (now - beat.last > 1000) beat.late.push([Math.round(beat.last), Math.round(now - beat.last)]); beat.last = now }, 100) })
      const from = Date.now()
      let lifts = 0
      while (Date.now() - from < REST_MS) {
        const edge = await page.evaluate(() => [window.__book3d.stage.seenAt(1, 1, 0), window.__book3d.stage.seenAt(1, 1, 1)])
        await page.mouse.move((edge[0][0] + edge[1][0]) / 2 + 16, edge[0][1] + (edge[1][1] - edge[0][1]) * (lifts % 2 ? 0.5 : 0.12), { steps: 3 })
        lifts++
        await page.waitForTimeout(4000)
        await page.mouse.move(720, 40); await page.waitForTimeout(2500)
      }
      const beat = await page.evaluate(() => { const b = window.__beat; return { beats: b.beats, late: b.late, now: Math.round(performance.now() - b.last) } })
      const worst = Math.max(beat.now, 0, ...beat.late.map(([, ms]) => ms))
      ok(`at rest after two turns, ${REST_MS / 1000} s with ${lifts} edge lifts: the page's heartbeat is never over ${LATE_MS / 1000} s late`, beat.beats > 50 && worst <= LATE_MS, { worstMs: worst, lateOver1s: beat.late, beats: beat.beats, watchedMs: Date.now() - from })
    }
    await context.close()
  }
} catch (error) {
  ok('the check ran', false, String(error?.stack ?? error).slice(0, 600))
} finally {
  await browser.close()
  close()
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
