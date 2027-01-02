#!/usr/bin/env node
/**
 * The 3D book's speed (owner videos, 1 Jan 2027: highlights blinked and felt slow, most beside AI cards; a turn "sat firm
 * and then started to move"; one two-finger swipe turned two or three pages). With `?book3d=1`, Genesis 1, desktop:
 *
 * 1. A highlight dragged out over the page prints no page while it is dragged, and one when it is saved, shown only once
 *    its ink is decoded (no page seen without a stroke it has). The same beside saved highlights and an explained passage.
 * 2. A key turn: the leaf is in the air before either of its new faces is printed (they come in the frames after), and
 *    once it lies both faces are the pages' own prints, whole.
 * 3. A two-finger swipe with its macOS glide (wheel events 16 ms apart, time-stamped as a trackpad's) turns one leaf,
 *    and so does one whose glide wobbles and pauses; a second, clearly new swipe turns one more.
 * 4. "Paper, not board" (item 5, 1 Jan 2027): the pointer at a page's edge, high, half-way and low, on both pages, lifts
 *    that edge and prints nothing, and no word of either page moves (the lift is the paper's, in the shader).
 * 5. Safari (item 23): in Playwright WebKit each page shown, settled after turns on, back and after a resize, is printed
 *    at its own size: its outer margin is blank paper (a page drawn twice its size, its corner only, has print there);
 *    and so with a note's card open over it, and after Escape.
 * 6. Owner video, 1 Jan 2027 ("the page blurs and takes some time to unblur"): the first frame after a key turn with no
 *    leaf in the air is drawn at the screen's full size. Written before measuring: 0 frames late, as a page that has
 *    come to rest is read at once (the live build drew ~0.5 s of frames small: the book's thickness easing to its new
 *    place counted as motion). In part 2's turn, where SwiftShader's late frames have made the book draw small.
 * 7. ("the first few clicks with arrows doesnt move it"), Chromium and WebKit: a key pressed while the book still opens
 *    turns a leaf once it lies open (it was swallowed).
 * 8. (the click's ring "taller than the highlight"), Chromium and WebKit: while a pressed word's definition is on its way
 *    its traced ring is the passage's wash box within 1 px, with the wash's corners.
 * 9. (pages "blank while turning quickly"; Folio's never are): five presses 200 ms apart show no frame in which a page
 *    lying there or a leaf in the air is plain paper, the spreads beside being printed ahead in idle time.
 *    Release 1 ships with printing ahead off (attach.ts LOOK_AHEAD): the presses still turn leaves; the plain-paper line
 *    is printed, not asserted, until #1305 brings both back.
 *
 * Headless Chromium draws WebGL in software (SwiftShader): nothing here times a frame, only counts.
 * Built dist served on 127.0.0.1; the AI route answers with a canned stream; every other host stubbed.
 *
 *   npm run build && node scripts/check-new-reader-book3d-speed.mjs
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

const ANSWER = 'God separates light from darkness: the first act of ordering.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
try {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 1, 0, 0), local: {} } })
  await context.route(/\/api\/(?:lab-chat|chat)$/, route => route.request().method() === 'POST' ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) }) : route.fulfill({ status: 404, body: '' }))
  await context.addInitScript(() => { sessionStorage.setItem('tinct:book3d-opened', 'bible') })
  const page = await context.newPage()
  page.on('pageerror', error => ok('no page error', false, error.message))
  await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`)
  await readerReady(page)
  const stands = await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 45000 }).then(() => true, () => false)
  ok('the 3D book stands', stands)
  if (!stands) throw new Error('no 3D book')
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(3000)
  const counts = () => page.evaluate(() => ({ ...window.__book3d.counts }))

  // ---- 1. Highlights
  const wordsAt = (p, from, to) => page.evaluate(({ p, from, to }) => {
    const w = [...document.querySelectorAll(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${p}"]`)].filter(e => e.getBoundingClientRect().width)
    const a = w[from]?.getBoundingClientRect(), b = w[Math.min(to, w.length - 1)]?.getBoundingClientRect()
    return a && b ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } : null
  }, { p, from, to })
  const drag = async at => {
    await page.mouse.move(at.x0, at.y0); await page.mouse.down()
    for (let i = 1; i <= 20; i++) { const t = i / 20; await page.mouse.move(at.x0 + (at.x1 - at.x0) * t, at.y0 + (at.y1 - at.y0) * t); await page.waitForTimeout(30) }
    await page.mouse.up()
    return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 5000 }).then(() => true, () => false)
  }
  // Nothing printed or held back for 700 ms and for three animation frames, both counted from this call: what the page
  // still owes is printed in a frame, and where frames come seconds apart (CI under load) 700 ms went by with none drawn,
  // so a print owed from before (a card shut) was counted as the drag's, and a leaf just landed was read before it was seen.
  let settles = 0
  const settle = () => page.waitForFunction(call => {
    const c = window.__book3d.counts, now = `${call}|${c.prints}|${c.held}`
    if (window.__settled !== now) {
      const frames = window.__settledFrames = { n: 0 }, tick = () => { if (window.__settledFrames === frames && ++frames.n < 3) requestAnimationFrame(tick) }
      window.__settled = now; window.__settledAt = performance.now(); requestAnimationFrame(tick)
      return false
    }
    return performance.now() - window.__settledAt > 700 && window.__settledFrames.n >= 3
  }, ++settles, { timeout: 60000, polling: 100 }).catch(() => {})
  async function highlight(label, p) {
    const at = await wordsAt(p, 0, 9)
    if (!at) { ok(`${label}: words found`, false); return }
    await settle()
    const before = await counts()
    const selected = await drag(at)
    await page.waitForTimeout(300)
    const dragged = await counts()
    ok(`${label}: selected`, selected)
    ok(`${label}: no page printed while the selection is dragged`, dragged.prints === before.prints, { prints: dragged.prints - before.prints })
    await page.click('[data-testid="nr-selection-highlight"]', { timeout: 5000 })
    await settle()
    const saved = await counts()
    ok(`${label}: one page printed when the highlight is saved`, saved.prints - dragged.prints === 1, { prints: saved.prints - dragged.prints, late: saved.late - dragged.late, held: saved.held - dragged.held })
    ok(`${label}: no page shown before its ink was there`, saved.shownUnfinished === before.shownUnfinished && saved.late === before.late, { shownUnfinished: saved.shownUnfinished - before.shownUnfinished, late: saved.late - before.late })
    await page.keyboard.press('Escape'); await page.waitForTimeout(400)
  }
  await highlight('a highlight on a clean page', 1)
  await highlight('a highlight beside one', 2)
  {
    const at = await wordsAt(5, 0, 12)
    if (at && await drag(at)) {
      await page.click('[data-testid="nr-selection-explain"]').catch(() => {})
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="nr-card"]')].some(el => el.textContent.includes('ordering')), null, { timeout: 15000 }).catch(() => {})
      await page.evaluate(() => document.querySelector('[data-testid="nr-card-close"]')?.click()); await page.waitForTimeout(600)
    }
  }
  await highlight('a highlight beside an explained passage', 4)

  // ---- 2. A key turn
  await page.keyboard.press('Escape'); await page.mouse.move(720, 40); await settle()
  await page.evaluate(() => {
    const B = window.__book3d, start = B.counts.leafPrints
    window.__turn = null
    const look = () => { if (B.stage?.airborne) window.__turn = { printed: B.counts.leafPrints - start }; else requestAnimationFrame(look) }
    requestAnimationFrame(look)
  })
  const folio = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0))))
  const before = await folio()
  await page.evaluate(() => {
    // The stage as it is in each frame (B.stage, as the look above): the first frame seen with no leaf in the air after one was.
    const B = window.__book3d, seen = window.__sharp = { small: false, atRest: null }
    let was = false
    const look = () => { const S = B.stage; if (S?.airborne) { was = true; if (!S.crisp) seen.small = true } else if (S && was) { seen.atRest = S.crisp; return } requestAnimationFrame(look) }
    requestAnimationFrame(look)
  })
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => window.__turn, null, { timeout: 30000 }).catch(() => {})
  ok('the leaf is in the air before its new faces are printed', (await page.evaluate(() => window.__turn))?.printed === 0, await page.evaluate(() => window.__turn))
  await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 60000 }).catch(() => {})
  // The frame after the leaf landed has been seen: under load the leaf was down and all of this read before another frame came (atRest null).
  await page.waitForFunction(() => window.__sharp.atRest !== null, null, { timeout: 60000 }).catch(() => {})
  await settle()
  const lies = await page.evaluate(() => { const B = window.__book3d; return [0, 1].map(sd => { const p = B.pictures.find(q => q.texture === B.stage.showing(sd)); return p ? { whole: !p.missing && !!p.print && !p.texture.userData.blank, leaf: p.texture.userData.leaf } : null }) })
  ok('the pages it turned to lie there, printed whole', lies.every(f => f?.whole) && lies[0].leaf === lies[1].leaf - 1, lies)
  ok('the turn went one spread on', (await folio()) === before + 2, { before, after: await folio() })
  {
    const sharp = await page.evaluate(() => window.__sharp)
    ok('the first frame the turned leaf lies still is drawn at full size', sharp.atRest === true, sharp)
  }

  // ---- 3. A trackpad's swipe
  const cdp = await context.newCDPSession(page)
  const swipe = async (deltas, gaps = () => 16) => {
    let at = Date.now() / 1000
    for (const [i, d] of deltas.entries()) {
      at += gaps(i) / 1000
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 720, y: 450, deltaX: d, deltaY: 0, timestamp: at })
      await page.waitForTimeout(gaps(i))
    }
  }
  const GLIDE = [4, 10, 18, 26, 30, 30, 28, 24, 20, 17, 14, 12, 10, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5]
  const LONG = [6, 14, 24, 34, 40, 38, 34, 30, 26, 22, 18, 15, 12, 10, 8, 7, 6, 5, 4, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5]
  const WOBBLE = [5, 12, 22, 30, 34, 30, 26, 20, 16, 12, 9, 7, 9, 11, 8, 6, 4, 3, 2, 2, 1, 1, 1]
  const leavesOf = async (label, run, want) => {
    await page.mouse.move(720, 450)
    await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 60000 }).catch(() => {})
    await page.waitForTimeout(900)
    const from = await folio()
    await run()
    await page.waitForTimeout(1200)
    await page.waitForFunction(() => !window.__book3d.stage.airborne && !document.querySelector('.nr-leaf-layer')?.childElementCount, null, { timeout: 60000 }).catch(() => {})
    const to = await folio()
    ok(`${label}: ${want} ${want > 1 ? 'leaves' : 'leaf'}`, (to - from) / 2 === want, { from, to })
  }
  await leavesOf('one swipe and its glide', () => swipe(GLIDE), 1)
  await leavesOf('one swipe with a long glide', () => swipe(LONG, i => i > 15 ? 40 : 16), 1)
  await leavesOf('one swipe whose glide wobbles and pauses 200 ms', () => swipe(WOBBLE, i => i === 12 ? 200 : 16), 1)
  await leavesOf('two clearly separate swipes', async () => { await swipe(GLIDE.map(d => d * 1.4)); await page.waitForTimeout(600); await swipe(GLIDE.map(d => d * 1.4)) }, 2)

  // ---- 4. The pointer at a page's edge
  await page.mouse.move(720, 40); await page.waitForTimeout(600); await settle()
  const words = () => page.evaluate(() => window.__book3d.placed.map(p => p.el.style.transform).join('|'))
  const still = await words(), held = await counts()
  let lifted = 0; const missed = []
  for (const sd of [1, 0]) {
    const edge = await page.evaluate(sd => [window.__book3d.stage.seenAt(sd, sd, 0), window.__book3d.stage.seenAt(sd, sd, 1)], sd)
    for (const f of [0.12, 0.5, 0.88]) {
      const x = (edge[0][0] + edge[1][0]) / 2 + (sd ? 16 : -16), y = edge[0][1] + (edge[1][1] - edge[0][1]) * f
      await page.mouse.move(x, y, { steps: 3 })
      if (await page.waitForFunction(() => window.__book3d.stage.edge.v > 0.5, null, { timeout: 4000, polling: 50 }).then(() => true, () => false)) lifted++; else missed.push({ sd, f, x: Math.round(x), y: Math.round(y), under: await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName}.${e.className}`.slice(0, 80) : null }, [x, y]) })
    }
    await page.mouse.move(720, 40); await page.waitForTimeout(500)
  }
  const after = await counts()
  ok('the pointer at each edge, high, half-way and low, lifts it', lifted === 6, { lifted, missed })
  ok('an edge lifted prints nothing', after.prints === held.prints && after.leafPrints === held.leafPrints, { prints: after.prints - held.prints, leafPrints: after.leafPrints - held.leafPrints })
  ok('an edge lifted moves no word', (await words()) === still)

  // ---- 9. Five quick presses
  await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 60000 }).catch(() => {})
  await page.waitForTimeout(2500) // the spreads beside are printed in idle time
  await page.evaluate(() => {
    const B = window.__book3d, seen = window.__blank = { frames: 0, blank: 0, at: [] }
    const look = () => { if (window.__blankStop) return; const S = B.stage; seen.frames++
      const aloft = (S.aloft ?? []).filter(t => t?.userData?.blank).length, lying = [0, 1].filter(sd => S.showing(sd)?.userData?.blank).length
      if (aloft || lying) { seen.blank++; if (seen.at.length < 6) seen.at.push([seen.frames, aloft, lying]) }
      requestAnimationFrame(look) }
    requestAnimationFrame(look)
  })
  const burstFrom = await folio()
  for (let i = 0; i < 5; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200) }
  await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 60000 }).catch(() => {})
  await page.waitForTimeout(1500)
  const blank = await page.evaluate(() => { window.__blankStop = true; return window.__blank })
  // How many leaves five quick presses turn is not asserted here: headless software rendering takes longer than 200 ms over
  // a spread, so presses fall together. Every one of them that turned a leaf is seen.
  ok('five quick presses turn leaves', (await folio()) > burstFrom, { from: burstFrom, to: await folio() })
  // Not asserted in release 1: "no frame shows a page or a leaf as plain paper" needs the pages printed ahead, which is off
  // (attach.ts LOOK_AHEAD) until #1305 brings it back, and this line with it. What was seen is printed.
  console.log('five quick presses, plain paper seen', JSON.stringify(blank))
  console.log('counts', JSON.stringify(await counts()))
} catch (error) {
  ok('ran', false, String(error?.stack ?? error).slice(0, 600))
} finally {
  await browser.close()
}

// ---- 7 and 8. A key while the book opens; the ring round a pressed word (Chromium, then WebKit)
async function opensAndPresses(engine) {
  const b = engine === 'webkit' ? await markInternal(await webkit.launch({ headless: true })) : await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
  const name = engine === 'webkit' ? 'WebKit' : 'Chromium'
  try {
    const context = await readerContext(b, origin, { init: { handoff: handoffAt('bible', 1, 0, 0), local: {} } })
    // The definition stays on its way, so its ring stays to be measured.
    await context.route(/\/api\/(?:lab-chat|chat)$/, () => {})
    const page = await context.newPage()
    await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`)
    await readerReady(page)
    const shut = await page.waitForFunction(() => window.__book3d?.on === true && !!window.__book3d.stage?.shut, null, { timeout: 45000, polling: 20 }).then(() => true, () => false)
    const folio = () => page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('.nr-page .nr-folio')].map(e => Number(e.textContent.match(/\d+/)?.[0] ?? 0))))
    const from = await folio()
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => !window.__book3d.stage?.shut, null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(800)
    await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 60000 }).catch(() => {})
    await page.waitForTimeout(1200)
    ok(`${name}: a key pressed while the book opens turns a leaf once it is open`, shut && (await folio()) === from + 2, { shut, from, to: await folio() })

    const at = await page.evaluate(() => { const w = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(e => !e.closest('.nr-leaf-layer') && e.textContent.length > 6 && e.getBoundingClientRect().width)[20]; const r = w?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null })
    await page.evaluate(() => {
      const R = r => [r.left, r.top, r.right, r.bottom]
      window.__ring = null
      const look = () => {
        const u = document.querySelector('[data-testid="nr-wait-u"]'), box = u?.getBoundingClientRect()
        const wash = [...document.querySelectorAll('.lab-card-passage-line')].map(e => ({ e, r: e.getBoundingClientRect() })).find(w => w.r.height > 2)
        if (box?.width && wash) { window.__ring = { ring: R(box), wash: R(wash.r), rx: Number(u.querySelector('rect')?.getAttribute('rx')), radius: parseFloat(getComputedStyle(wash.e).borderTopLeftRadius) || 0 }; return }
        requestAnimationFrame(look)
      }
      requestAnimationFrame(look)
    })
    if (at) await page.mouse.click(at[0], at[1])
    const ring = await page.waitForFunction(() => window.__ring, null, { timeout: 15000 }).then(h => h.jsonValue(), () => null)
    ok(`${name}: the ring round a pressed word is its wash's box and corners`, !!ring && ring.ring.every((v, i) => Math.abs(v - ring.wash[i]) <= 1) && ring.rx === ring.radius, ring)
  } catch (error) {
    ok(`${name}: opens and presses ran`, false, String(error?.stack ?? error).slice(0, 600))
  } finally { await b.close() }
}
await opensAndPresses('chromium')
await opensAndPresses('webkit')

// ---- 5. Safari: every page at its own size
try {
  const safari = await markInternal(await webkit.launch({ headless: true }))
  try {
    const context = await readerContext(safari, origin, { init: { handoff: handoffAt('bible', 1, 0, 0), local: {} } })
    await context.addInitScript(() => { sessionStorage.setItem('tinct:book3d-opened', 'bible') })
    const page = await context.newPage()
    page.on('pageerror', error => ok('WebKit: no page error', false, error.message))
    await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page`)
    await readerReady(page)
    const stands = await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 60000 }).then(() => true, () => false)
    ok('WebKit: the 3D book stands', stands)
    // What the reader sees in each page's outer margin (a band inside it, the foot and head left out): the share of it
    // that is dark. Blank paper there; a page drawn twice its size, its corner only, has its print running through it.
    const margins = async () => {
      const shot = (await page.screenshot({ timeout: 90000 })).toString('base64')
      return page.evaluate(async shot => {
        const img = new Image(); img.src = `data:image/png;base64,${shot}`; await img.decode()
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0)
        const k = img.width / innerWidth, S = window.__book3d.stage
        return [[0, 0.025, 0.065], [1, 0.935, 0.975]].map(([sd, a, b]) => {
          let dark = 0, all = 0
          for (let i = 0; i <= 8; i++) for (let j = 0; j <= 60; j++) {
            const [px, py] = S.seenAt(sd, a + (b - a) * i / 8, 0.1 + 0.78 * j / 60), d = x.getImageData(Math.round(px * k), Math.round(py * k), 1, 1).data
            all++; if ((d[0] + d[1] + d[2]) / 3 < 110) dark++
          }
          return +(dark / all).toFixed(4)
        })
      }, shot)
    }
    const seen = []
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'resize', 'ArrowRight']) {
      if (key === 'resize') await page.setViewportSize({ width: 1280, height: 820 }); else await page.keyboard.press(key)
      await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 60000 }).catch(() => {})
      await page.waitForTimeout(1500); seen.push(await margins())
    }
    const shown = seen.flat().filter(v => v !== null)
    ok('WebKit: every page shown, after turns on, back and a resize, has a blank outer margin (printed at its own size)', shown.length === 10 && shown.every(v => v < 0.01), seen)
    // A note's card opened over the page, and closed with Escape (batch 3, 1 Jan 2027: in WebKit the pages were drawn again
    // about 2.3 times their size while a note's card was open, and stayed so after Escape).
    const at = await page.evaluate(() => { const w = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.top > 300 && r.bottom < innerHeight - 100 }); if (w.length < 5) return null; const a = w[0].getBoundingClientRect(), b = w[4].getBoundingClientRect(); return { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } })
    let noted = false, why = ''
    if (at) {
      await page.mouse.move(at.x0, at.y0); await page.mouse.down()
      for (let i = 1; i <= 12; i++) await page.mouse.move(at.x0 + (at.x1 - at.x0) * i / 12, at.y0 + (at.y1 - at.y0) * i / 12)
      await page.mouse.up()
      noted = await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 20000 }).then(() => page.click('[data-testid="nr-selection-note"]', { timeout: 20000 })).then(() => page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 20000 })).then(() => true, error => { why = String(error?.message ?? error).split('\n')[0]; return false })
    }
    ok('WebKit: a note\'s card opens over the 3D book', noted, { at, why })
    if (noted) {
      await page.keyboard.type('Two accounts side by side.'); await page.waitForTimeout(2000)
      const open = await margins()
      await page.keyboard.press('Escape'); await page.waitForTimeout(2000)
      const closed = await margins()
      ok('WebKit: with a note\'s card open, and after Escape, every page is at its own size (blank outer margin)', [...open, ...closed].every(v => v !== null && v < 0.01), { open, closed })
    }
  } finally { await safari.close() }
} catch (error) {
  ok('WebKit ran', false, String(error?.stack ?? error).slice(0, 600))
} finally {
  close()
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
