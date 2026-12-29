#!/usr/bin/env node
/**
 * What the reader looks up opens where it says (28 Dec 2026): a verse searched for in the Bible opened its chapter's
 * start, and every entry in Notes & highlights showed its chapter's first page.
 * Search "John 3:16" and press Enter, then tap a verse in the results; choose a verse before its chapter's text has come
 * (slow), after it failed to come (cut), and change the search while it waits; open Notes & highlights with marks in the open
 * chapter and in others, compare each page with its chapter's, and open the mark in the open chapter: in the two-page
 * book its folio is the page the entry showed.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-find-place.mjs [--only <surface>]
 */
import * as playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const SURFACES = [
  { name: 'desktop-book', size: [1440, 900], view: 'two-page', paged: true, notes: true },
  { name: 'desktop-scroll', size: [1440, 900], view: 'margin', notes: true },
  { name: 'ipad-upright', size: [834, 1112], agent: IPAD, tablet: true, notes: true },
  { name: 'ipad-sideways', size: [1194, 790], agent: IPAD, paged: true, tablet: true, notes: true },
  { name: 'phone', size: [390, 844], agent: IPHONE, touch: true },
].filter(surface => !only || only.includes(surface.name))
const mark = (id, chapterNumber, paragraphIndex) => ({ id: 'hl_17669000000' + id + '_qa', bookId: 'frankenstein', editionKey: 'original-en', chapterNumber, paragraphIndex, fromWord: 0, endParagraphIndex: paragraphIndex, toWord: 5,
  color: 'gold', kept: true, text: 'mark ' + id, updatedAt: 1766900000000 + Number(id) })
// Chapter 7 is the book's eleventh part (51 paragraphs), Letter 4 its fourth (39).
const MARKS = [mark('01', 4, 30), mark('02', 11, 0), mark('03', 11, 25), mark('04', 11, 48), mark('05', 12, 30)]

let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const surface of SURFACES) {
    const touch = !!(surface.touch || surface.tablet)
    const open = async (bookId, chapter, edition) => {
      const context = await readerContext(browser, origin, { phone: touch && engine !== 'firefox', scale: 1, userAgent: surface.agent, viewport: { width: surface.size[0], height: surface.size[1] }, init: {
        handoff: handoffAt(bookId, chapter, 0, 0, edition),
        local: { 'tinct-lab-highlights': JSON.stringify(MARKS), 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }),
          ...(surface.view ? { 'tinct:reader-desktop-layout': JSON.stringify({ [bookId]: surface.view }) } : {}) } } })
      if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
      const page = await context.newPage()
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page); await page.waitForTimeout(3500)
      return { context, page }
    }
    const press = async locator => { await locator.waitFor({ timeout: 8000 }); await locator[touch ? 'tap' : 'click']({ timeout: 8000 }) }
    const contents = async page => {
      const pill = page.locator('[data-testid="nr-header-chapter"], [data-testid="nr-header"].is-phone .nr-header-pill').first()
      await press(pill); await page.waitForTimeout(700)
      if (touch && !await page.locator('.nr-c').first().isVisible()) await press(pill)
      await page.locator('.nr-c').first().waitFor({ timeout: 8000 }); await page.waitForTimeout(500)
    }
    /** The verse numbers on screen in the reader's text, and the chapter. */
    const verses = page => page.evaluate(() => ({ chapter: Number(document.querySelector('.lab')?.dataset.chapter), panel: !!document.querySelector('.nr-c'),
      shown: [...document.querySelectorAll('.lab-hearing-word')].filter(e => { const r = e.getBoundingClientRect(); return !e.closest('.lab-page-measure') && r.width > 0 && r.bottom > 60 && r.top < innerHeight - 40 && r.right > 0 && r.left < innerWidth && e.checkVisibility({ visibilityProperty: true }) })
        .map(e => e.textContent.trim()).filter(text => /[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(text) || /^\d+$/.test(text)).map(text => [...text.replace(/[^⁰¹²³⁴⁵⁶⁷⁸⁹\d]/g, '')].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.includes(c) ? '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c) : c).join('')) }))
    const label = engine + ' · ' + surface.name
    for (const [query, chapter, verse, how] of [['John 3:16', 1000, 16, 'Enter'], ['Psalm 119:105', 597, 105, 'its line in the results'], ['Prov 28:20', 656, 20, 'the chapter chosen in the results']]) {
      const { context, page } = await open('bible', 1, 'bsb-en')
      try {
        await contents(page); await press(page.getByTestId('nr-contents-search').first())
        await page.getByTestId('nr-search-input').first().pressSequentially(query, { delay: 40 })
        const line = page.getByTestId('nr-search-verse').first(); await line.waitFor({ timeout: 15000 }); await page.waitForTimeout(300)
        if (how === 'Enter') await page.getByTestId('nr-search-input').first().press('Enter')
        else await press(how.startsWith('its') ? line : page.locator('[data-testid="nr-search-result"][aria-selected="true"]').first())
        let now; for (let i = 0; i < 40; i++) { now = await verses(page); if (now.chapter === chapter && now.shown.includes(String(verse))) break; await page.waitForTimeout(250) }
        say(now.chapter === chapter && now.shown.includes(String(verse)), `${label}: ${query} opens the verse (${how})`, now)
      } catch (error) { say(false, `${label}: ${query} ran`, String(error).slice(0, 260)); await page.screenshot({ path: '/tmp/find-place.png' }).catch(() => {}) }
      await context.close()
    }
    // The text comes late: the choice is made while no verse line shows yet.
    for (const [text, how] of [['slow', 'Enter'], ['slow', 'the chapter chosen in the results'], ['changed', 'Enter'], ['cut', 'Enter']]) {
      const { context, page } = await open('bible', 1, 'bsb-en')
      const name = `${label}: Psalm 119:105, ${text} text, ${how}`
      try {
        await contents(page)
        // Cut after the choice, then held until Retry is pressed: the text comes for that press, not before it.
        let cut = text === 'cut', release = () => {}, held = Promise.resolve()
        await context.route('**/data/**', async route => { const lost = cut; if (!lost) await held; await new Promise(done => setTimeout(done, 1600)); await (lost ? route.abort() : route.continue()).catch(() => {}) })
        await press(page.getByTestId('nr-contents-search').first())
        const field = page.getByTestId('nr-search-input').first(), row = page.locator('[data-testid="nr-search-result"][aria-selected="true"]').first()
        await field.fill('Psalm 119:105'); await row.waitFor({ timeout: 8000 })
        const early = await page.getByTestId('nr-search-verse').count() === 0
        if (how === 'Enter') await field.press('Enter'); else await row[touch ? 'tap' : 'click']()
        say(early, name + ': chosen before its verses showed', { early })
        if (text === 'changed') {
          await field.fill('Psalm 119:10'); await page.getByTestId('nr-search-verse').first().waitFor({ timeout: 15000 }); await page.waitForTimeout(1500)
          const now = await verses(page)
          say(now.panel && now.chapter === 1, name + ': another search drops the choice', now)
          await context.close(); continue
        }
        if (text === 'cut') {
          const retry = page.locator('[data-testid="nr-search-status"] button').first(); await retry.waitFor({ timeout: 30000 })
          const still = await verses(page); say(still.panel && still.chapter === 1, name + ': says so and stays', still)
          held = new Promise(done => { release = done }); cut = false
          await press(retry); release()
        }
        let now; for (let i = 0; i < 60; i++) { now = await verses(page); if (now.chapter === 597 && now.shown.includes('105')) break; await page.waitForTimeout(250) }
        say(now.chapter === 597 && now.shown.includes('105'), name + ': opens the verse', now)
      } catch (error) { say(false, name + ' ran', String(error).slice(0, 260)); await page.screenshot({ path: '/tmp/find-place-late.png' }).catch(() => {}) }
      await context.close()
    }
    if (surface.notes) {
      const { context, page } = await open('frankenstein', 11, 'original-en')
      try {
        await contents(page)
        const starts = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-testid="nr-contents-row"][data-chapter]')].map(row => [row.dataset.chapter, Number(row.querySelector('[data-testid="nr-contents-row-page"]')?.textContent)])))
        await press(page.locator('[data-testid="nr-contents-tab"][data-tab="notes"]').first())
        await page.waitForFunction(paged => document.querySelectorAll('[data-testid="nr-entry"]').length === 5 && document.querySelectorAll('[data-testid="nr-entry-page"]').length >= paged, surface.paged ? 3 : 5, { timeout: 10000 }).catch(() => {})
        if (surface.paged) await page.waitForTimeout(2500)
        const pages = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-testid="nr-entry"]')].map(entry => [/mark (\d+)/.exec(entry.textContent)?.[1], Number(/\d+/.exec(entry.querySelector('[data-testid="nr-entry-page"]')?.textContent ?? '')?.[0])])))
        say(pages['02'] > starts[10] && pages['03'] > pages['02'] && pages['04'] > pages['03'] && pages['04'] < starts[12] + 2, label + ': marks in the open chapter show their own pages', { pages, starts })
        // Where pages are printed, a chapter that is not laid out has no page to name: its share of the words missed by two.
        if (surface.paged) say(!pages['01'] && !pages['05'], label + ': a mark in a chapter that is not laid out names no page', { pages, starts })
        else say(pages['01'] > starts[4] && pages['01'] < starts[5] && pages['05'] > starts[12] && pages['05'] < starts[13], label + ': marks in other chapters show their own pages', { pages, starts })
        await press(page.locator('[data-testid="nr-entry"]', { hasText: 'mark 03' }).first()); await page.waitForTimeout(2500)
        const folios = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="nr-folio"]')].map(e => Number(e.textContent)))
        if (folios.length) say(folios.includes(pages['03']), label + ': the page it opens has that number', { shown: pages['03'], folios })
      } catch (error) { say(false, label + ': notes ran', String(error).slice(0, 260)); await page.screenshot({ path: '/tmp/find-place-notes.png' }).catch(() => {}) }
      await context.close()
    }
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
