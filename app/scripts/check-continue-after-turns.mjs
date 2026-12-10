#!/usr/bin/env node
/**
 * Continue lists a book only after three page turns in it (Anders, 10 Dec 2026; src/preReader/continueGate.ts).
 * In headless Chromium, on the built dist, in the three layouts of the new reader (the spread, the Margin reader, the
 * phone page), each in a fresh browser:
 *   1. open a book and close it: the library's Continue (its reading table, window.__library2Reading) does not list it,
 *      and the place the reader opened at is kept;
 *   2. two page turns: still not listed; the place is saved from the first turn;
 *   3. the third turn: listed;
 * and a book already on Continue (its place from yesterday, before the rule) opened and closed again with no turn
 * stays listed.
 * Built dist, every /api/ and every other host stubbed, signed out; headless, muted.
 * Run after `npm run build` from app/: node scripts/check-continue-after-turns.mjs
 * CONTINUE_TURNS_SHOTS=<dir> also writes screenshots.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.CONTINUE_TURNS_DIST || path.join(HERE, '..', 'dist'))
const SHOTS = process.env.CONTINUE_TURNS_SHOTS || ''
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-continue-after-turns: no ${DIST}/app.html; run npm run build`); process.exit(2) }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav' }
const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.startsWith('/api/')) {
    const body = pathname === '/api/edition-patches' ? '[]' : '{}'
    res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(body); return
  }
  if (pathname === '/library' || pathname === '/library/') pathname = '/lab/library_2/index.html'
  if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
  if (pathname.endsWith('/')) pathname += 'index.html'
  const file = path.join(DIST, pathname)
  if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' })
    fs.createReadStream(file).pipe(res)
    return
  }
  if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(DIST, 'app.html')).pipe(res); return }
  res.writeHead(404); res.end()
})
await new Promise(resolve => server.listen(Number(process.env.CONTINUE_TURNS_PORT || 0), '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const BOOK = 'moby-dick'
const LAYOUTS = [
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
  { name: 'margin', phone: false, query: 'layout=desktop&view=margin' },
  { name: 'phone', phone: true, query: 'layout=phone' },
]

async function newContext(layout, stored = null) {
  const context = await browser.newContext({ viewport: layout.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: layout.phone, isMobile: layout.phone, deviceScaleFactor: layout.phone ? 2 : 1, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ stored, book }) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (stored && !sessionStorage.getItem('qa:stored-set')) {
      localStorage.setItem('tinct-lab-position', JSON.stringify(stored))
      sessionStorage.setItem('qa:stored-set', '1')
    }
    // The book opens at paragraph 12 of chapter 1, as a book link opens it.
    if (!stored && !sessionStorage.getItem('qa:handoff-set') && location.pathname === '/reader') {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: book, primaryEditionKey: 'original-en', savedPlace: { bookId: book, chapterNumber: 1, paragraphIndex: 12, wordIndex: 0, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { stored, book: BOOK })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, errors }
}

const readerUrl = layout => `${origin}/reader?${layout.query}&sharedReader=1&newReader=1`
const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
const stored = page => page.evaluate(id => {
  try { return JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[id] ?? null } catch { return null }
}, BOOK)
const gate = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tinct:continue-gate:guest') || 'null') } catch { return null } })
async function turn(page, layout) {
  if (layout.name === 'margin') { await page.mouse.move(700, 450); await page.mouse.wheel(0, 700) }
  else await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(1100)
}
/** The library's Continue: the books its reading table lists, once it has settled. */
async function continueList(page, label) {
  await page.goto(`${origin}/library`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__library2Reading && window.__tinctLibraryTwoReading && document.documentElement.classList.contains('library-ready'), null, { timeout: 60000 })
  await page.waitForTimeout(2500)
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${label}.png`) })
  return page.evaluate(() => (window.__library2Reading?.reading || []).map(book => book.bookId))
}

for (const layout of LAYOUTS) {
  // 1. Open and close.
  {
    const { context, page, errors } = await newContext(layout)
    await page.goto(readerUrl(layout), { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(2500)
    const opened = await stored(page)
    const listed = await continueList(page, `${layout.name}-1-opened`)
    ok(`${layout.name}: opened and closed, the book is not on Continue`, !listed.includes(BOOK), listed)
    ok(`${layout.name}: opened and closed, its place is kept`, opened?.chapterNumber === 1 && Math.abs((opened?.paragraphIndex ?? -9) - 12) <= 1, opened && [opened.chapterNumber, opened.paragraphIndex])
    ok(`${layout.name}: opened and closed, no page error`, errors.length === 0, errors)
    await context.close()
  }
  // 2 and 3. Two turns, then the third.
  {
    const { context, page, errors } = await newContext(layout)
    await page.goto(readerUrl(layout), { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(2500)
    const before = await stored(page)
    await turn(page, layout)
    const afterOne = await stored(page)
    ok(`${layout.name}: the first turn saves the place, as always`, !!afterOne && afterOne.bookId === BOOK && (afterOne.updatedAt > (before?.updatedAt ?? 0)) && (afterOne.chapterNumber > 1 || afterOne.paragraphIndex >= 12), { before: before && [before.paragraphIndex, before.updatedAt], after: afterOne && [afterOne.chapterNumber, afterOne.paragraphIndex, afterOne.updatedAt] })
    await turn(page, layout)
    const afterTwo = await gate(page)
    ok(`${layout.name}: two turns are counted, the book not yet listed`, afterTwo?.turns?.[BOOK] === 2 && !afterTwo?.books?.[BOOK], afterTwo)
    const listedTwo = await continueList(page, `${layout.name}-2-two-turns`)
    ok(`${layout.name}: after two turns the book is not on Continue`, !listedTwo.includes(BOOK), listedTwo)
    await page.goto(readerUrl(layout), { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(2500)
    await turn(page, layout)
    const afterThree = await gate(page)
    ok(`${layout.name}: the third turn lists the book`, typeof afterThree?.books?.[BOOK] === 'number', afterThree)
    const listedThree = await continueList(page, `${layout.name}-3-three-turns`)
    ok(`${layout.name}: after three turns the book is on Continue`, listedThree.includes(BOOK), listedThree)
    ok(`${layout.name}: turns, no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// A book already on Continue (read yesterday, before the rule) is opened and closed with no turn: it stays.
{
  const layout = LAYOUTS[0]
  const yesterday = Date.now() - 86_400_000
  const place = { bookId: BOOK, headerBook: 'Moby-Dick', chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 12, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'original-en', updatedAt: yesterday, deviceId: 'qa-device', rev: 1 }
  const record = { books: { [BOOK]: place }, finished: {}, hidden: {}, owner: null, lastSettledBookId: BOOK, lastSettledAt: yesterday, updatedAt: yesterday, deviceId: 'qa-device' }
  const { context, page, errors } = await newContext(layout, record)
  const before = await continueList(page, 'already-1-before')
  ok('already on Continue: listed before it is opened', before.includes(BOOK), before)
  await page.goto(readerUrl(layout), { waitUntil: 'domcontentloaded' })
  await ready(page)
  await page.waitForTimeout(2500)
  const renewed = await stored(page)
  const after = await continueList(page, 'already-2-after')
  ok('already on Continue: opened and closed with no turn, still listed', after.includes(BOOK), { after, renewedAt: renewed?.updatedAt, yesterday })
  ok('already on Continue: no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close()
server.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
