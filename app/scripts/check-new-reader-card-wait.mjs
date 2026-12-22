#!/usr/bin/env node
/**
 * Wait, then rise (owner ruling, Anders, 18 Dec 2026: "not a fan of the load icon at the bottom of cards and then the
 * cards springing up"; he picked the mock's option B for "all AI cards everywhere (phone, two page spread) - but not
 * margin reader/scroll"). On the phone (390 × 844, touch) and on the spread (1440 × 900), with every AI answer held
 * back 2.5 s:
 *
 *   W1  while the answer is on its way no card stands (no card element, no loading bar, no scrim; the holder that
 *       keeps the request is unseen), the selection's bar stays, and the wait shows on what was pressed: aria-busy and
 *       a 1px ink trace around it, the selected passage breathing, a polite live region saying so
 *   W2  the card then appears once, whole: sampled every frame for 1 s from its first frame it has one height (and on
 *       the spread one place); the phone's sheet moves by transform alone to its resting place
 *   W3  the marks go, the bar goes, the live region says the answer is ready
 *   W4  calling it off: the waiting control pressed again, Escape, a press elsewhere, a page turn; no card comes after
 *   W5  a follow-up in a card that stands: the card keeps its height (phone), the wait is on the send control, no dots
 *       and no partial answer in the card, the answer is added whole
 *   W6  a failure rises once with its notice; a card that is already there opens at once with no wait shown
 *   W7  reduced motion and e-ink: the line is drawn whole and still, the passage steady, the card appears with no rise
 *   W8  the margin reader (Scroll) waits the same way (owner feedback, Anders, 18 Dec 2026, over the exception he made
 *       that morning: "don't like the scroll loading horizontal bar in the margin, but I guess we could do the same
 *       type of loading on the explain itself as we decided for mobile?"): no card and no loading bar in the notes
 *       column while the answer is on its way, the wait on what was pressed, then the card once, whole, in the column
 *   W9  a question sent from a field waits as a thin ring turning around its send arrow (owner feedback 18 Dec 2026:
 *       "a loading sequence for ask where you just start typing, whilst thinking, maybe a ring around ask?"): the slim
 *       type-to-ask field and a card's follow-up field alike; whole and still with reduced motion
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
      const text = state.follow ? FOLLOW : body.companion?.intent === 'define' ? DEFINE : ANSWER
      const half = Math.ceil(text.length / 2)
      return route.fulfill({ status: 200, contentType: 'text/event-stream', body: `${sse(text.slice(0, half))}${sse(text.slice(half))}data: {"type":"message_stop"}\n\n` })
    }
    if (url.pathname === '/api/lab-chapter-notes') {
      state.notes += 1
      await wait(DELAY)
      return route.fulfill({ status: 200, json: { beats: [{ title: 'What happens', text: SUMMARY }] } })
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
    window.__waitLineSeen = false
    const watch = () => {
      const card = document.querySelector('[data-testid="nr-card"]')
      if (document.querySelector('.nr-wait-u')) window.__waitLineSeen = true
      if (card && window.__cardFrames.length < 400) {
        const box = card.getBoundingClientRect()
        window.__cardFrames.push({ t: performance.now(), height: card.offsetHeight, boxHeight: box.height, top: box.top, left: box.left, layoutTop: card.offsetTop, transform: getComputedStyle(card).transform })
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
    waitDots: [...document.querySelectorAll('.nr-card .nr-wait, .nr-card .lab-pcard-wait')].filter(visible).length,
  }
}, control ?? null)

const cardText = page => page.evaluate(() => document.querySelector('[data-testid="nr-card"]')?.textContent ?? '')
const shot = async (page, name) => { if (OUT) await page.screenshot({ path: path.join(OUT, `${name}.png`) }) }

/** W1: the wait, read three times through it. */
async function waitShown(page, tag, control, { passage }) {
  const reads = []
  for (const at of [350, 1100, 1900]) {
    await page.waitForTimeout(at - (reads.length ? [350, 1100][reads.length - 1] : 0))
    reads.push(await look(page, control))
  }
  if (tag.startsWith('phone') && control.includes('nr-selection-explain')) {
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

/** W2, W3: the card's frames for 1 s from its first, and what is left of the wait. */
async function cardRises(page, tag, layout, text, control) {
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
  ok(`${tag} W3: the marks are gone, the bar is gone and the live region says the answer is ready`, after.busy !== 'true' && !after.line && !after.bar && after.live === 'The answer is ready' && after.loadBars === 0 && after.strokeAnimation !== 'nr-wait-breathe', { busy: after.busy, line: after.line, bar: after.bar, live: after.live })
  return frames
}

const closeCard = async page => {
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="nr-card"]', { state: 'detached', timeout: 5000 }).catch(() => {})
  await page.evaluate(() => { window.__cardFrames = []; window.__waitLineSeen = false })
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
    await waitShown(page, `${tag} Explain`, EXPLAIN, { passage: true })
    await shot(page, `${layout.name}-explain-wait`)
    await cardRises(page, `${tag} Explain`, layout, 'nothing left for him', EXPLAIN)
    await shot(page, `${layout.name}-explain-card`)

    // W5: a follow-up in the card that stands.
    const before = await page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"]'); return { height: card.offsetHeight, top: card.getBoundingClientRect().top } })
    const field = await page.locator('[data-testid="nr-card-input"]').first().evaluate(el => {
      const css = getComputedStyle(el)
      return [css.borderTopWidth, css.borderRightWidth, css.borderBottomWidth, css.borderLeftWidth, css.borderRadius, css.backgroundColor]
    })
    ok(`${tag} W5: follow-up has only a single rule on the paper`, field.join('|') === '0px|0px|1px|0px|0px|rgba(0, 0, 0, 0)', field)
    state.follow = true
    await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('What does he mean by that?')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1200)
    const during = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="nr-card"]')
      const send = card?.querySelector('[data-testid="nr-card-input-button"][data-button="send"]')
      const own = send?.querySelector('.nr-wait-u')
      const visible = el => { const style = getComputedStyle(el), box = el.getBoundingClientRect(); return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0 }
      const ownBox = own?.getBoundingClientRect(), sendBox = send?.getBoundingClientRect()
      return { height: card?.offsetHeight, top: card?.getBoundingClientRect().top, sendBusy: send?.getAttribute('aria-busy'), line: own ? getComputedStyle(own).animationName : null,
        ring: !!own && getComputedStyle(own).borderTopLeftRadius === '50%' && getComputedStyle(own).borderTopWidth === '1px' && !!ownBox && !!sendBox && Math.abs(ownBox.width - ownBox.height) < 4 && Math.abs((ownBox.left + ownBox.right) / 2 - (sendBox.left + sendBox.right) / 2) < 1.5 && Math.abs((ownBox.top + ownBox.bottom) / 2 - (sendBox.top + sendBox.bottom) / 2) < 1.5,
        dots: [...(card?.querySelectorAll('.nr-wait') ?? [])].filter(visible).length, text: card?.textContent ?? '', field: !!card?.querySelector('[data-testid="nr-card-input"]') }
    })
    ok(`${tag} W5, W9: a follow-up on its way shows on the send control (busy, a thin ring turning around the arrow); the field stays`, during.sendBusy === 'true' && during.line === 'nr-wait-turn' && during.ring && during.field, { sendBusy: during.sendBusy, line: during.line, ring: during.ring, field: during.field })
    ok(`${tag} W5: no dots and no part of the answer in the card meanwhile; the question is shown`, during.dots === 0 && !during.text.includes(FOLLOW.slice(0, 20)) && during.text.includes('What does he mean by that?'), { dots: during.dots })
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
    ok(`${tag} Explain: no page errors`, errors.length === 0, errors)
    await context.close()
  }

  // ── Define on a word, and calling an answer off ────────────────────────────────────────────────────────────
  {
    const { context, page, errors } = await open(layout)
    const MORE = '[data-testid="nr-selection-more"]', EXPLAIN = '[data-testid="nr-selection-explain"]'
    ok(`${tag} Define: a one-word selection opens the bar`, await select(page, layout.phone, 12, 12))
    await page.click(MORE)
    await page.locator('[data-testid="nr-more-row"][data-row="define"]').first().click()
    await waitShown(page, `${tag} Define`, MORE, { passage: true })
    await shot(page, `${layout.name}-define-wait`)
    await cardRises(page, `${tag} Define`, layout, 'wish the sailors ill', MORE)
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
        return { cards: document.querySelectorAll('[data-testid="nr-card"]').length, bar: !!document.querySelector('[data-testid="nr-selection-bar"]'),
          box: box?.toJSON(), animation: trace && getComputedStyle(trace).animationName, single: line?.querySelectorAll('svg *').length === 1,
          live: document.querySelector('[data-testid="nr-wait-live"]')?.textContent }
      })
      ok(`${tag} Define W1: a single moving stroke encloses the word, with no card or bar`, pressed.cards === 0 && !pressed.bar && pressed.single &&
        pressed.animation === 'nr-ink-trace' && Math.abs(pressed.box.left - word.left + 2) <= 1 && Math.abs(pressed.box.right - word.right - 2) <= 1 &&
        Math.abs(pressed.box.top - word.top) <= 2 && Math.abs(pressed.box.bottom - word.bottom) <= 2 && pressed.live === 'Preparing the answer', { word, ...pressed })
      await cardRises(page, `${tag} Define (a pressed word)`, layout, 'wish the sailors ill', null)
      await closeCard(page)
    }

    // W4: the waiting control pressed again. The bar stays; the selection is the reader's still. Each calling off is
    // on words of its own: an answer asked for once is kept a while and would open at once the second time (W6).
    ok(`${tag} cancel: a selection opens the bar`, await select(page, layout.phone, 2, 6))
    await page.click(EXPLAIN)
    await page.waitForTimeout(700)
    ok(`${tag} W4: the wait is shown before it is called off`, (await look(page, EXPLAIN)).busy === 'true')
    await page.click(EXPLAIN)
    await page.waitForTimeout(150)
    ok(`${tag} W4: pressed again, the control rests and the bar is still there`, await page.evaluate(sel => document.querySelector(sel)?.getAttribute('aria-busy') !== 'true' && !!document.querySelector('[data-testid="nr-selection-bar"]'), EXPLAIN))
    await noCardComes(page, tag, 'the waiting control pressed again')
    // Escape.
    if (await page.locator('[data-testid="nr-selection-bar"]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
    ok(`${tag} cancel: a second selection opens the bar`, await select(page, layout.phone, 16, 21))
    await page.click(EXPLAIN)
    await page.waitForTimeout(700)
    ok(`${tag} W4: the wait is shown before Escape`, (await look(page, EXPLAIN)).busy === 'true')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    await noCardComes(page, tag, 'Escape')
    // A press elsewhere.
    if (await page.locator('[data-testid="nr-selection-bar"]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
    ok(`${tag} cancel: a third selection opens the bar`, await select(page, layout.phone, 24, 29))
    await page.click(EXPLAIN)
    await page.waitForTimeout(700)
    ok(`${tag} W4: the wait is shown before the press elsewhere`, (await look(page, EXPLAIN)).busy === 'true')
    const viewport = page.viewportSize()
    if (layout.phone) await page.touchscreen.tap(viewport.width / 2, viewport.height - 190)
    else await page.mouse.click(viewport.width / 2 + 220, viewport.height - 190)
    await page.waitForTimeout(150)
    await noCardComes(page, tag, 'a press elsewhere')
    ok(`${tag} cancel: no page errors`, errors.length === 0, errors)
    await context.close()
  }

  // ── Summary from the chapter head; the card already there; a page turn ────────────────────────────────────
  {
    const { context, page, state, errors } = await open(layout, { paragraph: 0 })
    const SUMMARY_LINK = '[data-testid="nr-primer-line-summary"]'
    const link = page.locator(`${SUMMARY_LINK}:visible`).first()
    await link.click()
    await waitShown(page, `${tag} Summary`, SUMMARY_LINK, { passage: false })
    await shot(page, `${layout.name}-summary-wait`)
    await cardRises(page, `${tag} Summary`, layout, 'pull toward water', SUMMARY_LINK)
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
    ok(`${tag} W4: the Primer's wait is shown before the page turns`, (await look(page, '[data-testid="nr-primer-line-primer"]')).busy === 'true')
    if (layout.phone) { const viewport = page.viewportSize(); await page.touchscreen.tap(viewport.width - 24, viewport.height / 2); await page.waitForTimeout(250); if ((await look(page, null)).line) await page.keyboard.press('ArrowRight') }
    else await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(400)
    await noCardComes(page, tag, 'a page turn')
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
    ok(`${tag} W6: a failing answer waits like any other (no card, the control busy)`, during.cards === 0 && during.busy === 'true', { cards: during.cards, busy: during.busy })
    const there = await page.waitForSelector('[data-testid="nr-card"] [data-testid="nr-notice"]', { timeout: 30000 }).then(() => true, () => false)
    await page.waitForTimeout(1100)
    const frames = await page.evaluate(() => { const first = window.__cardFrames[0]?.t ?? 0; return window.__cardFrames.filter(frame => frame.t - first <= 1000) })
    ok(`${tag} W6: the failure's card rises once with its notice, at one height`, there && frames.length >= 20 && new Set(frames.map(frame => frame.height)).size === 1, { there, heights: [...new Set(frames.map(frame => frame.height))], text: (await cardText(page)).slice(0, 90) })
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
    ok(`${tag} W6: Try again keeps the card as it stood, the wait on "Try again" (busy, the line), no bar and no dots`, retrying.height === noticed && retrying.notice && retrying.busy === 'true' && retrying.line && retrying.dots === 0 && retrying.bar === 0, { noticed, ...retrying })
    const retried = await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('nothing left for him'), null, { timeout: 15000 }).then(() => true, () => false)
    await page.waitForTimeout(900)
    const all = await page.evaluate(() => window.__cardFrames)
    const layoutHeights = [...new Set(all.map(frame => frame.height))]
    // The answer's height is taken in one frame; on the phone the sheet then moves into it by transform alone.
    ok(`${tag} W6: the answer then stands whole, the card's height changing once`, retried && layoutHeights.length === 2 && layoutHeights[0] === noticed && layoutHeights[1] > noticed, { layoutHeights })
    if (layout.phone) {
      const grown = all.filter(frame => frame.height === layoutHeights[1])
      ok(`${tag} W6: the sheet rises into its answer's height by transform alone (its visible top never jumps up)`, grown.length > 3 && grown[0].top > grown[grown.length - 1].top + 20 && grown.every((frame, i) => i === 0 || frame.top <= grown[i - 1].top + .01) && Math.abs(grown[0].top - (page.viewportSize().height - noticed)) < 2, { firstTop: grown[0]?.top, lastTop: grown[grown.length - 1]?.top, was: page.viewportSize().height - noticed })
    }
    ok(`${tag} failure: no page errors`, errors.length === 0, errors)
    await context.close()
  }
}

// ── W7: reduced motion, on the phone ─────────────────────────────────────────────────────────────────────────
if (LAYOUTS.some(layout => layout.phone)) {
  const layout = LAYOUTS.find(item => item.phone)
  const { context, page, errors } = await open(layout, { reducedMotion: 'reduce' })
  const EXPLAIN = '[data-testid="nr-selection-explain"]'
  ok('reduced motion: a selection opens the bar', await select(page, true))
  await page.click(EXPLAIN)
  await page.waitForTimeout(800)
  const first = await look(page, EXPLAIN)
  await page.waitForTimeout(500)
  const second = await look(page, EXPLAIN)
  ok('W7 reduced motion: the line is drawn whole and still under the control, the passage steady, no card', first.cards === 0 && first.busy === 'true' && !!first.line && first.line.animation === 'none' && first.line.transform === 'none' && first.line.width > 8 && second.line?.transform === 'none' && first.strokeAnimation === 'none' && first.lineUnderControl, { line: first.line, stroke: first.strokeAnimation })
  await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('nothing left for him'), null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1100)
  const frames = await page.evaluate(() => { const start = window.__cardFrames[0]?.t ?? 0; return window.__cardFrames.filter(frame => frame.t - start <= 1000) })
  ok('W7 reduced motion: the card appears with no rise (one place and one height in every frame)', frames.length >= 20 && new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top * 10)}`)).size === 1, [...new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top)}`))])
  ok('reduced motion: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── W7: e-ink, on the phone ──────────────────────────────────────────────────────────────────────────────────
if (LAYOUTS.some(layout => layout.phone)) {
  const layout = LAYOUTS.find(item => item.phone)
  const { context, page, errors } = await open(layout, { eink: true })
  const EXPLAIN = '[data-testid="nr-selection-explain"]'
  ok('e-ink: the reader is in e-ink', await page.evaluate(() => document.documentElement.getAttribute('data-eink') === 'true'))
  ok('e-ink: a selection opens the bar', await select(page, true))
  await page.click(EXPLAIN)
  await page.waitForTimeout(800)
  const first = await look(page, EXPLAIN)
  await page.waitForTimeout(500)
  const second = await look(page, EXPLAIN)
  ok('W7 e-ink: the line is drawn whole and still under the control, nothing breathes, no card', first.cards === 0 && first.busy === 'true' && !!first.line && first.line.animation === 'none' && first.line.transform === 'none' && first.line.width > 8 && second.line?.transform === 'none' && first.strokeAnimation !== 'nr-wait-breathe' && first.lineUnderControl, { line: first.line, stroke: first.strokeAnimation })
  await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes('nothing left for him'), null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(1100)
  const frames = await page.evaluate(() => { const start = window.__cardFrames[0]?.t ?? 0; return window.__cardFrames.filter(frame => frame.t - start <= 1000) })
  ok('W7 e-ink: the card appears with no rise (one place and one height in every frame)', frames.length >= 20 && new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top * 10)}`)).size === 1, [...new Set(frames.map(frame => `${frame.height}:${Math.round(frame.top)}`))])
  ok('e-ink: no page errors', errors.length === 0, errors)
  await context.close()
}

// ── W8: the margin reader (Scroll) waits the same way ─────────────────────────────────────────────────────────
for (const layout of LAYOUTS.filter(item => item.margin)) {
  const { context, page, state, errors } = await open(layout, { paragraph: 2 })
  const tag = layout.name
  const EXPLAIN = '[data-testid="nr-selection-explain"]'
  const inColumn = () => page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"]'), box = card.getBoundingClientRect(), sheet = document.querySelector('.continuous-reader-paper').getBoundingClientRect(); return { column: card.classList.contains('is-column'), seen: getComputedStyle(card).visibility === 'visible', left: Math.round(box.left), sheetRight: Math.round(sheet.right), top: Math.round(box.top), bottom: Math.round(box.bottom), height: card.offsetHeight, viewport: innerHeight } })
  ok(`${tag}: a selection opens the bar`, await select(page, false))
  await page.click(EXPLAIN)
  await waitShown(page, `${tag} Explain W8`, EXPLAIN, { passage: true })
  await shot(page, 'margin-explain-wait')
  await cardRises(page, `${tag} Explain W8`, layout, 'nothing left for him', EXPLAIN)
  const stands = await inColumn()
  ok(`${tag} W8: the card stands in the notes column, whole, inside the window`, stands.column && stands.seen && stands.left > stands.sheetRight && stands.height > 100 && stands.top > 56 && stands.bottom < stands.viewport, stands)
  await shot(page, 'margin-explain-card')
  // W5 in the column: a follow-up keeps the card and its field; the ring turns around the send arrow.
  state.follow = true
  await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('What does he mean by that?')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1200)
  const during = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="nr-card"]'), send = card?.querySelector('[data-testid="nr-card-input-button"][data-button="send"]'), own = send?.querySelector('.nr-wait-u')
    const visible = el => { const style = getComputedStyle(el), box = el.getBoundingClientRect(); return style.visibility !== 'hidden' && style.display !== 'none' && box.width > 0 && box.height > 0 }
    return { sendBusy: send?.getAttribute('aria-busy'), line: own ? getComputedStyle(own).animationName : null, field: !!card?.querySelector('[data-testid="nr-card-input"]'), dots: [...(card?.querySelectorAll('.nr-wait') ?? [])].filter(visible).length, text: card?.textContent ?? '' }
  })
  ok(`${tag} W8, W9: a follow-up in the column keeps the field, the ring turning around its send arrow, no dots and no partial answer`, during.sendBusy === 'true' && during.line === 'nr-wait-turn' && during.field && during.dots === 0 && !during.text.includes(FOLLOW.slice(0, 20)) && during.text.includes('What does he mean by that?'), { ...during, text: undefined })
  await shot(page, 'margin-follow-ring')
  ok(`${tag} W8: the follow-up's answer is added whole`, await page.waitForFunction(text => (document.querySelector('[data-testid="nr-card"]')?.textContent ?? '').includes(text), FOLLOW.slice(-30), { timeout: 15000 }).then(() => true, () => false))
  state.follow = false
  await closeCard(page)
  // Summary from the chapter head, in the column.
  await page.evaluate(() => document.querySelector('.continuous-reader')?.scrollTo(0, 0))
  await page.waitForTimeout(700)
  const SUMMARY_LINK = '[data-testid="nr-primer-line-summary"]'
  await page.locator(`${SUMMARY_LINK}:visible`).first().click()
  await waitShown(page, `${tag} Summary W8`, SUMMARY_LINK, { passage: false })
  await cardRises(page, `${tag} Summary W8`, layout, 'pull toward water', SUMMARY_LINK)
  await closeCard(page)
  // W9: type-to-ask's slim field: sent, the ring turns around its send arrow until the answered card stands.
  ok(`${tag}: a second selection opens the bar`, await select(page, false, 30, 34))
  await page.keyboard.type('why so')
  await page.waitForSelector('[data-testid="nr-slim-ask"]', { timeout: 5000 }).catch(() => {})
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  const slim = await page.evaluate(() => {
    const send = document.querySelector('[data-testid="nr-slim-ask"] [data-button="send"]'), ring = document.querySelector('.nr-wait-u.is-ring')
    const a = send?.getBoundingClientRect(), b = ring?.getBoundingClientRect()
    return { slim: !!send, busy: send?.getAttribute('aria-busy') ?? null, ring: !!ring, animation: ring ? getComputedStyle(ring).animationName : null, round: ring ? getComputedStyle(ring).borderTopLeftRadius : null,
      around: !!a && !!b && Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2) < 1.5 && Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 1.5 && ring.offsetWidth >= a.width && ring.offsetWidth <= a.width + 6,
      cards: document.querySelectorAll('[data-testid="nr-card"]').length, live: document.querySelector('[data-testid="nr-wait-live"]')?.textContent }
  })
  ok(`${tag} W9: type-to-ask waits as a thin ring turning around its send arrow, the slim field staying, no card yet`, slim.slim && slim.busy === 'true' && slim.ring && slim.animation === 'nr-wait-turn' && slim.round === '50%' && slim.around && slim.cards === 0 && slim.live === 'Preparing the answer', slim)
  await shot(page, 'margin-slim-ask-ring')
  ok(`${tag} W9: the answered Ask card then stands in the column and the ring is gone`, await page.waitForFunction(() => (document.querySelector('[data-testid="nr-card"][data-kind="ask"]')?.textContent ?? '').includes('nothing left for him') && !document.querySelector('.nr-wait-u'), null, { timeout: 15000 }).then(() => true, () => false))
  ok(`${tag}: no page errors`, errors.length === 0, errors)
  await context.close()
}
// W9 with reduced motion: the ring is whole and still.
for (const layout of LAYOUTS.filter(item => item.margin)) {
  const { context, page, errors } = await open(layout, { paragraph: 2, reducedMotion: 'reduce' })
  ok('reduced motion (margin reader): a selection opens the bar', await select(page, false))
  await page.keyboard.type('why so')
  await page.waitForSelector('[data-testid="nr-slim-ask"]', { timeout: 5000 }).catch(() => {})
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  const still = await page.evaluate(() => { const ring = document.querySelector('.nr-wait-u.is-ring'), style = ring ? getComputedStyle(ring) : null; return style ? { animation: style.animationName, top: style.borderTopColor, left: style.borderLeftColor, bottom: style.borderBottomColor } : null })
  ok('W9 reduced motion: the ring is drawn whole and does not turn', !!still && still.animation === 'none' && still.top === still.left && still.top === still.bottom && !/, 0\)$/.test(still.top), still)
  ok('reduced motion (margin reader): no page errors', errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`)
process.exit(failed ? 1 : 0)
