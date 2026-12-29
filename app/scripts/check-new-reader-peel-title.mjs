#!/usr/bin/env node
/**
 * The title page of Book mode's opening pulled over by its outer edge (core/NrLeafTurn.tsx `liftTitle`; Anders, 28 Dec 2026).
 * From the library, a first visit: the leaf comes up with the title on it, chapter 1 under it and the engraving on its
 * back; let go early, flicked back, called off or resized it lies back down; let go past the turn it turns once, onto
 * what was seen under it. A key, a tap of the arrow and the page's own buttons keep working, a pull off a button presses
 * nothing, no place is saved on the title page, and the next page is pulled and saved as any other.
 *   node scripts/reader-states/serve.mjs --dist dist --port 3210 & node scripts/check-new-reader-peel-title.mjs --base http://127.0.0.1:3210
 *   [--webkit|--firefox] [--size 1440x900] [--dark] [--only on,early,...]
 */
import * as playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext } from './lib/newReaderDist.mjs'

const args = process.argv.slice(2), value = (name, or) => args.includes(name) ? args[args.indexOf(name) + 1] : or
const base = value('--base', 'http://127.0.0.1:3210'), engine = args.includes('--webkit') ? 'webkit' : args.includes('--firefox') ? 'firefox' : 'chromium'
const [width, height] = value('--size', '1440x900').split('x').map(Number), theme = args.includes('--dark') ? 'dark' : 'light', only = value('--only', '').split(',').filter(Boolean)
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const slow = engine === 'webkit' ? 3 : 1
// Without a mouse of its own, Firefox on a server says there is none, and draws no leather book.
const browser = await markInternal(await playwright[engine].launch(engine === 'firefox' ? { firefoxUserPrefs: { 'ui.primaryPointerCapabilities': 6, 'ui.allPointerCapabilities': 6 } } : {}))
let failed = 0
const check = (pass, name, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${pass ? '' : ' ' + JSON.stringify(detail)?.slice(0, 500)}`) }

async function open({ begun = false, tablet = false, atOnce = false } = {}) {
  const context = await readerContext(browser, base, { scale: 1, ...(tablet ? { phone: true, userAgent: IPAD } : {}), viewport: tablet ? { width: 1180, height: 820 } : { width, height }, init: { local: { 'tinct-lab-prefs': JSON.stringify({ theme, seenOnce: { 'intro:device': true } }), 'tinct:selection-actions-used': '1' } } })
  if (tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
  const page = await context.newPage()
  page.on('pageerror', error => { if (!/access control/.test(String(error))) check(false, 'no page error', String(error)) })
  const enter = async wanted => {
    await page.goto(`${base}/library?book=frankenstein&newReader=1&sharedReader=1`)
    await page.waitForSelector('#hero-book canvas[data-painted]', { timeout: 60000 })
    await page.waitForTimeout(1500)
    await page.locator('#hero-book canvas').first().click()
    for (let i = 0; i < 400; i++) {
      for (const frame of page.frames()) if (await frame.evaluate(wanted => document.querySelector('.lab')?.dataset.readerReady === 'true' && (document.querySelector('.lab').dataset.nrFly === 'flyleaf') === (wanted === 'title'), wanted).catch(() => false)) { if (!atOnce) await page.waitForTimeout(4000 * slow); return frame }
      await page.waitForTimeout(atOnce ? 20 : 200)
    }
    throw new Error(`the ${wanted} page never lay open`)
  }
  let reader = await enter('title')
  // The board has swung open and nothing moves any more.
  if (atOnce) await reader.waitForFunction(() => { const fx = document.querySelector('.nr-delight-fx'); return fx?.querySelector('.board')?.style.display === 'none' && !fx.getAnimations({ subtree: true }).length }, null, { polling: 'raf', timeout: 30000 })
  if (begun) {
    // Read to the second spread and left; the library opens it there, and the reader pages back to the title.
    for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1800 * slow) }
    reader = await enter('text')
    for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(2500 * slow) }
  }
  const box = await reader.evaluate(() => { const r = document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-right').getBoundingClientRect(); return { right: r.right, bottom: r.bottom, top: r.top, width: r.width } })
  const from = { x: box.right - 14, y: box.bottom - 14 }
  let at = from.x
  return { page, reader, box, from,
    look: () => reader.evaluate(() => {
      const lab = document.querySelector('.lab'), place = JSON.parse(localStorage['tinct-lab-position'] ?? '{}').books?.frankenstein
      return { chapter: lab.dataset.chapter, fly: lab.dataset.nrFly ?? null, leaf: document.querySelectorAll('.nr-leaf-layer > *').length, air: document.querySelectorAll('.nr-title-air').length,
        folios: [...document.querySelectorAll('.lab-page-wrap:not(.nr-title-air) > .nr-book .nr-folio')].map(e => e.textContent).join(), saved: place ? [place.sequentialChapter, place.paragraphIndex, place.wordIndex].join() : null }
    }),
    /** A real finger (Chromium only), from the bottom corner of either page: this many pages' widths inward. */
    finger: async widths => {
      const cdp = await context.newCDPSession(page), touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y: from.y }] })
      const x = box.right - 34
      await touch('touchStart', x)
      for (let k = 1; k <= 14; k++) { await touch('touchMove', x - widths * box.width * k / 14); await page.waitForTimeout(16) }
      return () => touch('touchEnd')
    },
    press: async (x = from.x, y = from.y) => { at = x; await page.mouse.move(x - 40, y - 10); await page.mouse.move(x, y); await page.mouse.down() },
    to: async (widths, { steps = 14, pause = 14 } = {}) => { const first = at, end = Math.max(4, from.x - widths * box.width); for (let k = 1; k <= steps; k++) { at = first + (end - first) * k / steps; await page.mouse.move(at, from.y); if (pause) await page.waitForTimeout(pause) } },
    up: () => page.mouse.up(), rest: ms => page.waitForTimeout(ms * slow),
    shot: () => page.screenshot({ clip: { x: Math.round(box.right - 2 * box.width) + 30, y: Math.round(box.top) + 18, width: Math.round(2 * box.width) - 60, height: Math.round(box.bottom - box.top) - 36 } }),
    close: () => context.close() }
}
const apart = (page, a, b) => page.evaluate(async ([a, b]) => {
  const data = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data }
  const [x, y] = [await data(a), await data(b)]; let clear = 0
  for (let k = 0; k < x.length; k += 4) if (Math.max(Math.abs(x[k] - y[k]), Math.abs(x[k + 1] - y[k + 1]), Math.abs(x[k + 2] - y[k + 2])) > 24) clear++
  return +(clear / x.length * 400).toFixed(3)
}, [a.toString('base64'), b.toString('base64')])
/** The title's words as they stand, and, once turned, whether the print behind them reads backwards: how like each its ink is, column by column. */
const titleInk = reader => reader.evaluate(() => {
  const page = document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-right').getBoundingClientRect(), range = document.createRange()
  const size = e => parseFloat(getComputedStyle(e).fontSize), title = [...document.querySelectorAll('.nr-front.is-landing:not(.nr-delight-fx *) *')].filter(e => !e.children.length && e.textContent.trim()).sort((a, b) => size(b) - size(a))[0]
  range.selectNodeContents(title)
  const box = range.getBoundingClientRect(), style = getComputedStyle(title)
  return { text: title.textContent.trim(), font: `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`, x: box.left - page.left, y: box.top - page.top, h: box.height }
})
const printed = (reader, title) => reader.evaluate(({ text, font, x, y, h }) => {
  const page = document.querySelector('.lab-page-wrap > .nr-book > .nr-page.is-left'), print = page.querySelector(':scope > .nr-ghost[data-print="title"]')
  if (!print) return null
  const w = page.offsetWidth, columns = (draw, backwards) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: page.offsetHeight }), ctx = canvas.getContext('2d')
    draw(ctx)
    const { data } = ctx.getImageData(0, Math.round(y), w, Math.round(h)), ink = Array(w).fill(0)
    for (let i = 3; i < data.length; i += 4) ink[(i >> 2) % w] += data[i]
    return backwards ? ink.reverse() : ink
  }
  const words = ctx => { ctx.font = font; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + h / 2) }
  const seen = columns(ctx => ctx.drawImage(print, 0, 0, w, page.offsetHeight)), dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0)
  const like = other => +(dot(seen, other) / Math.sqrt(dot(seen, seen) * dot(other, other))).toFixed(3)
  return { backwards: like(columns(words, true)), forwards: like(columns(words)) }
}, title)
const atTitle = s => s.fly === 'flyleaf' && !s.air && s.chapter === '1' && s.saved === null
const atFirst = s => s.fly === 'first' && !s.air && !s.leaf && s.chapter === '1' && s.folios === '1'

const cases = {
  on: async t => {
    const flat = await t.shot(), title = theme === 'light' ? await titleInk(t.reader) : null
    await t.press(); await t.to(.02, { steps: 3 }); await t.rest(300)
    const up = await t.look(), lifted = await t.shot()
    check(up.air === 1 && up.fly === 'flyleaf' && up.saved === null, 'the title page comes up in the hand', up)
    check(await apart(t.page, flat, lifted) < 6, 'it is the page that lay there', await apart(t.page, flat, lifted))
    await t.to(3, { steps: 24 }); await t.rest(300)
    const over = await t.shot(), held = await t.look()
    check(held.fly === 'flyleaf' && held.saved === null, 'pulled right over and still held, nothing has turned', held)
    await t.up(); await t.rest(1500)
    const now = await t.look(), gap = await apart(t.page, over, await t.shot())
    check(atFirst(now), 'let go, it turns once, to page 1', now)
    check(gap < .3, 'what lay under it is what stays', gap)
    if (title) {
      const print = await printed(t.reader, title)
      check(print?.backwards > .9 && print.backwards > print.forwards, 'the title seen from behind reads backwards', print)
    }
    await t.press(); await t.to(.6); await t.up(); await t.rest(2500)
    const next = await t.look()
    check(next.folios === '2,3' && next.saved?.startsWith('1,'), 'the next page is pulled as any other, and its place saved', next)
  },
  early: async t => {
    const flat = await t.shot()
    await t.press(); await t.to(.15); await t.rest(200); await t.up(); await t.rest(900)
    check(atTitle(await t.look()) && await apart(t.page, flat, await t.shot()) < .05, 'let go early, it lies back down', await t.look())
    await t.press(); await t.to(.6); await t.to(.3); await t.up(); await t.rest(900)
    check(atTitle(await t.look()), 'taken back, it lies back down', await t.look())
    await t.press(); await t.to(.6); await t.page.keyboard.press('Escape'); await t.up(); await t.rest(900)
    check(atTitle(await t.look()), 'Escape puts it back', await t.look())
    await t.press(); await t.to(.4); await t.up(); await t.rest(1500)
    check(atFirst(await t.look()), 'past a quarter it turns', await t.look())
    await t.page.keyboard.press('ArrowLeft'); await t.rest(2000)
    check((await t.look()).fly === 'flyleaf' && await apart(t.page, flat, await t.shot()) < .3, 'a key back brings the title page again', await t.look())
    await t.press(); await t.to(.6); await t.up(); await t.rest(1500)
    check(atFirst(await t.look()), 'and it can be pulled again', await t.look())
  },
  keys: async t => {
    await t.press(); await t.to(.5); await t.page.keyboard.press('ArrowRight'); await t.up(); await t.rest(2500)
    check(atFirst(await t.look()), 'a key while it is held turns it once', await t.look())
    await t.page.keyboard.press('ArrowLeft'); await t.rest(2000)
    await t.press(); await t.to(.12); await t.rest(200); await t.up(); await t.page.keyboard.press('ArrowRight'); await t.rest(2500)
    check(atFirst(await t.look()), 'a key while it goes back turns it once', await t.look())
    await t.page.keyboard.press('ArrowLeft'); await t.rest(2000)
    await t.press(); await t.to(.4, { steps: 5 }); await t.up(); await t.page.keyboard.press('ArrowRight'); await t.rest(3000)
    check((await t.look()).folios === '2,3', 'a key while it falls turns the page after it', await t.look())
  },
  buttons: async t => {
    const spot = async text => { const b = await t.reader.locator('.nr-front.is-landing').getByText(text, { exact: true }).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }
    const edition = () => t.reader.evaluate(() => [...document.querySelectorAll('.nr-front.is-landing:not(.nr-delight-fx *) button')].map(b => [b.textContent, b.getAttribute('aria-pressed') ?? b.getAttribute('aria-checked'), b.className].join()).join('|'))
    const before = await edition(), panels = () => t.reader.evaluate(() => document.querySelectorAll('[role="dialog"], .nr-panel, .nr-card').length), none = await panels()
    for (const name of ['Modern English · AI', 'Summary', 'Primer']) {
      const at = await spot(name)
      await t.page.mouse.move(at.x, at.y); await t.page.mouse.down()
      for (let k = 1; k <= 12; k++) { await t.page.mouse.move(at.x - 25 * k, at.y); await t.page.waitForTimeout(12) }
      await t.page.mouse.up(); await t.rest(600)
      check(atTitle(await t.look()) && await edition() === before && await panels() === none, `a pull off "${name}" neither presses it nor turns`, [await t.look(), await panels()])
    }
    await t.reader.locator('.nr-front.is-landing').getByText('Modern English · AI', { exact: true }).first().click(); await t.rest(2500)
    check(await edition() !== before && (await t.look()).fly === 'flyleaf', 'an edition can still be chosen', await edition())
    await t.press(); await t.to(.6); await t.up(); await t.rest(2500)
    check(atFirst(await t.look()), 'and the page then pulled', await t.look())
    await t.page.keyboard.press('ArrowLeft'); await t.rest(2000)
    await t.reader.locator('.nr-front.is-landing').getByText('Summary', { exact: true }).first().click(); await t.rest(1500)
    check(await panels() > none, 'Summary opens', await panels())
  },
  atOnce: async t => {
    await t.press(); await t.to(.5, { steps: 18 }); await t.rest(250)
    const held = await t.look()
    check(held.air === 1 && held.saved === null, 'the moment the book lies open the title page comes up in the hand', held)
    await t.up(); await t.rest(1200)
    check(atFirst(await t.look()), 'and it turns once', await t.look())
    await t.press(); await t.to(.5); await t.up(); await t.rest(2500)
    check((await t.look()).folios === '2,3', 'the page after it straight away too', await t.look())
  },
  begun: async t => {
    const start = await t.look()
    check(start.fly === 'flyleaf', 'a book already begun is paged back to its title page', start)
    await t.press(); await t.to(.5); await t.rest(200)
    const held = await t.look()
    check(held.air === 1 && held.saved === start.saved, 'there too it comes up, and the saved place stays', { start, held })
    await t.to(.1); await t.up(); await t.rest(900)
    check((await t.look()).fly === 'flyleaf' && (await t.look()).saved === start.saved, 'it lies back down, the place untouched', await t.look())
    await t.press(); await t.to(.6); await t.up(); await t.rest(1500)
    check(atFirst(await t.look()), 'and it turns once', await t.look())
    await t.press(); await t.to(.6); await t.up(); await t.rest(2500)
    const next = await t.look()
    check(next.folios === '2,3' && next.saved?.startsWith('1,'), 'the next page too, and its place is saved', next)
  },
  tablet: async t => {
    if (engine !== 'chromium') return
    let lift = await t.finger(.5); await t.rest(300)
    check((await t.look()).air === 1, 'on a tablet a finger takes the title page by its bottom corner', await t.look())
    await lift(); await t.rest(1800)
    check(atFirst(await t.look()), 'let go, it turns once', await t.look())
    lift = await t.finger(.5); await t.rest(300)
    check((await t.look()).leaf > 0, 'and the page after it by the same corner', await t.look())
    await lift(); await t.rest(2500)
    check((await t.look()).folios === '2,3', 'which turns once too', await t.look())
    for (let i = 0; i < 2; i++) { await t.page.keyboard.press('ArrowLeft'); await t.rest(2500) }
    lift = await t.finger(.5); await lift()
    await t.page.touchscreen.tap(t.box.right - 60, t.from.y - 140); await t.rest(3000)
    check((await t.look()).folios === '2,3', 'a tap while the title page falls turns the page after it', await t.look())
  },
  resized: async t => {
    await t.press(); await t.to(.5); await t.page.setViewportSize({ width: width - 120, height: height - 40 }); await t.rest(1500); await t.up(); await t.rest(1200)
    check(atTitle(await t.look()), 'a window resized under it puts it back', await t.look())
    await t.page.setViewportSize({ width, height }); await t.rest(2500)
    await t.press(); await t.to(.6); await t.up(); await t.rest(1500)
    check(atFirst(await t.look()), 'and it can be pulled after that', await t.look())
  },
  quick: async t => {
    await t.press(); await t.to(.08, { steps: 4, pause: 0 }); await t.up(); await t.rest(2000)
    const flicked = await t.look()
    check(atFirst(flicked) || atTitle(flicked), 'a flick turns it once or not at all', flicked)
    if (atTitle(flicked)) { await t.page.keyboard.press('ArrowRight'); await t.rest(2000) }
    for (let i = 0; i < 3; i++) { await t.page.keyboard.press('ArrowRight'); await t.rest(1300) }
    const on = await t.look()
    await t.page.reload(); await t.page.waitForTimeout(9000 * slow)
    const frames = await Promise.all(t.page.frames().map(f => f.evaluate(() => { const p = JSON.parse(localStorage['tinct-lab-position'] ?? '{}').books?.frankenstein; return p ? [p.sequentialChapter, p.paragraphIndex, p.wordIndex].join() : null }).catch(() => null)))
    check(on.saved !== null && frames.includes(on.saved), 'read on, a reload keeps the place', { on, frames })
  },
}
for (const [name, run] of Object.entries(cases)) {
  if (only.length && !only.includes(name)) continue
  let t = null
  try { t = await open({ begun: name === 'begun', tablet: name === 'tablet', atOnce: name === 'atOnce' }); await run(t) } catch (error) { check(false, `${name}: ran`, String(error).slice(0, 400)) }
  await t?.close()
}
await browser.close()
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
