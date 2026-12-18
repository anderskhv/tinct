import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
const page = await context.newPage()
page.on('pageerror', e => console.log('pageerror', e.message))
await page.goto(`http://127.0.0.1:3317/reader?state=F315`)
await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
await page.waitForTimeout(1500)
const read = () => page.evaluate(() => {
  const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }
  const lab = document.querySelector('.lab[data-new-reader="1"]')
  const w = document.querySelector('.lab-page-wrap [data-testid="lab-word"]')
  return { dock: lab.getAttribute('data-nr-chat-dock'), layout: lab.getAttribute('data-nr-layout'), wrap: r('.lab-page-wrap[data-nr-surface]'), book: r('.nr-book'), col: r('.lab-page-wrap .lab-book-col'), measure: r('.lab-desktop-measure'), fs: w && getComputedStyle(w).fontSize, tr: getComputedStyle(document.querySelector('.lab-page-wrap[data-nr-surface]')).transform, first: [...document.querySelectorAll('.lab-page-wrap .lab-book-col')].map(c => c.textContent.slice(0, 40)), place: document.querySelector('[data-testid="lab-root"]').dataset.place, next: r('[data-testid="lab-page-next"]'), foot: r('.nr-foot.is-desktop .nr-progress') }
})
console.log(JSON.stringify(await read()))
await page.keyboard.press('c')
await page.waitForSelector('[data-testid="nr-chat"]')
await page.waitForTimeout(1500)
console.log(JSON.stringify(await read()))
await page.click('[data-testid="nr-chat-close"]')
await page.waitForTimeout(1500)
console.log(JSON.stringify(await read()))
await browser.close()
