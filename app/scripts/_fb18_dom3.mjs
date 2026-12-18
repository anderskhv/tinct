import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
const page = await context.newPage()
await page.goto(`http://127.0.0.1:3317/reader?state=F315`)
await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
await page.waitForTimeout(1500)
await page.keyboard.press('c')
await page.waitForSelector('[data-testid="nr-chat"]')
await page.waitForTimeout(2500)
console.log(JSON.stringify(await page.evaluate(() => {
  const out = []
  let e = [...document.querySelectorAll('.lab-page-wrap .lab-book-col')].filter(c => !c.closest('.nr-leaf-layer'))[0]
  while (e && !e.classList.contains('lab')) { const cs = getComputedStyle(e); out.push([e.className.slice(0, 60), e.offsetWidth, Math.round(e.getBoundingClientRect().width), cs.transform, cs.scale, cs.zoom, e.getAttribute('style')?.slice(0, 200)]); e = e.parentElement }
  return out
}), null, 0).replace(/\],\[/g, ']\n['))
await browser.close()
