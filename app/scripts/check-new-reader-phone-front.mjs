#!/usr/bin/env node
/**
 * The phone's first opening and the title page it lands on (Anders, 26 Dec 2026, on his iPhone and in Chrome). Run
 * against scripts/reader-states/serve.mjs with --base http://127.0.0.1:3210, headless, other hosts stubbed, from the library's own tap, in Chromium (real touches) and WebKit:
 *   1. a view transition the library did not ask for is dropped, so WebKit draws the book (it dimmed the shelf, drew no
 *      book and put up the title page four seconds later);
 *   2. a reader that is late still gets the whole motion: the board swings, the title page does not take its place;
 *   3. the title page folds from the finger, on to chapter 1 and back again; put back, it stays; its pills still answer
 *      a tap and a swipe may start on one; a tap turns it as before; the saved place does not move;
 *   4. the top bar has no paper of its own over the document's (it blinked white after a turn in Safari).
 *
 *   node scripts/check-new-reader-phone-front.mjs [--base url] [--out dir]     (READER_ENGINES=webkit,chromium)
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { readerContext } from './lib/newReaderDist.mjs'

const outAt = process.argv.indexOf('--out'), OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const baseAt = process.argv.indexOf('--base')
const { origin, hostname } = new URL(baseAt < 0 ? 'http://127.0.0.1:3210' : process.argv[baseAt + 1])
if (!['127.0.0.1', 'localhost'].includes(hostname)) throw new Error('Use the local state server')
const results = [], wait = ms => new Promise(done => setTimeout(done, ms))
const W = 393, H = 664, BOOK = 'arabian-nights'

async function open(engine, { optIn = false, late = 0 } = {}) {
  const browser = await playwright[engine].launch({ headless: true })
  const { userAgent } = playwright.devices[engine === 'webkit' ? 'iPhone 15' : 'Pixel 7']
  const context = await readerContext(browser, origin, { phone: true, viewport: { width: W, height: H }, userAgent, init: { local: { 'tinct:new-reader': '1' } } })
  await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
  const page = await context.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(optIn => {
    // The library drops it too; here the reader is tested alone.
    if (optIn && location.pathname === '/library') addEventListener('pageswap', event => event.stopImmediatePropagation(), true)
    if (location.pathname !== '/reader') return
    window.__given = false
    window.__boxes = new Set()
    addEventListener('pagereveal', event => { window.__given = !!event.viewTransition }, true)
    const look = () => {
      const book = document.querySelector('#nr-opening .pho .bk')?.getBoundingClientRect()
      if (book?.width) window.__boxes.add(Math.round(book.x) + ',' + Math.round(book.width))
      requestAnimationFrame(look)
    }
    look()
    if (optIn) new MutationObserver((_, watch) => {
      if (!document.head) return
      watch.disconnect()
      document.head.append(Object.assign(document.createElement('style'), { textContent: '@view-transition{navigation:auto}' }))
    }).observe(document, { childList: true, subtree: true })
  }, optIn)
  await page.goto(`${origin}/library?newReader=1&sharedReader=1`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 20000 })
  const cover = page.locator(`#shelves canvas[data-book="${BOOK}"]`).first()
  await cover.evaluate(element => element.scrollIntoView({ block: 'center', inline: 'center' }))
  await wait(1000)
  if (late) await context.route('**/assets/index-*.js', async route => { await wait(late); await route.continue().catch(() => {}) })
  await cover.tap()
  await page.waitForURL(/\/reader/, { waitUntil: 'commit' })
  await page.waitForFunction(() => window.__tinctOpeningLast?.end && document.querySelector('.lab[data-nr-settled="true"] .nr-front.is-page'), null, { timeout: 30000 })
  const opening = await page.evaluate(() => ({ given: window.__given, boxes: window.__boxes.size, ...window.__tinctOpeningLast }))
  return { browser, context, page, errors, opening }
}

function report(name) {
  return (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 420) : ''}`) }
}

async function openings(engine, options, name) {
  const ok = report(`${engine}, ${name}`)
  let r
  try {
    r = await open(engine, options)
    const { given, boxes, mode, viewTransition, settled, swing } = r.opening, seen = { given, boxes, mode, viewTransition, settled, swing }
    if (options.optIn) ok('the page was given a transition it did not ask for, and dropped it', given && !viewTransition, seen)
    ok('the book lifts and its board swings', mode === 'cover' && !settled && swing != null && boxes > 12, seen)
    ok('no page errors', !r.errors.length, r.errors)
  } catch (error) { ok('ran', false, String(error).slice(0, 300)) }
  await r?.browser.close()
}

async function peel(engine) {
  const ok = report(engine)
  let r
  try {
    r = await open(engine)
    const { page, context } = r
    await wait(600)
    const cdp = engine === 'chromium' ? await context.newCDPSession(page) : null
    const send = (type, x, y) => cdp
      ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
      : page.evaluate(([type, x, y]) => {
        const on = window.__on = type === 'down' || !window.__on?.isConnected ? document.elementFromPoint(x, y) : window.__on
        on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 }))
      }, [type, x, y])
    const drag = async (x, y, to, hold = false) => {
      await send('down', x, y)
      let at = x
      for (const tx of to) { const from = at; for (let i = 1; i <= 8; i++) { at = from + (tx - from) * i / 8; await send('move', at, y); await wait(12) } }
      const lift = () => send('up', at, y)
      if (!hold) await lift()
      return lift
    }
    const state = () => page.evaluate(() => ({
      front: document.querySelector('.lab > .nr-front.is-page')?.dataset.frontPage ?? null, fold: document.querySelectorAll('.nr-fold').length,
      hidden: document.querySelectorAll('[data-nr-folding], [data-nr-front-fold]').length,
      place: Object.entries(localStorage).filter(([key]) => /place|position/i.test(key)).map(([key, value]) => key + value.replace(/"(at|updatedAt|savedAt|ts|time)":[^,}]+/g, '')).sort().join('|'),
    }))
    const rest = () => page.waitForFunction(() => !document.querySelector('.nr-fold') && !document.querySelector('[data-nr-calm],[data-nr-sliding]'), null, { timeout: 8000 }).then(() => wait(250))
    const shot = name => OUT ? page.screenshot({ path: path.join(OUT, `${engine}-${name}.png`) }) : null
    const y = 560, start = await state()
    ok('the opening lands on the title page', start.front === '0', start.front)
    await shot('0-title')

    let lift = await drag(340, y, [250, 170], true)
    const held = await state(); await wait(80); await shot('1-held')
    ok('it folds under the finger, and nothing has turned yet', held.fold === 1 && held.front === '0' && held.place === start.place, [held.front, held.fold])
    ok('the page it uncovers has words on it', await page.evaluate(() => {
      const under = document.querySelector('.nr-fold > .nr-slide-page')
      return !!under?.innerText.trim() && [...under.querySelectorAll('[data-testid="lab-word"], p, span')].some(word => word.getBoundingClientRect().width > 0 && getComputedStyle(word).visibility === 'visible')
    }))
    for (let i = 1; i <= 8; i++) { await send('move', 170 + 168 * i / 8, y); await wait(12) }
    await send('up', 338, y); await rest(); void lift
    const back = await state()
    ok('put back, it is the title page as before', back.front === '0' && !back.fold && !back.hidden && back.place === start.place, back)

    // Every title page there is, then chapter 1.
    let turns = 0
    while ((await state()).front !== null && turns < 6) { await drag(340, y, [170]); await rest(); turns++; if (turns === 1) await shot('2-turned') }
    const on = await state()
    ok('let go past the turn, one page at a time, it is chapter 1', on.front === null && turns >= 1 && !on.hidden && on.place === start.place, { turns, ...on })
    await shot('3-chapter')
    lift = await drag(60, y, [230], true); await wait(80)
    ok('back from chapter 1 the title page folds in from the finger', (await state()).fold === 1 && !!(await page.$('.nr-fold .nr-front')))
    await shot('4-back-held'); await lift(); await rest()
    const again = await state()
    ok('and stays', again.front === '0' && !again.hidden, again)

    // A pill: a swipe that starts on it folds and does not press it.
    const pill = await page.evaluate(() => { const box = document.querySelector('.lab > .nr-front .nr-tp-pill')?.getBoundingClientRect(); return box && [box.left + box.width / 2, box.top + box.height / 2] })
    const chosen = () => page.evaluate(() => document.querySelector('.lab > .nr-front .nr-tp-pill')?.outerHTML)
    const was = await chosen()
    lift = await drag(pill[0], pill[1], [pill[0] - 90, pill[0]], true)
    const onPill = (await state()).fold; await lift(); await rest()
    ok('a swipe may start on a version and does not choose it', onPill === 1 && await chosen() === was)
    await page.touchscreen.tap(350, y); await wait(700)
    ok('a tap still turns it', (await state()).front !== '0', (await state()).front)
    for (let i = 0; i < 4 && !await page.$('.lab > .nr-header.is-phone'); i++) { await page.touchscreen.tap(350, y); await wait(900) }
    ok('the top bar has no paper of its own over the document\'s', await page.evaluate(() => {
      const bar = document.querySelector('.lab > .nr-header.is-phone')
      return !document.documentElement.hasAttribute('data-nr-bleed') || !!bar && getComputedStyle(bar).backgroundImage === 'none' && getComputedStyle(bar).backgroundColor === 'rgba(0, 0, 0, 0)'
    }), await page.evaluate(() => ({ bleed: document.documentElement.hasAttribute('data-nr-bleed'), bar: !!document.querySelector('.lab > .nr-header.is-phone') })))
    ok('no page errors', !r.errors.length, r.errors)
  } catch (error) { ok('ran', false, String(error).slice(0, 400)) }
  await r?.browser.close()
}

const engines = (process.env.READER_ENGINES || 'webkit,chromium').split(',')
await Promise.all([
  ...engines.map(engine => peel(engine)),
  ...engines.includes('webkit') ? [openings('webkit', { optIn: true }, 'a transition not asked for'), openings('webkit', { late: 4600 }, 'a late reader')] : [],
])
console.log(`${results.filter(Boolean).length} of ${results.length} ok`)
process.exit(results.length && results.every(Boolean) ? 0 : 1)
