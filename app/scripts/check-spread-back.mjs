#!/usr/bin/env node
/**
 * Back is the exact reverse of forward on the two-page spread (28 Dec 2026: The Manual, Sections 4 and 5, one page on
 * and one back, gave Sections 5 and 6 and saved Section 5). In the new reader and in the one before it, on the built
 * dist, headless, nothing leaving the machine:
 *   B1  turned forward N times and back N times, every spread shows the same two pages again and the same saved place
 *   B2  the same after a reload at the far end
 *   B3  after a resize there, where the page counts alone say what stood before, back and forward again is the spread
 *       left, and turning on and back keeps each spread
 *   B4  after an edition change there, turning on and back keeps each spread
 * The books: one-page chapters (The Manual, and its end, where a page stands alone: B1 and B2), a part's opening (The
 * Brothers Karamazov), short psalms and a biblical book's first chapter, a play, long chapters.
 *   node scripts/check-spread-back.mjs [--webkit] [--firefox] [--only=<part of a case's name>]
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, firefox, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const dist = path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'))
const engine = process.argv.includes('--webkit') ? webkit : process.argv.includes('--firefox') ? firefox : chromium
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7) ?? ''
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await engine.launch({ headless: true }))
let failures = 0
const ok = (label, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${pass ? '' : ' ' + JSON.stringify(detail).slice(0, 900)}`) }

const CASES = [
  { name: 'the-manual', book: 'the-manual', edition: 'modern-en', other: 'original-en', chapter: 1, turns: 7 },
  { name: 'manual-end', book: 'the-manual', edition: 'modern-en', other: 'original-en', chapter: 47, turns: 3, end: true },
  { name: 'karamazov-part', book: 'brothers-karamazov', edition: 'original-en', other: 'modern-en', chapter: 5, turns: 9 },
  { name: 'psalms', book: 'bible', edition: 'kjv-en', other: 'web-en', chapter: 593, turns: 6 },
  { name: '1-corinthians', book: 'bible', edition: 'kjv-en', other: 'web-en', chapter: 1063, turns: 5 },
  { name: 'hamlet', book: 'hamlet', edition: 'original-en', other: 'modern-en', chapter: 3, turns: 7 },
  { name: 'moby-dick', book: 'moby-dick', edition: 'original-en', other: 'modern-en', chapter: 27, turns: 9 },
]

const look = page => page.evaluate(() => {
  const side = [[], []], shown = element => element.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true
  for (const word of document.querySelectorAll('[data-testid="lab-root"] :is([data-testid="lab-word"], [data-testid="lab-opening-word"])')) {
    const box = word.getBoundingClientRect()
    if (box.width && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight && shown(word)) side[box.left < innerWidth / 2 ? 0 : 1].push(word.textContent.trim())
  }
  const text = words => words.length ? `${words.slice(0, 5).join(' ')} … ${words.at(-1)} (${words.length})` : ''
  const books = JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books ?? {}
  const saved = Object.values(books).sort((a, b) => b.updatedAt - a.updatedAt)[0]
  return { left: text(side[0]), right: text(side[1]), saved: saved ? `${saved.sequentialChapter}:${saved.paragraphIndex}:${saved.wordIndex ?? 0}` : null }
})
/** The spread once its words have stood still for a second: a turn, the facing page and the saved place are all in. */
async function settled(page) {
  let last = '', same = 0, now
  for (let i = 0; i < 80 && same < 5; i++) { await page.waitForTimeout(200); now = await look(page); const next = JSON.stringify(now); same = next === last && (now.left || now.right) ? same + 1 : 0; last = next }
  return now
}
const press = async (page, key) => { await page.keyboard.press(key); await page.waitForTimeout(400); return settled(page) }
const same = (a, b) => a.left === b.left && a.right === b.right && a.saved === b.saved

async function open(test, newReader) {
  const context = await readerContext(browser, origin, {})
  const page = await context.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?book=${test.book}&chapter=${test.chapter}&edition=${test.edition}&view=two-page&layout=desktop&sharedReader=1&newReader=${newReader}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  // The address names a chapter to open; a reload is of the reader's own place.
  await page.evaluate(() => { const url = new URL(location.href); url.searchParams.delete('chapter'); history.replaceState(history.state, '', url) })
  return { context, page, errors, spreads: [await settled(page)] }
}
/** On `turns` times and back again from here: every spread the same. */
async function onAndBack(label, page, turns, start) {
  const spreads = [start]
  for (let i = 0; i < turns; i++) spreads.push(await press(page, 'ArrowRight'))
  const wrong = []
  for (let i = turns - 1; i >= 0; i--) { const now = await press(page, 'ArrowLeft'); if (!same(now, spreads[i])) wrong.push({ at: i, was: spreads[i], now }) }
  ok(label, spreads[0].saved !== spreads[turns].saved && !wrong.length, wrong.length ? wrong : 'no turn was made')
  return spreads
}

for (const test of CASES.filter(test => test.name.includes(only))) for (const newReader of [1, 0]) {
  const name = `${engine.name()} ${newReader ? 'new' : 'old'} ${test.name}`
  try {
    const { context, page, errors, spreads: [start] } = await open(test, newReader)
    const spreads = await onAndBack(`B1 ${name}: ${test.turns} turns on and back`, page, test.turns, start)

    for (let i = 0; i < test.turns; i++) await press(page, 'ArrowRight')
    await page.reload({ waitUntil: 'domcontentloaded' }); await readerReady(page)
    const far = await settled(page), wrong = same(far, spreads[test.turns]) ? [] : [{ at: 'reload', was: spreads[test.turns], now: far }]
    for (let i = test.turns - 1; i >= 0; i--) { const now = await press(page, 'ArrowLeft'); if (!same(now, spreads[i])) wrong.push({ at: i, was: spreads[i], now }) }
    ok(`B2 ${name}: back after a reload`, !wrong.length, wrong)

    if (test.end) { ok(`${name}: no page error`, !errors.length, errors); await context.close(); continue }

    for (let i = 0; i < 4; i++) await press(page, 'ArrowRight')
    await page.setViewportSize({ width: 1280, height: 760 }); await page.waitForTimeout(800)
    const resized = await settled(page), before = await press(page, 'ArrowLeft'), again = await press(page, 'ArrowRight')
    ok(`B3 ${name}: resized, back and on again`, before.left !== resized.left && again.left === resized.left && again.right === resized.right, { resized, before, again })
    await onAndBack(`B3 ${name}: resized, on and back`, page, 4, again)

    if (newReader) {
      await page.mouse.move(700, 4); await page.click('[data-testid="nr-header-edition"]')
      await page.click(`[data-testid="nr-edition-row"][data-edition="${test.other}"]`)
      await page.waitForSelector('[data-testid="nr-panel"][data-panel="edition"]', { state: 'detached' })
    } else {
      await page.mouse.move(700, 4); await page.getByTestId('lab-super').click()
      await page.getByTestId('lab-super-row-editions').click(); await page.getByTestId('lab-v2-main-edition').click()
      await page.locator(`[data-edition="${test.other}"]`).click(); await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
    }
    await readerReady(page); await page.waitForTimeout(1500)
    const other = await settled(page)
    ok(`B4 ${name}: the other edition is shown`, other.left !== again.left, { again, other })
    // The switch keeps the word that was read, wherever it now stands on the page: a turn first, so the page itself is saved.
    await onAndBack(`B4 ${name}: another edition, on and back`, page, 4, await press(page, 'ArrowRight'))
    ok(`${name}: no page error`, !errors.length, errors)
    await context.close()
  } catch (error) { ok(name, false, String(error).slice(0, 500)) }
}
await browser.close(); close()
console.log(failures ? `${failures} failed` : 'All passed')
process.exit(failures ? 1 : 0)
