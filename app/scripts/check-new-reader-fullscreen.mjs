/** Book must support fullscreen outside the opt-in desktop shortcut runtime. */
import assert from 'node:assert/strict'
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerReady, serveDist, readerContext, handoffAt } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
try {
  for (const engine of [chromium, webkit]) {
    const browser = await markInternal(await engine.launch({ headless: true, args: engine === chromium ? ['--mute-audio'] : [] }))
    try {
      const context = await readerContext(browser, origin, {
        viewport: { width: 1440, height: 900 },
        init: { handoff: handoffAt('frankenstein', 1, 0, 0, 'original-en'),
          local: { 'tinct-lab-prefs': JSON.stringify({ view: 'two-page', theme: 'book' }) } },
      })
      await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
      if (engine === webkit) await context.addInitScript(() => {
        Element.prototype.requestFullscreen = async () => { throw new Error('Fullscreen disallowed in embed') }
      })
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      await page.goto(origin + '/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1')
      await readerReady(page)
      const enter = page.getByTestId('nr-header-fullscreen')
      const exit = page.getByTestId('lab-fullscreen-exit')
      const firstWords = () => page.locator('[data-nr-surface="spread"]').first().innerText().then(s => s.trim().slice(0, 60))
      await enter.waitFor()
      const before = await firstWords()
      assert.ok(before.length > 10)
      await enter.click()
      await exit.waitFor()
      assert.equal(await enter.count(), 0)
      await exit.click()
      await enter.waitFor()
      await page.keyboard.press('f')
      await exit.waitFor()
      await page.keyboard.press('Escape')
      await enter.waitFor()
      await page.locator('[data-nr-surface="spread"]').first().getByText('To Mrs. Saville', { exact: false }).first().waitFor()
      assert.equal(await firstWords(), before)
      await page.evaluate(() => document.body.appendChild(document.createElement('textarea')).focus())
      await page.keyboard.type('f')
      assert.equal(await exit.count(), 0)
      console.log(engine.name(), 'Book fullscreen, exit, F, Escape, opening text and typing passed')
    } finally { await browser.close() }
  }
} finally { await close() }
