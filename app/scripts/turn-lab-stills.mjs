/**
 * The page-turn prototypes held and stepped, as one contact sheet per turn (the look, not the smoothness).
 *   node scripts/turn-lab-stills.mjs --base <origin> --out <dir> [--turn soft] [--engine chromium] [--key ArrowRight] [--steps 11] [--theme dark] [--frames]
 */
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
const args = process.argv.slice(2), option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const base = option('--base', 'http://127.0.0.1:3312'), out = option('--out', '/tmp'), steps = Number(option('--steps', '11')), key = option('--key', 'ArrowRight'), engine = option('--engine', 'chromium')
const query = option('--at', 'book=the-prince&chapter=3'), scale = Number(option('--scale', '1'))
fs.mkdirSync(out, { recursive: true })
const browser = await { chromium, webkit }[engine].launch()
await Promise.all(option('--turn', 'soft').split(',').map(async turn => {
  const page = await browser.newPage({ viewport: { width: 1470, height: 830 }, deviceScaleFactor: scale })
  page.on('pageerror', error => console.log(turn, 'page error', error.message))
  await page.addInitScript(([turn, theme]) => {
    localStorage.setItem('tinct:new-reader', '1'); localStorage.setItem('tinct:turn-lab', turn)
    if (theme) localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, darkMode: theme === 'dark' }))
    window.__turn = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...a) { const made = animate.apply(this, a); if (window.__hold && this.closest?.('.nr-leaf-layer')) { made.pause(); window.__turn.push(made) } return made }
  }, [turn, option('--theme', '')])
  await page.goto(`${base}/reader?${query}&newReader=1&sharedReader=1&noswitch=1`)
  await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-settled="true"]', { timeout: 60000 })
  await page.waitForSelector('[data-nr-plate="ready"]', { timeout: 30000 })
  await page.waitForTimeout(1500)
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1600)
  await page.evaluate(() => { window.__hold = true })
  await page.keyboard.press(key)
  await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 10000 })
  await page.waitForTimeout(250)
  const names = []
  for (let k = 0; k <= steps; k++) {
    await page.evaluate(share => new Promise(done => { for (const a of window.__turn) a.currentTime = share * a.effect.getTiming().duration; requestAnimationFrame(() => requestAnimationFrame(done)) }), Math.min(.9999, k / steps))
    const file = path.join(out, `${engine}-${turn}-${key}-${String(k).padStart(3, '0')}.png`)
    await page.screenshot({ path: file }); names.push(file)
  }
  if (!args.includes('--frames')) {
    const sheet = await browser.newPage({ viewport: { width: 1840, height: 100 } })
    await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:#111">${names.map(f => `<img style="width:100%" src="data:image/png;base64,${fs.readFileSync(f, 'base64')}">`).join('')}`)
    await sheet.screenshot({ path: path.join(out, `${engine}-${turn}-${key}-sheet.png`), fullPage: true })
    for (const f of names) fs.unlinkSync(f)
  }
  console.log(turn, 'done')
}))
await browser.close()
