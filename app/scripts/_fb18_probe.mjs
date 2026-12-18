import { chromium } from '@playwright/test'
const OUT = process.argv[2]
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
for (const theme of ['', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
  const page = await context.newPage()
  page.on('pageerror', e => console.log('pageerror', e.message))
  await page.goto(`http://127.0.0.1:3317/reader?state=F315${theme ? '&theme=' + theme : ''}`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(1500)
  console.log(await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, lab: document.querySelector('.lab')?.getAttribute('data-theme'), plate: document.querySelector('.nr-book')?.dataset.nrPlate })))
  await page.screenshot({ path: `${OUT}/3-chat-closed${theme}.png` })
  await page.keyboard.press('c')
  await page.waitForSelector('[data-testid="nr-chat"]')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${OUT}/3-chat-open${theme}.png` })
  await context.close()
}
await browser.close()
