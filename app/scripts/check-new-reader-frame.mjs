#!/usr/bin/env node
/**
 * The reader opened over the library, in a frame (public/lab/library_2/reader-frame.js, src/lab/readerFrame.ts): the address,
 * Back, Forward, a reload, the reading place, the Library button, sign-in and the window's title are what they are for a
 * reader with a page of its own. Chromium and WebKit on a desktop, WebKit as an iPad lying flat, against a served build:
 *   node scripts/check-new-reader-frame.mjs --base http://127.0.0.1:3210
 */
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const at = process.argv.indexOf('--base'), BASE = at > 0 ? process.argv[at + 1] : 'http://127.0.0.1:3210'
const ON = 'sharedReader=1&newReader=1', BOOK = 'jane-eyre'
let failed = 0
// A shared CI runner draws far fewer frames; the book still leaves at once there by check-new-reader-ipad-opening.mjs's limit.
const LEAVES_MS = process.env.CI ? 1500 : 300, FRAMES = process.env.CI ? 3 : 7
const CASES = [['chromium', chromium, { viewport: { width: 1440, height: 900 } }], ['webkit', webkit, { viewport: { width: 1440, height: 900 } }],
  ['ipad', webkit, { viewport: { width: 1180, height: 757 }, screen: { width: 820, height: 1180 }, hasTouch: true }]]

// One browser at a time: three at once starve each other on a CI runner, and the flight's own times mean nothing.
for (const [name, engine, options] of CASES) {
  const check = (what, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${what}${detail === '' ? '' : ` — ${detail}`}`) }
  const browser = await markInternal(await engine.launch({ headless: true }))
  const errors = []
  const fresh = async () => {
    const context = await browser.newContext({ ...options, serviceWorkers: 'block' })
    if (options.hasTouch) await context.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
    await context.route('**/api/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
    const page = await context.newPage()
    page.on('pageerror', error => { if (!/access control checks|Failed to fetch|aborted/i.test(error.message)) errors.push(error.message.slice(0, 160)) })
    return page
  }
  const framed = page => page.frames().find(frame => frame !== page.mainFrame() && /\/reader/.test(frame.url())) ?? null
  const reader = page => framed(page) ?? page.mainFrame()
  const ready = async page => { await page.waitForFunction(() => { const doc = document.querySelector('[data-tinct-reader]')?.contentDocument ?? document; return doc.querySelector('.lab[data-reader-ready="true"]') && !doc.getElementById('nr-opening') }, null, { timeout: 30000 }); await page.waitForTimeout(800) }
  const place = page => reader(page).evaluate(() => document.querySelector('.lab')?.getAttribute('data-place') ?? document.querySelector('[data-place]')?.getAttribute('data-place'))
  const library = async page => { await page.waitForFunction(() => document.documentElement.classList.contains('library-ready') && !document.querySelector('[data-tinct-reader]'), null, { timeout: 30000 }) }
  // The flight, in every frame this window draws from the press: where the book is, in the library or in the reader's frame.
  const watch = page => page.evaluate(() => {
    window.__flight = []; let from = 0
    addEventListener('pointerdown', () => { from = performance.now() }, { once: true, capture: true })
    const step = now => {
      if (from) {
        const frame = document.querySelector('[data-tinct-reader]'), shown = frame && getComputedStyle(frame).opacity === '1'
        const inside = shown ? frame.contentDocument : null, here = document.querySelector('.nr-opening')
        const book = inside?.querySelector('.flybook') ?? here?.lastElementChild
        const box = book?.getBoundingClientRect(), opened = Boolean(inside?.querySelector('.lab[data-reader-ready="true"]') && !inside.getElementById('nr-opening'))
        window.__flight.push({ t: Math.round(now - from), w: box?.width ? Math.round(box.width * 10) / 10 : 0, on: inside ? 'reader' : here ? 'library' : 'shelf', opened })
        if (opened) return
      }
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
  const open = async (page, timed = false) => {
    const cover = page.locator(`#shelves canvas[data-book="${BOOK}"]`).first()
    await cover.waitFor({ state: 'attached', timeout: 30000 })
    await cover.evaluate(node => node.scrollIntoView({ block: 'center' })); await page.waitForTimeout(1500)
    // The flight is timed from a library that is drawn, with the pointer on the cover. Without a graphics chip (CI) WebKit
    // is still drawing the scrolled shelf's covers for seconds, and a press then waits for them, whichever way the book
    // opens (measured 26 Dec 2026: 6 s with and without the frame; 15 ms after a rest).
    if (timed && !options.hasTouch) { if (process.env.CI) await page.waitForTimeout(9000); await cover.hover(); await page.waitForTimeout(process.env.CI ? 3000 : 300) }
    await watch(page)
    if (options.hasTouch) await cover.tap(); else await cover.click()
    await page.waitForURL(/\/reader/, { timeout: 30000 }); await ready(page)
  }
  const turn = async (page, times) => { for (let i = 0; i < times; i += 1) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(850) } }
  try {
    // One untimed opening first, in a context of its own (its own storage and cache): the timed flight below is not this
    // browser's first reader load on the runner. Run first in its CI part (verify in 14 parts, 31 Dec 2026), WebKit came
    // to the timed flight cold, with no WebKit check before it, and drew no frame for up to 3.4 s while the book flew
    // (2 frames seen; 3 to 7 when an iPad opening check had run before it). The assertions below are unchanged.
    const warm = await fresh()
    await warm.goto(`${BASE}/library?${ON}`); await library(warm); await open(warm); await warm.context().close()
    const page = await fresh()
    await page.goto(`${BASE}/library?${ON}`); await library(page); await page.waitForTimeout(1200)
    const title = await page.title()
    await open(page, true)
    check('the book opens over the library, which stays', Boolean(framed(page)))
    const flight = await page.evaluate(() => window.__flight), air = flight.filter(step => step.w), landed = Math.max(...air.map(step => step.w))
    const growing = air.slice(0, air.findIndex(step => step.w >= landed * .985) + 1), back = growing.slice(1).filter((step, i) => step.w < growing[i].w - 1)
    const first = flight.findIndex(step => step.w), hole = flight.slice(first).filter(step => !step.w && step.on === 'library')
    check(`the book leaves the shelf within ${LEAVES_MS} ms of the press`, air[0]?.t <= LEAVES_MS, `${air[0]?.t} ms`)
    check('it only grows, through the change from the library to the reader', growing.length >= FRAMES && back.length === 0 && growing.some(step => step.on === 'library') && air.some(step => step.on === 'reader'), `${growing.length} frames, back in ${back.map(step => step.t).join(', ') || 'none'}`)
    check('it is on screen in every frame', hole.length === 0, `${hole.length} without it`)
    console.log(`     ${name}: open ${flight.at(-1).t} ms after the press; the reader took over at ${flight.find(step => step.on === 'reader')?.t} ms; longest frame ${Math.max(...flight.slice(1).map((step, i) => step.t - flight[i].t))} ms (report only)`)
    const scroll = await page.evaluate(() => scrollY)
    check('the address names the book', new URL(page.url()).pathname === '/reader', page.url().replace(BASE, ''))
    check('the window has the reader\'s title', await page.title() === await reader(page).title(), await page.title())
    check('nothing of the library is painted under it', await page.evaluate(() => getComputedStyle(document.getElementById('library')).visibility === 'hidden'))
    // The library keeps its scrollbar's room (scrollbar-gutter), and the open book was cut off there: a dark strip at the
    // right. The window's own widths do not tell; what is laid out against its right edge does.
    const short = await page.evaluate(() => {
      const edge = document.createElement('i')
      edge.style.cssText = 'position:fixed;top:0;right:0;width:1px;height:1px'
      document.documentElement.append(edge)
      const right = edge.getBoundingClientRect().right
      edge.remove()
      return innerWidth - right
    })
    check('the open book reaches the window\'s right edge', short === 0, `${short} px short`)
    // Turned and left at once: what was read is saved before the frame goes.
    await turn(page, 6)
    const left = await place(page)
    await page.goBack(); await library(page); await page.waitForTimeout(500)
    check('Back is the library, where it was', new URL(page.url()).pathname === '/library' && Math.abs(await page.evaluate(() => scrollY) - scroll) < 2 && await page.title() === title)
    check('its book is back on the shelf, and nothing plays or covers', await page.evaluate(book => getComputedStyle(document.querySelector(`#shelves canvas[data-book="${book}"]`)).visibility === 'visible' && !document.querySelector('.nr-opening') && !document.documentElement.classList.contains('reader-open'), BOOK))
    await open(page)
    check('the book opens again where it was left', await place(page) === left && left !== '0:0', `${left} and ${await place(page)}`)
    await turn(page, 2)
    const later = await place(page)
    await page.reload(); await ready(page)
    check('a reload keeps the place, in a page of its own', !framed(page) && await place(page) === later, `${later} and ${await place(page)}`)
    await page.goBack(); await library(page)
    check('Back after a reload is the library', new URL(page.url()).pathname === '/library' && await page.locator('#shelves').count() === 1)
    await page.goForward(); await ready(page)
    check('Forward is the book, at its place', new URL(page.url()).pathname === '/reader' && await place(page) === later, `${later} and ${await place(page)}`)
    await page.context().close()

    // The reader's own ways out.
    const second = await fresh()
    await second.goto(`${BASE}/library?${ON}`); await library(second); await second.waitForTimeout(1200)
    await open(second); await turn(second, 3)
    const before = await place(second)
    await second.evaluate(() => { window.__sameLibrary = true })
    const way = reader(second).locator('[data-testid="nr-library"], [aria-label="Library"], [aria-label="Back to library"], [aria-label="Back to the library"]').first()
    if (await way.count()) {
      await way.click({ force: true }); await second.waitForURL(/\/library/, { timeout: 15000 }); await library(second); await second.waitForTimeout(600)
      check('the Library button goes back to the same library', await second.evaluate(() => window.__sameLibrary === true))
    } else check('the Library button is found', false)
    await open(second)
    check('and the book opens at its place again', await place(second) === before, `${before} and ${await place(second)}`)
    await reader(second).evaluate(() => { const link = document.createElement('a'); link.href = '/sign-in?returnTo=%2Freader'; link.id = 'check-link'; link.textContent = 'x'; document.body.append(link); link.click() })
    await second.waitForURL(/\/sign-in/, { timeout: 15000 })
    check('a link leaves with the whole window', second.frames().length === 1 && new URL(second.url()).pathname === '/sign-in')
    await second.context().close()

    // Safari keeps about 2.6 million characters for a site. On 26 Dec 2026 the saved catalogue took all but 70,000 of them
    // on tinct.app: the shelf's picture was refused, and the fallback waited for the card's paused lift for good.
    const full = await fresh()
    await full.addInitScript(() => {
      const keep = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) { if (key === 'tinct:desk-shelf') throw new DOMException('full', 'QuotaExceededError'); keep.call(this, key, value) }
    })
    await full.goto(`${BASE}/library?${ON}`); await library(full); await full.waitForTimeout(1200)
    const saved = await full.waitForFunction(() => sessionStorage.getItem('tinct:library-2-catalogue')?.length, null, { timeout: 15000 }).then(value => value.jsonValue())
    check('the saved catalogue leaves room for the opening', saved < 600_000, `${saved} characters`)
    await open(full)
    check('without room for the picture the book still opens', new URL(full.url()).pathname === '/reader')
    await full.context().close()

    // A page that stalls as the book leaves (0.1 s a frame): both halves of the flight are at the same place in it.
    const stalled = await fresh()
    await stalled.goto(`${BASE}/library?${ON}`); await library(stalled); await stalled.waitForTimeout(1200)
    await stalled.evaluate(() => {
      window.__apart = []
      // Its place in the flight (book-flight.js FLIGHT), by the clock both pages share and at its own speed (a track whose
      // speed changes is given a new start, and a place read at speed 1 then stood at the end while the book was 0.2 s
      // short of it, 31 Dec 2026): over, it lies still at the end, which is where a reader that comes late takes it up.
      const at = (book, origin) => { const track = book?.getAnimations()[0]; return track?.startTime == null ? null : Math.min(1219, (performance.timeOrigin + performance.now() - track.startTime - origin) * track.playbackRate) }
      // Compared while the library's half is the one seen, up to the frame that shows the reader's: after that the
      // library's half is covered (the reader's page is opaque; gone 0.12 s later, reader-frame.js), and the reader's may
      // settle at its own pace. So the frame is looked at before each sample (31 Dec 2026, release r9: looked at after it,
      // a sample one stalled frame past the hand-over compared the covered half with a reader already at 0.4×, 66 ms).
      let handed = false
      addEventListener('pointerdown', () => {
        const from = performance.now()
        const step = () => {
          const began = performance.now(); while (began - from < 900 && performance.now() - began < 110);
          const view = document.querySelector('[data-tinct-reader]')?.contentWindow
          const here = at(document.querySelector('.nr-opening')?.lastElementChild, performance.timeOrigin), there = view && at(view.document.querySelector('.flybook'), view.performance.timeOrigin)
          if (view && getComputedStyle(document.querySelector('[data-tinct-reader]')).opacity === '1') handed = true
          if (here != null && there != null && !handed) window.__apart.push(Math.round(Math.abs(here - there)))
          if (performance.now() - from < 8000) requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }, { once: true, capture: true })
    })
    await open(stalled)
    const apart = await stalled.evaluate(() => window.__apart)
    check('on a page that stalls, the reader takes the book up where it is', apart.length > 0 && apart.every(ms => ms <= 20), `${apart.length ? Math.max(...apart) : 'not seen'} ms apart`)
    await stalled.context().close()
    check('no page error', errors.length === 0, errors.slice(0, 3).join(' | '))
  } catch (error) { check('ran to the end', false, String(error).slice(0, 300)) }
  await browser.close()
}
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
