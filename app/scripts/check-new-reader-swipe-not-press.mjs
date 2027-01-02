#!/usr/bin/env node
/**
 * A swipe that begins slowly is still a swipe (28 Dec 2026): a finger that rested about a tenth of a second on a word before
 * it swept selected that word, and the page stayed. On a sideways tablet and a phone, in mid-text:
 *   at once, 60 ms and 120 ms at rest, then swept    the page turns, no word is ever selected
 *   300 ms at rest, then drawn on                    the words are selected, the page stays
 *   220 ms at rest, never moved                      the word is selected, no sooner than the press is due, the page stays
 *   the same on a page kept busy past the press (Chromium, on the tablet): 120 ms then swept turns, held still selects, held then drawn on selects
 * An upright tablet reads in Scroll, where the text is a scroller and the press is due at 420 ms: a finger that sweeps
 * before then, at once or after 380 ms at rest, never selects; one held still for 480 ms selects, no sooner than 420.
 * On the busy page too no word is ever selected under the swipe (2 Jan 2027: the press's timer had its turn before the
 * move the finger made in time was heard, and the word lit up before the page turned).
 * A try whose first real move the page timed past the press (a busy machine) is made again.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-swipe-not-press.mjs
 * WebKit takes no real swipe from Playwright: there the same pointer events are sent by script.
 */
import * as playwright from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')))
const PRESS_MS = 160, SCROLL_PRESS_MS = 420
const SURFACES = [
  { name: 'iPad sideways', size: [1194, 790], tablet: true, agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15' },
  { name: 'iPad upright', size: [834, 1112], tablet: true, scroll: true, agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15' },
  { name: 'phone', size: [390, 844], agent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' },
]
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 500)}`) }

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const surface of SURFACES) {
    const [width, height] = surface.size, label = `${engine} ${surface.name}`
    const context = await readerContext(browser, origin, { phone: true, scale: 1, userAgent: surface.agent, viewport: { width, height }, init: {
      handoff: handoffAt('frankenstein', 6, 4, 0, 'original-en'), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }) } } })
    if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    await context.addInitScript(() => {
      window.__swipe = { selected: false }
      new MutationObserver(() => { const now = window.__swipe; if (!now.selected && document.querySelector('.is-selecting')) { now.selected = true; now.took = Math.round(performance.now() - now.down) } }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
      addEventListener('pointerdown', event => { window.__swipe = { selected: false, down: event.timeStamp, x: event.clientX } }, true)
      addEventListener('pointermove', event => { const now = window.__swipe, heard = event.getCoalescedEvents?.() ?? [], first = (heard.length ? heard : [event]).find(move => Math.abs(move.clientX - now.x) > 10); if (now.moved === undefined && first) now.moved = Math.round(first.timeStamp - now.down) }, true)
    })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(String(error).slice(0, 200)))
    try {
      await page.goto(`${origin}/reader?sharedReader=1&newReader=1`); await readerReady(page); await page.waitForTimeout(3500)
      const cdp = engine === 'chromium' ? await context.newCDPSession(page) : null
      const place = () => page.evaluate(() => { const lab = document.querySelector('[data-testid="lab-root"]'); return `${lab.dataset.chapter}:${lab.dataset.place}` })
      const word = () => page.evaluate(([x, y]) => {
        const seen = [...document.querySelectorAll('[data-testid="lab-word"]')].map(el => { const r = el.getBoundingClientRect(); return { el, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width } })
          .filter(at => at.w > 20 && at.x > 0 && at.x < innerWidth && at.y > 80 && at.y < innerHeight - 120 && at.el.contains(document.elementFromPoint(at.x, at.y)))
        const { x: left, y: top } = seen.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; return { x: left, y: top }
      }, [width * .78, height * .5])
      // Sent on a finger's own clock, not waiting for the page to answer.
      const sweep = async (rest, dx, busy = 0) => {
        const { x, y } = await word()
        if (busy) await page.evaluate(busy => addEventListener('pointerdown', event => setTimeout(() => { while (performance.now() < event.timeStamp + busy); }, 60), { capture: true, once: true }), busy)
        if (cdp) {
          const began = performance.now(), touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x: at, y, id: 1 }] }), sent = [touch('touchStart', x)]
          const at = async due => { while (performance.now() - began < due) await new Promise(done => setTimeout(done, 1)) }
          await at(rest); if (dx) for (let i = 1; i <= 10; i++) { await at(rest + i * 14); sent.push(touch('touchMove', x + dx * i / 10)) }
          sent.push(touch('touchEnd')); await Promise.all(sent)
        } else await page.evaluate(async ([x, y, dx, rest]) => {
          const target = document.elementFromPoint(x, y), send = (type, at) => (target.isConnected ? target : document.body).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: at, clientY: y }))
          const wait = until => new Promise(done => { const look = () => performance.now() >= until ? done() : setTimeout(look, 1); look() }), began = performance.now()
          send('pointerdown', x); for (let i = 1; i <= 10; i++) { await wait(began + rest + i * 14); send('pointermove', x + dx * i / 10) } send('pointerup', x + dx)
        }, [x, y, dx, rest])
        await page.waitForTimeout(1800)
        return page.evaluate(() => ({ selected: window.__swipe.selected, moved: window.__swipe.moved, took: window.__swipe.took }))
      }
      if (surface.scroll) {
        for (const rest of [0, 120, 380]) {
          let done = null
          for (let tries = 0; tries < 8 && !(done && done.moved < SCROLL_PRESS_MS); tries++) {
            if (done) { await page.keyboard.press('Escape'); await page.waitForTimeout(500) }
            done = await sweep(rest, -width * .45)
          }
          say(done.moved < SCROLL_PRESS_MS && !done.selected, `${label}: ${rest} ms at rest, then swept: no word is ever selected`, done)
          if (done.selected) { await page.keyboard.press('Escape'); await page.waitForTimeout(500) }
        }
        const still = await sweep(480, 0)
        say(still.selected && still.took >= SCROLL_PRESS_MS, `${label}: held still for 480 ms: the word is taken, no sooner than ${SCROLL_PRESS_MS} ms`, still)
        say(!errors.length, `${label}: no page errors`, errors)
        await context.close(); continue
      }
      for (const rest of [0, 60, 120]) {
        let done = null
        for (let tries = 0; tries < 8 && !(done && done.moved < PRESS_MS); tries++) {
          if (done) { await page.keyboard.press('Escape'); await page.waitForTimeout(500) }
          const from = await place(); done = { ...await sweep(rest, -width * .45), from }; done.to = await place()
        }
        say(done.moved < PRESS_MS && !done.selected && done.to !== done.from, `${label}: ${rest} ms at rest, then swept: the page turns`, done)
        if (done.selected) { await page.keyboard.press('Escape'); await page.waitForTimeout(500) }
      }
      const from = await place(), held = await sweep(300, -width * .2), to = await place()
      const kept = await page.locator('.lab-hearing-word.is-selecting').count()
      say(held.selected && kept > 1 && to === from, `${label}: pressed for 300 ms, then drawn on: the words are selected`, { held, kept, from, to })
      await page.keyboard.press('Escape'); await page.waitForTimeout(700)
      const rested = await place(), still = await sweep(220, 0), stayed = await place()
      say(still.selected && still.took >= PRESS_MS && stayed === rested, `${label}: held still for 220 ms: the word is taken, no sooner than ${PRESS_MS} ms, the page stays`, { still, rested, stayed })
      if (cdp && surface.tablet) for (const busy of [190, 220, 250, 280]) {
        await page.keyboard.press('Escape'); await page.waitForTimeout(700)
        let done = null
        for (let tries = 0; tries < 8 && !(done && done.moved < PRESS_MS); tries++) {
          if (done) { await page.keyboard.press('Escape'); await page.waitForTimeout(700) }
          const from = await place(); done = { ...await sweep(120, -width * .45, busy), from }; done.to = await place(); done.left = await page.locator('.lab-hearing-word.is-selecting').count()
        }
        say(done.moved < PRESS_MS && !done.selected && !done.left && done.to !== done.from, `${label}: busy for ${busy} ms, 120 ms at rest, then swept: the page turns, no word is ever selected`, done)
        await page.keyboard.press('Escape'); await page.waitForTimeout(700)
        const from = await place(), held = await sweep(busy + 20, 0, busy), to = await place()
        await page.keyboard.press('Escape'); await page.waitForTimeout(700)
        const start = await place(), drawn = await sweep(busy + 20, -230, busy + 180), words = await page.locator('.lab-hearing-word.is-selecting').count(), end = await place()
        say(drawn.selected && words > 1 && end === start, `${label}: busy for ${busy + 180} ms, held for ${busy + 20}, then drawn on: the words are selected`, { drawn, words, start, end })
        say(held.selected && to === from, `${label}: busy for ${busy} ms, held still for ${busy + 20}: the word is taken, the page stays`, { held, from, to })
      }
      say(!errors.length, `${label}: no page errors`, errors)
    } catch (error) { say(false, `${label}: ran to its end`, String(error).slice(0, 300)) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
