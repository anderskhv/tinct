#!/usr/bin/env node
/**
 * One-shot group P (16 Dec 2026, Anders: "weird double action on notes"): an open note is drawn once.
 *
 * His screenshot (margin reader): the note card's "Note" and its rendered text, and over them a second "Note" in gold
 * and the raw Markdown "- You are never done". The second layer was the note's own line in the notes column: after a
 * switch from the two-page spread to the margin reader the column mounted before the scroller existed, fell back to
 * a fixed layer over the page, and painted over the card; and the line of an open note was never stood down under its
 * card (an AI card's was).
 *
 * In the margin reader (a fresh load, and after two-page → margin), on the spread and on the phone: write a note with
 * the bullet button, close it, open it again (from its line, from its number): exactly one note card; the bullet opens
 * no second card; inside the card's box no text but the card's own is painted (one text layer); "Note" is drawn once;
 * the notes column rides in the scroller.
 *
 * Built dist on 127.0.0.1; /api answered by the local stub; service workers blocked; every other host stubbed.
 *   node scripts/check-new-reader-note-once.mjs [--shots <dir>]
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
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }
const shot = async (page, name) => { if (shotsAt) await page.screenshot({ path: path.join(shotsAt, name) }) }
const NOTE = 'You are never done'

async function open({ view, phone = false }) {
  const context = await readerContext(browser, origin, {
    phone, deviceScaleFactor: phone ? 3 : 2,
    init: { handoff: handoffAt('moby-dick', 23, 1), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', view: view ?? 'margin' }) } },
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${phone ? 'layout=phone' : `layout=desktop&view=${view}`}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  return { context, page, errors }
}

const noteCards = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-card"]')].filter(el => el.getClientRects().length).length)

/** What is painted inside the open note card's box: every visible text that overlaps it and is the topmost thing at
 * its own centre (hit-tested with every element taking the pointer, so a pass-through layer still counts), and how
 * many visible "Note" labels are painted on top anywhere. */
const painted = page => page.evaluate(() => {
  const cards = [...document.querySelectorAll('[data-testid="nr-card"]')].filter(el => el.getClientRects().length)
  const card = cards.find(el => el.dataset.kind === 'note')
  if (!card) return { cards: cards.length, card: false }
  const box = card.getBoundingClientRect()
  const probe = document.createElement('style')
  probe.textContent = '* { pointer-events: auto !important; }'
  document.head.appendChild(probe)
  const seen = el => {
    for (let at = el; at && at !== document.documentElement; at = at.parentElement) {
      const style = getComputedStyle(at)
      if (style.display === 'none' || Number(style.opacity) === 0) return false
    }
    return getComputedStyle(el).visibility !== 'hidden'
  }
  const stray = []
  let labels = 0
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent.trim()
    if (!text || !node.parentElement || !seen(node.parentElement)) continue
    const range = document.createRange(); range.selectNodeContents(node)
    for (const r of Array.from(range.getClientRects())) {
      if (!r.width || !r.height) continue
      const x = r.left + r.width / 2, y = r.top + r.height / 2
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue
      const over = r.right > box.left + 2 && r.left < box.right - 2 && r.bottom > box.top + 2 && r.top < box.bottom - 2
      // A visible label anywhere over the card counts, painted above it or showing through.
      if (text === 'Note' && over) labels++
      const top = document.elementFromPoint(x, y)
      const onTop = !!top && (top === node.parentElement || node.parentElement.contains(top) || top.contains(node.parentElement))
      if (onTop && over && !card.contains(node)) stray.push(text.slice(0, 40))
    }
  }
  probe.remove()
  const bullets = Array.from(card.querySelectorAll('[data-testid="nr-card-input"] .tn-line:not([data-depth="-1"])')).map(line => getComputedStyle(line, '::before').content)
  return { cards: cards.length, card: true, stray, labels, bullets, input: card.querySelector('[data-testid="nr-card-input"]')?.textContent ?? null }
})

const expectOnce = async (page, label) => {
  const got = await painted(page)
  ok(`${label}: one card is open`, got.cards === 1, got)
  ok(`${label}: no second text layer inside the card (only the card's own text is painted there)`, got.card && got.stray.length === 0, got.stray)
  ok(`${label}: "Note" is drawn once`, got.labels === 1, got.labels)
  ok(`${label}: the card shows the note`, (got.input ?? '').includes(NOTE), got.input)
  ok(`${label}: the bulleted line shows its bullet`, got.bullets?.length === 1 && got.bullets[0] === '"•"', got.bullets)
}

/** The open note card shows the note, alone, and stands still (its opening motion over): then it is judged. */
const noteShown = async page => {
  await until('one note card to be open, showing the note', () => painted(page), got => got.cards === 1 && got.card && (got.input ?? '').includes(NOTE))
  await steadyBox(page, '[data-testid="nr-card"][data-kind="note"]')
}
const noteGone = page => until('the note card to close', () => noteCards(page), count => count === 0)

/** Type a note with the bullet button: the bullet opens no second card. */
const writeWithBullet = async (page, label) => {
  await page.waitForTimeout(400)
  await page.click('[data-testid="nr-note-tool"][data-tool="list"]')
  await page.waitForTimeout(250)
  ok(`${label}: the bullet button opens no second card`, (await noteCards(page)) === 1, await noteCards(page))
  await page.keyboard.type(NOTE)
  await noteShown(page)
  await expectOnce(page, `${label} (writing)`)
}

const pickLayout = async (page, option) => {
  await page.click('[data-testid="nr-header-aa"]'); await page.waitForTimeout(600)
  await page.click(`[data-testid="nr-option"][data-option="${option}"]`); await page.waitForTimeout(1500)
  await page.keyboard.press('Escape'); await page.waitForTimeout(500)
}

// ── The margin reader: write, close, reopen from the line; again after a reload; again after two-page → margin ─────
{
  const { context, page, errors } = await open({ view: 'margin' })
  const sheet = await page.evaluate(() => document.querySelector('.continuous-reader-paper').getBoundingClientRect().right)
  await page.mouse.click(sheet + 160, 400)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await writeWithBullet(page, 'margin')
  await pause(page, 800)
  await page.keyboard.press('Escape'); await noteGone(page)
  await pause(page, 600)
  await page.click('[data-testid="nr-margin-note"]'); await noteShown(page)
  await expectOnce(page, 'margin: reopened from its line')
  await pause(page, 800)
  await page.keyboard.press('Escape'); await noteGone(page)
  await page.reload({ waitUntil: 'domcontentloaded' }); await readerReady(page); await page.waitForTimeout(2500)
  await page.click('[data-testid="nr-margin-note"]'); await noteShown(page)
  await expectOnce(page, 'margin: reopened after a reload')
  await pause(page, 800)
  await page.keyboard.press('Escape'); await noteGone(page)
  await pause(page, 600)
  // Anders's path: the spread first, then the margin reader. The column must ride in the scroller, under the card.
  await pickLayout(page, 'two-page')
  await pickLayout(page, 'margin')
  ok('margin after two-page → margin: the notes column rides in the scroller', await page.evaluate(() => !!document.querySelector('.continuous-reader .nr-margin-notes.is-in-scroll')))
  await page.click('[data-testid="nr-margin-note"]'); await noteShown(page)
  await shot(page, 'margin-reopened.png')
  await expectOnce(page, 'margin after two-page → margin: reopened from its line')
  await pause(page, 800)
  await page.keyboard.press('Escape'); await noteGone(page)
  await pause(page, 600)
  await page.click('[data-testid="nr-margin-note"] [data-testid="nr-margin-number"]'); await noteShown(page)
  await expectOnce(page, 'margin after two-page → margin: reopened from its number')
  ok('margin: no page error', errors.length === 0, errors)
  await context.close()
}

// ── The spread: a note from a selection's pencil, the bullet, close, reopen from its number ────────────────────────────
{
  const { context, page, errors } = await open({ view: 'two-page' })
  const m = await page.evaluate(() => {
    const column = document.querySelector('[data-testid="nr-text"]'); const t = column.getBoundingClientRect()
    const ys = [...column.querySelectorAll('[data-testid="lab-word"]')].map(w => w.getBoundingClientRect()).filter(r => r.width).map(r => Math.round((r.top + r.bottom) / 2))
    return { left: t.left, y: ys[Math.min(8, ys.length - 1)] }
  })
  // The spread's margin starts no note since 18 Dec 2026 (owner: the pencil and its click are gone): the note is made
  // from a selection's pencil, on the same line.
  await page.mouse.move(m.left + 40, m.y); await page.mouse.down(); await page.mouse.move(m.left + 150, m.y, { steps: 5 }); await page.mouse.up()
  await page.waitForSelector('[data-testid="nr-selection-note"]', { timeout: 5000 })
  await page.click('[data-testid="nr-selection-note"]')
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await writeWithBullet(page, 'spread')
  await pause(page, 800)
  await page.keyboard.press('Escape'); await noteGone(page)
  await pause(page, 600)
  await page.click('[data-testid="nr-margin-number"][data-kind="note"]'); await noteShown(page)
  await shot(page, 'spread-reopened.png')
  await expectOnce(page, 'spread: reopened from its number')
  ok('spread: no page error', errors.length === 0, errors)
  await context.close()
}

// ── The phone: a note from a selection, the bullet ─────────────────────────────────────────────────────────────────
{
  const { context, page, errors } = await open({ phone: true })
  await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 })
    const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[9], words[9].childNodes.length)
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range)
    words[9].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 5000 })
  await page.click('[data-testid="nr-selection-note"]')
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await writeWithBullet(page, 'phone')
  await shot(page, 'phone-writing.png')
  ok('phone: no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
