/** Full screen is put away in the new reader (Anders, 23 Dec 2026; LabApp nrFullscreenOffered). The code stays, so this
 * check offers it to itself and keeps it working; check-new-reader-feedback-dec23.mjs asserts readers are not offered it. */
import assert from 'node:assert/strict'
import sharp from 'sharp'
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
          local: { 'tinct:nr-fullscreen': '1', 'tinct-lab-prefs': JSON.stringify({ view: 'two-page', theme: 'book' }) } },
      })
      await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
      if (engine === webkit) await context.addInitScript(() => {
        Element.prototype.requestFullscreen = async () => { throw new Error('Fullscreen disallowed in embed') }
      })
      const page = await context.newPage()
      page.setDefaultTimeout(8000)
      await page.goto(origin + '/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1')
      await readerReady(page)
      const aa = page.getByTestId('nr-header-aa')
      const enter = page.getByTestId('nr-aa-fullscreen')
      const exit = page.getByTestId('lab-fullscreen-exit')
      const firstWords = () => page.locator('[data-nr-surface="spread"]').first().innerText().then(s => s.trim().slice(0, 60))
      await aa.waitFor()
      const before = await firstWords()
      assert.ok(before.length > 10)
      await aa.click()
      assert.equal(await enter.getAttribute('aria-keyshortcuts'), 'f')
      await enter.click()
      await exit.waitFor()
      assert.equal(await enter.count(), 0)
      await exit.click()
      await aa.waitFor()
      await page.keyboard.press('f')
      await exit.waitFor()
      await page.keyboard.press('Escape')
      await aa.waitFor()
      await page.locator('[data-nr-surface="spread"]').first().getByText('To Mrs. Saville', { exact: false }).first().waitFor()
      assert.equal(await firstWords(), before)
      await page.keyboard.press('f')
      await exit.waitFor()
      for (const [direction, x] of [['next', 1438], ['prev', 2]]) {
        await page.mouse.move(720, 450)
        await page.mouse.move(x, 450, { steps: 5 })
        const button = page.getByTestId('lab-page-' + direction)
        await button.waitFor()
        await page.waitForFunction(dir => {
          const el = document.querySelector('[data-testid="lab-page-' + dir + '"]')
          return el && Number(getComputedStyle(el).opacity) > 0.5 && getComputedStyle(el).pointerEvents !== 'none'
        }, direction)
        await button.click()
        await page.waitForTimeout(800)
      }
      await page.keyboard.press('Escape')
      await aa.waitFor()
      await page.locator('[data-nr-surface="spread"]').first().getByText('To Mrs. Saville', { exact: false }).first().waitFor()
      assert.equal(await firstWords(), before)
      await page.evaluate(() => document.body.appendChild(document.createElement('textarea')).focus())
      await page.keyboard.type('f')
      assert.equal(await exit.count(), 0)
      console.log(engine.name(), 'Book fullscreen, exit, F, Escape, opening text and typing passed')
      await fullscreenPaper(browser, origin)
    } finally { await browser.close() }
  }
} finally { await close() }

// Crito on a desktop where F changes the reading area without changing the
// window. Exercise the actual endpaper and both directions of the ordinary curl.
async function fullscreenPaper(browser, origin) {
  const context = await readerContext(browser, origin, {
    viewport: { width: 1440, height: 850 },
    init: { handoff: { ...handoffAt('crito', 1), firstOpening: true, resumeLatest: true },
      local: { 'tinct:nr-fullscreen': '1', 'tinct:new-reader': '1', 'tinct:reader-desktop-layout': '{"crito":"two-page"}' } },
  })
  try {
    await context.addInitScript(() => {
      Element.prototype.requestFullscreen = async () => { throw new Error('Embedded reader') }
    })
    const page = await context.newPage()
    await page.goto(origin + '/reader?newReader=1&sharedReader=1&view=two-page&opening=2')
    await readerReady(page)
    await page.waitForSelector('.pastedown')
    await page.waitForFunction(() => document.querySelector('.lab')?.dataset.nrFly === 'flyleaf')
    const box = () => page.locator('.lab-page-wrap > .nr-book').first().boundingBox()
    const first = await box()
    const cut = () => page.locator('.pastedown').last().evaluate(p => p.style.clipPath)
    const old = await cut()
    await page.keyboard.press('f')
    await page.waitForSelector('.lab.is-fullscreen')
    assert.deepEqual(await box(), { x: 0, y: 0, width: 1440, height: 850 })
    await page.waitForFunction(prev => {
      const paste = document.querySelector('.pastedown')
      return paste && paste.style.clipPath !== prev && paste.getBoundingClientRect().width > 0
    }, old)
    const paper = await page.locator('.pastedown').last().boundingBox()
    assert.ok(Math.abs(paper.x + paper.width - 720) < 1, 'marble ends at the physical hinge')
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('.lab')?.dataset.nrFly === 'first')
    await page.waitForFunction(() => !document.querySelector('.pastedown')?.getBoundingClientRect().width)
    await page.waitForSelector('.nr-book[data-nr-plate="ready"]')
    await page.evaluate(() => {
      const animate = Element.prototype.animate
      Element.prototype.animate = function (...args) {
        const a = animate.apply(this, args)
        if (this.closest('.nr-leaf-layer')) { a.pause(); window.__paperTurn.push(a) }
        return a
      }
    })
    const pixels = async () => sharp(await page.screenshot()).greyscale().raw().toBuffer()
    for (const key of ['ArrowRight', 'ArrowLeft']) {
      // Crito spans only a few spreads. Its stack gains a pixel after the
      // forward turn's 650 ms redraw guard. Sample that new resting plate.
      if (key === 'ArrowLeft') await page.waitForFunction(() =>
        performance.getEntriesByName('nr-plate-drawn').length > window.__previousDraws)
      await page.evaluate(() => { window.__previousDraws = performance.getEntriesByName('nr-plate-drawn').length })
      const still = await pixels()
      await page.evaluate(() => { window.__paperTurn = [] })
      await page.keyboard.press(key)
      await page.waitForFunction(() => window.__paperTurn.length && document.querySelector('.nr-leaf-layer .nr-strip'))
      for (const ms of [0, 288, 322, 619]) {
        await page.evaluate(async at => {
          for (const a of window.__paperTurn) a.currentTime = at
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        }, ms)
        const moving = await pixels()
        let rim = 0, spill = 0
        for (const y of [0, 850 - 19]) for (let i = y * 1440; i < (y + 19) * 1440; i++) {
          if (still[i] < 108) { rim++; if (moving[i] > 198) spill++ }
        }
        assert.ok(rim > 1000 && spill < 5, `${key} ${ms}ms: ${spill} white pixels over ${rim} leather pixels`)
      }
      await page.evaluate(() => window.__paperTurn.forEach(a => a.finish()))
      await page.waitForSelector('.nr-leaf-layer .nr-strip', { state: 'detached' })
    }
    await page.keyboard.press('f')
    await page.waitForSelector('.lab.is-fullscreen', { state: 'detached' })
    assert.deepEqual(await box(), first)
    console.log('Crito full-screen plate, flyleaf, forward and reverse turn, restored book passed')
  } finally { await context.close() }
}
