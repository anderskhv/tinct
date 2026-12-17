#!/usr/bin/env node
/**
 * The desktop book on the spread (owner, Anders, 16 Dec 2026, his recording of a Bible page turn and screenshot 2;
 * audit 2 F4; the plate speed report of 16 Dec 2026). Switch on, built dist served on 127.0.0.1, every other host
 * stubbed, headless Chromium.
 *
 *   L1  the turning leaf keeps the page's exact height: its strips' bounding box, sampled every frame of a turn forward
 *       and back on the Bible's spread, never reaches above the page's head or below its foot (it reached 26–56 px past
 *       them in perspective: "the left page becomes too big (height) when it turns")
 *   L2  the turning leaf shows only the faces that face the reader, in Chromium and WebKit: sampled every frame of a
 *       turn forward and back, no strip is shown while it faces away (its normal points from the reader) and exactly
 *       one face of each strip is shown (computed visibility and opacity). WebKit did not honour backface-visibility on the strips, so past 90° the old
 *       page showed mirrored over the new one (release review, 16 Dec 2026); the faces now swap in the keyframes
 *   P1  the book stands 12 px lower ("slightly closer to the bottom, slightly further from the top"): at 1280 × 800,
 *       1440 × 900 and 1920 × 1080 the book is at y 76, H − 130 high, W − 128 wide (at most 1712; Anders's round-2 pick, 17 Dec 2026: option c, 4 px higher); the foot line 17 px
 *       under the pages, inside the window; beside docked chat it keeps y 76 and its full height
 *   H1  the plate takes over without a flash (audit 2 F4): data-nr-plate goes "painting" → "fading" → "ready"; while
 *       "painting" the canvas is drawn but transparent and the CSS book is whole; "fading" comes at least two frames
 *       after the draw; nothing moves (no layout shift, the book's box the same in every state); at "ready" the CSS
 *       book's board is gone
 *   S1  the plate draws once at load with no pixel read-back (the paper gain is baked into pages-shade.webp); chat
 *       docked and closed again puts the earlier picture back by a copy, not a draw, and it is the same picture to the
 *       pixel; the draw times are printed
 *   R1  no running heads (owner, Anders, 16 Dec 2026: "we should actually cut these top headers, except for compare mode
 *       where they are serving a purpose"): none on the spread, its front matter or the margin reader, in Book, Light,
 *       White, Dark and e-ink; in Compare one on each page, naming its edition
 *
 *   node scripts/check-new-reader-desktop-book.mjs [--base http://127.0.0.1:3210/reader]
 * L1 and P1 serve the built dist themselves; the chat cases (P1 docked, H1, S1) use the state page (scripts/reader-states/
 * serve.mjs) at --base, whose fixture F315 is the spread with chat available.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }
const GALATIANS_1 = 1092 // check-new-reader-chapter-turn.mjs
const args = process.argv.slice(2)
const STATE_BASE = args.indexOf('--base') >= 0 ? args[args.indexOf('--base') + 1] : 'http://127.0.0.1:3210/reader'

/** Before any script of the page: the plate's states as they come, the frames between them, layout shifts and read-backs. */
function watchPlate() {
  const w = window.__plate = { states: [], frames: 0, shifts: [], reads: 0 }
  const tick = () => { w.frames++; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  const original = CanvasRenderingContext2D.prototype.getImageData
  CanvasRenderingContext2D.prototype.getImageData = function (...args) { if (!window.__plateChecking) w.reads++; return original.apply(this, args) }
  try { new PerformanceObserver(list => { for (const e of list.getEntries()) w.shifts.push(e.value) }).observe({ type: 'layout-shift', buffered: true }) } catch { /* none */ }
  new MutationObserver(() => {
    const book = document.querySelector('.nr-book')
    const state = book?.dataset.nrPlate ?? 'none'
    if (w.states.length && w.states[w.states.length - 1].state === state) return
    const canvas = document.querySelector('.nr-book-plate')
    const cloth = book?.querySelector(':scope > .nr-cloth')
    const box = book?.getBoundingClientRect()
    let drawn = null
    if (canvas && canvas.width > 0 && box) {
      window.__plateChecking = true
      try {
        // The middle of the left page: the drawn paper is opaque there once the canvas is drawn.
        const k = canvas.width / (canvas.clientWidth || 1)
        const c = canvas.getBoundingClientRect()
        const x = Math.round((box.left - c.left + box.width / 4) * k), y = Math.round((box.top - c.top + box.height / 2) * k)
        drawn = canvas.getContext('2d').getImageData(x, y, 1, 1).data[3]
      } catch { drawn = null }
      window.__plateChecking = false
    }
    w.states.push({
      state, frame: w.frames, at: performance.now(), drawn,
      canvasOpacity: canvas ? getComputedStyle(canvas).opacity : null,
      canvasDisplay: canvas ? getComputedStyle(canvas).display : null,
      clothPaint: cloth ? getComputedStyle(cloth).backgroundImage !== 'none' : null,
      blockDisplay: book?.querySelector(':scope > .nr-block') ? getComputedStyle(book.querySelector(':scope > .nr-block')).display : null,
      box: box && [box.x, box.y, box.width, box.height].map(v => Math.round(v * 10) / 10),
    })
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-nr-plate'], childList: true })
}

async function settled(page) {
  await page.waitForFunction(() => document.querySelector('.nr-book')?.dataset.nrPlate === 'ready', null, { timeout: 60000 })
  await page.waitForTimeout(800)
}

/** A fixture of the state page (chat works there), watched from its first script. */
async function openState(state) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  const host = new URL(STATE_BASE).host
  await context.route('**/*', route => { const url = new URL(route.request().url()); return url.protocol === 'data:' || url.protocol === 'blob:' || url.host === host ? route.continue() : route.abort() })
  await context.addInitScript(watchPlate)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${STATE_BASE}?state=${state}`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await settled(page)
  return { context, page, errors }
}

async function open(handoff, viewport = { width: 1440, height: 900 }) {
  const context = await readerContext(browser, origin, { viewport, init: { handoff } })
  await context.addInitScript(watchPlate)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await settled(page)
  return { context, page, errors }
}

/** Every frame of one turn: the top and bottom of the turning strips, against the page's head and foot. */
async function leafDuring(page, key) {
  await page.evaluate(() => {
    window.__leaf = new Promise(resolve => {
      const out = []
      const t0 = performance.now()
      const tick = () => {
        let top = Infinity, bottom = -Infinity
        for (const strip of document.querySelectorAll('.nr-leaf-layer .nr-strip')) {
          const b = strip.getBoundingClientRect()
          if (b.width > 0.5) { top = Math.min(top, b.top); bottom = Math.max(bottom, b.bottom) }
        }
        if (Number.isFinite(top)) out.push({ t: Math.round(performance.now() - t0), top, bottom })
        if (performance.now() - t0 < 1600) requestAnimationFrame(tick)
        else {
          const p = document.querySelector('.nr-page.is-left').getBoundingClientRect()
          resolve({ head: p.top, foot: p.bottom, frames: out })
        }
      }
      requestAnimationFrame(tick)
    })
  })
  await page.keyboard.press(key)
  const sample = await page.evaluate(() => window.__leaf)
  const over = sample.frames.reduce((m, f) => Math.max(m, sample.head - f.top, f.bottom - sample.foot), 0)
  return { frames: sample.frames.length, over: Math.round(over * 100) / 100, head: sample.head, foot: sample.foot }
}

// ---- L1: the turning leaf keeps the page's height (the Bible on the spread, as in the owner's recording) ----
{
  const { context, page, errors } = await open(handoffAt('bible', GALATIANS_1 + 2, 0, 0, 'bsb-en'))
  for (const key of ['ArrowRight', 'ArrowLeft']) {
    const leaf = await leafDuring(page, key)
    ok(`L1 ${key === 'ArrowRight' ? 'forward' : 'back'}: the turning leaf never reaches past the page's head or foot (overshoot ≤ 0.5 px over every frame)`, leaf.frames >= 5 && leaf.over <= 0.5, leaf)
    await page.waitForTimeout(900)
  }
  ok('L1: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- L2: each strip shows the face that faces the reader, and only that one, in every frame (Chromium and WebKit) ----
for (const [name, engine] of [['Chromium', null], ['WebKit', webkit]]) {
  const own = engine ? await markInternal(await engine.launch({ headless: true })) : browser
  const context = await readerContext(own, origin, { init: { handoff: handoffAt('moby-dick', 1, 0) } })
  // Headless WebKit draws a frame of the turn only every 100–300 ms here: its turn runs at a tenth of the speed, so every
  // part of the turn is sampled (the same keyframes, met in the same order).
  const slow = engine ? 10 : 1
  if (slow > 1) await context.addInitScript(rate => {
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) { const a = animate.apply(this, args); if (this.closest?.('.nr-leaf-layer')) a.playbackRate = rate; return a }
  }, 1 / slow)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  for (const [turn, key] of ['ArrowRight', 'ArrowRight', 'ArrowLeft'].entries()) {
    await page.evaluate(window_ms => {
      window.__faces = new Promise(resolve => {
        const out = []
        const t0 = performance.now()
        const tick = () => {
          const strips = [...document.querySelectorAll('.nr-leaf-layer .nr-strip')]
          if (strips.length) {
            const shown = strips.filter(strip => { const cs = getComputedStyle(strip); return cs.visibility !== 'hidden' && Number(cs.opacity) > 0.5 })
            const away = shown.filter(strip => { const t = getComputedStyle(strip).transform; return t !== 'none' && new DOMMatrix(t).m33 < -1e-3 }).length
            out.push({ t: Math.round(performance.now() - t0), strips: strips.length, shown: shown.length, away })
          }
          if (performance.now() - t0 < window_ms) requestAnimationFrame(tick)
          else resolve(out)
        }
        requestAnimationFrame(tick)
      })
    }, 1000 * slow + 600)
    await page.keyboard.press(key)
    const frames = await page.evaluate(() => window.__faces)
    const bad = frames.filter(f => f.away > 0 || f.shown * 2 !== f.strips)
    ok(`L2 ${name} turn ${turn + 1} ${key === 'ArrowRight' ? 'forward' : 'back'}: every frame shows one face per strip, none facing away`, frames.length >= 5 && bad.length === 0,
      { frames: frames.length, bad: bad.length, first: bad[0] ?? null })
    await page.waitForTimeout(900 * slow)
  }
  ok(`L2 ${name}: no page error`, errors.length === 0, errors)
  await context.close()
  if (engine) await own.close()
}

// ---- P1: where the book stands ----
for (const viewport of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  const { context, page, errors } = await open(handoffAt('moby-dick', 3, 0, 0, 'original-en'), viewport)
  const g = await page.evaluate(() => {
    const r = s => { const b = document.querySelector(s)?.getBoundingClientRect(); return b && { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom } }
    return { header: r('[data-testid="nr-header"]'), book: r('[data-testid="nr-book"]'), foot: r('.nr-foot.is-desktop') }
  })
  const { width: W, height: H } = viewport
  const w = Math.min(1712, W - 128)
  ok(`P1 ${W} × ${H}: the book at y 76, H − 130 high, W − 128 wide, centred [owner, 17 Dec 2026]`,
    !!g.book && Math.abs(g.book.y - 76) < 0.6 && Math.abs(g.book.h - (H - 130)) < 0.6 && Math.abs(g.book.w - w) < 0.6 && Math.abs(g.book.x - (W - w) / 2) < 0.6, g.book)
  ok(`P1 ${W} × ${H}: the foot line 17 px under the pages, inside the window`, !!g.foot && Math.abs(g.foot.y - (g.book.bottom + 17)) < 0.6 && g.foot.bottom <= H, g.foot)
  ok(`P1 ${W} × ${H}: no page error`, errors.length === 0, errors)
  await context.close()
}

// ---- H1 and S1: the hand-over to the plate, and its speed; P1 beside docked chat ----
{
  const { context, page, errors } = await openState('F315')
  const w = await page.evaluate(() => window.__plate)
  const seq = w.states.map(s => s.state).filter(s => s !== 'none')
  ok('H1: the plate goes painting → fading → ready', seq.join('>') === 'painting>fading>ready', w.states.map(s => s.state))
  const painting = w.states.find(s => s.state === 'painting')
  const fading = w.states.find(s => s.state === 'fading')
  const ready = w.states.find(s => s.state === 'ready')
  ok('H1: while painting, the canvas is drawn (opaque paper mid-page) but transparent, and the CSS book is whole',
    !!painting && painting.drawn === 255 && painting.canvasOpacity === '0' && painting.canvasDisplay === 'block' && painting.clothPaint === true && painting.blockDisplay !== 'none', painting)
  ok('H1: the CSS book starts to go at least two frames after the draw', !!painting && !!fading && fading.frame - painting.frame >= 2, { painting: painting?.frame, fading: fading?.frame })
  ok('H1: at ready the CSS book\'s board is gone and the canvas shows in full', !!ready && ready.clothPaint === false && ready.canvasOpacity === '1' && ready.blockDisplay === 'none', ready)
  const boxes = new Set(w.states.filter(s => s.box).map(s => s.box.join(',')))
  ok('H1: nothing moves: one book box through every state, no layout shift', boxes.size === 1 && w.shifts.every(v => v < 0.001), { boxes: [...boxes], shifts: w.shifts })

  const marks = () => page.evaluate(() => performance.getEntriesByType('mark').filter(m => m.name.startsWith('nr-plate-')).map(m => ({ name: m.name, at: m.startTime })))
  const atLoad = await marks()
  const draws = atLoad.filter(m => m.name === 'nr-plate-draw')
  ok('S1: one plate draw at load, with no pixel read-back (the paper gain is in the file)', draws.length === 1 && w.reads === 0, { marks: atLoad.map(m => m.name), reads: w.reads })
  const picture = () => page.evaluate(() => {
    window.__plateChecking = true
    const c = document.querySelector('.nr-book-plate')
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    window.__plateChecking = false
    let h = 2166136261
    for (let i = 0; i < d.length; i += 1) h = Math.imul(h ^ d[i], 16777619)
    return `${c.width}x${c.height}:${h >>> 0}`
  })
  const rest = await picture()
  await page.keyboard.press('c')
  await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 30000 })
  await page.waitForTimeout(1500)
  const docked = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-book"]').getBoundingClientRect(); return { y: b.y, h: b.height } })
  ok('P1 1440 × 900, chat docked: the book keeps y 76 and its full height', Math.abs(docked.y - 76) < 0.6 && Math.abs(docked.h - 770) < 0.6, docked)
  const dockedPicture = await picture()
  await page.click('[data-testid="nr-chat-close"]')
  await page.waitForSelector('[data-testid="nr-chat"]', { state: 'detached', timeout: 30000 })
  await page.waitForTimeout(1500)
  const back = await picture()
  const after = (await marks()).slice(atLoad.length).map(m => m.name)
  ok('S1: chat docked is drawn once; closed again, the earlier picture comes back by a copy, not a draw', after.filter(n => n === 'nr-plate-draw').length === 1 && after.includes('nr-plate-copy'), after)
  ok('S1: the picture put back is the picture drawn at rest, to the pixel', back === rest && dockedPicture !== rest, { rest, dockedPicture, back })
  const times = await page.evaluate(() => {
    const m = performance.getEntriesByType('mark').filter(x => x.name === 'nr-plate-draw' || x.name === 'nr-plate-drawn')
    const out = []
    for (let i = 0; i + 1 < m.length; i++) if (m[i].name === 'nr-plate-draw' && m[i + 1].name === 'nr-plate-drawn') out.push(Math.round(m[i + 1].startTime - m[i].startTime))
    return out
  })
  console.log(`     plate draw times (ms, this machine): ${JSON.stringify(times)}`)
  ok('H1/S1: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- R1: running heads only in Compare ----
for (const theme of ['theme=book', 'theme=light', 'theme=white', 'theme=dark', 'theme=light&eink=1']) {
  for (const [state, layout] of [['F021', 'spread'], ['F017', 'margin front matter'], ['F019', 'margin'], ['F323', 'compare']]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
    const host = new URL(STATE_BASE).host
    await context.route('**/*', route => { const url = new URL(route.request().url()); return url.protocol === 'data:' || url.protocol === 'blob:' || url.host === host ? route.continue() : route.abort() })
    const page = await context.newPage()
    await page.goto(`${STATE_BASE}?state=${state}&${theme}`)
    await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
    await page.waitForTimeout(600)
    const heads = await page.evaluate(() => [...document.querySelectorAll('.nr-running-head')].filter(h => !h.closest('.nr-leaf-layer')).map(h => {
      const r = h.getBoundingClientRect()
      return { text: h.textContent.trim(), shown: r.width > 0 && r.height > 0 && getComputedStyle(h).visibility !== 'hidden' }
    }))
    const shown = heads.filter(h => h.shown && h.text)
    if (layout === 'compare') ok(`R1 ${layout}, ${theme}: a running head on each page, naming its edition`, shown.length === 2 && shown.every(h => h.text.length > 0), heads)
    else ok(`R1 ${layout}, ${theme}: no running head`, shown.length === 0, heads)
    await context.close()
  }
}

await browser.close()
await close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
