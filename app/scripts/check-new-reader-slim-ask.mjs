#!/usr/bin/env node
/**
 * Type-to-ask opens a slim field where the pop-up was (owner ruling, Anders, 16 Dec 2026: "start typing in a pop-up
 * situation, it opens ask, but it shouldn't sort of quote the full paragraph. It should just open a slim text field
 * where the pop-up was"). With the switch on, on the spread and in the margin reader:
 *
 * - select a passage, type a letter: the selection bar is replaced in place by the Ask field alone, within a few px of
 *   the bar's box, with no label, no quoted passage and no card open; the caret holds the letter at its end; the passage
 *   stays painted in the text;
 * - type the rest and send: the request carries the selected passage as its context (the AI route is stubbed), and the
 *   Ask card opens with the question and its answer, without the quote;
 * - Escape, and a press outside with the field emptied, close the field and return to the selection and its bar;
 * - the bar's Ask button still opens the full Ask card with the quoted passage (unchanged).
 *
 * Built dist served on 127.0.0.1; service workers blocked; every other host stubbed; headless.
 *
 *   node scripts/check-new-reader-slim-ask.mjs [--shots <dir>]
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { pause, steadyBox, until } from './lib/waits.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const shotsAt = process.argv.indexOf('--shots')
const shots = shotsAt > 0 ? process.argv[shotsAt + 1] : null
if (shots) fs.mkdirSync(shots, { recursive: true })
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const ANSWER = 'He means the pull of the sea.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page' },
  { name: 'margin reader', query: 'layout=desktop&view=margin' },
]
const markingReady = async page => {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
}
const squash = text => text.replace(/\s+/g, ' ').trim()

async function select(page) {
  const at = await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 180 && r.bottom < innerHeight - 220 && r.left > 0 && r.right < innerWidth })
    const from = words[4], to = words[8]
    if (!from || !to) return null
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
    return { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 }
  })
  if (!at) return false
  await page.mouse.move(at.x0, at.y0); await page.mouse.down()
  await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  const shown = await page.waitForSelector('[data-testid="nr-selection-bar"] [data-testid="nr-selection-ask"]', { timeout: 8000 }).then(() => true, () => false)
  await page.waitForTimeout(350)
  return shown
}
const barBox = page => page.evaluate(() => {
  const bar = document.querySelector('[data-testid="nr-selection-bar"]')
  if (!bar) return null
  const r = bar.getBoundingClientRect()
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height, below: bar.classList.contains('is-below') }
})
const painted = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word.is-selecting')].map(el => el.textContent).join(' '))

for (const layout of LAYOUTS) {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 1, 2) }, viewport: { width: 1440, height: 900 }, scale: shots ? 2 : 1 })
  const requests = []
  let release
  const pending = new Promise(resolve => { release = resolve })
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, async route => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 404, body: '' })
    requests.push(route.request().postData() || '')
    await pending
    return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await markingReady(page)
  await page.waitForTimeout(1500)
  const tag = layout.name.replace(/\s+/g, '-')

  // 1. Select and type a letter: the slim field where the bar was.
  ok(`${layout.name}: a selection opens the bar`, await select(page))
  const before = await barBox(page)
  const selected = await painted(page)
  if (shots) await page.screenshot({ path: path.join(shots, `${tag}-1-bar.png`) })
  await page.keyboard.press('W')
  // The slim field has the caret and stands still (it takes the bar's place with a short motion): then it is measured.
  await until(`${layout.name}: the slim Ask field to take the caret`, () => page.evaluate(() => !!document.activeElement?.closest?.('[data-testid="nr-slim-ask"]')))
  await steadyBox(page, '[data-testid="nr-slim-ask"]')
  const slim = await page.evaluate(() => {
    const field = document.activeElement
    const host = field?.closest?.('[data-testid="nr-slim-ask"]')?.closest('[data-testid="nr-selection-bar"]') ?? field?.closest?.('[data-testid="nr-card"]') ?? null
    const r = host?.getBoundingClientRect()
    return {
      inSlim: !!field?.closest?.('[data-testid="nr-slim-ask"]'),
      tag: field?.tagName, value: field?.value, caret: field?.selectionStart, caretEnd: field?.selectionEnd,
      box: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null,
      cards: document.querySelectorAll('[data-testid="nr-card"]').length,
      quote: host ? host.querySelectorAll('blockquote, [data-testid="nr-card-quote"], .nr-card-quote').length : -1,
      label: host ? host.querySelectorAll('[data-testid="nr-card-label"], .nr-card-label, .nr-card-head').length : -1,
      buttons: host ? [...host.querySelectorAll('[data-testid="nr-card-input-button"]')].map(b => b.dataset.button) : [],
      // Everything the host shows besides the field itself (a textarea's text node is its value).
      text: host ? (() => { const copy = host.cloneNode(true); copy.querySelectorAll('textarea').forEach(el => el.remove())
        // Safari's own label (WritingLabel) is in the page but not on it: left out only while it is a clipped pixel.
        host.querySelectorAll('.writing-label').forEach((el, i) => { const box = el.getBoundingClientRect(); if (box.width <= 1 && box.height <= 1 && getComputedStyle(el).overflow === 'hidden') copy.querySelectorAll('.writing-label')[i].dataset.unseen = '' })
        copy.querySelectorAll('[data-unseen]').forEach(el => el.remove()); return copy.textContent.trim() })() : '',
    }
  })
  ok(`${layout.name}: typing opens the slim Ask field in the bar's place, no card`, slim.inSlim && slim.tag === 'TEXTAREA' && slim.cards === 0, slim)
  const near = before && slim.box && Math.abs(slim.box.left - before.left) <= 3 && Math.abs(slim.box.width - before.width) <= 3
    && (before.below ? Math.abs(slim.box.top - before.top) <= 3 : Math.abs(slim.box.bottom - before.bottom) <= 3)
    && Math.abs(slim.box.height - before.height) <= 6
  ok(`${layout.name}: the slim field stands within a few px of the bar's box`, near, { before, after: slim.box })
  ok(`${layout.name}: no quoted passage and no label in the slim field`, slim.quote === 0 && slim.label === 0 && slim.text === '', { quote: slim.quote, label: slim.label, text: slim.text })
  ok(`${layout.name}: the field has its send button (and mic, Talk where offered)`, slim.buttons.includes('send'), slim.buttons)
  ok(`${layout.name}: the caret holds the letter at its end`, slim.value === 'W' && slim.caret === 1 && slim.caretEnd === 1, { value: slim.value, caret: slim.caret })
  const stillPainted = await painted(page)
  ok(`${layout.name}: the passage stays highlighted in the text`, !!selected && stillPainted === selected, { selected, stillPainted })
  if (shots) await page.screenshot({ path: path.join(shots, `${tag}-2-slim.png`) })

  // 2. Escape: back to the selection and its bar.
  await pause(page, 400)
  await page.keyboard.press('Escape')
  const escaped = await until(`${layout.name}: Escape to put the selection's bar back in the slim field's place`, () => page.evaluate(() => ({
    slim: !!document.querySelector('[data-testid="nr-slim-ask"]'),
    bar: !!document.querySelector('[data-testid="nr-selection-bar"] [data-testid="nr-selection-ask"]'),
  })), escaped => !escaped.slim && escaped.bar)
  ok(`${layout.name}: Escape returns to the selection's bar`, !escaped.slim && escaped.bar && await painted(page) === selected, escaped)

  // 3. A press outside with the field emptied: back to the bar too.
  await pause(page, 300)
  await page.keyboard.press('Q')
  await page.waitForTimeout(300)
  await page.keyboard.press('Backspace')
  const reopened = await page.evaluate(() => document.activeElement?.closest?.('[data-testid="nr-slim-ask"]') ? document.activeElement.value : null)
  await page.mouse.click(8, 450)
  const clicked = await until(`${layout.name}: a press outside the emptied field to put the bar back`, () => page.evaluate(() => ({
    slim: !!document.querySelector('[data-testid="nr-slim-ask"]'),
    bar: !!document.querySelector('[data-testid="nr-selection-bar"] [data-testid="nr-selection-ask"]'),
  })), clicked => !clicked.slim && clicked.bar)
  ok(`${layout.name}: a press outside with the field empty returns to the bar`, reopened === '' && !clicked.slim && clicked.bar && await painted(page) === selected, { reopened, ...clicked })

  // 4. Type a question and send: the request carries the selection; the card shows question and answer, no quote.
  await pause(page, 350)
  await page.keyboard.press('W')
  await page.waitForTimeout(300)
  await page.keyboard.type('hat does he mean?')
  const question = await page.evaluate(() => document.activeElement?.value)
  if (shots) await page.screenshot({ path: path.join(shots, `${tag}-3-typed.png`) })
  await page.keyboard.press('Enter')
  const cardAt = () => page.locator('.nr-card[data-kind="ask"]').first().boundingBox({ timeout: 2000 })
  const waiting = await page.locator('.nr-ask-stars').waitFor({ timeout: 2000 }).then(() => true, () => false)
  const initial = waiting && await cardAt()
  ok(`${layout.name}: the card is visible while the server is held, with only one loading indicator`,
    initial && !await page.locator('[data-testid="nr-slim-ask"], .nr-wait-u.is-ring:visible').count())
  release()
  const answered = await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="ask"]')].some(el => el.textContent.includes(text)), ANSWER, { timeout: 20000 }).then(() => true, () => false)
  const final = answered && await cardAt()
  ok(`${layout.name}: the answer stays at its loading position`, initial && final &&
    Math.abs(initial.x - final.x) < 1 && Math.abs(initial.y - final.y) < 1 && !await page.locator('.nr-ask-stars').count(), { initial, final })
  const body = requests[0] ?? ''
  // The question goes with the passage it is about (useLabAsk: "[The reader highlighted this passage: …]").
  const strings = []
  const walk = value => { if (typeof value === 'string') strings.push(value); else if (value && typeof value === 'object') Object.values(value).forEach(walk) }
  try { walk(JSON.parse(body)) } catch { /* not JSON */ }
  const asked = strings.find(text => text.includes('What does he mean?'))
  ok(`${layout.name}: one request, carrying the question and the selected passage as context`, requests.length === 1 && !!asked
    && /The reader highlighted this passage/.test(asked) && squash(asked).includes(squash(selected)), { question, requests: requests.length, selected, asked })
  const card = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="nr-card"][data-kind="ask"]')
    return el ? { question: el.querySelector('[data-testid="nr-card-question"]')?.textContent ?? null, quote: el.querySelectorAll('[data-testid="nr-card-quote"]').length } : null
  })
  ok(`${layout.name}: sent, it grows into the Ask card: question then answer, no quote`, answered && card?.question === 'What does he mean?' && card.quote === 0, card)
  if (shots) await page.screenshot({ path: path.join(shots, `${tag}-4-answer.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)

  // 5. The bar's Ask button is unchanged: the full Ask card with its quoted passage.
  await page.mouse.click(8, 450)
  await page.waitForTimeout(300)
  ok(`${layout.name}: a second selection opens the bar`, await select(page))
  await page.click('[data-testid="nr-selection-ask"]')
  const full = await page.waitForSelector('[data-testid="nr-card"][data-kind="ask"] [data-testid="nr-card-quote"]', { timeout: 8000 }).then(() => true, () => false)
  ok(`${layout.name}: the Ask button still opens the full Ask card with the quote`, full)
  if (shots) await page.screenshot({ path: path.join(shots, `${tag}-5-ask-button.png`) })
  ok(`${layout.name}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
