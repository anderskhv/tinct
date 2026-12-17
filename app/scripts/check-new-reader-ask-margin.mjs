#!/usr/bin/env node
/**
 * A typed Ask lands in the margin (owner ruling, Anders 10 Dec 2026: "Ask should also land in the margin"; S4 F103,
 * DESIGN-RULES 5.5a, 6.6, R-110). With the switch on, on the spread and in the margin reader: select a passage → Ask →
 * type a question → the answer arrives → it is saved in production's saved-card format (chat history, card kind "ask"
 * with the passage's anchor, as Explain saves) → its AI margin number appears beside the passage → the number survives a
 * reload → a click on the number opens the same answer again, never asked again. Built dist served on 127.0.0.1; the
 * AI route answers with a canned stream (no AI call leaves the machine); every other host stubbed; headless.
 *
 *   node scripts/check-new-reader-ask-margin.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { pause, until } from './lib/waits.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }

const QUESTION = 'What magic does he mean?'
const ANSWER = 'The pull water has on anyone left to wander.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page' },
  { name: 'margin reader', query: 'layout=desktop&view=margin' },
]
const markingReady = async page => {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
}
const savedAsks = page => page.evaluate(() => {
  try { return (JSON.parse(localStorage.getItem('tinct:chat-history:moby-dick') || '[]')).filter(item => item.card?.kind === 'ask' && !item.card.gone) } catch { return [] }
})
// The spread's number carries its card's id; the margin reader's notes column carries it on the number's note.
const numberSelector = id => `[data-testid="nr-margin-number"][data-kind="ai"][data-anchor="${id}"], [data-testid="nr-margin-note"][data-anchor="${id}"] [data-testid="nr-margin-number"][data-kind="ai"]`
const aiNumber = (page, id) => page.locator(numberSelector(id)).first()

async function select(page) {
  const at = await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 140 && r.bottom < innerHeight - 160 && r.left > 0 && r.right < innerWidth })
    const from = words[4], to = words[8]
    if (!from || !to) return null
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
    return { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 }
  })
  if (!at) return false
  await page.mouse.move(at.x0, at.y0); await page.mouse.down()
  await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}

for (const layout of LAYOUTS) {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 1, 2) } })
  let asked = 0
  // The typed Ask's route (production's /api/lab-chat or /api/chat): a canned answer, counted.
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 404, body: '' })
    asked++
    return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await markingReady(page)
  await page.waitForTimeout(1500)

  ok(`${layout.name}: a selection opens the new bar`, await select(page))
  await page.click('[data-testid="nr-selection-ask"]')
  const card = await page.waitForSelector('[data-testid="nr-card"][data-kind="ask"]', { timeout: 8000 }).then(() => true, () => false)
  ok(`${layout.name}: Ask opens its card on the passage`, card)
  await page.locator('[data-testid="nr-card-input"]').first().pressSequentially(QUESTION)
  await page.keyboard.press('Enter')
  const answered = await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="ask"]')].some(el => el.textContent.includes(text)), ANSWER, { timeout: 20000 }).then(() => true, () => false)
  ok(`${layout.name}: the answer arrives in the card`, answered && asked === 1, { asked })

  // Saved as production saves Explain: a chat-history conversation whose card names its passage.
  await page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('tinct:chat-history:moby-dick') || '[]').some(item => item.card?.kind === 'ask') } catch { return false } }, null, { timeout: 10000 }).catch(() => {})
  const saved = await savedAsks(page)
  const entry = saved[0]
  const anchor = entry?.card?.anchor
  ok(`${layout.name}: the answer is saved as an ask card with its passage's anchor`, saved.length === 1 && entry.id === `mc_${entry.card.id}`
    && anchor && anchor.editionKey === 'original-en' && anchor.chapterNumber === 1 && Number.isInteger(anchor.paragraphIndex) && Number.isInteger(anchor.toWord)
    && entry.messages.some(m => m.role === 'user' && m.content === QUESTION) && entry.messages.some(m => m.role === 'assistant' && m.content.includes(ANSWER)), saved)
  const id = entry?.card?.id
  ok(`${layout.name}: its AI number appears beside the passage`, !!id && await aiNumber(page, id).count() === 1)

  // Close the card, reload: the number is still there.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await markingReady(page)
  const after = (await until(`${layout.name}: the saved Ask and its number to be back after the reload`, async () => ({ asks: await savedAsks(page), numbered: !!id && await aiNumber(page, id).isVisible().catch(() => false) }), got => got.asks.length === 1 && got.numbered)).asks
  ok(`${layout.name}: the saved Ask survives a reload`, after.length === 1 && after[0].card.id === id && !!after[0].card.anchor)
  const number = aiNumber(page, id)
  const visible = !!id && await number.isVisible().catch(() => false)
  ok(`${layout.name}: its number is there after the reload`, visible)
  if (layout.name === 'spread' && visible) {
    // Beside its passage: level with the first word of the anchored passage (same line, within a line's height).
    const level = await page.evaluate(({ id, p, w }) => {
      const n = document.querySelector(`[data-testid="nr-margin-number"][data-anchor="${id}"]`)?.getBoundingClientRect()
      const word = [...document.querySelectorAll(`[data-testid="lab-word"][data-paragraph-index="${p}"][data-word-index="${w}"]`)]
        .map(el => el.getBoundingClientRect()).find(r => r.width > 0 && r.right > 0 && r.left < innerWidth)
      return n && word ? Math.abs((n.top + n.bottom) / 2 - (word.top + word.bottom) / 2) : { n: !!n, word: !!word }
    }, { id, p: anchor.paragraphIndex, w: anchor.fromWord })
    ok('spread: the number stands level with its passage', typeof level === 'number' && level < 16, { level })
  }

  // It reopens from its number: the same answer, not asked again.
  await pause(page, 2000)
  if (visible) await number.click()
  const reopened = await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="ask"]')].some(el => el.textContent.includes(text)), ANSWER, { timeout: 10000 }).then(() => true, () => false)
  ok(`${layout.name}: the number opens the saved answer again`, reopened)
  const question = await page.evaluate(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="ask"]')].some(el => el.textContent.includes(text)), QUESTION)
  ok(`${layout.name}: the reopened card shows the question`, question)
  ok(`${layout.name}: nothing was asked again`, asked === 1, { asked })
  ok(`${layout.name}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
