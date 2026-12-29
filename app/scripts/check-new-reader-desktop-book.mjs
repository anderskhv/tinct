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
 *   H2  a book the reader comes back to from the library is shown once (owner feedback 18 Dec 2026: "a returning book
 *       flickers quite a bit"): arriving from /library, the entry hold (data-nr-enter="hold": the room's colour over
 *       the reader) is on from the book's first layout, before any word; under it data-nr-plate goes "painting" →
 *       "ready" with the canvas drawn; the cover comes off (data-nr-enter="in", once) at least two frames after
 *       "ready" with the page's words in place and is then removed; nothing moves; and in every painted frame the
 *       reader is either under the cover or whole (plate ready, the page's words in place). A reload (no referrer)
 *       loads as in H1, with no hold
 *   H4  the first cover is the finished one (Anders, 28 Dec 2026: "the book changes design in the first few secs"): on a
 *       direct load the book never fades, hides or moves while its words arrive, and its rims keep their colour (within
 *       16 levels) when the photograph takes over; a brown and a green book, and Dark
 *   S1  the plate draws once at load with no pixel read-back (the paper gain is baked into pages-shade.webp); chat
 *       docked and closed again puts the earlier picture back by a copy, not a draw, and it is the same picture to the
 *       pixel; the draw times are printed
 *   R1  no running heads (owner, Anders, 16 Dec 2026: "we should actually cut these top headers, except for compare mode
 *       where they are serving a purpose"): none on the spread, its front matter or the margin reader, in Book, Light,
 *       White, Dark and e-ink; in Compare one on each page, naming its edition
 *   T1  a turn of the spread, frame by frame (Anders, 17 Dec 2026: "the pages expand to fill the pages … the center of
 *       the book jumps up"): the turn's animations are held and stepped through, in Chromium and WebKit, forward from a
 *       chapter's first page, forward again and back. In every frame no pixel off the paper differs from the book at
 *       rest (before or after the turn): nothing on the desk around the book, nothing on the board's rim or the gutter's
 *       head outside the turning leaf's own columns; and the leaf carries its page's text from the first frame
 *   T2  the flyleaf's turn from the title page, frame by frame on a held clock, in Chromium and WebKit (Anders, 17 Dec
 *       2026: "weird artefacts above the page and towards the end a weird shape appearing"): the same in every frame;
 *       and at rest on the endpaper the book off the paper and the pastedown is the plate's own, pixel for pixel (the
 *       pastedown a plain rectangle inside the board's rim since 18 Dec 2026; the board's rounded corners and its shadow
 *       drawn once)
 *
 *   node scripts/check-new-reader-desktop-book.mjs [--base http://127.0.0.1:3210/reader]
 * L1 and P1 serve the built dist themselves; the chat cases (P1 docked, H1, S1) use the state page (scripts/reader-states/
 * serve.mjs) at --base, whose fixture F315 is the spread with chat available; T2 opens its book from that server's library.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): see the softCheck below; every other check still fails.
import { softCheck } from './lib/reportOnly.cjs'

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
  // The entry hold (owner feedback 18 Dec 2026): the root's data-nr-enter as it changes, by frame.
  w.enter = []
  new MutationObserver(() => {
    const value = document.querySelector('.lab[data-new-reader="1"]')?.getAttribute('data-nr-enter') ?? null
    if (w.enter.length && w.enter[w.enter.length - 1].value === value) return
    w.enter.push({ value, frame: w.frames, plate: document.querySelector('.nr-book')?.dataset.nrPlate ?? 'none', words: document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]').length })
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-nr-enter'], childList: true })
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
  // The book at rest, its plate drawn (as T1 waits): in slow headless WebKit the entry hold's cap (18 Dec 2026) and the
  // plate's draw otherwise land on the first turn's frames.
  await page.waitForSelector('[data-nr-plate="ready"]', { timeout: 30000 }).catch(() => {})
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
  ok(`P1 ${W} × ${H}: the book is there`, !!g.book, g.book)
  softCheck(!!g.book && Math.abs(g.book.y - 76) < 0.6 && Math.abs(g.book.h - (H - 130)) < 0.6 && Math.abs(g.book.w - w) < 0.6 && Math.abs(g.book.x - (W - w) / 2) < 0.6, `Desktop book P1 ${W} × ${H}: the book at y 76, H − 130 high, W − 128 wide, centred [owner, 17 Dec 2026]`, g.book)
  // The page number inside the window still fails; where it stands to the half pixel only reports.
  ok(`P1 ${W} × ${H}: the foot line (the page number) inside the window`, !!g.foot && g.foot.bottom <= H, g.foot)
  softCheck(!!g.foot && Math.abs(g.foot.y - (g.book.bottom + 17)) < 0.6, `Desktop book P1 ${W} × ${H}: the foot line 17 px under the pages`, g.foot)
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
  // Check the first paint after undocking, before delayed plate work
  // could conceal a frame of ink on the desk (owner recording, 8.65 s).
  await page.evaluate(() => {
    const root = document.querySelector('.lab[data-new-reader="1"]')
    window.__returnPaper = []
    const watch = new MutationObserver(() => {
      if (root.hasAttribute('data-nr-chat-dock')) return
      watch.disconnect()
      const sample = () => {
        const c = document.querySelector('.nr-book-plate'), rect = c.getBoundingClientRect()
        const book = document.querySelector('.nr-book').getBoundingClientRect()
        const x = Math.round((book.right - 74 - rect.left) * c.width / rect.width)
        window.__plateChecking = true
        try { window.__returnPaper.push(c.getContext('2d').getImageData(x, c.height / 2, 1, 1).data[3]) }
        finally { window.__plateChecking = false }
        if (window.__returnPaper.length < 4) requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    watch.observe(root, { attributes: true, attributeFilter: ['data-nr-chat-dock'] })
  })
  await page.keyboard.press('c')
  await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 30000 })
  await page.waitForTimeout(1500)
  const docked = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-book"]').getBoundingClientRect(); return { y: b.y, h: b.height } })
  softCheck(Math.abs(docked.y - 76) < 0.6 && Math.abs(docked.h - 770) < 0.6, 'Desktop book P1 1440 × 900, chat docked: the book keeps y 76 and its full height', docked)
  const dockedPicture = await picture()
  await page.click('[data-testid="nr-chat-close"]')
  await page.waitForSelector('[data-testid="nr-chat"]', { state: 'detached', timeout: 30000 })
  await page.waitForTimeout(1500)
  const paper = await page.evaluate(() => window.__returnPaper)
  ok('S1: paper is opaque behind the outermost text from the first undocked frame', paper.length === 4 && paper.every(a => a === 255), paper)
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

// ---- H2: a returning book is shown once ----
{
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 11, 0, 0, 'web-en') } })
  await context.addInitScript(watchPlate)
  // Every painted frame, with what the reader showed in it: the hold, the plate, the words on the pages.
  await context.addInitScript(() => {
    window.__shown = []
    const tick = () => {
      const lab = document.querySelector('.lab[data-new-reader="1"]')
      if (lab) window.__shown.push({ enter: lab.getAttribute('data-nr-enter'), plate: document.querySelector('.nr-book')?.dataset.nrPlate ?? 'none', words: document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]').length, book: !!document.querySelector('.nr-book') })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded', referer: `${origin}/library?sharedReader=1` })
  await readerReady(page)
  await settled(page)
  await page.waitForTimeout(400)
  const w = await page.evaluate(() => window.__plate)
  const shown = await page.evaluate(() => window.__shown)
  const seq = w.states.map(s => s.state).filter(s => s !== 'none')
  ok('H2: under the entry hold the plate goes painting → ready', seq.join('>') === 'painting>ready', { states: w.states.map(s => s.state), enter: w.enter })
  const painting = w.states.find(s => s.state === 'painting'), ready = w.states.find(s => s.state === 'ready')
  const held = w.enter.find(e => e.value === 'hold'), off = w.enter.find(e => e.value === 'in'), last = w.enter[w.enter.length - 1]
  ok('H2: the hold is on from the book\'s first layout, before any word of the page, and the plate is drawn under it',
    !!held && held.words === 0 && held.plate === 'none' && !!painting && painting.drawn === 255 && painting.canvasDisplay === 'block', { held, painting })
  ok('H2: the cover comes off once, at least two frames after the plate is ready, with the page\'s words in place, and is then removed',
    !!ready && !!off && off.plate === 'ready' && off.frame - ready.frame >= 2 && off.words > 100 && w.enter.filter(e => e.value === 'in').length === 1 && last?.value === null, { ready: ready?.frame, off, last })
  // No frame shows the book in an earlier state: whenever the cover is not on (or is fading off), the plate is ready and the words are there.
  const early = shown.filter(f => f.book && f.enter !== 'hold' && (f.plate !== 'ready' || f.words < 100))
  ok('H2: in every painted frame the reader is either under the cover or whole (plate ready, the page\'s words in place)', shown.length > 10 && early.length === 0, { frames: shown.length, early: early.length, first: early[0] ?? null })
  const boxes = new Set(w.states.filter(s => s.box).map(s => s.box.join(',')))
  ok('H2: nothing moves: one book box through every state', boxes.size === 1, [...boxes])
  ok('H2: no page error', errors.length === 0, errors)
  await context.close()
}
// H2, a returning spread without requestIdleCallback (WebKit). Count actual
// frames after the words are ready, independent of CPU and network speed.
{
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('frankenstein', 1, 3) } })
  await context.addInitScript(() => {
    Object.defineProperty(window, 'requestIdleCallback', { value: undefined, configurable: true })
    const seen = window.__entryFrames = {}
    let frame = 0
    const tick = () => { frame++; requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    new MutationObserver(() => {
      const root = document.querySelector('.lab[data-new-reader="1"]')
      if (!root || root.dataset.nrEnter !== 'hold') return
      if (root.dataset.readerReady === 'true') seen.ready ??= frame
      if (root.dataset.nrSettled === 'true') seen.settled ??= frame
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-reader-ready', 'data-nr-settled', 'data-nr-enter'] })
  })
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded', referer: `${origin}/library?sharedReader=1` })
  await readerReady(page)
  await settled(page)
  const wait = await page.evaluate(() => window.__entryFrames)
  ok('H2: without an idle API the returning book requests paper within three frames of reader readiness',
    wait.settled >= wait.ready && wait.settled - wait.ready <= 3, wait)
  await context.close()
}

{
  // A reload, or a link from elsewhere (no referrer of Tinct's): no hold, the load of H1.
  const { context, page, errors } = await open(handoffAt('bible', 11, 0, 0, 'web-en'))
  const w = await page.evaluate(() => window.__plate)
  ok('H2: without a referrer of Tinct\'s there is no hold and the plate cross-fades in as in H1', w.enter.every(e => e.value === null) && w.states.map(s => s.state).filter(s => s !== 'none').join('>') === 'painting>fading>ready', { enter: w.enter, states: w.states.map(s => s.state) })
  ok('H2 (no hold): no page error', errors.length === 0, errors)
  await context.close()
}

// H3. A direct load is readable before the plate arrives. Hold just its local
// runtime to make that first state observable even on an already-warm runner.
for (const [width, height] of [[942, 750], [1440, 900]]) {
  const context = await readerContext(browser, origin, { viewport: { width, height }, init: {
    handoff: handoffAt('bible', 1, 0, 0, 'bsb-en'),
  } })
  let release
  const runtime = new Promise(resolve => { release = resolve })
  const page = await context.newPage()
  await page.route('**/plateRuntime-*.js', async route => { await runtime; await route.continue() })
  const firstWord = () => page.locator('[data-testid="nr-text"] [data-testid="lab-word"]:visible').first().boundingBox()
  try {
    await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForFunction(() => {
      const root = document.querySelector('[data-testid="lab-root"]')
      return root?.dataset.nrSettled === 'true' && !document.querySelector('.lab-page-wrap.is-first-reveal')
    })
    await page.evaluate(() => document.fonts.ready.then(() => true))
    const book = page.locator('.lab-page-wrap > .nr-book')
    const bounds = await book.boundingBox()
    const before = await firstWord()
    const css = await page.screenshot()
    ok(`H3 ${width}: readable before the plate, no entry hold`, !!before && !!bounds && await book.getAttribute('data-nr-plate') === null)
    release()
    await settled(page)
    const plate = await page.screenshot()
    const change = await page.evaluate(async ({ images, box }) => {
      const [a, b] = await Promise.all(images.map(async data => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + data
        await image.decode()
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0)
        return ctx.getImageData(0, 0, image.width, image.height).data
      }))
      // Sample all four rims in a 48px strip centred on the book boundary.
      let count = 0, sum = 0
      for (let y = 0; y < innerHeight; y++) for (let x = 0; x < innerWidth; x++) {
        const edge = Math.min(x - box.x, y - box.y, box.x + box.width - x, box.y + box.height - y)
        if (Math.abs(edge) >= 24) continue
        const i = (y * innerWidth + x) * 4
        sum += Math.abs(a[i + 1] - b[i + 1])
        count++
      }
      return sum / count
    }, { images: [css, plate].map(png => png.toString('base64')), box: bounds })
    ok(`H3 ${width}: the outline stays in place as texture arrives`, change < 28, { change })
    ok(`H3 ${width}: first word stays in place`, JSON.stringify(await firstWord()) === JSON.stringify(before))
  } finally { release(); await context.close() }
}

// ---- H4: the first cover is the finished one ----
for (const [bookId, theme] of [['pride-and-prejudice', 'light'], ['moby-dick', 'book'], ['moby-dick', 'dark']]) {
  const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: {
    local: { 'tinct-lab-prefs': JSON.stringify(theme === 'dark' ? { theme, darkMode: true } : { theme }) },
  } })
  let release
  const runtime = new Promise(resolve => { release = resolve })
  const page = await context.newPage()
  await page.route('**/plateRuntime-*.js', async route => { await runtime; await route.continue() })
  await page.addInitScript(() => {
    window.__cover = { frames: 0, faded: [] }
    const look = () => {
      const book = document.querySelector('.lab-page-wrap > .nr-book')
      if (book && !book.dataset.nrPlate) {
        window.__cover.frames++
        for (let at = book; at; at = at.parentElement) {
          const style = getComputedStyle(at)
          if (style.opacity !== '1' || style.visibility !== 'visible' || style.transform !== 'none') window.__cover.faded.push(`${at.className}: opacity ${style.opacity}, ${style.visibility}, ${style.transform}`)
        }
      }
      requestAnimationFrame(look)
    }
    look()
  })
  try {
    await page.goto(`${origin}/reader?book=${bookId}&chapter=5&layout=desktop&view=two-page&theme=${theme}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrSettled === 'true' && !document.querySelector('.lab-page-wrap.is-first-reveal'))
    const box = await page.locator('.lab-page-wrap > .nr-book').boundingBox()
    // The board above the pages, beside the left page and beside the right one (in Dark: the pages' own edges).
    const rims = theme === 'dark'
      ? [{ x: box.x + 4, y: box.y + 300, width: 8, height: 200 }, { x: box.x + 24, y: box.y + 300, width: 8, height: 200 }, { x: box.x + box.width - 12, y: box.y + 300, width: 8, height: 200 }]
      : [{ x: box.x + 236, y: box.y - 3, width: 100, height: 3 }, { x: box.x + 4, y: box.y + 300, width: 8, height: 200 }, { x: box.x + box.width + 4, y: box.y + 300, width: 8, height: 200 }]
    const read = async () => {
      const shot = (await page.screenshot()).toString('base64')
      return page.evaluate(async ({ shot, rims }) => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + shot
        await image.decode()
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0)
        return rims.map(r => {
          const data = ctx.getImageData(Math.round(r.x), Math.round(r.y), r.width, r.height).data
          return [0, 1, 2].map(c => { let sum = 0; for (let i = c; i < data.length; i += 4) sum += data[i]; return Math.round(sum / (data.length / 4)) })
        })
      }, { shot, rims })
    }
    const first = await read()
    const seen = await page.evaluate(() => window.__cover)
    ok(`H4 ${bookId}, ${theme}: the book stands still and whole from its first frame while the words arrive`, seen.frames > 5 && seen.faded.length === 0, { frames: seen.frames, faded: seen.faded.slice(0, 3) })
    release()
    await settled(page)
    const last = await read()
    const change = Math.max(...first.flatMap((rim, i) => rim.map((v, c) => Math.abs(v - last[i][c]))))
    ok(`H4 ${bookId}, ${theme}: the first cover has the finished one's colour`, change <= 16, { change, first, last })
  } finally { release(); await context.close() }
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

// ---- T1, T2: a turn frame by frame; off the paper nothing differs from the book at rest (Chromium and WebKit) ----
/** In a blank page: the pictures of one turn, compared pixel by pixel (1440 × 900). */
function pixelTools() {
  const W = 1440, H = 900, T = 10
  const load = async b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { colorSpaceConversion: 'none' })
    const x = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })
    x.drawImage(bitmap, 0, 0)
    return x.getImageData(0, 0, W, H).data
  }
  const differs = (a, b, i) => Math.abs(a[i] - b[i]) > T || Math.abs(a[i + 1] - b[i + 1]) > T || Math.abs(a[i + 2] - b[i + 2]) > T
  let A, B, book, paper, near
  const ink = d => { let n = 0; for (let p = 0; p < W * H; p++) if (paper[p] && Math.max(d[4 * p], d[4 * p + 1], d[4 * p + 2]) < 110) n++; return n }
  window.__px = {
    /**
     * The book at rest before (a) and after (b) the turn. From b, a spread of two paper pages: `book`, the pixels that
     * are not the desk, and `paper`, in each row the run of light pixels on either side of the spine (2 px wider, for
     * the edge's antialiasing). `near`: the book and 40 px of desk around it (the reader's chrome lies further off).
     */
    async rest(a64, b64, geo) {
      A = await load(a64); B = await load(b64)
      book = new Uint8Array(W * H); paper = new Uint8Array(W * H)
      const o = 4 * (450 * W + 3), desk = [B[o], B[o + 1], B[o + 2]], spine = Math.round(geo.spine), tight = new Uint8Array(W * H)
      for (let y = Math.max(0, Math.floor(geo.top) - 8); y < Math.min(H, Math.ceil(geo.bottom) + 8); y++) {
        let first = -1, last = -1
        for (let x = 0; x < W; x++) { const i = 4 * (y * W + x); if (Math.abs(B[i] - desk[0]) > 60 || Math.abs(B[i + 1] - desk[1]) > 60 || Math.abs(B[i + 2] - desk[2]) > 60) { if (first < 0) first = x; last = x } }
        for (let x = first; first >= 0 && x <= last; x++) book[y * W + x] = 1
        const run = (from, to) => { let s = -1, e = -1; for (let x = from; x < to; x++) { const i = 4 * (y * W + x); if (book[y * W + x] && Math.min(B[i], B[i + 1], B[i + 2]) > 190) { if (s < 0) s = x; e = x } } return [s, e] }
        const l = run(0, spine), r = run(spine, W)
        for (let x = l[0]; l[0] >= 0 && x <= l[1]; x++) tight[y * W + x] = 1
        for (let x = r[0]; r[0] >= 0 && x <= r[1]; x++) tight[y * W + x] = 1
        if (l[0] >= 0 && r[0] >= 0 && r[0] - l[1] < 14) for (let x = l[1]; x <= r[0]; x++) tight[y * W + x] = 1
      }
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (tight[y * W + x]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) paper[(y + dy) * W + x + dx] = 1
      near = (x, y) => x > geo.left - 40 && x < geo.right + 40 && y > geo.top - 40 && y < geo.bottom + 14
      let apart = 0, papers = 0
      // `geo.inside`: a box that is the picture's own at rest and not the paper's (the pastedown inside the board, T2).
      const k = geo.inside, inside = (x, y) => !!k && x >= k.x0 - 1 && x <= k.x1 + 1 && y >= k.y0 - 1 && y <= k.y1 + 1
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (paper[p]) papers++; else if (near(x, y) && !inside(x, y) && differs(A, B, 4 * p)) apart++ }
      return { apart, paper: papers, ink: ink(A) }
    },
    /**
     * One frame of the turn. A pixel off the paper may differ from the book at rest (before and after) only on the
     * book and in the columns the turning leaf stands in (`rects`, its strips): `outside` counts the others on the
     * desk, `rim` those on the book.
     */
    async frame(f64, rects) {
      const F = await load(f64)
      let outside = 0, rim = 0
      const box = [W, H, -1, -1]
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const p = y * W + x, i = 4 * p
        if (paper[p] || !near(x, y) || !differs(F, A, i) || !differs(F, B, i)) continue
        if (!book[p]) outside++
        else if (rects.some(r => x >= r[0] - 2 && x <= r[1] + 2)) continue
        else rim++
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y)
      }
      return { outside, rim, box, ink: ink(F) }
    },
  }
}
const judge = await (await browser.newContext()).newPage()
await judge.evaluate(pixelTools)
const b64 = png => png.toString('base64')
/** The page once it has stopped changing: two pictures alike, 300 ms apart. */
async function still(page) {
  let last = await page.screenshot()
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(300); const next = await page.screenshot(); if (next.equals(last)) return next; last = next }
  return last
}
const twoFrames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
const bookBox = page => page.evaluate(() => { const b = document.querySelector('.nr-book').getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, spine: document.querySelector('.nr-page.is-right').getBoundingClientRect().left } })
/** The columns the turning leaf's strips stand in: [left, right] of each strip shown. */
const leafColumns = (page, selector) => page.evaluate(sel => [...document.querySelectorAll(sel)].map(s => s.getBoundingClientRect()).filter(b => b.width > 0.3).map(b => [b.left, b.right]), selector)
/** The frames of one turn against the book at rest before and after it. */
async function judged(label, before, after, geo, shots, steps) {
  const rest = await judge.evaluate(([a, b, geo]) => window.__px.rest(a, b, geo), [b64(before), b64(after), geo])
  const rows = []
  for (const shot of shots) rows.push({ t: shot.t, strips: shot.columns.length, ...await judge.evaluate(([f, rects]) => window.__px.frame(f, rects), [b64(shot.png), shot.columns]) })
  const bad = rows.filter(r => r.outside || r.rim)
  ok(`${label}: in every frame the desk, the board's rim and the gutter's head are as at rest (no pixel off the paper differs, outside the leaf's own columns)`,
    rows.length === steps && rest.paper > 400000 && bad.length === 0, { frames: rows.length, withLeaf: rows.filter(r => r.strips).length, bad: bad.length, first: bad[0] ?? null, last: bad[bad.length - 1] ?? null })
  return { rest, rows }
}
const STATE_ORIGIN = new URL(STATE_BASE).origin
for (const [name, engine] of [['Chromium', null], ['WebKit', webkit]]) {
  const own = engine ? await markInternal(await engine.launch({ headless: true })) : browser
  // T1: the spread's turn. Its Web Animations are held as they are made and set to each share of the turn in order.
  {
    const STEPS = 16
    const context = await readerContext(own, origin, { init: { handoff: handoffAt('moby-dick', 1, 0) } })
    await context.addInitScript(() => {
      window.__turn = []
      const animate = Element.prototype.animate
      Element.prototype.animate = function (...args) { const a = animate.apply(this, args); if (this.closest?.('.nr-leaf-layer')) { a.pause(); window.__turn.push(a) } return a }
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForSelector('[data-nr-plate="ready"]', { timeout: 30000 })
    await page.waitForTimeout(1500)
    for (const [turn, key] of ['ArrowRight', 'ArrowRight', 'ArrowLeft'].entries()) {
      const label = `T1 ${name} turn ${turn + 1} ${key === 'ArrowRight' ? 'forward' : 'back'}`
      const before = await still(page), geo = await bookBox(page)
      await page.evaluate(() => { window.__turn = [] })
      await page.keyboard.press(key)
      await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 10000 }).catch(() => {})
      await page.waitForTimeout(300)
      const length = await page.evaluate(() => Math.max(0, ...window.__turn.map(a => Number(a.effect.getComputedTiming().endTime))))
      const shots = []
      for (let k = 0; k <= STEPS; k++) {
        await page.evaluate(t => { for (const a of window.__turn) a.currentTime = t }, Math.min(length - 0.01, length * k / STEPS))
        await twoFrames(page)
        shots.push({ t: Math.round(length * k / STEPS), columns: await leafColumns(page, '.nr-leaf-layer .nr-strip'), png: await page.screenshot() })
      }
      await page.evaluate(() => { for (const a of window.__turn) a.finish() })
      await page.waitForFunction(() => !document.querySelector('.nr-leaf-layer > *'), null, { timeout: 10000 }).catch(() => {})
      const after = await still(page)
      const { rest, rows } = await judged(label, before, after, geo, shots, STEPS + 1)
      ok(`${label}: the leaf stands in every frame and carries its page's text from the first (the ink of the spread before the turn)`,
        length > 0 && rows.every(r => r.strips > 0) && rest.ink > 2000 && rows[0].ink >= rest.ink * 0.8, { length, inkBefore: rest.ink, inkFirstFrame: rows[0]?.ink })
    }
    ok(`T1 ${name}: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // T2: the flyleaf's turn from the title page. The book is opened from the library, as a reader opens it; the turn
  // runs on the page's clock (delight/clock.ts), held here and set to each share of the turn in order.
  {
    const STEPS = 16, TURN_MS = 720, BOOK = 'frankenstein'
    const context = await own.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' })
    await context.addInitScript(book => {
      try {
        if (location.pathname === '/library' && !sessionStorage.getItem('check-desktop-book')) {
          sessionStorage.setItem('check-desktop-book', '1')
          localStorage.setItem('tinct:new-reader', '1')
          localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [book]: 'two-page' }))
        }
        if (location.pathname === '/reader') {
          const real = performance.now.bind(performance), frame = window.requestAnimationFrame.bind(window)
          let held = null, behind = 0
          const now = () => held ?? real() - behind
          window.__clock = { hold: () => (held = now()), set: t => { held = t }, release: () => { behind = real() - held; held = null } }
          performance.now = now
          window.requestAnimationFrame = callback => frame(() => callback(now()))
        }
      } catch { /* storage is optional */ }
    }, BOOK)
    const page = await context.newPage()
    const errors = []
    // The tap leaves the library while it is still fetching its own covers and modules: WebKit reports each load cut off
    // by leaving the page as "… due to access control checks." (same origin, so nothing else can refuse them; CI, 17 Dec
    // 2026). Those are the library's unfinished loads, not an error on the page.
    page.on('pageerror', error => { if (!/^\S*127\.0\.0\.1:\d+\/\S* due to access control checks\.$/.test(error.message)) errors.push(error.message) })
    await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort())
    await page.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"stubbed"}' }))
    await page.goto(`${STATE_ORIGIN}/library?sharedReader=1&newReader=1&openingFrame=0`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && document.querySelector('#hero-book canvas[data-painted]'), null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(800)
    const at = await page.evaluate(book => {
      const c = [document.querySelector('#hero-book canvas'), ...document.querySelectorAll(`canvas[data-book="${book}"]`)].find(c => c && c.dataset.book === book) || document.querySelector('#hero-book canvas')
      const b = c.getBoundingClientRect()
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }, BOOK)
    await page.mouse.click(at.x, at.y)
    await page.waitForURL(/\/reader/, { waitUntil: 'commit', timeout: 20000 })
    const landed = await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf', null, { timeout: 30000 }).then(() => true, () => false)
    ok(`T2 ${name}: the book opens on its endpaper and title page (data-nr-fly "flyleaf")`, landed)
    if (landed) {
      await page.waitForTimeout(4500) // the board's opening plays out
      await page.mouse.move(700, 20)
      const before = await still(page), geo = await bookBox(page)
      // The pastedown inside the board (18 Dec 2026): a plain rectangle from the board's rim to the spine, its own cut.
      geo.inside = await page.evaluate(() => {
        const paste = document.querySelector('.nr-delight-fx .pastedown'), b = paste?.getBoundingClientRect()
        const cut = (paste ? getComputedStyle(paste).clipPath.match(/inset\(([^)]+)\)/)?.[1] ?? '' : '').split(/\s+/).map(parseFloat)
        return b && cut.length === 4 ? { x0: b.left + cut[3], y0: b.top + cut[0], x1: b.right - cut[1], y1: b.bottom - cut[2] } : null
      })
      const t0 = await page.evaluate(() => window.__clock.hold())
      await page.keyboard.press('ArrowRight')
      // The turn's first frame stands still while it is painted, then its clock starts, at the held time: the leaf
      // shows once that clock has moved.
      await page.waitForTimeout(700)
      await page.evaluate(t => window.__clock.set(t), t0 + 1)
      await page.waitForFunction(() => [...document.querySelectorAll('.nr-delight-fx .leaf:not(.board) .strip')].some(s => s.getBoundingClientRect().width > 0.3), null, { timeout: 10000 }).catch(() => {})
      const shots = []
      for (let k = 1; k <= STEPS; k++) {
        await page.evaluate(t => window.__clock.set(t), t0 + (k < STEPS ? TURN_MS * k / STEPS : TURN_MS - 1))
        await twoFrames(page)
        shots.push({ t: Math.round(TURN_MS * k / STEPS), columns: await leafColumns(page, '.nr-delight-fx .leaf:not(.board) .strip'), png: await page.screenshot() })
      }
      await page.evaluate(t => window.__clock.set(t), t0 + TURN_MS + 40)
      await twoFrames(page)
      await page.evaluate(() => window.__clock.release())
      await page.waitForTimeout(1200)
      const after = await still(page)
      const stage = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly ?? null)
      const { rest, rows } = await judged(`T2 ${name} the flyleaf's turn`, before, after, geo, shots, STEPS)
      ok(`T2 ${name}: the flyleaf stands in every frame of its turn, which ends on the first spread`, rows.every(r => r.strips > 0) && stage === 'first', { withLeaf: rows.filter(r => r.strips).length, stage })
      ok(`T2 ${name}: at rest on the endpaper the book off the paper and the pastedown is the plate's own, pixel for pixel (the pastedown a plain rectangle inside the board's rim, the rounded corners and the shadow drawn once)`, !!geo.inside && rest.apart === 0, { apart: rest.apart, pastedown: geo.inside })
    }
    ok(`T2 ${name}: no page error`, errors.length === 0, errors)
    await context.close()
  }
  if (engine) await own.close()
}

await browser.close()
await close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
