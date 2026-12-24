#!/usr/bin/env node
/**
 * A follow-up asked in a chapter's Primer or Summary card shows the reader's question and then the answer in that
 * card (production bug, Anders 16 Dec 2026: "asking a follow-up on a primer does nothing just clears the text field").
 * The follow-up joined the chat under no conversation while the card drew only its own conversation's turns, so the
 * question went out (a paid request) and neither it nor its answer ever showed.
 *
 * With the switch on, on the spread, in the margin reader and on the phone, for the chapter head's primer and summary,
 * and for the whole book's primer from the phone's title page:
 *   1. the card opens on what it shows (the stubbed chapter-notes route's beats; the book's authored introduction);
 *   2. a typed follow-up sends exactly one chat request, asking the question about chapter 1 with the card's text as
 *      what the reader was shown (the Primer context);
 *   3. the question and the canned streamed answer appear in the card, and the field is cleared;
 *   4. a second follow-up carries the first question and answer, and shows under it.
 * Built dist served on 127.0.0.1; every /api/ route stubbed (no AI call leaves the machine); service workers blocked.
 *
 *   node scripts/check-new-reader-primer-followup.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI routes itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const BEATS = {
  primer: [{ title: 'Setting', text: 'Manhattan wharves, a restless narrator.' }, { title: 'Watch for', text: 'Why water draws everyone.' }],
  summary: [{ title: 'What happens', text: 'Ishmael explains why he goes to sea.' }],
}
const QUESTION = 'Why does Ishmael call it the watery part?'
const ANSWER = 'Because he means the oceans, which cover most of the world.'
const QUESTION_2 = 'And why does he go as a sailor?'
const ANSWER_2 = 'He has no money, and a sailor is paid to go.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`
const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page' },
  { name: 'margin reader', query: 'layout=desktop&view=margin' },
  { name: 'phone', query: 'layout=phone', phone: true },
]
// Each case: where it opens, how to open it, the card it opens, and what that card shows before any follow-up.
const chapterCard = kind => ({
  kind, label: kind,
  open: async page => {
    const link = page.locator(`[data-testid="nr-primer-line-${kind}"]:visible`).first()
    if (!await link.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false)) return false
    await link.click()
    return true
  },
  card: `[data-testid="nr-card"][data-kind="${kind}"]`,
  input: '[data-testid="nr-card-input"]',
  shows: BEATS[kind][0].text,
})
// The whole book's Primer from the phone's title page (Anders: "and the book-level and title-page Primer").
const bookPrimer = {
  kind: 'primer', label: 'book primer (title page)',
  open: async page => {
    const line = page.locator('[data-testid="nr-whole-book-line"]:visible [data-testid="nr-primer-line-primer"]')
    for (let turn = 0; turn < 12 && !await line.count(); turn++) { await page.mouse.click(30, 450); await page.waitForTimeout(1200) }
    if (!await line.count()) return false
    await line.first().click()
    return true
  },
  card: '[data-testid="nr-card"][data-kind="primer"]:has([data-testid="lab-book-primer-body"])',
  input: '[data-testid="nr-card-input"]',
  shows: 'Ishmael',
}
// Catch me up from the t menu: the same card family, the same follow-up (its text depends on the place, so only the
// question and its answer are asserted).
const catchUp = {
  kind: 'catch-up', label: 'catch me up',
  open: async page => {
    await page.click('[data-testid="nr-header-t"]', { timeout: 15000 }).catch(() => {})
    const row = page.locator('[data-testid="nr-menu-row"][data-row="catch-me-up"]')
    if (!await row.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) return false
    await row.click()
    return true
  },
  card: '[data-testid="nr-card"][data-kind="catch-up"]',
  input: '[data-testid="nr-card-input"]',
  shows: null,
}
const CASES = [
  ...LAYOUTS.flatMap(layout => ['primer', 'summary'].map(kind => ({ layout, ...chapterCard(kind) }))),
  { layout: LAYOUTS[2], ...bookPrimer },
  ...LAYOUTS.map(layout => ({ layout, ...catchUp })),
]
const within = (page, selector, text) => page.evaluate(({ selector, text }) => [...document.querySelectorAll(selector)].some(el => el.textContent.includes(text)), { selector, text })
const waitWithin = (page, selector, text) => page.waitForFunction(({ selector, text }) => [...document.querySelectorAll(selector)].some(el => el.textContent.includes(text)), { selector, text }, { timeout: 10000 }).then(() => true, () => false)

// A chapter link and the facing title page's whole-book link share their visible name.
// Hold the lazy card module until after the tap, then check both the request scope and the surface.
const assets = path.join(dist, 'assets')
const cardChunk = readdirSync(assets).find(name => name.endsWith('.js') && readFileSync(path.join(assets, name), 'utf8').includes('"data-testid":"nr-card-quote"'))
for (const cold of [true, false]) {
  const tag = `Frankenstein Letter 1, Modern English, ${cold ? 'cold card module' : 'from Compare'}`
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('frankenstein', 1, 0, 0, cold ? 'modern-en' : 'original-en') } })
  let release
  const blocked = new Promise(resolve => { release = resolve })
  let held = false
  if (cold && cardChunk) await context.route(`${origin}/assets/${cardChunk}`, async route => {
    held = true
    await blocked
    await route.continue()
  })
  const requests = []
  await context.route('**/api/lab-chapter-notes*', route => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({ json: { beats: BEATS.primer } })
  })
  const page = await context.newPage()
  try {
    await page.goto(`${origin}/reader?layout=desktop&view=${cold ? 'two-page' : 'compare'}&sharedReader=1&newReader=1&opening=2`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    if (!cold) {
      await page.mouse.move(1100, 18)
      await page.getByTestId('nr-header-edition').click()
      if (await page.getByTestId('nr-edition-left').inputValue() !== 'modern-en') {
        await page.getByTestId('nr-edition-left').selectOption('modern-en')
        await page.waitForTimeout(1500)
        if (!await page.getByTestId('nr-edition-one').count()) await page.getByTestId('nr-header-edition').click()
      }
      await page.getByTestId('nr-edition-one').click()
      await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.nrLayout === 'spread')
    }
    await page.locator('[data-testid="nr-chapter-head"][data-chapter="1"] [data-testid="nr-primer-line-primer"]:visible').first().click()
    const legacy = page.locator('[data-testid="lab-book-primer-body"], [data-testid="lab-chapter-notes"]')
    if (cold) {
      await page.waitForTimeout(300)
      ok(`${tag}: no legacy sheet or premature request`, held && !await legacy.count() && !requests.length, { held, requests })
    }
    release()
    const shown = await waitWithin(page, '[data-testid="nr-card"][data-kind="primer"]', BEATS.primer[0].text)
    const request = requests[0]
    ok(`${tag}: only the chapter card opens, once`, shown && !await legacy.count() && requests.length === 1 &&
      request.bookId === 'frankenstein' && request.editionKey === 'modern-en' && request.chapterNumber === 1 &&
      request.kind === 'primer' && !request.scope, requests)
  } finally { release(); await context.close() }
}

for (const item of CASES) {
  const { layout } = item
  const tag = `${layout.name} ${item.label}`
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: handoffAt('moby-dick', 1, 0) } })
  const chats = []
  await context.route(/\/api\/lab-chapter-notes(?:\?|$)/, route => {
    let body = null
    try { body = route.request().postDataJSON() } catch {}
    return route.fulfill({ status: 200, json: { beats: BEATS[body?.kind === 'primer' ? 'primer' : 'summary'] } })
  })
  let answer = ANSWER
  await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, route => {
    if (route.request().method() !== 'POST') return route.fulfill({ status: 404, body: '' })
    let body = null
    try { body = route.request().postDataJSON() } catch {}
    chats.push({ url: new URL(route.request().url()).pathname, body })
    return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(answer) })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  // Screenshots for review (PRIMER_FOLLOWUP_SHOTS=<dir>): desktop at device scale 2, the phone at 3.
  if (process.env.PRIMER_FOLLOWUP_SHOTS) await (await context.newCDPSession(page)).send('Emulation.setDeviceMetricsOverride', {
    ...(layout.phone ? { width: 390, height: 844, mobile: true, deviceScaleFactor: 3 } : { width: 1440, height: 900, mobile: false, deviceScaleFactor: 2 }) })
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(1500)

  if (!await item.open(page)) { ok(`${tag}: its link is on screen`, false); await context.close(); continue }
  ok(`${tag}: the card opens on what it shows`, item.shows ? await waitWithin(page, item.card, item.shows)
    : await page.locator(item.card).first().waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false))
  if (item.card === bookPrimer.card) {
    ok(`${tag}: the title stays behind one reader card`, await page.getByTestId('nr-title-page').first().isVisible()
      && await page.getByTestId('nr-card').count() === 1 && await page.getByTestId('lab-phone-card').count() === 0)
  }
  if (!item.shows) await page.waitForTimeout(1500)
  const input = page.locator(`${item.card} ${item.input}`).first()

  // The first follow-up: one request, to the chat route, asked about chapter 1 with the card's text as what the reader
  // was shown; the question and the streamed answer are drawn in the card and the field is cleared.
  await input.click()
  await input.pressSequentially(QUESTION)
  await page.keyboard.press('Enter')
  await waitWithin(page, item.card, ANSWER)
  await page.waitForTimeout(300)
  const sent = chats[0]?.body ?? null
  const messages = Array.isArray(sent?.messages) ? sent.messages : []
  const last = messages[messages.length - 1]
  const shownText = JSON.stringify(sent?.companion?.shownExplanations ?? null)
  ok(`${tag}: one request, to the chat route`, chats.length === 1 && /^\/api\/(lab-chat|chat)$/.test(chats[0].url), chats.map(c => c.url))
  ok(`${tag}: it asks the question`, last?.role === 'user' && String(last.content).includes(QUESTION), last)
  ok(`${tag}: it asks about chapter 1 of the book`, sent?.companion?.context?.chapterNumber === 1 && sent?.companion?.context?.bookId === 'moby-dick', sent?.companion?.context && { chapterNumber: sent.companion.context.chapterNumber, bookId: sent.companion.context.bookId })
  if (item.shows) ok(`${tag}: it carries what the card showed as its context`, shownText.includes(item.shows), shownText)
  ok(`${tag}: the question shows in the card`, await within(page, item.card, QUESTION))
  ok(`${tag}: the answer shows in the card`, await within(page, item.card, ANSWER))
  ok(`${tag}: the field is cleared`, (await input.inputValue().catch(() => null)) === '')

  // A second follow-up continues the same conversation: the first question and answer go with it, and it shows too.
  answer = ANSWER_2
  await input.click()
  await input.pressSequentially(QUESTION_2)
  await page.keyboard.press('Enter')
  await waitWithin(page, item.card, ANSWER_2)
  await page.waitForTimeout(300)
  const second = chats[1]?.body ?? null
  const history = JSON.stringify(second?.messages ?? [])
  ok(`${tag}: a second follow-up carries the first question and answer`, chats.length === 2 && history.includes(QUESTION) && history.includes(ANSWER) && history.includes(QUESTION_2), { requests: chats.length })
  ok(`${tag}: and it shows in the card under the first`, await page.evaluate(({ selector, a, b }) => [...document.querySelectorAll(selector)].some(el => { const t = el.textContent; return t.indexOf(a) >= 0 && t.indexOf(b) > t.indexOf(a) }), { selector: item.card, a: ANSWER, b: ANSWER_2 }))
  // The thread stands in the card's text column: its sides inset from the card's edges exactly as the field's are, so
  // an answer never runs flush against the card's left edge and a question bubble never into its right (release
  // review, 16 Dec 2026: Catch me up on the spread had the thread at the panel's edges). The Primer's and Summary's
  // threads are the reference: every card, including the title-page Primer, keeps the same relation to its field.
  const insets = await page.evaluate(({ selector }) => {
    const card = [...document.querySelectorAll(selector)].find(el => el.getClientRects().length)
    const thread = card?.querySelector('[data-testid="lab-pill-card-thread"]')
    const field = card?.querySelector('.nr-ask, .lab-pcard-follow-box')
    if (!card || !thread || !field) return null
    const c = card.getBoundingClientRect(), th = thread.getBoundingClientRect(), f = field.getBoundingClientRect()
    const box = el => el.getBoundingClientRect()
    const reach = [...thread.querySelectorAll('*')].filter(el => el.getClientRects().length && el.textContent.trim())
    return {
      thread: [Math.round(th.left - c.left), Math.round(c.right - th.right)],
      field: [Math.round(f.left - c.left), Math.round(c.right - f.right)],
      // The furthest any of the thread's text or bubbles reaches toward either edge.
      inner: [Math.round(Math.min(...reach.map(el => box(el).left)) - c.left), Math.round(c.right - Math.max(...reach.map(el => box(el).right)))],
    }
  }, { selector: item.card })
  ok(`${tag}: the thread keeps the field's side insets`, !!insets
    && Math.abs(insets.inner[0] - insets.field[0]) <= 1 && Math.abs(insets.inner[1] - insets.field[1]) <= 1 && insets.field[0] >= 12
    // The margin reader's card has no box since the owner's ruling of 18 Dec 2026 ("both the lines and how they look on
    // screen is better than the boxes"): its text and its field run to the column's right edge together.
    && (tag.startsWith('margin reader') ? insets.field[1] >= 0 : insets.field[1] >= 12), insets)
  ok(`${tag}: no page error`, errors.length === 0, errors)
  if (process.env.PRIMER_FOLLOWUP_SHOTS) await page.screenshot({ path: path.join(process.env.PRIMER_FOLLOWUP_SHOTS, `${tag.replace(/[^a-z0-9]+/gi, '-')}.png`) })
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
