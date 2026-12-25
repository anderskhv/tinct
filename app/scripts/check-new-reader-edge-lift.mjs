/**
 * The page's outer edge lifts while the mouse is where a page button shows, and is never in the reader's way
 * (Anders, 24 Dec 2026). Serves app/dist itself. Chromium and WebKit, on Moby-Dick's spread:
 *   E1 it lifts on the side the mouse is on, holds no words, and takes no clicks
 *   E2 it lies down when the mouse leaves, on a press, on a key and on the wheel, and leaves nothing behind
 *   E3 the page's words do not move while it is up
 *   E4 a page turned from the lifted edge lands like any other, with nothing left over
 *   E5 selecting words that end in the lifted margin works, and the edge is down
 *   E6 with reduced motion it never lifts
 */
import path from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin } = await serveDist(path.resolve('dist'))
let passed = 0, total = 0
const ok = (name, pass, detail) => { total++; if (pass) passed++; else console.log(`FAIL ${name} ${JSON.stringify(detail ?? '')}`) }

const state = page => page.evaluate(() => {
  const root = document.querySelector('.lab'), layer = document.querySelector('.nr-leaf-layer'), box = document.querySelector('.nr-edge-lift')
  const hit = box && [...box.children].map(c => c.getBoundingClientRect()).filter(r => r.width > 4)[0]
  return {
    side: root.getAttribute('data-nr-edge'), children: layer?.childElementCount ?? -1, view: layer?.style.perspective ?? '',
    words: box ? box.textContent.trim().length : 0,
    catches: hit ? !!document.elementFromPoint(hit.left + hit.width / 2, hit.top + 200)?.closest('.nr-leaf-layer') : false,
  }
})
const flat = s => s.side === null && s.children === 0 && s.view === ''
const words = page => page.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll('.lab-page-wrap .lab-hearing-line')) { const b = el.getBoundingClientRect(); if (b.width) out.push([Math.round(b.left * 10), Math.round(b.top * 10)]) }
  return JSON.stringify(out)
})
const NEXT = [1385, 460], PREV = [55, 460], AWAY = [700, 200]

async function run(name, engine) {
  const browser = await markInternal(await engine.launch({ headless: true }))
  const open = async reducedMotion => {
    const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: { handoff: handoffAt('moby-dick', 24, 4), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'book', darkMode: false, layout: 'spread' }) } } })
    const page = await context.newPage(), errors = []
    page.on('pageerror', e => errors.push(e.message))
    if (reducedMotion) await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`${origin}/reader?layout=spread&sharedReader=1&newReader=1`)
    await readerReady(page)
    await page.waitForTimeout(3000)
    return { context, page, errors }
  }
  const { context, page, errors } = await open(false)
  const raise = async at => { await page.mouse.move(...AWAY); await page.waitForTimeout(350); await page.mouse.move(...at); await page.waitForTimeout(350); return state(page) }

  await page.mouse.move(...AWAY)
  const before = await words(page)
  for (const [side, at] of [['right', NEXT], ['left', PREV]]) {
    const up = await raise(at)
    ok(`${name} E1 the ${side} edge lifts, with no words, taking no clicks`, up.side === side && up.words === 0 && !up.catches, up)
    ok(`${name} E3 no word moves while the ${side} edge is up`, before.length > 2 && await words(page) === before)
    await page.mouse.move(...AWAY)
    // As long as a slow machine needs: a WebKit runner on CI was still laying it down after 400 ms.
    for (let i = 0; i < 20 && !flat(await state(page)); i++) await page.waitForTimeout(150)
    ok(`${name} E2 the ${side} edge lies down when the mouse leaves`, flat(await state(page)), await state(page))
  }
  // A press that is not on the button, a key that turns nothing, and the wheel.
  await raise(NEXT)
  await page.mouse.move(1310, 400); await page.waitForTimeout(60)
  await page.mouse.down(); await page.waitForTimeout(300)
  ok(`${name} E2 a press lays it down`, flat(await state(page)), await state(page))
  await page.mouse.up(); await page.keyboard.press('Escape'); await page.waitForTimeout(400)
  await raise(NEXT); await page.keyboard.press('Shift'); await page.waitForTimeout(60)
  ok(`${name} E2 a key lays it down at once`, flat(await state(page)), await state(page))
  await raise(NEXT); await page.mouse.wheel(0, 1); await page.waitForTimeout(100)
  ok(`${name} E2 the wheel lays it down at once`, flat(await state(page)), await state(page))

  // Drag over the page's words and out into its margin.
  await page.mouse.move(...AWAY); await page.waitForTimeout(300)
  await page.mouse.move(1000, 400); await page.mouse.down(); await page.mouse.move(1200, 430, { steps: 6 }); await page.mouse.move(1340, 460, { steps: 6 }); await page.waitForTimeout(300)
  const dragging = await state(page)
  ok(`${name} E5 the edge stays down while words are selected into the margin`, flat(dragging), dragging)
  await page.mouse.up(); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(500)

  // A turn from the lifted edge, forward and back again.
  await raise(NEXT)
  const start = await words(page)
  await page.click('.lab-page-next'); await page.waitForTimeout(1500)
  const there = await words(page)
  await page.mouse.move(...AWAY); await page.waitForTimeout(400)
  ok(`${name} E4 a click on the button turns the page and leaves nothing over it`, there !== start && flat(await state(page)), await state(page))
  await raise(PREV); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(1500)
  await page.mouse.move(...AWAY); await page.waitForTimeout(400)
  ok(`${name} E4 a key turns back to the same page`, await words(page) === start && flat(await state(page)), await state(page))
  ok(`${name} no page error`, errors.length === 0, errors)
  await context.close()

  const calm = await open(true)
  await calm.page.mouse.move(...AWAY); await calm.page.mouse.move(...NEXT); await calm.page.waitForTimeout(400)
  const still = await state(calm.page)
  ok(`${name} E6 with reduced motion nothing lifts`, flat(still) && await calm.page.evaluate(() => document.querySelector('.lab').dataset.nrTabs === 'next'), still)
  await browser.close()
}
await Promise.all([run('chromium', chromium), run('webkit', webkit)])
console.log(`${passed} of ${total} checks passed`)
process.exit(passed === total ? 0 : 1)
