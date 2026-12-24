#!/usr/bin/env node
/**
 * Live words while dictating, signed in (Anders, 11 Dec 2026). A signed-in reader taps the microphone in an Ask
 * field: the words show in the field as they are spoken, from the browser's own speech recognition (interim
 * results), and the xAI transcript replaces them on stop. Here the browser's recognition is a fake that emits
 * interim results on cue, the microphone and MediaRecorder are fakes (no microphone is asked for), and
 * /api/dictation is answered here: no audio and no AI request leaves the machine. Then the same flow with no
 * speech recognition in the browser: nothing shows while recording, the xAI text appears on stop, no notice.
 * Spread and phone; screenshots of the live words with --out <dir>.
 *
 * Built dist served on 127.0.0.1; every other host stubbed; headless and muted.
 *
 *   node scripts/check-new-reader-dictation-live.mjs [--out <dir>]
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the dictation route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const outAt = process.argv.indexOf('--out')
const OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : ''
if (OUT) await fs.mkdir(OUT, { recursive: true })
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const sessionKeys = new Set(['sb-qa-auth-token'])
for (const name of await fs.readdir(path.join(dist, 'assets'))) {
  if (!name.endsWith('.js')) continue
  for (const match of (await fs.readFile(path.join(dist, 'assets', name), 'utf8')).matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) sessionKeys.add(`sb-${match[1]}-auth-token`)
}
const USER = '00000000-0000-4000-8000-0000000000d7'
const PROVIDER_TEXT = 'What does Ishmael mean by the watery part of the world?'
const PAID = /^\/api\/(?:lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap|own-catch-up|own-text-repair|lab-voice-[^/]+|voice-session|dictation|define|explain)(?:$|\/)/

async function readerContext({ phone, recognition }) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block',
  })
  const log = { dictation: [], paid: [] }
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname === '/auth/v1/user') return json(200, { id: USER, aud: 'authenticated', email: 'qa-dictation-live@test.tinct.app', user_metadata: {} })
      return json(200, url.pathname.startsWith('/rest/v1/') && !url.pathname.startsWith('/rest/v1/rpc/') ? [] : {})
    }
    if (url.origin !== origin) return route.fulfill({ status: 404, body: '' })
    if (request.method() === 'POST' && url.pathname === '/api/dictation') {
      log.dictation.push({ at: Date.now(), auth: request.headers().authorization || '' })
      // A little time "transcribing", so the live words are seen standing until xAI's text replaces them.
      return new Promise(resolve => setTimeout(resolve, 700)).then(() => json(200, { text: PROVIDER_TEXT }))
    }
    if (request.method() === 'POST' && PAID.test(url.pathname)) { log.paid.push(url.pathname); return json(503, { error: 'stubbed' }) }
    return route.continue()
  })
  await context.addInitScript(({ keys, user, handoff, recognition }) => {
    if (!sessionStorage.getItem('qa:seeded')) {
      sessionStorage.setItem('qa:seeded', '1')
      localStorage.setItem('tinct:wipe-v1-done', '1')
      localStorage.setItem('tinct:selection-actions-used', '1')
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'book', seenOnce: { 'intro:device': true, [`intro:account:${user}`]: true } }))
      const session = JSON.stringify({ access_token: 'qa-dictation-live', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: { id: user, email: 'qa-dictation-live@test.tinct.app', aud: 'authenticated', user_metadata: {} } })
      for (const key of keys) localStorage.setItem(key, session)
    }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    // The microphone and the recorder: fakes, so no microphone is asked for and nothing is heard.
    const track = { stop() {}, kind: 'audio' }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) } })
    class FakeRecorder {
      static isTypeSupported(type) { return type === 'audio/webm;codecs=opus' }
      constructor(_stream, options = {}) { this.mimeType = options.mimeType || 'audio/webm'; this.state = 'inactive'; this.ondataavailable = this.onstart = this.onstop = this.onerror = null }
      start() { this.state = 'recording'; setTimeout(() => this.onstart?.(), 30) }
      stop() {
        if (this.state === 'inactive') return
        this.state = 'inactive'
        setTimeout(() => { this.ondataavailable?.({ data: new Blob([new Uint8Array(800)], { type: this.mimeType }) }); this.onstop?.() }, 30)
      }
    }
    window.MediaRecorder = FakeRecorder
    // The browser's speech recognition: a fake the check drives (window.__qaSay), or none at all.
    window.__qaRecognitions = []
    delete window.SpeechRecognition
    delete window.webkitSpeechRecognition
    if (recognition) {
      class FakeRecognition {
        constructor() { this.continuous = false; this.interimResults = false; this.lang = ''; this.onstart = this.onresult = this.onerror = this.onend = null; this.running = false; window.__qaRecognitions.push(this) }
        start() { this.running = true; setTimeout(() => this.onstart?.(), 10) }
        stop() { this.running = false }
      }
      window.webkitSpeechRecognition = FakeRecognition
      window.__qaSay = parts => {
        const live = window.__qaRecognitions.filter(r => r.running).at(-1)
        if (!live) return false
        live.onresult?.({ results: parts.map(([transcript, isFinal]) => ({ isFinal, 0: { transcript } })) })
        return { interim: live.interimResults, continuous: live.continuous }
      }
    } else window.__qaSay = () => false
  }, { keys: [...sessionKeys], user: USER, handoff: handoffAt('moby-dick', 1, 2), recognition })
  return { context, log }
}

const markingReady = async page => {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
}

/** Select some words on screen: a mouse drag on desktop, the system's selection on the phone. */
async function select(page, phone, from = 20, to = 26) {
  const at = await page.evaluate(({ from, to }) => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 && r.left > 0 && r.right < innerWidth })
    const a = words[from], b = words[to]
    if (!a || !b) return null
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
    return { x0: ra.left + 2, y0: ra.top + ra.height / 2, x1: rb.right - 2, y1: rb.top + rb.height / 2 }
  }, { from, to })
  if (!at) return false
  if (phone) {
    await page.evaluate(({ from, to }) => {
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
        .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 && r.left > 0 && r.right < innerWidth })
      const range = document.createRange(); range.setStart(words[from], 0); range.setEnd(words[to], words[to].childNodes.length)
      const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
      words[to].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    }, { from, to })
  } else {
    await page.mouse.move(at.x0, at.y0); await page.mouse.down()
    await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  }
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}

const FIELD = '[data-testid="nr-card"][data-kind="ask"] [data-testid="nr-card-input"]'
const fieldValue = page => page.locator(FIELD).first().inputValue().catch(() => null)
/** The field's microphone, or (while recording, where the field draws one) its stop button. */
const micButton = page => page.locator('[data-testid="nr-card"][data-kind="ask"] [data-testid="nr-card-input-button"]:is([data-button="stop"], [data-button="mic"])').first()

const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page', phone: false },
  { name: 'phone', query: 'layout=phone', phone: true },
]

for (const layout of LAYOUTS) {
  for (const recognition of [true, false]) {
    const label = `${layout.name}, ${recognition ? 'browser recognition' : 'no browser recognition'}`
    const { context, log } = await readerContext({ phone: layout.phone, recognition })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await markingReady(page)
    await page.waitForTimeout(1500)
    if (!await select(page, layout.phone)) { ok(`${label}: a selection opens the bar`, false); await context.close(); continue }
    await page.click('[data-testid="nr-selection-ask"]')
    const opened = await page.waitForSelector(FIELD, { timeout: 8000 }).then(() => true, () => false)
    ok(`${label}: Ask opens its field`, opened)
    if (!opened) { await context.close(); continue }
    await page.waitForTimeout(400)
    const mic = page.locator('[data-testid="nr-card"][data-kind="ask"] [data-testid="nr-card-input-button"][data-button="mic"]').first()
    ok(`${label}: the field offers the microphone`, await mic.count() > 0)
    await mic.click()
    await page.waitForFunction(() => document.querySelector('[data-testid="nr-card"][data-kind="ask"] [data-testid="nr-card-input-button"][aria-pressed="true"]'), null, { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(200)

    if (recognition) {
      const said1 = await page.evaluate(() => window.__qaSay([['What does', false]]))
      ok(`${label}: the preview runs with interim results, continuously`, said1 && said1.interim && said1.continuous, said1)
      await page.waitForTimeout(150)
      ok(`${label}: the first interim words show in the field`, (await fieldValue(page)) === 'What does', await fieldValue(page))
      await page.evaluate(() => window.__qaSay([['What does', true], ['Ishmael mean by the watery part', false]]))
      await page.waitForTimeout(150)
      const live = await fieldValue(page)
      ok(`${label}: the words grow as they are spoken`, live === 'What does Ishmael mean by the watery part', live)
      ok(`${label}: nothing is sent while speaking`, log.dictation.length === 0, log.dictation.length)
      if (OUT) await page.screenshot({ path: path.join(OUT, `live-words-${layout.name}.png`) })
    } else {
      await page.waitForTimeout(400)
      ok(`${label}: nothing shows in the field while recording`, (await fieldValue(page)) === '', await fieldValue(page))
    }

    await micButton(page).click()
    await page.waitForTimeout(250)
    if (recognition) ok(`${label}: the live words stand while xAI writes`, (await fieldValue(page)) === 'What does Ishmael mean by the watery part', await fieldValue(page))
    const replaced = await page.waitForFunction(({ sel, text }) => document.querySelector(sel)?.value === text, { sel: FIELD, text: PROVIDER_TEXT }, { timeout: 8000 }).then(() => true, () => false)
    ok(`${label}: xAI's transcript replaces them on stop`, replaced, await fieldValue(page))
    ok(`${label}: one recording sent, signed in`, log.dictation.length === 1 && log.dictation[0].auth.startsWith('Bearer '), log.dictation.length)
    if (recognition) {
      const late = await page.evaluate(() => window.__qaSay([['late words', false]]))
      await page.waitForTimeout(150)
      ok(`${label}: the browser's recognition stopped with the recording`, late === false && (await fieldValue(page)) === PROVIDER_TEXT, late)
      if (OUT) await page.screenshot({ path: path.join(OUT, `final-text-${layout.name}.png`) })
    }
    const notice = await page.evaluate(() => [...document.querySelectorAll('[role="status"], [role="alert"]')].map(el => el.textContent.trim()).filter(t => /dictation|microphone/i.test(t)))
    ok(`${label}: no dictation notice`, notice.length === 0, notice)
    ok(`${label}: no other paid request`, log.paid.length === 0, log.paid)
    ok(`${label}: no page errors`, errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`)
process.exit(failed ? 1 : 0)
