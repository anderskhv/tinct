#!/usr/bin/env node
/**
 * The place is never lost across the new reader's switch (docs/design/reader-redesign/build/TESTS.md § 3).
 * Slice S0 adds the cases that need no new surface:
 *   P13  Old and new reader share one place: open at paragraph 12 with the switch on, reload with newReader=0;
 *        then the reverse. Both open at paragraph 12, and no stored place record differs in shape.
 *   P14  Sign-out keeps the switch and clears reading data. The reader's sign-out path is clearLocalUserData()
 *        (src/services/storage.ts); src/services/storage.newReader.test.ts proves it, and RELEASE.md § 4 check R8
 *        proves it on production with a real test account. Here: the switch survives the reader's own reloads.
 * Later slices add P1–P12 in three layouts. Built dist, every /api/ and every other host stubbed; headless, muted.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_PLACE_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-place: no ${DIST}/app.html; run npm run build`); process.exit(2) }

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

async function openContext(phone) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(() => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 12, wordIndex: 0, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  })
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
  const place = record && record.books ? record.books['moby-dick'] : null
  return {
    newReader: document.documentElement.getAttribute('data-new-reader'),
    chapter: root?.dataset.chapter ?? null,
    place: root?.dataset.place ?? null,
    stored: place ? { chapterNumber: place.chapterNumber, paragraphIndex: place.paragraphIndex, keys: Object.keys(place).sort() } : null,
    switchValue: localStorage.getItem('tinct:new-reader'),
  }
})
const paragraphOf = got => got.place ? Number(got.place.split(':')[0]) : null

for (const phone of [false, true]) {
  const name = phone ? 'phone' : 'desktop'
  for (const [first, second] of [['1', '0'], ['0', '1']]) {
    const { context, page, errors } = await openContext(phone)
    const base = `${origin}/reader?layout=${name}&sharedReader=1${phone ? '' : '&view=two-page'}`
    await page.goto(`${base}&newReader=${first}`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(2500)
    const before = await read(page)
    await page.goto(`${base}&newReader=${second}`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(1500)
    const after = await read(page)
    const label = `${name} P13: switch ${first === '1' ? 'on → off' : 'off → on'}`
    ok(`${label}: opened at paragraph 12`, paragraphOf(before) === 12 && before.chapter === '1', before)
    ok(`${label}: the place is saved there`, before.stored?.chapterNumber === 1 && before.stored?.paragraphIndex === 12, before.stored)
    ok(`${label}: the other reader opens at paragraph 12`, paragraphOf(after) === 12 && after.chapter === '1', after)
    ok(`${label}: the stored place keeps its shape`, JSON.stringify(before.stored?.keys) === JSON.stringify(after.stored?.keys), { before: before.stored?.keys, after: after.stored?.keys })
    ok(`${label}: the switch is what the address set`, before.newReader === (first === '1' ? '1' : null) && after.newReader === (second === '1' ? '1' : null) && after.switchValue === second, after)
    ok(`${label}: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
server.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
