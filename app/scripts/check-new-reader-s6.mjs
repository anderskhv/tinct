#!/usr/bin/env node
/**
 * Slice S6's checks on the state page (docs/design/reader-redesign/build/TESTS.md § 6, row S6): a first opening lands on
 * the title page facing chapter 1 (the phone on chapter 1; owner ruling 9 Dec 2026, item 11), the introduction is one
 * turn back and turns on into the landing again, the bar returns on the first turn inside chapter 1, no place is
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

// 1. Spread: the landing (the title page facing chapter 1) → the bar returns → back into the introduction → on into the
//    landing again.
{
  const { page, close } = await open('F002', { width: 1440, height: 900 })
  await page.waitForSelector('[data-testid="nr-title-page"]')
  check('the landing: the title page facing chapter 1\'s first page, with no cover (owner ruling, item 11)',
    await visible(page, '[data-testid="nr-front-landing"] [data-testid="nr-title-page"]') && await visible(page, '[data-testid="nr-chapter-head"]') && !(await visible(page, '[data-testid="nr-front-landing"] img')))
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
  presses = 0
  while (presses < 40 && await visible(page, '[data-testid="nr-front"]')) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(250); presses++ }
  check('the introduction turns on into the landing again', await visible(page, '[data-testid="nr-front-landing"]') && await visible(page, '[data-testid="nr-chapter-head"]'), `${presses} turn(s)`)
  await close()
}

// 2. Phone: the landing is chapter 1; the title page one swipe back, then the introduction one page at a time.
{
  const { page, close } = await open('F004', { width: 390, height: 844, scale: 2 })
  await page.waitForSelector('[data-testid="nr-chapter-head"]')
  check('phone: lands on chapter 1, no title page, no bar', !(await visible(page, '[data-testid="nr-title-page"]')) && !(await visible(page, '[data-testid="nr-header"]')))
  await page.keyboard.press('ArrowLeft')
  await page.waitForSelector('[data-testid="nr-title-page"]', { timeout: 10000 }).catch(() => {})
  check('phone: one swipe back is the title page', await visible(page, '[data-testid="nr-title-page"]'))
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
  // F303 finishes Moby-Dick. It has no eligible editorial pairing.
  for (let pass = 1; pass <= 2; pass++) {
    await page.locator('.nr-end-close').click()
    await page.waitForSelector('dialog.nr-finished[open]')
    check('Finis: a single view, even on repeat ' + pass, await page.locator('dialog.nr-finished').count() === 1)
    check('Finis: no invented next title', !(await visible(page, '.nr-finish-suggest')) && await visible(page, '.nr-finish-library'))
    await hide(page)
    await page.waitForTimeout(500)
    check('Finis: the last place stays untouched', (await writes(page)) === before)
    if (pass === 1) await page.goBack()
    else await page.keyboard.press('Escape')
    await page.waitForSelector('dialog.nr-finished', { state: 'detached' })
    check('Finis: back returns to the last leaf', await visible(page, '[data-testid="nr-end-page"]'))
  }
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500)
  check('back from The End is the last page', !(await visible(page, '[data-testid="nr-end-page"]')))
  await close()
}

// The account's answer held by the test (review of #985): the harness's fetch is wrapped as it is installed, so the
// GET of /api/lab-position waits for window.__s6Release(); with a body given, that body is the answer.
const holdAccount = body => `(() => {
  let inner = null, release = null
  const held = new Promise(resolve => { release = resolve })
  window.__s6Release = () => release()
  const body = ${JSON.stringify(body ?? null)}
  const wrapped = function (input, init) {
    let url = null
    try { url = new URL(typeof input === 'string' ? input : input.url, location.href) } catch {}
    const method = String((init && init.method) || 'GET').toUpperCase()
    if (!url || url.pathname !== '/api/lab-position' || method !== 'GET') return inner.apply(this, arguments)
    const self = this, args = arguments
    return held.then(() => body ? new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }) : inner.apply(self, args))
  }
  const native = window.fetch
  Object.defineProperty(window, 'fetch', { configurable: true, get: () => inner ? wrapped : native, set: value => { inner = value } })
  // The library's hand-off asks for the account's latest place (resumeLatest) and names the first chapter's first word
  // for a book with no place here, as readerDestination writes it.
  const set = Storage.prototype.setItem
  Storage.prototype.setItem = function (key, value) {
    if (key === 'tinct:lab-reader-handoff') { try { const handoff = JSON.parse(value); if (handoff && handoff.kind === 'open-reader') { handoff.resumeLatest = true; handoff.savedPlace = handoff.savedPlace || { bookId: handoff.bookId, chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 }; value = JSON.stringify(handoff) } } catch {} }
    return set.call(this, key, value)
  }
  window.__s6Debug = () => ({ ready: document.documentElement.dataset.stateReady || null, error: document.documentElement.dataset.stateError || null, layout: document.querySelector('.lab')?.getAttribute('data-nr-layout'), resolving: document.querySelector('.lab')?.getAttribute('data-position-resolving'), texts: document.querySelectorAll('[data-testid="nr-text"]').length, notice: document.querySelector('[data-testid="nr-notice"]')?.getAttribute('data-notice') ?? null })
})()`
async function openHeld(id, viewport, body) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' })
  await context.addInitScript(holdAccount(body))
  const page = await context.newPage()
  await page.goto(`${base}?state=${id}`)
  return { page, close: () => context.close() }
}
const chapterOf = page => page.getAttribute('[data-testid="lab-root"]', 'data-chapter').catch(() => null)
const placeWrites = page => page.evaluate(() => (window.__tinctStates?.positionWrites ?? []).filter(entry => entry && entry.books && Object.keys(entry.books).length)
  .map(entry => Object.values(entry.books).map(place => place && (place.sequentialChapter ?? place.chapterNumber)).join(',')))

// 6. The margin reader while the place is found: the veiled page scrolls, nothing is written, the account's place wins.
{
  const { page, close } = await openHeld('F045', { width: 1440, height: 900 })
  await page.waitForSelector('[data-testid="nr-notice"][data-notice="finding-place"]', { timeout: 20000 }).catch(() => {})
  const finding = await visible(page, '[data-testid="nr-notice"][data-notice="finding-place"]')
  const painted = await visible(page, '[data-testid="nr-text"]')
  check('margin, finding your place…: the device\'s place painted under the veil', finding && painted, `line ${finding}, text ${painted} ${JSON.stringify(await page.evaluate(() => window.__s6Debug()))}`)
  const before = (await placeWrites(page)).length
  await page.mouse.move(700, 450)
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(250) }
  await hide(page)
  await page.waitForTimeout(800)
  const during = await placeWrites(page)
  check('margin, finding your place…: scrolling writes no place', during.length === before, JSON.stringify(during))
  await page.evaluate(() => window.__s6Release())
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter') === '4', null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1500)
  await hide(page)
  await page.waitForTimeout(800)
  const after = await placeWrites(page)
  check('margin: the account\'s place wins after a scroll while finding (chapter 4, not the device\'s 5)', await chapterOf(page) === '4' && after.every(chapters => !chapters.split(',').includes('5')), `${await chapterOf(page)} ${JSON.stringify(after)}`)
  await close()
}

// 7. A first opening while the account's answer is pending (Q-S6-21): the title page touched, turned into chapter 1
//    and read there, all before the account answers; nothing is written meanwhile, and when the account's newer place
//    (chapter 4) arrives it wins: the reader goes there and chapter 1 is never written over it.
{
  // The account's record for Moby-Dick at chapter 4, as the state page answers it (F045's account place), made newer
  // than anything this device writes (read on another device after this one opened the book).
  const probe = await openHeld('F045', { width: 1440, height: 900 })
  const record = await probe.page.evaluate(async () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'fetch')
    const fetchNow = descriptor && descriptor.get ? descriptor.get() : window.fetch
    window.__s6Release()
    const response = await fetchNow('/api/lab-position', { method: 'GET' })
    return response.text()
  }).catch(() => null)
  await probe.close()
  const fresh = (value, key) => /^(updatedAt|lastSettledAt)$/.test(key) ? (typeof value === 'number' ? Date.now() + 60000 : new Date(Date.now() + 60000).toISOString()) : value
  const newer = record ? JSON.stringify(JSON.parse(record, function (key, value) { return fresh(value, key) })) : null
  const { page, close } = await openHeld('F002', { width: 1440, height: 900 }, newer)
  const debug = []
  page.on('console', message => { if (message.text().startsWith('S6DBG')) debug.push(message.text().slice(0, 220)) })
  const puts = () => page.evaluate(() => (window.__tinctStates?.requests ?? []).filter(r => r === 'PUT /api/lab-position').length + (window.__tinctStates?.positionWrites ?? []).filter(entry => entry && entry.books && Object.keys(entry.books).length).length)
  await page.waitForSelector('[data-testid="nr-title-page"]', { timeout: 20000 }).catch(() => {})
  // On the title page: clicks on both halves, a key forward and back, a wheel turn.
  await page.mouse.click(1100, 450); await page.waitForTimeout(400)
  await page.mouse.click(300, 450); await page.waitForTimeout(400)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400)
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(400)
  await page.mouse.wheel(0, 400); await page.waitForTimeout(400)
  // Turn on through the introduction into chapter 1, and read on there, all while the account has not answered.
  for (let i = 0; i < 40; i++) {
    const front = await page.evaluate(() => document.querySelector('.lab')?.getAttribute('data-nr-front'))
    if (!front) break
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300)
  }
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(600)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(600)
  await hide(page)
  await page.waitForTimeout(800)
  const during = await puts()
  check('first opening, the account not yet answered: turns, keys, a scroll and a page hide write no place', during === 0, `${during} write(s) ${JSON.stringify(debug.slice(-6))}`)
  await page.evaluate(() => window.__s6Release())
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter') === '4', null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1500)
  await hide(page)
  await page.waitForTimeout(800)
  const written = await placeWrites(page)
  check('first opening, the account\'s newer place arrives late: it wins (chapter 4), chapter 1 is never written over it', !!record && await chapterOf(page) === '4' && written.every(chapters => !chapters.split(',').includes('1')), `record ${!!record} chapter ${await chapterOf(page)} writes ${JSON.stringify(written)} ${JSON.stringify(debug.slice(-8))}`)
  await close()
}

await browser.close()
const failed = results.filter(result => !result.ok).length
console.log(`${results.length - failed} of ${results.length}`)
process.exit(failed ? 1 : 0)
