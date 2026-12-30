#!/usr/bin/env node
/**
 * The new reader's paper (owner feedback 18 Dec 2026): three themes, the paper stock, show-through on the two-page
 * spread, the pastedown inside the board, and a page turn whose fold does not change at its first frame.
 *
 *   P1  Appearance offers exactly White, Paper and Dark; a stored Light, White or Match system (light) is read as White,
 *       Book as Paper, Dark as Dark; what was stored is not rewritten by opening the reader
 *   P2  the paper stock: on the spread, the phone and in Scroll, White and Paper carry a texture (the paper's pixels
 *       vary), its mean is the theme's --nr-paper within 3 levels (4 on the photographed spread), body ink on the mean paper is at least 15:1 and on
 *       the darkest 1 % of the paper at least 14:1; White is a neutral near-white in a light grey room, apart from Paper;
 *       Dark has no texture and is greyscale; no tile is asked for before the reader is ready
 *   P3  show-through: on the spread in White and Paper both pages carry a print at 4.5 %; the blank page facing chapter 1
 *       carries the title page's; none in Dark, e-ink, Compare, Scroll or on the phone; each face keeps its own print during a turn
 *   P4  the endpaper: at rest on the title page the pastedown is cut to a plain rectangle inside the board's rim, with
 *       leather turned in at the head, the fore-edge and the tail, the printed sheet inside it, and a joint at the spine
 *   P5  the turn's first frame: about the gutter the spread at the first frame of a turn is the spread at rest (no
 *       darker fold, no lighter strip), in White, Paper and Dark
 *
 * Built dist, every /api/ stubbed (no AI calls), service workers blocked. The title page (F002) and Compare (F323) are
 * opened on the state page (scripts/reader-states/serve.mjs) at --base.
 *   cd app && npm run build && node scripts/reader-states/serve.mjs & node scripts/check-new-reader-paper.mjs --base http://127.0.0.1:3210
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): see the softCheck below; every other check still fails.
import { softCheck } from './lib/reportOnly.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(DIST)
let failed = 0, count = 0
const ok = (name, pass, detail) => { count++; if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`) }
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) })

const baseAt = process.argv.indexOf('--base')
const STATE = (baseAt > 0 ? process.argv[baseAt + 1] : 'http://127.0.0.1:3210').replace(/\/reader.*$/, '').replace(/\/+$/, '')
/** A fixture of the state page: nothing but that server is reached. */
async function state(id, query = '') {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', timezoneId: 'UTC', locale: 'en-US' })
  await context.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, route => route.abort())
  const page = await context.newPage()
  await page.goto(`${STATE}/reader?state=${id}${query}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: 45000 })
  return { context, page }
}

const SPREAD = 'layout=desktop&view=two-page&sharedReader=1&newReader=1'
const MARGIN = 'layout=desktop&view=margin&sharedReader=1&newReader=1'
const PHONE = 'layout=phone&sharedReader=1&newReader=1'
const prefs = (theme, more = {}) => JSON.stringify(theme === 'white' ? { theme: 'light', paper: 'white', ...more } : { theme, darkMode: theme === 'dark', ...more })
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
const rgb = text => (text.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number)

async function open(query, { theme = 'light', at = ['moby-dick', 1, 6], phone = false, eink = false, colorScheme, more, scale = 1, viewport, highlights, curl = false } = {}) {
  const context = await readerContext(browser, origin, { phone, viewport, deviceScaleFactor: phone ? 2 : scale, init: { handoff: handoffAt(...at), local: { 'tinct-lab-prefs': prefs(theme, more), ...(highlights ? { 'tinct-lab-highlights': JSON.stringify(highlights) } : {}), ...(eink ? { 'tinct:display-profile': 'eink' } : {}) } } })
  // The curl is a tablet's turn, and a desktop's until softLeaf.ts is in (26 Dec 2026): what is measured of its strips and
  // its shadow is measured on it. The soft leaf has check-new-reader-soft-leaf.mjs.
  if (curl) await context.addInitScript(() => Object.defineProperty(window, 'nrSoftLeaf', { get: () => undefined, set: () => {} }))
  const page = await context.newPage()
  if (colorScheme) await page.emulateMedia({ colorScheme })
  const tiles = []
  let ready = false
  page.on('request', request => { if (/paper-grain[^/]*\.webp/.test(request.url())) tiles.push(ready) })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${query}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  ready = true
  return { context, page, tiles, errors }
}
const plateReady = page => page.waitForSelector('.nr-book[data-nr-plate="ready"]', { timeout: 30000 })
/** The pixels of a clip: mean, the 1st percentile of luminance (the darkest of the paper) and the spread of values. */
async function pixels(page, clip) {
  const png = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(async b64 => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight }), x = c.getContext('2d')
    x.drawImage(img, 0, 0)
    const d = x.getImageData(0, 0, c.width, c.height).data, n = d.length / 4, sum = [0, 0, 0], ls = []
    for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; ls.push([0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2], d[i], d[i + 1], d[i + 2]]) }
    ls.sort((a, b) => a[0] - b[0])
    const mean = sum.map(v => v / n), m = ls.reduce((s, v) => s + v[0], 0) / n
    return { mean: mean.map(v => Math.round(v * 10) / 10), dark: ls[Math.floor(n * 0.01)].slice(1), sd: Math.round(Math.sqrt(ls.reduce((s, v) => s + (v[0] - m) ** 2, 0) / n) * 100) / 100,
      chroma: Math.round(Math.max(...mean) - Math.min(...mean)) }
  }, png)
}
const token = (page, name) => page.evaluate(n => { const root = document.querySelector('.lab[data-new-reader="1"]'); const probe = document.createElement('i'); probe.style.color = `var(${n})`; root.append(probe); const v = getComputedStyle(probe).color; probe.remove(); return v }, name)

// ── P1: the themes ─────────────────────────────────────────────────────────────────────────────────────────────────────
for (const [stored, scheme, want] of [['light', 'light', 'white'], ['white', 'light', 'white'], ['book', 'light', 'book'], ['dark', 'light', 'dark'], ['system', 'light', 'white'], ['system', 'dark', 'dark']]) {
  const { context, page, errors } = await open(SPREAD, { theme: stored, colorScheme: scheme })
  await page.mouse.move(700, 20)
  await page.locator('[data-testid="nr-header-aa"]').first().click()
  await page.waitForSelector('[data-testid="nr-panel"] .nr-s-themes', { timeout: 10000 })
  const seen = await page.evaluate(() => ({
    options: [...document.querySelectorAll('.nr-s-themes [data-testid="nr-option"]')].map(o => ({ option: o.dataset.option, name: o.querySelector('[data-testid="nr-option-name"]')?.textContent, on: o.getAttribute('aria-checked') === 'true' })),
    stored: localStorage.getItem('tinct-lab-prefs') || '',
  }))
  ok(`P1 stored ${stored}${stored === 'system' ? ` (${scheme} system)` : ''}: Appearance offers White, Paper and Dark, and no other theme`, JSON.stringify(seen.options.map(o => [o.option, o.name])) === JSON.stringify([['white', 'White'], ['book', 'Paper'], ['dark', 'Dark']]), seen.options)
  ok(`P1 stored ${stored}${stored === 'system' ? ` (${scheme} system)` : ''}: it is read as ${want}`, seen.options.filter(o => o.on).map(o => o.option).join() === want)
  // White is stored as Light with the white paper (labPrefs.ts labStoredTheme); every other theme under its own name.
  const themes = [...seen.stored.matchAll(/"theme":"(\w+)"/g)].map(m => m[1]), papers = [...seen.stored.matchAll(/"paper":"(\w+)"/g)].map(m => m[1])
  const kept = themes.length > 0 && themes.every(t => t === (stored === 'white' ? 'light' : stored)) && (stored === 'white' ? papers.length > 0 && papers.every(p => p === 'white') : papers.length === 0)
  ok(`P1 stored ${stored}${stored === 'system' ? ` (${scheme} system)` : ''}: opening the reader does not rewrite the stored theme`, kept, { themes, papers })
  if (stored === 'light') {
    const paper = await token(page, '--nr-paper')
    const { page: white, context: other } = await open(SPREAD, { theme: 'white' })
    ok('P1: a stored Light and a stored White have the same paper', paper === await token(white, '--nr-paper'), paper)
    await other.close()
  }
  ok(`P1 stored ${stored}: no page error`, errors.length === 0, errors)
  await context.close()
}

// ── P2: the paper stock ────────────────────────────────────────────────────────────────────────────────────────────────
// Body ink on the paper's mean: the review's figures were 16.2:1 (A) and 15.2:1 (B); the floor here leaves the plate's own shading room.
// White is a neutral near-white (#f7f7f5, 17.5:1 flat; owner, 18 Dec 2026: "white should be more white background but not
// complete - maybe a grey tone").
const STOCK = { white: { min: 16.5 }, book: { min: 14.6 } }
for (const theme of ['white', 'book', 'dark']) {
  const { context, page, tiles } = await open(SPREAD, { theme })
  await plateReady(page)
  await page.waitForTimeout(2600)
  const paper = rgb(await token(page, '--nr-paper')), ink = rgb(await token(page, '--nr-ink'))
  // The fore-edge margin of the left-hand page at mid-height: paper, clear of text, margin numbers' column aside, and fold.
  const box = await page.locator('.nr-book .nr-page.is-left').boundingBox()
  await page.addStyleTag({ content: '.nr-ghost{visibility:hidden!important}' })
  const got = await pixels(page, { x: Math.round(box.x + box.width * 0.035), y: Math.round(box.y + box.height * 0.62), width: Math.round(box.width * 0.045), height: Math.round(box.height * 0.3) })
  if (theme === 'dark') {
    ok('P2 spread, Dark: no texture (the paper is flat)', got.sd < 0.9, got)
    ok('P2 spread, Dark: greyscale (paper and ink have no hue)', got.chroma <= 1 && new Set(paper).size === 1 && new Set(ink).size === 1, { paper, ink, measured: got.mean })
    ok('P2 spread, Dark: no paper tile is requested', tiles.length === 0, tiles.length)
  } else {
    ok(`P2 spread, ${theme}: the paper is textured`, got.sd >= 1.2, got)
    ok(`P2 spread, ${theme}: its mean is the theme's paper within 4 levels (the photographed page shades it by about 1 %)`, got.mean.every((v, i) => Math.abs(v - paper[i]) <= 4), { paper, measured: got.mean })
    const c = contrast(ink, got.mean), d = contrast(ink, got.dark)
    ok(`P2 spread, ${theme}: body ink on the mean paper ≥ ${STOCK[theme].min}:1, on its darkest 1 % ≥ 14:1`, c >= STOCK[theme].min && d >= 14, { mean: Math.round(c * 100) / 100, darkest: Math.round(d * 100) / 100 })
    ok(`P2 spread, ${theme}: the tile is requested, and only after the reader is ready`, tiles.length > 0 && tiles.every(Boolean), tiles)
    if (theme === 'white') {
      const room = rgb(await page.evaluate(() => { const root = document.querySelector('.lab[data-new-reader="1"]'); const probe = document.createElement('i'); probe.style.background = 'var(--nr-room-spread)'; root.append(probe); const v = getComputedStyle(probe).backgroundColor; probe.remove(); return v }))
      const spread = v => Math.max(...v) - Math.min(...v)
      ok('P2 spread, white: White is neutral (no cream in the paper, the measured page or the room) and not pure white', spread(paper) <= 2 && got.chroma <= 3 && spread(room) <= 2 && paper[0] < 252 && paper[0] >= 244, { paper, measured: got.mean, room })
      ok('P2 spread, white: the room is a clear step darker than the paper (at least 10 levels)', paper[0] - room[0] >= 10, { paper, room })
      ok('P2 spread, white: White reads apart from Paper (#ece7d8): at least 8 levels lighter and 15 less yellow', paper[0] - 236 >= 8 && (236 - 216) - (paper[0] - paper[2]) >= 15, { paper })
    }
  }
  await context.close()
}
for (const theme of ['white', 'book']) {
  // Scroll: under the text column (between two lines, by the text's left edge) and in the sheet's margin.
  const { context, page } = await open(MARGIN, { theme })
  await page.waitForTimeout(3000)
  const paper = rgb(await token(page, '--nr-paper')), ink = rgb(await token(page, '--nr-ink'))
  const column = await page.evaluate(() => {
    const text = [...document.querySelectorAll('[data-testid="nr-text"]')].map(e => e.getBoundingClientRect()).find(b => b.width > 200 && b.bottom > 300 && b.top < 700)
    return text ? { left: text.left, right: text.right } : null
  })
  // Under the text column the paper is veiled (scrollMode.css): measured in the 6 px beside the text's left edge, where
  // the veil is all but whole and no letter stands.
  const margin = column && await pixels(page, { x: Math.round(column.left - 70), y: 420, width: 30, height: 300 })
  const under = column && await pixels(page, { x: Math.round(column.left - 9), y: 300, width: 6, height: 400 })
  ok(`P2 Scroll, ${theme}: the sheet is textured in the margin and under the text column`, !!margin && margin.sd >= 1.2 && under.sd >= 0.6, { margin, under })
  ok(`P2 Scroll, ${theme}: under the text column, body ink on the mean paper ≥ ${STOCK[theme].min}:1 and on its darkest 1 % ≥ 14:1`, !!under && contrast(ink, under.mean) >= STOCK[theme].min && contrast(ink, under.dark) >= 14,
    under && { paper, mean: Math.round(contrast(ink, under.mean) * 100) / 100, darkest: Math.round(contrast(ink, under.dark) * 100) / 100 })
  await context.close()
  // The phone: the foot margin of the page.
  const phone = await open(PHONE, { theme, phone: true })
  await phone.page.waitForTimeout(3000)
  const got = await pixels(phone.page, { x: 40, y: 790, width: 310, height: 16 })
  const phonePaper = rgb(await token(phone.page, '--nr-paper'))
  ok(`P2 phone, ${theme}: the page is textured, its mean the theme's paper within 3 levels`, got.sd >= 1.2 && got.mean.every((v, i) => Math.abs(v - phonePaper[i]) <= 3), { paper: phonePaper, ...got })
  ok(`P2 phone, ${theme}: the tile is requested only after the reader is ready`, phone.tiles.length > 0 && phone.tiles.every(Boolean), phone.tiles)
  await phone.context.close()
}

// The lazy sheet and the white grain arrive separately. While the image
// is held, the wash over the unprinted phone page must match first paint.
{
  const context = await readerContext(browser, origin, { phone: true, init: {
    handoff: { ...handoffAt('frankenstein', 1), firstOpening: true, resumeLatest: true },
    local: { 'tinct-lab-prefs': prefs('light') },
  } })
  const page = await context.newPage()
  let release
  const tile = new Promise(resolve => { release = resolve })
  await page.route(/paper-grain-white.*\.webp/, async route => { await tile; await route.continue() })
  const request = page.waitForRequest(/paper-grain-white.*\.webp/)
  await page.goto(`${origin}/reader?${PHONE}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await request
  const paper = rgb(await token(page, '--nr-paper'))
  const ground = await pixels(page, { x: 16, y: 120, width: 40, height: 100 })
  const response = page.waitForResponse(/paper-grain-white.*\.webp/)
  release()
  await (await response).finished()
  ok('P2 phone: white stock waits on the original paper tone while the grain decodes',
    ground.mean.every((v, i) => Math.abs(v - paper[i]) <= 2), { paper, mean: ground.mean })
  await context.close()
}

// ── P3: show-through ───────────────────────────────────────────────────────────────────────────────────────────────────
// Read paper, not the occasional line of compressed ink. A high percentile
// down each column still catches a full-height rectangular edge or flash.
async function bindingProfile(page, png) {
  return page.evaluate(async b64 => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
    const ctx = c.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const rgba = ctx.getImageData(0, 0, c.width, c.height).data
    const column = new Uint8Array(c.height)
    return Array.from({ length: c.width }, (_, x) => {
      for (let y = 0; y < c.height; y++) {
        const i = 4 * (y * c.width + x)
        column[y] = Math.round(.299 * rgba[i] + .587 * rgba[i + 1] + .114 * rgba[i + 2])
      }
      return column.sort()[Math.floor(c.height * .85)]
    })
  }, png.toString('base64'))
}

// The binding stays registered to the photograph at both ends (including
// half-pixel centres). In flight the leaf crosses that same binding, with
// a moving shadow instead of the former frozen strip (Anders, 22 Dec).
for (const [width, key] of [[1445, 'ArrowLeft'], [1444, 'ArrowRight']]) {
  const { context, page, errors } = await open(SPREAD, { theme: 'book', at: ['bible', 1115, 0, 0, 'web-en'], scale: 2, viewport: { width, height: 797 }, curl: true })
  await plateReady(page)
  await page.waitForFunction(() => document.querySelector('.nr-book[data-nr-plate="ready"]'))
  const gutter = () => page.screenshot({ clip: { x: Math.floor(width / 2) - 36, y: 240, width: 72, height: 280 } })
  const rest = await gutter()
  await page.evaluate(() => {
    window.__turn = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) {
      const a = animate.apply(this, args)
      if (this.closest('.nr-leaf-layer')) { a.pause(); window.__turn.push(a) }
      return a
    }
  })
  await page.keyboard.press(key)
  await page.waitForFunction(() => window.__turn.length && document.querySelector('.nr-strip'))
  const profiles = [await bindingProfile(page, rest)]
  for (const ms of [0, 150, 225, 275, 300, 305, 310, 320, 330, 335, 340, 350, 420, 450, 605, 619.99]) {
    await page.evaluate(t => window.__turn.forEach(a => { a.currentTime = t }), ms)
    const shot = await gutter()
    profiles.push(await bindingProfile(page, shot))
    const same = rest.equals(shot)
    const restFrame = ms === 0 || ms === 619.99
    ok(`P3 ${width} ${key}: ${restFrame ? 'exact resting crease' : 'binding light follows the sheet'} at ${ms}ms`, restFrame ? same : !same)
  }
  // At 2x, keep the 4 CSS px on either side of the photographed seam
  // separate. Light should roll off on the margins, never form a step.
  const [base, ...flight] = profiles
  const seam = base.indexOf(Math.min(...base))
  const margins = base.map((_, x) => x).filter(x => Math.abs(x - seam) >= 8)
  const worst = measure => Math.max(...flight.map(measure))
  const shade = worst(row => margins.reduce((sum, x) => sum + Math.max(0, base[x] - row[x]), 0) / margins.length)
  const edge = worst(row => Math.max(...margins.filter(x => x && Math.abs(x - 1 - seam) >= 8).map(x => Math.abs(row[x] - row[x - 1]))))
  ok(`P3 ${width} ${key}: no broad darkening or hard gutter step`, shade <= 9 && edge <= 13, { shade, edge })
  // Even when the sheet is edge-on, the seam cannot disappear, double or
  // jump in brightness. Find its actual location in the half-pixel case.
  const drift = worst(row => Math.abs(row[seam] - base[seam]))
  const jump = worst((row, i) => Math.abs(row[seam] - profiles[i][seam]))
  const narrow = flight.every(row => {
    const dark = row.flatMap((v, x) => v < base[seam] + 24 ? [x] : [])
    return dark.includes(seam) && dark.every(x => Math.abs(x - seam) <= 2) && dark.at(-1) - dark[0] + 1 === dark.length
  })
  ok(`P3 ${width} ${key}: one narrow crease without flashes`, narrow && drift <= 22 && jump <= 24, { narrow, drift, jump })
  const motion = await page.evaluate(() => {
    const spine = document.querySelector('.nr-book > .nr-page.is-right').getBoundingClientRect().left
    const points = []
    for (let ms = 200; ms <= 420; ms += 4) {
      for (const a of window.__turn) a.currentTime = ms
      const shown = [...document.querySelectorAll('.nr-strip:has(.lab-passage)')].filter(s => Number(getComputedStyle(s).opacity) > .5)
      if (shown.length !== 1) return { error: 'wrong number of visible faces', ms, count: shown.length }
      const strip = shown[0], b = strip.getBoundingClientRect()
      const left = strip.querySelector('.nr-page').classList.contains('is-left')
      points.push({ inner: (left ? b.right : b.left) - spine, outer: (left ? b.left : b.right) - spine })
    }
    const step = k => Math.max(...points.slice(1).map((p, i) => Math.abs(p[k] - points[i][k])))
    return {
      innerStep: step('inner'), outerStep: step('outer'),
      crosses: points[0].outer * points.at(-1).outer < 0,
      nearest: Math.min(...points.map(p => Math.abs(p.inner))),
    }
  })
  ok(`P3 ${width} ${key}: print crosses the centre continuously, with no hinge jump`,
    motion.crosses && motion.innerStep < 4 && motion.outerStep < 24 && motion.nearest < 2, motion)
  ok(`P3 ${width}: no page errors`, !errors.length, errors)
  await context.close()
}
const prints = page => page.evaluate(() => [...document.querySelectorAll('.nr-book > .nr-page')].map(p => { const c = p.querySelector(':scope > .nr-ghost'); return c && c.dataset.print ? { print: c.dataset.print, opacity: Number(getComputedStyle(c).opacity), w: c.width } : null }))
// The moving right page also needs a half-pixel spine at normal device
// scale. A composited strip can disagree with the resting glyph raster.
for (const [theme, width] of [['white', 1440], ['book', 1440], ['white', 1445]]) {
  const highlights = Array.from({ length: 14 }, (_, i) => ({
    id: 'm' + i, bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 1,
    paragraphIndex: 6 + i, fromWord: 2, endParagraphIndex: 6 + i, toWord: 8, color: 'gold', updatedAt: 1,
  }))
  const { context, page, errors } = await open(SPREAD, { theme, highlights, viewport: { width, height: 900 }, curl: true })
  await plateReady(page)
  await page.waitForFunction(() => document.querySelectorAll('.nr-book > .nr-page > .nr-ghost[data-print]').length === 2, null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(400)
  const got = await prints(page)
  ok(`P3 spread, ${theme}: both pages carry the print of their leaf's other side, at 4.5 %`, got.length === 2 && got.every(p => p && p.print === 'text' && Math.abs(p.opacity - 0.045) < 0.004 && p.w > 300), got)
  // Every face keeps the right ink. Compare the actual alpha and colour of
  // every pixel, including a reverse turn, rather than only the canvas nodes.
  await page.evaluate(() => {
    window.__ink = node => {
      const print = node?.querySelector(':scope > :is(canvas,img).nr-ghost[data-print]')
      if (!print) return null
      const style = getComputedStyle(print)
      if (style.display === 'none' || style.visibility !== 'visible' || Math.abs(Number(style.opacity) - .045) >= .004) return null
      let c = print
      if (print instanceof HTMLImageElement) {
        if (!print.complete || !print.naturalWidth || !print.naturalHeight) return null
        c = Object.assign(document.createElement('canvas'), { width: print.naturalWidth, height: print.naturalHeight })
        c.getContext('2d').drawImage(print, 0, 0)
      }
      if (!c.width || !c.height) return null
      const pixels = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)
      return pixels.some(Boolean) ? pixels : null
    }
    window.__same = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i])
    window.__spread = () => [...document.querySelectorAll('.nr-book > .nr-page')].map(window.__ink)
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) { const a = animate.apply(this, args); if (this.closest?.('.nr-leaf-layer')) { a.pause(); window.__turn.push(a) } return a }
  })
  for (const key of ['ArrowRight', 'ArrowLeft']) {
    await page.evaluate(() => { window.__turn = []; window.__old = window.__spread() })
    await page.keyboard.press(key)
    await page.waitForFunction(() => window.__turn.length > 0 && document.querySelector('.nr-leaf-layer .nr-strip'), null, { timeout: 10000 })
    for (const ms of [0, 200, 300, 619]) {
      const faces = await page.evaluate(async ({ key, ms }) => {
        for (const a of window.__turn) a.currentTime = ms
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const held = key === 'ArrowRight' ? 0 : 1
        const current = window.__spread()
        const side = i => i ? 'right' : 'left'
        const copy = i => window.__ink(document.querySelector(`.nr-strip:has(.lab-passage) .nr-page.is-${side(i)}`))
        if (!ms) window.__destination = current
        return {
          held: window.__same(window.__old[held], window.__ink(document.querySelector('.nr-leaf.is-held .nr-page'))),
          front: window.__same(window.__old[1 - held], copy(1 - held)),
          back: window.__same(window.__destination[held], copy(held)),
          underneath: current.length === 2 && current.every((ink, i) => window.__same(ink, window.__destination[i])),
          changed: !window.__same(window.__old[1 - held], current[1 - held]),
        }
      }, { key, ms })
      ok(`P3 spread, ${theme} ${key}: every face has its own print at ${ms}ms`, Object.values(faces).every(Boolean), faces)
      if (ms === 200) {
        // The photographed sheet ends inside its box. A shadow cast from
        // the box leaves a bright vertical slit behind the moving edge.
        const gap = await page.evaluate(left => {
          const outer = left ? Math.min : Math.max
          const edge = outer(...[...document.querySelectorAll('.nr-strip')].filter(s => Number(getComputedStyle(s).opacity) > 0).map(s => {
            const box = s.getBoundingClientRect()
            const xs = [...getComputedStyle(s).clipPath.matchAll(/([\d.]+)px [\d.]+px/g)].map(m => Number(m[1]))
            return box.left + outer(...xs) * box.width / parseFloat(s.style.width)
          }))
          const cast = document.querySelector('.nr-curl-shadow.is-' + (left ? 'left' : 'right')).getBoundingClientRect()
          return Math.abs((left ? cast.right : cast.left) - edge)
        }, key === 'ArrowLeft')
        softCheck(gap < 1, `Paper P3 spread, ${theme} ${key}: shadow touches the photographed fore-edge (within 1 px)`, { gap })
      }
    }
    const marks = await page.evaluate(() => {
      for (const a of window.__turn) a.currentTime = 619.99
      const copy = document.querySelector('.nr-strip:has(.nr-arriving)')
      const live = document.querySelector('.lab-page-wrap > .lab-book')
      return [...copy.querySelectorAll('.lab-highlight-stroke')].map(mark => {
        const a = mark.getBoundingClientRect()
        return [...live.querySelectorAll('.lab-highlight-stroke')].some(other => {
          const b = other.getBoundingClientRect()
          return other.dataset.highlightId === mark.dataset.highlightId && a.width > 0 && a.height > 0
            && ['x', 'y', 'width', 'height'].every(k => Math.abs(a[k] - b[k]) < .1)
        })
      })
    })
    ok(`P3 spread, ${theme} ${key}: saved strokes match the justified text at handoff`, marks.length > 0 && marks.every(Boolean), marks)
    // The composited strip can round a half-pixel origin differently from
    // regular page paint, even if getBoundingClientRect agrees exactly.
    const box = await page.locator('.nr-book > .nr-page').nth(key === 'ArrowRight' ? 0 : 1).boundingBox()
    const capture = async () => (await page.screenshot({ clip: box })).toString('base64')
    const lastFrame = await capture()
    // Test a real penultimate paint as well. A frame .01 ms before removal
    // alone misses an end-of-turn jump at a normal display refresh rate.
    await page.evaluate(() => { for (const a of window.__turn) a.currentTime = 605 })
    const settling = await capture()
    await page.evaluate(() => { for (const a of window.__turn) a.finish() })
    await page.waitForFunction(() => !document.querySelector('.nr-leaf-layer > *') && document.querySelectorAll('.nr-book > .nr-page > .nr-ghost[data-print]').length === 2, null, { timeout: 15000 })
    const handoff = (frame, landed) => page.evaluate(async pair => {
      const [a, b] = await Promise.all(pair.map(async data => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + data
        await image.decode()
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, 0, 0)
        return ctx.getImageData(0, 0, image.width, image.height)
      }))
      let text = 0, corners = 0
      for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
        const i = 4 * (y * a.width + x) + 1
        if (Math.abs(a.data[i] - b.data[i]) < 48) continue
        if (Math.min(x, a.width - x) < 70 && Math.min(y, a.height - y) < 60) corners++
        else if (Math.min(x, a.width - x, y, a.height - y) > 70) text++
      }
      return { text, corners }
    }, [frame, landed])
    const landed = await capture()
    const jump = await handoff(lastFrame, landed)
    const early = await handoff(settling, landed)
    ok(`P3 spread, ${theme} ${width} ${key}: ink is settled on the preceding frame`, early.text < 100 && early.corners < 20, early)
    ok(`P3 spread, ${theme} ${key}: ink and corners stay put at landing`, jump.text < 100 && jump.corners < 20, jump)
    ok(`P3 spread, ${theme} ${key}: both prints survive the handoff unchanged`,
      await page.evaluate(() => window.__spread().every((ink, i) => window.__same(ink, window.__destination[i]))))
  }
  ok(`P3 spread, ${theme}: no page error`, errors.length === 0, errors)
  await context.close()
}
{
  const { context, page } = await open(SPREAD, { at: ['frankenstein', 1, 0] })
  await plateReady(page)
  await page.waitForSelector('.nr-book > .nr-page > .nr-ghost[data-print="text"]')
  const got = await prints(page)
  ok('P3 direct entry: without a remembered title, no opposite-page prose shows through the frontispiece',
    got.length === 2 && !got[0] && got[1]?.print === 'text', got)
  await context.close()
}
{
  // From the title page: the blank page facing chapter 1 carries the title page's print.
  const { context, page } = await state('F002', '&theme=white')
  const landed = await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf', null, { timeout: 30000 }).then(() => true, () => false)
  if (landed) {
    await page.waitForTimeout(2500)
    ok('P3 title page: nothing shows through the title page', (await prints(page)).every(p => !p), await prints(page))
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'first', null, { timeout: 15000 }).catch(() => {})
    await page.waitForFunction(() => document.querySelectorAll('.nr-ghost[data-print]').length === 2, null, { timeout: 15000 }).catch(() => {})
    const got = await prints(page)
    ok('P3 chapter 1: the blank left-hand page carries the title page’s print, the right-hand page its own leaf’s', got[0]?.print === 'title' && got[1]?.print === 'text', got)
  } else ok('P3 title page: the book opens on its title page (data-nr-fly "flyleaf")', false)
  await context.close()
}
for (const [name, query, options, want] of [['Dark', SPREAD, { theme: 'dark' }, 'spread'], ['e-ink', SPREAD, { theme: 'light', eink: true }, 'spread'], ['Compare', null, null, 'compare'], ['Scroll', MARGIN, { theme: 'light' }, 'margin'], ['the phone', PHONE, { theme: 'light', phone: true }, 'phone']]) {
  const { context, page } = query ? await open(query, options) : await state('F323', '&theme=white')
  await page.waitForTimeout(4000)
  const layout = await page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrLayout)
  ok(`P3 ${name}: the layout is ${want}`, layout === want, layout)
  ok(`P3 ${name}: no show-through`, await page.evaluate(() => document.querySelectorAll('.nr-ghost[data-print]').length) === 0, { layout })
  await context.close()
}

// ── P4: the endpaper ───────────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page } = await state('F002')
  const landed = await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrFly === 'flyleaf', null, { timeout: 30000 }).then(() => true, () => false)
  ok('P4: the book opens on its endpaper and title page', landed)
  if (landed) {
    await page.waitForFunction(() => (document.querySelector('.nr-delight-fx .pastedown')?.getBoundingClientRect().width ?? 0) > 0 && document.querySelector('.nr-delight-fx .leaf.board')?.style.display === 'none', null, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(600)
    const geo = await page.evaluate(() => {
      const paste = document.querySelector('.nr-delight-fx .pastedown'), book = document.querySelector('.nr-book').getBoundingClientRect()
      const b = paste.getBoundingClientRect(), clip = getComputedStyle(paste).clipPath
      const inset = (clip.match(/inset\(([^)]+)\)/)?.[1] || '').split(/\s+/).map(parseFloat)
      return { clip, mask: getComputedStyle(paste).maskImage || getComputedStyle(paste).webkitMaskImage, box: inset.length === 4 ? { x0: b.left + inset[3], y0: b.top + inset[0], x1: b.right - inset[1], y1: b.bottom - inset[2] } : null, book: { x: book.x, y: book.y, w: book.width, h: book.height } }
    })
    ok('P4: the pastedown is cut to a plain rectangle (no page shape, no mask)', !!geo.box && /^inset\(/.test(geo.clip) && (!geo.mask || geo.mask === 'none'), { clip: geo.clip, mask: geo.mask })
    if (geo.box) {
      const { x0, y0, x1, y1 } = geo.box, mid = geo.book.x + geo.book.w / 2, my = (y0 + y1) / 2, mx = (x0 + x1) / 2
      ok('P4: it reaches from the board’s rim to the spine and from the block’s head to its foot', Math.abs(x1 - mid) <= 1.5 && x0 - geo.book.x < 0.03 * geo.book.h + 1 && y0 <= geo.book.y + 0.5 && y1 >= geo.book.y + geo.book.h - 0.5, { box: geo.box, book: geo.book })
      const at = (x, y, w = 4, h = 4) => pixels(page, { x: Math.round(x), y: Math.round(y), width: w, height: h })
      const sheet = await at(mx - 60, my - 60, 120, 120)
      // The inside cover is now the same leather as the rim. Sample the
      // physical fore-edge, not an inset green rectangle inside the paper.
      const turnIn = { fore: await at(x0 - 6, my), head: await at(mx, y0 + 3), tail: await at(mx, y1 - 6) }
      const joint = await at(x1 - 4, my - 80, 3, 160)
      const l = p => 0.2126 * p.mean[0] + 0.7152 * p.mean[1] + 0.0722 * p.mean[2]
      ok('P4: original leather surrounds the sheet on three sides', Object.values(turnIn).every(p => l(p) < l(sheet) - 12), turnIn)
      ok('P4: the print reaches the spine without an inserted strip', Math.abs(l(joint) - l(sheet)) < 18 && joint.sd > 3, joint)
      ok('P4: the sheet is printed: pale, with no gilt vein and the paper’s grain over the ink', l(sheet) > 95 && sheet.sd > 3, sheet)
      const image = (await page.screenshot()).toString('base64')
      const edges = await page.evaluate(async ({ image, x0, x1, y0, y1, threshold }) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + image; await img.decode()
        const c = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight })
        const ctx = c.getContext('2d')
        ctx.drawImage(img, 0, 0, c.width, c.height)
        const d = ctx.getImageData(0, 0, c.width, c.height).data
        const depths = [[], [], []]
        const scan = (x, y, dx, dy) => {
          for (let i = 0; i < 40; ++i) {
            const p = 4 * (Math.round(y + i * dy) * c.width + Math.round(x + i * dx))
            if ((d[p] + d[p + 1] + d[p + 2]) / 3 > threshold) return i
          }
          return 40
        }
        for (let x = x0 + 10; x < x1 - 1; x += 3) {
          depths[0].push(scan(x, y0 + 1, 0, 1))
          depths[1].push(scan(x, y1 - 1, 0, -1))
        }
        for (let y = y0 + 25; y < y1 - 25; y += 3) depths[2].push(scan(x0 - 5, y, 1, 0))
        return depths.map(rows => {
          rows.sort((a, b) => a - b)
          return [rows[Math.floor(rows.length * .02)], rows[Math.floor(rows.length * .98)]]
        })
      }, { image, x0, x1, y0, y1, threshold: l(sheet) * .69 })
      ok('P4: three straight print edges, no curled corners or white page stack', edges.every(([min, max]) => min > 0 && max < 40 && max - min <= 2), edges)
    }
  }
  await context.close()
}

// The desktop title spread remains usable at a half-screen width. Check
// the live board while its new artwork is still decoding and after it lands.
{
  const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 795 }, init: {
    handoff: { ...handoffAt('frankenstein', 1), firstOpening: true, resumeLatest: true },
  } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(`${origin}/reader?newReader=1&sharedReader=1&view=two-page&opening=2`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  const ready = () => page.waitForFunction(() => {
    const fx = document.querySelector('.nr-delight-fx')
    return fx && !fx.style.scale && fx.querySelector('.leaf.board')?.style.display === 'none'
      && fx.querySelector('.pastedown')?.getBoundingClientRect().width > 0
  })
  await ready()
  for (const [width, height] of [[942, 729], [1440, 795], [942, 729]]) {
    await page.setViewportSize({ width, height })
    const check = () => page.evaluate(() => {
      const book = document.querySelector('.nr-book')?.getBoundingClientRect()
      const fx = document.querySelector('.nr-delight-fx')?.getBoundingClientRect()
      const paste = document.querySelector('.nr-delight-fx .pastedown')?.getBoundingClientRect()
      if (!book || !fx || !paste?.width) return null
      return Math.max(Math.abs(paste.right - book.x - book.width / 2),
        ...['x', 'y', 'width', 'height'].map(k => Math.abs(book[k] - fx[k])))
    })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const during = await check()
    await ready()
    const after = await check()
    ok(`P4: ${width}px title board follows the book during and after resizing`, during !== null && during < 1 && after !== null && after < 1, { during, after })
  }
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.lab-page-next')).opacity) > .5)
  await page.locator('.lab-page-next').click()
  await page.waitForSelector('[data-nr-fly="first"]')
  ok('P4: visible forward tab at 942px turns the title to the first spread', await page.locator('.nr-book > .nr-page').count() === 2 && !errors.length, errors)
  await context.close()
}

// ── P5: the turn's first frame ─────────────────────────────────────────────────────────────────────────────────────────
for (const theme of ['white', 'book', 'dark']) {
  const { context, page } = await open(SPREAD, { theme })
  await plateReady(page)
  await page.waitForTimeout(2200)
  await page.evaluate(() => {
    window.__turn = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) { const a = animate.apply(this, args); if (this.closest?.('.nr-leaf-layer')) { a.pause(); window.__turn.push(a) } return a }
  })
  const book = await page.locator('.nr-book').boundingBox()
  // About the gutter, between the head and foot margins; the text itself changes with the turn, so only the inner
  // margins are compared: 44 px each side of the spine.
  const clip = { x: Math.round(book.x + book.width / 2 - 44), y: Math.round(book.y + book.height * 0.2), width: 88, height: Math.round(book.height * 0.6) }
  // The prints go with the turn (P3); they are no part of the fold.
  await page.addStyleTag({ content: '.nr-ghost{visibility:hidden!important}' })
  const columns = async () => {
    const png = (await page.screenshot({ clip })).toString('base64')
    return page.evaluate(async b64 => {
      const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode()
      const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight }), x = c.getContext('2d')
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height).data, out = []
      for (let i = 0; i < c.width; i++) { let s = 0; for (let j = 0; j < c.height; j++) { const o = (j * c.width + i) * 4; s += 0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2] } out.push(s / c.height) }
      return out
    }, png)
  }
  const rest = await columns()
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => window.__turn.length > 0 && document.querySelector('.nr-leaf-layer .nr-strip'), null, { timeout: 10000 }).catch(() => {})
  await page.evaluate(() => { for (const a of window.__turn) a.currentTime = 0 })
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
  const first = await columns()
  const leaf = await page.evaluate(() => document.querySelectorAll('.nr-leaf-layer .nr-strip').length)
  const diff = first.map((v, i) => v - rest[i])
  const darker = Math.min(...diff), lighter = Math.max(...diff)
  const limit = theme === 'dark' ? 2.5 : 5
  ok(`P5 ${theme}: at the first frame of a turn the fold is as at rest (no column of the gutter darker by more than ${limit} levels)`, leaf > 0 && darker >= -limit, { strips: leaf, darkest: Math.round(darker * 10) / 10 })
  ok(`P5 ${theme}: no light strip beside the fold (no column lighter by more than ${limit} levels)`, leaf > 0 && lighter <= limit, { lightest: Math.round(lighter * 10) / 10 })
  await context.close()
}

await browser.close()
close()
console.log(`\n${count - failed} of ${count} checks passed`)
process.exit(failed ? 1 : 0)
