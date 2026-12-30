import './lib/oldReader.cjs'
import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { markInternal } from './lib/internalTraffic.cjs'

const live = process.env.READER_LIVE === '1'
const origin = (process.env.TINCT_ORIGIN || 'https://tinct.app').replace(/\/+$/, '')
const output = 'artifacts/inline-audio-loading'
await fs.mkdir(output, { recursive: true })
// INLINE_AUDIO_DELAY (local runs only) holds each answer back the way production's answers arrive, so production's
// timing is reproduced here: 'announce' holds the chapter announcement (kind 'chapter-announcement'), 'text' the
// chapter's text, 'all' both, each answer by 300–1500 ms. Seeded, so a run is the same every time
// (INLINE_AUDIO_DELAY_SEED). Instant local answers hid a race production showed (release 5, 30 Dec 2026: a short
// announcement answered before the chapter's text, so the text was already in hand when the Retry case failed the
// next request): every case runs with each mode and without.
const delayMode = live ? 'off' : (process.env.INLINE_AUDIO_DELAY || 'off')
assert(['off', 'announce', 'text', 'all'].includes(delayMode), 'INLINE_AUDIO_DELAY is off, announce, text or all')
let delaySeed = Number(process.env.INLINE_AUDIO_DELAY_SEED || 1) >>> 0
function nextDelayMs() {
  delaySeed = (delaySeed + 0x6D2B79F5) >>> 0
  let t = delaySeed
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return 300 + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 1201)
}
/** The words said before a chapter ("Letter 1."): their own request, asked for only where the voice starts at a chapter's first word. */
const isAnnouncement = body => body?.kind === 'chapter-announcement'
/** Where the Retry case starts: well into Letter 1 (no announcement there), in paragraphs production has cached for both guest voices. */
const MID_PARAGRAPH = 4
const report = { live, delay: delayMode, cases: [], generated: 0, note: live
  ? 'Delayed real cached responses from the deployed Worker exercise preparation without new synthesis; native playback is not mocked.'
  : 'The built reader against a local ensure (chunks from the edition text, local WAV clips); native playback is not mocked.' }

// Pacing (30 Dec 2026). Production allows /api/narration/ensure 60 times a minute per IP (fixed 60 s window,
// routes/narration.ts NARRATION_ENSURE_RATE_PER_MINUTE); these cases from one runner, and retry-once.sh's second
// run 20 s later, went over it (deploy run 52761242472: "Rate limit exceeded"). Every ensure call is timed, across
// the retry too (the times are kept in the artifacts folder), and a case starts only when the last 60 s leave room
// for a whole case (about 6 calls; ENSURE_CASE_RESERVE kept free), so no 60 s ever holds more than ENSURE_PACE_MAX.
// Only the gap between cases changes; nothing inside a case waits.
const ENSURE_PACE_MAX = 45
const ENSURE_CASE_RESERVE = 15
const ensureTimesFile = output + '/ensure-times.json'
const ensureTimes = await fs.readFile(ensureTimesFile, 'utf8').then(text => JSON.parse(text).filter(at => Date.now() - at < 60_000)).catch(() => [])
const ensuresInLastMinute = (now = Date.now()) => ensureTimes.filter(at => now - at < 60_000).length
function noteEnsure() {
  ensureTimes.push(Date.now())
  fs.writeFile(ensureTimesFile, JSON.stringify(ensureTimes.slice(-200))).catch(() => {})
}
async function paceEnsures(label) {
  const started = Date.now()
  while (ensuresInLastMinute() + ENSURE_CASE_RESERVE > ENSURE_PACE_MAX) {
    const now = Date.now(), window = ensureTimes.filter(at => now - at < 60_000).sort((a, b) => a - b)
    await new Promise(resolve => setTimeout(resolve, Math.max(250, window[window.length - (ENSURE_PACE_MAX - ENSURE_CASE_RESERVE)] + 60_000 - now + 250)))
  }
  console.log(JSON.stringify({ event: 'ensure_pace', label, ensuresInLastMinute: ensuresInLastMinute(), waitedMs: Date.now() - started }))
}
// The busiest 60 s of this run (and the retry's first run): a later failure shows at once whether it was the limit.
function ensureRateSummary() {
  const sorted = [...ensureTimes].sort((a, b) => a - b)
  let busiest = 0
  for (let i = 0, j = 0; i < sorted.length; i++) { while (sorted[i] - sorted[j] >= 60_000) j++; busiest = Math.max(busiest, i - j + 1) }
  const first = sorted[0] ?? 0, perMinute = []
  for (const at of sorted) { const minute = Math.floor((at - first) / 60_000); perMinute[minute] = (perMinute[minute] ?? 0) + 1 }
  return { event: 'ensure_rate', total: sorted.length, busiest60s: busiest, perMinute: Array.from(perMinute, n => n ?? 0), limit: 60, paceMax: ENSURE_PACE_MAX }
}

// Before a deploy (PR CI, local runs) this checks the built client, not a Worker: forwarding its ensure
// calls to production tested the previous release's Worker and made the check as slow as production's
// cached ensure (over 15 s at times, 20 Oct 2026). So the ensure is answered here, the way the Worker
// answers it: the edition's own paragraphs, chunked and hashed by narrationCore, each chunk a short local
// WAV the browser really plays. After a deploy (READER_LIVE=1) the real Worker answers, as before.
const bundled = await build({ stdin: { contents: "export { chunkNarrationText, narrationTextForParagraph, narrationTokens, sha256Hex } from './src/narration/narrationCore'", resolveDir: process.cwd() },
  bundle: true, platform: 'node', format: 'esm', write: false })
const { chunkNarrationText, narrationTextForParagraph, narrationTokens, sha256Hex } = await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'))
const frankenstein = live ? null : JSON.parse(await fs.readFile('public/data/editions/frankenstein-original-en.json', 'utf8'))
const SECONDS_PER_WORD = 0.32
function silentWav(seconds, rate = 8000) {
  const samples = Math.round(seconds * rate), data = samples * 2, wav = Buffer.alloc(44 + data)
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + data, 4); wav.write('WAVE', 8); wav.write('fmt ', 12)
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(data, 40)
  return wav
}
async function localEnsure(body) {
  const chapter = frankenstein.chapters.find(c => c.number === body.chapter)
  assert(chapter, 'Known chapter ' + body.chapter)
  // The announcement, as the Worker answers it: paragraph 0 only, one short recording of the chapter's heading.
  if (isAnnouncement(body)) {
    assert.deepEqual(body.paragraphs.map(p => p.index), [0], 'An announcement asks for paragraph 0 only')
    const duration = 1.5, words = [{ text: 'Letter', start: 0, end: 0.75 }, { text: '1.', start: 0.75, end: 1.5 }]
    const chunk = { index: 0, wordFrom: 0, wordTo: 2, ready: true, hash: `fixture-${body.voice}-${body.chapter}-announce`,
      url: `/api/audio-file?fixture=inline-audio&clip=announce-${body.voice}-${body.chapter}&seconds=${duration}`, duration, words, timingsUsable: true }
    const paragraph = { paragraph: 0, status: 'ready', textHash: await sha256Hex('Letter 1.'), chunkCount: 1, readyChunks: 1, chunks: [chunk], duration, words, timingsUsable: true, source: 'cache' }
    return { bookId: body.bookId, editionKey: body.editionKey, chapter: body.chapter, voice: body.voice, model: 'fixture', mode: body.mode, paragraphs: [paragraph], generated: 0 }
  }
  const paragraphs = await Promise.all(body.paragraphs.map(async item => {
    const text = chapter.paragraphs[item.index]
    if (typeof text !== 'string') return { paragraph: item.index, status: 'failed', reason: 'unknown_paragraph' }
    const textHash = await sha256Hex(narrationTextForParagraph(text))
    // The Worker refuses a hash that is not the text's: so does this stand-in.
    if (item.textHash && item.textHash !== textHash) return { paragraph: item.index, status: 'text_mismatch', textHash }
    const tokens = narrationTokens(text)
    const chunks = chunkNarrationText(text).map(c => {
      const count = c.wordTo - c.wordFrom, duration = Math.max(1.5, Math.round(count * SECONDS_PER_WORD * 100) / 100)
      const words = tokens.slice(c.wordFrom, c.wordTo).map((word, i) => ({ text: word, start: Math.round(i * duration / count * 1000) / 1000, end: Math.round((i + 1) * duration / count * 1000) / 1000 }))
      return { index: c.index, wordFrom: c.wordFrom, wordTo: c.wordTo, ready: true, hash: `fixture-${body.voice}-${body.chapter}-${item.index}-${c.index}`,
        url: `/api/audio-file?fixture=inline-audio&clip=${body.voice}-${body.chapter}-${item.index}-${c.index}&seconds=${duration}`, duration, words, timingsUsable: true }
    })
    let offset = 0
    const words = chunks.flatMap(c => { const shifted = c.words.map(w => ({ text: w.text, start: Math.round((w.start + offset) * 1000) / 1000, end: Math.round((w.end + offset) * 1000) / 1000 })); offset += c.duration; return shifted })
    return { paragraph: item.index, status: 'ready', textHash, chunkCount: chunks.length, readyChunks: chunks.length, chunks, duration: Math.round(offset * 1000) / 1000, words, timingsUsable: true, source: 'cache' }
  }))
  return { bookId: body.bookId, editionKey: body.editionKey, chapter: body.chapter, voice: body.voice, model: 'fixture', mode: body.mode, paragraphs, generated: 0 }
}

// `voice` is what the guest is narrated with: signed out, only Ara ('f') and Helios ('m') play.
// `stored` is the voice in the reader's prefs; a stored Orion or Eve plays as the matching guest voice.
// `start` is where the reader opens and Play begins:
// - 'mid' (MID_PARAGRAPH): no announcement is said there, so the next request after Play is the text the voice waits
//   for. Loading, cancel, Retry, highlight and pause/resume are checked there.
// - 'chapter' (Letter 1's first word): the announcement is asked for beside the first sentences. `fail` names the
//   request that fails: 'announcement' (the voice goes on into the chapter, no Retry) or 'text' (Retry).
async function run(browser, engine, { phone = true, theme = 'dark', voice = 'f', stored = voice, reducedMotion = false, start = 'mid', fail = null } = {}) {
  const label = [engine, phone ? 'phone' : 'desktop', theme, stored === voice ? voice : stored + '-as-' + voice, reducedMotion ? 'reduced' : 'motion',
    start === 'mid' ? 'mid-chapter' : 'chapter-start-' + fail + '-fails', 'delay-' + delayMode].join('-')
  await paceEnsures(label)
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, serviceWorkers: 'block', reducedMotion: reducedMotion ? 'reduce' : 'no-preference' })
  await context.tracing.start({ screenshots: true, snapshots: true })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const errors = [], calls = []
  // `failNext`: the next ensure it matches is answered 503 (once). The first Play's first request waits on `gate`
  // (mid-chapter only, where the cancel is checked).
  let gateRelease, gate = new Promise(resolve => { gateRelease = resolve }), delayNext = start === 'mid', failNext = null
  const result = { label, calls, errors, passed: false }
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/*', async route => {
    let ensureBody = null
    try {
    const req = route.request(), url = new URL(req.url())
    if (url.pathname === '/api/narration/ensure') {
      const body = req.postDataJSON()
      ensureBody = body
      assert.equal(body.bookId, 'frankenstein')
      assert.equal(body.voice, voice)
      assert(calls.length < 80, 'Bounded cached acceptance')
      const call = { body, at: Date.now() }; calls.push(call)
      noteEnsure()
      if (failNext?.(body)) { failNext = null; call.injectedFailure = true; return route.fulfill({ status: 503, json: { error: 'unavailable' } }).catch(() => {}) }
      if (!live) {
        const json = await localEnsure(body)
        call.status = 200; call.generated = 0
        assert(json.paragraphs.every(p => p.status === 'ready'), JSON.stringify({ response: json.paragraphs.map(p => ({ paragraph: p.paragraph, status: p.status })), request: body }))
        if (delayMode === 'all' || (delayMode === 'announce' && isAnnouncement(body)) || (delayMode === 'text' && !isAnnouncement(body))) { call.heldMs = nextDelayMs(); await new Promise(resolve => setTimeout(resolve, call.heldMs)) }
        if (delayNext) { delayNext = false; call.delayed = true; await gate }
        call.urls = json.paragraphs.flatMap(p => (p.chunks || []).map(c => c.url).filter(Boolean))
        return route.fulfill({ json }).catch(() => {})
      }
      // Labelled as Tinct's own check so its cached narration is not counted as a visitor's. An announcement is
      // only ever read from the cache here ('cache' mode): acceptance never pays for a new recording.
      const postData = isAnnouncement(body) ? JSON.stringify({ ...body, mode: 'cache' }) : undefined
      const response = await route.fetch({ headers: { ...req.headers(), 'x-tinct-check': '1' }, ...(postData ? { postData } : {}), timeout: 15000, maxRetries: 1 })
      const json = await response.json()
      call.status = response.status(); call.generated = json.generated || 0
      assert.equal(response.status(), 200, JSON.stringify({ response: json, request: body }))
      assert.equal(call.generated, 0, 'Acceptance must reuse cache')
      report.generated += call.generated
      if (delayNext) { delayNext = false; call.delayed = true; await gate }
      call.urls = (json.paragraphs || []).flatMap(p => (p.chunks || []).map(c => c.url).filter(Boolean))
      return route.fulfill({ response, json }).catch(() => {})
    }
    if (req.method() !== 'GET') return route.abort()
    if (!live && url.pathname === '/api/audio-file' && url.searchParams.get('fixture') === 'inline-audio') {
      return route.fulfill({ status: 200, contentType: 'audio/wav', headers: { 'accept-ranges': 'bytes' }, body: silentWav(Number(url.searchParams.get('seconds'))) }).catch(() => {})
    }
    if (!live && url.origin === origin) {
      const pathname = ['/reader'].includes(url.pathname) ? '/app.html' : url.pathname
      const file = path.resolve('dist', '.' + pathname)
      if (file.startsWith(path.resolve('dist') + '/')) {
        try { if ((await fs.stat(file)).isFile()) return route.fulfill({ path: file }) } catch {}
      }
    }
    return route.continue()
    } catch (error) {
      errors.push('Network acceptance: ' + error.message.split('\n')[0] + (ensureBody ? ' request=' + JSON.stringify(ensureBody) : ''))
      await route.abort().catch(() => {})
    }
  })
  await page.addInitScript(({ theme, stored, paragraphIndex }) => {
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, primaryEdition: 'original-en', voicePersona: stored === 'm' ? 'male' : 'female', voicePersonaChosen: true, audiobookVoice: ['orion', 'eve'].includes(stored) ? stored : null }))
    sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'frankenstein', primaryEditionKey: 'original-en', savedPlace: { bookId: 'frankenstein', chapterNumber: 1, paragraphIndex, wordIndex: 0, page: 0 } }))
    window.__audio = null; window.__audioEvents = []
    const seen = new WeakSet()
    function observe(audio) {
      audio.muted = true; window.__audio = audio
      if (seen.has(audio)) return
      seen.add(audio)
      for (const type of ['playing', 'pause', 'ended', 'error']) audio.addEventListener(type, () => window.__audioEvents.push({ type, time: performance.now(), src: audio.currentSrc, currentTime: audio.currentTime }))
    }
    const NativeAudio = window.Audio
    window.Audio = function (...args) { const a = new NativeAudio(...args); observe(a); return a }
    window.Audio.prototype = NativeAudio.prototype
    Object.setPrototypeOf(window.Audio, NativeAudio)
    const nativePlay = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () { observe(this); return nativePlay.call(this) }
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { configurable: true, value: async () => { throw Error('Microphone disabled') } })
  }, { theme, stored, paragraphIndex: start === 'mid' ? MID_PARAGRAPH : 0 })
  try {
    // The desktop case asserts the existing paged inline-audio geometry;
    // explicitly choose Classic under a default-ON shared reader. Phone is
    // already paged and keeps its ordinary Read/Compare route.
    await page.goto(origin + (phone ? '/reader?layout=phone' : '/reader?view=two-page'), { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(500)
    assert.equal(calls.length, 0, 'Reading never synthesizes')
    if (live && process.env.TINCT_EXPECTED_BUNDLE) assert((await page.content()).includes(process.env.TINCT_EXPECTED_BUNDLE), 'Exact deployed bundle')
    const wordGeometry = () => page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap > .lab-passage [data-word-index]')]
      .filter(el => !el.closest('.lab-book-col-compare'))
      .map(el => { const r = el.getBoundingClientRect(); return {word: el.textContent, p: el.dataset.paragraphIndex, w: el.dataset.wordIndex, x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height)} }))
    const beforeWords = await wordGeometry()
    assert(beforeWords.length > 0, 'Capture actual reader words before Play')
    // The page the reader opened on is where the case says it starts: the chapter's first words, or well into it.
    if (start === 'mid') assert(beforeWords.some(w => Number(w.p) === MID_PARAGRAPH) && !beforeWords.some(w => Number(w.p) === 0), 'Opens well into the chapter, past its first words')
    else assert(beforeWords.some(w => Number(w.p) === 0 && Number(w.w) === 0), 'Opens at the chapter\'s first word')
    const header = page.getByTestId('lab-v2-play')
    const playingCount = () => page.evaluate(() => window.__audioEvents.filter(e => e.type === 'playing').length)
    if (start === 'mid') {
    const before = await header.boundingBox()
    await header.click()
    await page.waitForFunction(() => document.querySelector('[data-testid="lab-audio-spinner"]'))
    await page.getByRole('button', { name: 'Cancel audio loading' }).first().waitFor()
    await page.waitForTimeout(350)
    assert.deepEqual(await wordGeometry(), beforeWords, 'Play preparation preserves every displayed word and its geometry')
    const during = await header.boundingBox()
    assert.equal(during.width, before.width); assert.equal(during.height, before.height)
    assert.equal(await page.getByTestId('lab-narration-notice').count(), 0)
    const footer = phone ? page.getByTestId('lab-listen') : page.getByTestId('lab-hearing-pause')
    await footer.getByTestId('lab-audio-spinner').waitFor()
    if (reducedMotion) assert.equal(await footer.getByTestId('lab-audio-spinner').evaluate(el => getComputedStyle(el).animationName), 'none')
    await page.screenshot({ path: output + '/' + label + '-loading.png' })
    await footer.click()
    await page.waitForFunction(() => !document.querySelector('[data-testid="lab-audio-spinner"]'))
    const cancelledCalls = calls.length
    gateRelease()
    await page.waitForTimeout(650)
    assert.equal(calls.length, cancelledCalls, 'Cancellation stops new preparation')
    assert.equal(await playingCount(), 0, 'Late preparation must not start audio')
    result.cancelled = true

    failNext = () => true
    await header.click()
    } else if (fail === 'announcement') {
      // The announcement fails: nothing is said for it, and the voice goes on into the chapter's own words.
      failNext = isAnnouncement
      await header.click()
      await page.waitForFunction(() => window.__audioEvents.some(e => e.type === 'playing'), null, { timeout: 30000 })
      const injected = calls.find(call => call.injectedFailure)
      assert(injected && isAnnouncement(injected.body), 'Play at the chapter\'s start asked for its announcement, and that request failed')
      await assertNarrationGoesOn(page, calls, 'after the failed announcement')
      result.announcementFailed = true
      await page.screenshot({ path: output + '/' + label + '-playing.png' })
      result.events = await page.evaluate(() => window.__audioEvents)
      assert.deepEqual(errors, [])
      result.passed = true
      return
    } else {
      // The chapter's first sentences fail: the reader is told and offered Retry, whatever the announcement does.
      failNext = body => !isAnnouncement(body)
      await header.click()
    }
    await page.getByTestId('lab-narration-error').waitFor()
    assert.equal(await page.getByTestId('lab-audio-spinner').count(), 0)
    assert.notEqual(await page.getByTestId('lab-narration-error').evaluate(el => getComputedStyle(el).position), 'fixed')
    if (phone) {
      const errorBox = await page.getByTestId('lab-narration-error').boundingBox()
      const transportBox = await page.getByTestId('lab-phone-bar').boundingBox()
      assert(errorBox.y + errorBox.height <= transportBox.y + 2, 'Inline error clears transport')
    }
    const injected = calls.find(call => call.injectedFailure)
    assert(injected && !isAnnouncement(injected.body), 'Retry answers the failed chapter text')
    if (start === 'chapter') assert(injected.body.paragraphs.some(p => p.index === 0), 'The failed request is the chapter\'s first sentences')
    await page.screenshot({ path: output + '/' + label + '-retry.png' })
    const playedBeforeRetry = await playingCount()
    const start_ = await page.evaluate(() => performance.now())
    await page.getByTestId('lab-narration-retry').click()
    await page.waitForFunction(count => window.__audioEvents.filter(e => e.type === 'playing').length > count, playedBeforeRetry, { timeout: 30000 })
    result.retryStartMs = await page.evaluate(({ start, count }) => Math.round(window.__audioEvents.filter(e => e.type === 'playing')[count].time - start), { start: start_, count: playedBeforeRetry })
    await page.waitForFunction(() => !document.querySelector('[data-testid="lab-audio-spinner"]'))
    assert.equal(await page.getByTestId('lab-narration-error').count(), 0)
    result.retry = true
    await page.waitForFunction(() => document.querySelector('.lab-hearing-word.is-current, [data-testid="lab-word"].is-current'), null, { timeout: 15000 })
    assert.deepEqual(await wordGeometry(), beforeWords, 'Active narration paints the existing words without reflow')
    result.highlight = true
    if (start === 'mid') {
    await header.click()
    await page.waitForFunction(() => window.__audio?.paused)
    const playingBefore = await playingCount()
    await header.click()
    await page.waitForFunction(count => window.__audioEvents.filter(e => e.type === 'playing').length > count, playingBefore, { timeout: 30000 })
    result.pauseResume = true
    // No words are said before a place well into a chapter.
    assert(!calls.some(call => isAnnouncement(call.body)), 'Play well into a chapter asks for no announcement')
    }
    await page.screenshot({ path: output + '/' + label + '-playing.png' })
    result.events = await page.evaluate(() => window.__audioEvents)
    assert.deepEqual(errors, [])
    result.passed = true
  } catch (error) {
    result.error = error.stack
    result.failureState = await page.evaluate(() => ({
      readerReady: document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady,
      playLabel: document.querySelector('[data-testid="lab-v2-play"]')?.getAttribute('aria-label'),
      notice: document.querySelector('[data-testid="lab-narration-error"]')?.textContent,
      loading: !!document.querySelector('[data-testid="lab-audio-spinner"]'),
      audio: window.__audio && { paused: window.__audio.paused, readyState: window.__audio.readyState, networkState: window.__audio.networkState, currentTime: window.__audio.currentTime, errorCode: window.__audio.error?.code, src: window.__audio.currentSrc },
      events: window.__audioEvents?.map(({ type, time, currentTime, src }) => ({ type, time, currentTime, src })),
    })).catch(() => null)
    console.log('INLINE_AUDIO_FAILURE ' + JSON.stringify({ label, errors, calls: calls.map(({ at, status, generated, delayed, heldMs, injectedFailure, body }) => ({ at, status, generated, delayed, heldMs, injectedFailure, kind: body.kind, paragraphs: body.paragraphs.map(p => p.index), ...(status !== 200 && !injectedFailure ? { body } : {}) })), state: result.failureState }))
    await page.screenshot({ path: output + '/' + label + '-failure.png' }).catch(() => {})
    await context.tracing.stop({ path: output + '/' + label + '-trace.zip' }).catch(() => {})
  } finally {
    gateRelease()
    // Stop the actual player before draining routed requests and closing WebKit.
    // Never leave an open media element/tracing session in browser teardown.
    if (!page.isClosed()) {
      await page.getByTestId('lab-v2-play').evaluate(button => {
        if (button.getAttribute('aria-label') === 'Pause' || button.getAttribute('aria-label') === 'Cancel audio loading') button.click()
      }).catch(() => {})
    }
    console.log(JSON.stringify({ label, stage: 'cleanup', passed: result.passed }))
    let cleanupTimer
    try {
      await Promise.race([
        (async () => {
          // The case is already judged. An in-flight ensure forward may still be
          // waiting on the live Worker (15s, one retry): drop it rather than wait,
          // or cleanup outlasts its own budget (CI and deploy flakes, 2026-09-25).
          await page.unrouteAll({ behavior: 'ignoreErrors' })
          await context.tracing.stop().catch(() => {})
          await context.close()
        })(),
        new Promise((_, reject) => { cleanupTimer = setTimeout(() => reject(new Error('Browser cleanup exceeded 20 seconds')), 20000) }),
      ])
    } catch (error) {
      result.passed = false
      result.error = (result.error || '') + '\n' + error.message
    } finally { clearTimeout(cleanupTimer) }
    report.cases.push(result)
    await fs.writeFile(output + '/report.json', JSON.stringify(report, null, 2))
    console.log(JSON.stringify({ label, passed: result.passed, error: result.error, retryStartMs: result.retryStartMs }))
  }
}

/**
 * What the listener hears after a failed announcement: the chapter's own words, going on. Over two seconds the
 * player keeps sounding (at least one second of its recordings plays: the clock moves on, across clips too), the
 * button still offers Pause, only the chapter's recordings play, a word is lit, and no Retry or spinner is shown.
 */
async function assertNarrationGoesOn(page, calls, when) {
  const sample = () => page.evaluate(() => ({ label: document.querySelector('[data-testid="lab-v2-play"]')?.getAttribute('aria-label'),
    paused: window.__audio?.paused ?? true, src: window.__audio?.currentSrc || '', time: window.__audio?.currentTime ?? 0 }))
  const samples = [await sample()]
  for (let i = 0; i < 20; i += 1) { await page.waitForTimeout(100); samples.push(await sample()) }
  let played = 0
  for (let i = 1; i < samples.length; i += 1) played += samples[i].src === samples[i - 1].src ? Math.max(0, samples[i].time - samples[i - 1].time) : samples[i].time
  const summary = JSON.stringify({ played, first: samples[0], last: samples.at(-1) })
  assert(played >= 1, 'The voice moves on, never stalls, ' + when + ': ' + summary)
  assert.equal(samples.at(-1).label, 'Pause', 'Still playing ' + when + ': ' + summary)
  const announcementUrls = calls.filter(call => isAnnouncement(call.body)).flatMap(call => call.urls || [])
  assert(!samples.some(item => announcementUrls.some(url => item.src.includes(url))), 'What plays ' + when + ' is the chapter, not its announcement')
  await page.waitForFunction(() => document.querySelector('.lab-hearing-word.is-current, [data-testid="lab-word"].is-current'), null, { timeout: 15000 })
  await page.waitForFunction(() => !document.querySelector('[data-testid="lab-audio-spinner"]'))
  assert.equal(await page.getByTestId('lab-narration-error').count(), 0, 'No Retry ' + when)
}

for (const [engine, type] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await markInternal(await type.launch({ headless: true, ...(engine === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  try {
    for (const theme of ['dark', 'light']) await run(browser, engine, { theme })
    // At a chapter's first word the announcement comes first: its failure never stops the book; the text's shows Retry.
    for (const fail of ['announcement', 'text']) await run(browser, engine, { start: 'chapter', fail })
    if (engine === 'chromium') {
      await run(browser, engine, { phone: false })
      await run(browser, engine, { phone: false, theme: 'light', reducedMotion: true })
      await run(browser, engine, { voice: 'm' })
      // Signed out, a stored Orion or Eve is narrated by Helios or Ara.
      await run(browser, engine, { voice: 'm', stored: 'orion' })
      await run(browser, engine, { voice: 'f', stored: 'eve' })
      for (const fail of ['announcement', 'text']) await run(browser, engine, { phone: false, voice: 'm', start: 'chapter', fail })
    }
  } finally { await browser.close() }
}
report.ensureRate = ensureRateSummary()
await fs.writeFile(output + '/report.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify(report.ensureRate))
assert(report.cases.every(item => item.passed), 'Inline audio acceptance failed; inspect report and trace')
