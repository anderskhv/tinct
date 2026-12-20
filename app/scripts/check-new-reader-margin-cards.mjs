#!/usr/bin/env node
/**
 * The margin reader's cards, from the production read-through of 10 Dec 2026
 * (docs/design/reader-redesign/progress/acceptance/READ-THROUGH.md, bugs 1 and 3). With the switch on, in the margin
 * reader at 1440 × 900, Moby-Dick chapter 23 and Psalm 23 (Berean Standard):
 *
 * 1. Explain → the answer in the notes column → the point under the card's × is the × itself (no hidden margin line,
 *    no blank margin room over it) → a click closes the card and saves nothing.
 * 2. With the card open, a click in the blank margin only closes it: no note is started, no mark is saved.
 * 3. A note started by a click in the blank margin and left empty leaves nothing behind, however its card goes: its ×,
 *    Escape, a saved AI card opened from its number over it, or the page being reloaded.
 * 4. A note of the reader's lying under an open AI card steps aside: the card's × and body take the clicks.
 * 5. Contrast (WCAG AA, 4.5:1 for text under 24px) in Book, Light, White and Dark: the reader's own notes in the notes
 *    column (number, kind and text), the open note card, and the open AI card. The resting AI layer is pale by owner
 *    decision (DESIGN-RULES.md 2.5, 17.6): its numbers and lines are reported, not judged.
 *
 * Built dist served on 127.0.0.1; the AI route answers with a canned stream (nothing leaves the machine); every other
 * host stubbed; headless and muted.
 *
 *   node scripts/check-new-reader-margin-cards.mjs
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
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const ANSWER = 'Melville makes the sea an enemy with intent.\n\nThe waves are malicious: not dangerous by chance but hostile, and the chapter sets the refuge of the land against them.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
const marks = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]') } catch { return [] } })
const openCards = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-card"]')].filter(el => el.getClientRects().length).map(el => el.dataset.kind))

async function open(at, { theme = 'book', local = {}, answer = ANSWER } = {}) {
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt(...at), local: { 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark', view: 'margin' }), ...local } } })
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => route.request().method() === 'POST'
    ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(answer) }) : route.fulfill({ status: 404, body: '' }))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=margin&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await ready(page)
  return { context, page, errors }
}
async function ready(page) {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
}

/** The words of the text on screen, between y 300 and 600 (clear of the bar and the foot). */
const wordsOnScreen = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
  .map(word => ({ r: word.getBoundingClientRect(), p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex) }))
  .filter(({ r }) => r.width && r.top > 300 && r.bottom < 600).map(({ r, p, w }) => ({ x: r.left, y: r.top, right: r.right, bottom: r.bottom, p, w })))

async function explainAt(page, first = 2, last = 4) {
  const words = await wordsOnScreen(page)
  const a = words[first], b = words[last]
  await page.mouse.move(a.x + 2, (a.y + a.bottom) / 2); await page.mouse.down()
  await page.mouse.move(b.right - 2, (b.y + b.bottom) / 2, { steps: 6 }); await page.mouse.up()
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 })
  await page.click('[data-testid="nr-selection-explain"]')
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="explain"]')].some(el => el.textContent.includes('malicious')), null, { timeout: 15000 })
  await page.waitForTimeout(900)
  return a
}

/** What lies at the centre of the open AI card's ×, and at a point of its body. */
const underCard = page => page.evaluate(() => {
  const card = [...document.querySelectorAll('[data-testid="nr-card"][data-kind="explain"]')].find(el => el.getClientRects().length)
  const x = card?.querySelector('[data-testid="nr-card-close"]')
  if (!card || !x) return null
  const xr = x.getBoundingClientRect(), cr = card.getBoundingClientRect()
  const name = el => el ? `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}` : null
  const atX = document.elementFromPoint(xr.left + xr.width / 2, xr.top + xr.height / 2)
  const points = [0.25, 0.5, 0.75].map(f => document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height * f))
  return { x: { cx: xr.left + xr.width / 2, cy: xr.top + xr.height / 2 }, onX: atX === x || x.contains(atX), hitX: name(atX), body: points.every(el => card.contains(el)), hitBody: points.map(name), card: { top: cr.top, bottom: cr.bottom, left: cr.left, right: cr.right } }
})

/** A point of the blank margin level with a line of text (no note there): right of the sheet, left of the notes. */
const blankMarginAt = (page, y) => page.evaluate(y => {
  const sheet = document.querySelector('.continuous-reader-paper')?.getBoundingClientRect()
  return { x: sheet ? sheet.right + 160 : 1250, y }
}, y)

// A passage low on the sheet. A few extra lines should fit, a much longer answer should still
// scroll, and in both cases one uninterrupted leader should span the gutter at the passage.
for (const copies of [3, 6]) {
  const { context, page } = await open(['moby-dick', 23, 1], { answer: ANSWER.repeat(copies) })
  const words = await wordsOnScreen(page)
  const first = words.findIndex(w => w.y > 515)
  const selected = await explainAt(page, first, first + 2)
  const layout = await page.evaluate(() => {
    const card = document.querySelector('.nr-card.is-column'), body = card.querySelector('.nr-card-body')
    const box = card.getBoundingClientRect(), path = card.querySelector('.nr-card-leader path')
    const point = t => path?.getPointAtLength(t).matrixTransform(path.getScreenCTM())
    const from = point(0), to = point(path?.getTotalLength())
    return { top: box.top, bottom: box.bottom, overflow: body.scrollHeight - body.clientHeight,
      start: from?.y, gap: from?.x - document.querySelector('.continuous-reader-paper').getBoundingClientRect().right,
      end: to?.x - box.left }
  })
  ok('Margin: the leader touches the page at the passage and reaches the rule',
    Math.abs(layout.start - (selected.y + selected.bottom) / 2) <= 1 && Math.abs(layout.gap) <= 1 && Math.abs(layout.end) <= 1, layout)
  if (copies === 3) ok('Margin: a few extra lines fit above the foot without an inner scroll',
    layout.top < selected.y - 12 && layout.bottom <= 862.5 && layout.overflow === 0, layout)
  else ok('Margin: a long answer still scrolls inside the card', layout.bottom <= 862.5 && layout.overflow > 100, layout)
  await context.close()
}

// ── 1 and 2: the Explain card's × in the notes column ────────────────────────────────────────────────────────────
for (const [name, at] of [['Moby-Dick ch 23', ['moby-dick', 23, 1]], ['Psalm 23 (BSB)', ['bible', 501, 1, 0, 'bsb-en']]]) {
  const { context, page, errors } = await open(at)
  await explainAt(page)
  let under = await underCard(page)
  ok(`${name}: the point under the Explain card's × is the ×`, under?.onX, under?.hitX)
  ok(`${name}: the card's body takes its own clicks`, under?.body, under?.hitBody)
  const before = (await marks(page)).length
  await page.mouse.click(under.x.cx, under.x.cy)
  await page.waitForTimeout(600)
  ok(`${name}: the × closes the card`, !(await openCards(page)).includes('explain'), await openCards(page))
  ok(`${name}: the × saves no mark`, (await marks(page)).length === before, await marks(page))

  // 2: a click in the blank margin beside an open card closes it and starts nothing.
  await explainAt(page, 6, 8)
  under = await underCard(page)
  const blank = await blankMarginAt(page, under.card.bottom + 60)
  await page.mouse.click(blank.x, blank.y)
  await page.waitForTimeout(600)
  const cards = await openCards(page)
  ok(`${name}: a margin click beside the open card closes it and opens no note`, !cards.includes('explain') && !cards.includes('note'), cards)
  ok(`${name}: that margin click saves no mark`, (await marks(page)).length === before, await marks(page))
  ok(`${name}: no page error`, errors.length === 0, errors)
  await context.close()
}

// ── 3: an empty note from the blank margin is never saved ──────────────────────────────────────────────────────────
{
  const { context, page, errors } = await open(['moby-dick', 23, 1])
  const startNote = async () => {
    const words = await wordsOnScreen(page)
    const line = words[Math.floor(words.length / 2)]
    const blank = await blankMarginAt(page, (line.y + line.bottom) / 2)
    await page.mouse.click(blank.x, blank.y)
    return page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
  }
  for (const [how, shut] of [
    ['its ×', () => page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]')],
    ['Escape', () => page.keyboard.press('Escape')],
  ]) {
    ok(`empty note: a margin click opens a note card (${how})`, await startNote())
    await shut()
    await page.waitForTimeout(500)
    ok(`empty note closed by ${how} leaves no mark`, (await marks(page)).length === 0 && !(await openCards(page)).includes('note'), await marks(page))
  }
  // A saved AI card opened from its number over the empty note card.
  await explainAt(page)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  ok('empty note: a margin click opens a note card (before a number)', await startNote())
  await page.locator('[data-testid="nr-margin-note"][data-kind="ai"]').first().click({ force: true })
  await page.waitForTimeout(600)
  ok('empty note closed by opening an AI card from its number leaves no mark', (await marks(page)).length === 0, await marks(page))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  ok('empty note: a margin click opens a note card (before a reload)', await startNote())
  await page.reload({ waitUntil: 'domcontentloaded' })
  await ready(page)
  ok('empty note left open over a reload leaves no mark', (await marks(page)).length === 0, await marks(page))
  ok('empty notes: no page error', errors.length === 0, errors)
  await context.close()
}

// ── 4: a note of the reader's under the open AI card steps aside ───────────────────────────────────────────────────
{
  const { context, page, errors } = await open(['moby-dick', 23, 1])
  const words = await wordsOnScreen(page)
  // The note on a line a little below the passage the card will explain: the card, opened at the passage's line, covers it.
  const target = words.find(word => word.y > words[2].y + 40) ?? words[words.length - 1]
  const blank = await blankMarginAt(page, (target.y + target.bottom) / 2)
  await page.mouse.click(blank.x, blank.y)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await page.keyboard.type('The land burns him; he cannot stay ashore.')
  await page.waitForTimeout(300)
  await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]')
  await until('covered note: the note to be saved with its text', () => marks(page), saved => saved.some(mark => mark.note === 'The land burns him; he cannot stay ashore.'))
  ok('covered note: the note is saved with its text', (await marks(page)).some(mark => mark.note === 'The land burns him; he cannot stay ashore.'))
  await pause(page, 600)
  await explainAt(page)
  const under = await underCard(page)
  const covered = await page.evaluate(card => [...document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="note"]')].map(el => {
    const r = el.getBoundingClientRect()
    const overlaps = r.top < card.bottom && r.bottom > card.top && r.left < card.right && r.right > card.left
    return { overlaps, hidden: getComputedStyle(el).visibility === 'hidden', events: getComputedStyle(el).pointerEvents }
  }), under.card)
  ok('covered note: a note under the open card is neither drawn nor clickable', covered.filter(item => item.overlaps).every(item => item.hidden && item.events === 'none'), covered)
  ok('covered note: the card\'s × and body take the clicks', under.onX && under.body, under)
  await page.mouse.click(under.x.cx, under.x.cy)
  await until('covered note: the × to close the card and the note to be drawn again', async () => !(await openCards(page)).includes('explain')
    && await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="note"]')].every(el => getComputedStyle(el).visibility !== 'hidden')))
  ok('covered note: the × closes the card and the note is drawn again', !(await openCards(page)).includes('explain')
    && await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="note"]')].every(el => getComputedStyle(el).visibility !== 'hidden')))
  ok('covered note: no page error', errors.length === 0, errors)
  await context.close()
}

// ── 5: contrast in every theme ─────────────────────────────────────────────────────────────────────────────────────
const contrast = page => page.evaluate(() => {
  const parse = value => { const m = value.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
  const lum = ({ r, g, b }) => { const c = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 })
  const background = el => {
    const layers = []
    for (let n = el; n; n = n.parentElement) {
      const bg = parse(getComputedStyle(n).backgroundColor)
      if (bg && bg.a > 0) { layers.push(bg); if (bg.a >= 1) break }
    }
    return layers.reduceRight((acc, layer) => over(layer, acc), { r: 255, g: 255, b: 255, a: 1 })
  }
  const opacity = el => { let o = 1; for (let n = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }
  const parts = []
  const add = (group, el) => {
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return
    const text = [...el.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent).join('').trim()
    if (!text) return
    const style = getComputedStyle(el)
    const bg = background(el)
    const fg = parse(style.color)
    const shown = over({ ...fg, a: fg.a * opacity(el) }, bg)
    const [a, b] = [lum(shown), lum(bg)]
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    const size = parseFloat(style.fontSize), bold = Number(style.fontWeight) >= 700
    parts.push({ group, text: text.slice(0, 24), ratio: Math.round(ratio * 100) / 100, need: size >= 24 || (bold && size >= 18.66) ? 3 : 4.5, color: style.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})` })
  }
  // A note is drawn whole in the column, its paragraphs and list items as elements (owner feedback 18 Dec 2026).
  // An open note's line is stood down under its card, as an open AI card's is (one-shot P, 16 Dec 2026): the resting
  // pass below still judges it.
  for (const el of document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="note"]:not(.is-open) :is(.nr-margin-note-label, .nr-margin-note-text, .nr-margin-note-text :is(p, li))')) add('your note in the column', el)
  for (const el of document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="note"] [data-testid="nr-margin-number"]')) add('your margin number', el)
  for (const el of document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="ai"] [data-testid="nr-margin-number"]')) add('AI margin number (rule 2.5, reported)', el)
  for (const el of document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="ai"]:not(.is-open) :is(.nr-margin-note-label, .nr-margin-note-text)')) add('resting AI note (rule 2.5, reported)', el)
  for (const el of document.querySelectorAll('[data-testid="nr-card"] *')) add(`open ${el.closest('[data-testid="nr-card"]').dataset.kind} card`, el)
  return parts
})

const NOTE = 'Bulkington cannot stay ashore: the land burns him.'
for (const theme of ['book', 'light', 'white', 'dark']) {
  const { context, page, errors } = await open(['moby-dick', 23, 1], { theme })
  ok(`${theme}: the reader is in the theme`, await page.evaluate(theme => document.querySelector('[data-testid="lab-root"]')?.dataset.theme === theme, theme))
  // A saved note and a saved Explain in the column; then each card open in turn.
  const words = await wordsOnScreen(page)
  const line = words[words.length - 3]
  const blank = await blankMarginAt(page, (line.y + line.bottom) / 2)
  await page.mouse.click(blank.x, blank.y)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await page.keyboard.type(NOTE)
  await page.waitForTimeout(300)
  const withNoteCard = await contrast(page)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  await explainAt(page)
  const withAiCard = await contrast(page)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
  const resting = await contrast(page)
  const all = [...withNoteCard, ...withAiCard, ...resting]
  const judged = all.filter(part => !/reported/.test(part.group))
  const failing = judged.filter(part => part.ratio < part.need)
  ok(`${theme}: the reader's own margin number was read`, resting.some(part => part.group === 'your margin number'))
  ok(`${theme}: the reader's own note is in the column`, resting.some(part => part.group === 'your note in the column' && NOTE.startsWith(part.text.replace(/…$/, '').slice(0, 20))), resting.filter(part => part.group === 'your note in the column'))
  ok(`${theme}: the open note card and the open Explain card were read`, withNoteCard.some(part => part.group === 'open note card') && withAiCard.some(part => part.group === 'open explain card'))
  ok(`${theme}: every judged text in the margin meets WCAG AA (${judged.length} read)`, failing.length === 0, failing)
  const reported = [...new Map(all.filter(part => /reported/.test(part.group)).map(part => [`${part.group}:${part.color}`, part])).values()]
  console.log(`     ${theme}: reported, not judged: ${reported.map(part => `${part.group} ${part.ratio}:1`).join('; ') || 'none'}`)
  ok(`${theme}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
