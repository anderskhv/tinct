#!/usr/bin/env node
/** A chapter opened on its predecessor's facing leaf needs its own typography.
 * Exercise the real preview, cached pagination and subsequent turns at the reported window size.
 * NEW_READER_DIST=<built dist> node scripts/check-new-reader-chapter-typesetting.mjs
 */
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
async function read(book, chapter, inspect) {
  const context = await readerContext(browser, origin, {
    viewport: { width: 1470, height: 785 },
    init: { handoff: handoffAt(book, chapter, 0, 0, 'original-en'),
      local: { 'tinct-lab-prefs': JSON.stringify({ view: 'two-page', theme: 'white', shakespeareLayout: 'flowing' }) } },
  })
  try {
    await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(origin + '/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1')
    await readerReady(page)
    await page.waitForTimeout(1700)
    for (let i = 0; i < 30; i++) {
      if (await inspect(page)) {
        assert.deepEqual(errors, [])
        return
      }
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(900)
    }
    assert.fail(book + ' did not reach the expected spread')
  } finally { await context.close() }
}

async function scene(start) {
  const words = []
  await read('julius-caesar', start, async page => {
    const spread = await page.evaluate(() => {
      const shown = []
      const clipped = []
      const orphaned = []
      for (const col of document.querySelectorAll('.lab-page-wrap .lab-book-col')) {
        if (!col.offsetWidth || col.closest('[aria-hidden=true]')) continue
        const box = col.getBoundingClientRect()
        let last
        for (const word of col.querySelectorAll('.lab-hearing-line[data-chapter="2"] :is([data-testid=lab-word],[data-testid=lab-opening-word])')) {
          const r = word.getBoundingClientRect()
          if (!r.width) continue
          const id = [word.dataset.paragraphIndex, word.dataset.wordIndex, word.textContent].join(':')
          last = word
          shown.push(id)
          if (r.bottom > box.bottom + 1 || r.top < box.top - 1) clipped.push(id)
        }
        const label = last?.closest('.lab-verse-speaker')
        if (label) orphaned.push(label.textContent.trim())
      }
      return { shown, clipped, orphaned, chapter: document.querySelector('.lab').dataset.chapter }
    })
    assert.equal(spread.clipped.length, 0, 'Scene 1.2 clipped ' + spread.clipped.slice(0, 4))
    assert.deepEqual(spread.orphaned, [], 'Scene 1.2 ends a leaf on a speaker without dialogue')
    words.push(...spread.shown)
    return spread.chapter === '3'
  })
  assert.ok(words.length > 1000 && words[0].startsWith('0:0:'), 'Expected the entire scene')
  assert.equal(new Set(words).size, words.length, 'Repeated words at a page boundary')
  return words
}

try {
  await read('frankenstein', 4, async page => {
    const opening = await page.evaluate(() => {
      const head = document.querySelector('.lab-page-wrap .lab-book-col-next .nr-chapter-head[data-chapter="5"]')
      if (!head) return null
      const paragraph = head.parentElement.querySelector('.lab-hearing-line[data-chapter="5"][data-paragraph="0"]')
      const initial = head.querySelector('.nr-initial:not(.is-placeholder)')?.getBoundingClientRect()
      const line = paragraph.querySelector('[data-word-index="1"]').getBoundingClientRect()
      return { upright: getComputedStyle(paragraph).fontStyle === 'normal', beside: !!initial && initial.width > 0 &&
        initial.right <= line.left + 1 && initial.top <= line.bottom && initial.bottom >= line.top }
    })
    if (!opening) return false
    assert.deepEqual(opening, { upright: true, beside: true }, 'Letter 4 affected the opening of Chapter 1')
    return true
  })
  console.log('ok Frankenstein Chapter 1 opens upright beside its engraved I')
  const crossed = await scene(1)
  const direct = await scene(2)
  assert.deepEqual(crossed, direct, 'Scene 1.2 lost or repeated text on crossing')
  console.log('ok Julius Caesar Scene 1.2 across a chapter boundary and directly, ' + direct.length + ' words fit in order')
} finally { await browser.close(); close() }
