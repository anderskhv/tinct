#!/usr/bin/env node
/**
 * The place is never lost in slice S7's parts of the new reader (docs/design/reader-redesign/build/TESTS.md § 3, row
 * S7), with the switch on, on the built dist:
 *   P4   edition changes keep the place: Moby-Dick chapter 1 at paragraph 12 on the spread; the edition panel (F295)
 *        switches original → modern → original; the reader stays on paragraph 12 each time and the stored place keeps
 *        its book, chapter and paragraph
 *   P2c  Compare keeps the place: the spread at paragraph 12 opened as Compare and back (view=compare / two-page)
 *   P7   no cross-book write: every stored place record names Moby-Dick with a chapter of Moby-Dick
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
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-place-s7: no ${DIST}/app.html; run npm run build`); process.exit(2) }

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

async function openContext(place = { paragraphIndex: 12, wordIndex: 0 }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ place }) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct:new-reader', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { place })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, errors }
}

const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
const read = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  let record = null
  try { record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null') } catch { record = null }
  const books = record && record.books ? record.books : {}
  const place = books['moby-dick'] ?? null
  return {
    newReader: document.documentElement.getAttribute('data-new-reader'),
    edition: root?.dataset.edition ?? root?.dataset.primaryEdition ?? null,
    chapter: root?.dataset.chapter ?? null,
    place: root?.dataset.place ?? null,
    stored: place ? { bookId: place.bookId, chapterNumber: place.chapterNumber, paragraphIndex: place.paragraphIndex } : null,
    otherBooks: Object.keys(books).filter(id => id !== 'moby-dick'),
    edPart: document.querySelector('[data-testid="nr-header-edition"]')?.textContent ?? null,
  }
})
const paragraphOf = got => got.place ? Number(got.place.split(':')[0]) : null

// ---- P4: the edition panel switches original → modern → original at paragraph 12 ---------------------------------
{
  const { context, page, errors } = await openContext()
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await ready(page)
  await page.waitForTimeout(2000)
  const start = await read(page)
  ok('P4: opened at paragraph 12 with the switch on', start.newReader === '1' && paragraphOf(start) === 12 && start.chapter === '1', start)
  for (const [key, label] of [['modern-en', 'modern'], ['original-en', 'original']]) {
    await page.click('[data-testid="nr-header-edition"]')
    await page.waitForSelector('[data-testid="nr-panel"][data-panel="edition"]', { timeout: 10000 })
    await page.click(`[data-testid="nr-edition-row"][data-edition="${key}"]`)
    await page.waitForSelector('[data-testid="nr-panel"][data-panel="edition"]', { state: 'detached', timeout: 10000 })
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
    await page.waitForTimeout(2500)
    const got = await read(page)
    ok(`P4: to ${label}, the reader stays on paragraph 12`, paragraphOf(got) === 12 && got.chapter === '1', got)
    ok(`P4: to ${label}, the stored place is Moby-Dick chapter 1 paragraph 12`, got.stored?.bookId === 'moby-dick' && got.stored?.chapterNumber === 1 && got.stored?.paragraphIndex === 12, got.stored)
    ok(`P7: to ${label}, no other book is written`, got.otherBooks.length === 0, got.otherBooks)
  }
  ok('P4: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- P2c: spread → Compare → spread at paragraph 12 -----------------------------------------------------------------
{
  const { context, page, errors } = await openContext()
  for (const view of ['two-page', 'compare', 'two-page']) {
    await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(2500)
    const got = await read(page)
    ok(`P2c: ${view}, paragraph 12 is on the page`, got.chapter === '1' && paragraphOf(got) === 12, got)
    ok(`P2c: ${view}, the stored place is Moby-Dick chapter 1 paragraph 12`, got.stored?.chapterNumber === 1 && got.stored?.paragraphIndex === 12, got.stored)
  }
  ok('P2c: no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close()
server.close()
const failed = results.filter(pass => !pass).length
console.log(`${results.length - failed} of ${results.length} S7 place checks passed`)
process.exit(failed ? 1 : 0)
