// Play on the desktop spread (desktop audit 16 Dec 2026, item 4; one-shot group F, F3):
//   1. no veil: while the ribbon is up, the pages stay paper. The photographed plate lies in its own layer under the
//      book, and the CSS cloth that grows under the pages for the ribbon painted dark teal over the whole spread.
//   2. the header's ▶ becomes ■ only while the voice is actually going (playing or starting), never for a ribbon that
//      only says there is no audio, and not once the voice is paused.
//   3. when the narration service cannot be reached the ribbon says the audio could not start, with Retry, not
//      "No audio for this edition yet".
// Two runs on a built app (dist/), Frankenstein, Modern English, desktop 1440×900 at 2×:
//   - "failing": every /api/ answers 503 (the narration service unreachable, as in the audit);
//   - "available": narration is answered here from the chapter text (ready sentence groups, a silent player).
// Nothing reaches production and no media is fetched or played.
//   cd app && npm run build && node scripts/check-new-reader-play-veil.mjs
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { createServer } from 'node:http'
import { build } from 'esbuild'
import sharp from 'sharp'
import { readChapter } from './lib/chapterFiles.cjs'

const playwright = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test')
const { chromium } = playwright.chromium ? playwright : playwright.default

const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const output = path.resolve(process.env.TINCT_PLAY_VEIL_OUTPUT || 'artifacts/new-reader/play-veil')
await fs.mkdir(output, { recursive: true })
const BOOK = 'frankenstein', EDITION = 'modern-en', WPS = 3

const corePath = path.join(output, 'narrationCore.mjs')
await build({ entryPoints: [path.resolve('src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: corePath, logLevel: 'error' })
const core = await import(`${corePath}?${Date.now()}`)
const chapterParagraphs = n => {
  try { return ((readChapter(dist, `${BOOK}-${EDITION}`, n) || {}).paragraphs || []).map(p => typeof p === 'string' ? p : p?.text ?? '') } catch { return [] }
}

let mode = 'failing'
const readBody = async req => { const parts = []; for await (const part of req) parts.push(part); return Buffer.concat(parts).toString('utf8') }
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  const json = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)) }
  try {
    if (url.pathname.startsWith('/api/')) {
      const body = req.method === 'POST' ? await readBody(req) : ''
      if (mode === 'failing') return json(503, {})
      if (url.pathname === '/api/narration/voices') return json(200, { enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
      if (url.pathname === '/api/narration/ensure') {
        const request = JSON.parse(body || '{}')
        const source = chapterParagraphs(Number(request.chapter))
        return json(200, { generated: 0, paragraphs: (request.paragraphs || []).map(item => {
          const text = core.narrationTextForParagraph(source[item.index] || ''), words = text ? text.split(' ') : []
          const chunks = core.chunkNarrationText(source[item.index] || '').map(chunk => {
            const duration = (chunk.wordTo - chunk.wordFrom) / WPS
            return { ...chunk, ready: true, hash: `${request.chapter}-${item.index}-${chunk.index}`, url: `/api/audio-file?fixture=${request.chapter}-${item.index}-${chunk.index}-d${duration}.mp3`, duration,
              words: words.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: i / WPS, end: (i + 1) / WPS })), timingsUsable: true }
          })
          if (!chunks.length) return { paragraph: item.index, status: 'failed', reason: 'unavailable' }
          return { paragraph: item.index, status: 'ready', textHash: item.textHash || crypto.createHash('sha256').update(text).digest('hex'), chunkCount: chunks.length, readyChunks: chunks.length, duration: words.length / WPS, words: null, timingsUsable: true, chunks, source: 'cache' }
        }) })
      }
      return json(404, {})
    }
    const file = path.resolve(dist, '.' + (url.pathname === '/reader' ? '/app.html' : url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)))
    if (!file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return }
    const data = await fs.readFile(file)
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json' }[path.extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'Content-Type': mime }); res.end(data)
  } catch { if (!res.headersSent) res.writeHead(404); res.end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

let failures = 0
const ok = (label, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

/** A silent player whose clock runs on a timer and fires the media events the reader listens to. */
function silentAudio() {
  class SilentAudio extends EventTarget {
    constructor() { super(); Object.assign(this, { _src: '', currentTime: 0, duration: NaN, paused: true, ended: false, playbackRate: 1, defaultPlaybackRate: 1, preload: 'auto', muted: true, volume: 1, readyState: 0, networkState: 1, _timer: 0 }) }
    get buffered() { const end = Number.isFinite(this.duration) ? this.duration : 0; return { length: 1, start: () => 0, end: () => end } }
    get src() { return this._src }
    set src(value) {
      this._src = value ? new URL(value, location.href).href : ''
      this.currentTime = 0; this.ended = false
      const m = /-d([\d.]+)\.mp3/.exec(decodeURIComponent(this._src))
      this.duration = m ? Number(m[1]) : 1
      this.readyState = 4
      queueMicrotask(() => { for (const type of ['loadstart', 'durationchange', 'loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough']) this.dispatchEvent(new Event(type)) })
    }
    get currentSrc() { return this._src }
    play() {
      this.paused = false; this.ended = false
      clearInterval(this._timer)
      this._timer = setInterval(() => {
        if (this.paused) return
        this.currentTime = Math.min(this.duration, this.currentTime + 0.1 * this.playbackRate)
        this.dispatchEvent(new Event('timeupdate'))
        if (this.currentTime >= this.duration) { this.paused = true; this.ended = true; clearInterval(this._timer); this.dispatchEvent(new Event('pause')); this.dispatchEvent(new Event('ended')) }
      }, 100)
      queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
      return Promise.resolve()
    }
    pause() { clearInterval(this._timer); if (!this.paused) { this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) } }
    load() {}
    canPlayType() { return 'probably' }
    setAttribute() {}
    removeAttribute(name) { if (name === 'src') this._src = '' }
  }
  window.Audio = SilentAudio
  HTMLMediaElement.prototype.play = async function () { this.muted = true }
}

/** Mean luminance (0–255) of both pages' text blocks, from a screenshot. Paper is about 230; the veil was about 70. */
async function leftPageLuminance(page, file) {
  const box = await page.evaluate(() => {
    const book = document.querySelector('[data-testid="nr-book"]')?.getBoundingClientRect()
    return book ? { x: book.left + book.width * 0.1, y: book.top + book.height * 0.15, width: book.width * 0.8, height: book.height * 0.6 } : null
  })
  if (!box) return null
  await page.screenshot({ path: file, timeout: 120000 })
  const scale = 2
  const { data, info } = await sharp(file).extract({ left: Math.round(box.x * scale), top: Math.round(box.y * scale), width: Math.round(box.width * scale), height: Math.round(box.height * scale) })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let sum = 0
  for (let i = 0; i < data.length; i += info.channels) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
  return sum / (data.length / info.channels)
}

const header = page => page.evaluate(() => {
  const control = [...document.querySelectorAll('[data-testid="nr-header"] button')].find(b => /^(Play|Pause|Stop|Cancel audio|Loading audio)/.test(b.getAttribute('aria-label') || ''))
  return control?.getAttribute('aria-label') ?? null
})
const ribbon = page => page.evaluate(() => (document.querySelector('[data-testid="nr-ribbon"]')?.innerText || '').replace(/\s+/g, ' ').trim())
const playing = page => page.evaluate(() => document.querySelector('.lab')?.dataset.playing === 'true')

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] })
try {
  for (const run of ['failing', 'available']) {
    mode = run
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
    await context.addInitScript(silentAudio)
    const page = await context.newPage()
    page.on('pageerror', error => console.log('pageerror', error.message))
    await page.goto(`${origin}/reader?newReader=1&sharedReader=1&book=${BOOK}`, { waitUntil: 'load', timeout: 60000 })
    await page.waitForFunction(() => document.querySelector('.lab')?.dataset.nrSettled === 'true', null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(1500)
    const before = await leftPageLuminance(page, path.join(output, `${run}-0-before.png`))
    await page.mouse.move(700, 20); await page.waitForTimeout(400)
    await page.click('[data-testid="nr-header"] button[aria-label="Play"]')
    await page.waitForTimeout(2500)
    await page.mouse.move(700, 20); await page.waitForTimeout(400)
    const after = await leftPageLuminance(page, path.join(output, `${run}-1-play.png`))
    const text = await ribbon(page), control = await header(page), voice = await playing(page)
    ok(`${run}: Play leaves the pages paper, no veil (luminance before ${before?.toFixed(0)}, after ${after?.toFixed(0)})`, before != null && after != null && after > 170 && Math.abs(after - before) < 25, { before, after })
    if (run === 'failing') {
      ok('failing: the ribbon says the audio could not start, with Retry, not that the edition has none', /couldn.t start/i.test(text) && /Retry/.test(text) && !/No audio for this edition/.test(text), { text })
      ok('failing: nothing plays and the header keeps ▶', !voice && control === 'Play', { voice, control })
    } else {
      ok('available: the voice plays and the header shows ■', voice && control === 'Stop', { voice, control, text })
      await page.click('[data-testid="nr-ribbon"] button[aria-label="Pause"]')
      await page.waitForTimeout(800)
      await page.mouse.move(700, 20); await page.waitForTimeout(400)
      const pausedControl = await header(page)
      ok('available: paused, the header is ▶ again', !(await playing(page)) && pausedControl === 'Play', { control: pausedControl })
      const paused = await leftPageLuminance(page, path.join(output, `${run}-2-paused.png`))
      ok(`available: paused, still no veil (luminance ${paused?.toFixed(0)})`, paused != null && paused > 170, { paused })
      ok('available: the ribbon\'s time has no "~"', !/~/.test(await ribbon(page)), { text: await ribbon(page) })
    }
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed')
process.exit(failures ? 1 : 0)
