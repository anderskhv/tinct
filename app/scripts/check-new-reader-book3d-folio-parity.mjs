#!/usr/bin/env node
/**
 * The 3D book is at least as quick to the eye as Folio (owner, 1 Jan 2027: "a super 3d reader as fast as folio (at
 * least)"). Folio was measured once, on 1 Jan 2027, with measure-book3d-vs-folio.mjs; its numbers are the fixed budgets
 * below. Nothing here loads Folio's site: only our own numbers are taken, against those budgets.
 *
 * With `?book3d=1`, Genesis 1, desktop, in slow motion (lib/book3dSlowMotion.mjs: the page's clocks slowed until a frame
 * costs about 16 ms of its own time, every frame drawn waited for and read), so a slow runner sees the same frames:
 *
 *   P1  ArrowRight, ArrowLeft, ArrowRight: the leaf is seen moving by the 2nd frame after the key, the median of the
 *       three (Folio: the 2nd). The 2nd frame drawn, or where this run draws its frames closer together than a 60 Hz
 *       screen would, within the two frames of such a screen (33.4 ms of the page's time).
 *   P2  That turn is over within 900 ms of its first motion (Folio: 754 to 813 ms), and the page that lands is the still
 *       it stays: as crisp at once, nothing of the book changing after (Folio: nothing).
 *   P3  Five ArrowRight 80 ms apart turn at least four leaves (Folio: 4, once 3), all landed within 1400 ms of the first
 *       key (Folio: 1094 to 1270 ms).
 *   P4  A press on the page's outer edge, held 150 ms: the edge is seen moving while it is still held, by the 3rd frame
 *       drawn (Folio: by the 2nd or 3rd, 28 to 39 ms after the press; it does not wait for the release).
 *   P5  While the leaf of P1 is in the air, no more texture is sent to the graphics card than the window has pixels
 *       (Folio: 0.4 to 1 times its window; ours sent 4.5 to 7.5 times, in page-sized pieces).
 *
 * P1 to P5 all fail the check. P4 is met since the edge peels at the press (check-new-reader-book3d-turn-feel.mjs has
 * the rest of it). P5 is met since the leaf goes with faces printed and sent ahead, in the still moments before
 * (attach.ts lookAhead, takeTurn): its turn is made once those are there, as a reader's is who has looked at the page.
 *
 *   npm run build && node scripts/check-new-reader-book3d-folio-parity.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { cropOf, openOurs, slowMotion, watch } from './lib/book3dSlowMotion.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const STRICT = process.env.BOOK3D_PARITY_STRICT === '1'
/** Folio's numbers of 1 Jan 2027, as budgets. */
const BUDGET = { firstFrames: 2, airMs: 900, stillAfterMs: 40, crisp: 0.98, burstLeaves: 4, burstMs: 1400, pressFrames: 3, loadedWindows: 1 }
// A smaller window than the measurement's: a frame costs less to draw, and what is counted (frames, the page's own
// milliseconds, shares of the book's pixels) does not depend on its size.
const K = 2 / 3, VIEW = { width: 1440 * K, height: 900 * K }
const served = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
let failed = 0
const ok = (label, pass, detail, known = false) => {
  const counts = !pass && (!known || STRICT)
  if (counts) failed++
  console.log(`${pass ? 'ok  ' : counts ? 'FAIL' : 'MISS'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`)
}
try {
  const book = await openOurs(browser, served, { view: VIEW, crop: cropOf(K) })
  const { page } = book
  const park = async () => { await page.mouse.move(VIEW.width / 2, 30 * K); await page.waitForTimeout(300) }
  const edge = await book.edge()
  await park()
  await slowMotion(book, Number(process.env.BOOK3D_PARITY_SLOW) || 0, async () => { await page.mouse.move(edge.x, edge.y); await page.waitForTimeout(1200); await page.mouse.move(VIEW.width / 2, 30 * K) })
  console.log(`a frame costs ${book.frameCost} ms to draw here: slow motion ×${book.slow}`)
  const short = ({ curve, ...rest }) => rest

  // ---- P1, P2, P5: a key turn
  // The book has lain still for a moment, as under a reader: the spread ahead is printed.
  await page.waitForFunction(() => window.__book3d.ahead?.includes(1), null, { timeout: 90000, polling: 200 }).catch(() => {})
  await park()
  const from = await book.at()
  const key = await watch(book, 'keydown', () => page.keyboard.press('ArrowRight'), { quiet: 400 })
  await page.waitForTimeout(1500)
  const keys = [key]
  // The two more are watched only until they move, and then finish at full speed.
  for (const arrow of ['ArrowLeft', 'ArrowRight']) {
    await park()
    keys.push(await watch(book, 'keydown', () => page.keyboard.press(arrow), { until: 'motion' }))
    await page.waitForFunction(() => !window.__book3d.stage.airborne, null, { timeout: 120000 })
    await page.waitForTimeout(1500)
  }
  const seen = keys.map(k => k.failed ? null : { frames: k.firstMotionFrames, ms: k.firstMotionMs })
  const inTime = seen.filter(k => k && (k.frames <= BUDGET.firstFrames || k.ms <= BUDGET.firstFrames * 1000 / 60)).length
  ok('P1 a key turn is seen moving by the 2nd frame (the median of three)', inTime >= 2, { seen, first: short(key) })
  ok('P2 the turn is over within 900 ms of its first motion', !key.failed && key.airMs <= BUDGET.airMs, { airMs: key.airMs })
  ok('P2 the page that lands is the still it stays', !key.failed && key.sharpAfterLandMs <= BUDGET.stillAfterMs && key.crispAtLand >= BUDGET.crisp, { sharpAfterLandMs: key.sharpAfterLandMs, crispAtLand: key.crispAtLand })
  ok('P2 the turn went one spread on', (await book.at()) - from === 1, { from, to: await book.at() })
  const windows = key.failed ? null : +(key.loadedMPx * 1e6 / (VIEW.width * VIEW.height)).toFixed(2)
  ok('P5 no more texture sent while the leaf is in the air than the window has pixels', windows !== null && windows <= BUDGET.loadedWindows, { loads: key.loadsInAir, megapixels: key.loadedMPx, windows })

  // ---- P3: five quick keys
  await park()
  const before = await book.at()
  const burst = await watch(book, 'keydown', async () => { for (let k = 0; k < 5; k++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80 * book.slow) } }, { quiet: 600, longest: 5000 })
  await page.waitForTimeout(1500)
  const leaves = (await book.at()) - before
  ok('P3 five quick keys turn at least four leaves', leaves >= BUDGET.burstLeaves, { leaves })
  ok('P3 and all have landed within 1400 ms of the first key', !burst.failed && burst.landMs <= BUDGET.burstMs, { landMs: burst.landMs, sharpAfterLandMs: burst.sharpAfterLandMs })

  // ---- P4: a press on the edge, held
  await park()
  await page.mouse.move(edge.x, edge.y)
  await page.waitForTimeout(1500)
  const HELD = 150
  // Held 150 ms of the page's time, and until it has drawn three frames: software WebGL at times draws nothing for a few
  // hundred of the page's ms, and a press let go before a frame was drawn says nothing. Seen while held: the frame it
  // first moves in was drawn before the click was heard.
  const press = await watch(book, 'pointerdown', async () => {
    await page.mouse.down()
    await page.waitForFunction(ms => { const b = window.__bench, down = b.input.find(([type]) => type === 'pointerdown'); return !!down && b.draws >= down[2] + 3 && performance.now() - down[1] >= ms }, HELD, { timeout: 120000, polling: 50 }).catch(async () => { throw new Error(`the pressed edge drew too few frames: ${JSON.stringify(await page.evaluate(() => ({ on: window.__book3d.on, draws: window.__bench.draws, input: window.__bench.input.map(([type, , n]) => [type, n]), edge: window.__book3d.stage?.edge, still: window.__book3d.stage?.still })))}`) })
    await page.mouse.up()
  }, { quiet: 400 })
  const heard = await page.evaluate(() => { const i = window.__bench.input, at = type => i.find(([t]) => t === type)?.[2] ?? null; return { down: at('pointerdown'), click: at('click') } })
  const held = !press.failed && heard.click !== null && heard.down + press.firstMotionFrames <= heard.click
  ok('P4 a pressed edge is seen moving while it is still held, by the 3rd frame drawn', held && press.firstMotionFrames <= BUDGET.pressFrames, { firstMotionMs: press.firstMotionMs, firstMotionFrames: press.firstMotionFrames, framesDrawnBeforeTheClick: heard.click - heard.down, heldMs: HELD })
} catch (error) {
  ok('ran', false, String(error?.stack ?? error).slice(0, 600))
} finally {
  await browser.close()
  served.close()
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
