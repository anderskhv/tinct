#!/usr/bin/env node
/**
 * Define answers for the use of the word that was pressed (Anders, 18 Dec 2026: at Colossians 3:8 "wrath" in
 * "anger, wrath, malice" was answered as verse 6's "wrath of God"). The Define request now carries the sentence the
 * pressed word stands in with that one use marked, `… anger, [[wrath]], malice …` (labDefineOccurrence.ts).
 *
 * A word that stands twice in one paragraph on the page, after different words: pressing the second sends the second
 * marked (the word before it in the request is the word before it on the page), pressing the first sends the first,
 * and each press is its own request. Today's reader (the desktop popover) and the new reader (spread, margin reader,
 * and the phone's Define from More on a selected word).
 * Built dist on 127.0.0.1; every /api/ answered here (the AI route with a canned definition, its request body kept),
 * every other host stubbed, service workers blocked: nothing leaves the machine.
 *
 *   node scripts/check-define-occurrence.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const OUT = process.env.OUT || null
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const LAYOUTS = [
  { name: 'today’s reader, spread', query: 'layout=desktop&view=two-page&newReader=0' },
  { name: 'new reader, spread', query: 'layout=desktop&view=two-page&sharedReader=1&newReader=1', nr: true },
  { name: 'new reader, margin reader', query: 'layout=desktop&view=margin&sharedReader=1&newReader=1', nr: true },
  { name: 'new reader, phone', query: 'layout=phone&sharedReader=1&newReader=1', nr: true, phone: true },
]
// The canned answer is in the new shape: a dictionary entry, no "Here," line.
const DEFINITION = 'Noun. A sudden, violent outburst of anger; rage.'
const ANSWER = `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: JSON.stringify({ kind: 'definition', definition: DEFINITION }) } })}\n\ndata: {"type":"message_stop"}\n\n`

/**
 * Two painted uses of one word (letters only, four or more) in one paragraph, each after a different plain word.
 * Each with its place on screen and the word painted before it.
 */
const twoUses = page => page.evaluate(() => {
  const plain = /^[a-z]{4,}$/
  const words = [...document.querySelectorAll('[data-testid="lab-word"]')].filter(word => {
    const r = word.getBoundingClientRect()
    return r.width > 16 && r.top > 150 && r.bottom < innerHeight - 150 && r.left > 0 && r.right < innerWidth && !word.closest('.lab-book-col-compare')
  })
  const at = word => `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
  const byPlace = new Map(words.map(word => [at(word), word]))
  const before = word => byPlace.get(`${word.dataset.paragraphIndex}:${Number(word.dataset.wordIndex) - 1}`)
  const groups = new Map()
  for (const word of words) {
    const text = word.textContent.trim(), prev = before(word)?.textContent.trim()
    if (!plain.test(text) || !prev || !/^[A-Za-z]+,?$/.test(prev)) continue
    const key = `${word.dataset.paragraphIndex}:${text}`
    groups.set(key, [...(groups.get(key) ?? []), word])
  }
  for (const uses of groups.values()) {
    const [first, second] = uses
    if (!second || before(first).textContent.trim() === before(second).textContent.trim()) continue
    const describe = word => { const r = word.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, word: word.textContent.trim(), before: before(word).textContent.trim(), paragraphIndex: Number(word.dataset.paragraphIndex), wordIndex: Number(word.dataset.wordIndex) } }
    return [describe(first), describe(second)]
  }
  return null
})

async function open(layout) {
  const context = await readerContext(browser, origin, { phone: !!layout.phone, init: { handoff: handoffAt('moby-dick', 1, 2) } })
  const sent = []
  await context.route('**/api/**', route => {
    const url = new URL(route.request().url())
    if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && route.request().method() === 'POST') {
      try { sent.push(JSON.parse(route.request().postData() || '{}').companion ?? {}) } catch { sent.push({}) }
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: ANSWER })
    }
    return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  if (layout.nr) await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  return { context, page, errors, sent }
}

/** Press one use: a click on the desktop; on the phone the word selected, then Define from More. */
async function press(page, layout, use) {
  if (!layout.phone) { await page.mouse.click(use.x, use.y); return }
  await page.evaluate(({ paragraphIndex, wordIndex }) => {
    const word = [...document.querySelectorAll(`[data-testid="lab-word"][data-paragraph-index="${paragraphIndex}"][data-word-index="${wordIndex}"]`)].find(node => node.getBoundingClientRect().width)
    const range = document.createRange(); range.selectNodeContents(word)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
    word.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  }, use)
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 })
  await page.locator('[data-testid="nr-selection-more"]').first().tap()
  await page.waitForTimeout(300)
  await page.locator('[data-testid="nr-more"] button, .nr-more button', { hasText: /define/i }).first().tap()
}
const defines = sent => sent.filter(companion => companion.intent === 'define')
const shown = page => page.evaluate(() => (document.querySelector('[data-testid="nr-card"][data-kind="define"]') ?? document.querySelector('.selection-popup'))?.textContent ?? '')

for (const layout of LAYOUTS) {
  const { context, page, errors, sent } = await open(layout)
  const uses = await twoUses(page)
  ok(`${layout.name}: a word stands twice in one paragraph on the page, after different words`, !!uses, uses)
  if (uses) {
    // The second use first: a search of the text for the word would find the first.
    const pressed = {}
    for (const [which, use] of [['second', uses[1]], ['first', uses[0]]]) {
      const had = defines(sent).length
      await press(page, layout, use)
      await page.waitForFunction(text => (document.querySelector('[data-testid="nr-card"][data-kind="define"]') ?? document.querySelector('.selection-popup'))?.textContent?.includes(text), 'violent outburst', { timeout: 10000 }).catch(() => {})
      const asked = defines(sent).slice(had)
      const request = asked[0] ?? {}
      const marked = `${use.before} [[${use.word}]]`
      ok(`${layout.name}: pressing the ${which} use asks once, for that word`, asked.length === 1 && request.selection === use.word, { requests: asked.length, selection: request.selection })
      ok(`${layout.name}: the ${which} use is the one marked in its sentence`, typeof request.inSentence === 'string' && request.inSentence.includes(marked) && request.inSentence.split('[[').length === 2, { want: marked, inSentence: request.inSentence })
      const card = await shown(page)
      ok(`${layout.name}: the card shows the definition, with no "Here," line`, card.includes('A sudden, violent outburst of anger; rage.') && !/Here,/.test(card), card.slice(0, 200))
      if (OUT) await page.screenshot({ path: path.join(OUT, `define-occurrence-${layout.name.replace(/\W+/g, '-')}-${which}.png`) })
      pressed[which] = request
      // Close the card with Escape and wait past the new reader's dismiss guard (a click within 600ms of an action
      // only dismisses), so the next press is a plain click on a word with nothing open.
      await page.keyboard.press('Escape')
      if (layout.phone) await page.evaluate(() => getSelection().removeAllRanges())
      await page.waitForTimeout(1500)
      ok(`${layout.name}: Escape closes the card`, !(await shown(page)))
    }
    const { first, second } = pressed
    ok(`${layout.name}: the two uses were two different requests`, !!first?.inSentence && !!second?.inSentence && first.inSentence !== second.inSentence && first.selection === second.selection && defines(sent).length === 2, { requests: defines(sent).length, first: first?.inSentence, second: second?.inSentence })
  }
  ok(`${layout.name}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
