#!/usr/bin/env node
/**
 * A phone held sideways: the number of an open note never lies over the note's card (28 Dec 2026, live site: the ringed 1
 * covered the card's own "Note"). A saved note in Moby-Dick is opened from its number and closed again: nothing of
 * the margin lies over the card, and the number is back afterwards.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-note-number.mjs [--out <dir>]
 */
import * as playwright from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null
if (out) mkdirSync(out, { recursive: true })
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const MARK = { id: 'hl_1766900000001_qa', bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 4, paragraphIndex: 0, fromWord: 12, endParagraphIndex: 0, toWord: 16, color: 'gold', kept: true, text: 'the most loving and', note: 'A test note.', updatedAt: 1766900000000 }
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const theme of ['light', 'dark']) {
    const label = `${engine} · ${theme}`
    const context = await readerContext(browser, origin, { phone: true, scale: 1, userAgent: IPHONE, viewport: { width: 844, height: 390 }, init: { handoff: handoffAt('moby-dick', 4, 0, 0), local: { 'tinct-lab-highlights': JSON.stringify([MARK]), 'tinct-lab-prefs': JSON.stringify({ theme, seenOnce: { 'intro:device': true } }) } } })
    const page = await context.newPage()
    try {
      await page.goto(origin + '/reader?sharedReader=1'); await readerReady(page); await page.waitForTimeout(3000)
      const number = page.locator('.nr-margin-number.is-mine').first()
      await number.waitFor({ timeout: 8000 }); await number.tap()
      const card = page.locator('.nr-note-card'); await card.waitFor({ timeout: 5000 }); await page.waitForTimeout(700)
      const over = await page.evaluate(() => {
        const card = document.querySelector('.nr-note-card').getBoundingClientRect()
        return [...document.querySelectorAll('.nr-margin-number')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && r.left < card.right && r.right > card.left && r.top < card.bottom && r.bottom > card.top }).map(el => el.textContent)
      })
      if (out) await page.screenshot({ path: `${out}/${engine}-${theme}.png` })
      say(over.length === 0, label + ': no number lies over the open note', over)
      await card.getByTestId('nr-card-close').tap(); await page.waitForTimeout(700)
      say(await card.count() === 0 && await number.isVisible(), label + ': closed, its number is back')
    } catch (error) { say(false, label + ': ran', String(error).slice(0, 300)) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
