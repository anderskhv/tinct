#!/usr/bin/env node
/**
 * How a turn of the 3D book starts and feels, against Folio (owner, 1 Jan 2027: "as fast as Folio, at least"; "it sits
 * firm and then starts to move"). Folio was read frame by frame on 1 Jan 2027 (measure-book3d-vs-folio.mjs); its numbers
 * are the fixed budgets below, and nothing here loads its site. With `?book3d=1`, Genesis 1, desktop:
 *
 * In slow motion, Chromium (lib/book3dSlowMotion.mjs: the page's clocks slowed until a frame costs about 12 ms of its own
 * time, every frame drawn waited for and read, so a slow runner sees the same frames and the same milliseconds):
 *
 *   F1  ArrowRight: the leaf is seen moving by the 2nd frame drawn after the key (Folio: the 1st or 2nd; ours the 3rd),
 *       it is over within 820 ms of its first motion, and it goes one spread on.
 *   F2  A press on the page's outer edge, let go after 60 ms: the edge is seen peeling by the 2nd frame drawn after the
 *       press, a frame drawn before the click is heard (Folio: 28 to 39 ms after the press; ours waited for the click).
 *   F3  That turn is over within 860 ms of the press (Folio: 860; ours 1040 to 1050), the page that lands is the
 *       still it stays (Folio: nothing changes after; ours went on for 140 ms), and it goes one spread on.
 *   F4  A click turn: the edge pressed and held until it lies still, then let go: the leaf is seen moving by the 2nd frame
 *       drawn after the click.
 *
 * At full speed, frames counted and the book's own state read, Chromium and WebKit:
 *
 *   G1  ArrowRight: seen moving by the 2nd frame drawn after the key.
 *   G2  A press on the edge: seen peeling by the 2nd frame drawn, and up further than the pointer resting there has it;
 *       let go, the page turns one spread, and the edge lies flat after.
 *   G3  A press that drifts along the edge and is let go turns nothing, and the edge is no further up than at rest.
 *   G4  A press drawn inward takes the leaf into the hand; let go past a quarter it turns one spread; the edge lies flat.
 *   G5  A press on the words, drawn over them (a selection), peels nothing and turns nothing.
 *   G6  A finger pressed on the edge's bare paper peels it; lifted, the edge lies flat and nothing has turned. The same
 *       held until the browser makes a long press of it (contextmenu).
 *
 * Headless browsers draw WebGL in software: nothing here is timed by this machine's clock.
 *
 *   npm run build && node scripts/check-new-reader-book3d-turn-feel.mjs      (--counted: the full-speed part alone)
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { cropOf, MOVED, openOurs, slowMotion, watch } from './lib/book3dSlowMotion.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
/** Folio's numbers of 1 Jan 2027, as budgets. A frame of a 60 Hz screen is 16.7 ms: nothing is seen to change after the frame a leaf lands in. */
const BUDGET = { firstFrames: 2, keyAirMs: 820, pressAirMs: 860, stillAfterMs: 17, heldMs: 60 }
const ENGINES = (process.env.READER_ENGINES || 'chromium,webkit').split(',').map(s => s.trim()).filter(Boolean)
// A smaller window than the measurement's: a frame costs less to draw, and what is counted (frames, the page's own
// milliseconds, shares of the book's pixels) does not depend on its size.
const K = 2 / 3, VIEW = { width: 1440 * K, height: 900 * K }
// The book with its pages' outer edges in the picture (the measurement's crop ends inside them), without the bars above and below.
const CROP = { ...cropOf(K), x: Math.round(40 * K), w: Math.round(1360 * K) }
const served = await serveDist(dist)
const launch = engine => engine === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) })
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }
const short = ({ curve, ...rest }) => rest

// ---- Slow motion ---------------------------------------------------------------------------------------------------------------
if (ENGINES.includes('chromium') && !process.argv.includes('--counted')) {
  const browser = await markInternal(await launch('chromium'))
  try {
    const book = await openOurs(browser, served, { view: VIEW, crop: CROP })
    const { page } = book
    const park = async () => { await page.mouse.move(VIEW.width / 2, 30 * K); await page.waitForTimeout(400) }
    const landed = async () => { await page.waitForFunction(() => !window.__book3d.stage.airborne && !document.querySelector('.nr-leaf-layer')?.childElementCount, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(1200) }
    const edge = await book.edge()
    await park()
    await slowMotion(book, Number(process.env.BOOK3D_FEEL_SLOW) || 0, async () => { await page.mouse.move(edge.x, edge.y); await page.waitForTimeout(1200); await page.mouse.move(VIEW.width / 2, 30 * K) })
    console.log(`a frame costs ${book.frameCost} ms to draw here: slow motion ×${book.slow}`)

    // F1
    await park()
    let from = await book.at()
    const key = await watch(book, 'keydown', () => page.keyboard.press('ArrowRight'), { quiet: 400 })
    await landed()
    console.log('key', JSON.stringify(short(key)))
    ok('F1 a key turn is seen moving by the 2nd frame drawn after the key', !key.failed && key.firstMotionFrames <= BUDGET.firstFrames, { firstMotionFrames: key.firstMotionFrames, firstMotionMs: key.firstMotionMs, failed: key.failed })
    ok('F1 and is over within 820 ms of its first motion', !key.failed && key.airMs <= BUDGET.keyAirMs, { airMs: key.airMs })
    ok('F1 and goes one spread on', (await book.at()) - from === 1, { from, to: await book.at() })

    // F2, F3
    await park()
    await page.mouse.move(edge.x, edge.y)
    await page.waitForTimeout(1500)
    from = await book.at()
    // Held for 60 ms of the page's time, and until it has drawn two frames: a moment in which software WebGL draws
    // nothing (they come, and last a few hundred of the page's ms) is not a press let go before a frame was seen.
    const press = await watch(book, 'pointerdown', async () => {
      await page.mouse.down()
      await page.waitForFunction(ms => { const b = window.__bench, down = b.input.find(([type]) => type === 'pointerdown'); return !!down && b.draws >= down[2] + 2 && performance.now() - down[1] >= ms }, BUDGET.heldMs, { timeout: 120000, polling: 50 }).catch(async () => { throw new Error(`the pressed edge drew too few frames: ${JSON.stringify(await page.evaluate(() => ({ on: window.__book3d.on, draws: window.__bench.draws, input: window.__bench.input.map(([type, , n]) => [type, n]), edge: window.__book3d.stage?.edge, still: window.__book3d.stage?.still })))}`) })
      await page.mouse.up()
    }, { quiet: 400 })
    // Before it is let go: the frame it is first seen in was drawn before the click was heard (frames counted, so a
    // moment the browser draws nothing in cannot stand for the press being late).
    const heard = await page.evaluate(() => { const i = window.__bench.input, of = type => i.find(([t]) => t === type), down = of('pointerdown'), click = of('click'); return { down: down?.[2] ?? null, click: click?.[2] ?? null, heldMs: down && click ? click[1] - down[1] : null } })
    const held = !press.failed && heard.click !== null && heard.down + press.firstMotionFrames <= heard.click
    await landed()
    console.log('press', JSON.stringify(short(press)))
    ok('F2 a pressed edge is seen peeling by the 2nd frame drawn, before it is let go', !press.failed && press.firstMotionFrames <= BUDGET.firstFrames && held, { firstMotionFrames: press.firstMotionFrames, firstMotionMs: press.firstMotionMs, framesDrawnBeforeTheClick: heard.click - heard.down, heldMs: Math.round(heard.heldMs), failed: press.failed })
    // Folio's 860 ms is with the press held 60 ms: what the turn takes from the click, and those 60.
    const air = press.failed || heard.heldMs === null ? null : Math.round(press.landMs - heard.heldMs + BUDGET.heldMs)
    ok('F3 the pressed-edge turn is over within 860 ms of the press, held 60 ms', air !== null && air <= BUDGET.pressAirMs, { airMs: air, fromTheClick: air === null ? null : air - BUDGET.heldMs, heldHereMs: Math.round(heard.heldMs ?? 0) })
    ok('F3 and the page that lands is the still it stays', !press.failed && press.sharpAfterLandMs <= BUDGET.stillAfterMs, { sharpAfterLandMs: press.sharpAfterLandMs, offAtLand: press.offAtLand })
    ok('F3 and goes one spread on', (await book.at()) - from === 1, { from, to: await book.at() })

    // F4
    await park()
    await page.mouse.move(edge.x, edge.y)
    await page.waitForTimeout(1500)
    from = await book.at()
    await page.mouse.down()
    await page.waitForFunction(() => { const e = window.__book3d.stage.edge; return window.__book3d.stage.still && Math.abs(e.to - e.v) < 0.003 }, null, { timeout: 60000, polling: 200 }).catch(() => {})
    const click = await watch(book, 'click', () => page.mouse.up(), { quiet: 400 })
    await landed()
    console.log('click', JSON.stringify(short(click)))
    ok('F4 a click turn is seen moving by the 2nd frame drawn after the click', !click.failed && click.firstMotionFrames <= BUDGET.firstFrames, { firstMotionFrames: click.firstMotionFrames, firstMotionMs: click.firstMotionMs, failed: click.failed })
    ok('F4 and goes one spread on', (await book.at()) - from === 1, { from, to: await book.at() })
  } catch (error) {
    ok('slow motion ran', false, String(error?.stack ?? error).slice(0, 600))
  } finally { await browser.close() }
}

// ---- Full speed: frames counted, the book's own state read ---------------------------------------------------------------------
async function counted(engine) {
  const name = engine === 'webkit' ? 'WebKit' : 'Chromium'
  const browser = await markInternal(await launch(engine))
  try {
    const book = await openOurs(browser, served, { view: VIEW, crop: CROP })
    const { page } = book
    const park = async () => { await page.mouse.move(VIEW.width / 2, 30 * K); await page.waitForTimeout(400) }
    const landed = async () => { await page.waitForFunction(() => !window.__book3d.stage.airborne && !document.querySelector('.nr-leaf-layer')?.childElementCount, null, { timeout: 90000 }).catch(() => {}); await page.waitForTimeout(1200) }
    const lies = () => page.waitForFunction(() => { const s = window.__book3d.stage; return !s.airborne && s.edge.to === 0 && s.edge.v < 0.003 }, null, { timeout: 30000, polling: 100 }).then(() => true, () => false)
    const edgeNow = () => page.evaluate(() => { const { to, v, side } = window.__book3d.stage.edge; return { to, v: +v.toFixed(3), side } })
    /** The frames drawn from the first `first` event until the book's picture differs from the still before it. */
    const firstMotion = async (first, act) => {
      await page.waitForFunction(() => window.__book3d.stage.still, null, { timeout: 30000, polling: 100 }).catch(() => {})
      // One frame of the still the book lies as, to see the first frame after the act against.
      await page.evaluate(() => { window.__bench.reset(true); window.__book3d.stage.wake() })
      await page.waitForFunction(() => window.__bench.draws >= 1 && window.__book3d.stage.still, null, { timeout: 60000, polling: 100 }).catch(() => {})
      await act()
      await page.waitForFunction(({ first, MOVED }) => { const b = window.__bench, t0 = b.input.find(([type]) => type === first)?.[1]; return t0 && b.weigh(t0).some(w => w.base > MOVED) }, { first, MOVED }, { timeout: 90000, polling: 200 }).catch(() => {})
      return page.evaluate(({ first, MOVED }) => {
        const b = window.__bench, [, t0, n0] = b.input.find(([type]) => type === first) ?? []
        b.watching = false
        if (!t0) return { failed: `no ${first} heard` }
        const moved = b.weigh(t0).find(w => w.base > MOVED)
        return moved ? { frames: moved.n - n0 } : { failed: 'nothing moved', draws: b.draws }
      }, { first, MOVED })
    }
    const edge = await book.edge()

    // G1
    await park()
    let from = await book.at()
    const key = await firstMotion('keydown', () => page.keyboard.press('ArrowRight'))
    await landed()
    ok(`${name} G1 a key turn is seen moving by the 2nd frame drawn after the key`, !key.failed && key.frames <= BUDGET.firstFrames, key)
    ok(`${name} G1 and goes one spread on`, (await book.at()) - from === 1, { from, to: await book.at() })

    // G2
    await park()
    await page.mouse.move(edge.x, edge.y)
    const rests = await page.waitForFunction(() => { const e = window.__book3d.stage.edge; return e.to === 1 && e.v > 0.99 }, null, { timeout: 30000, polling: 100 }).then(() => true, () => false)
    from = await book.at()
    const peel = await firstMotion('pointerdown', () => page.mouse.down())
    const up = await edgeNow()
    ok(`${name} G2 a pressed edge is seen peeling by the 2nd frame drawn`, rests && !peel.failed && peel.frames <= BUDGET.firstFrames, { rests, ...peel })
    ok(`${name} G2 and is up further than the pointer resting there has it`, up.to > 1 && up.v > 1, up)
    await page.mouse.up()
    await landed()
    ok(`${name} G2 let go, the page turns one spread`, (await book.at()) - from === 1, { from, to: await book.at() })
    ok(`${name} G2 and the edge lies flat after`, await lies(), await edgeNow())

    // G3
    await park()
    await page.mouse.move(edge.x, edge.y); await page.waitForTimeout(600)
    from = await book.at()
    await page.mouse.down(); await page.waitForTimeout(150)
    const pressed = await edgeNow()
    await page.mouse.move(edge.x, edge.y + 14, { steps: 3 }); await page.waitForTimeout(150)
    await page.mouse.up(); await page.waitForTimeout(1500)
    const drifted = await edgeNow()
    ok(`${name} G3 a press that drifts along the edge turns nothing, and leaves the edge no further up than at rest`, pressed.to > 1 && drifted.to <= 1 && (await book.at()) === from && !(await page.evaluate(() => window.__book3d.stage.airborne)), { pressed, drifted, from, to: await book.at() })

    // G4
    await park()
    await page.mouse.move(edge.x, edge.y); await page.waitForTimeout(600)
    from = await book.at()
    await page.mouse.down(); await page.waitForTimeout(150)
    for (let i = 1; i <= 12; i++) { await page.mouse.move(edge.x - i * 25 * K, edge.y); await page.waitForTimeout(40) }
    const inHand = await page.waitForFunction(() => window.__book3d.stage.airborne === 1, null, { timeout: 30000, polling: 100 }).then(() => true, () => false)
    await page.mouse.up()
    await landed()
    ok(`${name} G4 a press drawn inward takes the leaf into the hand, and let go it turns one spread`, inHand && (await book.at()) - from === 1, { inHand, from, to: await book.at() })
    ok(`${name} G4 and the edge lies flat after`, await lies(), await edgeNow())

    // G5
    await park()
    from = await book.at()
    const words = await page.evaluate(() => {
      const seen = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(e => { const r = e.getBoundingClientRect(); return !e.closest('.nr-leaf-layer') && r.width && r.left > innerWidth / 2 && r.top > innerHeight * 0.3 && r.bottom < innerHeight * 0.8 })
      const w = seen.filter(e => e.dataset.paragraphIndex === seen[0].dataset.paragraphIndex)
      const a = w[0]?.getBoundingClientRect(), b = w[Math.min(6, w.length - 1)]?.getBoundingClientRect()
      return a && b ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } : null
    })
    let peeled = 0
    if (words) {
      await page.mouse.move(words.x0, words.y0); await page.mouse.down()
      for (let i = 1; i <= 8; i++) { await page.mouse.move(words.x0 + (words.x1 - words.x0) * i / 8, words.y0 + (words.y1 - words.y0) * i / 8); await page.waitForTimeout(30); peeled = Math.max(peeled, (await edgeNow()).to) }
      await page.mouse.up()
    }
    const selected = await page.waitForFunction(() => !!document.querySelector('[data-testid="nr-selection-bar"]') || !(getSelection()?.isCollapsed ?? true), null, { timeout: 8000 }).then(() => true, () => false)
    await page.waitForTimeout(600)
    ok(`${name} G5 a press drawn over the words selects them, peels nothing and turns nothing`, !!words && selected && peeled === 0 && (await book.at()) === from && !(await page.evaluate(() => window.__book3d.stage.airborne)), { words: !!words, selected, peeled, from, to: await book.at() })
    await page.keyboard.press('Escape'); await page.waitForTimeout(600)

    // G6
    await park()
    from = await book.at()
    const finger = (type, x, y, more = {}) => page.evaluate(({ type, x, y, more }) => {
      const target = document.elementFromPoint(x, y) ?? document.body
      const event = type === 'contextmenu' ? new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y })
        : new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerdown' ? 1 : 0, clientX: x, clientY: y, ...more })
      target.dispatchEvent(event)
      return `${target.tagName}.${String(target.className).slice(0, 60)}`
    }, { type, x, y, more })
    const paper = { x: edge.x - Math.round(6 * K), y: edge.y } // on the page, a little in from its rim
    const under = await finger('pointerdown', paper.x, paper.y)
    await page.waitForTimeout(300)
    const touched = await edgeNow()
    await finger('pointerup', paper.x, paper.y)
    const flat = await lies()
    ok(`${name} G6 a finger pressed on the edge peels it; lifted, the edge lies flat and nothing has turned`, touched.to > 1 && touched.v > 0.3 && flat && (await book.at()) === from, { under, touched, after: await edgeNow(), from, to: await book.at() })
    await finger('pointerdown', paper.x, paper.y)
    await page.waitForTimeout(700)
    const held = await edgeNow()
    await finger('contextmenu', paper.x, paper.y)
    const flatAgain = await lies()
    await finger('pointercancel', paper.x, paper.y)
    ok(`${name} G6 held until it is a long press, the edge lies flat and nothing has turned`, held.to > 1 && flatAgain && (await book.at()) === from, { held, after: await edgeNow(), from, to: await book.at() })
  } catch (error) {
    ok(`${name}: ran`, false, String(error?.stack ?? error).slice(0, 600))
  } finally { await browser.close() }
}
for (const engine of ENGINES) await counted(engine)
served.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
