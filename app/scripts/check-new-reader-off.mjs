#!/usr/bin/env node
/**
 * The new reader's switch: on by default, and the way back to the old reader (docs/design/reader-redesign/build/FLAG.md § 6, § 8; RELEASE.md § 4 R4).
 *
 * Against the built `dist` (served here, every /api/ route and every other host stubbed), or against the origin
 * in TINCT_ORIGIN when that is set (production: marked as Tinct's own traffic, paid routes stubbed):
 *   1. /reader?layout=desktop&sharedReader=1 and /reader?layout=phone&sharedReader=1 with empty storage: the new
 *      reader, nothing stored. With newReader=0: no data-new-reader on <html> or on the reader root, no request
 *      for the new reader's chunk, reader ready.
 *   2. With &newReader=1: the attribute is "1" on both, the parameter is gone from the address, and after a
 *      reload without it the attribute is still "1".
 *   3. With &newReader=0: the attribute is absent after a reload.
 * Headless, muted, isolated contexts; nothing is played and no microphone is asked for.
 */
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { until } from './lib/waits.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_OFF_DIST || path.join(HERE, '..', 'dist'))
const remote = Boolean(process.env.TINCT_ORIGIN)
// The new reader's own files: its lazy chunk and styles (src/lab/newReader/, emitted as assets/newReader*).
const NEW_CHUNK = /\/assets\/newReader[^/]*\.(?:js|css)(?:\?|$)/
const PAID = /\/api\/(?:lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap|lab-voice-[^/]+|voice-session|narration\/.*|dictation|audio-file|audio-manifest)(?:$|\?)/

let server = null
let origin = (process.env.TINCT_ORIGIN || '').replace(/\/+$/, '')
if (!remote) {
  if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-off: no ${DIST}/app.html; run npm run build`); process.exit(2) }
  server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    let pathname = decodeURIComponent(url.pathname)
    if (pathname.startsWith('/api/')) { res.writeHead(404, { 'content-type': 'application/json' }); res.end('{}'); return }
    if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
    const file = path.join(DIST, pathname)
    if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' }[path.extname(file)] || 'application/octet-stream'
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
      fs.createReadStream(file).pipe(res)
      return
    }
    if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(DIST, 'app.html')).pipe(res); return }
    res.writeHead(404); res.end()
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${server.address().port}`
}

const sse = text => 'data: ' + JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } }) + '\n\ndata: {"type":"message_stop"}\n\n'
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--autoplay-policy=user-gesture-required'] }))
const results = []
const ok = (label, pass, detail) => { results.push({ label, pass }); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }

async function openContext(phone) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone,
    deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block' })
  const requests = []
  const errors = []
  context.on('request', request => requests.push(request.url()))
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    // Nothing that costs money, on any origin (RELEASE.md § 4 rule 4).
    if (PAID.test(url.pathname)) {
      if (/\/api\/(lab-chat|chat)$/.test(url.pathname)) return route.fulfill({ contentType: 'text/event-stream', body: sse('A canned answer.') })
      if (url.pathname === '/api/narration/voices') return route.fulfill({ json: { enabled: true, voices: [] } })
      return route.fulfill({ status: 503, json: { error: 'stubbed by check-new-reader-off' } })
    }
    if (url.origin === origin) return route.continue()
    if (remote) return route.continue()
    // Locally nothing leaves the machine: Supabase and every other host get an empty answer.
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname === '/auth/v1/user') return route.fulfill({ status: 401, json: {} })
      if (url.pathname.startsWith('/rest/v1/')) return route.fulfill({ json: [] })
      return route.fulfill({ json: {} })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(() => {
    // A book to open (the library's hand-off), the first time only: a reload keeps what the reader wrote.
    if (!sessionStorage.getItem('qa:handoff-set')) {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone in this check') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  })
  const page = await context.newPage()
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, requests, errors }
}

const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
const marks = page => page.evaluate(() => ({
  html: document.documentElement.getAttribute('data-new-reader'),
  root: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-new-reader') ?? null,
  // The new reader's own bar, drawn by its lazy code: the attribute alone is there even when that code did not load.
  bar: Boolean(document.querySelector('[data-testid="nr-header"]')),
  build: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-build') ?? null,
  search: location.search,
  stored: (() => { try { return localStorage.getItem('tinct:new-reader') } catch { return 'unreadable' } })(),
}))

// The build decides the default (verify-bundle holds it to release/new-reader-rollout.json). On an origin the served
// build is asked, so that a production rolled back to a build from before the rollout passes too.
let defaultOn = true
if (remote) {
  const source = await (await fetch(`${origin}/lab/new-reader-activation.js`, { headers: { 'x-tinct-check': '1' } })).text()
  defaultOn = (await import(`data:text/javascript,${encodeURIComponent(source)}`)).NEW_READER_DEFAULT
  if (typeof defaultOn !== 'boolean') throw new Error('the served build does not say which reader is the default')
}

for (const phone of [false, true]) {
  const name = phone ? 'phone' : 'desktop'
  const base = `${origin}/reader?layout=${name}&sharedReader=1`

  // 1a. On by default: empty storage.
  {
    const { context, page, errors } = await openContext(phone)
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await ready(page)
    const got = await marks(page), mark = defaultOn ? '1' : null, word = defaultOn ? 'on' : 'off (this build)'
    ok(`${name}: ${word} by default, nothing stored`, got.html === mark && got.root === mark && got.bar === defaultOn && got.stored === null, got)
    ok(`${name}: ${word} by default, no page error`, errors.length === 0, errors)
    await context.close()
  }

  // 1b. Off: a device that went back to the old reader.
  {
    const { context, page, requests, errors } = await openContext(phone)
    await page.goto(`${base}&newReader=0`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(1500)
    const got = await marks(page)
    const chunk = requests.filter(url => NEW_CHUNK.test(url))
    ok(`${name}: newReader=0, no data-new-reader`, got.html === null && got.root === null && got.build === null, got)
    ok(`${name}: newReader=0, the new reader's chunk is not requested`, chunk.length === 0, chunk)
    ok(`${name}: newReader=0, no page error`, errors.length === 0, errors)
    await context.close()
  }

  // 2. On, kept across a reload; 3. off again.
  {
    const { context, page, requests, errors } = await openContext(phone)
    await page.goto(`${base}&newReader=1`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    let got = await marks(page)
    ok(`${name}: newReader=1 marks <html> and the reader root`, got.html === '1' && got.root === '1', got)
    ok(`${name}: newReader=1 is gone from the address and stored`, !/newReader=/.test(got.search) && got.stored === '1', got)
    ok(`${name}: with the switch on the root carries the build`, typeof got.build === 'string' && got.build.length > 0, got)
    await until(`${name}: the new reader's chunk to be requested with the switch on`, () => requests.some(url => NEW_CHUNK.test(url)))
    ok(`${name}: with the switch on the new reader's chunk loads`, requests.some(url => NEW_CHUNK.test(url)), requests.filter(url => /assets\//.test(url)).length)
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await ready(page)
    got = await marks(page)
    ok(`${name}: after a reload without the parameter the switch is still on`, got.html === '1' && got.root === '1', got)
    await page.goto(`${base}&newReader=0`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await ready(page)
    got = await marks(page)
    ok(`${name}: newReader=0 turns it off, absent after a reload`, got.html === null && got.root === null && got.stored === '0', got)
    ok(`${name}: no page error with the switch on or off`, errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
if (server) server.close()
const failed = results.filter(result => !result.pass)
console.log(`\n${results.length - failed.length} of ${results.length} checks passed against ${remote ? origin : `${DIST} (local)`}`)
process.exit(failed.length ? 1 : 0)
