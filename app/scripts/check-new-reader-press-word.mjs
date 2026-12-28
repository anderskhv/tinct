#!/usr/bin/env node
/**
 * A long press takes the word under the finger, and the selection bar does not cover it (Anders's iPhone, 28 Dec 2026:
 * turned sideways, a press at the first line of Revelation 14 took words six lines below, and the bar lay on the first line).
 * Phone sideways and upright, iPad both ways (Scroll, and the open book sideways), opened so and turned into it; pressed on the first word, the first line
 * beside the drawn initial, mid-paragraph, and drawn on into the next paragraph. Asked of the page: the first word taken is the word whose box holds the
 * finger, the last the one it was lifted on; the bar's box meets no box of the selection.
 * Built dist on 127.0.0.1; other hosts stubbed; headless.
 *
 *   node scripts/check-new-reader-press-word.mjs      (READER_ENGINES=chromium,webkit; NEW_READER_DIST=dir)
 */
import * as playwright from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const PHONE = { name: 'phone', agent: IPHONE, up: { width: 402, height: 714 }, side: { width: 874, height: 290 } }
const TABLET = { name: 'iPad', agent: IPAD, up: { width: 834, height: 1112 }, side: { width: 1194, height: 752 } }
const SURFACES = [PHONE, TABLET].flatMap(device => [
  { device, label: device.name + ' upright', at: 'up' }, { device, label: device.name + ' sideways', at: 'side' },
  { device, label: device.name + ' turned sideways', from: 'up', at: 'side' }, { device, label: device.name + ' turned upright', from: 'side', at: 'up' },
])
const results = []

const words = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word[data-word-index]')].filter(w => !w.closest('.lab-page-measure, .nr-leaf-layer, .nr-slide-layer') && w.checkVisibility({ visibilityProperty: true })).flatMap(w => {
  const r = w.getClientRects()[0], hit = r && r.width && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
  const chapter = Number(w.closest('[data-book-scroll-chapter]')?.dataset.bookScrollChapter ?? w.closest('.lab-hearing-line')?.dataset.chapter ?? document.querySelector('.lab').dataset.chapter)
  return hit && w.contains(hit) ? [{ chapter, p: Number(w.dataset.paragraphIndex), w: Number(w.dataset.wordIndex), text: w.textContent.trim(), x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top }] : []
}))
const taken = page => page.evaluate(() => {
  const list = [...document.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word.is-selecting')], box = r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })
  const bar = document.querySelector('[data-testid="nr-selection-bar"]')?.getBoundingClientRect(), rects = list.flatMap(w => [...w.getClientRects()]).filter(r => r.width)
  const id = w => w && w.dataset.paragraphIndex + ':' + w.dataset.wordIndex
  return { first: id(list[0]), last: id(list.at(-1)), n: list.length, bar: bar && box(bar), covered: bar ? rects.filter(r => Math.min(r.right, bar.right) - Math.max(r.left, bar.left) > 1 && Math.min(r.bottom, bar.bottom) - Math.max(r.top, bar.top) > 1).length : null }
})

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch({ headless: true })
  for (const { device, label, from, at } of SURFACES) {
    const ok = (what, pass, detail) => { results.push(!!pass); console.log((pass ? 'ok  ' : 'FAIL') + ' ' + engine + ' ' + label + ': ' + what + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 500))) }
    const context = await readerContext(browser, origin, { phone: true, scale: 1, userAgent: device.agent, viewport: device[from ?? at], init: {
      handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'bsb-en', savedPlace: { bookId: 'bible', chapterNumber: 1181, paragraphIndex: 0, wordIndex: 0, page: 0 } },
      local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'dark', darkMode: true }) } } })
    if (device === TABLET) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    const page = await context.newPage()
    try {
      await page.goto(origin + '/reader?sharedReader=1&newReader=1', { waitUntil: 'domcontentloaded' })
      await readerReady(page); await page.waitForTimeout(2500)
      if (from) { await page.setViewportSize(device[at]); await page.waitForTimeout(4000) }
      const layout = await page.evaluate(() => document.querySelector('.lab').dataset.nrLayout)
      const cdp = engine === 'chromium' ? await context.newCDPSession(page) : null
      const send = (type, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
        : page.evaluate(([type, x, y]) => { const on = window.__on = type === 'down' || !window.__on?.isConnected ? document.elementFromPoint(x, y) : window.__on
          on.dispatchEvent(new PointerEvent('pointer' + type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1 })) }, [type, x, y])
      // In Scroll the chapter's opening may stand below or above the window: brought a little below its top.
      await page.evaluate(() => { const host = document.querySelector('[data-testid="continuous-reader"]'); if (!host) return; const first = host.querySelector('[data-book-scroll-chapter="1181"] .lab-hearing-word[data-paragraph-index="0"]') ?? host.querySelector('.lab-hearing-word[data-paragraph-index="0"]'); host.scrollBy(0, first.getBoundingClientRect().top - 90) })
      await page.waitForTimeout(1200)
      const pick = { 'the first word': l => [l[0], l[2]], 'the first line': l => { const row = l.filter(w => Math.abs(w.top - l[0].top) < 3); return [row[3] ?? row[1], row[5] ?? row.at(-1)] },
        'mid-paragraph': l => { const row = l.filter(w => w.top > l[0].top + 30); return [row[4], row[9]] }, 'into the next paragraph': l => { const i = l.findIndex((w, n) => n > 4 && w.p > l[n - 1].p && w.chapter === l[n - 1].chapter); return i < 0 ? null : [l[i - 2], l[i + 2]] } }
      for (const [where, choose] of Object.entries(pick)) {
        const list = (await words(page)).filter(w => w.chapter === 1181), ends = choose(list)
        if (!ends?.[0] || !ends[1]) { ok(where + ': words to press', false, list.length); continue }
        const [a, b] = ends
        await send('down', a.x, a.y); await page.waitForTimeout(600)
        for (let i = 1; i <= 6; i++) { await send('move', a.x + (b.x - a.x) * i / 6, a.y + (b.y - a.y) * i / 6); await page.waitForTimeout(30) }
        await page.waitForTimeout(120); await send('up', b.x, b.y)
        await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(500)
        const got = await taken(page)
        ok(where + ' (' + layout + '): the words under the finger', got.first === a.p + ':' + a.w && got.last === b.p + ':' + b.w, { a, b, got })
        ok(where + ' (' + layout + '): the bar is up and covers none of them', got.covered === 0, got)
        await page.keyboard.press('Escape'); await page.waitForTimeout(500)
      }
    } catch (error) { ok('ran to its end', false, String(error).slice(0, 300)) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(results.filter(Boolean).length + '/' + results.length + ' passed')
process.exit(results.length && results.every(Boolean) ? 0 : 1)
