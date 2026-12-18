import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: true })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })).newPage()
await page.goto('http://127.0.0.1:3317/reader?state=F021'); await page.waitForSelector('html[data-state-ready="true"]'); await page.waitForTimeout(1500)
console.log(await page.evaluate(() => {
  const cls = new Set(); for (const e of document.querySelectorAll('[class*="highlight"], [class*="mark"], [data-mark], [data-highlight]')) cls.add(e.tagName + '.' + String(e.className.baseVal ?? e.className).slice(0, 80) + (e.closest('.lab-page-wrap') ? ' (in wrap)' : ''))
  return [...cls].slice(0, 30).join('\n') + '\nCSS highlights: ' + (globalThis.CSS?.highlights ? [...CSS.highlights.keys()].join(',') : 'n/a')
}))
await page.keyboard.press('c'); console.log('chat', !!(await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 5000 }).catch(() => null)))
await browser.close()
