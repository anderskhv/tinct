#!/usr/bin/env node
/**
 * The phone's page turn (MOTION.md M-07) shows the page complete and still: owner, 10 Dec 2026, on a real iPhone: "on
 * page turns on mobile the last line disappears after a micro sec or 5.. it shouldn't - and the text seems to jump a
 * bit".
 *
 * The slide lays two copies of the page over it (newReader/audio/NrPageSlide.tsx): the old page, which slides away,
 * and the new one, which slides in. Its first frame must be the page that was there and its last frame the page that
 * stays, pixel for pixel; and once it is over, the page must stand still, its last line in place. The copies were laid
 * out apart from the page's own rules, so the text stood 2.4 px lower in them and their column clipped differently:
 * the text jumped when the slide began and when it ended, and the last line could go missing.
 *
 * On the state page server (scripts/reader-states/serve.mjs), fixture F024 (Moby-Dick, chapter 1, phone, Book), in
 * Chromium with the iPhone's viewport and touch at 390 × 844 and at 390 × 664 (Safari's toolbars), and in WebKit too
 * when TINCT_PHONE_WEBKIT=1. For each of four turns forward and one back, the slide is held (its Web Animations
 * paused) and shown at its first and its last frame:
 *   1. the slide's first frame is the page before the turn (page area, at most 0.05 % of pixels off by more than 48
 *      levels, which forgives a glyph's antialiasing and nothing that moved);
 *   2. its last frame is the page after the turn, the same way;
 *   3. its incoming copy's words stand exactly where the page's own words stand (every word, within 0.5 px), its last
 *      line included, and no box of the copy clips its last line;
 *   4. after the slide, the page is the same picture frame after frame for half a second (taken at 1, 2, 6 and 30
 *      frames), and the page's last line stands where it stood and is painted (not hidden, not clipped).
 *
 *   node scripts/check-new-reader-phone-turn.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/phone-turn]
 *
 * Exit 1 on any failed check.
 */
import fs from 'node:fs'
import path from 'node:path'

const playwright = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test')
const { chromium, webkit } = playwright.chromium ? playwright : playwright.default
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader|library)$/, '')
const OUT = option('--out', 'artifacts/new-reader/phone-turn')
fs.mkdirSync(OUT, { recursive: true })
const STATE = 'F024'
const MOVED_LEVEL = 48
const MOVED_SHARE = 0.0005
const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }

const engines = [['chromium', chromium]]
if (process.env.TINCT_PHONE_WEBKIT === '1') engines.push(['webkit', webkit])

/** Share of pixels whose largest channel differs by more than MOVED_LEVEL, and the rows (CSS px) where they lie. */
async function differ(browser, a, b) {
  const blank = await browser.newPage()
  try {
    return await blank.evaluate(async ([a, b, level]) => {
      const load = src => new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = src })
      const [ia, ib] = await Promise.all([load(a), load(b)])
      if (ia.width !== ib.width || ia.height !== ib.height) return { share: 1, rows: 'sizes differ' }
      const pixels = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data }
      const pa = pixels(ia), pb = pixels(ib)
      let n = 0, first = -1, last = -1
      for (let i = 0; i < pa.length; i += 4) {
        if (Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])) <= level) continue
        n++
        const row = Math.floor(i / 4 / ia.width)
        if (first < 0) first = row
        last = row
      }
      return { share: n / (pa.length / 4), rows: n ? `${first}–${last} (device px)` : '' }
    }, [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`, MOVED_LEVEL])
  } finally { await blank.close() }
}

/** In the page: the words of the real page and of the slide's incoming copy, and what clips the copy's last line. */
function readWords() {
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
  const real = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
  const pages = document.querySelectorAll('.nr-slide-layer .nr-slide-page')
  const incoming = pages[1] || null
  const words = root => root ? [...root.querySelectorAll('.lab-hearing-line > span, .lab-hearing-line .lab-hearing-word')]
    .map(word => ({ word, box: word.getBoundingClientRect() })).filter(item => item.box.height > 0) : []
  const realWords = words(real)
  const copyWords = words(incoming)
  // The copy is moved by its page's transform: take its words back to where the copy stands at rest.
  const shift = incoming ? new DOMMatrixReadOnly(getComputedStyle(incoming).transform).m41 : 0
  const article = real?.querySelector('article') || real
  const bottom = article ? article.getBoundingClientRect().bottom : Infinity
  const visible = realWords.filter(item => item.box.bottom <= bottom + 1)
  const lastY = visible.length ? Math.max(...visible.map(item => item.box.top)) : null
  const lastLine = visible.filter(item => Math.abs(item.box.top - lastY) < 2)
  // Every box between the copy's last word and the slide page that clips (overflow other than visible, a clip-path).
  const clippedBy = []
  const copyLast = copyWords[copyWords.length - 1]
  if (copyLast) {
    const box = copyLast.box
    for (let node = copyLast.word.parentElement; node && node !== incoming; node = node.parentElement) {
      const style = getComputedStyle(node)
      const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible' || style.clipPath !== 'none'
      if (!clips) continue
      const r = node.getBoundingClientRect()
      if (box.bottom > r.bottom + 0.5 || box.top < r.top - 0.5) clippedBy.push(`${node.tagName.toLowerCase()}.${String(node.className).split(' ')[0]} (${Math.round(r.top)}–${Math.round(r.bottom)})`)
    }
  }
  return {
    real: realWords.map(item => [item.word.textContent, +item.box.left.toFixed(2), +item.box.top.toFixed(2)]),
    copy: copyWords.map(item => [item.word.textContent, +(item.box.left - shift).toFixed(2), +item.box.top.toFixed(2)]),
    last: lastLine.map(item => item.word.textContent).join(' '),
    lastPainted: lastLine.length > 0 && lastLine.every(item => {
      const style = getComputedStyle(item.word)
      return style.visibility !== 'hidden' && Number(style.opacity) > 0
    }),
    clippedBy,
  }
}

for (const [engineName, engine] of engines) {
  for (const height of [844, 664]) {
    const label = `${engineName} 390×${height}`
    let browser
    try { browser = await engine.launch({ headless: true }) } catch (error) { check(`${label}: browser starts`, false, String(error).slice(0, 200)); continue }
    const context = await browser.newContext({
      viewport: { width: 390, height }, deviceScaleFactor: 2, hasTouch: true, ...(engineName === 'chromium' ? { isMobile: true } : {}),
      serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC',
    })
    // The slide's animations are held where a check asks, so its first and last frames can be taken.
    await context.addInitScript(() => {
      const animate = Element.prototype.animate
      window.__turnHold = false
      window.__turnHeld = []
      Element.prototype.animate = function (...rest) {
        const animation = animate.apply(this, rest)
        try { if (window.__turnHold && this.closest?.('.nr-slide-layer')) { animation.pause(); window.__turnHeld.push(animation) } } catch { /* runs as made */ }
        return animation
      }
    })
    const page = await context.newPage()
    try {
      await page.goto(`${BASE}/reader?state=${STATE}`, { waitUntil: 'load' })
      await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 90000 })
      await page.waitForFunction(() => { const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]'); return wrap && !wrap.classList.contains('is-resolving') && wrap.querySelectorAll('[data-testid="lab-word"]').length > 20 }, null, { timeout: 90000 })
      await page.waitForTimeout(engineName === 'webkit' ? 6000 : 3000)
      const area = await page.evaluate(() => { const r = document.querySelector('.lab-page-wrap[data-nr-surface]').getBoundingClientRect(); return { x: 0, y: Math.round(r.top), width: innerWidth, height: Math.round(r.height) } })
      const shot = () => page.screenshot({ clip: area })
      const frames = (count = 1) => page.evaluate(count => new Promise(resolve => { let left = count + 1; const step = () => (--left ? requestAnimationFrame(step) : resolve()); requestAnimationFrame(step) }), count)
      for (const [turn, direction] of [[1, 'next'], [2, 'next'], [3, 'next'], [4, 'next'], [5, 'previous']]) {
        const name = `${label}, turn ${turn} (${direction})`
        const before = await shot()
        await page.evaluate(() => { window.__turnHold = true; window.__turnHeld = [] })
        await page.touchscreen.tap(direction === 'next' ? 360 : 30, Math.round(height / 2))
        await page.waitForFunction(() => window.__turnHeld.length >= 2, null, { timeout: 10000 })
        await page.evaluate(() => { for (const animation of window.__turnHeld) animation.currentTime = 0 })
        await frames(2)
        const start = await shot()
        await page.evaluate(() => { for (const animation of window.__turnHeld) animation.currentTime = 320 })
        await frames(2)
        const end = await shot()
        const words = await page.evaluate(readWords)
        await page.evaluate(() => { window.__turnHold = false; for (const animation of window.__turnHeld) animation.finish(); window.__turnHeld = [] })
        await frames(1)
        const after = await shot()
        const lastBefore = await page.evaluate(readWords)
        const stills = []
        for (const wait of [1, 4, 24]) { await frames(wait); stills.push(await shot()) }
        const lastAfter = await page.evaluate(readWords)
        for (const [file, buffer] of Object.entries({ before, start, end, after })) fs.writeFileSync(path.join(OUT, `${engineName}-${height}-t${turn}-${file}.png`), buffer)

        const first = await differ(browser, before, start)
        check(`${name}: the slide's first frame is the page that was there`, first.share <= MOVED_SHARE, `${(first.share * 100).toFixed(3)} % of pixels off ${first.rows}`)
        const last = await differ(browser, end, after)
        check(`${name}: the slide's last frame is the page that stays`, last.share <= MOVED_SHARE, `${(last.share * 100).toFixed(3)} % of pixels off ${last.rows}`)
        const offsets = words.copy.length === words.real.length ? words.copy.map((word, i) => Math.max(Math.abs(word[1] - words.real[i][1]), Math.abs(word[2] - words.real[i][2]))) : null
        const worst = offsets ? Math.max(0, ...offsets) : null
        check(`${name}: every word of the incoming copy stands where the page's own word stands, the last line included`,
          worst != null && worst <= 0.5 && words.clippedBy.length === 0,
          worst == null ? `${words.copy.length} words in the copy, ${words.real.length} on the page` : `largest offset ${worst.toFixed(2)} px${words.clippedBy.length ? `; last line clipped by ${words.clippedBy.join(', ')}` : ''}`)
        let still = 0
        for (const picture of stills) still = Math.max(still, (await differ(browser, after, picture)).share)
        const steady = JSON.stringify(lastBefore.real) === JSON.stringify(lastAfter.real)
        check(`${name}: after the slide the page stands still for half a second, its last line ("${lastAfter.last.slice(-40)}") painted where it stood`,
          still <= MOVED_SHARE && steady && lastAfter.lastPainted && !!lastAfter.last && lastAfter.last === lastBefore.last,
          `${(still * 100).toFixed(3)} % of pixels changed; words ${steady ? 'still' : 'moved'}; last line ${lastAfter.lastPainted ? 'painted' : 'not painted'}`)
        await page.waitForTimeout(300)
      }
      // The top bar after the turns (owner ruling 10 Dec 2026: "same color as the reader itself and grey out after first
      // page turn"): production's phone bar, mirrored. Then a press on the quiet bar brings it back and opens nothing.
      await page.waitForTimeout(300)
      const bar = () => page.evaluate(() => {
        const header = document.querySelector('[data-testid="nr-header"]')
        const root = document.querySelector('[data-testid="lab-root"]')
        const style = getComputedStyle(header)
        const line = header.querySelector('.nr-header-line'), icons = header.querySelector('.nr-header-icons'), pill = header.querySelector('.nr-header-pill')
        const box = header.getBoundingClientRect()
        return { quiet: header.dataset.quiet, bar: style.backgroundColor, page: getComputedStyle(root).backgroundColor, shadow: style.boxShadow,
          line: Number(getComputedStyle(line).opacity), icons: getComputedStyle(icons).visibility, pill: getComputedStyle(pill).backgroundColor,
          open: document.documentElement.getAttribute('data-nr-open'), centre: { x: box.left + box.width / 2, y: box.bottom - 21 } }
      })
      const quiet = await bar()
      check(`${label}: after a page turn the bar is the page's own colour, greyed (title and chapter .58), its pill bare and ▶ and t gone`,
        quiet.quiet === 'true' && quiet.bar === quiet.page && quiet.shadow === 'none' && Math.abs(quiet.line - 0.58) < 0.01 && quiet.icons === 'hidden' && quiet.pill === 'rgba(0, 0, 0, 0)',
        JSON.stringify(quiet))
      await page.touchscreen.tap(Math.round(quiet.centre.x), Math.round(quiet.centre.y))
      await page.waitForTimeout(400)
      const lit = await bar()
      check(`${label}: a press on the quiet bar brings it back lit and opens nothing`,
        lit.quiet === 'false' && lit.bar === lit.page && lit.line === 1 && lit.icons === 'visible' && !lit.open, JSON.stringify(lit))
    } catch (error) {
      check(`${label}: ran`, false, String(error).slice(0, 300))
    }
    await browser.close()
  }
}

const failed = results.filter(result => !result.ok).length
console.log(`${results.length - failed} of ${results.length}`)
process.exit(failed ? 1 : 0)
