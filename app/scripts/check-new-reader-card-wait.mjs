#!/usr/bin/env node
/**
 * Wait, then rise (owner ruling, Anders, 18 Dec 2026: "not a fan of the load icon at the bottom of cards and then the
 * cards springing up"; he picked the mock's option B for "all AI cards everywhere (phone, two page spread) - but not
 * margin reader/scroll"). On the phone (390 × 844, touch) and on the spread (1440 × 900), with every AI answer held
 * back 2.5 s:
 *
 *   The phone (Anders, 23 and 25 Dec): every card is one sheet at once, Define, Primer and Summary too, with the moving
 *   stars in it until the answer is whole; only a page (the spread) keeps the under-control wait below. An answer has
 *   60% of the screen, a Define about half of that (H1); a person and a place are defined too (H2).
 *
 *   W1  while the answer is on its way no card stands (no card element, no loading bar, no scrim; the holder that
 *       keeps the request is unseen), the selection's bar stays, and the wait shows on what was pressed: aria-busy and
 *       a 1px ink trace around it, the selected passage breathing, a polite live region saying so
 *   W2  the card then appears once, whole: sampled every frame for 1 s from its first frame it has one height (and on
 *       the spread one place); the phone's sheet moves by transform alone to its resting place
 *   W3  the marks go, the bar goes, the live region says the answer is ready
 *   W4  calling it off: the waiting control pressed again, Escape, a press elsewhere, a page turn; no card comes after
 *   W5  a follow-up in a card that stands: the card keeps its height (phone), the question goes to the top with stars
 *       and no partial answer in the card, the answer is added whole
 *   W6  a failure rises once with its notice; a card that is already there opens at once with no wait shown
 *   W7  reduced motion and e-ink: the line is drawn whole and still, the passage steady, the card appears with no rise
 *   W8  the margin reader (Scroll): the card stands in the notes column at once with its wait inside it, as Ask's does
 *       (Anders, 24 Dec 2026, over his ruling of 18 Dec: "in scroll reader the cards (e.g. explain) should pop immediatly
 *       and u should say the load in the margin card itself"); no loading bar, nothing on the pressed control, no
 *       partial answer; the answer then comes whole into the card where it stands
 *   W9  a submitted desktop Ask immediately shows its question and ⁂ in the destination card.
 *       Follow-ups wait below their question, never on Send. Reduced motion keeps the waiting mark still.
 *   W10 a Primer or a Summary longer than the room its sheet kept (Anders, 28 Dec 2026: "the primer kinda jumps a bit when
 *       it finally loads"): the heading glides up once, never most of the way in one frame, the field stays where it
 *       was, and the text fades in; with reduced motion and on e-ink it stands grown at once
 *
 * Built dist served on 127.0.0.1; every AI route is answered here after the delay (no AI call leaves the machine);
 * every other host is stubbed; service workers blocked; headless and muted.
 *
 *   node scripts/check-new-reader-card-wait.mjs [--out <dir>]     (CARD_WAIT_ONLY=phone|spread|margin narrows it)
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI routes itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const outAt = process.argv.indexOf('--out')
const OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

const DELAY = Number(process.env.CARD_WAIT_MS || 2500)
const ANSWER = 'The phrase names the sea as an enemy that never rests, cold and patient, waiting for anyone who goes out on it. Ishmael says it lightly, but he means it: the water is where a man goes when the land has nothing left for him.'
const FOLLOW = 'He means that going to sea is his cure for a low mood, and he thinks most men share it.'
const DEFINE = JSON.stringify({ kind: 'definition', definition: 'Intending harm. Here, the waves seem to wish the sailors ill.' })
const SUMMARY = 'Ishmael explains why he goes to sea: when he grows grim and the damp November comes into his soul, he takes ship. Nearly every man, he says, feels the same pull toward water.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const LAYOUTS = [
  { name: 'phone', query: 'layout=phone', phone: true },
  { name: 'spread', query: 'layout=desktop&view=two-page', phone: false },
  { name: 'margin reader', query: 'layout=desktop&view=margin', phone: false, margin: true },
].filter(layout => !process.env.CARD_WAIT_ONLY || layout.name.startsWith(process.env.CARD_WAIT_ONLY))

async function followWait(page) {
  return page.evaluate(() => {
    const card = document.querySelector('[data-testid="nr-card"]')
    const send = card.querySelector('[data-testid="nr-card-input-button"][data-button="send"]')
    const question = [...card.querySelectorAll('.nr-card-question')].at(-1)?.getBoundingClientRect()
    const top = card.matches('.is-sheet') ? card.querySelector('.nr-card-head').getBoundingClientRect().bottom : card.querySelector('.nr-card-body').getBoundingClientRect().top
    const stars = card.querySelector('.nr-card-question + .nr-ask-stars[role="status"] .nr-stars')?.getBoundingClientRect()
    const field = card.querySelector('[data-testid="nr-card-input"]')?.getBoundingClientRect()
    return { height: card.offsetHeight, top: card.getBoundingClientRect().top, sendBusy: send?.getAttribute('aria-busy'),
      ring: !!send?.querySelector('.nr-wait-u'), blurred: !document.activeElement?.matches('textarea'), field: !!field,
      atTop: !!question && Math.abs(question.top - top - 8) < 2,
      stars: !!stars && stars.width > 0 && stars.top >= question.bottom - 3 && stars.bottom < field?.top,
      dots: [...card.querySelectorAll('.nr-wait')].filter(el => el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden').length,
      text: card.textContent, questionTop: question?.top, expected: top + 8, starTop: stars?.top, edge: field?.top }
  })
}

async function open(layout, { paragraph = 2, reducedMotion, fail = false, eink = false } = {}) {
  const context = await readerContext(browser, origin, { phone: layout.phone, reducedMotion, init: { handoff: handoffAt('moby-dick', 1, paragraph) } })
  const state = { fail, follow: false, chats: 0, notes: 0 }
  // Every AI route: answered here, after the delay. The answer comes in two pieces, so a card that drew a stream
  // would show the first before the second.
  await context.route('**/api/**', async route => {
    const request = route.request(), url = new URL(request.url())
    if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && request.method() === 'POST') {
      let body = {}
      try { body = request.postDataJSON() ?? {} } catch { /* empty */ }
      state.chats += 1
      await wait(DELAY)
      if (state.fail) return route.fulfill({ status: 500, json: { error: 'stubbed failure' } })
      const text = state.follow ? FOLLOW : body.companion?.intent === 'define' ? state.define ?? DEFINE : ANSWER
      const half = Math.ceil(text.length / 2)
      return route.fulfill({ status: 200, contentType: 'text/event-stream', body: `${sse(text.slice(0, half))}${sse(text.slice(half))}data: {"type":"message_stop"}\n\n` })
    }
    if (url.pathname === '/api/lab-chapter-notes') {
      state.notes += 1
      await wait(DELAY)
      return route.fulfill({ status: 200, json: { beats: state.beats ?? [{ title: 'What happens', text: SUMMARY }] } })
    }
    if (url.pathname === '/api/edition-patches') return route.fulfill({ status: 200, json: [] })
    return route.fulfill({ status: 404, json: {} })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    // Every frame from a card's first: its box and its transform. And whether a wait line was ever drawn.
    window.__cardFrames = []
    const cards = new WeakSet()
    window.__sheets = 0
    window.__partial = false
    window.__waitLineSeen = false
    const watch = () => {
      const card = document.querySelector('[data-testid="nr-card"]')
      if (document.querySelector('.nr-wait-u')) window.__waitLineSeen = true
      if (card && window.__cardFrames.length < 400) {
        if (!cards.has(card)) { cards.add(card); window.__sheets++ }
        const text = card.classList.contains('is-sheet') ? card.innerText : ''
        if (text.includes('The phrase names the sea') && !text.includes('nothing left for him')) window.__partial = true
        const box = card.getBoundingClientRect()
        window.__cardFrames.push({ t: performance.now(), inline: !!card.querySelector('.nr-wait.nr-ask-stars'), height: card.offsetHeight, boxHeight: box.height, top: box.top, left: box.left, layoutTop: card.offsetTop, transform: getComputedStyle(card).transform })
      }
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  })
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1${eink ? '&eink=1' : ''}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  return { context, page, state, errors }
}

/** Select words `from`..`to` on screen: a drag on desktop, the system's selection on the phone. */
async function select(page, phone, from = 4, to = 12) {
  const at = await page.evaluate(({ from, to, phone }) => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 && r.left > 0 && r.right < innerWidth })
    const first = words[from], last = words[to]
    if (!first || !last) return null
    if (phone) {
      const range = document.createRange(); range.setStart(first, 0); range.setEnd(last, last.childNodes.length)
      const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
      last.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    }
    const a = first.getBoundingClientRect(), b = last.getBoundingClientRect()
    return { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 }
  }, { from, to, phone })
  if (!at) return false
  if (!phone) {
    await page.mouse.move(at.x0, at.y0); await page.mouse.down()
    await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  }
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}

/** What stands on the screen now. */
const look = (page, control) => page.evaluate(control => {
  const visible = el => { if (!el) return false; const style = getComputedStyle(el), box = el.getBoundingClientRect(); return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0 }
  const holder = document.querySelector('[data-testid="nr-card-holder"]')
  const line = [...document.querySelectorAll('.nr-wait-u')].find(visible) ?? null
  const pressed = control ? document.querySelector(control) : null
  const lineBox = line?.getBoundingClientRect(), pressedBox = pressed?.getBoundingClientRect()
  const rect = line?.querySelector('svg rect')
  const ink = rect && getComputedStyle(rect)
  const chapter = pressed?.matches('.nr-head-link')
  const heading = pressed?.closest('[data-opening-ink]')?.querySelector('.nr-head-name > span')?.getBoundingClientRect()
  const trace = ink && lineBox && pressedBox && {
    single: line.querySelectorAll('svg *').length === 1 && ink.fill === 'none' && ink.stroke === 'rgb(166, 166, 166)' &&
      ink.strokeWidth === '1px' && ink.strokeDasharray === '34px, 66px' && getComputedStyle(line).backgroundColor === 'rgba(0, 0, 0, 0)',
    aligned: Math.abs(lineBox.left + lineBox.right - pressedBox.left - pressedBox.right) < 1 &&
      lineBox.top >= pressedBox.top + (chapter ? 1 : 0) && (!heading || lineBox.top >= heading.bottom + 2) &&
      (chapter ? Math.abs(lineBox.bottom - pressedBox.bottom - 4) < .1 : lineBox.bottom <= pressedBox.bottom) &&
      Math.abs(lineBox.width - pressedBox.width - (chapter ? 10 : -2)) < .1 && lineBox.height >= 14,
    animation: ink.animationName, offset: ink.strokeDashoffset,
  }
  const sheet = document.querySelector('[data-testid="nr-card"].is-sheet')
  const status = sheet?.querySelector('.nr-wait.nr-ask-stars[role="status"]')
  const stars = status?.querySelector('.nr-stars i:last-child')
  const stroke = document.querySelector('[data-testid="nr-text"] .lab-highlight-stroke[data-highlight-id="nr-first-pass"]')
  return {
    cards: document.querySelectorAll('[data-testid="nr-card"], .nr-card:not(.nr-note-card):not(.nr-chooser)').length,
    loadBars: document.querySelectorAll('[data-testid="nr-card-load"]').length,
    scrims: document.querySelectorAll('[data-testid="nr-card-scrim"]').length,
    holderSeen: visible(holder),
    bar: !!document.querySelector('[data-testid="nr-selection-bar"]'),
    buttonFill: pressed && getComputedStyle(pressed).backgroundColor,
    busy: pressed?.getAttribute('aria-busy') ?? null,
    line: line ? { animation: getComputedStyle(line).animationName, height: lineBox.height, width: line.offsetWidth, transform: getComputedStyle(line).transform, background: getComputedStyle(line).backgroundColor } : null,
    trace,
    lineUnderControl: !!(lineBox && pressedBox) && lineBox.left >= pressedBox.left - 1 && lineBox.left + line.offsetWidth <= pressedBox.right + 1 && lineBox.top > pressedBox.top + pressedBox.height / 2 && lineBox.top <= pressedBox.bottom + 1,
    strokeAnimation: stroke ? getComputedStyle(stroke).animationName : null,
    live: document.querySelector('[data-testid="nr-wait-live"]')?.textContent ?? null,
    livePolite: document.querySelector('[data-testid="nr-wait-live"]')?.getAttribute('aria-live') ?? null,
    kind: sheet?.dataset.kind,
    status: visible(status) && !!status.getAttribute('aria-label'),
    stars: visible(stars) && status.querySelectorAll('.nr-stars i').length === 3 ? getComputedStyle(stars).animationName : null,
    text: sheet?.innerText,
    waitDots: [...document.querySelectorAll('.nr-card .nr-wait, .nr-card .lab-pcard-wait')].filter(visible).length,
  }
}, control ?? null)

const cardText = page => page.evaluate(() => document.querySelector('[data-testid="nr-card"]')?.textContent ?? '')
const shot = async (page, name) => {
  if (!['phone-define-wait', 'phone-summary-wait'].includes(name) && /^phone-(explain|ask|simplify|evaluate|counterpoint|define|summary)-(wait|card)$/.test(name)) {
    const delta = await page.locator('.nr-card.is-sheet').first().evaluate(card => {
      const label = card.querySelector('.nr-card-label')
      const body = card.querySelector('.nr-card-body')
      if (!label?.lastChild || !body) return null
      const range = document.createRange()
      range.selectNodeContents(label.lastChild)
      return range.getBoundingClientRect().left - body.getBoundingClientRect().left
    })
    ok(name + ' heading begins at the content edge', delta !== null && Math.abs(delta) < 1, delta)
  }
  if (OUT) await page.screenshot({ path: path.join(OUT, name + '.png') })
}

/** W1: the wait, read three times through it. */
async function waitShown(page, tag, control, { passage }) {
  const reads = []
  for (const at of [350, 1100, 1900]) {
    await page.waitForTimeout(at - (reads.length ? [350, 1100][reads.length - 1] : 0))
    reads.push(await look(page, control))
  }
  if (tag.startsWith('phone') && control.includes('nr-selection-more')) {
    ok(`${tag} W1: the pressed button stays clear throughout the wait`, reads.every(r => r.buttonFill === 'rgba(0, 0, 0, 0)'), reads.map(r => r.buttonFill))
  }
  ok(`${tag} W1: no card, no loading bar and no scrim while the answer is on its way`, reads.every(r => r.cards === 0 && r.loadBars === 0 && r.scrims === 0 && !r.holderSeen), reads.map(r => [r.cards, r.loadBars, r.scrims, r.holderSeen]))
  ok(`${tag} W1: the busy control has one 1px moving ink segment with no track`, reads.every(r => r.busy === 'true' && r.trace?.single && r.trace.aligned && r.trace.animation === 'nr-ink-trace'), reads.map(r => r.trace))
  ok(`${tag} W1: the segment travels around the control`, new Set(reads.map(r => r.trace?.offset)).size > 1, reads.map(r => r.trace?.offset))
  if (passage) {
    ok(`${tag} W1: the selection's bar stays put`, reads.every(r => r.bar))
    ok(`${tag} W1: the selected passage breathes`, reads.every(r => r.strokeAnimation === 'nr-wait-breathe'), reads.map(r => r.strokeAnimation))
  }
  ok(`${tag} W1: a polite live region says the answer is being prepared`, reads.every(r => r.live === 'Preparing the answer' && r.livePolite === 'polite'), reads.map(r => r.live))
  return reads
}

// innerText includes content hidden behind a sticky heading or composer. Check the actual ink.
const readable = (page, selector) => page.evaluate(selector => {
  const block = document.querySelector(selector)
  if (!block) return false
  const range = document.createRange()
  range.selectNodeContents(block)
  const lines = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0)
  return lines.length > 0 && lines.every(r => block.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)))
}, selector)

const inline = (r, kind) => r.kind === kind && r.cards === 1 && r.scrims === 1 && r.waitDots === 1 &&
  r.status && !!r.stars && !r.line && !r.bar && !r.loadBars && !r.holderSeen && ![ANSWER.slice(0, 20), 'wish the sailors', 'pull toward water'].some(text => r.text.includes(text))

async function inlineWait(page, kind, still = '') {
  const reads = []
  for (const ms of [350, 750, 800]) {
    await page.waitForTimeout(ms)
    reads.push(await look(page, null))
  }
  ok(`phone ${kind} W1: one sheet immediately, status in the card, no selection bar, ring or partial answer`,
    reads.every(r => inline(r, kind)), reads.map(r => [r.kind, r.cards, r.scrims, r.waitDots, r.status, r.stars, r.line, r.bar, r.text]))
  ok(`phone ${kind} W1: the inline mark ${still ? 'stays still' : 'moves'}`,
    reads.every(r => r.stars === (still ? 'none' : 'nr-stars-round')), reads.map(r => r.stars))
  await shot(page, `phone-${kind}-wait${still ? '-' + still : ''}`)
}

/** W2, W3: the card's frames for 1 s from its first, and what is left of the wait. */
async function cardRises(page, tag, layout, text, control, inlineKind = null, whole = ANSWER) {
  const there = await page.waitForFunction(text => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes(text), text, { timeout: 15000 }).then(() => true, () => false)
  ok(`${tag} W2: the card stands with its whole answer`, there, (await cardText(page)).slice(0, 80))
  await page.waitForTimeout(1100)
  const frames = await page.evaluate(() => { const first = window.__cardFrames[0]?.t ?? 0; return window.__cardFrames.filter(frame => frame.t - first <= 1000) })
  const heights = [...new Set(frames.map(frame => frame.height))], boxHeights = frames.map(frame => frame.boxHeight)
  // The layout height is one whole number; the painted box's height is the same to a hundredth of a pixel.
  ok(`${tag} W2: one height in every frame of its first second (${frames.length} frames)`, frames.length >= 20 && heights.length === 1 && Math.max(...boxHeights) - Math.min(...boxHeights) < .01, { heights, box: [Math.min(...boxHeights), Math.max(...boxHeights)] })
  const last = frames[frames.length - 1]
  if (layout.phone) {
    const tops = frames.map(frame => frame.top)
    const viewport = page.viewportSize().height
    ok(`${tag} W2: the sheet's own box never moves (one layout top); it rises by transform alone`, new Set(frames.map(frame => frame.layoutTop)).size === 1 && frames.some(frame => frame.transform !== 'none' && frame.transform !== 'matrix(1, 0, 0, 1, 0, 0)'), { layoutTops: [...new Set(frames.map(frame => frame.layoutTop))], first: frames[0]?.transform })
    ok(`${tag} W2: it rises once: every frame at or above the one before, from under the screen to rest at its foot`, tops.every((top, i) => i === 0 || top <= tops[i - 1] + .01) && tops[0] > last.top + 40 && Math.abs(last.top + last.boxHeight - viewport) < 1, { first: tops[0], last: last.top, height: last.boxHeight, viewport })
    const moving = frames.filter(frame => frame.top > last.top + .5)
    ok(`${tag} W2: the rise lasts about 320 ms`, moving.length > 0 && moving[moving.length - 1].t - frames[0].t < 420, { ms: moving.length ? Math.round(moving[moving.length - 1].t - frames[0].t) : null })
  } else {
    ok(`${tag} W2: one place in every frame (it appears where it stays)`, new Set(frames.map(frame => `${Math.round(frame.top * 10)}:${Math.round(frame.left * 10)}`)).size === 1, [...new Set(frames.map(frame => `${Math.round(frame.top)}:${Math.round(frame.left)}`))])
  }
  const after = await look(page, control)
  if (inlineKind) {
    const seen = await page.evaluate(() => {
      const frames = window.__cardFrames
      const settled = frames.filter(frame => frame.t - frames[0].t >= 550)
      return { sheets: window.__sheets, partial: window.__partial, heights: [...new Set(frames.map(f => f.height))],
        waiting: settled.some(f => f.inline), finished: !settled.at(-1)?.inline,
        drift: Math.max(...settled.map(f => f.top)) - Math.min(...settled.map(f => f.top)),
        topWaiting: settled[0]?.top, topAnswered: settled.at(-1)?.top,
        maxStep: Math.max(0, ...settled.slice(1).map((f, i) => Math.abs(f.top - settled[i].top))) }
    })
    ok(`${tag} W3: the same sheet replaces the wait with the complete answer once`,
      seen.sheets === 1 && !seen.partial && after.kind === inlineKind && after.cards === 1 && after.scrims === 1 &&
      !after.waitDots && !after.line && !after.bar && !after.loadBars && after.strokeAnimation !== 'nr-wait-breathe' && after.text.includes(whole), seen)
    ok(`${tag} W3: the short answer is fully visible between heading and field`,
      await readable(page, inlineKind === 'define' ? '.nr-card.is-sheet .nr-define-sense' : '.nr-card.is-sheet .nr-card-answer p'))
    ok(`${tag} W3: the sheet stays at one height and one place from wait through answer`,
      seen.waiting && seen.finished && seen.heights.length === 1 && seen.drift < .01, seen)
  } else ok(`${tag} W3: the marks are gone, the bar is gone and the live region says the answer is ready`, after.busy !== 'true' && !after.line && !after.bar && after.live === 'The answer is ready' && after.loadBars === 0 && after.strokeAnimation !== 'nr-wait-breathe', { busy: after.busy, line: after.line, bar: after.bar, live: after.live })
  return frames
}

const closeCard = async page => {
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="nr-card"]', { state: 'detached', timeout: 5000 }).catch(() => {})
  await page.evaluate(() => { window.__cardFrames = []; window.__waitLineSeen = false; window.__sheets = 0; window.__partial = false })
  await page.waitForTimeout(300)
}
const noCardComes = async (page, tag, how) => {
  // A page turn takes its own time to leave the page; every other way is at once (read 150 ms after it).
  if (how === 'a page turn') await page.waitForFunction(() => document.querySelector('[data-testid="nr-wait-live"]')?.textContent !== 'Preparing the answer', null, { timeout: 2000 }).catch(() => {})
  const marks = await look(page, null)
  await page.waitForTimeout(DELAY + 900)
  const later = await look(page, null)
  ok(`${tag} W4: ${how} calls the answer off: the marks go${how === 'a page turn' ? ' with the page' : ' at once'} and no card comes`, !marks.line && marks.live !== 'Preparing the answer' && later.cards === 0 && !later.holderSeen && !later.line, { line: marks.line, live: marks.live, cardsLater: later.cards, card: (await cardText(page)).slice(0, 60) })
  await page.evaluate(() => { window.__cardFrames = [] })
}

for (const layout of LAYOUTS.filter(item => !item.margin)) {
  const tag = layout.name
  // ── Explain on a sentence ──────────────────────────────────────────────────────────────────────────────────
  {
    const { context, page, state, errors } = await open(layout)
    const EXPLAIN = '[data-testid="nr-selection-explain"]'
    ok(`${tag} Explain: a selection opens the bar`, await select(page, layout.phone))
    await page.click(EXPLAIN)
    if (layout.phone) await inlineWait(page, 'explain')
    else await waitShown(page, `${tag} Explain`, EXPLAIN, { passage: true })
    if (!layout.phone) await shot(page, `${layout.name}-explain-wait`)
    await cardRises(page, `${tag} Explain`, layout, 'nothing left for him', EXPLAIN, layout.phone ? 'explain' : null)
    await shot(page, `${layout.name}-explain-card`)

    // W5: a follow-up in the card that stands.
    const before = await page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"]'); return { height: card.offsetHeight, top: card.getBoundingClientRect().top } })
    const field = await page.locator('[data-testid="nr-card-input"]').first().evaluate(el => {
      const css = getComputedStyle(el)
      return [css.borderTopWidth, css.borderRightWidth, css.borderBottomWidth, css.borderLeftWidth, css.borderRadius, css.backgroundColor]
    })
    ok(`${tag} W5: follow-up has only a single rule on the paper`, field.join('|') === '0px|0px|1px|0px|0px|rgba(0, 0, 0, 0)', field)
    if (layout.phone) ok(`${tag} W5: the focused sheet has no square outline`, await page.locator('.nr-card.is-sheet').evaluate(card => {
      card.focus({ preventScroll: true })
      return card === document.activeElement && getComputedStyle(card).outlineStyle === 'none'
    }))
    state.follow = true
    await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('What does he mean by that?')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1200)
    const during = await followWait(page)
    if (layout.phone) ok(`${tag} W5: keyboard dismissed`, during.blurred, during)
    ok(`${tag} W5, W9: the question sits at the top with stars beneath it and Send locked without a ring`, during.atTop && during.stars && during.sendBusy === 'true' && !during.ring && during.field, during)
    ok(`${tag} W5: no part of the answer in the card meanwhile; the question is shown`, during.dots === 1 && !during.text.includes(FOLLOW.slice(0, 20)) && during.text.includes('What does he mean by that?'), { dots: during.dots })
    const answered = await page.waitForFunction(text => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes(text), FOLLOW.slice(-30), { timeout: 15000 }).then(() => true, () => false)
    await page.waitForTimeout(700)
    const after = await page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"]'); const send = card?.querySelector('[data-testid="nr-card-input-button"][data-button="send"]'); return { height: card?.offsetHeight, top: card?.getBoundingClientRect().top, sendBusy: send?.getAttribute('aria-busy') ?? null } })
    ok(`${tag} W5: the follow-up's answer is added whole and the send control rests`, answered && after.sendBusy !== 'true', after)
    if (layout.phone) ok(`${tag} W5: the sheet kept its height and its place through the follow-up (its body scrolls)`, during.height === before.height && after.height === before.height && Math.abs(after.top - before.top) < .5, { before, during: { height: during.height, top: during.top }, after })
    else ok(`${tag} W5: the card did not change while the follow-up was on its way`, during.height >= before.height && Math.abs(during.height - before.height) < 60, { before, during: during.height })
    if (layout.phone) {
      const shown = await page.evaluate(() => {
        const card = document.querySelector('[data-testid="nr-card"]')
        const reply = card?.querySelector('.nr-card-question + .nr-card-answer p')
        if (!reply) return false
        const rect = reply.getBoundingClientRect()
        const y = rect.top + parseFloat(getComputedStyle(reply).lineHeight) / 2
        return reply.contains(document.elementFromPoint(rect.left + 8, y))
      })
      ok(`${tag} W5: the first line of the reply is visible above the follow-up field without scrolling`, shown)
    }
    ok(`${tag} Explain: exactly one request and one follow-up`, state.chats === 2, state.chats)
    ok(`${tag} Explain: no page errors`, errors.length === 0, errors)
    await context.close()
  }

  // The other phone selection actions share the sheet. Use distinct passages so none can come
  // from a previous action's answer. First Send in Ask must keep its question visible.
  if (layout.phone) {
    const { context, page, state, errors } = await open(layout)
    for (const [index, kind] of ['simplify', 'evaluate', 'counterpoint', 'ask'].entries()) {
      const start = index * 10 + 2
      const count = state.chats
      ok(`phone ${kind}: a selection opens the bar`, await select(page, true, start, start + 5))
      if (kind === 'evaluate' || kind === 'counterpoint') {
        await page.getByTestId('nr-selection-more').tap()
        await page.locator(`[data-testid="nr-more-row"][data-row="${kind}"]`).tap()
      } else await page.getByTestId(`nr-selection-${kind}`).tap()
      if (kind === 'ask') {
        // Measure the initial entrance separately from submission, which replaces the quotation.
        await page.getByTestId('nr-card-input').waitFor()
        await page.waitForTimeout(1100)
        const input = page.getByTestId('nr-card-input')
        await input.fill('What is he saying?')
        await page.locator('[data-testid="nr-card-input-button"][data-button="send"]').tap()
      }
      await inlineWait(page, kind)
      if (kind === 'ask') ok('phone Ask W9: the question stays in the waiting sheet',
        await page.locator('.nr-card.is-sheet .nr-card-question').innerText() === 'What is he saying?' &&
        await readable(page, '.nr-card.is-sheet .nr-card-question'))
      await cardRises(page, `phone ${kind}`, layout, 'nothing left for him', null, kind)
      ok(`phone ${kind}: exactly one request`, state.chats - count === 1, state.chats - count)
      await shot(page, `phone-${kind}-card`)
      await closeCard(page)
    }
    ok('phone actions: no page errors', errors.length === 0, errors)
    await context.close()
  }

  // ── Define on a word, and calling an answer off ────────────────────────────────────────────────────────────
  {
    const { context, page, errors } = await open(layout)
    const MORE = '[data-testid="nr-selection-more"]', EXPLAIN = '[data-testid="nr-selection-explain"]'
    ok(`${tag} Define: a one-word selection opens the bar`, await select(page, layout.phone, 12, 12))
    await page.click(MORE)
    await page.locator('[data-testid="nr-more-row"][data-row="define"]').first().click()
    if (layout.phone) await inlineWait(page, 'define')
    else { await waitShown(page, `${tag} Define`, MORE, { passage: true }); await shot(page, `${layout.name}-define-wait`) }
    await cardRises(page, `${tag} Define`, layout, 'wish the sailors ill', MORE, layout.phone ? 'define' : null, 'wish the sailors ill')
    if (layout.phone) {
      const share = async () => page.evaluate(() => document.querySelector('.nr-card.is-sheet').offsetHeight / innerHeight)
      const short = await share()
      ok('phone Define H1: it stands at about half an answer\'s height', short > .24 && short < .34, short)
    }
    await shot(page, `${layout.name}-define-card`)
    await closeCard(page)

    // On a page a plain click on a word defines it. There is no control then: a single stroke travels around the word itself.
    if (!layout.phone) {
      // (A click straight after Escape only dismisses: check-new-reader-define-after-action.mjs. This one comes later.)
      await page.waitForTimeout(1200)
      const word = await page.evaluate(() => {
        const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 30 && r.top > 160 && r.bottom < innerHeight - 260 && r.left > 0 && r.right < innerWidth / 2 })
        const el = words[20], r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, right: r.right, top: r.top, bottom: r.bottom, text: el.textContent }
      })
      await page.mouse.click(word.x, word.y)
      await page.waitForTimeout(900)
      const pressed = await page.evaluate(() => {
        const line = document.querySelector('.nr-wait-u'), box = line?.getBoundingClientRect()
        const trace = line?.querySelector('svg rect')
        const wash = [...document.querySelectorAll('.lab-card-passage-line')].find(el => el.getBoundingClientRect().height > 2)
        return { cards: document.querySelectorAll('[data-testid="nr-card"]').length, bar: !!document.querySelector('[data-testid="nr-selection-bar"]'),
          box: box?.toJSON(), animation: trace && getComputedStyle(trace).animationName, single: line?.querySelectorAll('svg *').length === 1,
          live: document.querySelector('[data-testid="nr-wait-live"]')?.textContent,
          wash: wash?.getBoundingClientRect().toJSON(), rx: Number(trace?.getAttribute('rx')), radius: wash ? parseFloat(getComputedStyle(wash).borderTopLeftRadius) || 0 : null }
      })
      // Owner video, 1 Jan 2027 ("the circle is taller than the highlight"): where the passage's wash lies under the word
      // the stroke goes round the wash itself, within 1 px, with its corners; else round the word, cleared by 2 px.
      const round = pressed.wash
        ? ['left', 'right', 'top', 'bottom'].every(k => Math.abs(pressed.box[k] - pressed.wash[k]) <= 1) && pressed.rx === pressed.radius
        : Math.abs(pressed.box.left - word.left + 2) <= 1 && Math.abs(pressed.box.right - word.right - 2) <= 1 && Math.abs(pressed.box.top - word.top) <= 2 && Math.abs(pressed.box.bottom - word.bottom) <= 2
      ok(`${tag} Define W1: a single moving stroke encloses the word (its wash, where it has one), with no card or bar`, pressed.cards === 0 && !pressed.bar && pressed.single &&
        pressed.animation === 'nr-ink-trace' && round && pressed.live === 'Preparing the answer', { word, ...pressed })
      await cardRises(page, `${tag} Define (a pressed word)`, layout, 'wish the sailors ill', null)
      await closeCard(page)
    }

    // W4: the waiting control pressed again. The bar stays; the selection is the reader's still. Each calling off is
    // on words of its own: an answer asked for once is kept a while and would open at once the second time (W6).
    // (The phone's sheet has already taken the control's place.)
    if (!layout.phone) {
      ok(`${tag} cancel: a selection opens the bar`, await select(page, layout.phone, 2, 6))
      await page.click(EXPLAIN)
      await page.waitForTimeout(700)
      ok(`${tag} W4: the wait is shown before it is called off`, (await look(page, EXPLAIN)).busy === 'true')
      await page.click(EXPLAIN)
      await page.waitForTimeout(150)
      ok(`${tag} W4: pressed again, the control rests and the bar is still there`, await page.evaluate(sel => document.querySelector(sel)?.getAttribute('aria-busy') !== 'true' && !!document.querySelector('[data-testid="nr-selection-bar"]'), EXPLAIN))
      await noCardComes(page, tag, 'the waiting control pressed again')
    }
    // Escape.
    if (await page.locator('[data-testid="nr-selection-bar"]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
    ok(`${tag} cancel: a second selection opens the bar`, await select(page, layout.phone, 16, 21))
    await page.click(EXPLAIN)
    await page.waitForTimeout(700)
    const escape = await look(page, EXPLAIN)
    ok(`${tag} W4: the wait is shown before Escape`, layout.phone ? inline(escape, 'explain') : escape.busy === 'true')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    await noCardComes(page, tag, 'Escape')
    // A press elsewhere.
    if (await page.locator('[data-testid="nr-selection-bar"]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
    ok(`${tag} cancel: a third selection opens the bar`, await select(page, layout.phone, 24, 29))
    await page.click(EXPLAIN)
    await page.waitForTimeout(700)
    const outside = await look(page, EXPLAIN)
    ok(`${tag} W4: the wait is shown before the press elsewhere`, layout.phone ? inline(outside, 'explain') : outside.busy === 'true')
    const viewport = page.viewportSize()
    if (layout.phone) await page.touchscreen.tap(viewport.width / 2, 100)
    else await page.mouse.click(viewport.width / 2 + 220, viewport.height - 190)
    await page.waitForTimeout(150)
    await noCardComes(page, tag, 'a press elsewhere')
    ok(`${tag} cancel: no page errors`, errors.length === 0, errors)
    await context.close()
  }

  // ── H2: a person and a place, which answer in forms of their own ("Nicolaitans", "Pergamum": the word stood alone) ──
  {
    const { context, page, state, errors } = await open(layout)
    for (const [at, answer, parts] of [
      [9, { kind: 'person', name: 'The Nicolaitans', importance: 'minor', subtitle: 'A group in Pergamum', body: 'Followers of a teaching the letter rejects. Little else is known of them.' }, ['The Nicolaitans', 'A group in Pergamum', 'the letter rejects']],
      [20, { kind: 'place', name: 'Pergamum', description: 'A city in western Asia Minor, seat of the Roman governor and of a great altar.' }, ['Pergamum', 'a great altar']],
    ]) {
      state.define = JSON.stringify(answer)
      await select(page, layout.phone, at, at)
      await page.click('[data-testid="nr-selection-more"]')
      await page.locator('[data-testid="nr-more-row"][data-row="define"]').first().click()
      const there = await page.waitForFunction(parts => { const text = document.querySelector('[data-testid="nr-card"]')?.innerText ?? ''; return parts.every(part => text.includes(part)) }, parts, { timeout: 15000 }).then(() => true, () => false)
      ok(`${tag} Define H2: a ${answer.kind} is told, not only named`, there, (await cardText(page)).slice(0, 160))
      await page.waitForTimeout(500)
      await shot(page, `${layout.name}-define-${answer.kind}`)
      await closeCard(page)
    }
    ok(`${tag} Define H2: no page errors`, errors.length === 0, errors)
    await context.close()
  }

  // ── Summary from the chapter head; the card already there; a page turn ────────────────────────────────────
  {
    const { context, page, state, errors } = await open(layout, { paragraph: 0 })
    const SUMMARY_LINK = '[data-testid="nr-primer-line-summary"]'
    const link = page.locator(`${SUMMARY_LINK}:visible`).first()
    await link.click()
    if (layout.phone) await inlineWait(page, 'summary')
    else { await waitShown(page, `${tag} Summary`, SUMMARY_LINK, { passage: false }); await shot(page, `${layout.name}-summary-wait`) }
    await cardRises(page, `${tag} Summary`, layout, 'pull toward water', SUMMARY_LINK, layout.phone ? 'summary' : null, 'pull toward water')
    await shot(page, `${layout.name}-summary-card`)
    await closeCard(page)
    // W6: the same Summary again is already on this device: it opens at once and no wait is ever shown.
    const asked = state.notes
    await link.click()
    const quick = await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('pull toward water'), null, { timeout: 600 }).then(() => true, () => false)
    await page.waitForTimeout(500)
    ok(`${tag} W6: a Summary already on the device opens at once, with no wait shown and no new request`, quick && state.notes === asked && !(await page.evaluate(() => window.__waitLineSeen)), { quick, requests: state.notes - asked })
    await closeCard(page)
    // W4: a page turn while the Primer is on its way.
    await page.locator('[data-testid="nr-primer-line-primer"]:visible').first().click()
    await page.waitForTimeout(700)
    const primer = await look(page, '[data-testid="nr-primer-line-primer"]')
    ok(`${tag} W4: the Primer's wait is shown before it is called off`, layout.phone ? inline(primer, 'primer') : primer.busy === 'true')
    // On the phone the sheet lies over the page: a press beside it puts it away.
    if (layout.phone) await page.touchscreen.tap(page.viewportSize().width - 24, 90)
    else await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(400)
    await noCardComes(page, tag, layout.phone ? 'a press beside the sheet' : 'a page turn')
    ok(`${tag} Summary: no page errors`, errors.length === 0, errors)
    await context.close()
  }

  // ── A failure rises once with its notice ───────────────────────────────────────────────────────────────────
  {
    const { context, page, state, errors } = await open(layout, { fail: true })
    ok(`${tag} failure: a selection opens the bar`, await select(page, layout.phone))
    await page.click('[data-testid="nr-selection-explain"]')
    await page.waitForTimeout(900)
    const during = await look(page, '[data-testid="nr-selection-explain"]')
    if (layout.phone) ok('phone W6: a failing answer waits in the open sheet', inline(during, 'explain'), during)
    else ok(`${tag} W6: a failing answer waits like any other (no card, the control busy)`, during.cards === 0 && during.busy === 'true', { cards: during.cards, busy: during.busy })
    const there = await page.waitForSelector('[data-testid="nr-card"] [data-testid="nr-notice"]', { timeout: 30000 }).then(() => true, () => false)
    await page.waitForTimeout(1100)
    const frames = await page.evaluate(() => { const first = window.__cardFrames[0]?.t ?? 0; return window.__cardFrames.filter(frame => frame.t - first <= 1000) })
    ok(`${tag} W6: the card rises once at one height and shows the failure notice`, there && frames.length >= 20 && new Set(frames.map(frame => frame.height)).size === 1, { there, heights: [...new Set(frames.map(frame => frame.height))], text: (await cardText(page)).slice(0, 90) })
    if (layout.phone) ok('phone W6: the same sheet replaces the indicator with the notice',
      await page.evaluate(() => window.__sheets === 1 && !document.querySelector('.nr-card .nr-wait')))
    // Try again in the card that stands: its notice stays, the wait is on "Try again", then the answer comes whole.
    state.fail = false
    const noticed = await page.evaluate(() => document.querySelector('[data-testid="nr-card"]').offsetHeight)
    await page.evaluate(() => { window.__cardFrames = [] })
    await page.locator('[data-testid="nr-card"] [data-testid="nr-notice"] button').first().click()
    await page.waitForTimeout(1000)
    const retrying = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="nr-card"]'), again = card?.querySelector('[data-testid="nr-notice"] button')
      return { height: card?.offsetHeight, notice: !!card?.querySelector('[data-testid="nr-notice"]'), busy: again?.getAttribute('aria-busy') ?? null, line: !!document.querySelector('.nr-wait-u'), dots: card?.querySelectorAll('.nr-wait').length, bar: card?.querySelectorAll('[data-testid="nr-card-load"]').length }
    })
    if (layout.phone) ok('phone W6: Try again waits in the sheet with the stars, nothing on the control', !retrying.line && retrying.dots === 1, { noticed, ...retrying })
    else ok(`${tag} W6: Try again keeps the card as it stood, the wait on "Try again" (busy, the line), no bar and no dots`, retrying.height === noticed && retrying.notice && retrying.busy === 'true' && retrying.line && retrying.dots === 0 && retrying.bar === 0, { noticed, ...retrying })
    const retried = await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('nothing left for him'), null, { timeout: 15000 }).then(() => true, () => false)
    await page.waitForTimeout(900)
    const all = await page.evaluate(() => window.__cardFrames)
    const layoutHeights = [...new Set(all.map(frame => frame.height))]
    if (layout.phone) ok('phone W6: the answer then stands whole in the sheet, at an answer\'s height', retried && layoutHeights.at(-1) > noticed, { noticed, layoutHeights })
    else ok(`${tag} W6: the answer then stands whole, the card's height changing once`, retried && layoutHeights.length === 2 && layoutHeights[0] === noticed && layoutHeights[1] > noticed, { layoutHeights })
    ok(`${tag} failure: no page errors`, errors.length === 0, errors)
    await context.close()
  }
}

// ── W7: reduced motion, on the phone ─────────────────────────────────────────────────────────────────────────
if (LAYOUTS.some(layout => layout.phone)) {
  const layout = LAYOUTS.find(item => item.phone)
  const { context, page, errors } = await open(layout, { reducedMotion: 'reduce' })
  const MORE = '[data-testid="nr-selection-more"]'
  ok('reduced motion: a selection opens the bar', await select(page, true, 12, 12))
  await page.click(MORE)
  await page.locator('[data-testid="nr-more-row"][data-row="define"]').first().click()
  await page.waitForTimeout(800)
  const first = await look(page, null)
  ok('W7 reduced motion: Define waits in its sheet too, its stars still', inline(first, 'define') && first.stars === 'none', first)
  await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('wish the sailors ill'), null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1100)
  const frames = await page.evaluate(() => { const start = window.__cardFrames[0]?.t ?? 0; return window.__cardFrames.filter(frame => frame.t - start <= 1000) })
  ok('W7 reduced motion: the card appears with no rise (one place and one height in every frame)', frames.length >= 20 && new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top * 10)}`)).size === 1, [...new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top)}`))])
  await closeCard(page)
  ok('reduced motion: a new selection opens the bar', await select(page, true))
  await page.getByTestId('nr-selection-explain').tap()
  await inlineWait(page, 'explain', 'reduced')
  ok('reduced motion: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── W7: e-ink, on the phone ──────────────────────────────────────────────────────────────────────────────────
if (LAYOUTS.some(layout => layout.phone)) {
  const layout = LAYOUTS.find(item => item.phone)
  const { context, page, errors } = await open(layout, { eink: true })
  const MORE = '[data-testid="nr-selection-more"]'
  ok('e-ink: the reader is in e-ink', await page.evaluate(() => document.documentElement.getAttribute('data-eink') === 'true'))
  ok('e-ink: a selection opens the bar', await select(page, true, 12, 12))
  await page.click(MORE)
  await page.locator('[data-testid="nr-more-row"][data-row="define"]').first().click()
  await page.waitForTimeout(800)
  const first = await look(page, null)
  ok('W7 e-ink: Define waits in its sheet too, its stars still', inline(first, 'define') && first.stars === 'none', first)
  await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('wish the sailors ill'), null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1100)
  const frames = await page.evaluate(() => { const start = window.__cardFrames[0]?.t ?? 0; return window.__cardFrames.filter(frame => frame.t - start <= 1000) })
  ok('W7 e-ink: the card appears with no rise (one place and one height in every frame)', frames.length >= 20 && new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top * 10)}`)).size === 1, [...new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top)}`))])
  await closeCard(page)
  ok('e-ink: a new selection opens the bar', await select(page, true))
  await page.getByTestId('nr-selection-explain').tap()
  await inlineWait(page, 'explain', 'eink')
  ok('e-ink: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── W8: the margin reader (Scroll) opens its card at once ─────────────────────────────────────────────────────────
for (const layout of LAYOUTS.filter(item => item.margin)) {
  const { context, page, state, errors } = await open(layout, { paragraph: 2 })
  const tag = layout.name
  const EXPLAIN = '[data-testid="nr-selection-explain"]'
  const inColumn = () => page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"]'), box = card.getBoundingClientRect(), sheet = document.querySelector('.continuous-reader-paper').getBoundingClientRect(); return { column: card.classList.contains('is-column'), seen: getComputedStyle(card).visibility === 'visible', left: Math.round(box.left), sheetRight: Math.round(sheet.right), top: Math.round(box.top), bottom: Math.round(box.bottom), height: card.offsetHeight, viewport: innerHeight } })
  // The card at once with the breathing stars; then the whole answer in the same place, and only the whole answer.
  const standsAtOnce = async (what, answer, then) => {
    const look = () => page.evaluate(() => {
      const card = document.querySelector('.nr-card.is-column'), box = card?.getBoundingClientRect(), stars = card?.querySelector('.nr-ask-stars')
      return { card: !!card, top: box ? Math.round(box.top) : null, stars: !!stars && stars.getBoundingClientRect().height > 0, said: stars?.getAttribute('role') === 'status' && !!stars.getAttribute('aria-label'),
        marks: document.querySelectorAll('.nr-wait-u').length, bar: !!document.querySelector('[data-testid="nr-selection-bar"]'), text: card?.textContent ?? '' }
    })
    await page.waitForSelector('.nr-card.is-column', { timeout: 700 }).catch(() => {})
    const seen = []
    for (let i = 0; i < 4; i++) { seen.push(await look()); await page.waitForTimeout(120) }
    ok(`${tag} ${what} W8: the card stands at once, its wait inside it and nowhere else`, seen.every(s => s.card && s.stars && s.said && !s.marks && !s.bar && !s.text.includes(answer.slice(0, 8))), seen.map(({ text: _text, ...s }) => s))
    await then?.()
    ok(`${tag} ${what} W8: the whole answer comes into it`, await page.waitForFunction(text => { const card = document.querySelector('.nr-card.is-column'); return !!card && card.textContent.includes(text) && !card.querySelector('.nr-ask-stars') }, answer, { timeout: 15000 }).then(() => true, () => false))
    ok(`${tag} ${what} W8: the card has not moved`, (await look()).top === seen[0].top, [seen[0].top, (await look()).top])
  }
  ok(`${tag}: a selection opens the bar`, await select(page, false))
  await page.click(EXPLAIN)
  await standsAtOnce('Explain', 'nothing left for him', () => shot(page, 'margin-explain-wait'))
  const stands = await inColumn()
  ok(`${tag} W8: the card stands in the notes column, whole, inside the window`, stands.column && stands.seen && stands.left > stands.sheetRight && stands.height > 100 && stands.top > 56 && stands.bottom < stands.viewport, stands)
  await shot(page, 'margin-explain-card')
  // W5 in the column: the card keeps its field, the wait belongs with the question.
  state.follow = true
  await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('What does he mean by that?')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1200)
  const during = await followWait(page)
  ok(`${tag} W8, W9: the question and stars lead the column with no send ring or partial answer`, during.atTop && during.stars && during.sendBusy === 'true' && !during.ring && during.field && during.dots === 1 && !during.text.includes(FOLLOW.slice(0, 20)) && during.text.includes('What does he mean by that?'), { ...during, text: undefined })
  await shot(page, 'margin-follow-stars')
  ok(`${tag} W8: the follow-up's answer is added whole`, await page.waitForFunction(text => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes(text), FOLLOW.slice(-30), { timeout: 15000 }).then(() => true, () => false))
  state.follow = false
  await closeCard(page)
  // Summary from the chapter head, in the column.
  await page.evaluate(() => document.querySelector('.continuous-reader')?.scrollTo(0, 0))
  await page.waitForTimeout(700)
  const SUMMARY_LINK = '[data-testid="nr-primer-line-summary"]'
  await page.locator(`${SUMMARY_LINK}:visible`).first().click()
  await standsAtOnce('Summary', 'pull toward water')
  await closeCard(page)
  // The slim field gives way to the column immediately on Enter.
  ok(`${tag}: a second selection opens the bar`, await select(page, false, 30, 34))
  await page.keyboard.type('why so')
  await page.waitForSelector('[data-testid="nr-slim-ask"]', { timeout: 5000 }).catch(() => {})
  await page.keyboard.press('Enter')
  const waiting = page.locator('.nr-card.is-column .nr-ask-stars')
  ok(`${tag} W9: Enter opens the margin card before the response, replacing the slim field`,
    await waiting.waitFor({ timeout: 1500 }).then(() => true, () => false)
      && !await page.locator('[data-testid="nr-slim-ask"]').count()
      && await page.locator('.nr-card.is-column .nr-card-question').innerText() === 'why so')
  await shot(page, 'margin-ask-stars')
  ok(`${tag} W9: the answered Ask card then stands in the column and the ring is gone`, await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"][data-kind="ask"]')?.textContent ?? '').includes('nothing left for him') && !document.querySelector('.nr-wait-u'), null, { timeout: 15000 }).then(() => true, () => false))
  ok(`${tag}: no page errors`, errors.length === 0, errors)
  await context.close()
}
// W9 with reduced motion: the stars are still.
for (const layout of LAYOUTS.filter(item => item.margin)) {
  const { context, page, errors } = await open(layout, { paragraph: 2, reducedMotion: 'reduce' })
  ok('reduced motion (margin reader): a selection opens the bar', await select(page, false))
  await page.keyboard.type('why so')
  await page.waitForSelector('[data-testid="nr-slim-ask"]', { timeout: 5000 }).catch(() => {})
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  const still = await page.locator('.nr-ask-stars .nr-stars').evaluate(el => [el.children.length, ...[...el.children].map(star => getComputedStyle(star).animationName)])
  ok('W9 reduced motion: the stars stay still', still[0] === 3 && still.slice(1).every(name => name === 'none'), still)
  ok('reduced motion (margin reader): no page errors', errors.length === 0, errors)
  await context.close()
}

// W10: an answer longer than the room the phone's sheet kept.
const LONG = ['In this book', 'How it is built', 'Watch for'].map(title => ({ title, text: `${SUMMARY} ${SUMMARY}` }))
for (const layout of LAYOUTS.filter(item => item.phone)) for (const mode of [{}, { reducedMotion: 'reduce' }, { eink: true }]) for (const kind of mode.eink ? ['primer'] : ['primer', 'summary']) {
  const still = !!(mode.reducedMotion || mode.eink), tag = `phone long ${kind}${mode.eink ? ' (e-ink)' : still ? ' (reduced motion)' : ''}`
  const { context, page, state, errors } = await open(layout, { paragraph: 0, ...mode })
  state.beats = LONG
  await page.locator(`[data-testid="nr-primer-line-${kind}"]:visible`).first().tap()
  await page.locator('.nr-card.is-sheet .nr-ask-stars').waitFor()
  await page.waitForTimeout(900)
  await page.evaluate(() => {
    window.__grow = []
    const look = () => {
      const card = document.querySelector('.nr-card.is-sheet'), answer = card?.querySelector('.nr-card-answer')
      if (card) window.__grow.push({ t: performance.now(), head: card.querySelector('.nr-card-head').getBoundingClientRect().top, field: card.querySelector('.nr-ask').getBoundingClientRect().bottom, ink: answer ? Number(getComputedStyle(answer).opacity) : null })
      if (window.__grow.length < 600) requestAnimationFrame(look)
    }
    look()
  })
  await page.locator('.nr-card.is-sheet .nr-card-answer').waitFor({ timeout: 15000 })
  await page.waitForTimeout(1000)
  const frames = await page.evaluate(() => window.__grow)
  const at = frames.findIndex(frame => frame.ink !== null), before = frames[at - 1], after = frames.slice(at), last = after.at(-1), grown = before.head - last.head
  ok(`${tag} W10: the answer needs a taller sheet`, grown > 60, grown)
  if (still) ok(`${tag} W10: it stands grown at once, its text whole`, after.every(frame => Math.abs(frame.head - last.head) < .5 && frame.ink === 1))
  else {
    const early = after.filter(frame => frame.t - after[0].t < 40), ended = after.find(frame => Math.abs(frame.head - last.head) < .5)
    ok(`${tag} W10: the heading glides up once, less than a fifth of the way in the first 40 ms`, early.every(frame => before.head - frame.head < grown / 5) && after.every((frame, i) => !i || frame.head <= after[i - 1].head + .01) && ended.t - after[0].t > 250, { early: early.map(frame => Math.round(before.head - frame.head)), of: Math.round(grown), ms: Math.round(ended.t - after[0].t) })
    ok(`${tag} W10: the field stays where it was`, after.every(frame => Math.abs(frame.field - before.field) < 1), [...new Set(after.map(frame => Math.round(frame.field - before.field)))])
    ok(`${tag} W10: the text fades in`, after[0].ink < .1 && last.ink === 1 && after.some(frame => frame.ink > .2 && frame.ink < .8), after.slice(0, 5).map(frame => frame.ink))
  }
  ok(`${tag}: no page errors`, errors.length === 0, errors)
  await shot(page, `phone-long-${kind}${still ? '-still' : ''}`)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`)
process.exit(failed ? 1 : 0)
