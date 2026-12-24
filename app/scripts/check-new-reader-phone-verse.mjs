#!/usr/bin/env node
/** Paradise Lost, Book 1 → 2. Use the actual phone passage and signed-out chapter handoff.
 * At every paint there must be ink. A provisional page count must never reach the reader. */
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
    } finally { await browser.close() }
  }
} finally { close() }
