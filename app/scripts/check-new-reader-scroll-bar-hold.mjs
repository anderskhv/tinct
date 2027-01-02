#!/usr/bin/env node
/**
 * Scroll mode: the page does not jump when the top bar comes back (2 Jan 2027).
 *
 * Scrolling down takes the bar away: the scroller then reaches the top of the window and carries the bar's height as
 * an inset inside its content, so no line moves. The reader holds the word on its reading line by its distance down
 * the scroller's content, and that distance included the inset. Held with the bar away and put back with the bar
 * there (keyboard focus on the bar, the pointer at the top, a panel: none of them scrolls, so the hold is not taken
 * anew), the word was put back 56 px lower: the whole page jumped down by the bar's height. What puts the word back is
 * any change of size around it: a neighbouring chapter that finishes laying out, or the window resized. On main it
 * showed as compare frame F132 (Bible search over Scroll) failing now and then with verse 1 at y 157, not 101.
 *
 *   H1  Wheel down in the Bible (Psalm 23) until the bar is away; the text rests.
 *   H2  Keyboard focus on the bar's chapter brings the bar back: no line moves.
 *   H3  The window is made 40 px lower (the reader puts its held word back): no line moves.
 *   H4  The same with the bar away the whole time: no line moves.
 *
 * On the state page server (scripts/reader-states/serve.mjs), fixture F132 without its steps.
 *   node scripts/check-new-reader-scroll-bar-hold.mjs [--base http://127.0.0.1:3210]
 * Exit 1 on any failure.
 */
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader)?$/, '')
const SIZE = { width: 1440, height: 900 }
const VERSE = '[data-testid="nr-paragraph"][data-paragraph="0"][data-chapter="501"]'

let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }

const browser = await markInternal(await chromium.launch())
try {
  for (const withBar of [true, false]) {
    const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' })
    const page = await context.newPage()
    const look = () => page.evaluate(sel => {
      const root = document.querySelector('[data-testid="lab-root"]'), host = document.querySelector('[data-testid="continuous-reader"]'), verse = document.querySelector(sel)
      return { bar: root?.getAttribute('data-nr-scroll-bar') ?? null, verse: verse ? Math.round(verse.getBoundingClientRect().top * 10) / 10 : null,
        scrollTop: host ? Math.round(host.scrollTop) : null, height: host?.clientHeight ?? null, inset: host ? getComputedStyle(host).paddingTop : null }
    }, VERSE)
    // At rest: the verse, the scroll and the length of the text all unchanged for 400 ms of frames.
    const rest = () => page.waitForFunction(sel => new Promise(resolve => {
      const host = document.querySelector('[data-testid="continuous-reader"]'), verse = document.querySelector(sel)
      const read = () => [verse?.getBoundingClientRect().top, host?.scrollTop, host?.scrollHeight].join()
      let was = read(), since = performance.now()
      const tick = () => { const now = read(); if (now !== was) { was = now; since = performance.now() } if (performance.now() - since >= 400) resolve(true); else requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }), VERSE, { timeout: 20000 })
    const label = withBar ? 'the bar brought back by keyboard focus' : 'the bar away'
    try {
      await page.goto(`${BASE}/reader?state=F132`, { waitUntil: 'load' })
      await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 30000 })
      await page.waitForSelector(VERSE, { timeout: 15000 })
      await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-scroll-bar') === 'quiet', null, { timeout: 15000 })
      await rest()
      // H1: the reader's own wheel, over the text.
      await page.mouse.move(SIZE.width / 2, SIZE.height / 2)
      for (let i = 0; i < 12 && (await look()).bar !== 'away'; i++) { await page.mouse.wheel(0, 60); await page.waitForFunction(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))) }
      await rest()
      const away = await look()
      say(away.bar === 'away' && away.inset === '56px' && away.verse !== null, `H1 ${label}: a wheel down takes the bar away and the text rests`, away)
      let before = away
      if (withBar) {
        // H2: keyboard focus brings the bar back (rule 6.8); nothing scrolls.
        await page.locator('[data-testid="nr-header-chapter"]').first().focus()
        await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-scroll-bar') === 'full', null, { timeout: 8000 })
        await rest()
        before = await look()
        say(before.bar === 'full' && before.inset === '0px' && Math.abs(before.verse - away.verse) <= 1, `H2 ${label}: no line moves`, { away, back: before })
      }
      // H3 / H4: a resize makes the reader put its held word back where it was.
      await page.setViewportSize({ width: SIZE.width, height: SIZE.height - 40 })
      await page.waitForFunction(was => document.querySelector('[data-testid="continuous-reader"]')?.clientHeight !== was, before.height, { timeout: 8000 })
      await rest()
      const after = await look()
      say(after.bar === before.bar && Math.abs(after.verse - before.verse) <= 1, `${withBar ? 'H3' : 'H4'} ${label}: the window made lower, no line moves (verse 1 at ${before.verse} → ${after.verse})`, { before, after })
    } catch (error) { say(false, `${label}: ran`, [String(error).slice(0, 300), await look().catch(() => null)]) }
    await context.close()
  }
} finally { await browser.close() }
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
