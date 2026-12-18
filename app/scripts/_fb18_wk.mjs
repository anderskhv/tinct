import { webkit } from '@playwright/test'
import path from 'node:path'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
const { origin, close } = await serveDist(path.resolve('dist'))
const browser = await webkit.launch({ headless: true })
const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 1, 0) } })
await context.addInitScript(() => {
  const animate = Element.prototype.animate
  Element.prototype.animate = function (...args) { const a = animate.apply(this, args); if (this.closest?.('.nr-leaf-layer')) a.playbackRate = 0.1; return a }
  window.__log = []
  const t0 = performance.now()
  new MutationObserver(() => {
    const lab = document.querySelector('.lab[data-new-reader="1"]')
    const s = JSON.stringify({ enter: lab?.dataset.nrEnter, plate: document.querySelector('.nr-book')?.dataset.nrPlate, settled: lab?.dataset.nrSettled, leaf: document.querySelectorAll('.nr-leaf-layer .nr-strip').length, ready: document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady })
    if (window.__last !== s) { window.__last = s; window.__log.push(Math.round(performance.now() - t0) + ' ' + s) }
  }).observe(document, { subtree: true, childList: true, attributes: true })
})
const page = await context.newPage()
page.on('pageerror', e => console.log('pageerror', e.message))
await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
await readerReady(page)
await page.waitForTimeout(2500)
await page.evaluate(() => window.__log.push('--- key'))
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(9000)
console.log((await page.evaluate(() => window.__log)).join('\n'))
await browser.close(); close()
