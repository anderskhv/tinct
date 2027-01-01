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
 *
 * Headless Chromium draws WebGL in software (SwiftShader): nothing here times a frame, only counts.
 * Built dist served on 127.0.0.1; the AI route answers with a canned stream; every other host stubbed.
 *
 *   npm run build && node scripts/check-new-reader-book3d-speed.mjs
 */
import { chromium } from '@playwright/test'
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
  const settle = () => page.waitForFunction(() => { const c = window.__book3d.counts; const now = `${c.prints}|${c.held}`; if (window.__settled !== now) { window.__settled = now; window.__settledAt = performance.now(); return false } return performance.now() - window.__settledAt > 700 }, null, { timeout: 20000, polling: 100 }).catch(() => {})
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
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => window.__turn, null, { timeout: 30000 }).catch(() => {})
  ok('the leaf is in the air before its new faces are printed', (await page.evaluate(() => window.__turn))?.printed === 0, await page.evaluate(() => window.__turn))
  await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 60000 }).catch(() => {})
  await settle()
  const lies = await page.evaluate(() => { const B = window.__book3d; return [0, 1].map(sd => { const p = B.pictures.find(q => q.texture === B.stage.showing(sd)); return p ? { whole: !p.missing && !!p.print && !p.texture.userData.blank, leaf: p.texture.userData.leaf } : null }) })
  ok('the pages it turned to lie there, printed whole', lies.every(f => f?.whole) && lies[0].leaf === lies[1].leaf - 1, lies)
  ok('the turn went one spread on', (await folio()) === before + 2, { before, after: await folio() })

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
  console.log('counts', JSON.stringify(await counts()))
} catch (error) {
  ok('ran', false, String(error?.stack ?? error).slice(0, 600))
} finally {
  await browser.close()
  close()
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
