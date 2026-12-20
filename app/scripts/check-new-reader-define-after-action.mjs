#!/usr/bin/env node
/**
 * The first click after an action only dismisses (owner ruling, Anders, 16 Dec 2026: "when u click away from a
 * highlight action I often end with a define card. lets make sure that clicks right after actions are not opening
 * define cards, rather would have to click twice in cases where there's doubt").
 *
 * On the spread and in the margin reader: select a passage, take an action (Highlight, a colour, Explain then its ×,
 * Explain then Escape, a note, Copy), then click a word straight away (150ms and 450ms later): no define card. Click it
 * again: the define card opens. With nothing open and no action before it, a click on a word defines at once. On the
 * phone a tap on a word straight after an action opens no define card either. The define card is the new reader's
 * (`.nr-card[data-kind="define"]`) or, before it, production's define popover (`.selection-popup`).
 * Built dist on 127.0.0.1; every /api/ answered here (the AI route with a canned line), every other host stubbed,
 * service workers blocked: nothing leaves the machine.
 *
 *   node scripts/check-new-reader-define-after-action.mjs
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
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }

const LAYOUTS = [
  { name: 'spread', query: 'layout=desktop&view=two-page' },
  { name: 'margin reader', query: 'layout=desktop&view=margin' },
  { name: 'phone', query: 'layout=phone', phone: true },
]
const ACTIONS = ['highlight', 'colour', 'explain ×', 'explain Escape', 'note', 'copy']
const ANSWER = 'data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"A short answer."}}\n\ndata: {"type":"message_stop"}\n\n'

const defineOpen = page => page.evaluate(() => !!document.querySelector('[data-testid="nr-card"][data-kind="define"], .selection-popup'))
/** A word well away from the selection, not marked. */
const aWord = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
    .filter(word => { const r = word.getBoundingClientRect(); return r.width > 24 && r.top > innerHeight * .6 && r.bottom < innerHeight - 120 && r.left > 0 && r.right < innerWidth && /^[a-z]+$/i.test(word.textContent.trim()) })
  const word = words[Math.floor(words.length / 2)]
  if (!word) return null
  const r = word.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: word.textContent.trim() }
})

async function open(layout) {
  const context = await readerContext(browser, origin, { phone: !!layout.phone, init: { handoff: handoffAt('moby-dick', 1, 2) } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin }).catch(() => {})
  await context.route('**/api/**', route => {
    const url = new URL(route.request().url())
    if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && route.request().method() === 'POST') return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: ANSWER })
    return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  return { context, page, errors }
}
async function select(page) {
  await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight * .45 && r.left > 0 && r.right < innerWidth })
    const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[8], words[8].childNodes.length)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
    words[8].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}
async function act(page, action, phone) {
  const press = selector => phone ? page.locator(selector).first().tap() : page.locator(selector).first().click()
  if (action === 'highlight') await press('[data-testid="nr-selection-highlight"]')
  else if (action === 'colour') { await press('[data-testid="nr-selection-highlight"]'); await page.waitForTimeout(300); await press('[data-testid^="nr-selection-color-"]:not([aria-pressed="true"])') }
  else if (action === 'note') await press('[data-testid="nr-selection-note"]')
  else if (action === 'copy') {
    await press('[data-testid="nr-selection-more"]')
    await page.waitForTimeout(250)
    await (phone ? page.locator('[data-testid="nr-more"] button, .nr-more button', { hasText: /copy/i }).first().tap() : page.locator('[data-testid="nr-more"] button, .nr-more button', { hasText: /copy/i }).first().click())
  } else {
    await press('[data-testid="nr-selection-explain"]')
    await page.waitForSelector('[data-testid="nr-card"]', { timeout: 8000 })
    await page.waitForTimeout(700)
    if (action === 'explain Escape') await page.keyboard.press('Escape')
    else if (phone) await page.locator('[data-testid="nr-card-scrim"]').tap({ position: { x: 20, y: 140 } })
    else await press('[data-testid="nr-card-close"]')
  }
}
const click = (page, phone, at) => phone ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y)

for (const layout of LAYOUTS) {
  // A plain click on a word with nothing open defines at once (the desktop; the phone's tap on a word defines nothing).
  if (!layout.phone) {
    const { context, page, errors } = await open(layout)
    const at = await aWord(page)
    await click(page, false, at)
    await page.waitForTimeout(900)
    const drawn = await page.evaluate(() => document.querySelector('[data-testid="nr-card"][data-kind="define"]') ? 'define card' : document.querySelector('.selection-popup') ? 'define popover' : null)
    ok(`${layout.name}: a click on a word with nothing open defines it at once`, await defineOpen(page), { ...at, drawn })
    if (OUT) await page.screenshot({ path: path.join(OUT, `define-plain-${layout.name.replace(/\W+/g, '-')}.png`) })
    ok(`${layout.name}: no page error (plain click)`, errors.length === 0, errors)
    await context.close()
  }
  for (const action of ACTIONS) {
    for (const delay of layout.phone ? [150] : [150, 450]) {
      const { context, page, errors } = await open(layout)
      ok(`${layout.name}, ${action}: a selection opens the bar`, await select(page))
      await page.waitForTimeout(400)
      await act(page, action, layout.phone)
      // Measure from the action, including the cost of locating the word.
      // Scanning a whole scroll chapter after the delay can put a 450ms
      // click outside the 600ms guard on slower runners.
      const started = performance.now()
      const at = await aWord(page)
      await page.waitForTimeout(Math.max(0, delay - (performance.now() - started)))
      await click(page, layout.phone, at)
      await page.waitForTimeout(900)
      const first = await defineOpen(page)
      ok(`${layout.name}, ${action}, a word clicked ${delay}ms after: it only dismisses, no define card`, !first, at)
      if (OUT && delay === 150) await page.screenshot({ path: path.join(OUT, `define-after-${layout.name.replace(/\W+/g, '-')}-${action.replace(/\W+/g, '-')}.png`) })
      if (!layout.phone) {
        await page.waitForTimeout(200)
        await click(page, false, at)
        await page.waitForTimeout(900)
        ok(`${layout.name}, ${action}: the click after it defines the word`, await defineOpen(page))
      }
      ok(`${layout.name}, ${action}: no page error`, errors.filter(message => !/clipboard/i.test(message)).length === 0, errors)
      await context.close()
    }
  }
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
