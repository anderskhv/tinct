#!/usr/bin/env node
/**
 * One Escape closes the field's surface (Anders, 16 Dec 2026: "escape should always close the fields").
 *
 * For every text field of the new reader (Chat, Ask, type-to-ask, the follow-up field of Explain, Define, Primer and
 * Summary, the note editor, a margin note, contents search, AI settings), on the margin reader, the spread, a tablet
 * and the phone with a hardware keyboard: focus the field, type a letter, press Escape once, and assert
 *   E1  the chat, card, panel or sheet the field belongs to is closed;
 *   E2  the page has not moved (the first word on screen is the same word at the same height);
 *   E3  focus has not been left on a removed node (it is on the page or on a control that is still there);
 *   E4  the typed letter is not lost: Chat and Ask show it again when reopened, a note is saved with it;
 *   E5  an Escape while an input method is composing (isComposing, keyCode 229) closes nothing.
 *
 * Built dist on 127.0.0.1; every /api/ route is stubbed (POSTs get a canned answer), service workers are blocked,
 * every other host is stubbed. No AI request leaves the page.
 *   node scripts/check-new-reader-esc.mjs [--only margin,spread,tablet,phone] [--cases chat,ask,...] [--shots <dir>]
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const argOf = name => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null
const shotsAt = argOf('--shots')
if (shotsAt) fs.mkdirSync(shotsAt, { recursive: true })
const only = (argOf('--only') || 'margin,spread,tablet,phone').split(',')
const cases = argOf('--cases')?.split(',') ?? null
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const ANSWER = 'Ishmael means the sea is his cure.\n\nHe goes whenever he feels grim.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`

const LAYOUTS = {
  margin: { size: { width: 1440, height: 900 }, url: 'layout=desktop&view=margin' },
  spread: { size: { width: 1440, height: 900 }, url: 'layout=desktop&view=spread' },
  tablet: { size: { width: 1024, height: 1366 }, url: 'layout=desktop&view=margin' },
  phone: { phone: true, url: 'layout=phone' },
}

async function open(layout) {
  const spec = LAYOUTS[layout]
  const context = await readerContext(browser, origin, {
    phone: !!spec.phone, viewport: spec.size, ...(shotsAt ? { scale: spec.phone ? 3 : 2 } : {}),
    init: { handoff: handoffAt('moby-dick', 23, 0), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'book', ...(spec.phone ? {} : { view: spec.url.includes('spread') ? 'spread' : 'margin' }) }) } },
  })
  // Every API route is stubbed here (zero AI spend): a POST gets the canned answer, anything else nothing.
  const ai = []
  await context.route('**/api/**', route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/edition-patches') return route.fulfill({ status: 200, json: [] })
    if (url.pathname === '/api/lab-chapter-notes') { ai.push(url.pathname); return route.fulfill({ status: 200, json: { beats: [{ title: 'Where you are', text: ANSWER.replace(/\n+/g, ' ') }] } }) }
    if (route.request().method() === 'POST') { ai.push(url.pathname); return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) }) }
    return route.fulfill({ status: 404, json: {} })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${spec.url}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 }).catch(() => {})
  await page.waitForTimeout(1500)
  return { context, page, errors, ai, phone: !!spec.phone }
}

/** The first word on screen and its height: the reading place as the reader sees it. */
const place = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
    .map(word => ({ word, r: word.getBoundingClientRect() }))
    .filter(({ r }) => r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth)
    .sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)
  const first = words[0]
  return first ? { id: `${first.word.dataset.paragraphIndex}:${first.word.dataset.wordIndex}`, top: Math.round(first.r.top), left: Math.round(first.r.left) } : null
})
const samePlace = (a, b) => !!a && !!b && a.id === b.id && Math.abs(a.top - b.top) <= 2 && Math.abs(a.left - b.left) <= 2

/** Words `from`..`to` on screen, dragged with the mouse (a touch long-press is not needed: the phone takes a mouse drag). */
async function select(page, from = 4, to = 7) {
  const at = await page.evaluate(({ from, to }) => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight - 200 && r.left > 0 && r.right < innerWidth })
    const a = words[from], b = words[to]
    if (!a || !b) return null
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
    return { x0: ra.left + 2, y0: ra.top + ra.height / 2, x1: rb.right - 2, y1: rb.top + rb.height / 2 }
  }, { from, to })
  if (!at) return false
  await page.mouse.move(at.x0, at.y0); await page.mouse.down()
  await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}
const fromMenu = async (page, row) => {
  await page.click('[data-testid="nr-header-t"]', { timeout: 30000 })
  await page.waitForSelector('[data-testid="nr-panel"][data-panel="t"]', { timeout: 30000 })
  await page.evaluate(id => document.querySelector(`[data-testid="nr-menu-row"][data-row="${id}"]`)?.click(), row)
  await page.waitForTimeout(800)
}
const visible = (page, selector) => page.evaluate(selector => [...document.querySelectorAll(selector)].some(el => el.getClientRects().length > 0), selector)
const answered = (page, kind) => page.waitForFunction(kind => [...document.querySelectorAll(`[data-testid="nr-card"][data-kind="${kind}"]`)].some(el => el.textContent.includes('cure')), kind, { timeout: 15000 })
/**
 * The control of the chapter on screen. The Margin reader also mounts the chapters around it (chapter 22, then 21,
 * above chapter 23, as their texts arrive), each with its own primer line; a plain click takes the first in the page,
 * so the check pressed an off-screen chapter's line, and Playwright scrolled the book there, once chapter 22 or 21
 * had come in (1 Jan 2027: E2 "before": null). A reader presses the line they see.
 */
async function clickInView(page, selector) {
  const locator = page.locator(selector)
  await locator.first().waitFor({ state: 'attached', timeout: 8000 })
  const at = await locator.evaluateAll(nodes => nodes.findIndex(node => {
    const r = node.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
  }))
  if (at < 0) throw new Error(`no ${selector} on screen`)
  await locator.nth(at).click({ timeout: 8000 })
}
const cardField = kind => `[data-testid="nr-card"][data-kind="${kind}"] textarea`

/**
 * Each case opens its surface and names its field and the surface that one Escape must close.
 * `draft`: how the typed letter survives (reopen → the field shows it again; saved → the note keeps it).
 */
const CASES = [
  { id: 'chat', name: 'Chat field', surface: '[data-testid="nr-chat"]', field: '[data-testid="nr-chat-input"]',
    open: page => fromMenu(page, 'chat'), reopen: page => fromMenu(page, 'chat') },
  { id: 'ask', name: 'Ask field (selection → Ask)', surface: '[data-testid="nr-card"]', field: '[data-testid="nr-card"] textarea',
    open: async page => { if (!await select(page)) throw new Error('no selection bar'); await page.click('[data-testid="nr-selection-ask"]'); await page.waitForSelector('[data-testid="nr-card"] textarea', { timeout: 8000 }) },
    reopen: async page => { if (!await select(page)) throw new Error('no selection bar'); await page.click('[data-testid="nr-selection-ask"]'); await page.waitForSelector('[data-testid="nr-card"] textarea', { timeout: 8000 }) } },
  // Type-to-ask opens the slim field in the bar's place (group M, Anders, 16 Dec 2026: "slim field where the pop-up
  // was"); one Escape closes that field (back to the selection's bar, check-new-reader-slim-ask.mjs). Release 2.
  { id: 'type-to-ask', name: 'Type-to-ask (selection, then typing)', surface: '[data-testid="nr-slim-ask"]', field: '[data-testid="nr-slim-ask"] textarea', typed: true, desktopOnly: true,
    // Escape from the slim field leaves the selection and its bar (M), so a second opening types over that bar.
    open: async page => {
      if (!await visible(page, '[data-testid="nr-selection-bar"]') && !await select(page)) throw new Error('no selection bar')
      await page.keyboard.type('w'); await page.waitForSelector('[data-testid="nr-slim-ask"] textarea', { timeout: 8000 })
    } },
  { id: 'explain', name: 'Explain follow-up field', surface: '[data-testid="nr-card"][data-kind="explain"]', field: cardField('explain'),
    open: async page => { if (!await select(page)) throw new Error('no selection bar'); await page.click('[data-testid="nr-selection-explain"]'); await answered(page, 'explain') } },
  { id: 'saved', name: 'A saved card reopened from its margin number (follow-up field)', surface: '[data-testid="nr-card"]', field: '[data-testid="nr-card"] textarea', layouts: ['margin', 'spread', 'tablet'],
    open: async page => {
      if (!await select(page)) throw new Error('no selection bar')
      await page.click('[data-testid="nr-selection-explain"]'); await answered(page, 'explain')
      await page.mouse.click(5, 300); await page.waitForTimeout(800)
      if (await visible(page, '[data-testid="nr-card"]')) throw new Error('the explain card did not close on a click outside')
      await page.waitForSelector('[data-testid="nr-margin-number"]', { timeout: 8000 })
      await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-number"]')].find(el => el.getClientRects().length)?.click())
      await page.waitForSelector('[data-testid="nr-card"] textarea', { timeout: 8000 })
    },
    reopen: async page => {
      await page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-number"]')].find(el => el.getClientRects().length)?.click())
      await page.waitForSelector('[data-testid="nr-card"] textarea', { timeout: 8000 })
    } },
  { id: 'define', name: 'Define follow-up field', surface: '[data-testid="nr-card"][data-kind="define"]', field: cardField('define'),
    open: async page => {
      if (!await select(page, 5, 5)) throw new Error('no selection bar')
      await page.click('[data-testid="nr-selection-more"]'); await page.waitForSelector('[data-testid="nr-more-row"][data-row="define"]', { timeout: 5000 })
      await page.click('[data-testid="nr-more-row"][data-row="define"]'); await page.waitForSelector('[data-testid="nr-card"][data-kind="define"]', { timeout: 10000 })
      await page.waitForSelector(cardField('define'), { timeout: 15000 })
    } },
  { id: 'primer', name: 'Primer follow-up field', surface: '[data-testid="nr-card"][data-kind="primer"]', field: cardField('primer'),
    open: async page => { await clickInView(page, '[data-testid="nr-primer-line-primer"]'); await answered(page, 'primer') } },
  { id: 'summary', name: 'Summary follow-up field', surface: '[data-testid="nr-card"][data-kind="summary"]', field: cardField('summary'),
    open: async page => { await clickInView(page, '[data-testid="nr-primer-line-summary"]'); await answered(page, 'summary') } },
  { id: 'note', name: 'Note editor (selection → note)', surface: '[data-testid="nr-card"][data-kind="note"]', field: '[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-input"][contenteditable="true"]', saved: true,
    open: async page => { if (!await select(page)) throw new Error('no selection bar'); await page.click('[data-testid="nr-selection-note"]'); await page.waitForSelector('[data-testid="nr-card-input"][contenteditable="true"]', { timeout: 8000 }) } },
  { id: 'margin-note', name: 'Margin note (a click in the margin)', surface: '[data-testid="nr-card"][data-kind="note"]', field: '[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-input"][contenteditable="true"]', saved: true, layouts: ['margin'],
    open: async page => {
      const at = await page.evaluate(() => {
        const paper = document.querySelector('.continuous-reader-paper')?.getBoundingClientRect()
        const word = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].map(w => w.getBoundingClientRect()).find(r => r.width && r.top > 300)
        return paper && word ? { x: paper.right + 160, y: Math.round((word.top + word.bottom) / 2) } : null
      })
      if (!at) throw new Error('no margin')
      await page.mouse.click(at.x, at.y)
      await page.waitForSelector('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-input"][contenteditable="true"]', { timeout: 8000 })
    } },
  { id: 'contents-search', name: 'Contents search', surface: '[data-testid="nr-panel"]', field: '[data-testid="nr-search-input"]',
    open: async page => {
      await page.click('[data-testid="nr-header-chapter"]', { timeout: 8000 })
      await page.waitForSelector('[data-testid="nr-contents-search"]', { timeout: 8000 })
      await page.click('[data-testid="nr-contents-search"]'); await page.waitForSelector('[data-testid="nr-search-input"]', { timeout: 8000 })
    } },
  { id: 'ai-settings', name: 'AI settings (instructions)', surface: '[data-testid="nr-panel"]', field: '#nr-settings-instructions', saved: 'setting',
    open: async page => { await fromMenu(page, 'ai-settings'); await page.waitForSelector('#nr-settings-instructions', { timeout: 8000 }) } },
]

/** An Escape that an input method is still composing: keyCode 229 and isComposing, as a CJK keyboard sends it. */
const composingEscape = page => page.evaluate(() => {
  const target = document.activeElement || document.body
  const event = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 229, which: 229, isComposing: true, bubbles: true, cancelable: true, composed: true })
  target.dispatchEvent(event)
})
const focusState = page => page.evaluate(() => {
  const el = document.activeElement
  return { connected: !!el && el.isConnected, tag: el?.tagName, testid: el?.getAttribute?.('data-testid') ?? null, inField: !!el?.matches?.('input, textarea, [contenteditable="true"]') }
})

const table = []
for (const layout of only) {
  for (const c of CASES) {
    if (c.layouts && !c.layouts.includes(layout)) continue
    if (cases && !cases.includes(c.id)) continue
    if (c.desktopOnly && layout === 'phone') continue
    const label = `${layout} · ${c.name}`
    const { context, page, errors, phone } = await open(layout)
    const row = { layout, field: c.id }
    try {
      // The place before the surface opened too: a docked Chat moves the book aside while it is open, and closing it
      // puts the same words back where they were.
      const unopened = await place(page)
      await c.open(page)
      await page.waitForTimeout(500)
      await page.locator(c.field).first().focus()
      if (!c.typed) await page.keyboard.type('x')
      const letter = c.typed ? 'w' : 'x'
      const value = () => page.locator(c.field).first().evaluate(el => 'value' in el ? el.value : el.textContent)
      row.oldField = await page.evaluate(() => document.querySelectorAll('.lab-pcard-follow-input').length)
      ok(`${label}: the letter is typed`, (await value()).includes(letter), await value())
      const before = await place(page)
      if (shotsAt) await page.screenshot({ path: path.join(shotsAt, `${layout}-${c.id}-open.png`) })
      await page.keyboard.press('Escape'); await page.waitForTimeout(700)
      const closed = !(await visible(page, c.surface))
      if (shotsAt) await page.screenshot({ path: path.join(shotsAt, `${layout}-${c.id}-after-esc.png`) })
      const after = await place(page)
      const focus = await focusState(page)
      const left = closed ? null : await value().catch(() => null)
      row.oneEsc = closed ? 'closes' : !focus.inField ? 'blurs the field only' : left === '' ? 'clears the field only' : 'nothing'
      ok(`E1 ${label}: one Escape closes it`, closed, { focus })
      ok(`E2 ${label}: the page has not moved (as it was under the surface, or before it opened)`, samePlace(before, after) || samePlace(unopened, after), { unopened, before, after })
      ok(`E3 ${label}: focus is on the page or a control still there`, focus.connected && !focus.inField, focus)
      if (!closed) { await page.keyboard.press('Escape'); await page.waitForTimeout(600) }
      // E4: the typed letter.
      if (c.reopen) {
        await c.reopen(page); await page.waitForTimeout(500)
        const kept = (await value()).includes(letter)
        row.draft = kept ? 'kept on reopen' : 'lost'
        ok(`E4 ${label}: reopened, the field shows the draft again`, kept, await value())
      } else if (c.saved === true) {
        await page.waitForTimeout(800)
        const notes = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').map(m => m.note || '') } catch { return [] } })
        const kept = notes.some(note => note.includes('x'))
        row.draft = kept ? 'saved' : 'lost'
        ok(`E4 ${label}: the note is saved with what was typed`, kept, notes)
      } else if (c.saved === 'setting') {
        await fromMenu(page, 'ai-settings'); await page.waitForSelector(c.field, { timeout: 8000 })
        const kept = (await value()).includes(letter)
        row.draft = kept ? 'saved' : 'lost'
        ok(`E4 ${label}: the setting keeps what was typed`, kept, await value())
      } else row.draft = 'n/a (fresh card each time)'
      // E5: an Escape while an input method composes closes nothing (and clears nothing).
      if (!(await visible(page, c.surface))) { await c.open(page); await page.waitForTimeout(500) }
      await page.locator(c.field).first().focus()
      if (!(await value()).includes(letter)) await page.keyboard.type(letter)
      await composingEscape(page); await page.waitForTimeout(500)
      const composingKept = await visible(page, c.surface) && (await value()).includes(letter)
      row.ime = composingKept ? 'nothing' : 'closes or clears'
      ok(`E5 ${label}: an Escape while composing closes nothing`, composingKept)
      ok(`${label}: no page error`, errors.length === 0, errors)
    } catch (error) {
      row.oneEsc = `could not open: ${error.message.split('\n')[0]}`
      ok(`${label}: opens`, false, error.message.split('\n')[0])
    }
    table.push(row)
    await context.close()
  }
}

console.log('\n| layout | field | one Escape | typed text | Escape while composing |\n|---|---|---|---|---|')
for (const row of table) console.log(`| ${row.layout} | ${row.field} | ${row.oneEsc} | ${row.draft ?? ''} | ${row.ime ?? ''} |`)
await browser.close(); close()
const failed = results.filter(r => !r).length
console.log(`\n${results.length - failed}/${results.length} checks passed`)
process.exit(failed ? 1 : 0)
