import { chromium } from '@playwright/test'
import fs from 'node:fs'
const OUT = process.argv[2]; const theme = process.argv[3] || 'book'; const chat = process.argv[4] !== 'nochat'
fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
await context.addInitScript(() => {
  window.__turn = []
  const animate = Element.prototype.animate
  Element.prototype.animate = function (...args) { const a = animate.apply(this, args); if (this.closest?.('.nr-leaf-layer')) { a.pause(); window.__turn.push(a) } return a }
})
const page = await context.newPage()
page.on('pageerror', e => console.log('pageerror', e.message))
await page.goto(`http://127.0.0.1:3317/reader?state=F315&theme=${theme}`)
await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
await page.waitForTimeout(1200)
if (chat) { await page.keyboard.press('c'); await page.waitForSelector('[data-testid="nr-chat"]'); await page.waitForTimeout(1200); await page.mouse.click(500, 880) }
await page.evaluate(() => { window.__turn.length = 0 })
await page.click('[data-testid="lab-page-next"]')
await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 5000 })
await page.waitForTimeout(150)
console.log('animations', await page.evaluate(() => window.__turn.length))
const STEPS = 8
for (let i = 0; i <= STEPS; i++) {
  await page.evaluate(t => { for (const a of window.__turn) { const d = a.effect.getComputedTiming().endTime; a.currentTime = Math.min(d - 1, d * t) } }, i / STEPS)
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  await page.screenshot({ path: `${OUT}/turn-${String(i).padStart(2, '0')}.png` })
}
await browser.close()
