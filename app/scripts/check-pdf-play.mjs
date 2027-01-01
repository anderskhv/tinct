// Play on an own PDF's original pages, before any conversion (Anders, 27 Dec 2026: "pressing play here for audio didnt
// work"): it reads from the page the reader is on, or says in words why it cannot. On a built app (dist/), today's reader
// and the new one, with PDFs made here (invented text) and a stand-in voice: no AI or TTS is called.
// - a scan with a text layer, an ordinary PDF from its title page, a cover without text (twice), pictures only
// - pressed before the account has answered; the account out of reach; the voice failing; signed out
// - a phone held upright and sideways; --webkit adds real media elements, whose starts WebKit refuses long after a tap
//   cd app && npm run build && node scripts/check-pdf-play.mjs [--webkit|--firefox] [--only=<texts in a case's name, by commas>]
//   (TINCT_DIST=<dir> for another build, TINCT_PDF_PLAY_OUTPUT=<dir> for the screenshots)
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { chromium, webkit, firefox, devices } from '@playwright/test'
import { build } from 'esbuild'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2), only = args.find(a => a.startsWith('--only='))?.slice(7) ?? ''
const engine = args.includes('--webkit') ? webkit : args.includes('--firefox') ? firefox : chromium
const dist = path.resolve(process.env.TINCT_DIST || 'dist'), output = path.resolve(process.env.TINCT_PDF_PLAY_OUTPUT || 'artifacts/pdf-play')
await fs.mkdir(output, { recursive: true })
const corePath = path.join(output, 'narrationCore.mjs')
await build({ entryPoints: [path.resolve('src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: corePath, logLevel: 'error' })
const core = await import(`${corePath}?${Date.now()}`)
const fileId = 'e'.repeat(32), owner = 'pdf-play-fixture-owner', WPS = 3
const bundle = (await fs.readdir(path.join(dist, 'assets'))).find(name => /^supabase-.*\.js$/.test(name))
const ref = bundle && /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(await fs.readFile(path.join(dist, 'assets', bundle), 'utf8'))?.[1]
assert(ref, 'built reader must include a synthetic Supabase project reference')
const mime = file => ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.wav': 'audio/wav' }[path.extname(file)] || 'application/octet-stream')
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (url.pathname === '/qa-seed') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end('<!doctype html><title>PDF fixture</title>'); return }
  const file = path.resolve(dist, '.' + (url.pathname === '/reader' ? '/app.html' : decodeURIComponent(url.pathname)))
  if (!file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return }
  try { const body = await fs.readFile(file); res.writeHead(200, { 'Content-Type': mime(file) }); res.end(body) } catch { res.writeHead(404); res.end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

/** A PDF of these pages' lines; `scan`: each page is a picture with its words laid over it unseen, as recognised scans are. */
function makePdf(pages, scan, chapters = []) {
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '', '<</Type/Font/Subtype/Type1/BaseFont/Times-Roman>>',
    `<</Type/XObject/Subtype/Image/Width 8/Height 8/ColorSpace/DeviceGray/BitsPerComponent 8/Length 64>>\nstream\n${'~'.repeat(64)}\nendstream`]
  const kids = []
  for (const lines of pages) {
    const words = lines.length ? `BT /F1 12 Tf 15 TL ${scan ? '3 Tr ' : ''}72 700 Td\n${lines.map(line => `(${line.replace(/([\\()])/g, '\\$1')}) Tj T*\n`).join('')}ET\n` : ''
    const body = `${scan || !lines.length ? 'q 612 0 0 792 0 0 cm /I1 Do Q\n' : ''}${words}`
    objects.push(`<</Length ${body.length}>>\nstream\n${body}endstream`)
    objects.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R>>/XObject<</I1 4 0 R>>>>/Contents ${objects.length} 0 R>>`)
    kids.push(`${objects.length} 0 R`)
  }
  objects[1] = `<</Type/Pages/Kids[${kids.join(' ')}]/Count ${kids.length}>>`
  if (chapters.length) {
    const root = objects.length + 1
    objects.push(`<</Type/Outlines/First ${root + 1} 0 R/Last ${root + chapters.length} 0 R/Count ${chapters.length}>>`)
    chapters.forEach(([title, page], i) => objects.push(`<</Title(${title})/Parent ${root} 0 R/Dest[${kids[page - 1]}/Fit]${i ? `/Prev ${root + i} 0 R` : ''}${i < chapters.length - 1 ? `/Next ${root + i + 2} 0 R` : ''}>>`))
    objects[0] = `<</Type/Catalog/Pages 2 0 R/Outlines ${root} 0 R>>`
  }
  let text = '%PDF-1.4\n'; const at = []
  objects.forEach((object, i) => { at.push(text.length); text += `${i + 1} 0 obj\n${object}\nendobj\n` })
  const xref = text.length
  return Buffer.from(`${text}xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`, 'latin1')
}
const prose = (name, n = 14) => Array.from({ length: n }, (_, i) => `${name} line ${i + 1} tells how the lamp keeper walked slowly along the quiet harbour wall.`)
const TITLE = ['The Lamp Keeper', 'An invented essay']
const NAMES = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth']
const files = {
  scan: makePdf([[...TITLE, ...prose('First')], prose('Second'), prose('Third')], true),
  ordinary: makePdf([TITLE, prose('Second'), prose('Third')], false),
  long: makePdf(NAMES.map(name => prose(name)), true),
  chapters: makePdf(NAMES.map(name => prose(name)), true, [['The harbour', 1], ['The lamp', 4], ['The storm', 7]]),
  cover: makePdf([[], prose('Second'), prose('Third')], false),
  pictures: makePdf([[], [], []], false),
}
/** Eight thousand samples a second of silence, for the media elements WebKit really starts. */
const silence = seconds => {
  const n = 8000 * seconds, b = Buffer.alloc(44 + n, 128)
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40)
  return b
}

let failures = 0
const ok = (label, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

/** A silent player whose clock runs on a timer (check-pdf-listen-from-here.mjs), unless real media is asked for. */
function initScript({ real }) {
  if (window.speechSynthesis) window.speechSynthesis.speak = () => { throw Error('Browser speech must not be used') }
  if (real) {
    window.__plays = []
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () { const src = this.src, started = play.call(this); started.then(() => window.__plays.push(['ok', src]), error => window.__plays.push([error.name, src])); return started }
    return
  }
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
  window.__audioRate = 0.1
  window.Audio = SilentAudio
}

const SIZES = { desktop: { viewport: { width: 1440, height: 900 } } }
const { defaultBrowserType: _engine, isMobile, ...iphone } = devices['iPhone 13']
const mobile = engine === firefox ? {} : { isMobile }
SIZES.upright = { ...iphone, ...mobile }
SIZES.sideways = { ...iphone, ...mobile, viewport: { width: 750, height: 342 } }
// WebKit turns a wheel only in a page that is not a mobile one.
SIZES['sideways, wheel'] = { ...iphone, viewport: SIZES.sideways.viewport }
// An iPad says it is a Mac; its touch points tell (the init script below).
const ipad = { hasTouch: true, deviceScaleFactor: 2, screen: { width: 820, height: 1180 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15' }
SIZES['iPad upright'] = { ...ipad, ...mobile, viewport: { width: 820, height: 1106 } }
SIZES['iPad sideways'] = { ...ipad, ...mobile, viewport: { width: 1180, height: 746 } }

async function open(name, { file, size = 'desktop', newReader, guest = false, real = false, untold = false, account = {}, voice = {}, marks = [] }, check) {
  const label = `${newReader ? 'new' : 'today'} ${size} · ${name}`
  if (only && !only.split(',').some(part => label.includes(part))) return
  const bytes = files[file], sha256 = createHash('sha256').update(bytes).digest('hex'), hex = sha256.slice(0, 24)
  const book = { id: fileId, type: 'pdf', sha256, name: 'lamp.pdf', title: 'The Lamp Keeper', author: '', size: bytes.length, createdAt: '2026-12-27T00:00:00.000Z' }
  const spoken = [], outside = [], errors = [], sets = { marks: { list: marks, rev: marks.length ? 1 : 0 }, cards: { list: [], rev: 0 } }
  const browser = await markInternal(await engine.launch({ headless: true, ...(engine === chromium ? { args: ['--mute-audio'] } : {}) }))
  const context = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce', ...SIZES[size] })
  const page = await context.newPage(); page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  await context.route(url => url.origin !== origin || url.pathname.startsWith('/api/'), async route => {
    const request = route.request(), url = new URL(request.url()), p = url.pathname
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, OPTIONS', 'Access-Control-Allow-Headers': request.headers()['access-control-request-headers'] || '*' }, body: JSON.stringify(body) })
    if (url.hostname.endsWith('.supabase.co')) return json(200, p === '/auth/v1/user' ? { id: owner, email: 'pdf@example.test', aud: 'authenticated' } : [])
    if (url.origin !== origin) { outside.push(url.origin); return route.abort() }
    if (p === '/api/user-books') {
      if (account.wait) await new Promise(resolve => setTimeout(resolve, account.wait))
      return account.status ? json(account.status, { error: 'fixture' }) : json(200, { books: [book, ...(untold ? [{ ...book, id: 'second-paper', sha256: 'ab'.repeat(32), title: 'A Second Paper' }] : [])] })
    }
    if (p === `/api/user-books/${fileId}`) return route.fulfill({ contentType: 'application/pdf', body: bytes })
    if (/^\/api\/user-books\/(?:marks|cards)\//.test(p)) {
      const name = p.includes('/marks/') ? 'marks' : 'cards', set = sets[name]
      if (request.method() === 'PUT') { set.list = request.postDataJSON()[name]; set.rev++; }
      return json(200, { [name]: set.list, rev: set.rev, fileId })
    }
    if (p === '/api/user-books/places') return json(200, { places: {} })
    if (/^\/api\/user-books\//.test(p)) return json(200, { place: null, cover: null, primer: null })
    if (p === '/api/public-books') return json(200, { books: [] })
    if (p === '/api/narration/voices') {
      if (voice.wait) await new Promise(resolve => setTimeout(resolve, voice.wait))
      return json(200, { enabled: true, provider: 'grok', ownBooks: true, voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
    }
    if (p === '/api/narration/own/ensure') {
      if (voice.status) return json(voice.status, { error: 'fixture' })
      const input = request.postDataJSON()
      spoken.push(...input.paragraphs.map(({ text }) => text))
      return json(200, { paragraphs: input.paragraphs.map(({ index, text }) => {
        const tokens = core.narrationTokens(text)
        const chunks = core.chunkNarrationTokens(tokens).map(chunk => {
          const duration = (chunk.wordTo - chunk.wordFrom) / WPS
          return { ...chunk, ready: true, hash: `${index}-${chunk.index}`, url: `/api/narration/own/audio?fixture=${index}-${chunk.index}-d${duration}.mp3`, duration,
            words: tokens.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: i / WPS, end: (i + 1) / WPS })), timingsUsable: true }
        })
        return { paragraph: index, status: 'ready', textHash: createHash('sha256').update(tokens.join(' ')).digest('hex'), chunkCount: chunks.length, readyChunks: chunks.length,
          duration: tokens.length / WPS, words: null, timingsUsable: true, chunks, source: 'cache' }
      }) })
    }
    if (p === '/api/narration/own/audio') return route.fulfill({ contentType: 'audio/wav', body: silence(20) })
    return json(404, { error: 'fixture endpoint unavailable' })
  })
  await page.addInitScript(initScript, { real })
  if (size.startsWith('iPad')) await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }); Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' })
  })
  try {
    await page.goto(`${origin}/qa-seed`)
    await page.evaluate(async ({ hex, bytes, owner, fileId, guest, authKey, newReader, untold }) => {
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'book', voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
      if (guest) localStorage.setItem('tinct-addbook:guest-pdf', JSON.stringify({ hex }))
      else localStorage.setItem(authKey, JSON.stringify({ access_token: 'pdf-fixture', refresh_token: 'pdf-fixture', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 36000,
        token_type: 'bearer', user: { id: owner, email: 'pdf@example.test', aud: 'authenticated' } }))
      if (newReader && !untold) localStorage.setItem('tinct:new-reader', '1')
      if (untold) localStorage.setItem(`tinct-addbook:pos:pdf:${'ab'.repeat(12)}`, JSON.stringify({ page: 2, frac: 0, at: Date.now(), edition: 'p' }))
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('tinct-addbook', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'key' })
        request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error)
      })
      await new Promise((resolve, reject) => {
        const tx = db.transaction('books', 'readwrite')
        tx.objectStore('books').put({ key: `pdf:${hex}`, kind: 'pdf', owner: guest ? 'guest' : owner, ...(guest ? {} : { cloudId: fileId }), name: 'lamp.pdf', title: 'The Lamp Keeper', bytes: new Uint8Array(bytes).buffer, addedAt: Date.now() })
        if (untold) tx.objectStore('books').put({ key: `pdf:${'ab'.repeat(12)}`, kind: 'pdf', owner, cloudId: 'second-paper', name: 'second.pdf', title: 'A Second Paper', bytes: new Uint8Array(bytes).buffer, addedAt: Date.now() })
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error)
      })
      db.close()
    }, { hex, bytes: [...bytes], owner, fileId, guest, authKey: `sb-${ref}-auth-token`, newReader, untold })
    await page.goto(`${origin}/reader?userBook=${hex}&sharedReader=1&pages=1${untold ? '' : `&newReader=${newReader ? 1 : 0}`}`)
    const listen = page.getByRole('button', { name: 'Listen', exact: true })
    if (size === 'upright' && newReader) await page.getByTestId('nr-pdf-rotate').waitFor({ timeout: 45000 })
    else await page.locator('.pdf-original__page[data-ready="true"]').first().waitFor({ timeout: 45000 })
    const heard = async words => { for (let i = 0; i < 100 && !spoken.some(text => text.includes(words)); i++) await page.waitForTimeout(100); return spoken.some(text => text.includes(words)) }
    const says = async words => page.locator('.pdf-original-reader__status').filter({ hasText: words }).waitFor({ timeout: 12000 }).then(() => true, () => false)
    await check({ page, listen, spoken, heard, says, label })
    ok(`${label}: no page error, nothing sent elsewhere`, !errors.length && !outside.length, { errors, outside })
  } catch (error) { ok(`${label}: ${error.message.split('\n')[0]}`, false) }
  finally { await page.screenshot({ path: path.join(output, `${label.replace(/[^a-z0-9]+/gi, '-')}.png`) }).catch(() => {}); await browser.close() }
}

const following = page => page.waitForFunction(() => document.querySelector('.pdf-original__follow')?.closest('[data-page]')?.dataset.page, null, { timeout: 15000 }).then(handle => handle.jsonValue(), () => null)
const stop = page => page.getByRole('button', { name: /^(Stop|Pause)/ }).first().click()

for (const newReader of [false, true]) {
  const ready = page => page.waitForTimeout(1200)
  await open('a scan with a text layer', { file: 'scan', newReader }, async ({ page, listen, heard, label }) => {
    await ready(page); await listen.click()
    ok(`${label}: reads page 1`, await heard('First line 1') && await following(page) === '1')
    await stop(page)
    await page.locator('.pdf-original__scroll').evaluate(host => { host.scrollTop = host.querySelector('.pdf-original__slot[data-page="2"]').offsetTop + 10 })
    await ready(page); await listen.first().click()
    ok(`${label}: moved to page 2, Play reads page 2`, await heard('Second line') && await following(page) === '2')
  })
  await open('a title page with little text', { file: 'ordinary', newReader }, async ({ page, listen, heard, label }) => {
    await ready(page); await listen.click()
    ok(`${label}: reads the title`, await heard('Lamp Keeper'))
  })
  await open('a cover without text', { file: 'cover', newReader }, async ({ page, listen, heard, label }) => {
    await ready(page); await listen.click()
    ok(`${label}: reads on from the first page with words`, await heard('Second line 1') && await following(page) === '2')
    await stop(page)
    await page.locator('.pdf-original__scroll').evaluate(host => { host.scrollTop = 0 })
    await ready(page); await listen.first().click()
    ok(`${label}: and again the second time`, await following(page) === '2')
  })
  await open('pictures only', { file: 'pictures', newReader }, async ({ page, listen, says, label }) => {
    await ready(page); await listen.click()
    ok(`${label}: says there is nothing to read aloud, and Play stays`, await says('no text to read aloud') && await listen.count() === 1)
  })
  await open('pressed before the account has answered', { file: 'scan', newReader, account: { wait: 4000 } }, async ({ page, listen, heard, label }) => {
    await listen.click()
    ok(`${label}: the press is taken`, await page.getByRole('button', { name: /^(Stop|Pause)/ }).count() > 0)
    ok(`${label}: starts on its own`, await heard('First line 1') && await following(page) === '1')
  })
  // The page is drawn and its text known before the account answers; Play pressed after both (27 Dec 2026: nothing at all).
  await open('the account answering after the page is drawn', { file: 'scan', newReader, account: { wait: 4000 } }, async ({ page, listen, heard, label }) => {
    await page.waitForTimeout(7000); await listen.click()
    ok(`${label}: reads page 1`, await heard('First line 1') && await following(page) === '1')
  })
  await open('the voice failing', { file: 'scan', newReader, voice: { status: 500 } }, async ({ page, listen, says, label }) => {
    await ready(page); await listen.click()
    ok(`${label}: says read aloud is not available`, await says('Read aloud is not available'))
  })
  await open('signed out', { file: 'scan', newReader, guest: true }, async ({ page, listen, spoken, label }) => {
    await ready(page); await listen.click()
    const sheet = await page.getByText(/free account/i).first().waitFor({ timeout: 8000 }).then(() => true, () => false)
    ok(`${label}: asks for an account, reads nothing`, sheet && !spoken.length)
  })
  await open('sideways', { file: 'scan', size: 'sideways', newReader }, async ({ page, listen, heard, label }) => {
    // The new design's bar tucks away; a tap at the top edge brings it.
    if (newReader) { await ready(page); await page.touchscreen.tap(330, 6) }
    await ready(page); await listen.click()
    ok(`${label}: reads page 1`, await heard('First line 1'))
  })
  await open('upright', { file: 'scan', size: 'upright', newReader }, async ({ page, listen, heard, label }) => {
    await ready(page); await listen.click()
    ok(`${label}: reads page 1`, await heard('First line 1'))
    if (!newReader) return
    const paused = page.getByRole('button', { name: 'Pause', exact: true })
    await paused.click(); await listen.waitFor(); await listen.click()
    ok(`${label}: goes on after a pause`, await paused.waitFor({ timeout: 8000 }).then(() => true, () => false))
    await page.setViewportSize(SIZES.sideways.viewport)
    ok(`${label}: turned sideways, the voice goes on over its page`, await following(page) === '1')
  })
  if (newReader) await open('Explain a figure, turned upright', { file: 'scan', size: 'sideways', newReader }, async ({ page, label }) => {
    const row = page.getByText('Explain a figure', { exact: true }), menu = page.getByTestId('nr-header-t').first(), tool = page.getByTestId('pdf-snip-layer')
    await ready(page); await page.touchscreen.tap(330, 6); await ready(page)
    await menu.click(); await row.click()
    ok(`${label}: sideways the tool opens`, await tool.first().waitFor({ timeout: 8000 }).then(() => true, () => false))
    await page.setViewportSize(SIZES.upright.viewport); await page.getByTestId('nr-pdf-rotate').waitFor(); await ready(page)
    ok(`${label}: turning upright closes it`, await tool.count() === 0)
    await menu.click(); await page.getByTestId('nr-menu-row').first().waitFor()
    ok(`${label}: upright the menu has no such row`, await row.count() === 0)
  })
  // A device that never chose a reader must not be told one by a link: it would keep the new design after a rollback (28 Dec 2026).
  if (newReader) await open('links tell the device nothing', { file: 'scan', newReader, untold: true }, async ({ page, label }) => {
    const kept = () => page.evaluate(() => localStorage.getItem('tinct:new-reader')), book = page.url()
    ok(`${label}: the new reader opens, the switch untouched`, await page.getByTestId('nr-header').count() === 1 && await kept() === null)
    const menu = async () => { await page.getByTestId('nr-header-t').first().click(); await page.getByTestId('nr-menu-row').first().waitFor() }
    for (const [name, press] of [['Back', () => page.getByTestId('nr-header-back').click()],
      ['Library under the title', async () => { await page.getByTestId('nr-header-title').click(); await page.getByTestId('nr-reading-library').click() }],
      ['Another own book under the title', async () => { await page.getByTestId('nr-header-title').click(); await page.locator('[data-testid="nr-reading-row"]').filter({ hasText: 'A Second Paper' }).click() }],
      ['Profile in the menu', async () => { await menu(); await page.locator('[data-testid="nr-menu-row"][data-row="profile"]').click() }]]) {
      const asked = []
      const watch = request => { if (request.isNavigationRequest() && request.frame() === page.mainFrame()) asked.push(request.url()) }
      page.on('request', watch); await press(); await page.waitForURL(url => url.href !== book, { timeout: 15000 }); await page.waitForTimeout(500); page.off('request', watch)
      ok(`${label}: ${name} leaves it untouched`, asked.length > 0 && asked.every(url => !url.includes('newReader')) && await kept() === null, asked)
      await page.goto(book); await page.locator('.pdf-original__page[data-ready="true"]').first().waitFor({ timeout: 45000 })
      ok(`${label}: after ${name} the book opens in the new reader`, await page.getByTestId('nr-header').count() === 1 && await kept() === null)
    }
  })
  // Upright no page is drawn: the page heard must be the one kept (28 Dec 2026: a reload went back to where Play was pressed).
  if (newReader) for (const turned of [false, true]) await open(`${turned ? 'turned upright' : 'opened upright'}, heard to page 3`, { file: 'scan', size: turned ? 'sideways' : 'upright', newReader }, async ({ page, listen, heard, label }) => {
    await ready(page)
    if (turned) { await page.touchscreen.tap(330, 6); await ready(page) }
    await listen.click(); await heard('First line 1')
    if (turned) { await following(page); await page.setViewportSize(SIZES.upright.viewport); await page.getByTestId('nr-pdf-rotate').waitFor() }
    await page.evaluate(() => { window.__audioRate = 8 })
    await heard('Third line 1')
    const place = hex => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.includes(hex) && /"edition":"p"/.test(localStorage.getItem(key)))) || '{}').page
    const hex = new URL(page.url()).searchParams.get('userBook')
    const kept = await page.waitForFunction(([read, hex]) => new Function(`return (${read})`)()(hex) === 3, [place.toString(), hex], { timeout: 12000 }).then(() => true, () => false)
    ok(`${label}: page 3 is kept as it is heard`, kept, await page.evaluate(place, hex))
    await page.reload(); await page.getByTestId('nr-pdf-rotate').waitFor({ timeout: 45000 })
    await page.setViewportSize(SIZES.sideways.viewport)
    const on = await page.waitForFunction(() => { const host = document.querySelector('.pdf-original__scroll'), slot = host?.querySelector('.pdf-original__slot[data-page="3"]'); return !!slot && slot.getBoundingClientRect().top < host.getBoundingClientRect().bottom - 60 }, null, { timeout: 15000 }).then(() => true, () => false)
    ok(`${label}: reloaded, it opens on page 3`, on)
  })
  // Read away from the voice, then turned upright: the pages heard must not take the reader's place (28 Dec 2026: 4 kept over 8).
  if (newReader) for (const back of [false, true]) await open(`read ${back ? 'back' : 'on'} from the voice, then turned upright`, { file: 'long', size: 'sideways, wheel', newReader }, async ({ page, listen, spoken, heard, label }) => {
    const [from, to] = back ? [7, 2] : [1, 6]
    const hex = new URL(page.url()).searchParams.get('userBook')
    const kept = () => page.evaluate(hex => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.includes(hex) && /"edition":"p"/.test(localStorage.getItem(key)))) || '{}').page, hex)
    const top = () => page.evaluate(() => { const host = document.querySelector('.pdf-original__scroll'), y = host?.getBoundingClientRect().top + 120; return Number([...host?.querySelectorAll('.pdf-original__slot[data-page]') ?? []].find(slot => { const box = slot.getBoundingClientRect(); return box.top <= y && box.bottom > y })?.dataset.page ?? 0) })
    // A rest now and then: Chromium sends one long turn of the wheel to the page it began on, which is put away on the way.
    const wheelTo = async want => {
      const way = await top() < want ? 220 : -220
      await page.mouse.move(375, 200)
      for (let i = 0; i < 80 && await top() !== want; i++) { await page.mouse.wheel(0, way); await page.waitForTimeout(i % 6 === 5 ? 700 : 60) }
      // Well onto the page, not at its edge.
      await page.mouse.wheel(0, way > 0 ? 160 : -60); await page.waitForTimeout(900); return await top() === want
    }
    const upright = async () => { await page.setViewportSize(SIZES.upright.viewport); await page.getByTestId('nr-pdf-rotate').waitFor() }
    const sideways = async () => { await page.setViewportSize(SIZES.sideways.viewport); await page.locator('.pdf-original__page[data-ready="true"]').first().waitFor(); await page.waitForTimeout(1200) }
    const pause = page.getByRole('button', { name: 'Pause', exact: true })
    await ready(page)
    if (back) await wheelTo(from)
    await page.touchscreen.tap(330, 6); await ready(page); await listen.click()
    ok(`${label}: the voice reads page ${from}`, await heard(`${NAMES[from - 1]} line 1`) && await following(page) === String(from))
    ok(`${label}: scrolled to page ${to}`, await wheelTo(to) && await kept() === to, [await top(), await kept()])
    await upright()
    await page.evaluate(() => { window.__audioRate = 8 })
    if (back) {
      await listen.waitFor({ timeout: 60000 })
      ok(`${label}: the voice has ended, page ${to} is kept`, await heard('Ninth line 14') && await kept() === to, await kept())
    } else {
      await heard('Third line 14'); await page.waitForTimeout(1500)
      ok(`${label}: page ${to} is kept while page 3 is heard`, await kept() === to, await kept())
      await page.evaluate(() => { window.__audioRate = 0.1 })
      await sideways(); ok(`${label}: sideways again, on page ${to}`, await top() === to && await kept() === to, [await top(), await kept()])
      await upright(); await page.waitForTimeout(800); await pause.click(); await listen.waitFor()
      ok(`${label}: paused upright, page ${to} is kept`, await kept() === to, await kept())
    }
    await page.reload(); await page.getByTestId('nr-pdf-rotate').waitFor({ timeout: 45000 }); await sideways()
    ok(`${label}: reloaded, it opens on page ${to}`, await top() === to, await top())
    await upright(); await ready(page); spoken.length = 0; await listen.click()
    ok(`${label}: Listen upright reads page ${to}`, await heard(`${NAMES[to - 1]} line`) && !spoken.some(text => text.includes(`${NAMES[to - 2]} line 1 `)), spoken.map(text => text.slice(0, 20)))
    await page.evaluate(() => { window.__audioRate = 8 })
    ok(`${label}: and from there the page heard is kept`, await page.waitForFunction(([hex, to]) => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.includes(hex) && /"edition":"p"/.test(localStorage.getItem(key)))) || '{}').page > to, [hex, to], { timeout: 20000 }).then(() => true, () => false), await kept())
  })
  // Paused, read on, then turned upright: Listen reads the reader's page, not the one paused on.
  if (newReader) await open('paused, read on, then turned upright', { file: 'long', size: 'sideways, wheel', newReader }, async ({ page, listen, spoken, heard, label }) => {
    await ready(page); await page.touchscreen.tap(330, 6); await ready(page); await listen.click(); await heard('First line 1'); await following(page)
    await stop(page); await page.mouse.move(375, 200)
    for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, 220); await page.waitForTimeout(i % 6 === 5 ? 700 : 60) }
    await page.waitForTimeout(900)
    const on = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => /"edition":"p"/.test(localStorage.getItem(key))))).page)
    await page.setViewportSize(SIZES.upright.viewport); await page.getByTestId('nr-pdf-rotate').waitFor(); await ready(page)
    spoken.length = 0; await listen.click()
    const name = NAMES[on - 1]
    ok(`${label}: Listen reads the page read on to (${on})`, on > 3 && await heard(`${name} line`) && spoken[0].startsWith(name), spoken.map(text => text.slice(0, 20)))
  })
  // Opened upright no page is drawn to count them (28 Dec 2026: "Loading contents…" for good, a highlight saved page 1, Print had no pages).
  if (newReader) await open('opened upright, Contents and Notes', { file: 'chapters', size: 'upright', newReader, marks: [{ id: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', page: 6, text: 'lamp keeper walked', color: 'gold', rects: [[0.2, 0.3, 0.3, 0.02]], at: Date.now() }] }, async ({ page, label }) => {
    const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => /"edition":"p"/.test(localStorage.getItem(key)))) || '{}').page)
    const turned = async want => {
      await page.setViewportSize(SIZES.sideways.viewport); await page.locator('.pdf-original__page[data-ready="true"]').first().waitFor(); await ready(page)
      const on = await page.evaluate(() => { const host = document.querySelector('.pdf-original__scroll'), y = host.getBoundingClientRect().top + 120; return [...host.querySelectorAll('.pdf-original__slot[data-page]')].find(slot => slot.getBoundingClientRect().bottom > y)?.dataset.page })
      ok(`${label}: turned sideways, it opens on page ${want}`, on === String(want) && await kept() === want, [on, await kept()])
      await page.setViewportSize(SIZES.upright.viewport); await page.getByTestId('nr-pdf-rotate').waitFor()
    }
    const contents = page.getByTestId('nr-header-chapter')
    await contents.click()
    const rows = page.getByTestId('nr-contents-row')
    ok(`${label}: Contents lists the chapters`, await rows.first().waitFor({ timeout: 10000 }).then(() => true, () => false))
    await page.screenshot({ path: path.join(output, 'contents-upright.png') })
    const want = 7
    await rows.filter({ hasText: 'The storm' }).click(); await page.waitForTimeout(500)
    ok(`${label}: the entry chosen is kept`, await kept() === want, [want, await kept()])
    await turned(want)
    await page.reload(); await page.getByTestId('nr-pdf-rotate').waitFor({ timeout: 45000 }); await ready(page)
    await contents.click(); await page.getByRole('tab').nth(1).click()
    await page.locator('[data-testid="nr-notes-filter"][data-filter="highlights"]').click(); await page.getByText('lamp keeper walked').first().click(); await page.waitForTimeout(500)
    ok(`${label}: a highlight opened keeps its page`, await kept() === 6, await kept())
    await turned(6)
    await page.reload(); await page.getByTestId('nr-pdf-rotate').waitFor({ timeout: 45000 }); await ready(page)
    await page.evaluate(() => { window.print = () => { window.__printed = document.querySelectorAll('[class^="pr-"] img').length } })
    await contents.click(); await page.getByRole('tab').nth(1).click()
    await page.getByTestId('nr-notes-print').click(); await page.locator('.print-pick').last().waitFor()
    await page.getByRole('radio', { name: 'All pages' }).check(); await page.getByTestId('print-go').click()
    const printed = await page.waitForFunction(() => window.__printed, null, { timeout: 30000 }).then(handle => handle.jsonValue(), () => 0)
    ok(`${label}: Print has all nine pages`, printed >= 9, printed)
  })
  await open('paused while the voice is prepared', { file: 'scan', newReader, voice: { wait: 4000 } }, async ({ page, listen, spoken, label }) => {
    await ready(page); await listen.click(); await page.waitForTimeout(300); await stop(page)
    ok(`${label}: Play is back at once`, await listen.first().waitFor({ timeout: 2000 }).then(() => true, () => false))
    await page.waitForTimeout(6000)
    ok(`${label}: nothing starts later`, !spoken.length && await following(page).then(p => p === null), spoken)
  })
  for (const size of ['iPad upright', 'iPad sideways']) {
    const show = async page => { if (newReader && !await page.getByRole('button', { name: /^(Listen|Stop|Pause)$/ }).first().isVisible()) await page.touchscreen.tap(500, 6) }
    await open('Play', { file: 'scan', size, newReader }, async ({ page, listen, heard, label }) => {
      await ready(page); await show(page); await listen.tap()
      ok(`${label}: reads page 1`, await heard('First line 1') && await following(page) === '1')
      await show(page); await stop(page)
      await page.locator('.pdf-original__scroll').evaluate(host => { host.scrollTop = host.querySelector('.pdf-original__slot[data-page="2"]').offsetTop + 10 })
      await ready(page); await show(page); await listen.first().tap()
      ok(`${label}: moved to page 2, Play reads page 2`, await heard('Second line') && await following(page) === '2')
    })
    await open('Play, the account answering late', { file: 'scan', size, newReader, account: { wait: 4000 } }, async ({ page, listen, heard, label }) => {
      await page.waitForTimeout(7000); await show(page); await listen.tap()
      ok(`${label}: reads page 1`, await heard('First line 1') && await following(page) === '1')
    })
  }
  if (newReader) for (const size of ['upright', 'iPad upright', 'iPad sideways']) {
    const show = async page => { if (!await page.getByRole('button', { name: 'Listen', exact: true }).first().isVisible()) await page.touchscreen.tap(500, 6) }
    await open('Convert', { file: 'ordinary', size, newReader }, async ({ page, label }) => {
      const shot = state => page.screenshot({ path: path.join(output, `${label.replace(/[^a-z0-9]+/gi, '-')}-${state}.png`) })
      const button = name => page.getByRole('button', { name, exact: true })
      await ready(page); if (size !== 'upright') await show(page)
      if (size !== 'upright') await page.getByTestId('nr-header-aa').tap()
      await button('Convert to Tinct typeset').waitFor(); await shot('1-rest')
      const box = await button('Convert to Tinct typeset').boundingBox(), view = page.viewportSize()
      ok(`${label}: the button is whole on the screen and tall enough to press`, box.height >= 44 && box.x >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height, box)
      const under = size === 'upright' && (await page.locator('.nr-pdf-rotate').boundingBox()).y
      await page.waitForFunction(() => window.TinctPdfText)
      // The stand-in converter below is this page's: a conversion runs in a worker (pdfConvertClient.ts), so until Try
      // again the worker is refused and the book converts on the main thread, as it does when a worker cannot start.
      await page.evaluate(() => { const text = window.TinctPdfText, convert = text.convert, Real = window.Worker
        window.__Worker = Real
        window.Worker = class extends Real { constructor(url, options) { if (String(url).includes('pdfConvert')) throw new Error('fixture: no worker'); super(url, options) } }
        text.convert = (pdf, options) => window.__let ? convert(pdf, options) : new Promise((_, no) => { window.__no = no; options.onProgress?.(2, 3) }) })
      await button('Convert to Tinct typeset').tap()
      await page.getByTestId('nr-pdf-converting').filter({ hasText: 'Converting page 2 of 3' }).waitFor(); await page.waitForTimeout(400); await shot('2-converting')
      ok(`${label}: one line and one bar while converting`, await page.getByRole('progressbar').count() === 1 && await button('Convert to Tinct typeset').count() === 0)
      if (size === 'upright') ok(`${label}: nothing below it moved`, Math.abs((await page.locator('.nr-pdf-rotate').boundingBox()).y - under) < 1, under)
      await page.evaluate(() => window.__no(new Error('fixture')))
      await button('Try again').waitFor(); await page.waitForTimeout(400); await shot('3-failed')
      ok(`${label}: a failure is told in place`, await page.getByText('This PDF could not be converted.').first().isVisible() && await page.locator('[data-pdf-original="true"]').count() === 1)
      // Which way it converted (pdfConvertClient.ts measures it), kept in the tab: the book opens in a new document.
      await page.evaluate(() => new PerformanceObserver(list => { for (const entry of list.getEntries()) if (entry.name.startsWith('tinct:own-convert:pdf-')) sessionStorage.setItem('pdf-play-converted', (sessionStorage.getItem('pdf-play-converted') ?? '') + entry.name + ' ') }).observe({ type: 'measure' }))
      await page.evaluate(() => { window.__let = true; window.Worker = window.__Worker }); await button('Try again').tap()
      ok(`${label}: Try again opens the Tinct book`, await page.waitForFunction(() => !document.querySelector('[data-pdf-original="true"]') && document.querySelectorAll('[data-testid="lab-word"]').length > 20, null, { timeout: 30000 }).then(() => true, () => false))
      ok(`${label}: and converts it in the worker`, await page.evaluate(() => sessionStorage.getItem('pdf-play-converted')).then(made => made === 'tinct:own-convert:pdf-worker ' || made))
      await page.waitForTimeout(1200)
    })
  }
  // The voice's settings come seven seconds after the tap: a start this late is refused unless the tap unlocked the sound.
  if (engine === webkit) await open('real media, long after the tap', { file: 'scan', newReader, real: true, voice: { wait: 9000 } }, async ({ page, listen, label }) => {
    await listen.click(); await page.waitForTimeout(16000)
    const plays = await page.evaluate(() => window.__plays)
    ok(`${label}: the sound starts`, plays.some(([result, src]) => result === 'ok' && src.includes('/own/audio')), plays)
  })
  if (engine === webkit) await open('real media, pressed long before the account answers', { file: 'scan', newReader, real: true, account: { wait: 9000 } }, async ({ page, listen, label }) => {
    await listen.click(); await page.waitForTimeout(16000)
    const plays = await page.evaluate(() => window.__plays)
    ok(`${label}: the sound starts`, plays.some(([result, src]) => result === 'ok' && src.includes('/own/audio')), plays)
  })
}
// The account out of reach: the services never come up.
for (const newReader of [false, true]) await open('the account out of reach', { file: 'scan', newReader, account: { status: 500 } }, async ({ page, listen, says, heard, label }) => {
  await page.waitForTimeout(1200); await listen.click()
  const told = await says('Reading aloud needs this PDF in your account')
  ok(`${label}: says why, or reads from the copy it knows`, told ? await page.getByRole('button', { name: 'Try again' }).count() === 1 : await heard('First line 1'))
})
server.close()
console.log(failures ? `${failures} failed` : 'all passed', '· screenshots in', output)
process.exit(failures ? 1 : 0)
