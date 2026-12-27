// The new reader's audio (docs/design/reader-redesign/build/TESTS.md § 3 and § 6, slice S5), with the switch on:
// a copy of check-listen-keeps-place.mjs (P10: listening is reading) re-targeted at the new reader, plus
//   P5   the ribbon's speed tray and Audio settings open and close without moving the page or writing a place;
//   S5   the one speed control (owner round 1): tap, arrow keys and swipe step the speed in the tray, the same control
//        in Audio settings, "Audiobook" and no foot line;
//   T1   a guest's five minutes run out while the voice plays: the ribbon says so, and no account sheet opens
//        by itself (N-47, F248);
//   H1   saved highlights while the voice plays, Light and Dark (owner ruling 9 Dec 2026, owner round 1, items 12 and
//        13; DESIGN-RULES 11.3a and 13.5b, MOTION M-21): no paragraph behind a highlight carries a backdrop (computed
//        style, and in the pixels the paragraph is the page's own colour), the spoken word inside a highlight is the
//        deeper pass (--nr-audio-word-in-highlight, no rim), and outside highlights it keeps M-21's wash and rim.
// On a built app (dist/), The Master and Margarita in Danish, chapter 4, a place saved on its first pages:
// - phone (WebKit, iPhone 13), nobody touches the screen after ▶:
//   1. the saved place follows the voice page by page, so a page that dies with no warning reopens within a page of
//      the last word heard;
//   2. a pause that never passes through the reader's own button (the lock screen) saves the word heard;
//   3. the page going out of sight while the voice plays saves the word heard, at once.
// - desktop Margin reader (Chromium 1440×900): the saved place follows the voice paragraph by paragraph; P5; T1.
// - desktop spread (Chromium 1440×900), owner round 1 item 14 (9 Dec 2026), "a right page never turns into a left page
//   because you're selecting audio": a tap on a word on the right page, playing and paused, starts the voice at that
//   word and keeps both pages of the spread; the voice running off the right page turns one whole spread; chapter 1
//   opening alone on the right (DESIGN-RULES 5.3) keeps its opening, and the voice turns from it to the spread [1, 2].
// Nothing reaches production: narration is answered here from the chapter text in dist/ (even word timings), and the
// player is a silent stand-in whose clock runs on a timer (no media is fetched or played).
//   cd app && npm run build && node scripts/check-new-reader-audio.mjs   (TINCT_DIST=<dir> for another build)
// On production (RELEASE.md § 4, R6): TINCT_ORIGIN=https://tinct.app runs the same checks against that site; the
// narration and every other paid route are still answered here (the stand-in voice above), everything else is real.
// TINCT_AUDIO_BOOK / TINCT_AUDIO_EDITION / TINCT_AUDIO_CHAPTER name another book (production does not serve The Master
// and Margarita in every country): e.g. moby-dick, original-en, 2.
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { createServer } from 'node:http'
import { build } from 'esbuild'
import { markInternal } from './lib/internalTraffic.cjs'
import { readChapter } from './lib/chapterFiles.cjs'

// PLAYWRIGHT_MODULE: another Playwright build (a machine whose installed browsers are not this project's).
const playwright = await import(process.env.PLAYWRIGHT_MODULE || '@playwright/test')
const { chromium, webkit, devices } = playwright.chromium ? playwright : playwright.default

const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const output = path.resolve(process.env.TINCT_NEW_READER_AUDIO_OUTPUT || 'artifacts/new-reader-audio')
await fs.mkdir(output, { recursive: true })
const BOOK = process.env.TINCT_AUDIO_BOOK || 'master-and-margarita', EDITION = process.env.TINCT_AUDIO_EDITION || 'modern-da'
const CHAPTER = Number(process.env.TINCT_AUDIO_CHAPTER || 4)
/** Production (R6): the site; the stand-in narration below still answers every paid route. */
const REMOTE_ORIGIN = (process.env.TINCT_ORIGIN || '').replace(/\/+$/, '')
const PAID = /^\/api\/(?:lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap|lab-voice-[^/]+|voice-session|narration\/.*|dictation|audio-file|audio-manifest)$/
/** Words a second of the stand-in voice at 1×. */
const WPS = 3

const corePath = path.join(output, 'narrationCore.mjs')
await build({ entryPoints: [path.resolve('src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: corePath, logLevel: 'error' })
const core = await import(`${corePath}?${Date.now()}`)
const chapters = new Map()
async function chapterParagraphs(n) {
  if (!chapters.has(n)) {
    let paragraphs = []
    try {
      const raw = readChapter(dist, `${BOOK}-${EDITION}`, n) || {}
      paragraphs = (raw.paragraphs || []).map(p => typeof p === 'string' ? p : p?.text ?? '')
    } catch { /* none */ }
    if (!paragraphs.length) {
      const whole = await fs.readFile(path.join(dist, 'data/editions', `${BOOK}-${EDITION}.json`), 'utf8').then(JSON.parse).catch(() => null)
      paragraphs = (whole?.chapters?.find(chapter => chapter.number === n)?.paragraphs || []).map(p => typeof p === 'string' ? p : p?.text ?? '')
    }
    chapters.set(n, paragraphs)
  }
  return chapters.get(n)
}

const readBody = async req => { const parts = []; for await (const part of req) parts.push(part); return Buffer.concat(parts).toString('utf8') }
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  const json = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)) }
  try {
    if (url.pathname === '/api/narration/voices') return json(200, { enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
    if (url.pathname === '/api/narration/ensure') {
      const body = JSON.parse(await readBody(req) || '{}')
      const source = await chapterParagraphs(Number(body.chapter))
      return json(200, {
        generated: 0,
        paragraphs: (body.paragraphs || []).map(item => {
          const text = core.narrationTextForParagraph(source[item.index] || ''), words = text ? text.split(' ') : []
          const chunks = core.chunkNarrationText(source[item.index] || '').map(chunk => {
            const duration = (chunk.wordTo - chunk.wordFrom) / WPS
            return { ...chunk, ready: true, hash: `${body.chapter}-${item.index}-${chunk.index}`, url: `/api/audio-file?fixture=${body.chapter}-${item.index}-${chunk.index}-d${duration}.mp3`, duration,
              words: words.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: i / WPS, end: (i + 1) / WPS })), timingsUsable: true }
          })
          if (!chunks.length) return { paragraph: item.index, status: 'failed', reason: 'unavailable' }
          return { paragraph: item.index, status: 'ready', textHash: item.textHash || crypto.createHash('sha256').update(text).digest('hex'), chunkCount: chunks.length, readyChunks: chunks.length, duration: words.length / WPS, words: null, timingsUsable: true, chunks, source: 'cache' }
        }),
      })
    }
    if (url.pathname.startsWith('/api/')) { if (req.method === 'POST') await readBody(req); return json(404, {}) }
    const file = path.resolve(dist, '.' + (url.pathname === '/reader' ? '/app.html' : url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)))
    if (!file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return }
    const body = await fs.readFile(file)
    const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json' }[path.extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'Content-Type': mime }); res.end(body)
  } catch { if (!res.headersSent) res.writeHead(404); res.end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const stubOrigin = `http://127.0.0.1:${server.address().port}`
const origin = REMOTE_ORIGIN || stubOrigin

let failures = 0
/**
 * The ribbon's "AI narration · {chapter}" keeps inside its own room: with the chapter's own name and with a long one
 * put in its place for the measurement (production's longest names run far past the phone's middle column), the text
 * is either narrower than the label or cut there with an ellipsis, and the label ends before the speed chip.
 */
async function ribbonLabelKept(page) {
  // While the voice loads the ribbon shows "cancel" in the label's place: wait for the label itself.
  await page.waitForSelector('[data-testid="nr-ribbon-label"]', { timeout: 15000 }).catch(() => {})
  return page.evaluate(() => {
    const label = document.querySelector('[data-testid="nr-ribbon-label"]')
    const chip = document.querySelector('[data-testid="nr-ribbon-speed"]')
    const chapter = label?.querySelector('.nr-ribbon-chapter')
    if (!label || !chip || !chapter) return { found: false, label: !!label, chip: !!chip, chapter: !!chapter, html: label ? label.outerHTML.slice(0, 300) : null }
    const measure = () => {
      const style = getComputedStyle(label)
      const box = label.getBoundingClientRect(), chipBox = chip.getBoundingClientRect()
      const overflows = label.scrollWidth > label.clientWidth + 0.5
      const clipped = style.overflowX !== 'visible' && style.textOverflow === 'ellipsis'
      return { inside: (!overflows || clipped) && box.right <= chipBox.left + 0.5, overflows, clipped, right: Math.round(box.right), chip: Math.round(chipBox.left) }
    }
    const own = measure()
    const name = chapter.textContent
    chapter.textContent = 'The Spouter-Inn, the Carpet-Bag and the Counterpane of a very long chapter name'
    const long = measure()
    chapter.textContent = name
    return { found: true, own, long }
  })
}
const ok = (label, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

/**
 * A silent player whose clock runs on a timer (×window.__audioRate) and fires the media events the reader listens
 * to; the lock screen's handlers are kept in window.__media so a check can press them. The reading place is seeded
 * once for the context: a second page in it opens from whatever the first one saved.
 */
function initScript({ book, start, edition, trialSeconds, theme = 'light', highlights = [], playDelayMs = 0 }) {
  class SilentAudio extends EventTarget {
    constructor() {
      super()
      Object.assign(this, { _src: '', currentTime: 0, duration: NaN, paused: true, ended: false, playbackRate: 1, defaultPlaybackRate: 1, preload: 'auto', muted: true, volume: 1, readyState: 0, networkState: 1, _timer: 0 })
    }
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
      // 16a: `playDelayMs` makes every recording take that long to sound, as a phone's next file does.
      if (playDelayMs > 0) {
        clearInterval(this._timer)
        const src = this._src
        return new Promise(resolve => setTimeout(() => { if (this._src === src) this._start(); resolve() }, playDelayMs))
      }
      this._start()
      return Promise.resolve()
    }
    _start() {
      window.__plays = (window.__plays || 0) + 1
      this.paused = false; this.ended = false
      clearInterval(this._timer)
      this._timer = setInterval(() => {
        if (this.paused) return
        this.currentTime = Math.min(this.duration, this.currentTime + 0.1 * this.playbackRate * (window.__audioRate || 1))
        this.dispatchEvent(new Event('timeupdate')); this.dispatchEvent(new Event('progress'))
        if (this.currentTime >= this.duration) {
          this.paused = true; this.ended = true; clearInterval(this._timer)
          this.dispatchEvent(new Event('pause')); this.dispatchEvent(new Event('ended'))
        }
      }, 100)
      queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
    }
    pause() { clearInterval(this._timer); if (!this.paused) { this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) } }
    load() {}
    canPlayType() { return 'probably' }
    setAttribute() {}
    removeAttribute(name) { if (name === 'src') this._src = '' }
  }
  window.Audio = SilentAudio
  HTMLMediaElement.prototype.play = async function () { this.muted = true }
  if (navigator.mediaDevices) Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: async () => { throw Error('Microphone disabled') } })
  window.__media = {}
  const session = navigator.mediaSession
  if (session) {
    // WebKit can recreate the JS wrapper for navigator.mediaSession between
    // installation and playback. Observe the native method on its prototype.
    const target = Object.getPrototypeOf(session)
    const set = target.setActionHandler
    target.setActionHandler = function (action, handler) {
      set.call(this, action, handler)
      window.__media[action] = handler
    }
  }
  if (localStorage.getItem('listen-keeps-place-seeded')) return
  localStorage.setItem('listen-keeps-place-seeded', '1')
  // T1: today's five minutes almost used (app/src/lab/labListenTrial.ts).
  if (trialSeconds) localStorage.setItem('tinct:lab-listen-trial', JSON.stringify({ day: new Date().toISOString().slice(0, 10), seconds: trialSeconds }))
  const now = Date.now() - 60000
  localStorage.setItem('tinct:wipe-v1-done', '1')
  // H1: saved highlights in this chapter, stored as the reader stores them (app/src/lab/labHighlights.ts).
  if (highlights.length) localStorage.setItem('tinct-lab-highlights', JSON.stringify(highlights.map((mark, i) => ({ id: `h1-${i}`, bookId: book, editionKey: edition, chapterNumber: start.chapterNumber, updatedAt: now + i, ...mark }))))
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, compareOpen: false, primaryEdition: edition, voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
  localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { [book]: { bookId: book, headerBook: book, sequentialChapter: start.chapterNumber, ...start, primaryEditionKey: edition, readerMode: 'read', updatedAt: now, deviceId: 'qa', rev: 1 } }, finished: {}, hidden: {}, lastSettledBookId: book, lastSettledAt: now, updatedAt: now, deviceId: 'qa' }))
}

const external = []
const START = { chapterNumber: CHAPTER, paragraphIndex: 0, wordIndex: 40 }
// seed: initScript overrides ({ start, theme, highlights }); start defaults to START.
async function newContext(browser, name, contextOptions, trialSeconds = 0, seed = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', ...contextOptions })
  await context.route('**/*', route => {
    const u = new URL(route.request().url())
    if (REMOTE_ORIGIN && u.origin === origin && PAID.test(u.pathname)) {
      // Production: the paid routes are answered by the stand-in here, never by the site.
      const request = route.request()
      return fetch(`${stubOrigin}${u.pathname}${u.search}`, { method: request.method(), headers: { 'content-type': 'application/json' }, body: request.method() === 'POST' ? request.postData() || '' : undefined })
        .then(async answer => route.fulfill({ status: answer.status, headers: { 'content-type': answer.headers.get('content-type') || 'application/json', 'cache-control': 'no-store' }, body: Buffer.from(await answer.arrayBuffer()) }))
        .catch(() => route.fulfill({ status: 404, body: '{}' }))
    }
    if (u.origin === origin || u.protocol === 'data:' || u.protocol === 'blob:') return route.continue()
    external.push(`${name}: ${u.hostname}${u.pathname}`)
    return route.abort()
  })
  await context.addInitScript(initScript, { book: BOOK, start: START, edition: EDITION, trialSeconds, ...seed })
  return context
}
async function openReader(context, query = '') {
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?book=${BOOK}&sharedReader=1&newReader=1${query}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  if (await page.evaluate(() => document.documentElement.getAttribute('data-new-reader')) !== '1') errors.push('the new reader is not on')
  return { page, errors }
}

/** The voice's word (painted as current), the reading place on screen, and the place this device has saved. */
const look = page => page.evaluate(book => {
  const lab = document.querySelector('[data-testid="lab-root"]')
  const current = [...document.querySelectorAll('[data-testid="lab-word"].is-current')].find(word => word.getBoundingClientRect().height > 0) || document.querySelector('[data-testid="lab-word"].is-current')
  const saved = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[book]
  const first = [...document.querySelectorAll(':is([data-testid="lab-reading-stage"], [data-testid="nr-text"], [data-testid="continuous-reader"]) [data-testid="lab-word"]')].find(word => word.getBoundingClientRect().height > 0)
  return {
    playing: lab?.dataset.playing === 'true',
    place: lab?.dataset.place,
    voice: current ? { p: Number(current.dataset.paragraphIndex), w: Number(current.dataset.wordIndex) } : null,
    saved: saved ? { ch: saved.sequentialChapter, p: saved.paragraphIndex, w: saved.wordIndex } : null,
    pageStart: first ? { p: Number(first.dataset.paragraphIndex), w: Number(first.dataset.wordIndex) } : null,
  }
}, BOOK)
const waitFor = async (page, test, timeout = 4000) => {
  const start = Date.now()
  let last
  while (Date.now() - start < timeout) { last = await look(page); if (test(last)) return last; await page.waitForTimeout(80) }
  return last
}
/** Words from `from` on to `to` in chapter 4 (negative when `to` is earlier). */
const tokens = (await chapterParagraphs(CHAPTER)).map(text => core.narrationTokens(text))
const ordinalIn = list => at => list.slice(0, at.p).reduce((sum, words) => sum + words.length, 0) + at.w
const ordinal = ordinalIn(tokens)
const wordsBetween = (from, to) => ordinal(to) - ordinal(from)
/** A phone page of this chapter holds well under 160 words. */
const PAGE_WORDS = 160

/** Play, then let the voice run (fast) until it is in paragraph `until` or later, with no tap after Play. */
async function listenTo(page, until, play) {
  await play()
  let now = await waitFor(page, s => s.playing && s.voice, 8000)
  if (!now.playing || !now.voice) return now
  await page.evaluate(() => { window.__audioRate = 30 })
  now = await waitFor(page, s => !!s.voice && s.voice.p >= until, 60000)
  await page.evaluate(() => { window.__audioRate = 1 })
  await page.waitForTimeout(400)
  return look(page)
}
/** How far the saved place is behind the voice, in words (null when either is missing or in another chapter). */
const behindVoice = s => s.voice && s.saved?.ch === CHAPTER ? wordsBetween(s.saved, s.voice) : null
/**
 * The voice ran ahead faster than any voice reads (×30), and saves made as it reads on are spaced in real time
 * (LISTEN_PLACE_MIN_GAP_MS). At its true speed again, the saved place catches up within that spacing: onto the page
 * the voice is on. (A save made during the fast run can sit within a page's words of the voice yet on an earlier page;
 * accepting it raced the next save, 30 Nov 2026 on #931's runner: saved 9:36, voice 12:2, reopened 179 words back.)
 */
const savedCatchesUp = page => waitFor(page, s => {
  const behind = behindVoice(s)
  if (behind === null || behind < 0 || behind > PAGE_WORDS) return false
  return !s.pageStart || wordsBetween(s.pageStart, s.saved) >= 0
}, 40000)

// ── Phone (WebKit, iPhone 13) ────────────────────────────────────────────────────────────────────────────────────
// TINCT_PHONE_CHROMIUM=1: a machine without WebKit runs the phone cases in Chromium with the iPhone's viewport and touch.
const phoneBrowser = process.env.TINCT_AUDIO_T1_ONLY ? null : await markInternal(process.env.TINCT_PHONE_CHROMIUM
  ? await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: ['--mute-audio'] })
  : await webkit.launch({ headless: true }))
if (phoneBrowser) try {
  // 1. Hands-free listening, then the page dies with no warning.
  {
    const context = await newContext(phoneBrowser, 'phone-kill', { ...devices['iPhone 13'] })
    const { page, errors } = await openReader(context)
    const opened = await look(page)
    ok('phone: the book opens at its saved place in chapter 4', opened.saved?.ch === CHAPTER && opened.saved.p === 0 && opened.pageStart?.p === 0, opened)
    const heard = await listenTo(page, 12, () => page.getByTestId('nr-header-play').click())
    ok('phone: ▶ starts the voice and it reads on by itself', heard.playing && !!heard.voice && heard.voice.p >= 12, heard)
    await page.screenshot({ path: path.join(output, 'phone-1-listening.png') })
    const phoneLabel = await ribbonLabelKept(page)
    ok('phone: the ribbon\'s "AI narration · chapter" stays inside its room, a long name cut with an ellipsis before the speed chip', phoneLabel.found && phoneLabel.own.inside && phoneLabel.long.inside, phoneLabel)
    const kept = await savedCatchesUp(page)
    const behind = behindVoice(kept)
    ok('phone: with no tap since Play, the saved place is within a page of the word being read', behind !== null && behind >= 0 && behind <= PAGE_WORDS, { voice: kept.voice, saved: kept.saved, wordsBehind: behind })
    // The tab is killed: nothing the page does on its way out can run.
    await page.evaluate(() => {
      const mute = event => event.stopImmediatePropagation()
      for (const type of ['pagehide', 'visibilitychange', 'beforeunload', 'unload', 'freeze']) window.addEventListener(type, mute, true)
    })
    const last = await look(page)
    await page.close()
    const again = await openReader(context)
    const reopened = await look(again.page)
    await again.page.screenshot({ path: path.join(output, 'phone-1-reopened.png') })
    const lost = last.voice && reopened.pageStart ? wordsBetween(reopened.pageStart, last.voice) : null
    ok('phone: reopened after the kill, the book is within a page of the last word heard', lost !== null && lost >= 0 && lost <= PAGE_WORDS, { heard: last.voice, reopenedAt: reopened.pageStart, place: reopened.place, wordsLost: lost })
    ok('phone (kill): no page errors', errors.length === 0 && again.errors.length === 0, [...errors, ...again.errors])
    await context.close()
  }
  // 2. Paused from the lock screen: the reader's own Pause button is never pressed.
  {
    const context = await newContext(phoneBrowser, 'phone-lock-pause', { ...devices['iPhone 13'] })
    const { page, errors } = await openReader(context)
    const heard = await listenTo(page, 6, () => page.getByTestId('nr-header-play').click())
    const hasHandler = await page.evaluate(() => typeof window.__media.pause === 'function')
    ok('phone: the lock screen has a Pause control', hasHandler)
    await page.evaluate(() => window.__media.pause?.())
    const paused = await waitFor(page, s => !s.playing, 4000)
    await page.waitForTimeout(300)
    const after = await look(page)
    const gap = after.saved && heard.voice ? wordsBetween(after.saved, heard.voice) : null
    ok('phone: paused from the lock screen, the saved place is the sentence being read', !paused.playing && after.saved?.ch === CHAPTER && gap !== null && Math.abs(gap) <= 40, { voiceBeforePause: heard.voice, saved: after.saved, wordsApart: gap })
    ok('phone (lock-screen pause): no page errors', errors.length === 0, errors)
    await context.close()
  }
  // 3. The screen locks while the voice plays: the page is hidden, and may be frozen right after.
  {
    const context = await newContext(phoneBrowser, 'phone-hidden', { ...devices['iPhone 13'] })
    const { page, errors } = await openReader(context)
    const heard = await listenTo(page, 9, () => page.getByTestId('nr-header-play').click())
    // Saved in the same turn of the event loop as the event: a frozen page gets no later turn.
    const atHide = await page.evaluate(book => {
      const current = [...document.querySelectorAll('[data-testid="lab-word"].is-current')].find(word => word.getBoundingClientRect().height > 0)
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
      const saved = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[book]
      return { voice: current ? { p: Number(current.dataset.paragraphIndex), w: Number(current.dataset.wordIndex) } : null, saved: saved ? { ch: saved.sequentialChapter, p: saved.paragraphIndex, w: saved.wordIndex } : null }
    }, BOOK)
    const gap = atHide.saved && atHide.voice ? wordsBetween(atHide.saved, atHide.voice) : null
    ok('phone: the page hidden while the voice plays saves the word being read, at once', heard.playing && atHide.saved?.ch === CHAPTER && gap !== null && Math.abs(gap) <= 40, { ...atHide, wordsApart: gap })
    ok('phone (hidden): no page errors', errors.length === 0, errors)
    await context.close()
  }
  // At the guest limit the whole account action must fit, including on narrow phones.
  {
    const guest = await newContext(phoneBrowser, 'phone-trial', { ...devices['iPhone 13'] }, 300)
    const { page, errors } = await openReader(guest, '&layout=phone')
    await page.getByTestId('nr-header-play').tap()
    const action = page.locator('[data-testid="nr-ribbon-action"][data-action="account"]')
    await action.waitFor({ state: 'visible' })
    for (const width of [390, 375, 360, 320]) {
      await page.setViewportSize({ width, height: 844 })
      await page.waitForTimeout(500)
      const bounds = await action.evaluate(button => {
        const ribbon = button.closest('.nr-ribbon').getBoundingClientRect()
        const text = button.closest('.nr-ribbon-line').getBoundingClientRect()
        return { top: text.top - ribbon.top, bottom: Math.min(innerHeight, ribbon.bottom) - text.bottom }
      })
      ok(`phone trial at ${width}: the full message and account link fit`, bounds.top >= 0 && bounds.bottom >= 0, bounds)
    }
    await action.tap()
    ok('phone trial: the account action opens the listening prompt', await page.getByTestId('lab-account-sheet').isVisible())
    ok('phone trial: no page errors', errors.length === 0, errors)
    await guest.close()
  }
} finally { await phoneBrowser.close() }

// ── Desktop Margin reader (Chromium 1440×900): one scroll, no pages ──────────────────────────────────────────────
// The desktop default is the two-page spread since the owner ruling of 10 Dec 2026 (#1020); the Margin reader's cases
// ask for it by address, as a reader who chose it would have it.
const MARGIN = '&layout=desktop&view=margin'
const browser = await markInternal(await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: ['--mute-audio'] }))
try {
  const context = await newContext(browser, 'desktop-margin', { viewport: { width: 1440, height: 900 } })
  const { page, errors } = await openReader(context, MARGIN)
  const margin = await page.evaluate(() => !!document.querySelector('[data-testid="continuous-reader"]'))
  ok('desktop: the Margin reader is on', margin)
  const heard = await listenTo(page, 12, () => page.getByTestId('nr-header-play').click())
  ok('desktop: ▶ starts the voice and it reads on by itself', heard.playing && !!heard.voice && heard.voice.p >= 12, heard)
  const kept = await savedCatchesUp(page)
  const behind = behindVoice(kept)
  ok('desktop: with no click since Play, the saved place is within a paragraph or two of the word being read', behind !== null && behind >= 0 && behind <= PAGE_WORDS, { voice: kept.voice, saved: kept.saved, wordsBehind: behind })
  ok('desktop: the ribbon is up while the voice plays', await page.getByTestId('nr-ribbon').isVisible())
  await page.screenshot({ path: path.join(output, 'desktop-ribbon-playing.png') })
  const desktopLabel = await ribbonLabelKept(page)
  ok('desktop: the ribbon\'s "AI narration · chapter" stays inside its room, a long name cut with an ellipsis', desktopLabel.found && desktopLabel.own.inside && desktopLabel.long.inside, desktopLabel)
  // P5: with the voice paused, the speed tray and Audio settings open and close; the page and the stored place stay.
  await page.getByTestId('nr-ribbon-play').click()
  await waitFor(page, s => !s.playing, 4000)
  await page.waitForTimeout(800)
  const stored = () => page.evaluate(() => localStorage.getItem('tinct-lab-position'))
  const before = { place: (await look(page)).place, stored: await stored(), scroll: await page.evaluate(() => document.querySelector('[data-testid="continuous-reader"]')?.scrollTop ?? null) }
  await page.getByTestId('nr-ribbon-speed').click()
  const tray = await page.getByTestId('nr-speed-tray').isVisible().catch(() => false)
  await page.screenshot({ path: path.join(output, 'desktop-speed-tray.png') })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await page.getByTestId('nr-ribbon-settings').click()
  const settings = await page.locator('[data-testid="nr-panel"][data-panel="audio-settings"]').isVisible().catch(() => false)
  await page.screenshot({ path: path.join(output, 'desktop-audio-settings.png') })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  const after = { place: (await look(page)).place, stored: await stored(), scroll: await page.evaluate(() => document.querySelector('[data-testid="continuous-reader"]')?.scrollTop ?? null) }
  ok('desktop P5: the speed tray and Audio settings open from the ribbon', tray && settings, { tray, settings })
  ok('desktop P5: opening and closing them moves no page and writes no place', before.place === after.place && before.stored === after.stored && before.scroll === after.scroll,
    { place: [before.place, after.place], scroll: [before.scroll, after.scroll], storedSame: before.stored === after.stored })
  // The one speed control (DESIGN-RULES.md 13.2 as amended by the owner ruling of 9 Dec 2026, owner round 1): in the
  // ribbon's tray and in Audio settings, one slider; a tap on a neighbour steps, the arrow keys step, a swipe scrubs,
  // and each step reaches the voice (the chip) while the tray stays open.
  {
    const control = page.locator('[data-testid="nr-speed-tray"] [data-testid="nr-speed-control"]')
    const now = () => control.getAttribute('aria-valuenow')
    const chip = () => page.getByTestId('nr-ribbon-speed').textContent()
    await page.getByTestId('nr-ribbon-speed').click()
    const opened = { role: await control.getAttribute('role'), now: await now(), text: await control.getAttribute('aria-valuetext'),
      focused: await control.evaluate(node => document.activeElement === node).catch(() => false) }
    ok('desktop: the speed tray holds one slider with its value as text, and takes focus', opened.role === 'slider' && opened.now === '1' && /^1 (times|gange)$/.test(opened.text || '') && opened.focused, opened)
    const box = await control.boundingBox()
    await page.mouse.click(box.x + box.width / 2 + 56, box.y + box.height / 2)
    await page.waitForTimeout(250)
    const tapped = { now: await now(), chip: await chip(), open: await page.getByTestId('nr-speed-tray').isVisible() }
    ok('desktop: a tap on the faster neighbour steps to 1.25×, the chip follows and the tray stays', tapped.now === '1.25' && tapped.chip === '1.25×' && tapped.open, tapped)
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    const keyed = { now: await now(), chip: await chip() }
    ok('desktop: ← steps slower (0.75×)', keyed.now === '0.75' && keyed.chip === '0.75×', keyed)
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width / 2, y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width / 2 - i * 14, y)
    await page.mouse.up()
    await page.waitForTimeout(250)
    const swiped = { now: await now(), chip: await chip() }
    ok('desktop: a swipe of two slots to the left scrubs two steps faster (1.25×)', swiped.now === '1.25' && swiped.chip === '1.25×', swiped)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    ok('desktop: Escape closes the tray', !(await page.getByTestId('nr-speed-tray').isVisible().catch(() => false)))
    await page.getByTestId('nr-ribbon-settings').click()
    const panel = page.locator('[data-testid="nr-panel"][data-panel="audio-settings"]')
    const inSettings = { now: await panel.locator('[data-testid="nr-speed-control"]').getAttribute('aria-valuenow').catch(() => null),
      note: await panel.locator('[data-testid="nr-panel-note"]').count(), row: await panel.locator('[data-testid="nr-settings-row-label"]').first().textContent().catch(() => null) }
    ok('desktop: Audio settings shows the same control at the same speed, "Audiobook" and no foot line', inSettings.now === '1.25' && inSettings.note === 0 && /^(Audiobook|Lydbog)$/.test(inSettings.row || ''), inSettings)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  }
  // E (read-through 2, 11 Dec 2026): the paused ribbon keeps its clock and bar across an edition change. The voice's
  // clips belong to the old edition and are dropped until the next Play; the clock is then the estimate for the new
  // edition's text at the reader's place (no "~" since 16 Dec 2026), never blank.
  {
    const ribbon = () => page.evaluate(() => ({ time: document.querySelector('[data-testid="nr-ribbon-time"]')?.textContent ?? null,
      label: document.querySelector('[data-testid="nr-ribbon-label"]')?.textContent ?? null }))
    const paused = await ribbon()
    const other = EDITION === 'modern-en' ? 'original-en' : 'modern-en'
    await page.mouse.move(720, 20)
    await page.click('[data-testid="nr-header-edition"]')
    const listed = await page.waitForSelector(`[data-testid="nr-edition-row"][data-edition="${other}"]`, { timeout: 15000 }).then(() => true, () => false)
    if (listed) await page.click(`[data-testid="nr-edition-row"][data-edition="${other}"]`)
    await page.waitForTimeout(2500)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
    const changed = { ...(await ribbon()), edition: await page.evaluate(() => document.querySelector('[data-testid="nr-header-edition"]')?.textContent ?? null) }
    // No "~" before the total, estimated or not (Anders, 16 Dec 2026: "if we think its fairly accurate we just cut the
    // tilde"; ERRATA.md F213): the estimated clock reads like any other.
    ok('desktop E: paused, the ribbon shows its clock', /^\d+:\d\d \/ \d+:\d\d$/.test(paused.time || ''), paused)
    ok('desktop E: after an edition change the paused ribbon still shows a clock (estimated, no "~") and its label', listed && /^\d+:\d\d \/ \d+:\d\d$/.test(changed.time || '') && !!changed.label, { listed, other, changed })
  }
  ok('desktop: no page errors', errors.length === 0, errors)
  await context.close()

  // ── Desktop spread (Chromium 1440×900): a tap never re-pairs the pages (owner round 1, item 14) ──────────────────
  {
    /** The first and last word of each page in view, the voice's word, whether the chapter opens on the right, the place saved. */
    const spread = page => page.evaluate(book => {
      const seen = el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth }
      const key = w => w ? { p: Number(w.dataset.paragraphIndex), w: Number(w.dataset.wordIndex) } : null
      const words = [...document.querySelectorAll('[data-testid="lab-word"]')].filter(seen)
      const left = words.filter(w => w.getBoundingClientRect().left < innerWidth / 2), right = words.filter(w => w.getBoundingClientRect().left >= innerWidth / 2)
      const saved = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[book]
      return {
        left: left.length ? { first: key(left[0]), last: key(left.at(-1)) } : null,
        right: right.length ? { first: key(right[0]), last: key(right.at(-1)) } : null,
        voice: key([...document.querySelectorAll('[data-testid="lab-word"].is-current')].find(seen)),
        playing: document.querySelector('[data-testid="lab-root"]')?.dataset.playing === 'true',
        opening: document.querySelector('[data-nr-opening]')?.dataset.nrOpening ?? null,
        saved: saved ? { ch: saved.sequentialChapter, p: saved.paragraphIndex, w: saved.wordIndex } : null,
      }
    }, BOOK)
    const pair = s => JSON.stringify([s.left?.first ?? null, s.right?.first ?? null])
    const same = (a, b) => !!a && !!b && a.p === b.p && a.w === b.w
    /** A word on the right page, `at` of the way through its words: four letters or more on one line (a word broken over two lines has no single point to tap). */
    const rightWord = (page, at) => page.evaluate(at => {
      const seen = el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.width > 0 && r.top > 0 && r.bottom < innerHeight }
      const words = [...document.querySelectorAll('[data-testid="lab-word"]')].filter(w => seen(w) && w.getBoundingClientRect().left > innerWidth / 2 + 20 && w.getClientRects().length === 1 && /\p{L}{4,}/u.test(w.textContent))
      const w = words[Math.min(words.length - 1, Math.floor(words.length * at))]
      if (!w) return null
      const r = w.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, p: Number(w.dataset.paragraphIndex), w: Number(w.dataset.wordIndex), text: w.textContent }
    }, at)
    const settle = async (page, test, timeout = 6000) => { const t = Date.now(); let s; while (Date.now() - t < timeout) { s = await spread(page); if (test(s)) return s; await page.waitForTimeout(100) } return s }
    const playSpread = async page => {
      await page.getByTestId('nr-header-play').click()
      await settle(page, s => s.playing && !!s.voice, 20000)
      // The transport and the page map settle before the first tap; then the voice reads slowly.
      await page.waitForTimeout(1500)
      await page.evaluate(() => { window.__audioRate = 0.1 })
    }
    /** Lets the voice run (fast) until the spread in view changes, then slows it again. */
    const runOffSpread = async (page, from) => {
      await page.evaluate(() => { window.__audioRate = 8 })
      const s = await settle(page, now => pair(now) !== pair(from), 60000)
      await page.evaluate(() => { window.__audioRate = 0.1 })
      await page.waitForTimeout(600)
      return { ...await spread(page), moved: pair(s) !== pair(from) }
    }

    const context = await newContext(browser, 'desktop-spread', { viewport: { width: 1440, height: 900 } })
    const { page, errors } = await openReader(context, '&layout=desktop&view=two-page')
    await playSpread(page)
    const before = await spread(page)
    ok('desktop spread: two pages in view and the voice reads', !!before.left && !!before.right && before.playing && !!before.voice, before)
    // 1. Playing: a tap on the right page.
    const tap = await rightWord(page, 0.5)
    await page.mouse.click(tap.x, tap.y)
    const tapped = await settle(page, s => same(s.voice, tap))
    await page.screenshot({ path: path.join(output, 'desktop-spread-1-tap-playing.png') })
    ok('desktop spread: a tap on the right page while playing keeps both pages of the spread', pair(tapped) === pair(before), { before: [before.left?.first, before.right?.first], after: [tapped.left?.first, tapped.right?.first] })
    ok('desktop spread: the voice goes on from the tapped word, and that word is the place saved', tapped.playing && same(tapped.voice, tap) && tapped.saved?.ch === CHAPTER && same(tapped.saved, tap), { tap, voice: tapped.voice, saved: tapped.saved })
    // 2. Paused: a tap on the right page moves the voice's cursor there; Play goes on from its sentence, the spread kept.
    await page.getByTestId('nr-ribbon-play').click()
    await settle(page, s => !s.playing)
    await page.waitForTimeout(500)
    const tap2 = await rightWord(page, 0.75)
    await page.mouse.click(tap2.x, tap2.y)
    const pausedTap = await settle(page, s => same(s.voice, tap2))
    ok('desktop spread: a tap on the right page while paused keeps the spread and moves the voice there', !pausedTap.playing && pair(pausedTap) === pair(before) && same(pausedTap.voice, tap2) && same(pausedTap.saved, tap2), { tap: tap2, voice: pausedTap.voice, saved: pausedTap.saved, spread: [pausedTap.left?.first, pausedTap.right?.first] })
    await page.getByTestId('nr-ribbon-play').click()
    const resumed = await settle(page, s => s.playing && !!s.voice)
    await page.waitForTimeout(400)
    const resumedNow = await spread(page)
    const fromSentence = resumedNow.voice ? wordsBetween(resumedNow.voice, tap2) : null
    await page.screenshot({ path: path.join(output, 'desktop-spread-2-play-after-paused-tap.png') })
    ok('desktop spread: Play then reads from the tapped word\'s sentence, the spread still as it was', resumed.playing && pair(resumedNow) === pair(before) && fromSentence !== null && fromSentence >= -2 && fromSentence <= 80, { tap: tap2, voice: resumedNow.voice, wordsBeforeTap: fromSentence })
    // 3. The voice runs off the right page: one whole spread turns, the right page's next page now on the left.
    const tap3 = await rightWord(page, 0.97)
    await page.mouse.click(tap3.x, tap3.y)
    const nearEnd = await settle(page, s => !!s.voice && wordsBetween(tap3, s.voice) >= 0 && wordsBetween(tap3, s.voice) < 4)
    const turned = await runOffSpread(page, nearEnd)
    const step = turned.left && nearEnd.right ? wordsBetween(nearEnd.right.last, turned.left.first) : null
    await page.screenshot({ path: path.join(output, 'desktop-spread-3-voice-turns-spread.png') })
    ok('desktop spread: the voice running off the right page turns one whole spread', pair(nearEnd) === pair(before) && turned.moved && step !== null && step >= 0 && step <= 1, { before: [nearEnd.left?.first, nearEnd.right?.first, nearEnd.right?.last], after: [turned.left?.first, turned.right?.first], voice: turned.voice })
    ok('desktop spread: no page errors', errors.length === 0, errors)
    await context.close()

    // 4. Chapter 1 opens alone on the right (DESIGN-RULES 5.3): a tap there keeps the opening; the voice turns to [1, 2].
    const first = { chapterNumber: 1, paragraphIndex: 0, wordIndex: 0 }
    const openingOrdinal = ordinalIn((await chapterParagraphs(1)).map(text => core.narrationTokens(text)))
    const openingContext = await newContext(browser, 'desktop-spread-opening', { viewport: { width: 1440, height: 900 } }, 0, { start: first })
    const opened = await openReader(openingContext, '&layout=desktop&view=two-page')
    const shut = await spread(opened.page)
    ok('desktop spread: chapter 1 opens on the right-hand page, the left page blank', shut.opening === 'right' && !shut.left && !!shut.right, { opening: shut.opening, left: shut.left, right: shut.right })
    await playSpread(opened.page)
    const openTap = await rightWord(opened.page, 0.6)
    await opened.page.mouse.click(openTap.x, openTap.y)
    const openTapped = await settle(opened.page, s => same(s.voice, openTap))
    await opened.page.screenshot({ path: path.join(output, 'desktop-spread-4-opening-tap.png') })
    ok('desktop spread: a tap on the opening page keeps it alone on the right, the voice at the tapped word', openTapped.opening === 'right' && !openTapped.left && pair(openTapped) === pair(shut) && same(openTapped.voice, openTap), { tap: openTap, voice: openTapped.voice, opening: openTapped.opening })
    const nextSpread = await runOffSpread(opened.page, openTapped)
    const openingStep = nextSpread.left && openTapped.right ? openingOrdinal(nextSpread.left.first) - openingOrdinal(openTapped.right.last) : null
    await opened.page.screenshot({ path: path.join(output, 'desktop-spread-5-opening-turns.png') })
    ok('desktop spread: the voice runs off the opening onto the spread of its next two pages', nextSpread.moved && nextSpread.opening !== 'right' && !!nextSpread.right && openingStep !== null && openingStep >= 0 && openingStep <= 1, { opening: [openTapped.right?.first, openTapped.right?.last], after: [nextSpread.left?.first, nextSpread.right?.first], voice: nextSpread.voice })
    ok('desktop spread (opening): no page errors', opened.errors.length === 0, opened.errors)
    await openingContext.close()
  }

  // T1: a guest with 296 of today's 300 seconds used presses ▶; the five minutes run out while the voice plays.
  {
    const guest = await newContext(browser, 'desktop-trial', { viewport: { width: 1440, height: 900 } }, 296)
    const opened = await openReader(guest, MARGIN)
    const trialAt = () => opened.page.evaluate(() => localStorage.getItem('tinct:lab-listen-trial'))
    if (process.env.TINCT_AUDIO_TIMELINE) await opened.page.evaluate(() => {
      const log = window.__t1 = []
      const t0 = performance.now()
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (k, v) { if (k === 'tinct:lab-listen-trial') log.push(`${Math.round(performance.now() - t0)} trial ${v} ${new Error().stack.split('\n').slice(2, 6).map(l => l.trim().slice(0, 60)).join(' | ')}`); return set.call(this, k, v) }
      let last = ''
      new MutationObserver(() => {
        const now = `${document.querySelector('[data-testid="lab-root"]')?.dataset.playing} ${document.querySelector('[data-testid="nr-ribbon-message"]')?.textContent || '-'} ${document.body.textContent.includes('to keep listening') ? 'SHEET' : ''}`
        if (now !== last) { last = now; log.push(`${Math.round(performance.now() - t0)} ${now}`) }
      }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true })
    })
    if (process.env.TINCT_AUDIO_TIMELINE) console.log('trial before ▶', await trialAt())
    await opened.page.getByTestId('nr-header-play').click()
    // The interface follows the edition's language (Danish here): the line is found by its link, not its words.
    const timeline = []
    const sheetShown = () => opened.page.getByText('Create a free account to keep listening').isVisible().catch(() => false)
    let ended = false
    for (let i = 0; i < 90 && !ended; i++) {
      await opened.page.waitForTimeout(i < 10 ? 100 : 500)
      const now = await look(opened.page)
      const line = await opened.page.locator('[data-testid="nr-ribbon-message"]').textContent().catch(() => null)
      ended = await opened.page.locator('[data-testid="nr-ribbon-action"][data-action="account"]').isVisible().catch(() => false)
      timeline.push(`${i} ${(await trialAt()) || ''} ${now.playing ? 'playing' : 'stopped'} ${line || '-'}${await sheetShown() ? ' SHEET' : ''}`)
    }
    await opened.page.waitForTimeout(1500)
    const state = await look(opened.page)
    const sheet = await sheetShown()
    if (process.env.TINCT_AUDIO_TIMELINE) console.log(timeline.join('\n'))
    if (process.env.TINCT_AUDIO_TIMELINE) console.log((await opened.page.evaluate(() => window.__t1 || [])).join('\n'))
    ok('desktop T1: the five minutes run out while playing; the ribbon says so and the voice stops', ended && !state.playing, { ended, playing: state.playing })
    ok('desktop T1: no account sheet opens by itself (N-47)', !sheet)
    ok('desktop T1: the ribbon\'s one link opens the account sheet', await opened.page.locator('[data-testid="nr-ribbon-action"][data-action="account"]').click().then(() => opened.page.getByText('Create a free account to keep listening').isVisible()).catch(() => false))
    ok('desktop (trial): no page errors', opened.errors.length === 0, opened.errors)
    await opened.page.screenshot({ path: path.join(output, 'desktop-trial.png') })
    await guest.close()
  }

  // 16a (triage 11 Dec 2026): every recording takes 400 ms to sound, as the next file does on a phone. Before the voice
  // first sounds the ribbon may say "Cancel" (a genuine wait to start); after it, the gap between one sentence group and
  // the next keeps Pause: no spinner, no "Cancel", at any of the group changes.
  {
    const slow = await newContext(browser, 'desktop-group-gaps', { viewport: { width: 1440, height: 900 } }, 0, { playDelayMs: 400 })
    const { page, errors } = await openReader(slow, MARGIN)
    await page.evaluate(() => {
      const log = window.__ribbonLog = []
      const t0 = performance.now()
      let last = ''
      const look = () => {
        const play = document.querySelector('[data-testid="nr-ribbon-play"]')
        if (!play) return
        const now = `${document.querySelector('[data-testid="nr-ribbon-cancel"]') ? 'cancel' : '-'} ${play.getAttribute('aria-busy') === 'true' ? 'busy' : '-'} ${play.getAttribute('aria-pressed')}`
        if (now !== last) { last = now; log.push({ at: Math.round(performance.now() - t0), plays: window.__plays || 0, cancel: now.startsWith('cancel'), busy: now.includes('busy'), pressed: play.getAttribute('aria-pressed') === 'true' }) }
      }
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true })
    })
    await page.getByTestId('nr-header-play').click()
    await waitFor(page, s => s.playing && !!s.voice, 8000)
    await page.evaluate(() => { window.__audioRate = 12 })
    await page.waitForFunction(() => (window.__plays || 0) >= 5, null, { timeout: 60000 }).catch(() => {})
    await page.evaluate(() => { window.__audioRate = 1 })
    await page.waitForTimeout(600)
    const { log, plays } = await page.evaluate(() => ({ log: window.__ribbonLog, plays: window.__plays || 0 }))
    const beforeSound = log.filter(entry => entry.plays === 0), afterSound = log.filter(entry => entry.plays > 0)
    ok('desktop 16a: before the voice first sounds, the ribbon offers Cancel (a wait to start)', beforeSound.some(entry => entry.cancel && entry.busy), beforeSound)
    ok(`desktop 16a: across ${Math.max(0, plays - 1)} sentence-group changes (each 400 ms to sound), no Cancel or spinner once the voice has sounded, Pause kept`,
      plays >= 5 && afterSound.length > 0 && afterSound.every(entry => !entry.cancel && !entry.busy && entry.pressed), { plays, afterSound: afterSound.slice(0, 12) })
    ok('desktop (16a): no page errors', errors.length === 0, errors)
    await slow.close()
  }

  // H1: the voice inside and outside a saved highlight (owner ruling 9 Dec 2026, owner round 1, items 12 and 13).
  // Paragraphs 0–2 hold one sage highlight; the voice starts inside it (the saved place, 0:40), then runs past it.
  // Dark is neutral grey since 18 Dec 2026 (fb18-paper: White/Paper/Dark), so its washes are #cacaca, no longer warm.
  const IN_HIGHLIGHT = { light: 'rgba(70, 55, 25, 0.24)', dark: 'rgba(202, 202, 202, 0.12)' }
  const M21_WASH = { light: 'rgba(204, 160, 80, 0.27)', dark: 'rgba(202, 202, 202, 0.14)' }
  for (const theme of ['light', 'dark']) {
    const marked = await newContext(browser, `desktop-highlight-${theme}`, { viewport: { width: 1440, height: 900 } }, 0,
      { theme, highlights: [{ paragraphIndex: 0, fromWord: 0, endParagraphIndex: 2, toWord: 100000, color: 'sage' }] })
    const { page, errors } = await openReader(marked, MARGIN)
    /** The spoken word, its wash, and every paragraph that holds a highlight stroke, as painted now. */
    const marks = () => page.evaluate(() => {
      const shown = el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight }
      const current = [...document.querySelectorAll('[data-testid="lab-word"].is-current')].find(shown)
      const wash = current?.querySelector('[data-testid="nr-audio-word"]')
      const style = wash ? getComputedStyle(wash) : null
      const paragraphs = [...document.querySelectorAll('.lab-hearing-line')].filter(line => line.querySelector(':scope > .lab-highlight-stroke'))
      return {
        theme: document.documentElement.dataset.theme,
        voice: current ? `${current.dataset.paragraphIndex}:${current.dataset.wordIndex}` : null,
        inHighlight: !!current && /\bis-hl-/.test(current.className),
        wash: style ? { background: style.backgroundColor, shadow: style.boxShadow, radius: style.borderRadius } : null,
        strokes: document.querySelectorAll('.lab-highlight-stroke').length,
        paragraphs: paragraphs.map(line => ({ background: getComputedStyle(line).backgroundColor, isolation: getComputedStyle(line).isolation })),
      }
    })
    await page.getByTestId('nr-header-play').click()
    await waitFor(page, s => s.playing && !!s.voice, 8000)
    // The stand-in's clock all but stops (0 would read as 1×): the voice stays on its word while the page is measured.
    await page.evaluate(() => { window.__audioRate = 0.0001 })
    await page.waitForTimeout(800)
    const inside = await marks()
    ok(`desktop H1 ${theme}: the voice plays inside the saved highlight, whose strokes are drawn`, inside.theme === theme && inside.inHighlight && inside.strokes > 0 && inside.paragraphs.length > 0, { voice: inside.voice, inHighlight: inside.inHighlight, strokes: inside.strokes })
    ok(`desktop H1 ${theme}: no paragraph behind a highlight carries a backdrop (rule 11.3a)`,
      inside.paragraphs.length > 0 && inside.paragraphs.every(p => p.background === 'rgba(0, 0, 0, 0)' && (theme === 'dark' || p.isolation === 'auto')), inside.paragraphs.slice(0, 4))
    // In the pixels: with the spoken paragraph's own contents hidden, what is left inside it is the page beside it.
    const probe = await page.evaluate(() => {
      const current = [...document.querySelectorAll('[data-testid="lab-word"].is-current')].find(word => word.getBoundingClientRect().height > 0)
      const line = current?.closest('.lab-hearing-line')
      if (!line) return null
      line.classList.add('h1-probe')
      const hide = document.createElement('style')
      hide.id = 'h1-probe-style'
      hide.textContent = '.h1-probe * { visibility: hidden !important; }'
      document.head.append(hide)
      const r = line.getBoundingClientRect()
      const top = Math.max(r.top, 120), bottom = Math.min(r.bottom, innerHeight - 140)
      const y = Math.round((top + bottom) / 2)
      return { y, inside: [0.25, 0.5, 0.75].map(f => Math.round(r.left + r.width * f)), outside: Math.round(r.right + 30), visible: bottom - top }
    })
    let pixels = null
    if (probe && probe.visible > 20) {
      await page.waitForTimeout(150)
      const shot = (await page.screenshot()).toString('base64')
      pixels = await page.evaluate(async ({ shot, probe }) => {
        const bitmap = new Image()
        await new Promise((resolve, reject) => { bitmap.onload = resolve; bitmap.onerror = reject; bitmap.src = `data:image/png;base64,${shot}` })
        const canvas = document.createElement('canvas')
        canvas.width = bitmap.width; canvas.height = bitmap.height
        const context = canvas.getContext('2d')
        context.drawImage(bitmap, 0, 0)
        const scale = bitmap.width / innerWidth
        // The mean of a 21 px square, not one pixel: the leather book's paper carries a fine grain (owner ruling, Anders,
        // 11 Dec 2026), which moves a single pixel by a few levels but not a block's mean; a block's backdrop would.
        const half = Math.round(10 * scale), side = 2 * half + 1
        const at = x => {
          const data = context.getImageData(Math.round(x * scale) - half, Math.round(probe.y * scale) - half, side, side).data
          const sum = [0, 0, 0]
          for (let i = 0; i < data.length; i += 4) { sum[0] += data[i]; sum[1] += data[i + 1]; sum[2] += data[i + 2] }
          return sum.map(v => Math.round(v / (side * side)))
        }
        return { inside: probe.inside.map(at), outside: at(probe.outside) }
      }, { shot, probe })
    }
    await page.evaluate(() => { document.getElementById('h1-probe-style')?.remove(); document.querySelector('.h1-probe')?.classList.remove('h1-probe') })
    const apart = pixels ? Math.max(...pixels.inside.flatMap(colour => colour.map((v, i) => Math.abs(v - pixels.outside[i])))) : null
    ok(`desktop H1 ${theme}: in the pixels the highlighted paragraph is the page's own colour, no block`, apart !== null && apart <= 3, { probe, pixels, apart })
    ok(`desktop H1 ${theme}: the spoken word inside the highlight is a deeper pass of it, no rim (rule 13.5b)`,
      inside.wash?.background === IN_HIGHLIGHT[theme] && inside.wash?.shadow === 'none', inside.wash)
    await page.screenshot({ path: path.join(output, `desktop-highlight-${theme}.png`) })
    // Past the highlight the spoken word is M-21 unchanged: the wash with its 2.5px rim.
    await page.evaluate(() => { window.__audioRate = 30 })
    await waitFor(page, s => !!s.voice && s.voice.p >= 3, 60000)
    await page.evaluate(() => { window.__audioRate = 0.0001 })
    await page.waitForTimeout(800)
    const outside = await marks()
    ok(`desktop H1 ${theme}: outside highlights the spoken word keeps M-21's wash and rim`,
      !outside.inHighlight && outside.wash?.background === M21_WASH[theme] && outside.wash?.shadow === `${M21_WASH[theme]} 0px 0px 0px 2.5px`, { voice: outside.voice, wash: outside.wash })
    ok(`desktop (highlight ${theme}): no page errors`, errors.length === 0, errors)
    await marked.close()
  }
} finally { await browser.close() }

server.close()
ok('nothing reached any other host', external.length === 0, external.slice(0, 10))
console.log(failures ? `${failures} check(s) failed` : 'all checks passed', `· screenshots in ${output}`)
process.exit(failures ? 1 : 0)
