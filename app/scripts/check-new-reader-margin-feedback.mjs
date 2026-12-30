#!/usr/bin/env node
/**
 * The margin reader's notes column and the AI cards, from the owner's feedback of 18 Dec 2026 (Anders; each ruling is
 * quoted where it is judged). With the switch on, at 1440 × 900, Moby-Dick and the Bible (Berean Standard):
 *
 *   M1  "when I click an Ask in margin reader, it shows up twice": a saved card opened from its passage, its line in
 *       the notes column or its number is one card, the new reader's; production's rail card never opens under it
 *   M2  "lets not have the horizontal line on the cards and trim the ask a follow up and bring the icons on the menu
 *       closer together - avoid the slight cut-off at the bottom of the page": no rule above the follow-up field, the
 *       field 30px tall, its icons 21px apart, and a card opened low in the window ends inside it, its field whole
 *   M4  "when you scroll up in margin, the cards 'appear in a blink', they should always be there, feel printed": at
 *       every frame of a scroll up through three chapters, every note whose line is in the window is drawn, level with
 *       it; and the column's work adds no long task
 *   M5  "Summaries and Primers disappear from the margin - all actions should stay": a chapter's Primer and Summary
 *       keep their lines in the notes column, after the card is closed and after a reload, and open again unasked
 *   M6  "the underlines to only be there if you highlight the card, not by default, exception is for notes": an AI
 *       passage is not underlined at rest; it is while its line is pointed at, has the focus, or its card is open; a
 *       note's passage is always underlined
 *   M7  "Dragging notes up/down should not have a horizontal line that follows in the text, and rn it feels laggy and
 *       slow": no line is drawn; the note follows the pointer in every frame (within one move), then settles on its line
 *   M8  "for notes don't collapse them by default but keep them expanded, but allow users to collapse them": a note
 *       is drawn whole (its list as a list); its mark folds it to one line and opens it again; a reload keeps the fold.
 *       "we should definitely remember those per account": the fold is a field of the stored note (`folded`), written
 *       as any edit to it; a fold an earlier build kept on the device is moved into its note once and forgotten there
 *   M9  "remove should just be a trash icon": the selection bar's Remove is a bin named "Remove"; an AI line in the
 *       notes column has a bin named "Remove" that removes its card with no question, and the removal can be undone
 *   M10 "after returning to book from scroll reader the cards didnt work": on the spread, a passage of the next
 *       chapter drawn ahead on the same spread (the Bible's 1 Peter 2 beside the end of 1 Peter 1) opens its Explain
 *       card, straight away and after a trip to Scroll and back
 *   M14 "we should drop the colored 'here'": the Define card's sense starts its line, with no "here" before it
 *   M15 a Summary that said "The answer could not be loaded" and then worked on Try again: a card that failed shows its
 *       notice and Try again alone, no follow-up field; a chapter's notes that fail with a server error or a timeout
 *       are asked for once more, unseen, inside the same wait, and never after a refusal (a 4xx)
 *   MD  "in the dark mode, the cards need to be dark as well. They can't be bright": in Dark every card surface (the
 *       spread's slip for Primer, Explain, Ask and Define, the note card, the selection bar, the margin reader's card
 *       and note card, the phone's sheet) is darker than its own text and within a small step of the dark page
 *
 * Built dist served on 127.0.0.1; every AI route is answered here (no AI call leaves the machine); every other host
 * is stubbed; service workers blocked; headless and muted.
 *
 *   node scripts/check-new-reader-margin-feedback.mjs [--out <dir>]     (MARGIN_FEEDBACK_ONLY=M4,M7 narrows it)
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): see the softCheck below; every other check still fails.
import { softCheck } from './lib/reportOnly.cjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI routes itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const outAt = process.argv.indexOf('--out')
const OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const ONLY = (process.env.MARGIN_FEEDBACK_ONLY || '').split(',').filter(Boolean)
const runs = name => !ONLY.length || ONLY.includes(name)
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

const ANSWER = 'The phrase names the sea as an enemy that never rests, cold and patient, waiting for anyone who goes out on it.\n\nIshmael says it lightly, but he means it: the water is where a man goes when the land has nothing left for him.'
const BEATS = [{ title: 'What happens', text: 'Ishmael explains why he goes to sea: when he grows grim, he takes ship.' }, { title: 'Why it matters', text: 'Nearly every man, he says, feels the same pull toward water.' }]
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
const shot = async (page, name) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${name}.png`) }) }
const seedNote = (chapter, paragraph, word, text, i = 0) => ({ id: `hl-seed-${chapter}-${paragraph}`, chapterNumber: chapter, text: 'seed', paragraphIndex: paragraph, fromWord: word, endParagraphIndex: paragraph, toWord: word + 3, color: 'gold', updatedAt: 1797587851327 + i, bookId: 'moby-dick', editionKey: 'original-en', note: text })

async function open({ query = 'layout=desktop&view=margin', at = ['moby-dick', 1, 2], local = {}, delay = 0, phone = false } = {}) {
  const context = await readerContext(browser, origin, { phone, init: { handoff: handoffAt(...at), local } })
  const state = { chats: 0, notes: 0, delay, notesFail: [], chatFail: false, define: false }
  await context.route('**/api/**', async route => {
    const request = route.request(), url = new URL(request.url())
    if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && request.method() === 'POST') {
      state.chats += 1
      if (state.delay) await new Promise(resolve => setTimeout(resolve, state.delay))
      if (state.chatFail) return route.fulfill({ status: 500, json: { error: 'stubbed failure' } })
      return route.fulfill({ status: 200, contentType: 'text/event-stream', body: sse(state.define ? JSON.stringify({ kind: 'definition', definition: 'Intending harm. Here, the waves seem to wish the sailors ill.' }) : ANSWER) })
    }
    if (url.pathname === '/api/lab-chapter-notes') {
      state.notes += 1
      // `notesFail`: the statuses the next requests are answered with, in order (then 200).
      const status = state.notesFail.shift()
      if (status === 'abort') return route.abort('timedout')
      if (status) return route.fulfill({ status, json: { error: 'stubbed failure' } })
      return route.fulfill({ status: 200, json: { beats: BEATS } })
    }
    if (url.pathname === '/api/edition-patches') return route.fulfill({ status: 200, json: [] })
    return route.fulfill({ status: 404, json: {} })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await ready(page)
  return { context, page, state, errors }
}
async function ready(page) {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
}
/** Drag over the words `from`..`to` of the text on screen (between y `top` and the window's foot less 160). */
async function select(page, from = 4, to = 8, top = 140) {
  const at = await page.evaluate(({ from, to, top }) => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > top && r.bottom < innerHeight - 160 && r.left > 0 && r.right < innerWidth })
    // One paragraph's words: where the reader stops (CI's line breaks put words 4 to 8 across two paragraphs, so the
    // passage had no inner AI words and M1's door found none), move on to the first span inside one paragraph.
    const para = word => word?.closest('[data-testid="nr-paragraph"]')
    while (words[to] && para(words[from]) !== para(words[to])) { from += 1; to += 1 }
    const a = words[from]?.getBoundingClientRect(), b = words[to]?.getBoundingClientRect()
    return a && b ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } : null
  }, { from, to, top })
  if (!at) return false
  await page.mouse.move(at.x0, at.y0); await page.mouse.down()
  await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}
const explained = (page, kind = 'explain') => page.waitForFunction(kind => [...document.querySelectorAll(`[data-testid="nr-card"][data-kind="${kind}"]`)].some(el => el.textContent.includes('nothing left for him')), kind, { timeout: 15000 }).then(() => true, () => false)
/** What is open: the new reader's cards, and production's rail cards that are drawn. */
const openNow = page => page.evaluate(() => ({
  cards: [...document.querySelectorAll('[data-testid="nr-card"]')].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden').map(el => el.dataset.kind),
  rail: [...document.querySelectorAll('.source-margin-item')].filter(el => getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0).map(el => el.className),
}))
const closeCard = async page => { await page.keyboard.press('Escape'); await page.waitForTimeout(600) }
const underlined = (page, selector) => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(el => el.getClientRects().length).map(el => getComputedStyle(el).backgroundImage !== 'none'), selector)

// ── M1, M2, M6, M9: an Ask and an Explain in the margin reader ─────────────────────────────────────────────────────
if (runs('M1') || runs('M2') || runs('M6') || runs('M9')) {
  const { context, page, state, errors } = await open()
  ok('M1: a selection opens the bar', await select(page))
  await page.click('[data-testid="nr-selection-ask"]')
  await page.waitForSelector('[data-testid="nr-card"][data-kind="ask"]', { timeout: 8000 })
  await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('what matters here?')
  await page.keyboard.press('Enter')
  ok('M1: the Ask is answered in its card', await explained(page, 'ask'))
  await page.waitForTimeout(900)
  let now = await openNow(page)
  ok('M1: answered, one card stands and no rail card', now.cards.length === 1 && now.rail.length === 0, now)

  // M2: the trims, on this card.
  const trims = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="nr-card"]'), ask = card.querySelector('.nr-ask'), field = card.querySelector('[data-testid="nr-card-input"]')
    const buttons = [...card.querySelectorAll('[data-testid="nr-card-input-button"]')].map(button => button.getBoundingClientRect())
    const rule = getComputedStyle(ask, '::before')
    const fieldBox = field.getBoundingClientRect(), cardBox = card.getBoundingClientRect()
    return { rule: rule.content !== 'none' && rule.content !== 'normal' && parseFloat(rule.height) > 0, fieldHeight: Math.round(fieldBox.height * 10) / 10,
      pitch: buttons.slice(1).map((box, i) => Math.round((box.left - buttons[i].left) * 10) / 10), inField: buttons.every(box => box.top >= fieldBox.top && box.bottom <= fieldBox.bottom),
      fieldInCard: fieldBox.bottom <= cardBox.bottom - 8, cardBottom: cardBox.bottom, viewport: innerHeight }
  })
  ok('M2: no rule above the follow-up field', !trims.rule, trims)
  softCheck(Math.abs(trims.fieldHeight - 30) <= 1, 'Margin feedback M2: the follow-up field is 30px tall', { fieldHeight: trims.fieldHeight })
  ok('M2: its icons are there, inside the field', trims.pitch.length === 2 && trims.inField, trims.pitch)
  softCheck(trims.pitch.every(gap => Math.abs(gap - 21) <= 1), 'Margin feedback M2: its icons stand 21px apart', trims.pitch)
  await shot(page, 'm1-ask-card')
  await closeCard(page)

  // M6 at rest: the AI passage has no underline; pointed at or focused, it has; and M1 from each door.
  const AI = '[data-testid="nr-text"] [data-testid="lab-word"][data-nr-ai], [data-testid="nr-text"] .nr-ai-first'
  let lines = await underlined(page, AI)
  ok('M6: at rest an AI passage is not underlined', lines.length > 0 && lines.every(on => !on), lines)
  await shot(page, 'm6-at-rest')
  const line = page.locator('[data-testid="nr-margin-note"][data-kind="ai"]').first()
  await line.hover(); await page.waitForTimeout(250)
  lines = await underlined(page, AI)
  ok('M6: pointed at in the notes column, its passage is underlined', lines.length > 0 && lines.every(on => on), lines)
  await shot(page, 'm6-pointed-at')
  await page.mouse.move(600, 500); await page.waitForTimeout(250)
  ok('M6: the underline goes when the pointer leaves', (await underlined(page, AI)).every(on => !on))
  await line.focus(); await page.waitForTimeout(200)
  ok('M6: with the focus on its line, its passage is underlined', (await underlined(page, AI)).every(on => on))
  await page.evaluate(() => document.activeElement?.blur())

  // M1: from the passage itself (the owner's click), from its line, from its number.
  const word = await page.evaluate(() => { const el = [...document.querySelectorAll('[data-testid="nr-text"] [data-nr-ai]')].find(item => item.getClientRects().length); const r = el.getBoundingClientRect(); return { x: r.left + Math.min(8, r.width / 2), y: r.top + r.height / 2 } })
  await page.waitForTimeout(1200)
  await page.mouse.click(word.x, word.y); await page.waitForTimeout(900)
  now = await openNow(page)
  ok('M1: a click on the saved Ask\'s passage opens one card, never the rail\'s under it', now.cards.length === 1 && now.cards[0] === 'ask' && now.rail.length === 0, now)
  ok('M6: with its card open, the passage is drawn open (underlined)', (await underlined(page, AI)).some(on => on))
  await shot(page, 'm1-opened-from-passage')
  await closeCard(page)
  await line.click(); await page.waitForTimeout(900)
  now = await openNow(page)
  ok('M1: its line in the notes column opens one card', now.cards.length === 1 && now.cards[0] === 'ask' && now.rail.length === 0, now)
  await closeCard(page)
  await page.locator('[data-testid="nr-margin-note"][data-kind="ai"] [data-testid="nr-margin-number"]').first().click(); await page.waitForTimeout(900)
  now = await openNow(page)
  ok('M1: its number opens one card', now.cards.length === 1 && now.rail.length === 0, now)
  ok('M1: nothing was asked again', state.chats === 1, state.chats)
  await closeCard(page)

  // M9: the AI line's bin.
  if (runs('M9')) {
    await line.hover(); await page.waitForTimeout(250)
    const bin = page.locator('[data-testid="nr-margin-note-remove"]').first()
    const named = await bin.evaluate(el => ({ name: el.getAttribute('aria-label'), drawn: !!el.querySelector('svg'), words: el.textContent.trim(), seen: getComputedStyle(el.parentElement).opacity }))
    ok('M9: an AI line has a bin named "Remove"', named.name === 'Remove' && named.drawn && named.words === '' && named.seen === '1', named)
    await shot(page, 'm9-ai-line-bin')
    await bin.click(); await page.waitForTimeout(600)
    const gone = await page.evaluate(() => ({ lines: document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="ai"]').length, dialogs: document.querySelectorAll('[role="alertdialog"], [aria-modal="true"]').length,
      saved: JSON.parse(localStorage.getItem('tinct:chat-history:moby-dick') || '[]').filter(item => item.card && !item.card.gone).length, undo: !!document.querySelector('.source-margin-undo button') }))
    ok('M9: the bin removes the card at once, with no question, and offers to undo', gone.lines === 0 && gone.dialogs === 0 && gone.saved === 0 && gone.undo, gone)
    await page.locator('.source-margin-undo button').click(); await page.waitForTimeout(600)
    ok('M9: undo brings the line back', await page.locator('[data-testid="nr-margin-note"][data-kind="ai"]').count() === 1)
  }

  // M2: a card opened low in the window ends inside it, its field whole.
  await page.evaluate(() => getSelection()?.removeAllRanges())
  const low = await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]:not([data-nr-ai])')].filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > innerHeight - 110 && r.bottom < innerHeight - 50 })
    const a = words[1]?.getBoundingClientRect(), b = words[4]?.getBoundingClientRect()
    return a && b ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 } : null
  })
  if (low) {
    await page.mouse.move(low.x0, low.y0); await page.mouse.down(); await page.mouse.move(low.x1, low.y1, { steps: 6 }); await page.mouse.up()
    await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 })
    await page.click('[data-testid="nr-selection-explain"]')
    ok('M2: Explain on a line at the window\'s foot is answered', await explained(page))
    await page.waitForTimeout(900)
    const foot = await page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"][data-kind="explain"]'), field = card.querySelector('[data-testid="nr-card-input"]'), a = card.getBoundingClientRect(), b = field.getBoundingClientRect(); return { cardBottom: Math.round(a.bottom), fieldBottom: Math.round(b.bottom), viewport: innerHeight, top: Math.round(a.top) } })
    ok('M2: the card ends inside the window, its field whole (no cut-off at the foot)', foot.cardBottom <= foot.viewport - 20 && foot.fieldBottom <= foot.cardBottom - 8 && foot.top >= 56, foot)
    await shot(page, 'm2-card-at-the-foot')
    await closeCard(page)
  } else ok('M2: a line at the window\'s foot to open a card on', false)
  ok('M1, M2, M6, M9: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── M9: the selection bar's Remove ────────────────────────────────────────────────────────────────────────────────
if (runs('M9')) {
  const { context, page, errors } = await open({ query: 'layout=desktop&view=two-page' })
  await select(page)
  await page.click('[data-testid="nr-selection-highlight"]'); await page.waitForTimeout(600)
  await page.keyboard.press('Escape'); await page.mouse.click(5, 300)
  await page.waitForTimeout(1500)
  await page.locator('[data-testid="nr-mark"]').first().click()
  const remove = page.locator('[data-testid="nr-selection-remove"]')
  const there = await remove.waitFor({ timeout: 6000 }).then(() => true, () => false)
  const named = there ? await remove.evaluate(el => ({ name: el.getAttribute('aria-label'), drawn: !!el.querySelector('svg'), words: el.textContent.trim() })) : null
  ok('M9: the selection bar\'s Remove is a bin, named "Remove", with no word drawn', !!named && named.name === 'Remove' && named.drawn && named.words === '', named)
  await shot(page, 'm9-selection-bar-bin')
  if (there) await remove.click()
  await page.waitForTimeout(500)
  ok('M9: it removes the highlight', await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').length === 0))
  ok('M9 (bar): no page errors', errors.length === 0, errors)
  await context.close()
}

// ── M5: Primer and Summary stay ───────────────────────────────────────────────────────────────────────────────────
if (runs('M5')) {
  const { context, page, state, errors } = await open({ at: ['moby-dick', 1, 0] })
  await page.evaluate(() => document.querySelector('.continuous-reader')?.scrollTo(0, 0)); await page.waitForTimeout(700)
  const lines = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="ai"]')].filter(el => getComputedStyle(el).visibility !== 'hidden').map(el => ({ label: el.querySelector('.nr-margin-note-label').textContent, text: el.querySelector('.nr-margin-note-text').textContent, top: Math.round(el.getBoundingClientRect().top) })))
  for (const [kind, text] of [['primer', 'takes ship'], ['summary', 'pull toward water']]) {
    await page.locator(`[data-testid="nr-primer-line-${kind}"]:visible`).first().click()
    ok(`M5: the ${kind} card opens`, await page.waitForFunction(text => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes(text), text, { timeout: 15000 }).then(() => true, () => false))
    await page.waitForTimeout(500)
    await closeCard(page)
  }
  await page.waitForTimeout(500)
  let got = await lines()
  ok('M5: closed, Primer and Summary each keep a line in the notes column', got.length === 2 && got[0].label === 'Primer' && got[1].label === 'Summary' && got.every(item => item.top > 56 && item.top < 900) && got[0].text.startsWith('What happens'), got)
  await shot(page, 'm5-primer-and-summary-stay')
  const first = await page.evaluate(() => { const el = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="0"][data-word-index="0"]')].find(item => item.getClientRects().length); return el ? { ai: el.hasAttribute('data-nr-ai') || !!el.querySelector('.nr-ai-first') } : null })
  ok('M5: they are no passage: the chapter\'s first word carries no AI mark', !!first && !first.ai, first)
  await page.mouse.move(600, 500); await page.mouse.wheel(0, 1400); await page.waitForTimeout(700); await page.mouse.wheel(0, -1400); await page.waitForTimeout(900)
  ok('M5: they are still there after scrolling away and back', (await lines()).length === 2)
  await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page)
  await page.evaluate(() => document.querySelector('.continuous-reader')?.scrollTo(0, 0)); await page.waitForTimeout(900)
  got = await lines()
  ok('M5: and after a reload', got.length === 2 && got[0].label === 'Primer' && got[1].label === 'Summary', got)
  const asked = state.notes
  await page.locator('[data-testid="nr-margin-note"][data-kind="ai"]').first().click(); await page.waitForTimeout(900)
  const reopened = await page.evaluate(() => { const card = [...document.querySelectorAll('[data-testid="nr-card"]')].find(el => el.getClientRects().length); return card ? { kind: card.dataset.kind, text: card.textContent.includes('takes ship') } : null })
  ok('M5: the Primer\'s line opens it again, never asked again', !!reopened && reopened.kind === 'primer' && reopened.text && state.notes === asked, { reopened, asked: state.notes - asked })
  ok('M5: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── M8, M6 (notes), M7: your notes in the column ──────────────────────────────────────────────────────────────────
if (runs('M8') || runs('M7')) {
  const notes = [seedNote(1, 2, 4, '- imitate the sea\n- do it again', 0), seedNote(1, 4, 6, 'A longer note of mine that runs over more than one line in the column, so that all of it shows.', 1)]
  let { context, page, errors } = await open({ local: { 'tinct-lab-highlights': JSON.stringify(notes) } })
  const read = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-note"][data-kind="note"]')].map(el => { const text = el.querySelector('[data-testid="nr-margin-note-text"]'); return { height: el.offsetHeight, folded: el.classList.contains('is-folded'), items: text.querySelectorAll('li').length, clipped: text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 1, top: Math.round(el.getBoundingClientRect().top), words: text.textContent } }))
  let got = await read()
  ok('M8: a note is drawn whole by default: its list as a list, a long note on all its lines, nothing cut', got.length === 2 && got.every(note => !note.folded && !note.clipped) && got[0].items === 2 && got[0].height > 55 && got[1].height > 55 && got[1].words.endsWith('all of it shows.'), got)
  ok('M6: a note\'s passage is underlined at rest', await page.evaluate(() => [...document.querySelectorAll('.nr-note-underline')].filter(el => el.getClientRects().length).length > 0))
  await shot(page, 'm8-notes-whole')
  const row = page.locator('[data-testid="nr-margin-note"][data-kind="note"]').first()
  await row.hover(); await page.waitForTimeout(250)
  const fold = page.locator('[data-testid="nr-margin-note-fold"]').first()
  const mark = await fold.evaluate(el => ({ expanded: el.getAttribute('aria-expanded'), name: el.getAttribute('aria-label'), seen: getComputedStyle(el.parentElement).opacity }))
  ok('M8: its mark is a button that says the note is open', mark.expanded === 'true' && !!mark.name && mark.seen === '1', mark)
  await fold.click(); await page.waitForTimeout(400)
  got = await read()
  ok('M8: the mark folds the note to one line; the other note stays whole', got[0].folded && got[0].height < 45 && !got[1].folded && await fold.getAttribute('aria-expanded') === 'false', got.map(note => [note.folded, note.height]))
  await shot(page, 'm8-note-folded')
  // (The context seeds the notes again on every load: what the reader has stored now is put back after that seed.)
  await page.evaluate(() => sessionStorage.setItem('qa:notes', localStorage.getItem('tinct-lab-highlights')))
  await page.addInitScript(() => { const kept = sessionStorage.getItem('qa:notes'); if (kept) localStorage.setItem('tinct-lab-highlights', kept) })
  await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page)
  got = await read()
  ok('M8: a reload keeps the fold', got[0]?.folded && !got[1]?.folded, got.map(note => note.folded))
  await page.locator('[data-testid="nr-margin-note"][data-kind="note"]').first().hover(); await page.waitForTimeout(200)
  await page.locator('[data-testid="nr-margin-note-fold"]').first().click(); await page.waitForTimeout(400)
  got = await read()
  ok('M8: the mark opens it again', !got[0].folded && got[0].items === 2, got.map(note => [note.folded, note.items]))
  ok('M8: opened again, the stored note carries no fold', await page.evaluate(() => { const saved = JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]'); return saved.length === 2 && saved.every(mark => !('folded' in mark)) }))
  // Per account: the fold is a field of the stored note itself, stamped as an edit; nothing is kept beside it.
  await page.locator('[data-testid="nr-margin-note"][data-kind="note"]').nth(1).hover(); await page.waitForTimeout(200)
  await page.locator('[data-testid="nr-margin-note-fold"]').nth(1).click(); await page.waitForTimeout(500)
  const kept = await page.evaluate(() => ({ marks: JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').map(mark => ({ id: mark.id, folded: mark.folded ?? null, updatedAt: mark.updatedAt, note: mark.note })), device: localStorage.getItem('tinct-nr-notes-folded') }))
  ok('M8: a fold is stored with its note (`folded: true`, a newer `updatedAt`), and nothing is kept on the device beside it', kept.marks.find(mark => mark.id === 'hl-seed-1-4')?.folded === true && kept.marks.find(mark => mark.id === 'hl-seed-1-4').updatedAt > 1797587851328 && kept.marks.find(mark => mark.id === 'hl-seed-1-2').folded === null && kept.device === null && kept.marks.every(mark => !!mark.note), kept)
  await context.close()
  // A fold an earlier build kept on this device: moved into its note on the first load, then forgotten here.
  {
    const old = await open({ local: { 'tinct-lab-highlights': JSON.stringify(notes), 'tinct-nr-notes-folded': JSON.stringify(['hl-seed-1-2', 'gone-note']) } })
    await old.page.waitForTimeout(800)
    const moved = await old.page.evaluate(() => ({ folded: JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').filter(mark => mark.folded === true).map(mark => mark.id), device: localStorage.getItem('tinct-nr-notes-folded'), drawn: document.querySelector('[data-testid="nr-margin-note"][data-kind="note"]')?.classList.contains('is-folded') }))
    ok('M8: a fold kept on the device by an earlier build is moved into its note and drawn folded', moved.folded.length === 1 && moved.folded[0] === 'hl-seed-1-2' && moved.drawn === true, moved)
    ok('M8: the device keeps only what it could not place (a note that is not here)', moved.device === JSON.stringify(['gone-note']), moved.device)
    ok('M8 (migration): no page errors', old.errors.length === 0, old.errors)
    await old.context.close()
  }
  ;({ context, page, errors } = await open({ local: { 'tinct-lab-highlights': JSON.stringify(notes) } }))

  // M7: the drag, frame by frame.
  if (runs('M7')) {
    await page.evaluate(() => {
      window.__drag = []; window.__pointer = null; window.__held = false; window.__longs = []
      window.addEventListener('pointermove', event => { window.__pointer = event.clientY }, true)
      window.addEventListener('pointerdown', () => { window.__held = true }, true)
      window.addEventListener('pointerup', () => { window.__held = false }, true)
      new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__longs.push({ at: Math.round(entry.startTime), ms: Math.round(entry.duration), held: window.__held }) }).observe({ entryTypes: ['longtask'] })
      const tick = () => {
        const el = document.querySelector('[data-testid="nr-margin-note"][data-kind="note"]'), box = el.getBoundingClientRect()
        window.__drag.push({ t: Math.round(performance.now()), pointer: window.__pointer, top: Math.round(box.top * 10) / 10, left: Math.round(box.left * 10) / 10, carried: el.hasAttribute('data-nr-carried'), held: window.__held,
          line: !!document.querySelector('[data-testid="nr-note-drop"], .nr-note-drop'), layoutTop: el.style.top })
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    const handle = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-margin-note"][data-kind="note"] .nr-margin-note-label').getBoundingClientRect(); return { x: r.left + 10, y: r.top + 6 } })
    const STEP = 6
    await page.mouse.move(handle.x, handle.y); await page.mouse.down()
    for (let i = 1; i <= 40; i++) { await page.mouse.move(handle.x + 3, handle.y + i * STEP); await page.waitForTimeout(16) }
    await shot(page, 'm7-note-carried')
    await page.mouse.up(); await page.waitForTimeout(900)
    const frames = await page.evaluate(() => window.__drag)
    if (OUT) fs.writeFileSync(path.join(OUT, 'm7-note-drag-frames.json'), JSON.stringify(frames, null, 1))
    const carried = frames.filter(frame => frame.carried && frame.held), start = carried[0]
    const behind = carried.map(frame => Math.abs((frame.top - start.top) - (frame.pointer - start.pointer)))
    ok('M7: no line is drawn in the text at any frame of the drag', frames.length > 60 && frames.every(frame => !frame.line), { frames: frames.length })
    ok(`M7: the note follows the pointer in every frame, never more than one move (${STEP}px) behind (${carried.length} frames)`, carried.length >= 30 && Math.max(...behind) <= STEP + .5, { worst: Math.max(...behind) })
    ok('M7: it is carried by its transform alone (its laid-out place does not change while it is held)', new Set(carried.map(frame => frame.layoutTop)).size === 1 && new Set(carried.map(frame => frame.left)).size === 1, { tops: [...new Set(carried.map(frame => frame.layoutTop))] })
    const last = frames[frames.length - 1]
    const moved = await page.evaluate(() => { const mark = JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').find(item => item.id === 'hl-seed-1-2'); const el = document.querySelector('[data-testid="nr-margin-note"][data-kind="note"]'); const word = [...document.querySelectorAll(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${mark.paragraphIndex}"][data-word-index="${mark.fromWord}"]`)].find(item => item.getClientRects().length); return { p: mark.paragraphIndex, w: mark.fromWord, level: word ? Math.round(el.getBoundingClientRect().top - word.getClientRects()[0].top) : null, transform: el.style.transform, carried: el.hasAttribute('data-nr-carried') } })
    ok('M7: let go, the note is saved on the line under the pointer and settles level with it, nothing left of the drag', (moved.p !== 2 || moved.w !== 4) && moved.level !== null && Math.abs(moved.level + 2) <= 1 && !moved.transform && !moved.carried && !last.carried, moved)
    const settling = frames.filter(frame => frame.carried && !frame.held)
    ok('M7: it settles by gliding (frames between where it was let go and its line)', settling.length >= 3 && new Set(settling.map(frame => frame.top)).size >= 3, { frames: settling.length })
    const longs = await page.evaluate(() => window.__longs)
    ok('M7: no long task while the note is carried', longs.filter(task => task.held).length === 0, longs)
  }
  ok('M8, M7: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── M4: printed, not popping in ───────────────────────────────────────────────────────────────────────────────────
if (runs('M4')) {
  const notes = [[1, 1, 4], [1, 5, 2], [1, 9, 3], [2, 1, 2], [2, 4, 5], [2, 8, 1], [3, 2, 3]].map(([chapter, paragraph, word], i) => seedNote(chapter, paragraph, word, `note ${chapter}.${paragraph} of mine`, i))
  const { context, page, errors } = await open({ at: ['moby-dick', 3, 6], local: { 'tinct-lab-highlights': JSON.stringify(notes) } })
  await page.evaluate(() => {
    window.__frames = []; window.__longs = []
    const seeds = JSON.parse(localStorage.getItem('tinct-lab-highlights'))
    new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__longs.push(Math.round(entry.duration)) }).observe({ entryTypes: ['longtask'] })
    const tick = () => {
      const out = []
      for (const seed of seeds) {
        const word = [...document.querySelectorAll(`[data-testid="nr-paragraph"][data-chapter="${seed.chapterNumber}"][data-paragraph="${seed.paragraphIndex}"] [data-testid="lab-word"][data-word-index="${seed.fromWord}"]`)].find(item => item.getClientRects().length)
        const line = word?.getClientRects()[0]
        if (!line || line.top < 70 || line.top > innerHeight - 20) continue
        const el = document.querySelector(`[data-testid="nr-margin-note"][data-anchor="${seed.id}"]`), box = el?.getBoundingClientRect()
        out.push({ id: seed.id, word: Math.round(line.top), note: box ? Math.round(box.top) : null, drawn: !!el && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity === '1', animated: !!el && el.getAnimations().length > 0 })
      }
      window.__frames.push({ t: Math.round(performance.now()), top: document.querySelector('.continuous-reader').scrollTop, out })
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.mouse.move(600, 500)
  for (let i = 0; i < 70; i++) { await page.mouse.wheel(0, -400); await page.waitForTimeout(45) }
  await page.waitForTimeout(1200)
  const frames = await page.evaluate(() => window.__frames)
  const seen = frames.flatMap(frame => frame.out.map(item => ({ ...item, t: frame.t })))
  // Level with its line: its top is the line's less 2px, or lower only where the note above it pushes it down.
  const missing = seen.filter(item => !item.drawn || item.note === null || item.note < item.word - 3 || item.note > item.word + 140)
  ok(`M4: scrolling up through three chapters, every note whose line is in the window is drawn beside it, in every frame (${seen.length} sightings in ${frames.length} frames, ${new Set(seen.map(item => item.id)).size} notes)`,
    frames.length > 100 && seen.length >= 120 && new Set(seen.map(item => item.id)).size >= 2 && missing.length === 0, { missing: missing.slice(0, 6), notes: [...new Set(seen.map(item => item.id))], drawn: await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-note"]')].map(el => el.dataset.anchor + ':' + el.style.top)) })
  ok('M4: a note never fades or moves in (no animation on its line)', seen.every(item => !item.animated))
  ok('M4: the reader scrolled up across the chapters', frames[0].top - frames[frames.length - 1].top > 8000, { from: frames[0].top, to: frames[frames.length - 1].top })
  const longs = await page.evaluate(() => window.__longs)
  console.log(`     long tasks during the scroll (the whole reader's, reported): ${JSON.stringify(longs)}`)
  // The column's own work, timed: one layout of all seven notes.
  const cost = await page.evaluate(() => { const started = performance.now(); for (let i = 0; i < 5; i++) { const seen = new Map(); for (const el of document.querySelectorAll('[data-testid="nr-paragraph"]')) seen.set(`${el.dataset.chapter}:${el.dataset.paragraph}`, el); for (const el of document.querySelectorAll('[data-testid="nr-margin-note"]')) void el.offsetHeight } return (performance.now() - started) / 5 })
  ok('M4: one pass over the paragraphs for the column\'s layout takes under 10 ms', cost < 10, { ms: Math.round(cost * 100) / 100 })
  ok('M4: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── M10: a card on the next chapter's opening, drawn ahead on the spread ──────────────────────────────────────────
if (runs('M10')) {
  for (const trip of [false, true]) {
    const tag = trip ? 'M10 (after Book → Scroll → Book)' : 'M10'
    const { context, page, state, errors } = await open({ query: 'layout=desktop&view=two-page', at: ['bible', 1152, 18, 0, 'bsb-en'] })
    const choose = async layout => {
      await page.mouse.move(720, 450); await page.mouse.move(720, 30, { steps: 4 }); await page.waitForTimeout(400)
      await page.click('[data-testid="nr-header-aa"]')
      await page.waitForSelector(`[data-testid="nr-option"][data-option="${layout}"]`, { timeout: 15000 })
      await page.click(`[data-testid="nr-option"][data-option="${layout}"]`); await page.waitForTimeout(2500)
      await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(1000)
    }
    if (trip) { await choose('margin'); await choose('two-page') }
    // The next chapter's opening words, drawn ahead on this spread (production's `lab-opening-word`).
    const ahead = await page.evaluate(() => {
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-opening-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width && r.left > 0 && r.right < innerWidth && r.top > 100 && r.bottom < innerHeight - 100 })
      const a = words[0]?.getBoundingClientRect(), b = words[5]?.getBoundingClientRect()
      return a && b ? { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2, chapter: words[0].closest('[data-chapter]')?.dataset.chapter, own: document.querySelector('[data-testid="lab-book"]')?.dataset.selectionChapter } : null
    })
    ok(`${tag}: the spread shows the next chapter's opening beside the end of this one`, !!ahead && ahead.chapter === '1153' && ahead.own === '1152', ahead)
    if (ahead) {
      await page.mouse.move(ahead.x0, ahead.y0); await page.mouse.down(); await page.mouse.move(ahead.x1, ahead.y1, { steps: 6 }); await page.mouse.up()
      ok(`${tag}: a selection there opens the bar`, await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false))
      await page.click('[data-testid="nr-selection-explain"]')
      const there = await explained(page)
      const card = await page.evaluate(() => { const el = document.querySelector('[data-testid="nr-card"][data-kind="explain"]'), box = el?.getBoundingClientRect(); return el ? { seen: getComputedStyle(el).visibility !== 'hidden', left: Math.round(box.left), top: Math.round(box.top), width: Math.round(box.width) } : null })
      ok(`${tag}: Explain opens its card on that passage`, there && !!card && card.seen && card.left > 700 && card.top > 100 && state.chats === 1, { card, asked: state.chats })
      await shot(page, trip ? 'm10-next-chapter-card-after-trip' : 'm10-next-chapter-card')
    }
    ok(`${tag}: no page errors`, errors.length === 0, errors)
    await context.close()
  }
}

// ── M14: the Define card ──────────────────────────────────────────────────────────────────────────────────────────
if (runs('M14')) {
  for (const layout of [{ name: 'spread', query: 'layout=desktop&view=two-page' }, { name: 'margin reader', query: 'layout=desktop&view=margin' }]) {
    const { context, page, state, errors } = await open({ query: layout.query })
    state.define = true
    ok(`M14 ${layout.name}: a one-word selection opens the bar`, await select(page, 12, 12))
    await page.click('[data-testid="nr-selection-more"]')
    await page.locator('[data-testid="nr-more-row"][data-row="define"]').first().click()
    const there = await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"][data-kind="define"]')?.textContent ?? '').includes('wish the sailors ill'), null, { timeout: 15000 }).then(() => true, () => false)
    const sense = await page.evaluate(() => { const el = document.querySelector('[data-testid="nr-card"][data-kind="define"] .nr-define-sense'); return el ? { text: el.textContent, labels: el.querySelectorAll('b').length, colours: [...new Set([el, ...el.querySelectorAll('*')].map(item => getComputedStyle(item).color))].length } : null })
    ok(`M14 ${layout.name}: the sense starts its line, with no "here" label before it, in one ink`, there && !!sense && sense.labels === 0 && sense.colours === 1 && sense.text.startsWith('the waves seem') && !/^here\b/i.test(sense.text), sense)
    await shot(page, `m14-define-${layout.name.replace(' ', '-')}`)
    ok(`M14 ${layout.name}: no page errors`, errors.length === 0, errors)
    await context.close()
  }
}

// ── M15: a failed card, and the one unseen second try ─────────────────────────────────────────────────────────────
if (runs('M15')) {
  for (const layout of [{ name: 'spread', query: 'layout=desktop&view=two-page' }, { name: 'margin reader', query: 'layout=desktop&view=margin' }]) {
    const tag = `M15 ${layout.name}`
    const { context, page, state, errors } = await open({ query: layout.query, at: ['moby-dick', 1, 0] })
    await page.evaluate(() => document.querySelector('.continuous-reader')?.scrollTo(0, 0)); await page.waitForTimeout(600)
    const summary = page.locator('[data-testid="nr-primer-line-summary"]:visible').first()
    const cardNow = () => page.evaluate(() => { const card = [...document.querySelectorAll('[data-testid="nr-card"]')].find(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'); return card ? { kind: card.dataset.kind, notice: !!card.querySelector('[data-testid="nr-notice"]'), again: !!card.querySelector('[data-testid="nr-notice"] button'), field: !!card.querySelector('[data-testid="nr-card-input"]'), answered: card.textContent.includes('pull toward water') } : null })
    // A server error, then the answer: one unseen second try; no failure is ever shown.
    state.notesFail = [500]
    await page.evaluate(() => { window.__noticeSeen = false; new MutationObserver(() => { if (document.querySelector('[data-testid="nr-card"] [data-testid="nr-notice"]')) window.__noticeSeen = true }).observe(document.body, { childList: true, subtree: true }) })
    await summary.click()
    await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('pull toward water'), null, { timeout: 15000 }).catch(() => {})
    let card = await cardNow()
    ok(`${tag}: a Summary whose first request fails with a 500 is asked for once more, unseen, and then stands with its answer and its field`, !!card && card.answered && !card.notice && card.field && state.notes === 2 && !(await page.evaluate(() => window.__noticeSeen)), { card, requests: state.notes })
    await closeCard(page)
    // The Primer: the request times out, then the answer.
    state.notes = 0; state.notesFail = ['abort']
    await page.locator('[data-testid="nr-primer-line-primer"]:visible').first().click()
    await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('takes ship'), null, { timeout: 15000 }).catch(() => {})
    card = await cardNow()
    ok(`${tag}: a Primer whose first request is cut off is asked for once more, unseen`, !!card && !card.notice && state.notes === 2 && !(await page.evaluate(() => window.__noticeSeen)), { card, requests: state.notes })
    await closeCard(page)
    await context.close()

    // Both tries fail: the card says so, with Try again and no follow-up field; Try again then works.
    const second = await open({ query: layout.query, at: ['moby-dick', 1, 0] })
    await second.page.evaluate(() => document.querySelector('.continuous-reader')?.scrollTo(0, 0)); await second.page.waitForTimeout(600)
    const read = () => second.page.evaluate(() => { const card = [...document.querySelectorAll('[data-testid="nr-card"]')].find(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'); return card ? { notice: !!card.querySelector('[data-testid="nr-notice"]'), again: !!card.querySelector('[data-testid="nr-notice"] button'), field: !!card.querySelector('[data-testid="nr-card-input"]'), answered: card.textContent.includes('pull toward water') } : null })
    second.state.notesFail = [500, 500]
    await second.page.locator('[data-testid="nr-primer-line-summary"]:visible').first().click()
    await second.page.waitForSelector('[data-testid="nr-card"] [data-testid="nr-notice"]', { timeout: 15000 }).catch(() => {})
    await second.page.waitForTimeout(500)
    let failedCard = await read()
    ok(`${tag}: when both tries fail the card is its notice and Try again alone, with no follow-up field`, !!failedCard && failedCard.notice && failedCard.again && !failedCard.field && second.state.notes === 2, { failedCard, requests: second.state.notes })
    await shot(second.page, `m15-failed-card-${layout.name.replace(' ', '-')}`)
    await second.page.locator('[data-testid="nr-card"] [data-testid="nr-notice"] button').first().click()
    await second.page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('pull toward water'), null, { timeout: 15000 }).catch(() => {})
    await second.page.waitForTimeout(400)
    failedCard = await read()
    ok(`${tag}: Try again then brings the answer, and the follow-up field with it`, !!failedCard && failedCard.answered && !failedCard.notice && failedCard.field, failedCard)
    await closeCard(second.page)
    // A refusal (a 4xx) is not asked for again.
    second.state.notes = 0; second.state.notesFail = [400, 400]
    await second.page.locator('[data-testid="nr-primer-line-primer"]:visible').first().click()
    await second.page.waitForSelector('[data-testid="nr-card"] [data-testid="nr-notice"]', { timeout: 15000 }).catch(() => {})
    ok(`${tag}: a request the server refuses (400) is not asked for again`, second.state.notes === 1 && !!(await read())?.notice, { requests: second.state.notes })
    await closeCard(second.page)
    // A passage card that fails: no follow-up field either.
    second.state.chatFail = true
    ok(`${tag}: a selection opens the bar`, await select(second.page, 30, 34, 300))
    await second.page.click('[data-testid="nr-selection-explain"]')
    await second.page.waitForSelector('[data-testid="nr-card"][data-kind="explain"] [data-testid="nr-notice"]', { timeout: 30000 }).catch(() => {})
    await second.page.waitForTimeout(400)
    failedCard = await read()
    ok(`${tag}: an Explain that fails is its notice and Try again alone, with no follow-up field`, !!failedCard && failedCard.notice && failedCard.again && !failedCard.field, failedCard)
    ok(`${tag}: no page errors`, errors.length === 0 && second.errors.length === 0, [...errors, ...second.errors])
    await second.context.close()
  }
}

// ── MD: Dark ──────────────────────────────────────────────────────────────────────────────────────────────────────
if (runs('MD')) {
  /** The colour painted behind `selector`'s element (backgrounds composited up its ancestors), its text's, and the page's. */
  const surface = (page, selector) => page.evaluate(selector => {
    const parse = value => { const m = /rgba?\(([^)]+)\)/.exec(value); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
    const lum = ({ r, g, b }) => { const c = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }
    const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 })
    const behind = el => { const layers = []; for (let n = el; n; n = n.parentElement) { const bg = parse(getComputedStyle(n).backgroundColor); if (bg && bg.a > 0) { layers.push(bg); if (bg.a >= 1) break } } return layers.reduceRight((acc, layer) => over(layer, acc), { r: 0, g: 0, b: 0, a: 1 }) }
    const el = [...document.querySelectorAll(selector)].find(item => item.getClientRects().length && getComputedStyle(item).visibility !== 'hidden')
    if (!el) return null
    const bg = behind(el), ink = parse(getComputedStyle(el).color)
    // The dark page: the paper token of this theme.
    const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;background:var(--nr-paper)'; document.querySelector('.lab[data-new-reader="1"]').appendChild(probe)
    const paper = parse(getComputedStyle(probe).backgroundColor); probe.remove()
    const spread = Math.max(bg.r, bg.g, bg.b) - Math.min(bg.r, bg.g, bg.b)
    return { bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, surface: lum(bg), text: lum(ink), paper: lum(paper), spread }
  }, selector)
  const judge = (name, got) => ok(`MD ${name}: its surface is dark (darker than its text, within a small step of the dark page, no tint)`,
    !!got && got.surface < got.text && got.surface < 0.06 && Math.abs(got.surface - got.paper) < 0.03 && got.spread <= 8, got)
  const dark = view => ({ 'tinct-lab-prefs': JSON.stringify({ theme: 'dark', darkMode: true, view }) })
  const CARD = '[data-testid="nr-card"]'
  {
    const { context, page, state, errors } = await open({ query: 'layout=desktop&view=two-page', at: ['moby-dick', 1, 0], local: dark('two-page') })
    ok('MD spread: the reader is in Dark', await page.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.theme === 'dark'))
    await page.locator('[data-testid="nr-primer-line-primer"]:visible').first().click()
    await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('takes ship'), null, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(500)
    judge('spread, Primer slip', await surface(page, `${CARD}[data-kind="primer"]`))
    judge('spread, the slip\'s pointer', await surface(page, `${CARD}[data-kind="primer"] > .nr-card-arrow`))
    await closeCard(page)
    await select(page, 30, 36); await page.click('[data-testid="nr-selection-explain"]'); await explained(page); await page.waitForTimeout(500)
    judge('spread, Explain slip', await surface(page, `${CARD}[data-kind="explain"]`))
    judge('spread, its follow-up field', await surface(page, `${CARD}[data-kind="explain"] [data-testid="nr-card-input"]`))
    await shot(page, 'md-spread-explain-dark')
    await closeCard(page)
    await select(page, 60, 64); await page.click('[data-testid="nr-selection-ask"]'); await page.waitForSelector(`${CARD}[data-kind="ask"]`, { timeout: 8000 }); await page.waitForTimeout(500)
    judge('spread, Ask slip', await surface(page, `${CARD}[data-kind="ask"]`))
    await closeCard(page)
    state.define = true
    await select(page, 80, 80); await page.click('[data-testid="nr-selection-more"]'); await page.locator('[data-testid="nr-more-row"][data-row="define"]').first().click()
    await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"][data-kind="define"]')?.textContent ?? '').includes('wish the sailors ill'), null, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(500)
    judge('spread, Define slip', await surface(page, `${CARD}[data-kind="define"]`))
    await closeCard(page)
    state.define = false; state.chatFail = true
    await select(page, 100, 104); await page.click('[data-testid="nr-selection-explain"]')
    await page.waitForSelector(`${CARD}[data-kind="explain"] [data-testid="nr-notice"]`, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(400)
    judge('spread, a failed card', await surface(page, `${CARD}[data-kind="explain"]`))
    await closeCard(page)
    await select(page, 120, 124)
    judge('spread, the selection bar', await surface(page, '[data-testid="nr-selection-bar"]'))
    await page.click('[data-testid="nr-selection-note"]'); await page.waitForSelector(`${CARD}[data-kind="note"]`, { timeout: 8000 }); await page.waitForTimeout(500)
    judge('spread, the note card', await surface(page, `${CARD}[data-kind="note"]`))
    ok('MD spread: no page errors', errors.length === 0, errors)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ local: { ...dark('margin'), 'tinct-lab-highlights': JSON.stringify([seedNote(1, 4, 6, 'A note of mine.', 0)]) } })
    await select(page); await page.click('[data-testid="nr-selection-explain"]'); await explained(page); await page.waitForTimeout(500)
    judge('margin reader, Explain card', await surface(page, `${CARD}[data-kind="explain"]`))
    judge('margin reader, its follow-up field', await surface(page, `${CARD}[data-kind="explain"] [data-testid="nr-card-input"]`))
    await closeCard(page)
    judge('margin reader, a line of the notes column', await surface(page, '[data-testid="nr-margin-note"]'))
    await page.locator('[data-testid="nr-margin-note"][data-kind="note"]').first().click(); await page.waitForSelector(`${CARD}[data-kind="note"]`, { timeout: 8000 }); await page.waitForTimeout(500)
    judge('margin reader, the note card', await surface(page, `${CARD}[data-kind="note"]`))
    ok('MD margin reader: no page errors', errors.length === 0, errors)
    await context.close()
  }
  {
    const { context, page, errors } = await open({ query: 'layout=phone', at: ['moby-dick', 1, 0], phone: true, local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'dark', darkMode: true }) } })
    await page.locator('[data-testid="nr-primer-line-summary"]:visible').first().click()
    await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('pull toward water'), null, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(700)
    judge('phone, the sheet', await surface(page, `${CARD}[data-kind="summary"]`))
    ok('MD phone: no page errors', errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`)
process.exit(failed ? 1 : 0)
