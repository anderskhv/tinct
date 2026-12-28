#!/usr/bin/env node
/**
 * A tablet turned on its side while the chapter is laid out again (28 Dec 2026, live site: the right page stood blank
 * for seconds in Safari's engine). From the turn to the text the right page shows words, or the bars of a chapter on its
 * way, with at most 900 ms of neither, and no bar runs through the engraving on the left.
 * Frankenstein, Letter 1 and a page further in, upright to sideways, then opened again at the same place.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-rotate-wait.mjs [--out <dir>]
 */
import * as playwright from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const option = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const out = option('--out')
if (out) mkdirSync(out, { recursive: true })
const LONGEST = 900
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const [name, chapter, paragraph] of [['Letter 1', 1, 0], ['Letter 4', 4, 6]]) {
    const label = engine + ' · ' + name
    const context = await readerContext(browser, origin, { phone: true, scale: 1, userAgent: IPAD, viewport: { width: 820, height: 1180 }, init: {
      handoff: handoffAt('frankenstein', chapter, paragraph, 0, 'original-en'),
      local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }) } } })
    await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(String(error).slice(0, 200)))
    const place = () => page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return root.dataset.chapter + ':' + root.dataset.place })
    try {
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page); await page.waitForTimeout(3500)
      const before = await place()
      await page.setViewportSize({ width: 1180, height: 820 })
      const watch = page.evaluate(async () => {
        const from = performance.now(), seen = []
        const count = selector => [...document.querySelectorAll(selector)].filter(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 1 && r.top > 40 && r.bottom < innerHeight && r.left >= innerWidth / 2 && r.right <= innerWidth && !el.closest('.lab-page-measure') && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) }).length
        let since = null, longest = 0, arrived = null, crossed = 0
        while (performance.now() - from < 15000) {
          const now = performance.now(), words = count('.lab-hearing-word') > 20, bars = count('.nr-loading-bar') > 5
          if (words || bars) since = null; else { since ??= now; longest = Math.max(longest, now - since) }
          if (seen.at(-1)?.[1] !== words || seen.at(-1)?.[2] !== bars) seen.push([Math.round(now - from), words, bars])
          if (words && !bars && innerWidth > innerHeight) { arrived ??= now; if (now - arrived > 1500) break } else arrived = null
          const art = document.querySelector('.nr-frontispiece, .nr-front.is-facing')?.getBoundingClientRect()
          if (art?.width) crossed = Math.max(crossed, [...document.querySelectorAll('.nr-loading-bar')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.left < art.right && r.right > art.left && r.top < art.bottom && r.bottom > art.top && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) }).length)
          await new Promise(done => setTimeout(done, 40))
        }
        return { longest: Math.round(longest), arrived: arrived && Math.round(arrived - from), crossed, seen }
      })
      if (out) { await page.waitForTimeout(1100); await page.screenshot({ path: `${out}/${engine}-${chapter}-turning.png` }) }
      const got = await watch
      if (out) await page.screenshot({ path: `${out}/${engine}-${chapter}-turned.png` })
      say(got.arrived != null && got.longest <= LONGEST, `${label}: turned on its side, the right page is never left empty`, got)
      say(got.crossed === 0, `${label}: no bars through the engraving`, got.crossed)
      console.log(`     ${label}: text after ${got.arrived} ms, at most ${got.longest} ms with nothing`)
      say(await place() === before, `${label}: the same place`, { before, after: await place() })
      await page.waitForTimeout(1500); await page.reload(); await readerReady(page); await page.waitForTimeout(2500)
      say(await place() === before, `${label}: opened again, the same place`, { before, back: await place() })
      say(errors.length === 0, label + ': no page errors', errors.slice(0, 3))
    } catch (error) { say(false, label + ': ran', String(error).slice(0, 300)); if (out) await page.screenshot({ path: `${out}/${engine}-${chapter}-error.png` }).catch(() => {}) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
