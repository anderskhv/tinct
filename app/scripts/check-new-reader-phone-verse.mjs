#!/usr/bin/env node
/** Paradise Lost, Book 1 → 2. Use the actual phone passage and signed-out chapter handoff.
 * At every paint there must be ink. A provisional page count must never reach the reader.
 * The Oresteia on a narrow phone: the words that do not fit a line hang under it, no line is stretched to the edge, and
 * no dash stands alone on a row. */
import assert from 'node:assert/strict'
import path from 'node:path'
import { markInternal } from './lib/internalTraffic.cjs'
import { chromium, webkit } from '@playwright/test'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || 'dist'))
try {
  for (const engine of (process.argv.includes('--chromium-only') ? [chromium] : [chromium, webkit])) {
    const browser = await markInternal(await engine.launch({ headless: true, args: engine === chromium ? ['--mute-audio'] : [] }))
    try {
      const context = await readerContext(browser, origin, { phone: true, viewport: { width: 390, height: 844 },
        init: { handoff: handoffAt('paradise-lost', 1, 72, 76) } })
      await context.addInitScript(() => { HTMLMediaElement.prototype.play = async function () { this.muted = true } })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', e => errors.push(e.message))
      await page.goto(origin + '/reader?layout=phone&sharedReader=1&newReader=1')
      await readerReady(page)
      await page.waitForFunction(() => {
        const label = document.querySelector('.nr-progress')?.getAttribute('aria-label')?.match(/page (\d+) of (\d+)/)
        return label && label[1] === label[2] && document.querySelector('.lab-page-wrap > .lab-passage')?.innerText.includes('great consult began')
      })
      await page.evaluate(() => {
        const state = window.crossing = { empty: [], totals: [], landed: false, frames: 0 }
        const start = performance.now()
        function sample() {
          state.frames++
          const visible = [...document.querySelectorAll('.lab-page-wrap[data-nr-surface] > .lab-passage')].some(article => {
            const word = article.querySelector('.lab-hearing-line [data-word-index]')
            const r = word?.getBoundingClientRect()
            return r?.height > 0 && r.bottom > 0 && r.top < innerHeight &&
              word.checkVisibility({ opacityProperty: true, visibilityProperty: true })
          })
          if (!visible) state.empty.push(Math.round(performance.now() - start))
          if (document.querySelector('.lab')?.dataset.chapter === '2') {
            const total = document.querySelector('.nr-progress')?.getAttribute('aria-label')?.match(/page 1 of (\d+)/)?.[1]
            if (total && state.totals.at(-1) !== total) state.totals.push(total)
            const passage = document.querySelector('.lab-page-wrap > .lab-passage')
            if (total && passage?.innerText.includes('throne of royal state') &&
              passage.checkVisibility({ visibilityProperty: true })) state.landed = true
          }
          if (!state.done) requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      })
      await page.keyboard.press('ArrowRight')
      await page.waitForFunction(() => window.crossing.landed)
      await page.waitForTimeout(600)
      const result = await page.evaluate(() => { window.crossing.done = true; return window.crossing })
      assert.deepEqual(errors, [])
      assert.deepEqual(result.empty, [], engine.name() + ' exposed blank frames')
      assert.equal(result.totals.length, 1, engine.name() + ' exposed provisional page totals ' + result.totals)
      assert.equal(await page.locator('.nr-slide-layer .lab-passage').count(), 0)
      console.log(engine.name(), result.frames, 'frames with text; one total', result.totals[0])
      for (const [chapter, paragraph] of [[1, 0], [7, 20]]) {
      const narrow = await readerContext(browser, origin, { phone: true, viewport: { width: 360, height: 740 }, init: { handoff: handoffAt('oresteia', chapter, paragraph) } })
      const verse = await narrow.newPage()
      await verse.goto(origin + '/reader?layout=phone&sharedReader=1&newReader=1')
      await readerReady(verse)
      await verse.waitForTimeout(1500)
      const rows = await verse.evaluate(() => {
        const found = { wrapped: 0, flush: [], alone: [], stretched: [], prose: document.querySelectorAll('.lab-page-wrap > .lab-passage .lab-speech-run').length }, range = document.createRange()
        for (const line of document.querySelectorAll('.lab-page-wrap > .lab-passage .lab-verse-line')) {
          const at = line.getBoundingClientRect()
          if (at.left < 0 || at.right > innerWidth || !line.checkVisibility({ visibilityProperty: true })) continue
          const tops = new Map(), walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT)
          for (let node = walk.nextNode(); node; node = walk.nextNode()) {
            if (node.parentElement.closest('.nr-line-number, .lab-verse-speaker')) continue
            for (let i = 0; i < node.data.length; i++) {
              if (!node.data[i].trim()) continue
              range.setStart(node, i); range.setEnd(node, i + 1)
              const box = range.getBoundingClientRect(), key = [...tops.keys()].find(top => Math.abs(top - box.top) < 8) ?? box.top
              const row = tops.get(key) ?? { text: '', left: box.left, right: box.right }
              tops.set(key, { text: row.text + node.data[i], left: Math.min(row.left, box.left), right: Math.max(row.right, box.right) })
            }
          }
          const all = [...tops].sort((a, b) => a[0] - b[0]).map(([, row]) => row)
          if (getComputedStyle(line).textAlign !== 'start') found.stretched.push(all[0]?.text)
          for (const row of all.slice(1)) {
            found.wrapped++
            if (row.left - all[0].left < 8) found.flush.push(row.text)
            if (/^[^\p{L}\p{N}]+$/u.test(row.text)) found.alone.push(all[0].text)
          }
        }
        return found
      })
      assert.ok(rows.wrapped > 0, engine.name() + ' found no wrapped line of verse')
      assert.deepEqual([rows.flush, rows.alone, rows.stretched, rows.prose], [[], [], [], 0], engine.name() + ' verse on a narrow phone')
      console.log(engine.name(), rows.wrapped, 'wrapped rows of verse hang under their lines')
      await narrow.close()
      }
    } finally { await browser.close() }
  }
} finally { close() }
