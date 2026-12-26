#!/usr/bin/env node
/**
 * The title page from a fresh library opening. A fixture already resting on the title misses the
 * pending landing where its text inherits visibility:hidden. Hold the clock on the two sides of the
 * hand-off to page one. Run against scripts/reader-states/serve.mjs with --base http://127.0.0.1:3210.
 */
// The opening that changes page (the one Scroll, a phone and ?openingFrame=0 have). The reader over the library: check-new-reader-frame.mjs.
import assert from 'node:assert/strict'
import { chromium, webkit } from '@playwright/test'
import { readerContext } from './lib/newReaderDist.mjs'

const arg = process.argv.indexOf('--base')
const { origin, hostname } = new URL(arg < 0 ? 'http://127.0.0.1:3210' : process.argv[arg + 1])
assert(['127.0.0.1', 'localhost'].includes(hostname), 'Use the local state server')

async function check(browser, theme) {
  const context = await readerContext(browser, origin, { init: { local: {
    'tinct:new-reader': '1',
    'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark' }),
  } } })
  try {
    await context.route('**/api/**', route => route.fulfill({ status: 404, json: {} }))
    await context.addInitScript(() => {
      if (location.pathname !== '/reader') return
      const now = performance.now.bind(performance), next = requestAnimationFrame.bind(window)
      let held = null
      performance.now = () => held ?? now()
      window.requestAnimationFrame = f => next(() => f(performance.now()))
      window.setTime = t => (held = t)
    })
    const page = await context.newPage()
    await page.goto(origin + '/library?newReader=1&sharedReader=1&opening=2&openingFrame=0', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#hero-book canvas[data-painted]')
    await page.getByRole('button', { name: 'Read', exact: true }).first().click()
    await page.waitForURL(/\/reader/, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('.nr-delight-fx .pastedown')?.getBoundingClientRect().width > 0 &&
      document.querySelector('.nr-delight-fx .leaf.board')?.style.display === 'none')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme)

    const time = await page.evaluate(() => window.setTime(performance.now()))
    const frame = ms => page.evaluate(t => {
      window.setTime(t)
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    }, time + ms)
    const reverse = async label => {
      const result = await page.evaluate(async () => {
        const backs = [...document.querySelectorAll('.nr-delight-fx .leaf:not(.board) .strip > .face:last-child')]
          .filter(f => f.getBoundingClientRect().width > 0 && getComputedStyle(f).visibility === 'visible')
        const prints = backs.map(f => f.querySelector('.nr-fly-print')).filter(Boolean)
        const original = document.querySelector('.nr-book > .nr-page.is-left > .nr-frontispiece')
        const engraved = backs.every(face => {
          const ink = face.querySelector('.page.l > .nr-frontispiece')
          return original?.dataset.ink && ink?.dataset.ink === original.dataset.ink &&
            getComputedStyle(ink).visibility === 'visible' && getComputedStyle(ink).maskImage !== 'none' &&
            getComputedStyle(ink).maskImage === getComputedStyle(original).maskImage
        })
        const paper = new Image()
        paper.src = backs[0]?.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1] || ''
        await paper.decode()
        const c = document.createElement('canvas'), x = c.getContext('2d')
        x.drawImage(paper, 0, 0, 1, 1)
        return { faces: backs.length, engraved, alpha: x.getImageData(0, 0, 1, 1).data[3], images: prints.length,
          ready: prints.every(i => i.complete && i.naturalWidth && getComputedStyle(i).opacity === '0.045') }
      })
      assert(result.faces && result.alpha > 230, label + ': the turning paper must be opaque')
      assert.equal(result.images, theme === 'dark' ? 0 : result.faces, label + ': reverse print on each strip except in Dark')
      assert(result.ready, label + ': title already decoded at 4.5%')
      assert(result.engraved, label + ': visible frontispiece on every reverse strip, matching the page at rest')
      console.log('ok', browser.browserType().name(), theme, label, result)
    }
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(700) // the held first frame warms up the layers
    await frame(510)
    await reverse('opening')
    await frame(719)
    await reverse('last frame')
    await frame(760)
    await page.waitForSelector('[data-nr-fly="first"]')
    if (theme !== 'dark') await page.waitForSelector('.nr-ghost[data-print="title"]')
    const rest = await page.locator('.nr-ghost[data-print="title"]').evaluateAll(es => es.map(e => getComputedStyle(e).opacity))
    assert.deepEqual(rest, theme === 'dark' ? [] : ['0.045'], 'same title print at rest')
    await page.keyboard.press('ArrowLeft')
    await page.waitForSelector('[data-nr-fly="back"]', { state: 'attached' })
    await page.waitForTimeout(700)
    await frame(761)
    await reverse('first frame back')
    await frame(970)
    await reverse('closing')
    await frame(1520)
    await page.waitForSelector('[data-nr-fly="flyleaf"]')
  } finally { await context.close() }
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ headless: true, ...(engine === chromium ? { args: ['--mute-audio'] } : {}) })
  try { for (const theme of ['book', 'dark']) await check(browser, theme) } finally { await browser.close() }
}
