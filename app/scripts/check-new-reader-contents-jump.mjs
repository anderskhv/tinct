#!/usr/bin/env node
/**
 * A far chapter chosen in Contents never leaves the open book empty (28 Dec 2026, live site): in Safari's engine the
 * two pages stood without a word for 2 to 3.5 s while the chapter was laid out. From the press to the chapter's text,
 * every page shows words, the page it had, or the bars of a chapter on its way; at most 900 ms without any of them.
 * Frankenstein, Letter 1 to Chapter 22 and back, in the two-page book on a computer and a sideways tablet. Then the
 * chapter opens at its start, and opening the book again shows it there.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-contents-jump.mjs [--only <surface>] [--out <dir>]
 */
import * as playwright from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const option = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const only = option('--only')?.split(','), out = option('--out')
if (out) mkdirSync(out, { recursive: true })
const SURFACES = [
  { name: 'desktop-book', size: [1440, 900] },
  { name: 'ipad-sideways', size: [1194, 790], agent: IPAD, tablet: true },
].filter(surface => !only || only.includes(surface.name))
const LONGEST = 900
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const surface of SURFACES) {
    const label = engine + ' · ' + surface.name
    const context = await readerContext(browser, origin, { phone: !!surface.tablet, scale: 1, userAgent: surface.agent, viewport: { width: surface.size[0], height: surface.size[1] }, init: {
      handoff: handoffAt('frankenstein', 1, 0, 0, 'original-en'),
      local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }), ...(surface.tablet ? {} : { 'tinct:reader-desktop-layout': JSON.stringify({ frankenstein: 'two-page' }) }) } } })
    if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(String(error).slice(0, 200)))
    const place = () => page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return root.dataset.chapter + ':' + root.dataset.place })
    try {
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page); await page.waitForTimeout(3500)
      for (const [name, chapter] of [['Chapter 22', 26], ['Letter 2', 2]]) {
        await page.locator('[data-testid="nr-header-chapter"]').first()[surface.tablet ? 'tap' : 'click'](); await page.locator('.nr-c').first().waitFor({ timeout: 8000 }); await page.waitForTimeout(900)
        const row = page.locator('.nr-c').getByText(new RegExp('^' + name + '\\.?$')).first()
        await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(300)
        const watch = page.evaluate(async chapter => {
          const seen = [], from = performance.now(), root = () => document.querySelector('[data-testid="lab-root"]')
          const shows = () => {
            const wide = [...document.querySelectorAll('.lab-hearing-word, .nr-loading-bar, .nr-leaf-turn .nr-page *')].filter(el => {
              const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 1 && r.top > 40 && r.bottom < innerHeight && r.left >= 0 && r.right <= innerWidth && !el.closest('.lab-page-measure') && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) })
            return wide.length > 20
          }
          let since = null, longest = 0, arrived = null, columns = null
          while (performance.now() - from < 14000) {
            const now = performance.now(), any = shows()
            if (any) since = null; else { since ??= now; longest = Math.max(longest, now - since) }
            const words = [...document.querySelectorAll('.lab-hearing-word')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.top > 40 && r.bottom < innerHeight && r.left >= 0 && r.right <= innerWidth && !el.closest('.lab-page-measure') && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) }).length
            const bars = document.querySelectorAll('.nr-loading-bar').length
            if (bars) columns = [...document.querySelectorAll('.nr-loading-leaf')].map(leaf => Math.round(Math.max(...[...leaf.querySelectorAll('.nr-loading-bar')].map(bar => bar.getBoundingClientRect().width))))
            if (seen.at(-1)?.[1] !== words > 20 || seen.at(-1)?.[2] !== bars > 0) seen.push([Math.round(now - from), words > 20, bars > 0])
            if (Number(root()?.dataset.chapter) === chapter && words > 20 && !bars && !document.querySelector('.nr-c')) { arrived ??= now; if (now - arrived > 800) break }
            await new Promise(done => setTimeout(done, 40))
          }
          return { longest: Math.round(longest), arrived: arrived && Math.round(arrived - from), columns, seen }
        }, chapter)
        await page.waitForTimeout(60); await row[surface.tablet ? 'tap' : 'click']()
        if (out) for (const at of [700, 700]) { await page.waitForTimeout(at); await page.screenshot({ path: `${out}/${engine}-${surface.name}-${chapter}-${at}.png` }) }
        const got = await watch
        say(got.arrived != null && got.longest <= LONGEST, `${label}: to ${name}, the pages are never left empty`, got)
        if (got.columns) say(got.columns.length === 2 && Math.abs(got.columns[0] - got.columns[1]) <= 2, `${label}: ${name}, the bars fill both pages alike`, got.columns)
        say((await place()).startsWith(chapter + ':0'), `${label}: ${name} opens at its start`, await place())
        console.log(`     ${label}: ${name} there after ${got.arrived} ms, at most ${got.longest} ms with nothing`)
      }
      await page.waitForTimeout(1500); const left = await place()
      await page.reload(); await readerReady(page); await page.waitForTimeout(2500)
      say(await place() === left, label + ': opened again, the same place', { left, back: await place() })
      say(errors.length === 0, label + ': no page errors', errors.slice(0, 3))
    } catch (error) { say(false, label + ': ran', String(error).slice(0, 300)); if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-error.png` }).catch(() => {}) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
