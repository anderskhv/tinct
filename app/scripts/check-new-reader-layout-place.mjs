#!/usr/bin/env node
/**
 * The new reader's layout switches keep the place the reader sees, and a deep link to a chapter that does not exist
 * keeps the saved place (one-shot of 16 Dec 2026, group A; UX audit 2 F1 and audit 6 F1).
 *
 *   L1  Margin → Two-page and Margin → Compare open on the page that holds the first line the Margin reader showed
 *       whole. Set up at a page boundary: the spread's first line stands two lines down the Margin reader's screen, so
 *       the line above it (the first one the reader sees) is on the spread before. The Margin reader's own place is
 *       the word at its reading line, a quarter down, and the spread opened after the reader's first line.
 *   L2  Two-page → Margin and Compare → Margin show the place the paged view was at; Two-page ↔ Compare keep it on
 *       the page shown.
 *   L3  Margin → Two-page → Margin with no reading in between opens at the Margin reader's own place again.
 *   D1  /reader?book=frankenstein&chapter=999 with a saved place in chapter 5 opens chapter 5 at that place, the
 *       stored place stays chapter 5, and a plain /reader afterwards opens there too. `chapter=0` and `chapter=abc` too.
 *
 * "Whole" means on screen and not under the top bar, which the Margin reader's text scrolls beneath.
 * Built dist, every /api/ and every other host stubbed; service workers blocked.
 *   node scripts/check-new-reader-layout-place.mjs [--engines chromium,webkit,firefox]
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_PLACE_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-layout-place: no ${DIST}/app.html; run npm run build`); process.exit(2) }
const args = process.argv.slice(2)
const enginesAt = args.indexOf('--engines')
const ENGINES = (enginesAt >= 0 ? args[enginesAt + 1] : 'chromium').split(',').filter(Boolean)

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
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

async function openContext(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(() => {
    try { localStorage.setItem('tinct:selection-actions-used', '1') } catch { /* blocked storage */ }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, errors }
}

const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 90000 })
const key = place => { const [p, w] = String(place).split(':').map(Number); return p * 100000 + w }
const state = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  let stored = null
  try { const b = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.frankenstein; stored = b ? { chapter: b.chapterNumber, place: `${b.paragraphIndex}:${b.wordIndex}` } : null } catch { stored = null }
  return { layout: root?.dataset.nrLayout ?? null, chapter: root?.dataset.chapter ?? null, place: root?.dataset.place ?? null, stored }
})
/** The words a paged view shows (on screen and not covered), first and last; for Compare, the reader's own edition. */
const pagedRange = page => page.evaluate(() => {
  const own = [...document.querySelectorAll('[data-testid="lab-word"][data-paragraph-index][data-word-index]')].filter(word => {
    if (word.closest('[data-compare-side="compare"], .lab-compare-pane, [data-edition-role="compare"]')) return false
    const r = word.getBoundingClientRect()
    if (!(r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight)) return false
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return !!hit && (hit === word || word.contains(hit) || hit.contains(word))
  })
  const at = word => Number(word.dataset.paragraphIndex) * 100000 + Number(word.dataset.wordIndex)
  own.sort((a, b) => at(a) - at(b))
  const name = word => `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
  return own.length ? { first: name(own[0]), last: name(own[own.length - 1]) } : null
})
/** The Margin reader's whole lines on screen: its first word and its last. */
const marginRange = page => page.evaluate(() => {
  const host = document.querySelector('[data-testid="continuous-reader"]')
  if (!host) return null
  const box = host.getBoundingClientRect()
  const chapter = document.querySelector('[data-testid="lab-root"]')?.dataset.chapter
  const scope = host.querySelector(`[data-book-scroll-chapter="${chapter}"]`) ?? host
  const words = [...scope.querySelectorAll('[data-testid="lab-word"][data-paragraph-index][data-word-index]')].filter(word => {
    const r = word.getBoundingClientRect()
    if (!(r.height > 0 && r.top >= box.top - 0.5 && r.bottom <= box.bottom + 0.5)) return false
    // Not under the top bar: the word's own top edge is what the page shows there.
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + 1)
    return !!hit && (hit === word || word.contains(hit) || hit.contains(word))
  })
  const name = word => `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
  return words.length ? { first: name(words[0]), last: name(words[words.length - 1]) } : null
})
/** A paged view lays out its pages after the switch: measure until `holds` (at most a few seconds), then report. */
async function settled(page, measure, holds, ms = 6000) {
  const until = Date.now() + ms
  let got = await measure()
  while (!holds(got) && Date.now() < until) { await page.waitForTimeout(400); got = await measure() }
  return got
}
async function choose(page, layout) {
  await page.mouse.move(720, 450)
  await page.mouse.move(720, 30, { steps: 4 })
  await page.waitForTimeout(400)
  await page.click('[data-testid="nr-header-aa"]')
  await page.waitForSelector(`[data-testid="nr-option"][data-option="${layout}"]`, { timeout: 15000 })
  await page.click(`[data-testid="nr-option"][data-option="${layout}"]`)
  await page.waitForTimeout(2500)
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(1000)
}
/**
 * Wheel the Margin reader until `place` stands `lines` lines below the top of its screen (within a third of a line):
 * the reader's own scrolling, so the place follows it as it would for a reader.
 */
async function wheelToPlace(page, place, lines) {
  const [paragraph, word] = place.split(':')
  for (let attempt = 0; attempt < 8; attempt++) {
    const at = await page.evaluate(({ paragraph, word }) => {
      const host = document.querySelector('[data-testid="continuous-reader"]')
      const chapter = document.querySelector('[data-testid="lab-root"]')?.dataset.chapter
      const scope = host?.querySelector(`[data-book-scroll-chapter="${chapter}"]`) ?? host
      const node = scope?.querySelector(`[data-testid="lab-word"][data-paragraph-index="${paragraph}"][data-word-index="${word}"]`)
      if (!host || !node) return null
      const line = parseFloat(getComputedStyle(node).lineHeight) || node.getBoundingClientRect().height
      return { offset: node.getBoundingClientRect().top - host.getBoundingClientRect().top, line }
    }, { paragraph, word })
    if (!at) return false
    const delta = at.offset - lines * at.line
    if (Math.abs(delta) < at.line / 3) return true
    await page.mouse.move(700, 500)
    await page.mouse.wheel(0, Math.round(delta))
    await page.waitForTimeout(900)
  }
  return false
}

for (const engine of ENGINES) {
  const browser = await markInternal(await playwright[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] }))
  // ---- L1 and L2 ----
  for (const target of ['two-page', 'compare']) {
    const { context, page, errors } = await openContext(browser)
    await page.goto(`${origin}/reader?book=frankenstein&chapter=10&newReader=1&sharedReader=1&layout=desktop&view=two-page`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(3000)
    // A spread inside the chapter, not its opening one.
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500)
    if (target === 'compare') { await choose(page, 'compare'); }
    const paged = await pagedRange(page)
    const pagedState = await state(page)
    // L2: paged → Margin shows the paged view's place.
    await choose(page, 'margin')
    const entered = await marginRange(page)
    const enteredState = await state(page)
    ok(`${engine} L2: ${target} → Margin shows the place the ${target} view was at`,
      !!entered && !!paged && enteredState.chapter === pagedState.chapter && key(entered.first) <= key(pagedState.place) && key(pagedState.place) <= key(entered.last),
      { paged, pagedPlace: pagedState.place, margin: entered })
    // L1: the paged view's first line two lines down; the line above it is the first the reader sees.
    const placed = paged ? await wheelToPlace(page, paged.first, 2) : false
    const seen = await marginRange(page)
    const before = await state(page)
    ok(`${engine} L1 set-up: the ${target} view's first line stands two lines down the Margin reader`, placed && !!seen && key(seen.first) < key(paged.first), { placed, seen, pagedFirst: paged?.first, place: before.place })
    await choose(page, target)
    const opened = await settled(page, () => pagedRange(page), got => !!got && !!seen && key(got.first) <= key(seen.first) && key(seen.first) <= key(got.last))
    const after = await state(page)
    ok(`${engine} L1: Margin → ${target} opens on the page holding the Margin reader's first whole line`,
      !!opened && !!seen && after.chapter === before.chapter && key(opened.first) <= key(seen.first) && key(seen.first) <= key(opened.last),
      { marginFirst: seen?.first, opened, place: after.place })
    ok(`${engine} L1: the stored place is that line's chapter`, after.stored?.chapter === Number(before.chapter), after.stored)
    // L3: straight back to the Margin reader, with no reading in between, it opens at its own place again: a round
    // trip never walks the reader back by the distance between the top line and the reading line.
    if (target === 'two-page') {
      await choose(page, 'margin')
      const back = await settled(page, () => state(page), got => got.place === before.place)
      const backSeen = await marginRange(page)
      ok(`${engine} L3: Margin → Two-page → Margin opens at the Margin reader's own place again`, back.place === before.place && back.chapter === before.chapter, { before: before.place, back: back.place, seen: seen?.first, backSeen: backSeen?.first })
      await choose(page, 'two-page')
      Object.assign(after, await state(page))
    }
    // L2: Two-page ↔ Compare keeps the page.
    const other = target === 'two-page' ? 'compare' : 'two-page'
    await choose(page, other)
    const swapped = await settled(page, () => pagedRange(page), got => !!got && key(got.first) <= key(after.place) && key(after.place) <= key(got.last))
    ok(`${engine} L2: ${target} → ${other} shows the place`, !!swapped && key(swapped.first) <= key(after.place) && key(after.place) <= key(swapped.last), { place: after.place, swapped })
    ok(`${engine} L1, L2 (${target}): no page error`, errors.length === 0, errors)
    await context.close()
  }
  // ---- D1 ----
  {
    const { context, page, errors } = await openContext(browser)
    await page.goto(`${origin}/reader?book=frankenstein&chapter=9&newReader=1&sharedReader=1&layout=desktop&view=two-page`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(3000)
    for (let i = 0; i < 2; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500) }
    const saved = await state(page)
    ok(`${engine} D1 set-up: a place in chapter 9 is saved`, saved.stored?.chapter === 9 && key(saved.stored.place) > 0, saved)
    for (const bad of ['999', '0', 'abc']) {
      await page.goto(`${origin}/reader?book=frankenstein&chapter=${bad}&newReader=1&sharedReader=1&layout=desktop&view=two-page`, { waitUntil: 'domcontentloaded' })
      await ready(page)
      await page.waitForTimeout(3500)
      const got = await state(page)
      ok(`${engine} D1: chapter=${bad} opens the saved place, chapter 9`, got.chapter === '9' && got.place === saved.stored.place, { got, saved: saved.stored })
      ok(`${engine} D1: chapter=${bad} keeps the stored place`, got.stored?.chapter === 9 && got.stored.place === saved.stored.place, got.stored)
    }
    await page.goto(`${origin}/reader?newReader=1&sharedReader=1&layout=desktop&view=two-page`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(3000)
    const plain = await state(page)
    ok(`${engine} D1: a plain /reader afterwards opens the saved place`, plain.chapter === '9' && plain.place === saved.stored.place, plain)
    // A deep link to a chapter that exists still opens that chapter (the documented choice).
    await page.goto(`${origin}/reader?book=frankenstein&chapter=4&newReader=1&sharedReader=1&layout=desktop&view=two-page`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(3000)
    const valid = await state(page)
    ok(`${engine} D1: a link to chapter 4, which exists, opens chapter 4`, valid.chapter === '4', valid)
    // WebKit reports a fetch the navigation cancels as an access-control failure; it is the test's own reload, not the reader.
    const own = errors.filter(message => !(engine === 'webkit' && /due to access control checks\.$/.test(message)))
    ok(`${engine} D1: no page error`, own.length === 0, own)
    await context.close()
  }
  await browser.close()
}
server.close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} checks failed` : `\nall ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
