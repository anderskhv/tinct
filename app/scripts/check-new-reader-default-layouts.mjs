#!/usr/bin/env node
/**
 * The new reader's default desktop layouts (owner ruling, Anders, 10 Dec 2026: "make the standard desktop mode two page
 * spread if not already and standard for pdf is margin reader"; "also put two page spread as the first option when Aa
 * is opened on desktop"), with the switch on, at 1440 × 900:
 *
 *   D1  A fresh desktop reader (no layout stored, no view= link) opens a library book in the two-page spread, at its
 *       place (Moby-Dick chapter 1, paragraph 12), and stores no layout for it.
 *   D2  Aa lists Two-page first, ticked; choosing Margin there keeps paragraph 12 and stores Margin; a reload opens the
 *       margin reader at paragraph 12 (the stored choice wins); choosing Two-page again keeps paragraph 12.
 *   D3  A layout stored before the ruling is kept as it is (Margin, Compare): nothing is migrated.
 *   D4  A fresh desktop reader opens an own PDF in the margin reader on its original pages (the state page, F333's
 *       book with no edition and no layout chosen); its Tinct text opens in the margin reader too (F332's book).
 *   D5  A stored choice wins for an own PDF's Tinct text: Two-page stored opens the spread.
 *
 *   D6  On a small phone the PDF conversion status fits the header and rotating from the upright hint leaves room for the original page.
 *
 * D1–D3 run on the built dist with real storage (every /api/ and every other host stubbed); D4–D6 on the state page
 * server (scripts/reader-states/serve.mjs, address overrides `layoutChoice` and `ownEdition`, STATE-PAGE.md § 3).
 *
 *   node scripts/check-new-reader-default-layouts.mjs [--base http://127.0.0.1:3210]
 *
 * Exit 1 on any failure.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const STATE_BASE = option('--base', 'http://127.0.0.1:3210').replace(/\/(reader)?$/, '')
const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_PLACE_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-default-layouts: no ${DIST}/app.html; run npm run build`); process.exit(2) }

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.startsWith('/api/')) {
    const body = pathname === '/api/edition-patches' ? '[]' : '{}'
    res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(body); return
  }
  if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
  const file = path.join(DIST, pathname)
  if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }[path.extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    fs.createReadStream(file).pipe(res)
    return
  }
  if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(DIST, 'app.html')).pipe(res); return }
  res.writeHead(404); res.end()
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

/** A fresh profile with the new reader on, opened on Moby-Dick chapter 1 at paragraph 12; `layouts` pre-stores layouts. */
async function openContext(layouts = null) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ layouts }) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct:new-reader', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) {
      if (layouts) localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify(layouts))
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 12, wordIndex: 0, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { layouts })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, errors }
}

const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
const read = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const json = key => { try { return JSON.parse(localStorage.getItem(key) || 'null') } catch { return 'damaged' } }
  const place = json('tinct-lab-position')?.books?.['moby-dick'] ?? null
  return {
    layout: root?.getAttribute('data-nr-layout') ?? null,
    chapter: root?.dataset.chapter ?? null,
    place: root?.dataset.place ?? null,
    stored: place ? { chapterNumber: place.chapterNumber, paragraphIndex: place.paragraphIndex } : null,
    layouts: json('tinct:reader-desktop-layout'),
  }
})
const paragraphOf = got => got.place ? Number(got.place.split(':')[0]) : null
// The page's place is the first word on it; a paged layout may begin with the end of paragraph 11.
const near = (got, paragraph) => { const at = paragraphOf(got); return at !== null && Math.abs(at - paragraph) <= 1 && got.chapter === '1' }
const READER = `${origin}/reader?layout=desktop&sharedReader=1&newReader=1`

/** Aa → Layout: the options in order, the ticked one, and a click on `choose` when given. */
async function aaLayout(page, choose = null) {
  await page.click('[data-testid="nr-header-aa"]')
  await page.waitForSelector('[role="radiogroup"] [data-testid="nr-option"][data-option="two-page"]', { timeout: 15000 })
  const shown = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="radiogroup"] [data-testid="nr-option"]')].filter(row => ['two-page', 'margin', 'compare'].includes(row.dataset.option))
    return { order: rows.map(row => row.dataset.option), ticked: rows.filter(row => row.getAttribute('aria-checked') === 'true').map(row => row.dataset.option),
      firstAbove: rows.length > 1 && rows[0].getBoundingClientRect().top < rows[1].getBoundingClientRect().top }
  })
  if (choose) {
    await page.click(`[role="radiogroup"] [data-testid="nr-option"][data-option="${choose}"]`)
    await page.waitForTimeout(2500)
  } else {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(500)
  }
  return shown
}

// ---- D1, D2: a fresh desktop reader, then a choice made in Aa ------------------------------------------------------
{
  const { context, page, errors } = await openContext()
  await page.goto(READER, { waitUntil: 'domcontentloaded' })
  await ready(page)
  await page.waitForTimeout(2000)
  const fresh = await read(page)
  ok('D1 a fresh desktop reader opens a library book in the two-page spread', fresh.layout === 'spread', fresh)
  ok('D1 at its place (paragraph 12, chapter 1)', near(fresh, 12) && fresh.stored?.chapterNumber === 1 && fresh.stored?.paragraphIndex === 12, fresh)
  ok('D1 no layout is stored for a reader who never chose', fresh.layouts === null, fresh.layouts)
  const shown = await aaLayout(page, 'margin')
  ok('D2 Aa on the desktop lists Two-page first, then Margin, then Compare', shown.order[0] === 'two-page' && shown.order[1] === 'margin' && shown.firstAbove, shown)
  ok('D2 Two-page is ticked as the layout in use', shown.ticked.length === 1 && shown.ticked[0] === 'two-page', shown)
  const margin = await read(page)
  ok('D2 choosing Margin opens the margin reader at paragraph 12', margin.layout === 'margin' && near(margin, 12), margin)
  ok('D2 the choice is stored for the book', margin.layouts?.['moby-dick'] === 'margin', margin.layouts)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  await page.waitForTimeout(2000)
  const reloaded = await read(page)
  ok('D2 after a reload the stored choice wins: the margin reader, at paragraph 12', reloaded.layout === 'margin' && near(reloaded, 12), reloaded)
  const again = await aaLayout(page, 'two-page')
  ok('D2 Aa ticks Margin now, Two-page still first', again.order[0] === 'two-page' && again.ticked[0] === 'margin', again)
  const spread = await read(page)
  ok('D2 choosing Two-page again keeps paragraph 12', spread.layout === 'spread' && near(spread, 12) && spread.layouts?.['moby-dick'] === 'two-page', spread)
  ok('D1, D2 no page error', errors.length === 0, errors)
  await context.close()
}

// ---- D3: layouts stored before the ruling are kept -------------------------------------------------------------------
for (const [stored, expected] of [['margin', 'margin'], ['compare', 'compare']]) {
  const { context, page, errors } = await openContext({ 'moby-dick': stored })
  await page.goto(READER, { waitUntil: 'domcontentloaded' })
  await ready(page)
  await page.waitForTimeout(2000)
  const got = await read(page)
  ok(`D3 a stored ${stored} is kept: the reader opens in ${expected}`, got.layout === expected, got)
  ok(`D3 stored ${stored}: at paragraph 12`, Math.abs(paragraphOf(got) - 12) <= 1 && got.chapter === '1', got)
  ok(`D3 stored ${stored}: the stored layout is untouched`, got.layouts?.['moby-dick'] === stored, got.layouts)
  ok(`D3 stored ${stored}: no page error`, errors.length === 0, errors)
  await context.close()
}

// ---- D4, D5: an own PDF on the state page ---------------------------------------------------------------------------
async function statePage(id, query, device = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...device, serviceWorkers: 'block', locale: 'en-US', timezoneId: 'UTC' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${STATE_BASE}/reader?state=${id}&${query}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.documentElement.getAttribute('data-state-ready') === 'true' || document.documentElement.hasAttribute('data-state-error'), null, { timeout: 60000 })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 }).catch(() => {})
  await page.waitForTimeout(2000)
  const got = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="lab-root"]')
    const visible = selector => [...document.querySelectorAll(selector)].some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight })
    return {
      error: document.documentElement.getAttribute('data-state-error'),
      layout: root?.getAttribute('data-nr-layout') ?? null,
      original: root?.getAttribute('data-pdf-original') === 'true',
      pages: root?.getAttribute('data-nr-pdf-pages') ?? null,
      pageShown: visible('.pdf-original__page'),
      address: location.search,
    }
  })
  await context.close()
  return { got, errors }
}
{
  const { got, errors } = await statePage('F333', 'layoutChoice=none&ownEdition=untold')
  ok('D4 a fresh desktop reader opens an own PDF as its original pages', !got.error && got.original && got.pages === 'pages' && got.pageShown, got)
  ok('D4 the original pages stand in the margin reader (the notes column beside them)', got.layout === 'margin', got)
  ok('D4 own PDF pages: no page error', errors.length === 0, errors)
}
{
  const { got, errors } = await statePage('F332', 'layoutChoice=none')
  ok('D4 a fresh desktop reader reads an own PDF\'s Tinct text in the margin reader, not the spread', !got.error && !got.original && got.layout === 'margin', got)
  ok('D4 own PDF text: no page error', errors.length === 0, errors)
}
{
  const ipad = { viewport: { width: 1180, height: 820 }, hasTouch: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15' }
  for (const [choice, layout] of [['none', 'margin'], ['two-page', 'spread']]) {
    const { got, errors } = await statePage('F332', 'layoutChoice=' + choice, ipad)
    ok('Landscape iPad PDF text with ' + choice + ' layout choice opens in ' + layout,
      !got.error && !got.original && got.layout === layout && !errors.length, { got, errors })
  }
}
{
  const { got, errors } = await statePage('F332', 'layoutChoice=two-page')
  ok('D5 a stored Two-page wins for an own PDF\'s Tinct text', !got.error && !got.original && got.layout === 'spread', got)
  ok('D5 own PDF stored choice: no page error', errors.length === 0, errors)
}
{
  const { got } = await statePage('F333', 'layoutChoice=two-page&ownEdition=untold')
  ok('D5 its original pages stay in the margin reader whatever layout is stored (production\'s PDF viewer)', !got.error && got.original && got.layout === 'margin', got)
}

// D6: a desktop notes column used to squeeze a 568px phone to a 20px canvas and the progress text to 0px.
{
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${STATE_BASE}/reader?state=F330`, { waitUntil: 'domcontentloaded' })
  await page.locator('[data-testid="nr-pdf-stage"][data-stage="scanning"][data-state="now"]').waitFor({ state: 'attached' })
  await page.getByTestId('nr-header-chapter').getByText('Checking text…', { exact: true }).waitFor()
  await page.evaluate(() => document.fonts.ready)
  const status = await page.evaluate(() => {
    const box = document.querySelector('.nr-header-line')
    const title = document.querySelector('.nr-header-title')
    const label = document.querySelector('.nr-pill-name')
    const stage = document.querySelector('[data-testid="nr-pdf-stage"][role="status"]')
    const menu = document.querySelector('.nr-header-t.is-spinning')
    const boot = document.getElementById('boot-wait')
    return {
      width: box.clientWidth, overflow: box.scrollWidth - box.clientWidth, title: title.clientWidth,
      titleOverflow: title.scrollWidth - title.clientWidth, stages: document.querySelectorAll('[data-testid="nr-pdf-stage"]').length,
      label: label.clientWidth, labelOverflow: label.scrollWidth - label.clientWidth,
      stage: stage?.textContent, menu: menu?.getBoundingClientRect().right,
      separated: title.getBoundingClientRect().right < label.getBoundingClientRect().left &&
        label.getBoundingClientRect().right < menu?.getBoundingClientRect().left,
      sheet: !!document.querySelector('.nr-pdf-sheet, .nr-pdf-status, [data-testid="nr-pdf-status-note"], [data-testid="pdf-text-offer"]'),
      boot: !!(boot?.textContent || boot?.classList.contains('is-shown') || boot?.getAttribute('aria-label')),
    }
  })
  ok('D6 progress and title fit an upright phone', status.width >= 220 && !status.overflow && status.title > 0 && !status.titleOverflow &&
    status.label > 0 && !status.labelOverflow && status.separated && status.menu <= 320, status)
  ok('D6 the header shows the current conversion stage, with one live status and no second loader or sheet',
    status.stages === 1 && status.stage === 'Checking the text and chapters…' && !status.sheet && !status.boot, status)
  await page.goto(`${STATE_BASE}/reader?state=F334`, { waitUntil: 'domcontentloaded' })
  await page.getByTestId('nr-pdf-rotate').waitFor()
  // Convert to Tinct typeset stands above the line that asks for the phone on its side: the two are centred together.
  const offer = await page.getByTestId('nr-pdf-choice').boundingBox(), hint = await page.locator('.nr-pdf-rotate').boundingBox()
  ok('D6 Convert and the rotate hint stay near the middle of a short screen, apart and whole', offer && hint && Math.abs((offer.y + hint.y + hint.height) / 2 - 284) < 40 && offer.y >= 92 && offer.y + offer.height <= hint.y && hint.y + hint.height <= 568, { offer, hint })
  await page.setViewportSize({ width: 568, height: 320 })
  await page.locator('.pdf-original__page[data-ready="true"] canvas').first().waitFor()
  const sheet = await page.evaluate(() => {
    const first = document.querySelector('.pdf-original__page[data-ready="true"]')
    const canvas = first.querySelector('canvas').getBoundingClientRect()
    const text = first.querySelector('.pdf-original__text').getBoundingClientRect()
    return { width: canvas.width, textWidth: text.width, left: canvas.left, textLeft: text.left, right: canvas.right }
  })
  ok('D6 sideways the page has most of the width, with space for notes', sheet.width > 284 && sheet.right < 438, sheet)
  ok('D6 the text layer follows the sheet', Math.abs(sheet.width - sheet.textWidth) < 1 && Math.abs(sheet.left - sheet.textLeft) < 1, sheet)
  ok('D6 no page error', !errors.length, errors)
  await context.close()
}

await browser.close()
server.close()
const failed = results.filter(pass => !pass).length
console.log(`${results.length - failed} of ${results.length}`)
process.exit(failed ? 1 : 0)
