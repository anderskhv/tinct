// F4 timing probe: open Moby-Dick 42 on the spread, turn back, record folios over time. CPU throttled.
// usage (from app/): node f4probe.mjs <dist> <throttle> <runs>
const APP = process.cwd()
const { chromium } = await import(APP + '/node_modules/@playwright/test/index.mjs')
const { handoffAt, readerContext, readerReady, serveDist } = await import(APP + '/scripts/lib/newReaderDist.mjs')
const dist = process.argv[2], rate = Number(process.argv[3] || 4), runs = Number(process.argv[4] || 3)
const { origin, close } = await serveDist(dist)
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const spread = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const number = text => text == null ? null : Number(text.replace(/,/g, ''))
  return [Number(root?.dataset.chapter), number(document.querySelector('[data-testid="nr-folio-left"]')?.textContent ?? null),
    /(\d+)%/.exec(document.querySelector('[data-testid="nr-progress"]')?.textContent ?? '')?.[1] ?? null].join('/')
})
for (let r = 0; r < runs; r++) {
  const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: { handoff: handoffAt('moby-dick', 42, 0, 0, 'original-en') } })
  const page = await context.newPage()
  const t00 = Date.now(); page.on('console', m => { if (m.text().startsWith('F4DIAG')) console.log(`  [${Date.now() - t00}] ${m.text()}`) })
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1800)
  const start = await spread(page)
  const t0 = Date.now(); if (process.env.EXACT) { await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(2600); console.log(`run ${r} rate ${rate} start ${start} end ${await spread(page)}`); await context.close(); continue }
  await page.keyboard.press("ArrowLeft")
  const seen = []
  let last = ''
  while (Date.now() - t0 < 6000) {
    const s = await spread(page)
    if (s !== last) { seen.push(`${Date.now() - t0}ms ${s}`); last = s }
    await page.waitForTimeout(50)
  }
  console.log(`run ${r} start ${start} :: ${seen.join(' | ')}`)
  await context.close()
}
await browser.close(); await close()
