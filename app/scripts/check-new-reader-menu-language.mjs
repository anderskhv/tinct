#!/usr/bin/env node
/**
 * The row that chooses the language is in the menu's own language (Anders, 28 Dec 2026: after a Danish book, The Manual in
 * English had an English menu with "Sprog · Følg bogen" in it). One reader opens The Jungle Book in Danish, then The
 * Manual in English, then the Danish book again, then chooses Dansk and English by name: the row, its page and the rest
 * of the menu are in one language each time. "Dansk" and "English" keep their own names. Phone, iPad, computer.
 * The row names only "Language" / "Sprog", never the choice (Anders, 29 Dec 2026: "Follow the book" wrapped on a phone);
 * the choice is ticked on its page.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-menu-language.mjs [--out <dir>]
 */
import * as playwright from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null
if (out) mkdirSync(out, { recursive: true })
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const SURFACES = [
  { name: 'phone', size: [390, 844], agent: IPHONE, touch: true },
  { name: 'ipad-upright', size: [834, 1112], agent: IPAD, touch: true, tablet: true },
  { name: 'ipad-sideways', size: [1194, 790], agent: IPAD, touch: true, tablet: true },
  { name: 'desktop', size: [1440, 900] },
]
const WORDS = {
  da: { row: 'Sprog', follow: 'Følg bogen', note: 'Sproget, Tinct svarer på.', beside: 'Udseende' },
  en: { row: 'Language', follow: 'Follow the book', note: 'The language Tinct answers in.', beside: 'Appearance' },
}
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const surface of SURFACES) {
    const context = await readerContext(browser, origin, { phone: !!surface.touch, scale: 1, userAgent: surface.agent, viewport: { width: surface.size[0], height: surface.size[1] }, init: { local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true } }) } } })
    if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    const page = await context.newPage(), press = target => target[surface.touch ? 'tap' : 'click']()
    const open = async (book, edition) => { await page.goto(`${origin}/reader?sharedReader=1&book=${book}&chapter=1&edition=${edition}`); await readerReady(page); await page.waitForTimeout(2500) }
    const row = page.locator('[data-testid="nr-menu-row"][data-row="language"]')
    const look = async (lang, chosen, what) => {
      const label = `${engine} · ${surface.name} · ${what}`, words = WORDS[lang], other = WORDS[lang === 'da' ? 'en' : 'da']
      await press(page.locator('[data-testid="nr-header-t"]')); await row.waitFor({ timeout: 5000 }); await page.waitForTimeout(500)
      const menu = await page.locator('.nr-panel').first().innerText(), text = await row.innerText()
      if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-${what.replace(/\W+/g, '-')}.png` })
      const name = await row.locator('[data-testid="nr-row-label"]').innerText(), values = await row.locator('[data-testid="nr-row-value"]').count()
      say(menu.includes(words.beside) && name === words.row && values === 0 && ![words.follow, other.row, other.follow, 'Dansk', 'English'].some(word => text.includes(word)), `${label}: the row is in the menu's language and names no choice`, text)
      const line = await row.locator('[data-testid="nr-row-label"]').boundingBox()
      say(!!line && line.height < 30, `${label}: the row is one line`, line)
      await press(row); await page.getByText(words.follow).first().waitFor({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(500)
      const sheet = await page.locator('.nr-panel').last().innerText()
      if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-${what.replace(/\W+/g, '-')}-page.png` })
      say([words.row, words.follow, words.note, 'Dansk', 'English'].every(word => sheet.includes(word)) && ![other.row, other.follow, other.note].some(word => sheet.includes(word)), `${label}: and so is its page`, sheet)
      const ticked = await page.locator('[data-testid="nr-option"][aria-checked="true"] [data-testid="nr-option-name"]').allInnerTexts()
      say(ticked.length === 1 && ticked[0] === (chosen ?? words.follow), `${label}: the page ticks the choice`, ticked)
    }
    const choose = async lang => {
      await press(page.locator(`[data-testid="nr-option"][data-option="${lang}"]`)); await page.waitForTimeout(900)
      const sheet = await page.locator('.nr-panel').last().innerText()
      say(sheet.includes(WORDS[lang].row) && sheet.includes(WORDS[lang].note), `${engine} · ${surface.name} · ${lang === 'da' ? 'Dansk' : 'English'} chosen: the open page changes at once`, sheet)
      await shut()
    }
    const shut = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(500) }
    try {
      await open('jungle-book', 'modern-da'); await look('da', null, 'a Danish book'); await shut()
      await open('the-manual', 'modern-en'); await look('en', null, 'then an English one')
      await choose('da')
      await look('da', 'Dansk', 'Dansk chosen there')
      await choose('en')
      await open('jungle-book', 'modern-da'); await look('en', 'English', 'English chosen, a Danish book')
    } catch (error) { say(false, `${engine} · ${surface.name}: ran`, String(error).slice(0, 300)); if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-error.png` }).catch(() => {}) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
