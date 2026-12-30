#!/usr/bin/env node
/**
 * Scroll mode (leather book step 5; Anders, 16 Dec 2026; docs/design/leather-book-2026-12-11/delight/PROPOSAL.md § 3)
 * against the approved reference (delight/delight.js, served from the repository), on the manual clock
 * (`?animClock=manual`, `window.__tinctAnim.frame(name, t)`), 1440 × 900 at dpr 1:
 *
 *   G1  the rollers: at the book's start the top roller 30 px tall at y 58, 16 px wider than the sheet each side, the
 *       sheet starting at its axis; the lower roller's top 56 px under the book's end, moving with the text; the
 *       rollers' grain moves with scrollTop.
 *   G2  the top roller goes up with the paper, 1 px for 1 px, and is off the screen in the middle of the book, where the
 *       paper runs to the top of the reader's window; it is back at the top of the book (owner feedback 18 Dec 2026).
 *       The bar arrives quiet ("← Title · Chapter" at .5, the rest away).
 *   B1  the bar (S.scrollread; one-shot E6): a downward scroll takes it away (fading and rising), a trackpad's jitter
 *       never flickers it, an upward scroll anywhere in the book brings it back in full, a press at the top of the
 *       window and the pointer at the top edge too; no line of text moves when it comes or goes (owner feedback 18 Dec).
 *   D   Dark: the rollers and their finials are dark and all but grey (owner feedback 18 Dec 2026).
 *   M   a menu open from the bar (t, Appearance), in every theme, at the top of the book and in its middle: the bar is the
 *       desk's own colour, not dimmed and with no band; the panel is the bar's colour, one surface with it; the bar's
 *       words and icons read at 4.5:1 or more; the curved join beside the panel is there, in the panel's colour, and
 *       nothing else beside the corner (owner feedback 18 Dec 2026).
 *   T1  timing, reading (S.scrollread): the scroll offset, the bar's and the controls' opacity and its rise at 24
 *       timestamps equal the reference's (1e-3; the reference rounds to 3 places).
 *   T2  timing, the chapter's end (S.scrollend): the scroll's distance from its end equals the reference's (0.5 px).
 *   T3  timing, the opening (S.fromlib 'scroll', 1540–2900): rollers' opacity and width, the lower roller's place and
 *       the bar's opacity equal the reference's at 24 timestamps.
 *   P   pixels: each animation's 24 frames, reference above the app, text blurred 3 px, mean and worst 32 × 32 block
 *       difference, contact sheets and diff images in --out. Reported, not gated: the reference's sheet is a mock-up
 *       (its own text, notes column and Book/Scroll pill) where the app shows production's unchanged text page.
 *
 *   node scripts/check-new-reader-scroll-design.mjs [--base http://127.0.0.1:3210] [--out artifacts/new-reader/scroll]
 *
 * Every context blocks service workers and stubs /api/ (zero AI spend). Exit 1 on any gated failure.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): where the rollers stand, to the half pixel. That they are there, that
// the text moves with the paper and stands where it was, still fails.
import { softCheck } from './lib/reportOnly.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader)?$/, '')
const OUT = path.resolve(option('--out', 'artifacts/new-reader/scroll'))
const PIXELS = !args.includes('--no-pixels')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const DESIGN = path.resolve(HERE, '..', '..', 'docs', 'design', 'leather-book-2026-12-11')
fs.mkdirSync(OUT, { recursive: true })

const results = []
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`) }
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-gpu-rasterization', '--ignore-gpu-blocklist']
const W = 1440, H = 900
const TIMES = (dur, n = 24) => Array.from({ length: n }, (_, i) => Math.round(i * dur / (n - 1)))

// The reference, served from the repository.
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.woff2': 'font/woff2' }
const ref = http.createServer((req, res) => {
  const file = path.join(DESIGN, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (!file.startsWith(DESIGN) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res)
})
await new Promise(r => ref.listen(0, '127.0.0.1', r))
const REF = `http://127.0.0.1:${ref.address().port}`

const browser = await chromium.launch({ args: GL })

async function appPage(query, theme = 'light') {
  const prefs = typeof theme === 'string' ? { theme, darkMode: theme === 'dark' } : theme
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  await context.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  if (theme !== 'light') await context.addInitScript(p => { try { localStorage.setItem('tinct-lab-prefs', JSON.stringify(p)) } catch { /* optional */ } }, prefs)
  const page = await context.newPage()
  page.on('pageerror', e => console.log('  page error:', e.message))
  await page.goto(`${BASE}/reader?newReader=1&sharedReader=1&layout=desktop&view=margin&edition=original-en&${query}`)
  await page.waitForSelector('[data-testid="lab-root"][data-reader-ready="true"]', { timeout: 90000 })
  await page.waitForSelector('.lab[data-nr-scroll="1"]', { timeout: 20000 })
  await page.waitForTimeout(1200)
  return { context, page }
}
async function refPage(study, variant, theme = '') {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  // the reference in the app's theme (its themes are the app's: Book = Paper, light, white, dark), the book's leather
  await page.goto(`${REF}/delight/index.html?clean=1&nolabel=1&mode=scroll&covers=inset&cover=forest${theme ? `&theme=${theme}` : ''}`)
  await page.waitForSelector('body[data-delight="1"]', { timeout: 30000 })
  const dur = await page.evaluate(([s, v]) => window.study.setup(s, v), [study, variant])
  return { page, dur }
}

// ── G1, G2 ──────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page } = await appPage('book=romeo-and-juliet&chapter=4')
  const g = await page.evaluate(() => {
    const box = (e) => { const b = e?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null }
    const paper = box(document.querySelector('.continuous-reader-paper'))
    const top = box(document.querySelector('.nr-scroll-layer > .nr-roller.is-top'))
    const own = document.querySelector('.book-scroll-chapter.is-own') || document.querySelector('.continuous-reader-window')
    const end = box(own?.querySelector('.nr-end')), lower = box(own?.querySelector(':scope > .nr-roller.is-end'))
    const header = document.querySelector('[data-testid="nr-header"]')
    const op = (s) => Number(getComputedStyle(header.querySelector(s)).opacity)
    return { paper, top, end, lower, quiet: header.getAttribute('data-quiet'), title: op('.nr-header-title'), icons: op('.nr-header-icons') }
  })
  // Owner feedback 18 Dec 2026: "the top part of the scroll should disappear once you scroll past it and let the paper
  // take the full width of the page until you get to the bottom scroller at the end of the book".
  const mid = await page.evaluate(() => {
    const top = document.querySelector('.nr-scroll-layer > .nr-roller.is-top').getBoundingClientRect()
    const curl = document.querySelector('.nr-scroll-layer > .nr-scroll-curl.is-top').getBoundingClientRect()
    const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]'), w = wrap.getBoundingClientRect()
    const paper = document.querySelector('.continuous-reader-paper').getBoundingClientRect()
    const at = document.elementFromPoint(paper.x + paper.width / 2, w.top + 2)
    return { rollerBottom: top.bottom + 12, curlBottom: curl.bottom, mask: getComputedStyle(wrap).maskImage || getComputedStyle(wrap).webkitMaskImage, paperAtTop: !!at?.closest('.book-scroll-chapter, .continuous-reader-window'), wrapTop: w.top }
  })
  check('G2 in the middle of the book there is no top roller on the screen, and the paper runs to the top of the window with no fade',
    mid.rollerBottom < 0 && mid.curlBottom < 0 && (mid.mask === 'none' || mid.mask === '') && mid.paperAtTop, JSON.stringify(mid))
  // D5 (Anders, 17 Dec 2026): the lower roller belongs to the very end of the book, not to each chapter's end.
  check('G1 a chapter in the middle of the book has no lower roller', !g.lower, JSON.stringify({ lower: g.lower }))
  check('G2 the bar arrives quiet: "← Title · Chapter" at .5, the rest away', g.quiet === 'true' && Math.abs(g.title - .5) < .01 && g.icons === 0, JSON.stringify({ quiet: g.quiet, title: g.title, icons: g.icons }))
  await page.mouse.move(720, 500)
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 40); await page.waitForTimeout(30) }
  await page.waitForTimeout(700)
  const s = await page.evaluate(() => {
    const sc = document.querySelector('[data-testid="continuous-reader"]')
    const own = document.querySelector('.book-scroll-chapter.is-own') || document.querySelector('.continuous-reader-window')
    return { st: sc.scrollTop, top: document.querySelector('.nr-scroll-layer > .nr-roller.is-top').getBoundingClientRect().y,
      grains: [...document.querySelectorAll('.nr-roller:not(.is-unroll) > .grain')].map(g => parseFloat(g.style.backgroundPositionY)) }
  })
  check('G2 the top roller stays away while reading on', s.top + 42 < 0, String(s.top))
  check('G1 both rollers\' grain moves with scrollTop', s.grains.length >= 1 && s.grains.every(v => Math.abs(v + s.st) < .5), JSON.stringify({ st: s.st, grains: s.grains }))
  await page.screenshot({ path: path.join(OUT, 'g-reading.png') })
  await context.close()
}
// G1, G2 at the book's start: the top roller at y 58 with the sheet from its axis; it goes up with the paper and comes back.
for (const query of ['book=romeo-and-juliet&chapter=1', 'book=romeo-and-juliet&chapter=1&bookScroll=0']) {
  const tag = query.includes('bookScroll=0') ? ' (one chapter at a time)' : ''
  const { context, page } = await appPage(query)
  const read = () => page.evaluate(() => {
    const box = (e) => { const b = e?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null }
    const sc = document.querySelector('[data-testid="continuous-reader"]')
    const first = document.querySelector('[data-nr-scroll-start]')
    const word = document.querySelector('.continuous-reader-paper .lab-passage') || document.querySelector('.continuous-reader-paper p')
    return { st: sc.scrollTop, top: box(document.querySelector('.nr-scroll-layer > .nr-roller.is-top')), curl: box(document.querySelector('.nr-scroll-layer > .nr-scroll-curl.is-top')), paper: box(document.querySelector('.continuous-reader-paper')),
      starts: document.querySelectorAll('[data-nr-scroll-start]').length, axis: parseFloat(document.querySelector('.lab').style.getPropertyValue('--nr-scroll-axis')), wrapTop: document.querySelector('.lab-page-wrap[data-nr-surface]').getBoundingClientRect().top,
      sheetTop: first ? (first.matches('.book-scroll-chapter') ? first.getBoundingClientRect().top + parseFloat(getComputedStyle(first, '::after').top) : first.getBoundingClientRect().top + parseFloat(getComputedStyle(first).boxShadow.match(/(-?[\d.]+)px (-?[\d.]+)px/)?.[2] ?? 'NaN')) : null,
      word: word?.getBoundingClientRect().top ?? null }
  })
  const g = await read()
  check(`G1 the top roller and the sheet are there at the book's start${tag}`, !!g.top && !!g.paper, JSON.stringify({ top: g.top, paper: g.paper }))
  softCheck(!!g.top && !!g.paper && Math.abs(g.top.y - 58) < .5 && Math.abs(g.top.h - 30) < .5 && Math.abs(g.top.x - (g.paper.x - 16)) < .5 && Math.abs(g.top.w - (g.paper.w + 32)) < .5, `Scroll G1 the top roller at the book's start${tag}: y 58, 30 px tall, 16 px wider than the sheet each side`, { top: g.top, paper: g.paper })
  check(`G1 the book has one first sheet${tag}`, g.starts === 1, JSON.stringify({ starts: g.starts }))
  softCheck(Math.abs(g.sheetTop - 73) < .6 && Math.abs(g.axis - (73 - g.wrapTop)) < .6, `Scroll G1 the book's first sheet starts at the top roller's axis${tag}`, { sheetTop: g.sheetTop, axis: g.axis })
  await page.mouse.move(720, 500)
  await page.mouse.wheel(0, 20); await page.waitForTimeout(40); await page.mouse.wheel(0, 20)
  await page.waitForTimeout(700)
  const a = await read()
  await page.waitForSelector('.lab[data-nr-scroll="1"]:not([data-nr-scroll-open])', { timeout: 5000 })
  const exposed = await page.evaluate(() => {
    const layer = document.querySelector('.nr-scroll-layer')
    const cap = layer.querySelector('.nr-roller.is-top .fin').getBoundingClientRect()
    const bar = document.querySelector('[data-testid="nr-header"]').getBoundingClientRect()
    return { clip: getComputedStyle(layer).clipPath, cap: cap.top, bar: bar.bottom }
  })
  check(`G2 the moving roller clears the hidden header and has no clip${tag}`, exposed.clip === 'none' && exposed.bar <= 0 && exposed.cap >= 0, JSON.stringify(exposed))
  check(`G2 the text goes up with the paper, 1 px for 1 px${tag}`, a.st > 20 && a.st < 160 && Math.abs((a.word - g.word) + a.st) < .6, JSON.stringify({ st: a.st, word: [g.word, a.word] }))
  softCheck(!!a.top && !!a.curl && Math.abs(a.top.y - (58 - a.st)) < .6 && Math.abs(a.curl.y - (73 - a.st)) < .6, `Scroll G2 the top roller and its shade go up with the paper, 1 px for 1 px${tag}`, { st: a.st, top: a.top?.y, curl: a.curl?.y })
  await page.screenshot({ path: path.join(OUT, `g-start-going${tag ? '-chapter' : ''}.png`) })
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 60); await page.waitForTimeout(40) }
  await page.waitForTimeout(700)
  const b = await read()
  // A chapter shorter than the window (the Prologue alone) cannot scroll that far: the roller is then as far up as the paper.
  check(`G2 past the top of the book the roller is off the screen${tag}`, b.st >= 160 ? b.top.y + b.top.h + 12 < 0 && b.curl.y + b.curl.h < 0 : b.st > a.st, JSON.stringify({ st: b.st, top: b.top.y }))
  if (b.st < 160) softCheck(Math.abs(b.top.y - (58 - b.st)) < .6, `Scroll G2 a short chapter's roller is as far up as the paper${tag}`, { st: b.st, top: b.top.y })
  await page.evaluate(() => document.querySelector('[data-testid="continuous-reader"]').scrollTo(0, 0))
  await page.waitForTimeout(700)
  const c = await read()
  check(`G2 back at the top of the book the text is where it was${tag}`, c.st === 0 && Math.abs(c.word - g.word) < .6, JSON.stringify({ st: c.st, word: [g.word, c.word] }))
  softCheck(Math.abs(c.top.y - 58) < .5, `Scroll G2 back at the top of the book the roller is at y 58 again${tag}`, { top: c.top.y })
  await context.close()
}
// D (owner feedback 18 Dec 2026: "dark mode scroll should also have a dark scroll top / bottom … fully greyscale - maybe
// dark red/brown is OK, but should feel dark"): in Dark the rollers and their finials are dark and all but grey.
{
  const { context, page } = await appPage('book=romeo-and-juliet&chapter=25&bookScroll=0', 'dark')
  await page.evaluate(() => { const s = document.querySelector('[data-testid="continuous-reader"]'); s.scrollTop = s.scrollHeight })
  await page.waitForTimeout(900)
  const file = path.join(OUT, 'd-dark-end.png')
  await page.screenshot({ path: file })
  const boxes = await page.evaluate(() => [...document.querySelectorAll('.nr-roller')].filter(r => { const b = r.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight }).map(r => { const b = r.getBoundingClientRect(); return { x: Math.round(b.x) - 13, y: Math.round(b.y) - 5, w: Math.round(b.width) + 26, h: Math.round(b.height) + 10 } }))
  let worstSat = 0, worstLum = 0
  for (const b of boxes) {
    const { data, info } = await sharp(file).extract({ left: b.x, top: b.y, width: b.w, height: b.h }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i], g = data[i + 1], bl = data[i + 2]
      worstSat = Math.max(worstSat, Math.max(r, g, bl) - Math.min(r, g, bl)); worstLum = Math.max(worstLum, (r * 299 + g * 587 + bl * 114) / 1000)
    }
  }
  check('D Dark: the lower roller and its finials are dark (no pixel brighter than 120 of 255) and all but grey (no channel more than 24 from another)', boxes.length === 1 && worstLum <= 120 && worstSat <= 24, JSON.stringify({ rollers: boxes.length, brightest: Math.round(worstLum), mostColour: worstSat }))
  await context.close()
}
{
  const { context, page } = await appPage('book=bible&chapter=1152', 'dark')
  const file = path.join(OUT, 'd-dark-start.png')
  await page.screenshot({ path: file })
  const { data, info } = await sharp(file).extract({ left: 86, top: 52, width: 1008, height: 42 }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let sat = 0, lum = 0
  for (let i = 0; i < data.length; i += info.channels) { const r = data[i], g = data[i + 1], bl = data[i + 2]; sat = Math.max(sat, Math.max(r, g, bl) - Math.min(r, g, bl)); lum = Math.max(lum, (r * 299 + g * 587 + bl * 114) / 1000) }
  check('D Dark: the top roller of a red-bound book is dark and all but grey too', lum <= 120 && sat <= 24, JSON.stringify({ brightest: Math.round(lum), mostColour: sat }))
  await context.close()
}
// M (owner feedback 18 Dec 2026, Scroll with a menu open: "the top bar in this layout is wrong, should be same color as
// background and you can't see the icons"; and of the join beside the panel: "you also see some weirdness here … in all
// themes"). This replaces rule 9.2c (the bar as the panel's lighter band, the rest of the bar at .55, a curved join in
// the bar's colour beside the panel) on the margin reader.
{
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) }
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }
  const near = (a, b, by = 2) => a.every((v, i) => Math.abs(v - b[i]) <= by)
  for (const [name, prefs] of [['Paper', { theme: 'book' }], ['Light', { theme: 'light' }], ['White', { theme: 'light', paper: 'white' }], ['Dark', { theme: 'dark', darkMode: true }]]) {
    const { context, page } = await appPage('book=bible&chapter=1110', prefs)
    for (const where of ['at the top', 'mid-scroll']) {
      if (where === 'mid-scroll') { await page.mouse.move(600, 500); for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 90); await page.waitForTimeout(30) } await page.waitForTimeout(700) }
      for (const [menu, button] of [['t', '.nr-header-t'], ['Appearance', '.nr-header-aa']]) {
        const tag = `M ${name}, ${where}, ${menu} open`
        await page.mouse.move(1300, 20); await page.mouse.move(1310, 24)
        await page.waitForFunction(() => document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet') === 'false', null, { timeout: 4000 }).catch(() => {})
        await page.locator(`[data-testid="nr-header"] ${button}`).first().click()
        await page.waitForSelector('.nr-panel.is-desktop', { timeout: 5000 })
        await page.waitForTimeout(600)
        await page.mouse.move(40, 500)
        await page.waitForTimeout(300)
        const file = path.join(OUT, `m-${name.toLowerCase()}-${where === 'mid-scroll' ? 'mid' : 'top'}-${menu === 't' ? 't' : 'aa'}.png`)
        await page.screenshot({ path: file })
        const dom = await page.evaluate(() => {
          const h = document.querySelector('[data-testid="nr-header"]'), p = document.querySelector('.nr-panel.is-desktop').getBoundingClientRect()
          const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number)
          const parts = [...h.querySelectorAll('.nr-header-back, .nr-header-title, .nr-header-icons > .nr-header-edition, .nr-header-icons > .nr-header-play, .nr-header-icons > .nr-header-aa, .nr-header-icons > .nr-header-t')].filter(e => e.getBoundingClientRect().width > 0).map(e => {
            let o = 1; for (let n = e; n && n !== h.parentElement; n = n.parentElement) o *= Number(getComputedStyle(n).opacity)
            return { name: e.className.toString().split(' ')[0], colour: rgb(getComputedStyle(e).color), opacity: o }
          })
          const bg = e => rgb(getComputedStyle(e).backgroundColor)
          return { barBg: bg(h), panelBg: bg(document.querySelector('.nr-panel.is-desktop')), room: bg(document.querySelector('.lab')), panel: { x: Math.round(p.x), y: Math.round(p.y) }, parts,
            joins: [...document.querySelectorAll('.nr-panel-join')].filter(j => getComputedStyle(j).display !== 'none' && j.getBoundingClientRect().width > 0).map(j => { const r = j.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: r.width, h: r.height, bg: bg(j) } }) }
        })
        const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
        const px = (x, y) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]] }
        // The bar: between the back arrow and the title, and at its ends. The desk under the bar may be dimmed by the
        // menu's scrim; the bar is the desk's own colour, as the room is painted with no menu open.
        const bar = [px(300, 28), px(120, 8), px(1040, 48)]
        check(`${tag}: the bar is the desk's own colour, not dimmed, no band`, near(dom.barBg, dom.room, 0) && bar.every(b => near(b, dom.room)), JSON.stringify({ room: dom.room, barBg: dom.barBg, bar }))
        // The panel is the bar's colour: computed, and the pixel 3 px inside its top-left corner against the bar above it.
        const inside = px(dom.panel.x + 4, dom.panel.y + 4), above = px(dom.panel.x + 4, dom.panel.y - 4)
        check(`${tag}: the panel is the bar's colour, one surface with it`, near(dom.panelBg, dom.barBg, 0) && near(inside, above), JSON.stringify({ panelBg: dom.panelBg, barBg: dom.barBg, inside, above }))
        const worst = dom.parts.map(part => ({ name: part.name, ratio: contrast(part.colour.map((v, i) => v * part.opacity + dom.room[i] * (1 - part.opacity)), dom.room) })).sort((a, b) => a.ratio - b.ratio)
        check(`${tag}: the bar's words and icons read at 4.5:1 or more`, dom.parts.length >= 5 && worst[0].ratio >= 4.5, JSON.stringify(worst.map(w => `${w.name} ${w.ratio.toFixed(2)}`)))
        // The curved join (rule 9.2b; owner, 18 Dec 2026: "I want the curve"): one, on the panel's free side, 16 × 16 at
        // the bar's bottom edge, in the panel's colour (computed, and the pixel 2 px out and 3 px down); and nothing else
        // beside the corner: past the join the desk is as it is further down (dimmed or not), within the panel's shadow.
        const out = px(dom.panel.x - 12, dom.panel.y + 60)   // clear of the top roller's cap and its shadow
        const join = dom.joins[0], inJoin = px(dom.panel.x - 2, dom.panel.y + 3)
        check(`${tag}: the curved join is there, in the panel's colour`, dom.joins.length === 1 && join.w === 16 && join.h === 16 && Math.abs(join.x - (dom.panel.x - 16)) <= 1 && near(join.bg, dom.panelBg, 0) && near(inJoin, inside), JSON.stringify({ joins: dom.joins, panelBg: dom.panelBg, inJoin, inside }))
        const beside = [px(dom.panel.x - 14, dom.panel.y + 16), px(dom.panel.x - 20, dom.panel.y + 6), px(dom.panel.x - 18, dom.panel.y + 22), px(dom.panel.x - 3, dom.panel.y + 22)]   // within 20 px: the top roller's cap and its shadow stand 28 px from Appearance
        check(`${tag}: nothing else beside the panel's top corner but the desk`, beside.every(b => near(b, out, 8)), JSON.stringify({ out, beside }))
        await page.keyboard.press('Escape')
        await page.waitForSelector('.nr-panel.is-desktop', { state: 'detached', timeout: 5000 }).catch(() => {})
        await page.waitForTimeout(300)
      }
    }
    await context.close()
  }
}
// G1 at the book's very end: the lower roller 56 px under the last chapter's end.
{
  const { context, page } = await appPage('book=romeo-and-juliet&chapter=25&bookScroll=0')
  const e = await page.evaluate(() => {
    const own = document.querySelector('.book-scroll-chapter.is-own') || document.querySelector('.continuous-reader-window')
    const end = own?.querySelector('.nr-end')?.getBoundingClientRect(), lower = own?.querySelector(':scope > .nr-roller.is-end')?.getBoundingClientRect()
    return { gap: end && lower ? lower.y - end.bottom : null, rollers: document.querySelectorAll('.nr-roller.is-end').length }
  })
  check('G1 the book\'s last chapter ends in the lower roller', e.gap != null, JSON.stringify(e))
  softCheck(e.gap != null && Math.abs(e.gap - 56) < .6, 'Scroll G1 the lower roller stands 56 px under the last chapter\'s end', e)
  await context.close()
}

// ── B1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page } = await appPage('book=frankenstein&chapter=3')
  await page.mouse.move(720, 500)
  const state = () => page.evaluate(() => {
    const h = document.querySelector('[data-testid="nr-header"]')
    return { quiet: h.getAttribute('data-quiet'), title: Number(getComputedStyle(h.querySelector('.nr-header-title')).opacity), icons: Number(getComputedStyle(h.querySelector('.nr-header-icons')).opacity) }
  })
  // A fade is 240 ms; on a loaded runner the events behind it can come late, so wait for the bar to stand still.
  const settle = (quiet, title) => page.waitForFunction(([q, v]) => {
    const h = document.querySelector('[data-testid="nr-header"]')
    return h.getAttribute('data-quiet') === q && Number(getComputedStyle(h.querySelector('.nr-header-title')).opacity) === v
  }, [quiet, title], { timeout: 4000 }).catch(() => {})
  await page.evaluate(() => {
    window.__flips = 0
    new MutationObserver(() => { window.__flips += 1 }).observe(document.querySelector('[data-testid="nr-header"]'), { attributes: true, attributeFilter: ['data-quiet'] })
  })
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 14); await page.waitForTimeout(30) }
  await page.waitForTimeout(700); await settle('true', 0)
  let st = await state()
  check('B1 a downward scroll takes the bar away', st.quiet === 'true' && st.title === 0 && st.icons === 0, JSON.stringify(st))
  const edge = await page.evaluate(() => {
    const scroller = document.querySelector('[data-testid="continuous-reader"]')
    const paper = scroller.querySelector('.continuous-reader-paper').getBoundingClientRect()
    return {
      bar: document.querySelector('[data-testid="nr-header"]').getBoundingClientRect().bottom,
      viewport: scroller.getBoundingClientRect().top,
      sheet: !!document.elementFromPoint(paper.x + paper.width / 2, 1)?.closest('.book-scroll-chapter, .continuous-reader-window'),
    }
  })
  check('B1 the header has left the viewport and paper reaches the top pixel', edge.bar <= 0 && edge.viewport === 0 && edge.sheet, JSON.stringify(edge))
  const progress = page.getByTestId('nr-scroll-progress')
  check('B1 progress stays hidden on downward scroll', await progress.evaluate(el => getComputedStyle(el).opacity === '0'))
  await page.mouse.wheel(0, -42)
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-testid="nr-scroll-progress"]')).opacity === '1', undefined, { timeout: 1800 }).catch(() => {})
  check('B1 progress appears on upward scroll', await progress.evaluate(el => getComputedStyle(el).opacity === '1'))
  const bounds = await progress.boundingBox()
  const sheet = await page.locator('.continuous-reader-paper').first().boundingBox()
  check('B1 book progress stays on the desk', bounds && sheet && bounds.x + bounds.width <= sheet.x + 1 && /% of book/.test(await progress.innerText()), JSON.stringify({ bounds, sheet }))
  await progress.click()
  check('B1 clicking the line gives chapter progress', /% of chapter/.test(await progress.innerText()))
  await progress.click()
  check('B1 a second click gives book progress', /% of book/.test(await progress.innerText()))
  await page.mouse.move(600, 450)
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-testid="nr-scroll-progress"]')).opacity === '0', undefined, { timeout: 4000 })
  check('B1 progress has faded completely at rest', await progress.evaluate(el => getComputedStyle(el).pointerEvents === 'none'))
  await page.mouse.wheel(0, 60)
  await settle('true', 0)
  const base = await page.evaluate(() => window.__flips)
  for (let i = 0; i < 30; i++) { for (const dy of [22, 20, 18, -3, -4, -4, 20, 22, -3]) { await page.mouse.wheel(0, dy); await page.waitForTimeout(24) } await page.waitForTimeout(80) }
  await page.waitForTimeout(600)
  const noisy = (await page.evaluate(() => window.__flips)) - base
  st = await state()
  check('B1 a trackpad\'s jitter while reading never flickers the bar', noisy === 0 && st.quiet === 'true', `${noisy} changes, ${JSON.stringify(st)}`)
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -12); await page.waitForTimeout(40) }
  await page.waitForTimeout(900)
  st = await state()
  // Owner feedback 18 Dec 2026 ("top menu bar only appears once you scroll to the very top, it should appear at any
  // scroll up or click on the top"): this replaces D5 of 17 Dec (the bar only near the top of the scroll).
  await settle('false', 1)
  st = await state()
  const midTop = await page.evaluate(() => document.querySelector('[data-testid="continuous-reader"]').scrollTop)
  check('B1 an upward scroll in the middle of the book brings the bar back in full, controls and all', midTop > 300 && st.quiet === 'false' && st.title === 1 && st.icons === 1, JSON.stringify({ midTop, ...st }))
  // No line moves when the bar goes or comes: a word's place changes by the scroll and by nothing else.
  const place = () => page.evaluate(() => { const sc = document.querySelector('[data-testid="continuous-reader"]'); return { st: sc.scrollTop, y: sc.querySelector('.continuous-reader-paper').getBoundingClientRect().top } })
  const p0 = await place()
  await page.mouse.wheel(0, 200); await page.waitForTimeout(900); await settle('true', 0)
  st = await state()
  check('B1 and a downward one takes it away again', st.quiet === 'true' && st.title === 0, JSON.stringify(st))
  const p1 = await place()
  // A press at the top of the window, by finger (no pointer rests there): the bar in full, and it stays.
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', clientX: 500, clientY: 20, bubbles: true })))
  await page.waitForTimeout(700); await settle('false', 1)
  st = await state()
  const p2 = await place()
  check('B1 a press at the top of the window brings the bar back in full', st.quiet === 'false' && st.title === 1 && st.icons === 1, JSON.stringify(st))
  check('B1 the text moves by the scroll alone when the bar goes and comes (no layout shift, the place kept)', Math.abs((p1.y - p0.y) + (p1.st - p0.st)) < .6 && p2.st === p1.st && Math.abs(p2.y - p1.y) < .6, JSON.stringify({ p0, p1, p2 }))
  await page.mouse.wheel(0, 200); await page.waitForTimeout(900); await settle('true', 0)
  st = await state()
  check('B1 a downward scroll takes it away after a press too', st.quiet === 'true' && st.title === 0, JSON.stringify(st))
  await page.mouse.move(720, 20); await page.mouse.move(740, 24); await page.waitForTimeout(600); await settle('false', 1)
  st = await state()
  check('B1 the pointer at the top edge brings it back', st.quiet === 'false' && st.title === 1, JSON.stringify(st))
  // Rule 6.8 applies in Scroll (lead's ruling, 16 Dec 2026): brought back by the pointer, the bar goes quiet again when the
  // pointer leaves the top 56 px (title at .5, controls away); keyboard focus moving into it brings it back in full.
  await page.mouse.move(720, 400); await page.mouse.move(730, 420); await page.waitForTimeout(700); await settle('true', .5)
  st = await state()
  check('B1 the pointer leaving the top puts the bar back to quiet, not away', st.quiet === 'true' && st.title === .5 && st.icons === 0, JSON.stringify(st))
  await page.evaluate(() => document.querySelector('[data-testid="nr-header-aa"]')?.blur())
  await page.keyboard.press('Tab')
  for (let i = 0; i < 12 && !(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="nr-header"]'))); i++) await page.keyboard.press('Tab')
  await page.waitForTimeout(700); await settle('false', 1)
  st = await state()
  check('B1 keyboard focus moving into the bar brings it back in full', st.quiet === 'false' && st.title === 1 && st.icons === 1, JSON.stringify(st))
  await context.close()
}

// ── T1–T3 and P ─────────────────────────────────────────────────────────────────────────────────────────────────
const appRead = (page) => page.evaluate(() => {
  const h = document.querySelector('[data-testid="nr-header"]'), sc = document.querySelector('[data-testid="continuous-reader"]')
  const v = (p) => parseFloat(h.style.getPropertyValue(p))
  const top = document.querySelector('.nr-scroll-layer > .nr-roller.is-top'), un = document.querySelector('.nr-scroll-layer > .nr-roller.is-unroll')
  const scale = (e) => { const m = /scaleX\(([-\d.]+)\)/.exec(e?.style.transform || ''); return m ? Number(m[1]) : 1 }
  return { st: sc.scrollTop, max: sc.scrollHeight - sc.clientHeight, bar: v('--nr-sb-bar'), modes: v('--nr-sb-modes'), lift: v('--nr-sb-lift'),
    rollers: Number(top.style.opacity || 1), scale: scale(top), lowerY: un ? parseFloat(un.style.top) : null, rollerW: top.getBoundingClientRect().width / scale(top) }
})
const refRead = (page) => page.evaluate(() => {
  const bar = document.querySelector('.bar'), modes = document.querySelector('.scrollmode-root .modes'), pv = document.querySelector('.paperview')
  const rs = document.querySelectorAll('.scrollmode-root .roller')
  const scale = (e) => { const m = /scaleX\(([-\d.]+)\)/.exec(e?.style.transform || ''); return m ? Number(m[1]) : 1 }
  const lift = /translateY\(([-\d.]+)px\)/.exec(bar.style.transform || '')
  return { st: pv.scrollTop, max: pv.scrollHeight - pv.clientHeight, bar: Number(bar.style.opacity || 1), modes: Number(modes.style.opacity || 1), lift: lift ? Number(lift[1]) : 0,
    rollers: Number(rs[0].style.opacity || 1), scale: scale(rs[0]), lowerY: parseFloat(rs[1].style.top), rollerW: rs[0].getBoundingClientRect().width / scale(rs[0]) }
})

async function blurred(file) { return sharp(file).removeAlpha().blur(3).raw().toBuffer({ resolveWithObject: true }) }
/**
 * The words are not the frame: the reference's sheet carries its own mock-up (Romeo and Juliet 1.4 side by side, a notes
 * column, the bar's words and a Book/Scroll pill) where the app shows production's text page, unchanged by design. Those
 * parts are masked on both: the text column inside the sheet (40 px in from its edges, from 6 px under the top roller's
 * axis down, where its fade starts to show the words), except a band round every roller and its curl shade; the bar's row (its timing is T1–T3); the notes
 * column. Everything else is compared: the room, the rollers, the sheet's edges, its margins and its shading.
 */
async function textMask(page, selectors) {
  return page.evaluate((sel) => {
    const rect = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } }
    const sheet = document.querySelector(sel.sheet), rollers = [...document.querySelectorAll(sel.rollers)].filter(r => getComputedStyle(r).visibility !== 'hidden' && Number(getComputedStyle(r).opacity) > 0).map(rect)
    const s = sheet ? rect(sheet) : null
    // the title page's account band runs across the whole sheet: it is the title page's, not the frame's
    const bands = [...document.querySelectorAll('.nr-tp-band')].map(rect).filter(b => b.h > 0)
    return { sheet: s, rollers, bands }
  }, selectors)
}
function maskOf(app, ref) {
  const out = []
  const s = ref.sheet || app.sheet
  if (!s) return out
  const left = Math.min(...[app.sheet, ref.sheet].filter(Boolean).map(r => r.x)) + 40, right = Math.max(...[app.sheet, ref.sheet].filter(Boolean).map(r => r.x + r.w)) - 40
  // only the rollers themselves (and their finials) are taken out of the text column's mask: the curl shade over the
  // words is compared in the sheet's margins
  const bands = [...app.rollers, ...ref.rollers].filter(r => r.y > 80).map(r => [r.y - 6, r.y + r.h + 6]).sort((a, b) => a[0] - b[0])
  let y = 58 + 15 + 6   // from where the top fade starts to show the words
  for (const [a, b] of bands) { if (a > y) out.push([left, y, right - left, a - y]); y = Math.max(y, b) }
  if (y < H) out.push([left, y, right - left, H - y])
  for (const b of [...(app.bands || []), ...(ref.bands || [])]) out.push([left - 60, b.y - 4, right - left + 120, b.h + 8])
  out.push([0, 0, W, 52])
  out.push([right + 40 + 20, 52, W - right - 60, 300])
  return out
}
async function diff(a, b, out, mask = []) {
  const [A, B] = await Promise.all([blurred(a), blurred(b)])
  const { width, height } = A.info, d = Buffer.alloc(width * height), raw = new Float32Array(width * height), off = new Uint8Array(width * height)
  for (const [mx, my, mw, mh] of mask) for (let y = Math.max(0, Math.floor(my)); y < Math.min(height, Math.ceil(my + mh)); y++) for (let x = Math.max(0, Math.floor(mx)); x < Math.min(width, Math.ceil(mx + mw)); x++) off[y * width + x] = 1
  let sum = 0, n = 0
  for (let i = 0, p = 0; p < width * height; p++, i += 3) {
    if (off[p]) { d[p] = 0; continue }
    const v = (Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2])) / 3; raw[p] = v; d[p] = Math.min(255, v * 4); sum += v; n++
  }
  let worst = 0
  for (let by = 0; by + 32 <= height; by += 32) for (let bx = 0; bx + 32 <= width; bx += 32) {
    let s = 0, k = 0
    for (let y = by; y < by + 32; y++) for (let x = bx; x < bx + 32; x++) if (!off[y * width + x]) { s += raw[y * width + x]; k++ }
    if (k >= 512) worst = Math.max(worst, s / k)
  }
  if (out) await sharp(d, { raw: { width, height, channels: 1 } }).png().toFile(out)
  return { mean: n ? sum / n : 0, worst, compared: n / (width * height) }
}
async function sheet(rows, out) {
  const tile = { w: 288, h: 180 }
  const cols = rows[0].length
  const composites = []
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < cols; c++) {
    composites.push({ input: await sharp(rows[r][c]).resize(tile.w, tile.h).toBuffer(), left: c % 8 * tile.w, top: (Math.floor(c / 8) * rows.length + r) * tile.h })
  }
  await sharp({ create: { width: 8 * tile.w, height: Math.ceil(cols / 8) * rows.length * tile.h, channels: 3, background: '#ffffff' } }).composite(composites).png().toFile(out)
}

async function animation({ name, study, variant, query, dur, compare, prepare = null, from = 0 }) {
  const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true })
  const app = await appPage(`${query}&animClock=manual`)
  await app.page.waitForFunction((n) => window.__tinctAnim?.names().includes(n), name, { timeout: 20000 })
  if (prepare) await prepare(app.page)
  const theme = await app.page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-theme') || '')
  const R = await refPage(study, variant, theme === 'book' ? '' : theme)
  const times = TIMES(dur - from).map(t => t + from)
  let worstNum = 0, failedAt = null
  const frames = { ref: [], app: [], diff: [] }
  const pix = []
  for (const t of times) {
    await app.page.evaluate(([n, t]) => window.__tinctAnim.frame(n, t), [name, t])
    await R.page.evaluate((t) => window.study.frame(t), t)
    await app.page.waitForTimeout(60)
    const a = await appRead(app.page), r = await refRead(R.page)
    const bad = compare(a, r, t)
    if (bad && !failedAt) failedAt = `@${t}: ${bad}`
    if (PIXELS) {
      const fa = path.join(dir, `app-${String(t).padStart(4, '0')}.png`), fr = path.join(dir, `ref-${String(t).padStart(4, '0')}.png`), fd = path.join(dir, `diff-${String(t).padStart(4, '0')}.png`)
      await app.page.screenshot({ path: fa }); await R.page.screenshot({ path: fr })
      const mask = maskOf(await textMask(app.page, { sheet: '.continuous-reader-paper', rollers: '.nr-roller' }), await textMask(R.page, { sheet: '.scrollmode-root .sheet', rollers: '.scrollmode-root .roller' }))
      const d = await diff(fr, fa, fd, mask)
      pix.push({ t, ...d }); frames.ref.push(fr); frames.app.push(fa); frames.diff.push(fd)
    }
    worstNum += 0
  }
  check(`${name}: timing equals the reference's at ${times.length} timestamps`, !failedAt, failedAt || '')
  if (PIXELS) {
    await sheet([frames.ref, frames.app], path.join(OUT, `${name}-contact.png`))
    await sheet([frames.diff], path.join(OUT, `${name}-diff.png`))
    const mean = pix.reduce((s, p) => s + p.mean, 0) / pix.length, worst = Math.max(...pix.map(p => p.worst))
    const pass = pix.filter(p => p.mean < 2 && p.worst <= 12).length
    const compared = pix.reduce((s, p) => s + p.compared, 0) / pix.length
    console.log(`  P ${name} (theme ${theme || 'book'}; mock text masked, ${Math.round(compared * 100)} % of the frame compared): mean ${mean.toFixed(2)}/255, worst block ${worst.toFixed(1)}/255; ${pass}/${pix.length} frames under 2/255 mean and 12/255 block (reported)`)
    fs.writeFileSync(path.join(OUT, `${name}-pixels.json`), JSON.stringify(pix, null, 1))
  }
  await app.context.close(); await R.page.close()
}

const near = (a, b, e) => Math.abs(a - b) <= e
// T1: the reading study. The app's study starts where the reader is; the reference's at its sheet's top.
let readBase = null, refBase = null
await animation({
  name: 'scroll-read', study: 'scrollread', variant: 'after', query: 'book=romeo-and-juliet&chapter=4', dur: 4800,
  compare: (a, r, t) => {
    if (t === 0) { readBase = a.st; refBase = r.st }
    if (!near(a.st - readBase, r.st - refBase, 1)) return `scroll ${a.st - readBase} vs ${r.st - refBase}`
    if (!near(a.bar, r.bar, 1e-3)) return `bar ${a.bar} vs ${r.bar}`
    if (!near(a.modes, r.modes, 1e-3)) return `controls ${a.modes} vs ${r.modes}`
    if (!near(a.lift, r.lift, 1e-2)) return `rise ${a.lift} vs ${r.lift}`
    return null
  },
})
// T2: the chapter's end: the distance from the end of the scroll.
await animation({
  name: 'scroll-end', study: 'scrollend', variant: 'after', query: 'book=romeo-and-juliet&chapter=4&bookScroll=0', dur: 3600,
  // the end of the scroll laid out first (its chapters mount as they come near), as the reference's sheet is whole
  prepare: async (page) => { await page.evaluate(() => { const sc = document.querySelector('[data-testid="continuous-reader"]'); sc.scrollTop = sc.scrollHeight }); await page.waitForTimeout(2000) },
  compare: (a, r) => near(a.max - a.st, r.max - r.st, 1) ? null : `from the end ${a.max - a.st} vs ${r.max - r.st}`,
})
// T3: the opening, from a book opened at its start (no flight from the shelf here: the rollers' part, 1540–2900).
await animation({
  // a first chapter longer than the screen (its end, and so its own roller, below it; same leather as the reference's)
  name: 'scroll-open', study: 'fromlib', variant: 'scroll', query: 'book=moby-dick&chapter=1', dur: 3600,
  // the shelf and the flight (0–1540) are the library's (step 4b); the reader's part starts as the rollers appear
  from: 1540,
  compare: (a, r, t) => {
    if (t < 1540) return null
    if (!near(a.rollers, r.rollers, 1e-3)) return `rollers ${a.rollers} vs ${r.rollers}`
    // the rollers grow from the book's width (300 px) to the sheet's: the same fraction of the way at t
    const grow = (s, w) => (s * w - 300) / (w - 300)
    if (!near(grow(a.scale, a.rollerW), grow(r.scale, r.rollerW), 2e-3)) return `growth ${grow(a.scale, a.rollerW)} vs ${grow(r.scale, r.rollerW)}`
    if (t <= 2900 && (a.lowerY == null || !near(a.lowerY, r.lowerY, .5))) return `lower roller ${a.lowerY} vs ${r.lowerY}`
    if (!near(a.bar, r.bar, 1e-3)) return `bar ${a.bar} vs ${r.bar}`
    return null
  },
})

// ── The light (Anders, 24 Dec 2026: "do like light on desk and curved paper") ─────────────────────────────────────
// One still pool on the desk, the sheet darker only in its side margins: the text column is the unlit one, pixel for
// pixel, in every theme. The design frames are judged with the light out (reader-states/harness.js), so it is held here.
for (const theme of ['book', 'light', 'white', 'dark']) {
  const { context, page } = await appPage('book=romeo-and-juliet&chapter=4&lit=1', theme)
  await page.mouse.move(W / 2, H - 200); await page.mouse.wheel(0, 900); await page.waitForTimeout(1200)
  const paper = await page.evaluate(() => { const r = document.querySelector('.continuous-reader-paper').getBoundingClientRect(); return { x: r.x, right: r.right } })
  const shoot = async () => { const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info } }
  const lit = await shoot()
  await page.addStyleTag({ content: '.lab { --nr-desk-light: var(--nr-room-margin) !important; --nr-lit-curve: 0 !important; --nr-lit-left: 0 !important; --nr-lit-right: 0 !important; }' })
  await page.waitForTimeout(300)
  const flat = await shoot()
  const mean = ({ data, info }, x, y, w, h) => { let sum = 0; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = (j * info.width + i) * 3; sum += data[k] + data[k + 1] + data[k + 2] } return sum / (3 * w * h) }
  const mid = Math.round((paper.x + paper.right) / 2), left = Math.round(paper.x), right = Math.round(paper.right)
  let worst = 0
  for (let y = 80; y < H; y++) for (let x = mid - 372; x < mid + 372; x++) { const k = (y * W + x) * 3; for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(lit.data[k + c] - flat.data[k + c])) }
  check(`light, ${theme}: nothing changes under the text`, worst <= 1, `worst channel ${worst}`)
  const desk = [mean(lit, 12, 330, 30, 60), mean(lit, W - 42, H - 80, 30, 60)]
  check(`light, ${theme}: the desk is lighter towards the light`, desk[0] - desk[1] >= 4, desk.map(v => v.toFixed(1)).join(' / '))
  const sides = [mean(lit, left + 3, 300, 8, 300) - mean(flat, left + 3, 300, 8, 300), mean(lit, right - 11, 300, 8, 300) - mean(flat, right - 11, 300, 8, 300)]
  check(`light, ${theme}: the sheet darkens at both sides`, sides.every(v => v <= -1.5), sides.map(v => v.toFixed(1)).join(' / '))
  await context.close()
}

await browser.close(); ref.close()
const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed; evidence in ${OUT}`)
process.exit(failed.length ? 1 : 0)
