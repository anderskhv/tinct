#!/usr/bin/env node
/** Fresh guests, actual library handoff and a real refresh at each of the first three stops.
 * NEW_READER_DIST=<built dist> node scripts/check-new-reader-first-refresh.mjs */
// The opening that changes page (the one Scroll, a phone and ?openingFrame=0 have). The reader over the library: check-new-reader-frame.mjs.
import assert from 'node:assert/strict'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const dist = path.resolve(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
assert(!process.env.TINCT_ORIGIN, 'First refresh runs on a local build only')
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))

async function visiblePage(page) {
  await readerReady(page)
  await page.waitForFunction(() => !document.querySelector('#nr-opening, [data-nr-opening-shelf]'))
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200) // Allow the flyleaf or phone slide to finish before reading the ink.
  return page.evaluate(() => {
    const root = document.querySelector('[data-testid="lab-root"]')
    const visible = el => {
      const r = el.getBoundingClientRect()
      return r.width && r.height && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight
        && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    }
    const title = [...root.querySelectorAll('[data-testid="nr-title-page"]')].find(visible)
    const words = [...root.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(visible)
    const first = words[0]
    return {
      book: root.dataset.bookId, chapter: root.dataset.chapter,
      title: title?.innerText.replace(/\s+/g, ' ').trim(),
      text: title ? null : words.map(word => word.textContent.trim()).join(' '),
      anchor: title ? null : [first?.dataset.paragraphIndex, first?.dataset.wordIndex],
    }
  })
}

async function check(phone, turns) {
  const name = (phone ? 'phone' : 'desktop') + ', ' + turns + ' turns'
  const context = await readerContext(browser, origin, { phone })
  try {
    // serveDist normally serves just the reader. Give /library the same static entry as the Worker.
    await context.route(origin + '/library?*&openingFrame=0', route => route.fulfill({ path: path.join(dist, 'lab/library_2/index.html') }))
    const page = await context.newPage()
    await page.goto(origin + '/library?newReader=1&sharedReader=1&opening=2&openingFrame=0')
    await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'))
    const cover = page.locator('canvas[data-book="frankenstein"]').first()
    if (phone) await cover.tap()
    else await cover.click()
    await page.waitForURL(/\/reader\b/)
    if (!phone) await page.mouse.move(8, 450) // The cover click can otherwise hover an edition and preview its difficulty.
    let before = await visiblePage(page)
    assert.match(before.title ?? '', /Frankenstein/, name + ': opened the title')
    const pinned = () => page.evaluate(() => !!JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books?.frankenstein)
    assert.equal(await pinned(), false, name + ': no place on the title')
    for (let turn = 1; turn <= turns; turn++) {
      const previous = before
      if (phone) await page.touchscreen.tap(363, 421)
      else await page.keyboard.press('ArrowRight')
      before = await visiblePage(page)
      assert.ok(!before.title && before.text?.includes(' '), name + ': reached the text')
      assert.notDeepEqual(before.anchor, previous.anchor, name + ': actually turned the page')
    }
    assert.equal(before.book, 'frankenstein')
    await page.reload()
    const after = await visiblePage(page)
    if (!turns) assert.equal(await pinned(), false, name + ': refreshing a title writes no place')
    assert.deepEqual(after, before, name + ': same book, chapter, first word and rendered page on refresh')
    console.log('✓', name, before.title ? 'title' : before.text.slice(0, 60))
  } finally { await context.close() }
}

try {
  for (const phone of [true, false]) for (const turns of [0, 1, 2]) await check(phone, turns)
} finally { await browser.close(); close() }
