// Listen from here in an own PDF's original pages (Anders, 16 Nov 2026: parity with the text reader), on a built app
// (dist/) with a PDF the caller supplies (never downloaded, never kept). The PDF is added through the real file picker;
// the account, storage and narration are synthetic, and the player is a silent stand-in whose clock runs on a timer
// (no media is fetched or played, no AI or TTS is called); its clock runs at a tenth of real time so each step can be
// seen where it lands.
// - desktop (Chromium 1280×900) and phone (WebKit iPhone 13; Chromium iPhone 13 when WebKit is missing):
//   Play reads the page; a word selected mid-page and "Listen from here" in the selection bar moves the voice to it;
//   the reader moving away is never pulled back to the voice; after a moment off the voice the two pills show;
//   "Back to the voice" brings the voice's word on screen; "Listen from here" moves the voice to what is on screen and
//   leaves the reader's place where it is.
// - desktop, today's reader and the new one: Play after Pause goes on where the voice stopped; the new reader's player;
//   a highlight made, exported for Readwise, removed and brought back (26 Dec 2026).
//   TINCT_PDF_LISTEN_ONLY=desktop|desktop-new|phone|phone-new runs one part.
//   cd app && npm run build && node scripts/check-pdf-listen-from-here.mjs <file.pdf> [first page] [away page]
//   (TINCT_DIST=<dir> for another build, TINCT_PDF_LISTEN_OUTPUT=<dir> for the screenshots)
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromium, webkit, devices } from '@playwright/test'
import { build } from 'esbuild'
import { markInternal } from './lib/internalTraffic.cjs'

const [filePath, firstArg, awayArg] = process.argv.slice(2)
assert(filePath, 'Supply a local PDF path; this check never downloads documents.')
const FIRST = Number(firstArg || 2), AWAY = Number(awayArg || FIRST + 6)
const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const output = path.resolve(process.env.TINCT_PDF_LISTEN_OUTPUT || 'artifacts/pdf-listen-from-here')
await fs.mkdir(output, { recursive: true })
// The narrator's own words and sentence groups, so the stand-in answers exactly what the reader asks for.
const corePath = path.join(output, 'narrationCore.mjs')
await build({ entryPoints: [path.resolve('src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: corePath, logLevel: 'error' })
const core = await import(`${corePath}?${Date.now()}`)
const fileId = 'e'.repeat(32), owner = 'pdf-listen-fixture-owner'
/** Words a second of the stand-in voice at 1×. */
const WPS = 3
const bundle = (await fs.readdir(path.join(dist, 'assets'))).find(name => /^supabase-.*\.js$/.test(name))
const ref = bundle && /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(await fs.readFile(path.join(dist, 'assets', bundle), 'utf8'))?.[1]
assert(ref, 'built reader must include a synthetic Supabase project reference')
const authKey = `sb-${ref}-auth-token`
const mime = file => ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm' }[path.extname(file)] || 'application/octet-stream')
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (url.pathname === '/qa-seed') { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8"><title>PDF owner fixture</title>'); return }
  // The Worker sends a kept book's Add a book address on to the reader (as check-pdf-real-files.mjs's server does).
  if (url.pathname === '/lab/addbook/' && url.searchParams.has('userBook')) { res.writeHead(308, { Location: '/reader' + url.search }); res.end(); return }
  const file = path.resolve(dist, '.' + (url.pathname === '/reader' ? '/app.html' : decodeURIComponent(url.pathname)))
  if (!file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return }
  try { const body = await fs.readFile(file); res.writeHead(200, { 'Content-Type': mime(file) }); res.end(body) } catch { res.writeHead(404); res.end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

let failures = 0
const ok = (label, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

/** A silent player: its clock runs on a timer and it fires the media events the reader listens to. */
function initScript({ authKey, owner }) {
  localStorage.setItem(authKey, JSON.stringify({ access_token: 'pdf-fixture', refresh_token: 'pdf-fixture', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 36000,
    token_type: 'bearer', user: { id: owner, email: 'pdf@example.test', aud: 'authenticated' } }))
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
  class SilentAudio extends EventTarget {
    constructor() { super(); Object.assign(this, { _src: '', currentTime: 0, duration: NaN, paused: true, ended: false, playbackRate: 1, defaultPlaybackRate: 1, preload: 'auto', muted: true, volume: 1, readyState: 0, networkState: 1, _timer: 0, error: null }) }
    get buffered() { const end = Number.isFinite(this.duration) ? this.duration : 0; return { length: 1, start: () => 0, end: () => end } }
    get src() { return this._src }
    set src(value) {
      this._src = value ? new URL(value, location.href).href : ''
      this.currentTime = 0; this.ended = false
      const m = /-d([\d.]+)\.mp3/.exec(decodeURIComponent(this._src))
      this.duration = m ? Number(m[1]) : 1
      this.readyState = 4
      queueMicrotask(() => { for (const type of ['loadstart', 'durationchange', 'loadedmetadata', 'loadeddata', 'progress', 'canplay', 'canplaythrough']) this.dispatchEvent(new Event(type)) })
    }
    get currentSrc() { return this._src }
    play() {
      this.paused = false; this.ended = false
      clearInterval(this._timer)
      this._timer = setInterval(() => {
        if (this.paused) return
        this.currentTime = Math.min(this.duration, this.currentTime + 0.1 * this.playbackRate * window.__audioRate)
        this.dispatchEvent(new Event('timeupdate'))
        if (this.currentTime >= this.duration) { this.paused = true; this.ended = true; clearInterval(this._timer); this.dispatchEvent(new Event('pause')); this.dispatchEvent(new Event('ended')) }
      }, 100)
      queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
      return Promise.resolve()
    }
    pause() { clearInterval(this._timer); if (!this.paused) { this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) } }
    load() {} canPlayType() { return 'probably' } setAttribute() {} removeAttribute(name) { if (name === 'src') this._src = '' }
  }
  // The voice's clock runs slowly, so where it is can be seen and checked between steps.
  window.__audioRate = 0.1
  window.Audio = SilentAudio
  HTMLMediaElement.prototype.play = async function () { this.muted = true }
  if (window.speechSynthesis) window.speechSynthesis.speak = () => { throw Error('Browser speech must not be used') }
}

async function run(name, browserType, contextOptions, phone, newReader = false) {
  const bytes = await fs.readFile(filePath), sha256 = createHash('sha256').update(bytes).digest('hex'), hex = sha256.slice(0, 24)
  const book = { id: fileId, type: 'pdf', sha256, name: 'document.pdf', title: '', author: '', size: bytes.length, createdAt: '2026-11-16T00:00:00.000Z' }
  let uploaded = false
  const ensured = [], denied = [], errors = []
  const browser = await markInternal(await browserType.launch({ headless: true, ...(browserType === chromium ? { args: ['--mute-audio'] } : {}) }))
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', reducedMotion: 'reduce', ...contextOptions })
  const page = await context.newPage(); page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  if (process.env.PDF_LISTEN_DEBUG) page.on('console', message => console.log(`${name} console: ${message.text().slice(0, 300)}`))
  await context.route(url => url.hostname.endsWith('.supabase.co') || url.origin !== origin || url.pathname.startsWith('/api/'), async route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, OPTIONS', 'Access-Control-Allow-Headers': request.headers()['access-control-request-headers'] || 'authorization, apikey, content-type, x-client-info, prefer' }
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) })
    if (url.hostname.endsWith('.supabase.co')) {
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      if (p === '/auth/v1/user') return json(200, { id: owner, email: 'pdf@example.test', aud: 'authenticated' })
      if (p.startsWith('/rest/v1/')) return json(200, [])
      return json(404, {})
    }
    if (url.origin !== origin) { denied.push(url.origin); return route.abort() }
    if (!p.startsWith('/api/')) return route.continue()
    if (process.env.PDF_LISTEN_DEBUG) console.log(`${name} api: ${request.method()} ${p}${url.search} ${(request.postData() || '').slice(0, 200)}`)
    if (p === '/api/public-books') return json(200, { books: [] })
    if (p === '/api/user-books') {
      if (request.method() === 'POST') { uploaded = true; return json(201, { book }) }
      return json(200, { books: uploaded ? [book] : [] })
    }
    if (p === `/api/user-books/${fileId}`) return route.fulfill({ contentType: 'application/pdf', body: bytes })
    if (p === `/api/user-books/marks/${hex}` || p === `/api/user-books/cards/${hex}`) {
      const kind = p.includes('/marks/') ? 'marks' : 'cards'
      return request.method() === 'GET' ? json(200, { [kind]: [], rev: 0, fileId }) : json(200, { rev: 1, fileId })
    }
    if (p === '/api/user-books/places') return json(200, { places: {} })
    if (/^\/api\/user-books\/(?:places|covers|primers)\//.test(p)) return json(200, { place: null, cover: null, primer: null })
    if (p === '/api/narration/voices') return json(200, { enabled: true, provider: 'grok', ownBooks: true,
      voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
    if (p === '/api/narration/own/ensure') {
      const input = request.postDataJSON()
      assert.equal(input.book, hex, 'only the owned narration route receives the private hex')
      ensured.push(input.paragraphs.map(({ text }) => text.trim().split(/\s+/).slice(0, 3).join(' ')).join(' / '))
      return json(200, { paragraphs: input.paragraphs.map(({ index, text }) => {
        const tokens = core.narrationTokens(text)
        const chunks = core.chunkNarrationTokens(tokens).map(chunk => {
          const duration = (chunk.wordTo - chunk.wordFrom) / WPS
          return { ...chunk, ready: true, hash: `${index}-${chunk.index}`, url: `/api/narration/own/audio?fixture=${index}-${chunk.index}-d${duration}.mp3`, duration,
            words: tokens.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: i / WPS, end: (i + 1) / WPS })), timingsUsable: true }
        })
        return { paragraph: index, status: 'ready', textHash: createHash('sha256').update(tokens.join(' ')).digest('hex'),
          chunkCount: chunks.length, readyChunks: chunks.length, duration: tokens.length / WPS, words: null, timingsUsable: true, chunks, source: 'cache' }
      }) })
    }
    if (p === '/api/narration/own/audio') return route.fulfill({ contentType: 'audio/mpeg', body: Buffer.alloc(128) })
    if (p === '/api/chat' || p.startsWith('/api/voice')) return json(503, { error: 'not in this check' })
    return json(404, { error: 'fixture endpoint unavailable' })
  })
  await page.addInitScript(initScript, { authKey, owner })
  await page.addInitScript(value => localStorage.setItem('tinct:new-reader', value), newReader ? '1' : '0')
  const shot = async label => page.screenshot({ path: path.join(output, `${name}-${label}.png`) })
  /** The reader's view of the pages, the voice's word (the follow mark) and the pills. */
  const look = () => page.evaluate(() => {
    const host = document.querySelector('.pdf-original__scroll'), box = host.getBoundingClientRect()
    const header = document.querySelector('.lab-header')?.getBoundingClientRect(), rail = document.querySelector('.pdf-original-reader__footer')?.getBoundingClientRect()
    const view = { top: Math.max(box.top, header?.bottom ?? box.top), bottom: Math.min(box.bottom, rail && rail.height ? rail.top : box.bottom) }
    const mark = document.querySelector('.pdf-original__follow'), at = mark?.getBoundingClientRect()
    return { scrollTop: Math.round(host.scrollTop), view, follow: at ? { top: Math.round(at.top), bottom: Math.round(at.bottom), page: Number(mark.closest('.pdf-original__page')?.dataset.page) } : null,
      followOnScreen: !!at && at.top >= view.top - 1 && at.bottom <= view.bottom + 1, pills: !!document.querySelector('[data-testid="lab-listen-pills"]') }
  })
  const goToPage = n => page.locator('.pdf-original__scroll').evaluate((host, n) => { const slot = host.querySelector(`.pdf-original__slot[data-page="${n}"]`); host.scrollTop = slot.offsetTop + 40 }, n)
  /** A span in the middle of a page's text, well inside the view: the word the reader selects. */
  const middleSpan = (n, part = 0.5) => page.evaluate(({ n, part }) => {
    const spans = [...document.querySelectorAll(`.pdf-original__page[data-page="${n}"] .pdf-original__text span[data-pdf-item]:not([data-pdf-furniture])`)]
      .filter(span => /\p{L}{4,}/u.test(span.textContent || '') && span.getBoundingClientRect().height > 0)
      .map(span => ({ span, box: span.getBoundingClientRect() })).filter(({ box }) => box.top > Math.min(160, innerHeight / 4) && box.bottom < innerHeight - Math.min(160, innerHeight / 4))
    const chosen = spans[Math.floor(spans.length * part)]
    if (!chosen) return null
    const word = /\p{L}{4,}/u.exec(chosen.span.textContent), index = word.index
    return { item: chosen.span.dataset.pdfItem, word: word[0], index, top: Math.round(chosen.box.top), bottom: Math.round(chosen.box.bottom), left: chosen.box.left, height: chosen.box.height }
  }, { n, part })
  // One word taken with the mouse: dragged over, since a double-click defines it.
  const selectWord = async (n, { item, index, word }) => {
    const at = await page.locator(`.pdf-original__page[data-page="${n}"] .pdf-original__text span[data-pdf-item="${item}"]`).evaluate((node, { index, end }) => {
      const range = document.createRange(); range.setStart(node.firstChild, index); range.setEnd(node.firstChild, end)
      const { left, right, top, height } = range.getBoundingClientRect(); return { left, right, y: top + height / 2 }
    }, { index, end: index + word.length })
    await page.mouse.move(at.left + 1, at.y); await page.mouse.down(); await page.mouse.move(at.right - 1, at.y, { steps: 6 }); await page.mouse.up()
  }
  try {
    await page.goto(`${origin}/qa-seed`)
    await page.addScriptTag({ url: origin + '/lab/wait-ring.js' })
    await page.addStyleTag({ url: origin + '/lab/tinct-ui.css' })
    await page.evaluate(async () => { document.documentElement.classList.add('signed-in'); const { openFileDialog } = await import('/lab/library_2/add-to-tinct.js'); openFileDialog() })
    await page.locator('input[type=file]').setInputFiles(filePath)
    const rights = page.locator('.own-file-rights-box')
    await rights.waitFor({ timeout: 30000 }); await rights.check()
    await page.locator('.own-file-continue').click()
    await page.waitForURL('**/reader?**', { timeout: 45000, waitUntil: 'domcontentloaded' })
    await page.locator('.pdf-original__page canvas').first().waitFor({ timeout: 120000 })
    ok(`${name}: the PDF opens in its original pages`, await page.locator('[data-pdf-original="true"]').count() === 1)
    await shot('01-opened')

    // Play on the first page checked.
    await goToPage(FIRST)
    await page.locator(`.pdf-original__page[data-page="${FIRST}"][data-ready="true"]`).waitFor({ timeout: 45000 })
    await page.waitForTimeout(800)
    // Held sideways the new design's top bar tucks away as the page scrolls: a tap at the top edge brings it.
    if (phone && newReader) {
      await page.touchscreen.tap(330, 6); await page.waitForTimeout(900)
      const bar = await page.getByTestId('nr-header').boundingBox()
      ok(`${name}: a tap at the top edge brings the bar, and opens nothing`, bar.y >= 0 && await page.getByTestId('nr-contents-tab').count() === 0, bar)
    }
    await page.getByRole('button', { name: 'Listen', exact: true }).click()
    await page.waitForFunction(() => !!document.querySelector('.pdf-original__follow'), null, { timeout: 30000 })
    const playing = await look()
    ok(`${name}: Play reads the page in view`, playing.follow?.page === FIRST, playing.follow)
    await shot('02-playing')

    // Select a word mid-page: Listen from here in the selection bar starts the voice there.
    const target = await middleSpan(FIRST)
    assert(target, 'a word mid-page to select')
    if (phone) {
      await page.evaluate(({ item, index, word, n }) => {
        const span = document.querySelector(`.pdf-original__page[data-page="${n}"] .pdf-original__text span[data-pdf-item="${item}"]`), text = span.firstChild
        const range = document.createRange(); range.setStart(text, index); range.setEnd(text, index + word.length)
        const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
        // The finger lifts (a touch screen reads the selection once it rests; this also ends it at once).
        span.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      }, { ...target, n: FIRST })
      if (newReader) {
        await page.getByTestId('nr-selection-bar').waitFor({ timeout: 10000 }); await page.waitForTimeout(300)
        const bar = await page.getByTestId('nr-selection-bar').boundingBox(), size = page.viewportSize()
        ok(`${name}: the library's phone bar is on the screen`, bar.x >= 0 && bar.y >= 0 && bar.x + bar.width <= size.width && bar.y + bar.height <= size.height && await page.locator('.lab-phone-bar').count() === 0, bar)
        await shot('03-selection-bar')
        await page.getByTestId('nr-selection-more').click(); await page.waitForTimeout(400); await shot('03a-more')
        await page.locator('[data-testid="nr-more-row"][data-row="listen"]').click()
      } else {
        await page.getByTestId('lab-pbar-listen').waitFor({ timeout: 10000 })
        await shot('03-selection-bar')
        await page.getByTestId('lab-pbar-listen').click()
      }
    } else {
      const span = page.locator(`.pdf-original__page[data-page="${FIRST}"] .pdf-original__text span[data-pdf-item="${target.item}"]`)
      const box = await span.boundingBox()
      await selectWord(FIRST, target)
      if (newReader) {
        await page.getByTestId('nr-selection-bar').waitFor({ timeout: 10000 }); await page.waitForTimeout(300)
        const bar = await page.getByTestId('nr-selection-bar').boundingBox()
        const gap = Math.max(bar.y - (box.y + box.height), box.y - (bar.y + bar.height))
        ok(`${name}: the library's bar stands beside the selection, not over it`, gap >= 0 && gap < 40 && await page.locator('.lab-dbar').count() === 0, { gap })
        await shot('03-selection-bar')
        await page.getByTestId('nr-selection-more').click(); await page.waitForTimeout(200); await shot('03a-more')
        await page.locator('[data-testid="nr-more-row"][data-row="listen"]').click()
      } else {
        await page.getByTestId('lab-dbar-listen').waitFor({ timeout: 10000 })
        await page.getByTestId('lab-dbar-listen').hover()
        await shot('03-selection-bar')
        await page.getByTestId('lab-dbar-listen').click()
      }
    }
    // Where the voice lands: its word painted on the selected word's line.
    let moved = await look()
    for (let t = 0; t < 40 && !(moved.follow?.page === FIRST && Math.abs(moved.follow.top - target.top) <= target.height); t++) { await page.waitForTimeout(50); moved = await look() }
    ok(`${name}: Listen from here on a selection starts the voice at the selected word ("${target.word}")`,
      moved.follow?.page === FIRST && Math.abs(moved.follow.top - target.top) <= target.height, { follow: moved.follow, word: target })
    ok(`${name}: the selection bar goes once the voice has moved`, await page.locator('[data-testid="lab-desk-bar"], [data-testid="lab-phone-bar"], [data-testid="nr-selection-bar"]').count() === 0)
    await shot('03b-listen-from-selection')

    // Pause, then Play: the voice goes on where it stopped, though the page above is the one at the top of the screen
    // (a reader's report, 26 Dec 2026: it picked up elsewhere).
    if (!phone) {
      const word = () => page.evaluate(() => { const mark = document.querySelector('.pdf-original__follow'); return mark ? { page: Number(mark.closest('.pdf-original__page').dataset.page), top: Math.round(mark.offsetTop), left: Math.round(mark.offsetLeft) } : null })
      await page.locator('.pdf-original__scroll').evaluate((host, n) => { host.scrollTop = host.querySelector(`.pdf-original__slot[data-page="${n}"]`).offsetTop - 160 }, FIRST)
      await page.waitForTimeout(700)
      const heard = await word(), at = (await look()).scrollTop
      const button = name => newReader ? page.getByTestId('nr-ribbon-play') : page.getByRole('button', { name, exact: true })
      await button('Pause').click(); await page.waitForTimeout(600)
      if (newReader) { await shot('03c-paused'); ok(`${name}: the player stays up while paused`, await page.getByTestId('nr-ribbon').count() === 1) }
      await button('Listen').click()
      await page.waitForFunction(() => !!document.querySelector('.pdf-original__follow'), null, { timeout: 15000 }).catch(() => {})
      const again = await word(), now = (await look()).scrollTop
      ok(`${name}: Play after Pause goes on at the same sentence, not at the page on top of the screen`,
        !!heard && again?.page === heard.page && again.top <= heard.top + 40 && again.top >= heard.top - 120, { heard, again })
      ok(`${name}: and the reader's place does not move`, Math.abs(now - at) <= 2, { at, now })
      if (newReader) {
        const ribbon = await page.getByTestId('nr-ribbon').innerText()
        ok(`${name}: the player names the page and its time`, ribbon.includes(`Page ${FIRST}`) && /\d:\d\d/.test(ribbon), ribbon)
        const before = await page.getByTestId('nr-ribbon-time').innerText()
        await page.getByTestId('nr-ribbon-forward').click(); await page.waitForTimeout(500)
        const forward = await page.getByTestId('nr-ribbon-time').innerText()
        await page.getByTestId('nr-ribbon-back').click(); await page.waitForTimeout(500)
        const back = await page.getByTestId('nr-ribbon-time').innerText()
        const seconds = text => { const [m, s] = text.split('/')[0].trim().split(':').map(Number); return m * 60 + s }
        ok(`${name}: skip forward and back move the voice`, seconds(forward) > seconds(before) && seconds(back) < seconds(forward), { before, forward, back })
        await shot('03d-player')
      }

      // A highlight: made, exported for Readwise, clicked and removed, brought back with Undo.
      await page.locator('.pdf-original__scroll').evaluate((host, n) => { host.scrollTop = host.querySelector(`.pdf-original__slot[data-page="${n}"]`).offsetTop + 40 }, FIRST)
      await page.waitForTimeout(500)
      const spot = await middleSpan(FIRST), span = page.locator(`.pdf-original__page[data-page="${FIRST}"] .pdf-original__text span[data-pdf-item="${spot.item}"]`)
      const box = await span.boundingBox(), x = box.x + box.width * (spot.index + 2) / (await span.textContent()).length, y = box.y + box.height / 2
      const marks = () => page.locator(`.pdf-original__page[data-page="${FIRST}"] .pdf-original__highlight`).count()
      const none = await marks()
      await selectWord(FIRST, spot)
      await page.getByTestId(newReader ? 'nr-selection-highlight' : 'lab-dbar-highlight').click()
      await page.keyboard.press('Escape'); await page.waitForTimeout(300)
      ok(`${name}: a word is highlighted`, await marks() === none + 1, { none, now: await marks() })
      if (newReader) { await page.mouse.move(700, 4); await page.waitForTimeout(700); await page.getByTestId('nr-header-chapter').click(); await page.locator('[data-testid="nr-contents-tab"][data-tab="notes"]').click() }
      else await page.getByTestId('lab-header-notebook').click()
      const download = page.waitForEvent('download', { timeout: 10000 })
      await page.getByRole('button', { name: /^Readwise/ }).click()
      const file = await download, csv = await fs.readFile(await file.path(), 'utf8')
      ok(`${name}: the Readwise file has the highlight and its page`, csv.startsWith('Highlight,Title,Author,Note,Location,Date\r\n') && csv.split('\r\n')[1].includes(spot.word) && new RegExp(`,${FIRST},\\d{4}-\\d\\d-\\d\\d `).test(csv), { name: file.suggestedFilename(), csv })
      await page.waitForTimeout(300); await shot('03e-notebook')
      await page.keyboard.press('Escape'); await page.waitForTimeout(500)
      await page.mouse.click(x, y)
      const remove = page.getByTestId(newReader ? 'nr-selection-remove' : 'lab-dbar-remove')
      await remove.waitFor({ timeout: 8000 })
      await shot('03f-remove-highlight')
      await remove.click(); await page.waitForTimeout(400)
      ok(`${name}: Remove highlight removes it`, await marks() === none, { now: await marks() })
      await shot('03g-removed')
      await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(400)
      ok(`${name}: Undo brings it back`, await marks() === none + 1)

      // A note on another word, then Print: the document the browser prints.
      await selectWord(FIRST, await middleSpan(FIRST, 0.2))
      await page.getByTestId(newReader ? 'nr-selection-note' : 'lab-dbar-note').click()
      const field = page.locator('[contenteditable="true"]:visible, textarea:visible').first()
      await field.click(); await page.keyboard.type('Compare with chapter 4.'); await page.keyboard.press('Meta+Enter'); await page.waitForTimeout(500)
      await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; window.printTitle = document.title } })
      const reading = () => page.locator('.pdf-original__scroll').evaluate(node => Math.round(node.scrollTop)), readingAt = await reading()
      if (newReader) { await page.mouse.move(700, 4); await page.waitForTimeout(700) }
      await page.locator(newReader ? '[data-testid="nr-header-t"]' : '[data-testid="lab-super"]').first().click()
      await page.getByRole('button', { name: 'Print', exact: true }).click()
      await page.getByTestId('print-panel').waitFor(); await page.waitForTimeout(500); await shot('03h-print')
      // No window (style D, 27 Dec 2026): in the page's margin, clear of the paper, with the notes stepped aside.
      const seat = await page.evaluate(() => { const panel = document.querySelector('.print-panel'), box = panel.getBoundingClientRect(); return { seat: panel.dataset.seat, left: box.left, right: box.right, paper: Math.max(...[...document.querySelectorAll('.pdf-original__page')].map(node => node.getBoundingClientRect().right)), wide: innerWidth, notes: [...document.querySelectorAll('.source-margin-item')].filter(node => getComputedStyle(node).visibility !== 'hidden').length } })
      ok(`${name}: it stands in the margin, off the page and clear of the notes`, seat.seat === 'margin' ? seat.left > seat.paper && seat.right <= seat.wide && !seat.notes : seat.seat === 'card' && seat.wide - seat.paper < 360, seat)
      await page.getByRole('radio', { name: 'Pages with notes' }).check()
      await page.getByTestId('print-go').click()
      await page.waitForFunction(() => window.printed === 1, null, { timeout: 60000 })
      const paper = await page.evaluate(() => ({ title: window.printTitle, pages: document.querySelectorAll('body > .tinct-print .pr-sheet').length, drawn: [...document.querySelectorAll('body > .tinct-print img')].every(image => image.naturalWidth > 1000), washes: document.querySelectorAll('body > .tinct-print .pr-sheet mark').length, note: document.querySelector('body > .tinct-print .pr-note')?.textContent ?? '' }))
      ok(`${name}: Print prints the marked page, its highlight and its note`, paper.title && paper.title !== 'Tinct' && paper.pages === 1 && paper.drawn && paper.washes >= 1 && paper.note === 'Compare with chapter 4.', paper)
      await page.pdf({ path: path.join(output, `${name}-print.pdf`), preferCSSPageSize: true, format: 'A4' })
      // The browser's print window closed: the choices go with it. Here nothing real was opened, so they are asked for again.
      await page.waitForTimeout(300)
      if (!await page.locator('.print-panel').count()) { await page.keyboard.press('Control+p'); await page.getByTestId('print-panel').waitFor() }
      await page.keyboard.press('Escape'); await page.waitForTimeout(300)
      ok(`${name}: closing it leaves nothing behind`, await page.locator('.print-panel').count() === 0)
      ok(`${name}: the reader's place did not move`, await reading() === readingAt, { before: readingAt, now: await reading() })
    }

    // Print on a phone: opens whole on the screen, closes, and the place stays.
    if (phone) {
      const reading = () => page.locator('.pdf-original__scroll').evaluate(node => Math.round(node.scrollTop))
      if (newReader) { await page.touchscreen.tap(330, 6); await page.waitForTimeout(900) }
      const readingAt = await reading()
      // Not in the t menu, which is a computer's (Anders, 28 Dec 2026): in the Notebook, beside Copy all and Download.
      await page.locator(newReader ? '[data-testid="nr-header-t"]' : '[data-testid="lab-super"]').first().click()
      await page.locator(newReader ? '[data-testid="nr-menu-row"]' : '.lab-super-row-label').first().waitFor()
      ok(`${name}: the t menu has no Print`, await page.getByRole('button', { name: 'Print', exact: true }).count() === 0)
      if (newReader) {
        await page.keyboard.press('Escape'); await page.waitForTimeout(400)
        await page.getByTestId('nr-header-chapter').first().click()
        await page.locator('[data-testid="nr-contents-tab"][data-tab="notes"]').click()
      } else await page.getByTestId('lab-super-row-notebook').click()
      await page.getByRole('button', { name: 'Print', exact: true }).click()
      await page.getByTestId('print-panel').waitFor(); await page.waitForTimeout(400); await shot('03h-print')
      ok(`${name}: the Notebook is closed under Print's choices`, await page.locator('.nr-c, .pdf-original-reader__notebook').count() === 0)
      const seat = await page.evaluate(() => { const panel = document.querySelector('.print-panel'), box = panel.getBoundingClientRect(), go = panel.querySelector('.print-go').getBoundingClientRect(); return { seat: panel.dataset.seat, left: box.left, right: box.right, top: box.top, bottom: box.bottom, go: go.bottom, scrolls: panel.scrollHeight > panel.clientHeight + 1, wide: innerWidth, high: innerHeight } })
      ok(`${name}: Print stands whole on the screen`, seat.left >= 0 && seat.right <= seat.wide + 1 && seat.top >= 0 && seat.bottom <= seat.high + 1 && (seat.go <= seat.high || seat.scrolls), seat)
      await page.locator('.print-cancel').click(); await page.waitForTimeout(300)
      ok(`${name}: Cancel closes it and the reader's place did not move`, await page.locator('.print-panel').count() === 0 && await reading() === readingAt, { before: readingAt, now: await reading() })
    }

    if (phone && newReader) {
      const row = await page.getByTestId('nr-ribbon').boundingBox()
      ok(`${name}: the player spans the screen`, row.x <= 1 && row.width >= page.viewportSize().width - 2, row)
      ok(`${name}: no page errors`, errors.length === 0, errors)
      return
    }

    // The reader moves away: never pulled back; after a moment, the pills.
    const away = async () => {
      if (phone) {
        // A finger's scroll: the page rail's next page, then a touch drag on the pages.
        await page.getByRole('button', { name: 'Next PDF page' }).click()
        await page.locator('.pdf-original__scroll').evaluate((host, n) => {
          host.dispatchEvent(new TouchEvent('touchmove', { bubbles: true }))
          const slot = host.querySelector(`.pdf-original__slot[data-page="${n}"]`); host.scrollTop = slot.offsetTop + 40
        }, AWAY)
      } else {
        await page.mouse.move(640, 450)
        for (let i = 0; i < 12 && (await look()).scrollTop < await page.locator('.pdf-original__scroll').evaluate((host, n) => host.querySelector(`.pdf-original__slot[data-page="${n}"]`).offsetTop, AWAY); i++) await page.mouse.wheel(0, 900)
      }
      await page.waitForTimeout(1500)
    }
    await away()
    const off = await look()
    await page.waitForTimeout(1500)
    const still = await look()
    ok(`${name}: moving away while the voice reads is never pulled back to it`, Math.abs(still.scrollTop - off.scrollTop) <= 2 && !still.followOnScreen, { off: off.scrollTop, still: still.scrollTop })
    ok(`${name}: off the voice, the two pills show`, still.pills
      && await page.getByTestId('lab-back-to-voice').textContent() === '↑ Back to the voice' && await page.getByTestId('lab-listen-from-here').textContent() === '▶ Listen from here')
    await shot('04-away-pills')

    await page.getByTestId('lab-back-to-voice').click()
    await page.waitForTimeout(1500)
    const back = await look()
    ok(`${name}: Back to the voice brings the voice's word on screen`, back.followOnScreen && !back.pills, back)
    await shot('05-back-to-the-voice')

    await away()
    await page.waitForFunction(() => !!document.querySelector('[data-testid="lab-listen-pills"]'), null, { timeout: 10000 })
    const before = await look()
    await page.getByTestId('lab-listen-from-here').click()
    await page.waitForFunction(() => { const mark = document.querySelector('.pdf-original__follow'); return !!mark && mark.getBoundingClientRect().top > 0 && mark.getBoundingClientRect().bottom < innerHeight }, null, { timeout: 15000 })
    await page.waitForTimeout(800)
    const here = await look()
    ok(`${name}: Listen from here moves the voice to what is on screen`, here.followOnScreen && !here.pills, here.follow)
    ok(`${name}: Listen from here leaves the reader's place where it is`, Math.abs(here.scrollTop - before.scrollTop) <= 2, { before: before.scrollTop, after: here.scrollTop })
    await shot('06-listen-from-here')
    ok(`${name}: narration was asked only of the synthetic own-book route`, ensured.length > 0 && !denied.length, { ensured: ensured.slice(0, 6), denied })
    ok(`${name}: no page errors`, !errors.length, errors)
  } catch (error) {
    failures++
    console.log(`FAIL ${name}: ${error.stack || error.message}`)
    await shot('failure').catch(() => {})
  } finally {
    await browser.close()
  }
}

const only = process.env.TINCT_PDF_LISTEN_ONLY
if (!only || only === 'desktop') await run('desktop', chromium, { viewport: { width: 1280, height: 900 } }, false)
if (!only || only === 'desktop-new') await run('desktop-new', chromium, { viewport: { width: 1440, height: 900 } }, false, true)
if (!only || only === 'phone' || only === 'phone-new') {
let phoneEngine = webkit
try { const probe = await webkit.launch({ headless: true }); await probe.close() } catch { phoneEngine = chromium; console.log('WebKit unavailable: the phone runs in Chromium as an iPhone 13') }
const { defaultBrowserType: _engine, ...iphone } = devices['iPhone 13']
const engineName = phoneEngine === webkit ? 'webkit' : 'chromium'
if (only !== 'phone-new') await run(`phone-${engineName}`, phoneEngine, iphone, true)
// The new design reads a PDF with the phone held sideways.
if (only !== 'phone') await run(`phone-new-${engineName}`, phoneEngine, { ...iphone, viewport: { width: 750, height: 342 } }, true, true)
}
server.close()
console.log(failures ? `${failures} failed` : 'all passed', '· screenshots in', output)
process.exit(failures ? 1 : 0)
