#!/usr/bin/env node
/**
 * The new reader lays the next chapter out ahead (speed pass, 10 Dec 2026; LabApp `ahead`, src/lab/labChapterMapCache.ts):
 * near a chapter's end a hidden paginator measures the next chapter, and the paginator that lays it out after the
 * crossing takes that map. This proves the map taken is the map a fresh measurement makes, and that the place is kept:
 *   1. crossing after the reader has rested on the last page takes the map measured ahead (a reuse is recorded) and the
 *      crossing is quick;
 *   2. every page of the next chapter, crossed into, shows the same words as the same chapter opened directly;
 *   3. the saved place after the crossing is the first unread word, including a facing opening;
 *   4. a text size changed after the map was measured ahead is never served the old map: the pages match a fresh open
 *      at the new size;
 * on the spread and the phone; and on the phone
 *   5. while a selection's menu is open the hidden layout stands still, so that a first card is not kept waiting (25 Dec
 *      2026), and once it is closed the layout goes on and finishes.
 * Built dist served on 127.0.0.1, every other host stubbed; headless.
 *   npm run build && node scripts/check-new-reader-chapter-ahead.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }
const BOOK = 'moby-dick'
const LAYOUTS = [
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
  { name: 'phone', phone: true, query: 'layout=phone' },
]

async function open(layout, chapter, paragraph, local = {}) {
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: handoffAt(BOOK, chapter, paragraph), local } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  // Arrive on the facing spread before idle preloading on an earlier
  // spread can hide a mismatch between the outgoing and incoming layouts.
  await page.waitForTimeout(!layout.phone && chapter === 1 ? 350 : 1500)
  return { context, page, errors }
}
const turn = (page, layout) => layout.phone ? page.touchscreen.tap(360, 430) : page.keyboard.press('ArrowRight')
// The heading is on the outgoing right leaf when the previous chapter
// finished on the left. Otherwise it must appear after the turn.
const waitForOpening = page => page.waitForFunction(() =>
  [...document.querySelectorAll('[data-testid="nr-chapter-head"][data-chapter="2"]')].some(e => {
    const r = e.getBoundingClientRect()
    return r.width > 0 && r.left >= 0 && r.right <= innerWidth && !e.closest('[aria-hidden=true]')
  }), null, { timeout: 30000 })
const atEnd = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-chapter-end-block"]')]
  .some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.bottom > 0 && r.top < innerHeight }))
/** Compare leaf by leaf: a facing opening belongs to chapter 2 even when
 * the chapter key still names the left page. Use source coordinates too,
 * so repeated prose cannot conceal a skipped or duplicated interval. */
const leaves = page => page.evaluate(() => {
  const visible = el => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight
      && !el.closest('[aria-hidden=true]')
  }
  return [...document.querySelectorAll('[data-testid="nr-text"]')].map(col => [...col.querySelectorAll(
    '.lab-hearing-line[data-chapter="2"] :is([data-testid="lab-word"],[data-testid="lab-opening-word"])',
  )].filter(visible).map(w => [w.dataset.paragraphIndex, w.dataset.wordIndex, w.textContent].join(':')).join(' ')).filter(Boolean)
})
async function pagesToEnd(page, layout, facing = []) {
  const seen = [...facing]
  for (let i = 0; i < 60; i++) {
    const at = await leaves(page)
    if (!at.length) throw new Error(layout.name + ': missing chapter 2 text')
    seen.push(...at)
    if (await atEnd(page)) return seen
    await turn(page, layout)
    await page.waitForTimeout(layout.phone ? 900 : 1000)
  }
  throw new Error(layout.name + ': the last page of chapter 2 was not reached')
}
async function walkToEnd(page, layout) {
  for (let i = 0; i < 60 && !(await atEnd(page)); i++) { await turn(page, layout); await page.waitForTimeout(700) }
}
const reused = page => page.evaluate(() => performance.getEntriesByName('tinct:chapter-map-reused').length)
const place = page => page.evaluate(book => { try { return JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[book] ?? null } catch { return null } }, BOOK)

for (const layout of LAYOUTS) {
  // The next chapter opened directly: a fresh measurement.
  const fresh = await open(layout, 2, 0)
  const freshPages = await pagesToEnd(fresh.page, layout)
  await fresh.context.close()

  // Crossed into after a rest on chapter 1's last page.
  const ahead = await open(layout, 1, 999)
  await walkToEnd(ahead.page, layout)
  await ahead.page.waitForTimeout(5000)
  const facing = await leaves(ahead.page)
  if (facing.length) await waitForOpening(ahead.page)
  const before = await reused(ahead.page)
  const t0 = await ahead.page.evaluate(() => performance.now())
  await turn(ahead.page, layout)
  await ahead.page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter') === '2'
    && document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true'
    && [...document.querySelectorAll('.lab-page-wrap > .lab-passage .lab-hearing-line[data-chapter="2"] [data-testid="lab-word"]')].some(e => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.left >= 0 && r.right <= innerWidth && e.checkVisibility({ visibilityProperty: true })
    }), null, { timeout: 30000 })
  if (!facing.length) await waitForOpening(ahead.page)
  const crossMs = Math.round(await ahead.page.evaluate(t0 => performance.now() - t0, t0))
  // The facing leaf can already be visible while React is committing the
  // new passage. Wait for the cache read itself, independently of the ink.
  await ahead.page.waitForFunction(count =>
    performance.getEntriesByName('tinct:chapter-map-reused').length > count,
  before, { timeout: 5000 }).catch(error => { if (error.name !== 'TimeoutError') throw error })
  ok(`${layout.name}: the crossing takes the map laid out ahead`, (await reused(ahead.page)) > before, { reused: await reused(ahead.page), crossMs })
  await ahead.page.waitForTimeout(2000)
  const saved = await place(ahead.page)
  // A standalone opening can start with an engraved initial outside the word
  // spans. The source place is still 0:0, including that first word.
  const first = facing.length ? freshPages[facing.length]?.split(':') : ['0', '0']
  ok(`${layout.name}: the saved place is the first unread word of chapter 2`, saved?.chapterNumber === 2 &&
    saved.paragraphIndex === Number(first?.[0]) && (saved.wordIndex ?? 0) === Number(first?.[1]), { facing: facing.length, first: first?.slice(0, 2), saved })
  const aheadPages = await pagesToEnd(ahead.page, layout, facing)
  ok(`${layout.name}: every page of chapter 2 crossed into shows the words a fresh open shows`, aheadPages.length === freshPages.length && aheadPages.every((words, i) => words === freshPages[i]),
    { pages: [aheadPages.length, freshPages.length], first: aheadPages.findIndex((words, i) => words !== freshPages[i]) })
  ok(`${layout.name}: no page error`, ahead.errors.length === 0, ahead.errors)
  await ahead.context.close()

  // A text size changed after the map was laid out ahead: the old map is never served.
  const sized = await open(layout, 1, 999)
  await walkToEnd(sized.page, layout)
  await sized.page.waitForTimeout(5000)
  // The phone keeps the old end block and page numbers while it repaginates.
  // This Moby-Dick chapter gains pages at the larger setting. Wait for that
  // new map before asking whether another tap is needed to reach its end.
  const phoneTotal = () => Number(document.querySelector('.nr-foot .nr-progress')?.getAttribute('aria-label')?.match(/of (\d+)/)?.[1])
  const oldTotal = layout.phone ? await sized.page.evaluate(phoneTotal) : 0
  if (layout.phone) { await sized.page.evaluate(() => document.querySelector('[data-testid="nr-header-t"]').click()); await sized.page.click('[data-testid="nr-menu-row"][data-row="appearance"]') }
  else await sized.page.click('[data-testid="nr-header-aa"]')
  const range = sized.page.locator('[data-testid="nr-slider"][data-setting="text-size"] input')
  await range.waitFor()
  await range.evaluate(input => { const value = Math.min(Number(input.max), Number(input.value) + 0.2).toFixed(1); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })) })
  await sized.page.keyboard.press('Escape')
  if (layout.phone) {
    await sized.page.waitForFunction(old => {
      const total = Number(document.querySelector('.nr-foot .nr-progress')?.getAttribute('aria-label')?.match(/of (\d+)/)?.[1])
      return old > 0 && total > old && document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter') === '1'
    }, oldTotal, { timeout: 30000 })
  } else await sized.page.waitForTimeout(800)
  await walkToEnd(sized.page, layout)
  await sized.page.waitForTimeout(5000)
  const prefs = await sized.page.evaluate(() => localStorage.getItem('tinct-lab-prefs'))
  const sizedFacing = await leaves(sized.page)
  if (layout.phone && (sizedFacing.length || !(await atEnd(sized.page)) ||
    await sized.page.getAttribute('[data-testid="lab-root"]', 'data-chapter') !== '1')) {
    throw new Error('phone: expected the resized final page of chapter 1 before the crossing tap')
  }
  if (sizedFacing.length) await waitForOpening(sized.page)
  await turn(sized.page, layout)
  await sized.page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-chapter') === '2', null, { timeout: 30000 })
  if (!sizedFacing.length) await waitForOpening(sized.page)
  await sized.page.waitForTimeout(2000)
  const sizedPages = await pagesToEnd(sized.page, layout, sizedFacing)
  await sized.context.close()
  const freshSized = await open(layout, 2, 0, prefs ? { 'tinct-lab-prefs': prefs } : {})
  const freshSizedPages = await pagesToEnd(freshSized.page, layout)
  await freshSized.context.close()
  ok(`${layout.name}: after a text size change the pages crossed into match a fresh open at that size`, !!prefs && sizedPages.length === freshSizedPages.length && sizedPages.every((words, i) => words === freshSizedPages[i]),
    { pages: [sizedPages.length, freshSizedPages.length, freshPages.length], first: sizedPages.findIndex((words, i) => words !== freshSizedPages[i]) })
}

// 5. On a slowed processor, as a phone's: the next chapter's layout then takes seconds, long enough to select under it.
{
  const { context, page, errors } = await open(LAYOUTS[1], 2, 3)
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  // The paginator of the chapter on screen comes first, the hidden one second.
  const measuring = () => document.querySelectorAll('.lab-native-page-measure')[1]?.classList.contains('is-measuring') === true
  await page.waitForFunction(measuring, null, { timeout: 30000, polling: 'raf' })
  await page.evaluate(() => {
    const words = [...document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width > 0 && r.top > 150 && r.bottom < innerHeight - 150 && r.left >= 0 && r.right <= innerWidth })
    const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[9], words[9].childNodes.length)
    const chosen = getSelection(); chosen.removeAllRanges(); chosen.addRange(range)
    words[9].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  await page.waitForSelector('[data-testid="nr-selection-explain"]', { timeout: 10000 })
  const caught = await page.evaluate(measuring)
  // Nothing is laid out: the hidden stage keeps one and the same picture.
  await page.waitForTimeout(600)
  const changes = await page.evaluate(() => new Promise(done => {
    let count = 0
    const watch = new MutationObserver(all => { count += all.length })
    watch.observe(document.querySelectorAll('.lab-native-page-measure')[1], { subtree: true, childList: true })
    setTimeout(() => { watch.disconnect(); done(count) }, 2500)
  }))
  ok('phone: the hidden layout stands still while a selection menu is open', caught && changes === 0 && await page.evaluate(measuring), { caught, changes })
  await page.evaluate(() => getSelection().removeAllRanges())
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="nr-selection-explain"]', { state: 'detached', timeout: 10000 })
  const finished = await page.waitForFunction(() => document.querySelectorAll('.lab-native-page-measure')[1]?.classList.contains('is-measuring') === false, null, { timeout: 60000 }).then(() => true, () => false)
  ok('phone: and finishes once the menu is closed', finished, errors)
  await context.close()
}

await browser.close()
close()
const passed = results.filter(Boolean).length
console.log(`\n${passed} of ${results.length} checks passed`)
process.exit(passed === results.length ? 0 : 1)
