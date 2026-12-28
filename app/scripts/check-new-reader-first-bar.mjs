#!/usr/bin/env node
/**
 * The top bar comes back after a book's title page (28 Dec 2026: on a phone held sideways, a book opened for the first
 * time had no bar for the whole of chapter 1, so no Contents, no Aa and no way to the library). Text that scrolls
 * has its bar as soon as the title page is left; one turned page by page has it from the first turn, as before.
 * The title page itself has no bar over it, and the bar's return never moves the saved place.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-first-bar.mjs [--shots dir]
 */
import * as playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null
const BOOK = 'frankenstein'
const CASES = [
  { name: 'phone sideways', size: [844, 390], touch: true, scrolls: true },
  { name: 'phone turned sideways on page 1', size: [402, 714], turned: [844, 390], touch: true, scrolls: true },
  { name: 'phone upright', size: [402, 714], touch: true },
  { name: 'narrow desktop window', size: [860, 800], view: 'margin' },
]
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const one of CASES) {
    const label = engine + ' · ' + one.name
    const context = await readerContext(browser, origin, { phone: !!one.touch, scale: 1, ...(one.touch ? { userAgent: IPHONE } : {}), viewport: { width: one.size[0], height: one.size[1] }, init: {
      handoff: { kind: 'open-reader', bookId: BOOK, primaryEditionKey: 'original-en', resumeLatest: true, firstOpening: true, savedPlace: { bookId: BOOK, chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } },
      local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }), ...(one.view ? { 'tinct:reader-desktop-layout': JSON.stringify({ [BOOK]: one.view }) } : {}) } } })
    const page = await context.newPage()
    let n = 0
    const shot = async () => { if (shots) await page.screenshot({ path: shots + '/' + label.replace(/[^a-z0-9]+/gi, '-') + '-' + n++ + '.png' }) }
    const look = () => page.evaluate(book => {
      const bar = document.querySelector('.lab > .nr-header, .lab [data-testid="nr-header"]'), box = bar?.getBoundingClientRect()
      const place = JSON.parse(localStorage['tinct-lab-position'] ?? '{}').books?.[book], text = document.querySelector('[data-testid="continuous-reader"]')
      return { layout: document.querySelector('.lab')?.dataset.nrLayout, front: [...document.querySelectorAll('.nr-front')].some(e => e.getBoundingClientRect().width > 0 && e.checkVisibility({ visibilityProperty: true })), bar: !!bar, shown: !!box && box.bottom > 20 && !bar.classList.contains('is-quiet'),
        contents: !!document.querySelector('[data-testid="nr-header-chapter"]'), top: text ? Math.round(text.scrollTop) : null, saved: place ? [place.sequentialChapter, place.paragraphIndex, place.wordIndex].join(':') : null }
    }, BOOK)
    const settle = async want => { let now; for (let i = 0; i < 40; i++) { now = await look(); if (want(now)) return now; await page.waitForTimeout(200) } return now }
    const on = async () => { const [w, h] = one.size; if (one.touch) await page.touchscreen.tap(w - 30, Math.round(h * .6)); else await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500) }
    const scroll = async (by, steps) => { for (let i = 0; i < steps; i++) { await page.evaluate(by => { const text = document.querySelector('[data-testid="continuous-reader"]'); text.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: by })); text.scrollBy(0, by) }, by); await page.waitForTimeout(40) } await page.waitForTimeout(900) }
    try {
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page); await page.waitForTimeout(3000)
      const title = await look(); await shot()
      say(title.front && !title.bar && title.saved === null, label + ': the title page stands with no bar over it', title)
      for (let i = 0; i < 6 && (await look()).front; i++) await on()
      let first = await settle(s => !s.front)
      if (one.turned) { await page.setViewportSize({ width: one.turned[0], height: one.turned[1] }); await page.waitForTimeout(2000); first = await look() }
      if (one.scrolls) {
        first = await settle(s => s.contents); await shot()
        say(!first.front && first.contents, label + ': the bar is there with chapter 1', first)
        await page.waitForTimeout(1500); const rest = await look()
        say(rest.saved === null || rest.saved === '1:0:0', label + ': the bar moves no place', rest)
        await scroll(60, 12); const down = await look(); await scroll(-30, 6); const back = await settle(s => s.shown); await shot()
        say(back.shown && back.top > 100, label + ': read on and back a little, the bar comes down', { down, back })
        const place = back.saved; await page.waitForTimeout(1200)
        say(!!place && place.startsWith('1:') && (await look()).saved === place, label + ': the place read to is the one saved', { place, now: await look() })
        await page.getByTestId('nr-header-chapter').first()[one.touch ? 'tap' : 'click']({ timeout: 8000 })
        await page.getByTestId('nr-contents-row').first().waitFor({ timeout: 8000 })
        say(true, label + ': Contents opens from it')
      } else {
        say(!first.bar, label + ': page 1 stands without the bar', first)
        await on(); const second = await settle(s => s.contents); await shot()
        say(second.contents, label + ': the first turn brings the bar', second)
      }
    } catch (error) { say(false, label + ': ran', [String(error).slice(0, 260), await look().catch(() => null)]) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
