#!/usr/bin/env node
/**
 * The 3D book in the Dark theme is dark everywhere (Anders, 2 Jan 2027: "dark mode needs to be dark ... rn we have red
 * pages and the tables are not dark"; the look approved on screenshots the same day). Bible, Genesis 9, spread, 1440×900.
 *
 * 1. Dark, as a reader first sees it (window light, Slate), with a light table (Marble) kept for Dark from before:
 *    - the table drawn is Slate, and Aa offers only the dark tables (Walnut, Slate);
 *    - the table, along the screen's foot, is near black: mean luma under 20 of 255 and under half the page's own. The
 *      dark page (--nr-paper #1f1f1f) is drawn at 33 to 45 over its face; the old slate table was drawn at about 43,
 *      level with the page, so the page did not stand out; the new one measures 6 to 13.
 *    - from the table up past the board's leather to the left page, and from the right page out past the page block's
 *      edge to the table, no pixel is lighter than the page is drawn (luma under 50) or coloured (saturation, max − min
 *      channel, under 16). The old red leather measured (52, 20, 20), saturation 32; the old block's edge luma 80.
 * 2. White and Paper are as they were: each is measured, taken through Dark and back by Aa's own theme buttons, and
 *    measured again: the table, the leather and the page block pixel for pixel the same (under the Evening lamp, which
 *    stands still once the book rests; the window light's leaves move). The printed pages are left out: their paper
 *    shows the other side of the leaf as it is printed ahead. Their leather and table keep their colour (saturation
 *    over 24 up the column).
 *    That the night code leaves the day's picture untouched was measured against the build before this change on
 *    2 Jan 2027 (White and Paper: 0 of 5.2 million pixels different, Evening lamp); every change is behind the night switch.
 *
 * Headless Chromium draws WebGL in software (SwiftShader): the GPU's name is given as a card's so the book is drawn.
 *
 *   npm run build && node scripts/check-new-reader-book3d-dark.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

async function open(theme, book3d) {
  const local = { 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark', view: 'two-page' }), 'tinct:book3d': JSON.stringify(book3d) }
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('bible', 9, 0, 0), local } })
  await context.addInitScript(() => {
    sessionStorage.setItem('tinct:book3d-opened', 'bible')
    for (const C of [WebGLRenderingContext, self.WebGL2RenderingContext].filter(Boolean)) { const g = C.prototype.getParameter; C.prototype.getParameter = function (n) { return n === 0x9246 ? 'Test GPU' : g.call(this, n) } }
  })
  const page = await context.newPage()
  page.on('pageerror', error => ok('no page error', false, error.message))
  await page.goto(`${origin}/reader?book=bible&sharedReader=1&newReader=1&book3d=1&layout=desktop&view=two-page&chapter=9`)
  await readerReady(page)
  const stands = await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 60000 }).then(() => true, () => false)
  ok(`${theme}: the 3D book stands`, stands)
  if (!stands) throw new Error('no 3D book')
  await rest(page)
  return { page, context }
}
/** The pointer out of the way, the book at rest and its pages printed. */
async function rest(page) {
  await page.mouse.move(720, 895)
  await page.waitForTimeout(7000)
}
/** Aa → Theme → `theme`, and Aa shut again. Returns the tables Aa offers under it. */
async function theme(page, to) {
  await page.mouse.move(720, 20); await page.waitForTimeout(500)
  await page.click('[data-testid="nr-header-aa"]', { force: true })
  await page.click(`.nr-s-theme[data-option="${to}"]`)
  await page.waitForFunction(to => document.querySelector('.lab')?.dataset.theme === to, to, { timeout: 10000 })
  await page.waitForFunction(n => document.querySelectorAll('[role="radiogroup"][aria-label="Table"] [role="radio"]').length === n, to === 'dark' ? 2 : 5, { timeout: 10000 }).catch(() => {})
  const tables = await page.$$eval('[role="radiogroup"][aria-label="Table"] [role="radio"]', all => all.map(b => b.textContent.trim()))
  await page.keyboard.press('Escape')
  await rest(page)
  return tables
}
/**
 * What the screen shows round the book, found from where the words are seen (they stand where the leaning page is):
 * `column` runs up from the foot of the screen to the left page's last line, a fifth of the way in (table, the board's
 * leather, the page's foot margin); `row` runs from the right page's text out to the screen's edge, half-way up (the
 * page's outer margin, the page block's edge, the table); `table` is the strip along the screen's foot; `paper` a patch
 * of the left page's outer margin. Every one of them is off the printed text, whose paper shows what is printed on the
 * other side of the leaf as it comes (that changes while the spreads ahead are printed).
 */
async function measure(page) {
  const png = (await page.screenshot({ timeout: 120000 })).toString('base64')
  return page.evaluate(async png => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
    const c = new OffscreenCanvas(bitmap.width, bitmap.height), x = c.getContext('2d'); x.drawImage(bitmap, 0, 0)
    const k = bitmap.width / innerWidth, all = x.getImageData(0, 0, c.width, c.height).data
    const at = (px, py) => { const i = (Math.round(py * k) * c.width + Math.round(px * k)) * 4; return [all[i], all[i + 1], all[i + 2]] }
    const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b, sat = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b)
    const mean = list => [0, 1, 2].map(j => list.reduce((s, p) => s + p[j], 0) / list.length)
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].map(w => w.getBoundingClientRect()).filter(r => r.width && r.bottom > 0 && r.top < innerHeight)
    const side = list => ({ left: Math.min(...list.map(r => r.left)), right: Math.max(...list.map(r => r.right)), top: Math.min(...list.map(r => r.top)), bottom: Math.max(...list.map(r => r.bottom)) })
    const L = side(words.filter(r => r.right < innerWidth / 2)), R = side(words.filter(r => r.left > innerWidth / 2))
    const cx = Math.round(L.left + (L.right - L.left) * 0.2), ry = Math.round((R.top + R.bottom) / 2)
    const column = [], row = []
    for (let py = innerHeight - 1; py > L.bottom + 4; py--) column.push(at(cx, py))
    for (let px = innerWidth - 1; px > R.right + 24; px--) row.push(at(px, ry))
    const table = [], paper = []
    for (let py = innerHeight - 12; py < innerHeight - 1; py++) for (let px = 4; px < innerWidth - 4; px += 2) table.push(at(px, py))
    for (let py = Math.round(L.top + 40); py < L.top + 60; py++) for (let px = Math.round(L.left - 40); px < L.left - 20; px++) paper.push(at(px, py))
    const t = mean(table), p = mean(paper), stats = line => ({ brightest: Math.round(Math.max(...line.map(luma))), colour: Math.max(...line.map(sat)) })
    return { table: t.map(Math.round), tableLuma: luma(t), paper: p.map(Math.round), paperLuma: luma(p), column: stats(column), row: stats(row), pixels: JSON.stringify([column, row, table]), text: { L, R } }
  }, png)
}

try {
  // ---- 1. Dark, with a light table kept for Dark from before
  {
    const { page, context } = await open('dark', { table: 'oak', darkTable: 'marble' })
    ok('dark: a light table kept for Dark is drawn as Slate', await page.evaluate(() => document.querySelector('.lab').dataset.nrB3Table) === 'slate')
    await page.mouse.move(720, 20); await page.waitForTimeout(500)
    await page.click('[data-testid="nr-header-aa"]', { force: true })
    await page.waitForSelector('[role="radiogroup"][aria-label="Table"]', { timeout: 15000 })
    const offered = await page.$$eval('[role="radiogroup"][aria-label="Table"] [role="radio"]', all => all.map(b => ({ name: b.textContent.trim(), on: b.getAttribute('aria-checked') === 'true' })))
    ok('dark: Aa offers only the dark tables, Slate chosen', JSON.stringify(offered) === JSON.stringify([{ name: 'Walnut', on: false }, { name: 'Slate', on: true }]), offered)
    await page.keyboard.press('Escape'); await rest(page)
    const m = await measure(page)
    ok('dark: the table is near black (luma < 20, under half the page\'s)', m.tableLuma < 20 && m.tableLuma < m.paperLuma / 2, { table: m.table, tableLuma: Math.round(m.tableLuma), paper: m.paper, paperLuma: Math.round(m.paperLuma) })
    ok('dark: from the table up to the page, past the leather, nothing is lighter than the page or coloured (luma < 50, saturation < 16)', m.column.brightest < 50 && m.column.colour < 16, { column: m.column, paperLuma: Math.round(m.paperLuma) })
    ok('dark: from the page out past the page block\'s edge to the table, nothing is lighter than the page or coloured (luma < 50, saturation < 16)', m.row.brightest < 50 && m.row.colour < 16, { row: m.row, paperLuma: Math.round(m.paperLuma) })
    await context.close()
  }

  // ---- 2. White and Paper, through Dark and back
  for (const [start, name] of [['white', 'White'], ['book', 'Paper']]) {
    const { page, context } = await open(start, { table: 'oak', darkTable: 'slate', light: 'lamp' })
    const before = await measure(page)
    ok(`${name}: the board's leather and the table keep their colour (saturation > 24)`, before.column.colour > 24, before.column)
    const nightTables = await theme(page, 'dark')
    ok(`${name} → Dark: Aa offers Walnut and Slate`, JSON.stringify(nightTables) === JSON.stringify(['Walnut', 'Slate']), nightTables)
    const night = await measure(page)
    ok(`${name} → Dark: the table is near black`, night.tableLuma < 20 && night.tableLuma < night.paperLuma / 2, { table: night.table, paperLuma: Math.round(night.paperLuma) })
    const dayTables = await theme(page, start)
    ok(`${name}: back from Dark, Aa offers all five tables`, dayTables.length === 5, dayTables)
    const after = await measure(page)
    ok(`${name}: back from Dark, the table, the leather and the page block are pixel for pixel what they were`, before.pixels === after.pixels, { table: [before.table, after.table], column: [before.column, after.column], row: [before.row, after.row] })
    await context.close()
  }
} catch (error) {
  ok('the check ran to its end', false, String(error?.stack ?? error).slice(0, 400))
} finally {
  await browser.close(); await close()
}
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
