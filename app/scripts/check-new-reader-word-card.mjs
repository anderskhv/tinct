#!/usr/bin/env node
/**
 * The word (dictionary) card is the Explain card (owner, 16 Dec 2026: "the word cards should be designed more like the
 * explain cards. They have the right content though."). Before, a click on a word opened production's dark brown popover
 * (SelectionPopup, `.selection-popup.is-dark`) with "•••" and ×; now it opens the new reader's Define card, drawn in
 * the same shell as Explain (NrAiCard): the same paper, radius, shadow, label row, body type and sheet behaviour.
 *
 * Since 1 Jan 2027 (approved mockup "Define as a pop-up in Scroll") Define in Scroll on a desktop is a pop-up under
 * its word while Explain stands in the margin: there the check holds the pop-up to paper of its own, a shadow and the
 * same label row, not to the margin card's surface.
 *
 * For Book and Dark, on the desktop (margin reader and spread) and the phone, the check opens an Explain card and a
 * Define card on the same page and asserts that the computed surface (background, radius, shadow, padding), label row
 * (family, size, style, colour; the label itself "Define"), body (family, size, line height, colour) and heading font
 * match, that the card has at least one numbered definition, that production's dark popover never appears, and that
 * the × is on the desktop card and not on the phone's sheet (rule 7.5a: swiped down, scrim, Escape).
 *
 * Built dist served on 127.0.0.1; the AI route answers with a canned stream; service workers blocked; every other host
 * stubbed; headless and muted. `--out <dir>` saves the screenshots.
 *
 *   node scripts/check-new-reader-word-card.mjs [--out <dir>]
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { pause, steadyBox, until } from './lib/waits.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const outAt = process.argv.indexOf('--out')
const OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

const ANSWER = 'Melville makes the sea an enemy with intent.\n\nThe waves are malicious: not dangerous by chance but hostile.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`

async function open({ phone, view, theme }) {
  const context = await readerContext(browser, origin, { phone, init: { handoff: handoffAt('moby-dick', 23, 1), local: { 'tinct-lab-prefs': JSON.stringify({ theme, darkMode: theme === 'dark', view }) } } })
  await context.route(/\/api\//, route => route.request().method() === 'POST'
    ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) }) : route.fulfill({ status: 404, body: '' }))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=${phone ? 'phone' : 'desktop'}&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1800)
  return { context, page, errors }
}

/** Words of the text on screen, clear of the bars, long enough for the dictionary. */
const words = (page, phone) => page.evaluate(phone => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
  .map(el => ({ r: el.getBoundingClientRect(), t: el.textContent.replace(/[^A-Za-z]/g, '') }))
  .filter(({ r, t }) => r.width && r.top > (phone ? 130 : 250) && r.bottom < (phone ? innerHeight - 160 : 600) && t.length > 6)
  .map(({ r, t }) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, right: r.right, t })), phone)

const selectWords = (page, from, to) => page.evaluate(({ from, to }) => {
  const all = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(w => { const r = w.getBoundingClientRect(); return r.width && r.top > 130 && r.bottom < innerHeight - 160 })
  const range = document.createRange(); range.setStart(all[from], 0); range.setEnd(all[to], all[to].childNodes.length)
  const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
  all[to].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
}, { from, to })

async function openExplain(page, phone) {
  if (phone) await selectWords(page, 4, 8)
  else {
    const [a, b] = (await words(page, false)).slice(1, 3)
    await page.mouse.move(a.left + 2, a.y); await page.mouse.down(); await page.mouse.move(b.right - 2, b.y, { steps: 6 }); await page.mouse.up()
  }
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 })
  await page.waitForTimeout(500)
  await page.click('[data-testid="nr-selection-explain"]')
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="explain"]')].some(el => el.textContent.includes('malicious')), null, { timeout: 15000 })
  // The card is read where it comes to rest (its opening motion over), not after a time.
  await steadyBox(page, '[data-testid="nr-card"][data-kind="explain"]')
}

async function openDefine(page, phone) {
  if (phone) {
    // A phone has no click on a word: a word selected, then More, then Define (rule 11.2).
    await selectWords(page, 6, 6)
    await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 })
    await page.waitForTimeout(500)
    await page.click('[data-testid="nr-selection-more"]')
    await page.click('[data-testid="nr-more-row"][data-row="define"]')
  } else {
    const word = (await words(page, false))[3]
    await page.mouse.click(word.x, word.y)
  }
  await page.waitForSelector('[data-testid="nr-card"][data-kind="define"] .nr-define-sense', { timeout: 8000 }).catch(() => {})
  await page.waitForTimeout(900)
}

/** What the card draws, computed: its surface, label row, body and heading. */
const read = (page, kind) => page.evaluate(kind => {
  const card = [...document.querySelectorAll(`[data-testid="nr-card"][data-kind="${kind}"]`)].find(el => el.getClientRects().length)
  if (!card) return null
  const css = (el, props) => { if (!el) return null; const s = getComputedStyle(el); return Object.fromEntries(props.map(p => [p, s.getPropertyValue(p)])) }
  const label = card.querySelector('[data-testid="nr-card-label"]')
  const answer = card.querySelector('[data-testid="nr-card-answer"]')
  return {
    surface: css(card, ['background-color', 'border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius', 'box-shadow', 'padding-top', 'padding-left', 'padding-right']),
    label: label ? { ...css(label, ['font-family', 'font-size', 'font-style', 'color']), text: label.textContent.trim() } : null,
    body: css(answer, ['font-family', 'font-size', 'line-height', 'color']),
    heading: css(card.querySelector('.nr-define-word'), ['font-family']),
    senses: card.querySelectorAll('.nr-define-sense').length,
    pop: card.classList.contains('is-pop'),
    close: !!card.querySelector('[data-testid="nr-card-close"]'),
    grab: !!card.querySelector('[data-testid="nr-card-grab"]'),
    legacy: document.querySelectorAll('.selection-popup, .popup-define').length,
  }
}, kind)

const same = (name, a, b) => Object.keys(a ?? {}).filter(key => a[key] !== b?.[key]).map(key => `${name}.${key}: ${a[key]} vs ${b?.[key]}`)

for (const phone of [false, true]) for (const view of phone ? ['margin'] : ['margin', 'spread']) for (const theme of ['book', 'dark']) {
  const name = `${phone ? 'phone' : `desktop ${view}`}, ${theme}`
  const { context, page, errors } = await open({ phone, view, theme })
  if (phone || view === 'spread') {
    const target = (await words(page, phone)).find(w => !phone || Math.abs(w.x - page.viewportSize().width / 2) < 60)
    if (phone) await page.touchscreen.tap(target.x, target.y)
    else await page.mouse.click(target.x, target.y)
    await page.locator('[data-testid="nr-card"][data-kind="define"]').waitFor({ state: 'visible', timeout: 8000 })
    await pause(page, 500)
    ok(name + ': first word press defines directly', !await page.locator('[data-testid="nr-selection-bar"]:visible').count())
    if (!phone) {
      // The card and its point are one sheet (23 Dec 2026): the point's middle is --nr-arrow-x + 6 px along it.
      const arrow = await page.locator('.nr-card-arrow:visible').first().evaluate(el => {
        const box = el.getBoundingClientRect(), whole = box.width > 60
        return { x: whole ? box.left + parseFloat(getComputedStyle(el).getPropertyValue('--nr-arrow-x')) + 6 : box.left + box.width / 2 }
      })
      ok(name + ': Define points at the word centre', Math.abs(arrow.x - target.x) < 1.5, { arrow, target })
    }
    await page.keyboard.press('Escape')
    await pause(page, 800)
  }
  await openExplain(page, phone)
  const explain = await read(page, 'explain')
  if (OUT) await page.screenshot({ path: path.join(OUT, `${phone ? 'phone' : 'desktop-' + view}-${theme}-explain.png`) })
  await pause(page, 900)
  // A reader's pause, not a wait for the page: the first click soon after an action only dismisses (one-shot O2), so the
  // click that opens Define must come a moment after the Escape. The time is the input.
  await page.keyboard.press('Escape'); await page.waitForTimeout(700)
  await openDefine(page, phone)
  const define = await read(page, 'define')
  if (OUT) await page.screenshot({ path: path.join(OUT, `${phone ? 'phone' : 'desktop-' + view}-${theme}-define.png`) })
  ok(`${name}: both cards open`, !!explain && !!define, { explain: !!explain, define: !!define })
  if (explain && define) {
    if (!phone && view === 'margin') {
      // In Scroll on a desktop Define is a pop-up under its word, while Explain stands in the margin (Anders, 1 Jan
      // 2027, approved mockup "Define as a pop-up in Scroll"; check-new-reader-define-popup.mjs holds its measures).
      // So its shell is the card's over the page, not the margin card's: paper of its own, a shadow, the label row.
      ok(`${name}: Define is the pop-up under its word, on paper of its own with a shadow`, define.pop && !/rgba\(0, 0, 0, 0\)|transparent/.test(define.surface['background-color']) && define.surface['box-shadow'] !== 'none', { pop: define.pop, surface: define.surface })
      ok(`${name}: the Define pop-up has a label row, "Define", in the Explain label's face`, define.label?.text === 'Define' && !same('label', explain.label && { ...explain.label, text: 'Define' }, define.label).length, { explain: explain.label, define: define.label })
    } else {
    ok(`${name}: the Define card's paper, radius, shadow and padding are the Explain card's`, !same('surface', explain.surface, define.surface).length, same('surface', explain.surface, define.surface))
    ok(`${name}: the Define card has a label row, "Define", in the Explain label's face`, define.label?.text === 'Define' && !same('label', explain.label && { ...explain.label, text: 'Define' }, define.label).length,
      { explain: explain.label, define: define.label })
    }
    ok(`${name}: the body is set as Explain's (face, size, line height, colour)`, !same('body', explain.body, define.body).length, same('body', explain.body, define.body))
    ok(`${name}: the word is the heading, in the book face`, define.heading?.['font-family'] === explain.body['font-family'], { heading: define.heading, body: explain.body })
    ok(`${name}: it shows at least one numbered definition`, define.senses >= 1, define.senses)
    ok(`${name}: production's dark popover is not drawn`, define.legacy === 0, define.legacy)
    ok(phone ? `${name}: the sheet has its grab and no × (rule 7.5a)` : `${name}: the card has its × and no grab`, phone ? define.grab && !define.close : define.close && !define.grab, { grab: define.grab, close: define.close })
    ok(`${name}: the surface is not dark in Book`, theme === 'dark' || !/^rgb\((\d{1,2}|1[0-4]\d), /.test(define.surface['background-color']), define.surface['background-color'])
  }
  // The card closes as Explain does: the × on the desktop; Escape (and the scrim) on the phone.
  if (phone) await page.keyboard.press('Escape'); else await page.click('[data-testid="nr-card"][data-kind="define"] [data-testid="nr-card-close"]')
  await until(`${name}: the Define card to close`, () => read(page, 'define'), card => card === null)
  ok(`${name}: the card closes`, (await read(page, 'define')) === null)
  ok(`${name}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close(); close()
console.log(failed ? `${failed} check(s) failed` : 'all word card checks passed')
process.exit(failed ? 1 : 0)
