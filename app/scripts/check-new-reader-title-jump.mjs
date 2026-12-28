#!/usr/bin/env node
/**
 * A place chosen while a book's title page stands is opened and kept (28 Dec 2026: in Scroll the title page stayed over
 * the chapter chosen in Contents, nothing was saved, and a reload went back to the old place).
 * On the first opening, and with the title page opened again from Contents in a book already begun, choose a chapter,
 * a search result and a saved highlight. Each time the title page goes, the text shows, the place is saved, and a reload
 * opens it. The phone, the two-page book and the iPad on its side have no bar over the title page: the reader pages on until it is there.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-title-jump.mjs [--only <surface>]
 */
import * as playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const SURFACES = [
  { name: 'desktop-scroll', size: [1440, 900], view: 'margin', bar: true },
  { name: 'desktop-book', size: [1440, 900], view: 'two-page' },
  { name: 'ipad-upright', size: [834, 1112], agent: IPAD, tablet: true, bar: true },
  { name: 'ipad-sideways', size: [1194, 790], agent: IPAD, tablet: true },
  { name: 'phone', size: [390, 844], agent: IPHONE, touch: true },
  { name: 'phone-sideways', size: [844, 390], agent: IPHONE, touch: true },
].filter(surface => !only || only.includes(surface.name))
const BOOK = 'frankenstein', BEGUN = 3, CHOSEN = 8, FOUND = 10
const highlight = { id: 'hl_1766900000000_qa', bookId: BOOK, editionKey: 'original-en', chapterNumber: CHOSEN, paragraphIndex: 2, fromWord: 0, endParagraphIndex: 2, toWord: 5, color: 'gold', kept: true, text: 'qa', updatedAt: 1766900000000 }

let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const surface of SURFACES) for (const begun of [false, true]) for (const way of ['contents', 'search', 'highlight']) {
    const label = [engine, surface.name, begun ? 'begun book' : 'first opening', way].join(' · ')
    const touch = !!(surface.touch || surface.tablet)
    const context = await readerContext(browser, origin, { phone: touch && engine !== 'firefox', scale: 1, userAgent: surface.agent, viewport: { width: surface.size[0], height: surface.size[1] }, init: {
      handoff: { kind: 'open-reader', bookId: BOOK, primaryEditionKey: 'original-en', resumeLatest: true, ...(begun ? {} : { firstOpening: true }), savedPlace: { bookId: BOOK, chapterNumber: begun ? BEGUN : 1, paragraphIndex: 0, wordIndex: 0, page: 0 } },
      local: { 'tinct-lab-highlights': JSON.stringify([highlight]), 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }),
        ...(surface.view ? { 'tinct:reader-desktop-layout': JSON.stringify({ [BOOK]: surface.view }) } : {}) } } })
    if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    const page = await context.newPage()
    const errors = []
    // WebKit reports a fetch cut off by the reload as an error of the page.
    page.on('pageerror', error => { if (!/due to access control checks/.test(String(error))) errors.push(String(error)) })
    const look = () => page.evaluate(book => {
      const shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && e.checkVisibility({ visibilityProperty: true }) }
      const place = JSON.parse(localStorage['tinct-lab-position'] ?? '{}').books?.[book]
      return { layout: document.querySelector('.lab')?.dataset.nrLayout, chapter: Number(document.querySelector('.lab')?.dataset.chapter), front: [...document.querySelectorAll('.nr-front')].some(shown),
        words: [...document.querySelectorAll('.lab-hearing-word')].filter(e => !e.closest('.lab-page-measure') && shown(e)).length, saved: place ? place.sequentialChapter : null }
    }, BOOK)
    const settle = async want => { let now; for (let i = 0; i < 40; i++) { now = await look(); if (want(now)) return now; await page.waitForTimeout(250) } return now }
    const press = async locator => { await locator.waitFor({ timeout: 8000 }); await locator[touch ? 'tap' : 'click']({ timeout: 8000 }) }
    const contents = async () => {
      const pill = page.locator('[data-testid="nr-header-chapter"], [data-testid="nr-header"].is-phone .nr-header-pill').first()
      for (let i = 0; i < 9 && !(await pill.isVisible() && await pill.isEnabled()); i++) {
        if (touch) await page.touchscreen.tap(surface.size[0] - 30, Math.round(surface.size[1] * .6)); else await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(1300)
      }
      // On its side a phone's bar slides away; read on and back a little, it comes down.
      if (surface.name === 'phone-sideways') for (let i = 0; i < 18; i++) {
        await page.evaluate(by => { const text = document.querySelector('[data-testid="continuous-reader"]'); text.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: by })); text.scrollBy(0, by) }, i < 12 ? 60 : -30)
        await page.waitForTimeout(i === 17 ? 900 : 40)
      }
      await press(pill); await page.waitForTimeout(400)
      // A quiet bar on the phone only lights up at the first tap.
      if (touch && !await page.getByTestId('nr-contents-row').first().isVisible()) await press(pill)
      await page.getByTestId('nr-contents-row').first().waitFor({ timeout: 8000 }); await page.waitForTimeout(500)
    }
    try {
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page); await page.waitForTimeout(3000)
      if (begun) {
        await contents(); await press(page.locator('[data-testid="nr-contents-row"].is-front').first())
        const again = await settle(s => s.front); await page.waitForTimeout(700)
        say(again.front, label + ': the title page opens again', again)
      }
      const before = await look()
      if (surface.bar) say(before.front, label + ': the title page stands when the place is chosen', before)
      await contents()
      if (way === 'contents') await press(page.locator('[data-testid="nr-contents-row"][data-chapter="' + CHOSEN + '"]').first())
      if (way === 'search') {
        await press(page.getByTestId('nr-contents-search').first())
        await page.getByTestId('nr-search-input').first().fill('Justine')
        await press(page.locator('[data-testid="nr-search-group"][data-group="text"] [data-testid="nr-search-hit"]').first())
      }
      if (way === 'highlight') {
        await press(page.locator('[data-testid="nr-contents-tab"][data-tab="notes"]').first()); await page.waitForTimeout(600)
        await press(page.getByText('qa', { exact: true }).first())
      }
      const want = way === 'search' ? FOUND : CHOSEN // Justine is first named in Chapter 6, the book's tenth part.
      const right = s => s.chapter === want && !s.front && s.words > 5 && s.saved === want
      const after = await settle(right)
      say(right(after), label + ': the place shows and is saved', { before, after })
      await page.reload(); await readerReady(page)
      const reloaded = await settle(right); await page.waitForTimeout(800); const stays = await look()
      say(right(reloaded) && right(stays), label + ': a reload opens it', { reloaded, stays })
      say(!errors.length, label + ': no page error', errors)
    } catch (error) { say(false, label + ': ran', [String(error).slice(0, 260), await look().catch(() => null)]); await page.screenshot({ path: '/tmp/title-jump-' + label.replace(/[^a-z]+/g, '-') + '.png' }).catch(() => {}) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
