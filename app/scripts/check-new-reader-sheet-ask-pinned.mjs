#!/usr/bin/env node
/**
 * The phone's answer sheet keeps its "Ask a follow-up" field at its foot (Anders, iPhone, 30 Dec 2026: after a
 * follow-up in an Explain sheet the field stood in the middle of the sheet, answer text above it and more answer text
 * under it). The conversation scrolls above the field and never under it.
 *
 * Phone (390 x 844, touch; Chromium as an iPhone, and WebKit where installed, ENGINES=chromium,webkit): a passage's
 * Explain with a long answer, then a follow-up whose long answer streams in slowly. Read while it streams, once it has
 * finished, scrolled to the end of the conversation, scrolled back to its top, and with a keyboard standing in (the
 * visual viewport shortened, as nrKeyboardSheet reads it). Each time: the field's foot is at the sheet's foot (inside
 * its bottom padding), and nothing of the conversation is under the field: the strip from the field's foot to the
 * sheet's foot is hit-tested every 2px and read in pixels. Chromium is given the iPhone's 34px safe area at the foot
 * (the page runs with viewport-fit=cover), which the sheet's bottom padding grows by.
 *
 * Built dist on 127.0.0.1; the AI route is answered in the page with a canned stream, every other host stubbed, service workers
 * blocked: nothing leaves the machine.
 *
 *   cd app && npm run build && node scripts/check-new-reader-sheet-ask-pinned.mjs   (NEW_READER_DIST=<dir>)
 */
import playwright from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const OUT = process.env.OUT || null
const ENGINES = (process.env.ENGINES || 'chromium,webkit').split(',')
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }

const PARA = 'Justified here means shown or vindicated to be righteous, demonstrated rather than initiated. James argues that faith proves itself genuine by what it does, as Abraham did when he offered his son on the altar.'
const LONG = Array.from({ length: 9 }, (_, i) => `${i + 1}. ${PARA}`).join('\n\n') + '\n\nThe last line of the answer ends here.'
const event = data => `data: ${JSON.stringify(data)}\n\n`
const START = event({ type: 'message_start', message: { id: 'm', role: 'assistant', content: [] } })
const STOP = event({ type: 'message_delta', delta: { stop_reason: 'end_turn' } }) + event({ type: 'message_stop' })
const pieces = LONG.match(/[^]{1,40}/g)

// The AI route, answered in the page (every engine; nothing reaches the network): the first answer at once, every later
// one streamed slowly (a piece every PIECE_MS), so the sheet can be read while it streams.
const PIECE_MS = Number(process.env.PIECE_MS) || 90
const SSE = { start: START, stop: STOP, deltas: pieces.map(piece => event({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: piece } })) }

const { origin, close } = await serveDist(dist)

/** The sheet, its field and what of the answer is drawn under the field. */
const probe = () => {
  const card = document.querySelector('[data-testid="nr-card"].is-sheet')
  const field = card?.querySelector('.nr-ask')
  if (!card || !field) return { card: !!card, field: !!field }
  const box = card.getBoundingClientRect(), f = field.getBoundingClientRect()
  const pad = parseFloat(getComputedStyle(card).paddingBottom) || 0
  // What a finger would hit in the strip from the field's foot to the sheet's foot: never answer text.
  const hits = []
  for (let y = Math.ceil(f.bottom) + 1; y < box.bottom - 1; y += 2) {
    for (const x of [box.left + 40, box.left + box.width / 2, box.right - 40]) {
      const hit = document.elementFromPoint(x, y)
      if (hit?.closest('.nr-card-answer, .lab-pcard-answer, .nr-card-question, .lab-pcard-you')) hits.push({ x: Math.round(x), y })
    }
  }
  return {
    card: { top: Math.round(box.top), bottom: Math.round(box.bottom), pad: Math.round(pad), scrollTop: Math.round(card.scrollTop), overflow: card.scrollHeight - card.clientHeight },
    field: { top: Math.round(f.top), bottom: Math.round(f.bottom) },
    gap: Math.round(box.bottom - f.bottom - pad), hits: hits.slice(0, 6),
    strip: { x: Math.ceil(box.left) + 2, y: Math.ceil(f.bottom) + 1, width: Math.floor(box.width) - 4, height: Math.floor(box.bottom) - Math.ceil(f.bottom) - 2 },
    streaming: !!card.querySelector('.nr-stream-caret, .nr-wait'),
  }
}
/** The strip from the field's foot to the sheet's foot, read in pixels as a reader sees it: one flat colour (no ink). */
async function ink(page, p) {
  if (!p?.strip || p.strip.height < 1) return { lightest: 0, darkest: 0 }
  const shot = await page.screenshot({ clip: p.strip, type: 'png' })
  return page.evaluate(async data => {
    const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode()
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0)
    const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let lightest = 0, darkest = 255
    for (let i = 0; i < px.length; i += 4) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; lightest = Math.max(lightest, l); darkest = Math.min(darkest, l) }
    return { lightest: Math.round(lightest), darkest: Math.round(darkest) }
  }, shot.toString('base64'))
}
/** The field's foot stands on the sheet's bottom padding (to 2px), nothing of the conversation is under a finger in the
 *  strip below it, and nothing is drawn there. */
const read = async page => { const p = await page.evaluate(probe); return { ...p, ink: await ink(page, p) } }
/** Until the sheet has finished moving: none of its own animations running (its 280 ms rise) and the sheet and its field
 *  at the same place for REST_FRAMES frames in a row. A slow runner draws the rise late and slowly (verify 53059950446,
 *  WebKit: read 800 ms after the answer with the sheet still 246px short of its place); reading only once it stands
 *  reads what a reader sees. A sheet that never stands fails after SETTLE_MS. */
const REST_FRAMES = 3, SETTLE_MS = 10000
const atRest = page => page.evaluate(({ frames, ms }) => new Promise(resolve => {
  const start = performance.now()
  let last = '', still = 0, drawn = 0
  const look = () => {
    drawn++
    const card = document.querySelector('[data-testid="nr-card"].is-sheet')
    const field = card?.querySelector('.nr-ask')
    const moving = card ? card.getAnimations().filter(animation => animation.playState === 'running').map(animation => animation.animationName || animation.transitionProperty || 'animation') : []
    const at = card && field ? [card.getBoundingClientRect(), field.getBoundingClientRect()].map(r => `${r.top.toFixed(1)},${r.bottom.toFixed(1)}`).join(' ') : ''
    still = at && at === last && !moving.length ? still + 1 : 0
    last = at
    const waited = Math.round(performance.now() - start)
    if (still >= frames) return resolve({ still: true, waited, drawn })
    if (waited > ms) return resolve({ still: false, waited, drawn, at, moving })
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}), { frames: REST_FRAMES, ms: SETTLE_MS })
const restedRead = async (page, label) => {
  const rest = await atRest(page)
  if (!rest.still) ok(`${label}: the sheet came to rest within ${SETTLE_MS / 1000} s (it was still moving)`, false, rest)
  return read(page)
}
const pinned = p => !!p?.field && Math.abs(p.gap) <= 2 && !p.hits.length && p.ink.lightest - p.ink.darkest <= 24

async function run(engine) {
  const launcher = playwright[engine]
  let browser
  try { browser = await markInternal(await launcher.launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [], ...(engine === 'chromium' && process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) })) }
  catch (error) { console.log(`skip ${engine}: ${String(error.message).split('\n')[0]}`); return }
  const { defaultBrowserType: _ignored, ...device } = playwright.devices['iPhone 13']
  const context = await browser.newContext({ ...device, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && url.pathname.startsWith('/api/')) return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(handoff => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('qa:handoff-set', '1'); sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)) }
  }, handoffAt('moby-dick', 1, 2))
  await context.addInitScript(({ sse, ms }) => {
    const fetch = window.fetch.bind(window)
    let asked = 0
    window.fetch = (input, init) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url, location.href)
      const method = (init?.method || (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase()
      if (url.origin !== location.origin || method !== 'POST' || !/^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) return fetch(input, init)
      const slow = asked++ > 0
      const bytes = new TextEncoder()
      const body = new ReadableStream({
        async start(controller) {
          controller.enqueue(bytes.encode(sse.start))
          for (const delta of sse.deltas) {
            controller.enqueue(bytes.encode(delta))
            if (slow) await new Promise(resolve => setTimeout(resolve, ms))
          }
          controller.enqueue(bytes.encode(sse.stop))
          controller.close()
        },
      })
      return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }))
    }
  }, { sse: SSE, ms: PIECE_MS })
  const page = await context.newPage()
  // An iPhone in Safari with the page under its home bar (viewport-fit=cover): a 34px safe area at the foot.
  if (engine === 'chromium') await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34, bottomMax: 34 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const name = `${engine} phone sheet, Explain then a follow-up`
  const shot = async label => { if (OUT) await page.screenshot({ path: path.join(OUT, `sheet-ask-pinned-${engine}-${label}.png`) }) }
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)

  const selected = await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight * .45 && r.left > 0 && r.right < innerWidth })
    if (words.length < 9) return false
    const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[8], words[8].childNodes.length)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
    words[8].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    return true
  }) && await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
  ok(`${name}: a selection opens the bar`, selected)
  await page.waitForTimeout(400)
  await page.click('[data-testid="nr-selection-explain"]')
  const answered = n => page.waitForFunction(count => {
    const card = document.querySelector('[data-testid="nr-card"]')
    return !!card && (card.textContent.match(/The last line of the answer ends here\./g) || []).length >= count && !card.querySelector('.nr-stream-caret, .nr-wait')
  }, n, { timeout: 30000 }).then(() => true, () => false)
  ok(`${name}: Explain's long answer arrives`, await answered(1))
  await page.waitForTimeout(800)
  const explained = await restedRead(page, `${name}: after Explain`)
  ok(`${name}: after Explain the field stands at the sheet's foot, nothing under it`, pinned(explained), explained)

  await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('And how does Paul read it?')
  await page.keyboard.press('Enter')
  // While it streams: read three times as the answer grows.
  let streamed = 0
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(Math.round(pieces.length * PIECE_MS / 4))
    const p = await read(page)
    if (p.streaming) streamed++
    ok(`${name}: while the follow-up streams (${i + 1}), the field stays at the sheet's foot, nothing under it`, pinned(p), p)
    if (i === 1) await shot('streaming')
  }
  ok(`${name}: the follow-up was read while it streamed`, streamed > 0, { streamed })
  ok(`${name}: the follow-up's long answer arrives`, await answered(2))
  await page.waitForTimeout(800)
  const done = await read(page)
  ok(`${name}: once it has finished, the field stays at the sheet's foot, nothing under it`, pinned(done), done)
  ok(`${name}: the conversation scrolls in the sheet`, done.card?.overflow > 0, done.card)
  await shot('answered')
  for (const [where, to] of [['scrolled to the end', 'end'], ['scrolled to the top', 'top']]) {
    await page.evaluate(to => { const card = document.querySelector('[data-testid="nr-card"]'); card.scrollTop = to === 'end' ? card.scrollHeight : 0 }, to)
    await page.waitForTimeout(400)
    const p = await read(page)
    ok(`${name}: ${where}, the field stays at the sheet's foot, nothing under it`, pinned(p), p)
    if (to === 'end') await shot('end')
  }
  // The keyboard: the field focused and the visual viewport shortened by a keyboard's height (nrKeyboardSheet).
  await page.evaluate(() => {
    const vv = window.visualViewport
    const height = innerHeight - 336
    Object.defineProperty(vv, 'height', { configurable: true, get: () => height })
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 })
    document.querySelector('[data-testid="nr-card"] [data-testid="nr-card-input"]')?.focus()
    vv.dispatchEvent(new Event('resize'))
  })
  await page.waitForTimeout(600)
  const keyed = await page.evaluate(() => ({ keyboard: document.querySelector('[data-testid="nr-card"]')?.hasAttribute('data-nr-keyboard') }))
  const kp = await restedRead(page, `${name}: with the keyboard up`)
  ok(`${name}: with the keyboard up${keyed.keyboard ? '' : ' (not raised here)'}, the field stays at the sheet's foot, nothing under it`, pinned(kp), { ...kp, ...keyed })
  await shot('keyboard')
  ok(`${name}: no page error`, errors.length === 0, errors)
  await browser.close()
}

if (OUT) { const fs = await import('node:fs/promises'); await fs.mkdir(OUT, { recursive: true }) }
for (const engine of ENGINES) await run(engine)
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed || !results.length ? 1 : 0)
