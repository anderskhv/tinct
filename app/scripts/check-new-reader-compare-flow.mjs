#!/usr/bin/env node
/**
 * The compare flow of the new reader (the owner's ruling of 10 Dec 2026; DESIGN-RULES.md 6.8, 15.6), with the switch
 * on, on the built dist, at 1440×900:
 *   CF1  "Read both side by side" stands in the edition rows' own type with no icon, and opens Compare's chooser, never
 *        Compare itself; with two editions the chooser opens with the one partner chosen, so one press on Compare
 *        confirms, and Compare opens at the reader's paragraph (Moby-Dick, margin reader, paragraph 12)
 *   CF2  with more than two editions that line up (the Bible's four translations), the chooser opens and offers them
 *        all, even with a partner already stored; the reader stays in one edition until they press Compare
 *   CF3  in Compare the edition panel's last line is "Read one edition": it returns to the margin reader in the left
 *        page's edition at the same paragraph, and the stored place keeps book, chapter and paragraph; the
 *        panel's two choosers change the pages' editions, at the same paragraph
 *   CF4  Aa › Layout offers Compare from the original as from the modern edition
 *   CF5  after Compare, the margin reader's bar hides on a downward scroll to the thin line at the top (the window
 *        rises to 14 px under the top and fades in over 30 px, as at the foot) and comes back on an upward scroll
 *   CF6  the text stays still on screen as the bar hides and returns: every visible line's screen y moves by the
 *        reader's own scroll and by 0 px more
 *   CF7  a letter in Compare keeps both addresses and dates intact and opens each body with its engraved initial
 * Every /api/ and every other host stubbed; headless, muted. Exit 1 on any failure.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_PLACE_DIST || path.join(HERE, '..', 'dist'))
const SHOTS = process.env.NEW_READER_COMPARE_FLOW_SHOTS || ''
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-compare-flow: no ${DIST}/app.html; run npm run build`); process.exit(2) }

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
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

async function openReader({ book = 'moby-dick', edition = 'modern-en', paragraph = 12, prefs = null, fresh = false, title = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', deviceScaleFactor: SHOTS ? 2 : 1 })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ book, edition, paragraph, prefs, fresh, title }) => {
    if (!fresh) localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct:new-reader', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) {
      if (prefs) localStorage.setItem('tinct-lab-prefs', JSON.stringify({ version: 2, shared: prefs }))
      // The desktop default is the two-page spread since the owner ruling of 10 Dec 2026 (#1020): this check reads the
      // Margin reader's flow, so the reader has chosen the Margin reader for the book, as a reader who reads there has.
      localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ [book]: title ? 'two-page' : 'margin' }))
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: book, primaryEditionKey: edition, ...(title ? { firstOpening: true, resumeLatest: true } : {}), savedPlace: { bookId: book, chapterNumber: 1, paragraphIndex: paragraph, wordIndex: 0, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { book, edition, paragraph, prefs, fresh, title })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await ready(page)
  await page.waitForTimeout(2500)
  return { context, page, errors, book }
}

const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
const read = (page, book = 'moby-dick') => page.evaluate(book => {
  const root = document.querySelector('[data-testid="lab-root"]')
  let record = null
  try { record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null') } catch { record = null }
  const place = record?.books?.[book] ?? null
  const header = document.querySelector('[data-testid="nr-header"]')
  const surface = document.querySelector('.lab-page-wrap[data-nr-surface]')
  let prefs = null
  try { prefs = JSON.parse(localStorage.getItem('tinct-lab-prefs') || 'null')?.shared ?? null } catch { prefs = null }
  return {
    layout: root?.getAttribute('data-nr-layout') ?? null,
    edition: prefs?.primaryEdition ?? null,
    compareEdition: prefs?.compareEdition ?? null,
    chapter: root?.dataset.chapter ?? null,
    place: root?.dataset.place ?? null,
    stored: place ? { bookId: place.bookId, chapterNumber: place.chapterNumber, paragraphIndex: place.paragraphIndex } : null,
    quiet: header?.getAttribute('data-quiet') ?? null,
    headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
    // Scroll retains the title fade as well as removing the bar and its reserved height.
    scrollMode: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-scroll') === '1',
    titleOpacity: header?.querySelector('.nr-header-title') ? Number(getComputedStyle(header.querySelector('.nr-header-title')).opacity) : null,
    surfaceTop: surface ? Math.round(surface.getBoundingClientRect().top) : null,
    surfaceMask: surface ? getComputedStyle(surface).maskImage || getComputedStyle(surface).webkitMaskImage : null,
    edPart: document.querySelector('[data-testid="nr-header-edition"]')?.textContent ?? null,
  }
}, book)
const paragraphOf = got => got.place ? Number(got.place.split(':')[0]) : null
const settle = async page => { await ready(page); await page.waitForTimeout(2500) }
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }) }
async function openEditionPanel(page) {
  await page.mouse.move(720, 20)
  await page.click('[data-testid="nr-header-edition"]')
  await page.waitForSelector('[data-testid="nr-panel"][data-panel="edition"]', { timeout: 15000 })
  await page.waitForTimeout(300)
}
async function wheel(page, dy, times = 6) {
  await page.mouse.move(720, 520)
  for (let i = 0; i < times; i++) { await page.mouse.wheel(0, dy); await page.waitForTimeout(90) }
  await page.waitForTimeout(700)
}

// The title's edition pills are choices, not a persistent change until the reader turns into the text.
for (const [book, edition] of [['frankenstein', 'original-en'], ['odyssey', 'original-en']]) {
  const { context, page, errors } = await openReader({ title: true, book, edition, paragraph: 0 })
  const title = page.getByTestId('nr-title-page').first()
  const both = title.getByTestId('nr-title-compare')
  await both.waitFor({ timeout: 15000 })
  await both.click()
  if (book === 'frankenstein') {
    const picked = () => title.locator('.nr-tp-pill[aria-pressed="true"]').evaluateAll(buttons => buttons.map(button => button.dataset.testid))
    ok('Title: Read both is the only selected pill, with no picker', JSON.stringify(await picked()) === '["nr-title-compare"]' && !await page.getByTestId('nr-compare-picker').count() && (await read(page, book)).layout === 'spread')
    await shot(page, 'title-both')
    await title.getByTestId('nr-edition-pill').first().click()
    ok('Title: choosing a single edition cancels Read both', JSON.stringify(await picked()) === '["nr-edition-pill"]')
    await both.click()
    await page.keyboard.press('ArrowRight')
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrLayout === 'compare', null, { timeout: 30000 })
    await settle(page)
    const result = await read(page, book)
    ok('Title: the turn opens the two editions at the first page', result.edition === edition && result.compareEdition === 'modern-en' && result.chapter === '1' && paragraphOf(result) === 0 && !await title.isVisible(), result)
    await shot(page, 'title-pair-turned')
  } else {
    await page.getByTestId('nr-compare-picker').waitFor({ timeout: 15000 })
    ok('Title: three editions open the chooser and exclude the unaligned verse version', await title.isVisible() && await title.getByTestId('nr-edition-pill').count() === 3 && JSON.stringify(await page.getByTestId('nr-compare-option').evaluateAll(rows => rows.map(row => row.dataset.option))) === '["modern-en"]')
    await shot(page, 'title-many')
    await page.keyboard.press('Escape')
    await page.getByTestId('nr-compare-picker').waitFor({state:'detached'})
    ok('Title: dismissing the chooser keeps the title', await title.isVisible())
  }
  ok(`Title: ${book}, no page errors`, errors.length === 0, errors)
  await context.close()
}

// ---- CF1, CF3, CF5: Moby-Dick in the margin reader, two editions ----------------------------------------------------
{
  const { context, page, errors } = await openReader()
  const start = await read(page)
  ok('CF1: opened in the margin reader at paragraph 12 in Modern English', start.layout === 'margin' && paragraphOf(start) === 12 && start.edition === 'modern-en', start)
  await openEditionPanel(page)
  const both = await page.evaluate(() => {
    const row = document.querySelector('[data-testid="nr-edition-row"] [data-testid="nr-edition-label"]')
    const line = document.querySelector('[data-testid="nr-edition-both"]')
    const label = line?.querySelector('.nr-edition-label')
    const face = element => { if (!element) return null; const style = getComputedStyle(element); return [style.fontFamily, style.fontSize, style.fontStyle, style.fontWeight, style.color].join(' | ') }
    return { text: line?.textContent ?? null, icon: line ? line.querySelectorAll('svg').length : null, row: face(row), line: face(label) }
  })
  ok('CF1: "Read both side by side" is there', both.text === 'Read both side by side', both)
  ok('CF1: it is in the edition rows\' own type', !!both.row && both.row === both.line, both)
  ok('CF1: it has no icon', both.icon === 0, both)
  await shot(page, 'after-1-edition-picker')
  await page.click('[data-testid="nr-edition-both"]')
  await page.waitForSelector('[data-testid="nr-compare-picker"]', { timeout: 15000 })
  await page.waitForTimeout(500)
  const chooser = await page.evaluate(() => ({
    options: [...document.querySelectorAll('[data-testid="nr-compare-option"]')].map(option => ({ key: option.dataset.option, on: option.getAttribute('aria-checked') })),
    left: document.querySelector('[data-testid="nr-compare-left"]')?.textContent ?? null,
    close: !!document.querySelector('[data-testid="nr-panel-close"]'),
    back: !!document.querySelector('[data-testid="nr-panel-back"]'),
    expanded: document.querySelector('[data-testid="nr-header-edition"]')?.getAttribute('aria-expanded') ?? null,
  }))
  const stillOne = await read(page)
  ok('CF1: the chooser opens, not Compare', stillOne.layout === 'margin', stillOne)
  ok('CF1: two editions, the chooser opens with the one partner chosen', chooser.options.length === 1 && chooser.options[0].key === 'original-en' && chooser.options[0].on === 'true', chooser)
  ok('CF1: the left page is the edition read', /Modern English/.test(chooser.left || ''), chooser)
  ok('CF1: opened from the edition part, its head has × only and the edition part is open', chooser.close && !chooser.back && chooser.expanded === 'true', chooser)
  await shot(page, 'after-2-chooser')
  await page.click('[data-testid="nr-compare-go"]')
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') === 'compare', null, { timeout: 30000 })
  await settle(page)
  const compare = await read(page)
  ok('CF1: one press on Compare opens Compare at paragraph 12', compare.layout === 'compare' && paragraphOf(compare) === 12 && compare.chapter === '1', compare)
  ok('CF1: the stored place is Moby-Dick chapter 1 paragraph 12', compare.stored?.chapterNumber === 1 && compare.stored?.paragraphIndex === 12, compare.stored)

  await openEditionPanel(page)
  const exitLine = await page.evaluate(() => ({ one: document.querySelector('[data-testid="nr-edition-one"]')?.textContent ?? null, both: document.querySelectorAll('[data-testid="nr-edition-both"]').length }))
  ok('CF3: in Compare the edition panel offers "Read one edition" and not side by side', exitLine.one === 'Read one edition' && exitLine.both === 0, exitLine)
  await shot(page, 'after-3-compare-exit')
  await page.click('[data-testid="nr-edition-one"]')
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') === 'margin', null, { timeout: 30000 })
  await settle(page)
  const single = await read(page)
  ok('CF3: one press returns to the margin reader in the left page\'s edition', single.layout === 'margin' && single.edition === 'modern-en' && /Modern English/.test(single.edPart || ''), single)
  ok('CF3: at the same paragraph', paragraphOf(single) === 12 && single.chapter === '1', single)
  ok('CF3: the stored place is Moby-Dick chapter 1 paragraph 12', single.stored?.bookId === 'moby-dick' && single.stored?.chapterNumber === 1 && single.stored?.paragraphIndex === 12, single.stored)

  // CF5: after Compare the bar hides on a downward scroll, to the thin line; it comes back on an upward scroll.
  await wheel(page, 120)
  const hidden = await read(page)
  // Anders 19 Dec: “When you scroll the top bar should not just go transparent, it should not be there.”
  ok('CF5: after Compare, a downward scroll takes the whole bar offscreen', hidden.quiet === 'true'
    && hidden.headerBottom != null && hidden.headerBottom <= 0 && (!hidden.scrollMode || hidden.titleOpacity === 0), hidden)
  ok('CF5: the window spans top to bottom (0 px, no blur mask)',
    hidden.surfaceTop === 0 && (!hidden.surfaceMask || hidden.surfaceMask === 'none'), hidden)
  await shot(page, 'after-5-collapsed-bar')
  await wheel(page, -60, 2)
  const back = await read(page)
  // Scroll mode, owner feedback 18 Dec 2026 (fb18-scroll; replaces D5 of 17 Dec): an upward scroll anywhere in the book
  // brings the bar back. The window returns to its position below the bar.
  ok(back.scrollMode ? 'CF5: Scroll: an upward scroll mid-book brings the bar back with the window under it' : 'CF5: an upward scroll brings the bar back, the window under it again',
    back.scrollMode ? back.quiet === 'false' && back.surfaceTop === 56 && back.titleOpacity === 1 : back.quiet === 'false' && back.headerBottom === 56 && back.surfaceTop === 56, back)

  // CF6: the text stays still on screen as the bar hides and returns. The reader's own scroll is made a known amount
  // (a wheel event marks it as the reader's, then the scroller moves exactly that far), so whatever else a line moves
  // is the bar's doing, and that must be 0 px: hiding on a 30 px scroll down moves every line by exactly -30 px,
  // returning at the pointer moves none, returning on a 50 px scroll up moves every line by exactly +50 px (40 px brings it back since 16 Dec 2026, rule 6.8; it was 10 px of 8).
  await page.mouse.move(720, 520)
  await page.waitForTimeout(400)
  const lines = () => page.evaluate(() => {
    const scroller = document.querySelector('.lab-page-wrap[data-nr-surface] [data-testid="continuous-reader"]')
    const out = []
    for (const p of scroller ? scroller.querySelectorAll('p') : []) {
      const box = p.getBoundingClientRect()
      if (box.height > 0 && box.bottom > 80 && box.top < 820) out.push(box.top)
      if (out.length >= 8) break
    }
    return { ys: out, thin: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-thin') ?? null, quiet: document.querySelector('[data-testid="nr-header"]')?.getAttribute('data-quiet'),
      scrollMode: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-scroll') === '1' }
  })
  const readerScroll = dy => page.evaluate(dy => {
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: dy }))
    const scroller = document.querySelector('.lab-page-wrap[data-nr-surface] [data-testid="continuous-reader"]')
    scroller.scrollTop += dy
  }, dy)
  const moved = (a, b, expected) => a.ys.length > 0 && a.ys.length === b.ys.length
    ? Math.max(...a.ys.map((y, i) => Math.abs(b.ys[i] - y - expected))) : Infinity
  const lit = await lines()
  await readerScroll(30)
  await page.waitForTimeout(700)
  const hid = await lines()
  const hideMove = moved(lit, hid, -30)
  ok('CF6: hiding the bar moves no line (lines moved by the 30 px scroll only, 0 px by the bar)', hid.quiet === 'true' && hid.thin === (hid.scrollMode ? null : '1') && hideMove < 0.01, { bar: hideMove, lit: lit.ys.slice(0, 3), hidden: hid.ys.slice(0, 3), thin: hid.thin })
  await page.mouse.move(720, 20)
  await page.waitForTimeout(700)
  const shown = await lines()
  const showMove = moved(hid, shown, 0)
  ok('CF6: the bar returning at the pointer moves no line (0 px)', shown.quiet === 'false' && shown.thin === null && showMove < 0.01, { bar: showMove, hidden: hid.ys.slice(0, 3), shown: shown.ys.slice(0, 3) })
  await page.mouse.move(720, 520)
  await page.waitForTimeout(300)
  await readerScroll(30)
  await page.waitForTimeout(700)
  const hid2 = await lines()
  // A clear upward scroll: 50 px (one-shot E6 brings the bar back on 40 px up; Scroll mode too since 18 Dec 2026).
  const up = 50
  await readerScroll(-up)
  await page.waitForTimeout(700)
  const back2 = await lines()
  const upMove = moved(hid2, back2, up)
  ok(`CF6: the bar returning on a ${up} px scroll up moves no line beyond the scroll (0 px)`, hid2.thin === (hid2.scrollMode ? null : '1') && back2.quiet === 'false' && back2.thin === null && upMove < 0.01, { bar: upMove, hidden: hid2.ys.slice(0, 3), shown: back2.ys.slice(0, 3) })
  ok('CF1-6: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- CF3: in Compare the left page's edition is changed from the panel, at the same paragraph ----------------------
{
  const { context, page, errors } = await openReader({ prefs: { primaryEdition: 'modern-en', compareEdition: 'original-en', compareOpen: true, compareChosen: true } })
  await page.mouse.move(1300, 20)
  await page.click('[data-testid="nr-header-aa"]')
  await page.click('[data-testid="nr-option"][data-option="compare"]')
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') === 'compare', null, { timeout: 30000 })
  await page.keyboard.press('Escape')
  await settle(page)
  await openEditionPanel(page)
  await page.selectOption('[data-testid="nr-edition-left"]', 'original-en')
  await settle(page)
  const swapped = await read(page)
  ok('CF3: the original chosen for the left page swaps the two, at the same paragraph', swapped.layout === 'compare' && swapped.edition === 'original-en' && swapped.compareEdition === 'modern-en' && paragraphOf(swapped) === 12, swapped)
  if (!await page.locator('[data-testid="nr-edition-one"]').count()) await openEditionPanel(page)
  await page.click('[data-testid="nr-edition-one"]')
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') === 'margin', null, { timeout: 30000 })
  await settle(page)
  const got = await read(page)
  ok('CF3: in Compare, "Read one edition" after the swap reads the original alone in the margin reader', got.layout === 'margin' && got.edition === 'original-en', got)
  ok('CF3: at the same paragraph, stored as Moby-Dick chapter 1 paragraph 12', paragraphOf(got) === 12 && got.stored?.chapterNumber === 1 && got.stored?.paragraphIndex === 12, got)
  ok('CF3 (row): no page error', errors.length === 0, errors)
  await context.close()
}

// ---- CF4: Aa offers Compare from the original -------------------------------------------------------------------------
{
  const { context, page, errors } = await openReader({ edition: 'original-en' })
  await page.mouse.move(1300, 20)
  await page.click('[data-testid="nr-header-aa"]')
  await page.waitForSelector('[data-testid="nr-option"][data-option="margin"]', { timeout: 15000 })
  await page.waitForTimeout(400)
  const layouts = await page.$$eval('[data-testid="nr-option"]', options => options.map(option => option.dataset.option).filter(option => ['margin', 'two-page', 'compare'].includes(option)))
  const edition = (await read(page)).edition
  ok('CF4: Aa › Layout offers Compare while the original is read', edition === 'original-en' && layouts.includes('compare'), { edition, layouts })
  await shot(page, 'after-4-aa-original')
  ok('CF4: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- CF2: more than two editions that line up: the Bible's four translations ---------------------------------------
{
  const { context, page, errors } = await openReader({ book: 'bible', edition: 'bsb-en', paragraph: 3, prefs: { primaryEdition: 'bsb-en', compareEdition: 'kjv-en', compareOpen: true, compareChosen: true } })
  const start = await read(page, 'bible')
  await openEditionPanel(page)
  await page.click('[data-testid="nr-edition-both"]')
  await page.waitForSelector('[data-testid="nr-compare-picker"]', { timeout: 15000 })
  await page.waitForTimeout(500)
  const options = await page.$$eval('[data-testid="nr-compare-option"]', all => all.map(option => ({ key: option.dataset.option, on: option.getAttribute('aria-checked') })))
  const got = await read(page, 'bible')
  ok('CF2: more than two editions, "Read both side by side" opens the chooser, not Compare', got.layout === start.layout && got.layout !== 'compare', { start, got })
  ok('CF2: the chooser offers every partner, the stored one chosen', options.length >= 3 && options.filter(option => option.on === 'true').map(option => option.key).join() === got.compareEdition, { options, stored: got.compareEdition })
  ok('CF2: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- CF7: a letter's address is not the first line of its prose ---------------------------------------------------
{
  const { context, page, errors } = await openReader({ book: 'frankenstein', fresh: true, paragraph: 0, edition: 'original-en',
    prefs: { primaryEdition: 'original-en', compareEdition: 'modern-en', compareChosen: true } })
  await page.setViewportSize({ width: 1422, height: 750 })
  await page.mouse.move(1300, 20)
  await page.click('[data-testid="nr-header-aa"]')
  ok('CF7: the Appearance label cannot pick up the reading selection', await page.locator('.nr-header-aa').evaluate(el => getComputedStyle(el).userSelect === 'none'))
  await page.click('[data-testid="nr-option"][data-option="compare"]')
  await page.waitForSelector('.lab-book-col-compare [data-compare-paragraph="2"]')
  await page.keyboard.press('Escape')
  await settle(page)
  const { heads, openings } = await page.evaluate(() => {
    const head = document.querySelector('[data-testid="nr-chapter-head"]')
    const heads = [...head.querySelectorAll('.nr-head-chapter')].map(el => {
      const text = el.firstElementChild ?? el
      const { width, height, top } = text.getBoundingClientRect()
      return [text.textContent, getComputedStyle(text).textTransform, width, height, top]
    })
    const openings = ['data-paragraph', 'data-compare-paragraph'].map((attr, i) => {
      const box = head.querySelector(i ? '.nr-head-twin .nr-initial' : ':scope > .nr-initial').getBoundingClientRect()
      const [address, date, body] = [0, 1, 2].map(n => head.parentElement.querySelector(`.lab-hearing-line[${attr}="${n}"]`))
      const first = line => line.querySelector('.lab-hearing-word').getBoundingClientRect()
      const intact = [address, date].every(line => Math.abs(first(line).left - box.left) < 3 &&
        parseFloat(getComputedStyle(line, '::first-letter').fontSize) > 0 && getComputedStyle(line).fontStyle === 'italic')
      return { intact, cap: box.top, dateEnd: first(date).bottom, prose: first(body).top,
        gap: first(body).left - box.right, letter: getComputedStyle(body, '::first-letter').fontSize }
    })
    return { heads, openings }
  })
  ok('CF7: both headings have identical text, case, size and baseline', heads.length === 2 && heads[0].every((v, i) =>
    typeof v === 'string' ? v === heads[1][i] : Math.abs(v - heads[1][i]) < 1), heads)
  ok('CF7: both addresses start with a visible T and the datelines precede the initials', openings.every(o => o.intact && o.dateEnd <= o.cap + 1), openings)
  ok('CF7: each engraved Y replaces the first letter beside its own prose', openings.every(o =>
    o.letter === '0px' && o.gap > 0 && o.gap < 25 && Math.abs(o.cap - o.prose) < 16), openings)
  ok('CF7: a new account has no tip crowding the address', await page.locator('.nr-first-hint').count() === 0)
  ok('CF7: no page error', errors.length === 0, errors)
  await shot(page, 'frankenstein-letter-compare')
  await context.close()
}

await browser.close()
server.close()
const failed = results.filter(pass => !pass).length
console.log(`${results.length - failed} of ${results.length} compare-flow checks passed`)
process.exit(failed ? 1 : 0)
