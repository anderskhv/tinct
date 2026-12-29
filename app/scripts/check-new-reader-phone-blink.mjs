#!/usr/bin/env node
/**
 * The phone's page turn never blinks (Anders, 24 Dec 2026, a recording from his iPhone: "page turns are not looking
 * great on mobile, its blinking"). Frame by frame, the first two frames of every turn drew the two sliding pages and
 * the top bar in a flat, brighter paper: Safari paints a new layer's large CSS background image only after decoding it
 * again. And a turn into the next chapter did not slide at all: the held page gave way in one frame.
 *
 * The test browsers decode in step with the paint, so they cannot show the flash. What is checked is what makes it
 * impossible, and that the drawn paper is the page's own:
 *   1. nothing in the slide layer has a CSS image on its paper: both sheets carry their paper as a painted canvas, on
 *      the first turn as on later ones, within a chapter and into the next and the last;
 *   2. over the whole window, bar and foot included (the fold's shade used to jump across them in one frame),
 *      the slide's first frame is the page before it and its last frame the page after it, texture included (mean
 *      difference under one level, 1.25 at the landing: Linux draws the paper's grain half a level further from the
 *      canvas than a Mac on every turn, up to 1.003, and flat paper, the fault itself, scores 1.5 to 2.5; at most .1 % of pixels off by more than 48, a letter's antialiasing);
 *   3. a turn into another chapter slides, forward and back, as a turn within one does; a jump by link does not;
 *   4. the top bar has a layer of its own before the turn.
 * In the Paper and White themes. Built dist on 127.0.0.1; other hosts stubbed; headless.
 *
 *   node scripts/check-new-reader-phone-blink.mjs [--out dir]     (READER_ENGINES=webkit,chromium)
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
import { softCheck } from './lib/reportOnly.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const at = process.argv.indexOf('--out'), OUT = at > 0 ? path.resolve(process.argv[at + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

async function run(engine, theme) {
  const browser = await playwright[engine].launch({ headless: true })
  const name = `${engine}, ${theme}`
  try {
    const context = await readerContext(browser, origin, { phone: true, viewport: { width: 393, height: 660 }, init: { handoff: handoffAt('the-manual', 13, 1), local: { 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: false }) } } })
    await context.addInitScript(() => {
      const animate = Element.prototype.animate
      window.__held = []; window.__hold = false
      Element.prototype.animate = function (...args) {
        const animation = animate.apply(this, args)
        if (window.__hold && this.closest('.nr-slide-layer')) { animation.pause(); window.__held.push(animation) }
        return animation
      }
    })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForFunction(() => document.querySelector('.lab[data-nr-settled="true"]'), null, { timeout: 30000 })
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
    // The edges of the whole window: the bar's and the foot's words change at the turn, their paper must not.
    const words = await page.evaluate(() => { const r = document.querySelector('.lab-page-wrap[data-nr-surface]').getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })
    const clip = { x: 0, y: 0, width: 393, height: 660 }
    const shot = async label => { const buffer = await page.screenshot({ clip }); if (OUT) fs.writeFileSync(path.join(OUT, `${engine}-${theme}-${label}.png`), buffer); return buffer }
    const differ = (a, b) => page.evaluate(async ([a, b, top, bottom]) => {
      const pixels = await Promise.all([a, b].map(async data => { const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode(); const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d'); x.drawImage(image, 0, 0); return x.getImageData(0, 0, c.width, c.height).data }))
      let sum = 0, off = 0, n = 0; const width = innerWidth * devicePixelRatio, k = devicePixelRatio
      for (let i = 0; i < pixels[0].length; i += 4) { const x = (i / 4 % width) / k, y = Math.floor(i / 4 / width) / k
        // The bar and the foot: only the 20 px at each edge, where the fold's shade lies and no word does.
        if ((y < top || y > bottom) && x > 20 && x < innerWidth - 20) continue
        n++
        // Both measures are taken on five device pixels side by side averaged: a letter may land up to a pixel to the side
        // when the page is painted again (Chromium rounds each glyph), which nobody sees. A line or a shade that moved up
        // or down, or went missing, and paper of another brightness, still count.
        let wide = 0
        for (let c = 0; c < 3; c++) {
          let run = 0; for (let k = -8; k <= 8; k += 4) run += (pixels[0][i + c + k] ?? 0) - (pixels[1][i + c + k] ?? 0)
          wide = Math.max(wide, Math.abs(run / 5))
        }
        sum += wide; if (wide > 48) off++ }
      return { mean: +(sum / n).toFixed(3), off: +(off / n * 100).toFixed(3) }
    }, [a.toString('base64'), b.toString('base64'), words.top, words.bottom])
    const chapter = () => page.evaluate(() => document.querySelector('[data-testid="nr-text"]')?.closest('[data-chapter]')?.getAttribute('data-chapter') ?? document.querySelector('.nr-header-line')?.textContent)
    ok(`${name}: the top bar has its own layer before any turn`, await page.evaluate(() => getComputedStyle(document.querySelector('.nr-header')).willChange === 'transform'))
    // 13 has two pages, 14 two: within, across, within, across, back across, back within.
    for (const [index, key] of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft'].entries()) {
      const before = await shot(`${index}-before`), from = await chapter()
      await page.evaluate(() => { window.__hold = true; window.__held = [] })
      await page.keyboard.press(key)
      const slid = await page.waitForFunction(() => window.__held.length >= 2, null, { timeout: 5000 }).then(() => true, () => false)
      if (!slid) { ok(`${name}, turn ${index + 1} (${key}, from ${from}): the page slides`, false); await page.evaluate(() => { window.__hold = false }); await page.waitForTimeout(500); continue }
      const sheets = await page.evaluate(() => {
        for (const animation of window.__held) animation.currentTime = 0
        const layer = (document.querySelector('.nr-slide-layer.is-lifted') ?? document.querySelector('.nr-slide-layer'))
        return [...layer.querySelectorAll(':scope > .nr-slide-page')].map(sheet => {
          const canvas = sheet.querySelector(':scope > canvas'), box = sheet.getBoundingClientRect(), paper = canvas?.getBoundingClientRect()
          const px = canvas?.getContext('2d').getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data
          return { drawn: !!px && px[3] === 255, covers: !!paper && Math.abs(paper.width - box.width) < 1 && Math.abs(paper.height - box.height) < 1,
            images: [sheet, ...sheet.querySelectorAll('div')].filter(el => /url\(/.test(getComputedStyle(el).backgroundImage) && el.getBoundingClientRect().width > 200).length }
        })
      })
      const first = await differ(before, await shot(`${index}-first`))
      await page.evaluate(() => { for (const animation of window.__held) animation.currentTime = 319.9 })
      const end = await shot(`${index}-last`)
      await page.evaluate(() => { window.__hold = false; for (const animation of window.__held) animation.finish() })
      await page.waitForTimeout(350)
      const last = await differ(end, await shot(`${index}-after`)), to = await chapter()
      const label = `${name}, turn ${index + 1} (${from} → ${to})`
      ok(`${label}: both sheets carry drawn paper, no image to decode`, sheets.length === 2 && sheets.every(s => s.drawn && s.covers && !s.images), sheets)
      // Lines that moved or went missing (pixels off by more than 48) and a visible flash (flat paper scores 1.5 to 2.5,
      // header above) still fail. A shade or grain that misses its limit by less than that only reports (Anders, 29 Dec
      // 2026; DECISIONS.md).
      ok(`${label}: the slide starts on the page that was there and ends on the page that stays, no line moved or missing, no flash`, first.off < .1 && last.off < .1 && first.mean < 1.5 && last.mean < 1.5, { first, last })
      softCheck(first.mean < 1 && last.mean < 1.25, `Phone blink ${label}: the paper's shade and grain match at the start (under 1) and the end (under 1.25) of the slide`, { first, last })
    }
    ok(`${name}: no page errors`, !errors.length, errors)
    await context.close()
  } catch (error) { ok(`${name}: ran`, false, String(error).slice(0, 300)) }
  await browser.close()
}
await Promise.all((process.env.READER_ENGINES || 'webkit,chromium').split(',').flatMap(engine => ['book', 'light'].map(theme => run(engine, theme))))
close()
console.log(`${results.filter(Boolean).length} of ${results.length}`)
process.exit(results.every(Boolean) ? 0 : 1)
