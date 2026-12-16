#!/usr/bin/env node
/**
 * A hyphen the page draws at a line end stays when chat docks the book (nrBookDock.ts; Firefox audit F3, 16 Dec 2026:
 * "phenom | ena", "expedi | tion", "inher | ited" lost their "-" in Firefox only). Chromium and WebKit report the
 * hyphen's box with the next letter, Firefox does not; the stand-in lines must draw it either way.
 *
 * On F184's spread, undocked, every word the browser breaks across two lines is found with a range per letter; a break
 * inside the word, where the text has no dash, is a hyphen the page draws. Docked, the stand-in lines must end that many
 * words (plus the text's own hyphens at a line end) in "-".
 *   node scripts/check-new-reader-dock-hyphens.mjs [--base http://127.0.0.1:3210/reader] [--engines chromium,firefox]
 * Firefox runs when PW_FIREFOX names a binary or Playwright's own is installed.
 */
import { chromium, firefox, webkit } from '@playwright/test'
import { existsSync } from 'node:fs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const base = option('--base', 'http://127.0.0.1:3210/reader')
const types = { chromium, firefox, webkit }
let failed = 0, passed = 0

/** Words of the spread's text columns broken across lines: how many end a line in a drawn hyphen, and in the text's own. */
const undocked = () => {
  const columns = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface="spread"] .lab-book-col')].filter(c => !c.closest('.nr-leaf-layer') && getComputedStyle(c).position !== 'static')
  const range = document.createRange()
  const out = { drawn: 0, own: 0, words: 0 }
  for (const column of columns) for (const word of column.querySelectorAll('.lab-hearing-word')) {
    const node = word.firstChild
    if (!node || node.nodeType !== 3) continue
    const text = node.nodeValue
    let top = null
    for (let i = 0; i < text.length; i++) {
      range.setStart(node, i); range.setEnd(node, i + 1)
      const box = [...range.getClientRects()].find(r => r.width > .1)
      if (!box) continue
      if (top !== null && Math.abs(box.top - top) > 4) {
        const before = text[i - 1]
        if (/[-‐‑]/.test(before)) out.own += 1
        else if (!/[—–―/​]/.test(before)) out.drawn += 1
        out.words += 1
      }
      top = box.top
    }
  }
  return out
}
const docked = () => {
  const words = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface="spread"] .nr-dock-line .nr-dock-w')]
  return words.filter(w => /-$/.test(w.textContent)).length
}

for (const engine of option('--engines', 'chromium,firefox').split(',')) {
  let executablePath
  if (engine === 'firefox') executablePath = process.env.PW_FIREFOX || (existsSync('/opt/pw-browsers/firefox-1586/firefox/firefox') ? '/opt/pw-browsers/firefox-1586/firefox/firefox' : undefined)
  let browser
  try { browser = await types[engine].launch({ headless: true, executablePath }) } catch (error) { console.log(`skip ${engine}: ${String(error.message).split('\n')[0]}`); continue }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'UTC' })
  await context.route('**/api/**', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"stubbed"}' }))
  const page = await context.newPage()
  await page.goto(`${base}?state=F184`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(1500)
  // Soft hyphens put into the long words of the spread, so that lines break inside words on any machine's fonts.
  await page.evaluate(() => {
    for (const word of document.querySelectorAll('.lab-page-wrap[data-nr-surface="spread"] .lab-hearing-word')) {
      const node = word.firstChild
      if (node && node.nodeType === 3 && /^[A-Za-z]{9,}$/.test(node.nodeValue)) node.nodeValue = `${node.nodeValue.slice(0, 4)}\u00ad${node.nodeValue.slice(4)}`
    }
  })
  await page.waitForTimeout(300)
  const before = { drawn: 0, own: 0, words: 0 }
  let after = 0
  for (let spread = 0; spread < 1; spread++) {
    const one = await page.evaluate(undocked)
    before.drawn += one.drawn; before.own += one.own
    await page.keyboard.press('c')
    await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 30000 })
    await page.waitForFunction(() => document.querySelectorAll('.lab-page-wrap .nr-dock-line').length > 0, null, { timeout: 30000 })
    await page.waitForTimeout(300)
    after += await page.evaluate(docked)
    await page.click('[data-testid="nr-chat-close"]')
    await page.waitForSelector('[data-testid="nr-chat"]', { state: 'detached', timeout: 30000 })
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(900)
  }
  const expected = before.drawn + before.own
  const ok = before.drawn >= 1 && after >= expected
  if (ok) { passed += 1; console.log(`ok   ${engine}: ${after} docked lines end in a hyphen (the page draws ${before.drawn}, plus ${before.own} of the text's own)`) }
  else { failed += 1; console.log(`FAIL ${engine}: the page draws ${before.drawn} hyphens (+${before.own} own) but ${after} docked lines end in one`) }
}
console.log(`${passed} of ${passed + failed} checks passed`)
process.exit(failed ? 1 : 0)
