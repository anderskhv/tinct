#!/usr/bin/env node
/**
 * Moderne dansk is marked as AI and rated like Modern English (Anders, 30 Dec 2026: "modern danish editions should also
 * show as AI and same difficulty as modern english"). On a phone, a reader with English and Danish as reading languages
 * opens t › Book settings › Edition ("Select your version"):
 *   DA1  The Jungle Book: "Modern English · AI" and "Moderne dansk · AI", each with the same difficulty line
 *   DA2  Fear and Trembling: its 1843 original Danish is not marked AI; its Moderne dansk is, rated as Modern English
 *   DA3  Reading Moderne dansk, Book settings' Edition row names it "Moderne dansk · AI"
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-danish-ai-edition.mjs [--out <dir>]
 */
import * as playwright from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null
if (out) mkdirSync(out, { recursive: true })
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  const context = await readerContext(browser, origin, { phone: true, userAgent: IPHONE, init: { local: {
    'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }),
    'tinct:reading-languages': JSON.stringify(['en', 'da']),
  } } })
  const page = await context.newPage()
  const open = async (book, edition) => { await page.goto(`${origin}/reader?sharedReader=1&book=${book}&chapter=1&edition=${edition}`); await readerReady(page); await page.waitForTimeout(2500) }
  const bookSettings = async () => {
    await page.locator('[data-testid="nr-header-t"]').tap()
    await page.locator('[data-testid="nr-menu-row"][data-row="book-settings"]').tap()
    const row = page.locator('[data-testid="nr-settings-row"][data-row="main-version"]')
    await row.waitFor({ timeout: 5000 }); await page.waitForTimeout(400)
    return row
  }
  const sheet = async (book, edition, shot) => {
    await open(book, edition)
    const row = await bookSettings()
    const value = await row.locator('[data-testid="nr-row-value"]').innerText()
    await row.tap(); await page.locator('[data-testid="nr-option"]').first().waitFor({ timeout: 5000 }); await page.waitForTimeout(500)
    if (out) await page.screenshot({ path: `${out}/${engine}-${shot}.png` })
    const options = {}
    for (const option of await page.locator('[data-testid="nr-option"]').all()) {
      const key = await option.getAttribute('data-option')
      const difficulty = option.locator('[data-testid="nr-option-difficulty"]')
      options[key] = { name: await option.locator('[data-testid="nr-option-name"]').innerText(), difficulty: await difficulty.count() ? await difficulty.innerText() : null }
    }
    return { value, options }
  }
  try {
    const jungle = await sheet('jungle-book', 'modern-en', 'jungle-book-sheet'), en = jungle.options['modern-en'], da = jungle.options['modern-da']
    say(en?.name === 'Modern English · AI' && !!en.difficulty, `${engine} · DA1 The Jungle Book: Modern English is marked AI and rated`, en)
    say(da?.name === 'Moderne dansk · AI', `${engine} · DA1 The Jungle Book: Moderne dansk is marked AI`, da)
    say(!!da?.difficulty && da.difficulty === en?.difficulty, `${engine} · DA1 The Jungle Book: Moderne dansk is rated as Modern English`, { en, da })
    const kierkegaard = await sheet('fear-and-trembling', 'modern-en', 'fear-and-trembling-sheet'), original = kierkegaard.options['original-da']
    say(!!original && !/\bAI\b/.test(original.name), `${engine} · DA2 Fear and Trembling: the 1843 original Danish is not marked AI`, original)
    say(kierkegaard.options['modern-da']?.name === 'Moderne dansk · AI' && !!kierkegaard.options['modern-da'].difficulty
      && kierkegaard.options['modern-da'].difficulty === kierkegaard.options['modern-en']?.difficulty, `${engine} · DA2 Fear and Trembling: Moderne dansk is marked AI and rated as Modern English`, kierkegaard.options)
    const reading = await sheet('jungle-book', 'modern-da', 'jungle-book-reading-danish')
    say(reading.value === 'Moderne dansk · AI', `${engine} · DA3 reading Moderne dansk: Book settings' Edition row names it`, reading.value)
  } catch (error) { say(false, `${engine}: ran`, String(error).slice(0, 300)); if (out) await page.screenshot({ path: `${out}/${engine}-error.png` }).catch(() => {}) }
  await context.close()
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
