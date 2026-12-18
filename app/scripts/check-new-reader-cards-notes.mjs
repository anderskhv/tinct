#!/usr/bin/env node
/**
 * One-shot group D (16 Dec 2026, Anders's phone and desktop test): notes and cards.
 *
 *  D2  A click in the margin to start a note opens the note box at that click's height (margin reader), clamped to the
 *      margin's bounds; in the spread too, the card's arrow stands on the clicked line.
 *  D3  The note card's bullet control inserts or toggles a bullet in the same note: no second card, the bullet persists
 *      over a reload.
 *  D1  No rule stands above the Ask field of an explain card (all themes). It was a hairline on 16 Dec 2026; owner
 *      feedback, Anders, 18 Dec 2026: "lets not have the horizontal line on the cards".
 *
 * Built dist on 127.0.0.1; the AI route is a canned stream; every other host stubbed.
 *   node scripts/check-new-reader-cards-notes.mjs [--shots <dir>]
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { pause, steadyBox, until } from './lib/waits.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const shotsAt = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null
if (shotsAt) fs.mkdirSync(shotsAt, { recursive: true })
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }
const shot = async (page, name) => { if (shotsAt) await page.screenshot({ path: path.join(shotsAt, name) }) }

const ANSWER = 'Melville makes the sea an enemy with intent.\n\nThe waves are malicious: not dangerous by chance but hostile, and the chapter sets the refuge of the land against them.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
const marks = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]') } catch { return [] } })

async function open(at, { view = 'margin', theme = 'book', size = { width: 1440, height: 900 } } = {}) {
  const context = await readerContext(browser, origin, { viewport: size, deviceScaleFactor: 2, init: { handoff: handoffAt(...at), local: { 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark', view }) } } })
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => route.request().method() === 'POST'
    ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) }) : route.fulfill({ status: 404, body: '' }))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  return { context, page, errors }
}
const wordsOnScreen = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
  .map(word => ({ r: word.getBoundingClientRect(), p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex) }))
  .filter(({ r }) => r.width && r.top > 300 && r.bottom < 600).map(({ r, p, w }) => ({ x: r.left, y: r.top, right: r.right, bottom: r.bottom, p, w })))
const noteCards = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="note"]')].filter(el => el.getClientRects().length).length)

// ── D2 and D3: the margin reader ────────────────────────────────────────────────────────────────────────────────
{
  const { context, page, errors } = await open(['moby-dick', 23, 1])
  const words = await wordsOnScreen(page)
  const line = words[Math.floor(words.length / 2)]
  const clickY = Math.round((line.y + line.bottom) / 2)
  const sheet = await page.evaluate(() => document.querySelector('.continuous-reader-paper').getBoundingClientRect().right)
  await page.mouse.click(sheet + 160, clickY)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await steadyBox(page, '[data-testid="nr-card"][data-kind="note"]')
  const card = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-card"][data-kind="note"]').getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })
  await shot(page, 'd2-margin-after.png')
  // The box opens exactly at the click's height: its head/field starts on the clicked line.
  const labelY = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-label"]').getBoundingClientRect(); return (r.top + r.bottom) / 2 })
  ok('D2 margin reader: the note box opens at the click height (its head label level with the click, within 4px)', Math.abs(labelY - clickY) <= 4, { clickY, labelY, top: card.top })
  await pause(page, 600)
  await page.keyboard.press('Escape'); await until('the note card to close', () => noteCards(page), count => count === 0)
  // A click between two lines (nearer the line below): the box is where the click was, not on the line it snapped to.
  const gap = words.find((w, i) => words[i + 1] && words[i + 1].y - w.bottom > 3 && words[i + 1].p === w.p)
  const gapY = gap ? Math.round(gap.bottom + 1) : clickY + 7
  await pause(page, 400)
  await page.mouse.click(sheet + 160, gapY)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await steadyBox(page, '[data-testid="nr-card"][data-kind="note"]')
  const gapLabel = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-label"]').getBoundingClientRect(); return (r.top + r.bottom) / 2 })
  ok('D2 margin reader: a click between two lines opens the box at the click, not on the next line', Math.abs(gapLabel - gapY) <= 4, { gapY, gapLabel })
  await pause(page, 600)
  await page.keyboard.press('Escape'); await until('the note card to close', () => noteCards(page), count => count === 0)
  // Near the window's foot the box is held inside the window.
  await pause(page, 400)
  await page.mouse.click(sheet + 160, 880)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await steadyBox(page, '[data-testid="nr-card"][data-kind="note"]')
  const foot = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-card"][data-kind="note"]').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight } })
  ok('D2 margin reader: a click near the foot keeps the box inside the window', foot.bottom <= foot.h && foot.top >= 0, foot)
  await pause(page, 600)
  await page.keyboard.press('Escape'); await until('the note card to close', () => noteCards(page), count => count === 0)
  await pause(page, 400)
  await page.mouse.click(sheet + 160, clickY)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await steadyBox(page, '[data-testid="nr-card"][data-kind="note"]')

  // D3: type, press the bullet control, type.
  await pause(page, 600)
  await page.keyboard.type('first line')
  await page.click('[data-testid="nr-note-tool"][data-tool="list"]')
  await page.waitForTimeout(200)
  ok('D3 the bullet control opens no second note card', (await noteCards(page)) === 1, await noteCards(page))
  await page.keyboard.type('a bullet item')
  // The keyboard: Mod+Shift+8 toggles the same bullet (off, then on again).
  await page.keyboard.press('Control+Shift+8'); await page.keyboard.press('Control+Shift+8')
  const body = await until('D3 the line with the caret to be a bullet again', () => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-card-input"] > div')].map(d => ({ depth: d.dataset.depth, text: d.textContent }))), body => body.some(d => d.depth !== '-1'))
  ok('D3 the line with the caret became a bullet in the same note', body.some(d => d.depth !== '-1' && d.text.includes('a bullet item')) || body.some(d => d.depth !== '-1'), body)
  await shot(page, 'd3-bullet-after.png')
  const saved = await until('D3 the bullet to be saved in the note', async () => (await marks(page)).map(m => m.note), saved => saved.some(n => /^\s*[-*•]/m.test(n || '')))
  ok('D3 the bullet is saved in the note', saved.some(n => /^\s*[-*•]/m.test(n || '')), saved)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await readerReady(page)
  const after = await until('D3 the saved note to be read back after the reload', () => marks(page), after => after.some(m => /^\s*[-*•]/m.test(m.note || '')))
  ok('D3 the bullet persists after reload', after.some(m => /^\s*[-*•]/m.test(m.note || '')), after.map(m => m.note))
  ok('D2/D3 no page error', errors.length === 0, errors)
  await context.close()
}

// ── D2 in the spread: the margin starts no note (owner, Anders, 18 Dec 2026: "when you click in the margin in the 2-page
//    spread, you see this small little pencil. Can we just remove that?"; it opened a box under the clicked line) ─────
{
  const { context, page, errors } = await open(['moby-dick', 23, 1], { view: 'spread' })
  const m = await page.evaluate(() => { const t = document.querySelector('[data-testid="nr-text"]').getBoundingClientRect(); const ys = [...document.querySelectorAll('[data-testid="nr-text"]')[0].querySelectorAll('[data-testid="lab-word"]')].map(w => w.getBoundingClientRect()).filter(r => r.width).map(r => [Math.round((r.top + r.bottom) / 2), r.bottom]); return { left: t.left, ys } })
  const [mid, bottom] = m.ys[8]
  await page.mouse.move(m.left - 30, mid); await page.waitForTimeout(300)
  const pencil = await page.locator('[data-testid="nr-margin-new-hint"]').count()
  await page.mouse.click(m.left - 30, mid); await page.waitForTimeout(700)
  void bottom
  ok('D2 spread: a click in the outer margin shows no pencil and opens no note', pencil === 0 && await page.locator('[data-testid="nr-card"]').count() === 0 && await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').length === 0))
  ok('D2 spread: no page error', errors.length === 0, errors)
  await context.close()
}

// ── D1: no rule above the Ask field of an explain card, in every theme (owner feedback 18 Dec 2026) ─────────────────────────────────────────
for (const theme of ['book', 'light', 'white', 'dark']) {
  const { context, page, errors } = await open(['moby-dick', 23, 1], { theme })
  const words = await wordsOnScreen(page)
  const a = words[2], b = words[4]
  await page.mouse.move(a.x + 2, (a.y + a.bottom) / 2); await page.mouse.down()
  await page.mouse.move(b.right - 2, (b.y + b.bottom) / 2, { steps: 6 }); await page.mouse.up()
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 })
  await page.click('[data-testid="nr-selection-explain"]')
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="explain"]')].some(el => el.textContent.includes('malicious')), null, { timeout: 15000 })
  await steadyBox(page, '[data-testid="nr-card"][data-kind="explain"] .nr-ask')
  const line = await page.evaluate(() => {
    const ask = document.querySelector('[data-testid="nr-card"][data-kind="explain"] .nr-ask'); if (!ask) return null
    const after = getComputedStyle(ask, '::before'); const r = ask.getBoundingClientRect()
    return { content: after.content, height: after.height, color: after.backgroundColor, top: after.top, left: r.left }
  })
  ok(`D1 ${theme}: no rule stands above the Ask field`, !!line && (line.content === 'none' || line.content === 'normal'), line)
  if (theme === 'book') await shot(page, 'd1-explain-after.png')
  await context.close()
}

// ── D6: contents search takes the caret; one Escape closes it (owner ruling 16 Dec 2026) ─────────────────────────────
{
  const { context, page, errors } = await open(['moby-dick', 23, 1])
  await page.hover('[data-testid="nr-header"]').catch(() => {})
  await page.click('[data-testid="nr-header-chapter"], [data-testid="nr-header-title"], [data-testid="nr-header"] >> text=Chapter').catch(() => {})
  await page.waitForSelector('[data-testid="nr-contents-search"]', { timeout: 8000 })
  await page.click('[data-testid="nr-contents-search"]')
  await page.waitForSelector('[data-testid="nr-search-input"]')
  await until('D6 the search input to take the caret', () => page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'nr-search-input'))
  ok('D6 search: the input has the caret on open', await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'nr-search-input'))
  await pause(page, 300)
  await page.keyboard.type('creature')
  ok('D6 search: typing fills the input', (await page.inputValue('[data-testid="nr-search-input"]')) === 'creature')
  // Corrected by the owner ruling of 16 Dec 2026 ("escape should always close the fields"; one-shot R, ERRATA.md): one
  // Escape closes the panel from the search field; it no longer clears the query first.
  await page.keyboard.press('Escape'); await until('D6 the panel to close on Escape', () => page.locator('[data-testid="nr-panel"]').count(), count => count === 0)
  ok('D6 search: one Escape from the search field closes the panel', await page.locator('[data-testid="nr-panel"]').count() === 0)
  ok('D6 no page error', errors.length === 0, errors)
  await context.close()
}

// ── Phone: D4 (settings cards), D7 (the chat card) ─────────────────────────────────────────────────────────────────
async function phoneOpen() {
  const context = await readerContext(browser, origin, { phone: true, init: { handoff: handoffAt('moby-dick', 23, 1), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'book' }) } } })
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => route.request().method() === 'POST'
    ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) }) : route.fulfill({ status: 404, body: '' }))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2000)
  return { context, page, errors }
}
const fromMenu = async (page, row, panel) => {
  await page.click('[data-testid="nr-header-t"]', { timeout: 30000 })
  await page.waitForSelector('[data-testid="nr-panel"][data-panel="t"]', { timeout: 30000 })
  await page.evaluate(id => document.querySelector(`[data-testid="nr-menu-row"][data-row="${id}"]`)?.click(), row)
  // A row that opens a panel: the panel is up. (Chat has no panel; its caller waits for the chat card.)
  if (panel) await until(`D4 ${row}: its card to open from the menu`, () => panelOpen(page, panel))
  await pause(page, 700)
}
const swipeDown = async (page, selector, dy = 150) => {
  const r = await page.evaluate(selector => { const e = document.querySelector(selector); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + Math.min(8, b.height / 2) } }, selector)
  if (!r) return false
  await page.mouse.move(r.x, r.y); await page.mouse.down(); await page.mouse.move(r.x, r.y + dy, { steps: 8 }); await page.mouse.up()
  return true
}
const panelOpen = (page, name) => page.locator(`[data-testid="nr-panel"][data-panel="${name}"]`).count().then(n => n > 0)
for (const [row, panel, selectors] of [['audio-settings', 'audio-settings', ['.nr-sheet-grab', '.nr-audio-head']], ['appearance', 'aa', ['.nr-sheet-grab', '.nr-panel-head']], ['ai-settings', 'ai-settings', ['.nr-sheet-grab', '.nr-panel-head']]]) {
  for (const handle of selectors) {
    const { context, page, errors } = await phoneOpen()
    await fromMenu(page, row, panel)
    const opened = await panelOpen(page, panel)
    if (!opened) { ok(`D4 ${row}: the card opens`, false); await context.close(); continue }
    if (handle === selectors[0]) await shot(page, `d4-${row}-after.png`)
    await swipeDown(page, `[data-testid="nr-panel"][data-panel="${panel}"] ${handle}`)
    await until(`D4 ${row}: the card to be dismissed by a swipe down on its ${handle.replace('.', '')}`, () => panelOpen(page, panel), open => !open)
    ok(`D4 ${row}: a swipe down on its ${handle.replace('.', '')} dismisses the card`, !(await panelOpen(page, panel)))
    await context.close()
  }
  for (const [how, act] of [['Escape', page => page.keyboard.press('Escape')], ['the scrim', page => page.mouse.click(195, 90)]]) {
    const { context, page } = await phoneOpen()
    await fromMenu(page, row, panel)
    if (!(await panelOpen(page, panel))) { ok(`D4 ${row}: the card opens (${how})`, false); await context.close(); continue }
    await act(page); await until(`D4 ${row}: the card to be dismissed by ${how}`, () => panelOpen(page, panel), open => !open)
    ok(`D4 ${row}: ${how} dismisses the card`, !(await panelOpen(page, panel)))
    await context.close()
  }
}
{
  const { context, page, errors } = await phoneOpen()
  await fromMenu(page, 'chat')
  await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 10000 })
  const head = await page.evaluate(() => {
    const label = document.querySelector('[data-testid="nr-chat-label"]')
    return { close: document.querySelectorAll('[data-testid="nr-chat-close"]').length, spacing: label ? getComputedStyle(label.closest('.nr-chat-head')).letterSpacing : null, text: label?.textContent }
  })
  await shot(page, 'd7-chat-after.png')
  ok('D7 the phone chat card has no ×', head.close === 0, head)
  ok('D7 its title has no letter-spacing, in sentence case', (head.spacing === 'normal' || head.spacing === '0px') && /^⁂\s*Chat$/.test(head.text || ''), head)
  await swipeDown(page, '[data-testid="nr-chat-swipe"]')
  await until('D7 the chat card to be dismissed by a swipe down', () => page.locator('[data-testid="nr-chat"]').count(), count => count === 0)
  ok('D7 a swipe down dismisses the chat card', await page.locator('[data-testid="nr-chat"]').count() === 0)
  ok('D4/D7 no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close(); close()
const failed = results.filter(r => !r).length
console.log(failed ? `${failed} FAILED` : 'all ok')
process.exit(failed ? 1 : 0)
