#!/usr/bin/env node
/**
 * Slice S6's checks on the state page (docs/design/reader-redesign/build/TESTS.md § 6, row S6): the title page and
 * the introduction turn on into chapter 1 and back, the bar returns on the first turn inside chapter 1, no place is
 * written while the title page, the veil of "finding your place…" or The End is in front (R-048), the quiet line
 * of a late place returns to the painted place (R-150), and The End closes back onto the last page.
 *
 *   node scripts/check-new-reader-s6.mjs [--base http://127.0.0.1:3210/reader]
 *
 * Needs the state page running (scripts/reader-states/serve.mjs). Exit 1 on any failed check.
 */
import { chromium } from '@playwright/test'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const base = at >= 0 && args[at + 1] ? args[at + 1] : 'http://127.0.0.1:3210/reader'
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }

const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })

async function open(id, viewport) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: viewport.scale ?? 1, serviceWorkers: 'block',
    hasTouch: viewport.width < 600, locale: 'en-US', timezoneId: 'UTC' })
  const page = await context.newPage()
  await page.goto(`${base}?state=${id}`)
  await page.waitForSelector('html[data-state-ready], html[data-state-error]', { timeout: 30000 })
  return { page, close: () => context.close() }
}
// Only a write that carries a place counts (the sync's own bookkeeping, "cloud-merge" with no books, is not a place).
const writes = page => page.evaluate(() => (window.__tinctStates?.positionWrites ?? []).filter(entry => entry && entry.books && Object.keys(entry.books).length).length)
// A page going away sends what is waiting (notePlace('hide')): with a hold in front it sends nothing.
const hide = page => page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange')) })
const visible = (page, selector) => page.evaluate(sel => { const el = document.querySelector(sel); if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' }, selector)

// 1. Spread: title page → introduction → chapter 1 → the bar returns → back into the introduction.
{
  const { page, close } = await open('F002', { width: 1440, height: 900 })
  await page.waitForSelector('[data-testid="nr-title-page"]')
  check('title page: no top bar, no foot', !(await visible(page, '[data-testid="nr-header"]')) && !(await visible(page, '[data-testid="nr-progress"]')))
  const before = await writes(page)
  await hide(page)
  await page.waitForTimeout(500)
  check('title page: no place written (R-048)', (await writes(page)) === before, `${before} → ${await writes(page)}`)
  let presses = 0
  while (presses < 40 && !(await visible(page, '[data-testid="nr-chapter-head"]'))) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); presses++ }
  check('the page turns run on into chapter 1', await visible(page, '[data-testid="nr-chapter-head"]'), `${presses} turn(s)`)
  check('chapter 1 after the introduction: still no bar, the ← in its corner', !(await visible(page, '[data-testid="nr-header"]')) && await visible(page, '[data-testid="nr-title-back"]'))
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(800)
  check('the bar returns on the first turn inside chapter 1', await visible(page, '[data-testid="nr-header"]'))
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(800)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(800)
  check('back from chapter 1\'s first page is the introduction', await visible(page, '[data-testid="nr-front"]'))
  await close()
}

// 2. Phone: the same sequence one page at a time.
{
  const { page, close } = await open('F004', { width: 390, height: 844, scale: 2 })
  await page.waitForSelector('[data-testid="nr-title-page"]')
  const folio = await page.textContent('[data-testid="nr-progress"]')
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300)
  const next = await page.textContent('[data-testid="nr-progress"]')
  check('phone: roman folios turn i → ii', folio === 'i' && next === 'ii', `${folio} → ${next}`)
  await close()
}

// 3. The veil: the device's place painted while the account's hangs, nothing written.
{
  const { page, close } = await open('F037', { width: 1440, height: 900 })
  const line = await page.textContent('[data-testid="nr-notice"][data-notice="finding-place"]').catch(() => null)
  check('finding your place…: the line under the book', line === 'finding your place…' || line?.trim().toLowerCase() === 'finding your place…', String(line))
  const opacity = await page.evaluate(() => getComputedStyle(document.querySelector('.lab-page-wrap [data-testid="nr-text"]')).opacity)
  check('finding your place…: the page veiled (opacity .32)', Math.abs(Number(opacity) - .32) < .01, opacity)
  const before = await writes(page)
  await hide(page); await page.waitForTimeout(500)
  check('finding your place…: no place written (R-048)', (await writes(page)) === before)
  await close()
}

// 4. A late place: the line returns to the painted place.
{
  const { page, close } = await open('F042', { width: 1440, height: 900 })
  await page.waitForSelector('[data-testid="nr-notice"][data-notice="late-place"]', { timeout: 15000 }).catch(() => {})
  const chapterBefore = await page.getAttribute('[data-testid="lab-root"]', 'data-chapter')
  await page.click('[data-testid="nr-notice-action"]').catch(() => {})
  await page.waitForTimeout(2500)
  const chapterAfter = await page.getAttribute('[data-testid="lab-root"]', 'data-chapter')
  check('moved to your latest place · continue from chapter 1 returns to chapter 1', chapterBefore === '4' && chapterAfter === '1', `${chapterBefore} → ${chapterAfter}`)
  check('the line goes with its use', !(await visible(page, '[data-testid="nr-notice"][data-notice="late-place"]')))
  await close()
}

// 5. The End on the phone: a page after the last, not a place; back closes it.
{
  const { page, close } = await open('F303', { width: 390, height: 844, scale: 2 })
  // Turn on from the fixture's page until the book's last page is passed (at most a few turns).
  for (let turn = 0; turn < 6 && !(await visible(page, '[data-testid="nr-end-page"]')); turn++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1200) }
  check('The End after the last page', await visible(page, '[data-testid="nr-end-page"]'))
  const before = await writes(page)
  await hide(page); await page.waitForTimeout(500)
  check('The End: no place written (N-54)', (await writes(page)) === before)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500)
  check('back from The End is the last page', !(await visible(page, '[data-testid="nr-end-page"]')))
  await close()
}

await browser.close()
const failed = results.filter(result => !result.ok).length
console.log(`${results.length - failed} of ${results.length}`)
process.exit(failed ? 1 : 0)
