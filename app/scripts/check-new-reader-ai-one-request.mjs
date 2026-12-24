#!/usr/bin/env node
/**
 * One AI action, one paid request (read-through 2, bug C, 11 Dec 2026). On production a real Explain sent two or
 * three `POST /api/chat` while its answer was still streaming; an instant stub sent one. This check answers the AI
 * route with a SLOW stream (a chunk every ~0.6 s, about 6 s in all) and counts the requests each action sends, signed
 * in (the speculative Explain on a settled selection is on; a tap on Explain must join it, never add another) and
 * signed out, on the spread, in the margin reader and on the phone: Explain, Define and Ask each send exactly one.
 * It also opens a book (bug D) and asserts that the reader sends no paid AI request by itself.
 *
 * Built dist served on 127.0.0.1; the AI route is answered here (no AI call leaves the machine); every other host is
 * stubbed; headless and muted.
 *
 *   node scripts/check-new-reader-ai-one-request.mjs
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

// ── The slow AI route: an SSE answer streamed a chunk at a time ────────────────────────────────────────────────
const CHUNK_MS = Number(process.env.AI_CHUNK_MS || 600)
const ANSWER_WORDS = 'The phrase names the sea as an enemy that never rests, cold and patient, waiting for anyone who goes out on it.'.split(' ')
const DEFINE_ANSWER = JSON.stringify({ kind: 'definition', definition: 'Intending harm. Here, the waves seem to wish the sailors ill.' })
const sseEvent = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
const slow = http.createServer((req, res) => {
  let raw = ''
  req.on('data', chunk => { raw += chunk })
  req.on('end', () => {
    let body = {}
    try { body = JSON.parse(raw) } catch { /* empty */ }
    const define = body.companion?.intent === 'define'
    const parts = define ? DEFINE_ANSWER.match(/.{1,12}/g) : ANSWER_WORDS.map((word, i) => (i ? ' ' : '') + word)
    // Each chunk carries one piece of the answer; ~10 chunks, the whole answer over ~6 s.
    const groups = []
    const per = Math.max(1, Math.ceil(parts.length / 10))
    for (let i = 0; i < parts.length; i += per) groups.push(parts.slice(i, i + per).join(''))
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
    res.write(`data: ${JSON.stringify({ type: 'message_start', message: { id: 'msg_stub', role: 'assistant', content: [] } })}\n\n`)
    let i = 0
    const timer = setInterval(() => {
      if (res.destroyed) { clearInterval(timer); return }
      if (i < groups.length) { res.write(sseEvent(groups[i++])); return }
      clearInterval(timer)
      res.end(`data: ${JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn' } })}\n\ndata: {"type":"message_stop"}\n\n`)
    }, CHUNK_MS)
    res.on('close', () => clearInterval(timer))
  })
})
await new Promise(resolve => slow.listen(0, '127.0.0.1', resolve))
const slowOrigin = `http://127.0.0.1:${slow.address().port}`

// ── Signed in: the built client's own session key, so the reader is signed in from its first paint ─────────────
const sessionKeys = new Set(['sb-qa-auth-token'])
for (const name of await fs.readdir(path.join(dist, 'assets'))) {
  if (!name.endsWith('.js')) continue
  for (const match of (await fs.readFile(path.join(dist, 'assets', name), 'utf8')).matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) sessionKeys.add(`sb-${match[1]}-auth-token`)
}
const USER = '00000000-0000-4000-8000-0000000000d1'
// Every route that spends on an AI provider (build/RELEASE.md § 4's paid list, AI and narration generation).
const PAID = /^\/api\/(?:lab-chat|chat|lab-chapter-notes|lab-catch-up|lab-recap|own-catch-up|own-text-repair|lab-voice-[^/]+|voice-session|dictation|define|explain)(?:$|\/)/

async function readerContext({ phone, signedIn, handoff }) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block',
  })
  const log = { ai: [], paid: [] }
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url())
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname === '/auth/v1/user') return signedIn ? json(200, { id: USER, aud: 'authenticated', email: 'qa-ai-one-request@test.tinct.app', user_metadata: {} }) : json(401, {})
      return json(200, url.pathname.startsWith('/rest/v1/') && !url.pathname.startsWith('/rest/v1/rpc/') ? [] : {})
    }
    if (url.origin !== origin) return route.fulfill({ status: 404, body: '' })
    if (request.method() === 'POST' && PAID.test(url.pathname)) log.paid.push({ path: url.pathname, at: Date.now() })
    if (request.method() === 'POST' && /^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) {
      let body = {}
      try { body = request.postDataJSON() ?? {} } catch { /* empty */ }
      log.ai.push({ path: url.pathname, intent: body.companion?.intent ?? (body.messages ? 'chat' : undefined), speculative: !!body.companion?.speculative, retry: !!request.headers()['x-tinct-retry'], at: Date.now() })
      return route.continue({ url: `${slowOrigin}${url.pathname}` })
    }
    if (url.pathname.startsWith('/api/') && PAID.test(url.pathname)) return json(503, { error: 'stubbed' })
    return route.continue()
  })
  await context.addInitScript(({ keys, user, signedIn, handoff }) => {
    if (sessionStorage.getItem('qa:seeded')) return
    sessionStorage.setItem('qa:seeded', '1')
    localStorage.setItem('tinct:wipe-v1-done', '1')
    localStorage.setItem('tinct:selection-actions-used', '1')
    sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
    if (signedIn) {
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'book', seenOnce: { 'intro:device': true, [`intro:account:${user}`]: true } }))
      const session = JSON.stringify({ access_token: 'qa-ai-one', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: { id: user, email: 'qa-ai-one-request@test.tinct.app', aud: 'authenticated', user_metadata: {} } })
      for (const key of keys) localStorage.setItem(key, session)
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { keys: [...sessionKeys], user: USER, signedIn, handoff })
  return { context, log }
}

const markingReady = async page => {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
}

/** Select words `from`..`to` of the book text on screen: a mouse drag on desktop, the system's selection on the phone. */
async function select(page, phone, from = 4, to = 8) {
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

/** Close the selection bar as a reader does: Escape on the desktop, the system selection cleared on the phone. */
async function dismiss(page, phone) {
  if (phone) await page.evaluate(() => getSelection()?.removeAllRanges())
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { state: 'detached', timeout: 4000 }).catch(() => {})
}

const answered = (page, kind, text) => page.waitForFunction(({ kind, text }) => [...document.querySelectorAll(`[data-testid="nr-card"][data-kind="${kind}"]`)]
  .some(el => el.textContent.includes(text)), { kind, text }, { timeout: 30000 }).then(() => true, () => false)

const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page', phone: false },
  { name: 'margin reader', query: 'layout=desktop&view=margin', phone: false },
  { name: 'phone', query: 'layout=phone', phone: true },
]
const ONLY = process.env.AI_ONE_LAYOUT

for (const signedIn of [true, false]) {
  for (const layout of LAYOUTS) {
    if (ONLY && !layout.name.startsWith(ONLY)) continue
    const who = signedIn ? 'signed in' : 'signed out'
    const label = `${layout.name}, ${who}`
    const { context, log } = await readerContext({ phone: layout.phone, signedIn, handoff: handoffAt('moby-dick', 1, 2) })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await markingReady(page)
    await page.waitForTimeout(3000)
    // Bug D: opening a book sends no paid AI request by itself.
    ok(`${label}: opening the book sends no paid AI request`, log.paid.length === 0, log.paid)

    // Explain: select, let the selection settle (signed in, the speculative Explain starts and streams), close the bar
    // and select the same words again (a reader adjusting a selection), then tap Explain while that answer is still
    // streaming; wait for the whole answer and a little longer.
    ok(`${label}: a selection opens the bar`, await select(page, layout.phone))
    await page.waitForTimeout(1200)
    await dismiss(page, layout.phone)
    await page.waitForTimeout(300)
    ok(`${label}: the same selection opens the bar again`, await select(page, layout.phone))
    await page.waitForTimeout(1200)
    const beforeTap = log.ai.length
    await page.click('[data-testid="nr-selection-explain"]')
    const explained = await answered(page, 'explain', ANSWER_WORDS.slice(-3).join(' '))
    await page.waitForTimeout(2500)
    ok(`${label}: Explain answers in its card`, explained)
    ok(`${label}: one Explain sends exactly one request`, log.ai.length === 1 && !log.ai[0].retry && log.ai[0].intent === 'explain',
      { beforeTap, requests: log.ai.map(({ intent, speculative, retry }) => ({ intent, speculative, retry })) })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(600)

    // Define: More → Define on a single word, while its answer streams.
    let start = log.ai.length
    const word = await select(page, layout.phone, 12, 12)
    if (word) {
      await page.click('[data-testid="nr-selection-more"]').catch(() => {})
      const define = page.locator('[data-testid="nr-more-row"][data-row="define"]').first()
      if (await define.count()) {
        await define.click()
        await answered(page, 'define', 'Intending harm')
        await page.waitForTimeout(2500)
        ok(`${label}: one Define sends exactly one request`, log.ai.length - start === 1, log.ai.slice(start).map(({ intent, speculative }) => ({ intent, speculative })))
      } else ok(`${label}: Define is offered under More`, false)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(600)
    } else ok(`${label}: a one-word selection opens the bar`, false)

    // Ask: a typed question on a passage, while its answer streams.
    start = log.ai.length
    if (await select(page, layout.phone, 20, 26)) {
      await page.waitForTimeout(1600)
      const settled = log.ai.length
      await page.click('[data-testid="nr-selection-ask"]')
      await page.waitForSelector('[data-testid="nr-card"][data-kind="ask"]', { timeout: 8000 }).catch(() => {})
      await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('What does he mean?')
      await page.keyboard.press('Enter')
      await answered(page, 'ask', ANSWER_WORDS.slice(-3).join(' '))
      await page.waitForTimeout(2500)
      // A selection's speculative Explain (signed in) may have started before Ask was pressed; Ask itself is one.
      const asks = log.ai.slice(settled).filter(entry => entry.intent !== 'explain')
      ok(`${label}: one Ask sends exactly one request`, asks.length === 1 && log.ai.length - settled === 1, log.ai.slice(start).map(({ intent, speculative }) => ({ intent, speculative })))
    } else ok(`${label}: a selection opens the bar for Ask`, false)

    ok(`${label}: no page errors`, errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
slow.close()
close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`)
process.exit(failed ? 1 : 0)
