import { chromium } from '@playwright/test'
import path from 'node:path'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
const OUT = process.argv[2]; const theme = process.argv[3] || 'dark'
const { origin, close } = await serveDist(path.resolve('dist'))
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const context = await readerContext(browser, origin, { viewport: { width: 1470, height: 830 }, scale: 2, init: { handoff: handoffAt('bible', 1153, 0, 0, 'web-en'), local: { 'tinct-lab-prefs': JSON.stringify({ theme, primaryEdition: 'web-en', seenOnce: { 'intro:device': true } }) } } })
const page = await context.newPage()
page.on('pageerror', e => console.log('pageerror', e.message))
await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
await readerReady(page)
await page.waitForTimeout(2500)
console.log(await page.evaluate(() => ({ t: document.querySelector('.lab')?.dataset.theme, ch: document.querySelector('[data-testid="lab-root"]').dataset.chapter, plate: document.querySelector('.nr-book')?.dataset.nrPlate })))
await page.screenshot({ path: `${OUT}/bible-${theme}-closed.png` })
await page.keyboard.press('c')
const chat = await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 5000 }).catch(() => null)
console.log('chat', !!chat)
await page.waitForTimeout(1500)
await page.screenshot({ path: `${OUT}/bible-${theme}-open.png` })
await browser.close(); close()
