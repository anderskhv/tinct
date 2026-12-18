#!/usr/bin/env node
/**
 * Next release, P2 (Anders, 16 Dec 2026, on the note card: "you should also be able to drag and drop them"): a note is
 * dragged to another line and re-attaches there.
 *
 *  - Margin reader: a note dragged by its line in the notes column to a line of the next paragraph is itself carried
 *    with the pointer (no line is drawn in the text: owner feedback 18 Dec 2026), lands there, opens nothing on the way, and is still there after a reload. Escape while carrying,
 *    and letting go over the header, put it back.
 *  - Spread: a note dragged by its margin number to the next paragraph lands there and stays after a reload.
 *  - Phone: a long press on the note card's label row, then a drag, moves the note (a real touch, CDP).
 * The note keeps its id and its text; nothing but its range changes.
 *
 * Built dist on 127.0.0.1; /api answered by the local stub; service workers blocked; every other host stubbed.
 *   node scripts/check-new-reader-note-drag.mjs [--shots <dir>]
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
const shotsAt = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null
if (shotsAt) fs.mkdirSync(shotsAt, { recursive: true })
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`) }
const shot = async (page, name) => { if (shotsAt) await page.screenshot({ path: path.join(shotsAt, name) }) }
const NOTE = 'Moved by hand'
const notes = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').filter(m => m.note) } catch { return [] } })

async function open({ view, phone = false }) {
  const context = await readerContext(browser, origin, {
    phone, deviceScaleFactor: phone ? 3 : 2,
    init: { handoff: handoffAt('moby-dick', 23, 1), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', view: view ?? 'margin' }) } },
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${phone ? 'layout=phone' : `layout=desktop&view=${view}`}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await ready(page)
  return { context, page, errors }
}
const ready = async page => {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
}

/** The middle of a visible line of paragraph `p` (its first word), or null. */
const lineOf = (page, p) => page.evaluate(p => {
  const word = [...document.querySelectorAll(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${p}"]`)]
    .find(el => { const r = el.getBoundingClientRect(); return r.width && r.top > 80 && r.bottom < innerHeight - 40 })
  if (!word) return null
  const r = word.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: (r.top + r.bottom) / 2, top: r.top, p, w: Number(word.dataset.wordIndex) }
}, p)
const center = (page, selector) => page.evaluate(selector => {
  const el = [...document.querySelectorAll(selector)].find(e => e.getClientRects().length); if (!el) return null
  const r = el.getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 30), y: r.top + Math.min(r.height / 2, 9) }
}, selector)
// Owner feedback, Anders, 18 Dec 2026: "Dragging notes up/down should not have a horizontal line that follows in the
// text". The 2px drop line is gone: what is carried (the note's line, its number, its card) follows the pointer itself.
const dropShown = page => page.evaluate(() => { const carried = document.querySelector('[data-nr-carried]'); return !!carried && carried.style.transform.startsWith('translate3d') && !document.querySelector('[data-testid="nr-note-drop"], .nr-note-drop') })
const cardsOpen = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-card"]')].filter(el => el.getClientRects().length).length)

/** Press on `from`, carry to `to` in steps (checking the drop line on the way), then `finish` (up, or Escape then up). */
async function mouseDrag(page, from, to, finish = 'up') {
  await page.mouse.move(from.x, from.y); await page.mouse.down()
  await page.mouse.move(from.x + 3, from.y + 3, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.waitForTimeout(100)
  const shown = await dropShown(page)
  if (finish === 'escape') await page.keyboard.press('Escape')
  await page.mouse.up()
  await page.waitForTimeout(700)
  return shown
}

// ── The margin reader ───────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page, errors } = await open({ view: 'margin' })
  const start = await lineOf(page, 1)
  const sheet = await page.evaluate(() => document.querySelector('.continuous-reader-paper').getBoundingClientRect().right)
  await page.mouse.click(sheet + 160, start.y)
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await page.keyboard.type(NOTE); await page.waitForTimeout(500)
  await page.keyboard.press('Escape'); await page.waitForTimeout(600)
  const [before] = await notes(page)
  ok('margin: the note is saved on its paragraph', before?.paragraphIndex === 1, before)
  const handle = await center(page, '[data-testid="nr-margin-note"][data-kind="note"] .nr-margin-note-label')
  const target = await lineOf(page, 2)
  // Escape while carrying puts it back.
  const shownEsc = await mouseDrag(page, handle, { x: target.x, y: target.y }, 'escape')
  ok('margin: the note itself is carried with the pointer, and no line is drawn in the text', shownEsc)
  ok('margin: Escape puts the note back', (await notes(page))[0]?.paragraphIndex === 1, (await notes(page))[0])
  ok('margin: nothing is carried after Escape', !(await page.locator('[data-nr-carried]').count()))
  // Letting go over the header puts it back.
  await mouseDrag(page, handle, { x: 700, y: 25 })
  ok('margin: letting go over the header puts the note back', (await notes(page))[0]?.paragraphIndex === 1, (await notes(page))[0])
  ok('margin: a drag opens no card', (await cardsOpen(page)) === 0, await cardsOpen(page))
  // The real move.
  await page.mouse.move(handle.x, handle.y); await page.mouse.down()
  await page.mouse.move(target.x, target.y, { steps: 12 }); await page.waitForTimeout(150)
  await shot(page, 'margin-dragging.png')
  await page.mouse.up(); await page.waitForTimeout(800)
  const [after] = await notes(page)
  ok('margin: the note lands on the next paragraph, on the line let go over', after?.paragraphIndex === 2 && after.fromWord === target.w && after.toWord === target.w, after)
  ok('margin: the same note, its text kept', after?.id === before?.id && after?.note === NOTE, after)
  ok('margin: dropping opens no card', (await cardsOpen(page)) === 0, await cardsOpen(page))
  await shot(page, 'margin-dropped.png')
  await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page)
  const [reloaded] = await notes(page)
  ok('margin: after a reload the note is still on the next paragraph', reloaded?.paragraphIndex === 2 && reloaded.id === before?.id, reloaded)
  const rowTop = await page.evaluate(() => document.querySelector('[data-testid="nr-margin-note"][data-kind="note"]')?.getBoundingClientRect().top)
  const lineTop = (await lineOf(page, 2))?.top
  ok('margin: after a reload its line in the column stands level with the new paragraph', rowTop !== undefined && lineTop !== undefined && Math.abs(rowTop - (lineTop - 2)) < 30, { rowTop, lineTop })
  // A plain click on the line still opens the card.
  await page.click('[data-testid="nr-margin-note"][data-kind="note"]'); await page.waitForTimeout(600)
  ok('margin: a plain click on its line still opens the card', (await cardsOpen(page)) === 1)
  ok('margin: no page error', errors.length === 0, errors)
  await context.close()
}

// ── The spread ──────────────────────────────────────────────────────────────────────────────────────────────────────
{
  const { context, page, errors } = await open({ view: 'two-page' })
  const start = await lineOf(page, 1)
  const left = await page.evaluate(() => document.querySelector('[data-testid="nr-text"]').getBoundingClientRect().left)
  // The spread's margin starts no note since 18 Dec 2026 (owner: the pencil and its click are gone): the note is made
  // from a selection's pencil, on the same line.
  void left
  await page.mouse.move(start.x - 20, start.y); await page.mouse.down(); await page.mouse.move(start.x + 30, start.y, { steps: 5 }); await page.mouse.up()
  await page.waitForSelector('[data-testid="nr-selection-note"]', { timeout: 5000 })
  await page.click('[data-testid="nr-selection-note"]')
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await page.keyboard.type(NOTE); await page.waitForTimeout(500)
  await page.keyboard.press('Escape'); await page.waitForTimeout(600)
  const [before] = await notes(page)
  const handle = await center(page, '[data-testid="nr-margin-number"][data-kind="note"]')
  const target = await lineOf(page, 2)
  const shown = await mouseDrag(page, handle, target)
  ok('spread: the number itself is carried with the pointer, and no line is drawn in the text', shown)
  const [after] = await notes(page)
  ok('spread: the note lands on the next paragraph', after?.paragraphIndex === 2 && after.id === before?.id && after.note === NOTE, after)
  ok('spread: dropping opens no card', (await cardsOpen(page)) === 0)
  await shot(page, 'spread-dropped.png')
  await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page)
  ok('spread: after a reload the note is still on the next paragraph', (await notes(page))[0]?.paragraphIndex === 2, (await notes(page))[0])
  ok('spread: no page error', errors.length === 0, errors)
  await context.close()
}

// ── The phone: a long press on the card's label row, then a drag (a real touch) ───────────────────────────────────
{
  const { context, page, errors } = await open({ phone: true })
  await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 100 })
    const range = document.createRange(); range.setStart(words[0], 0); range.setEnd(words[3], words[3].childNodes.length)
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range)
    words[3].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 5000 })
  await page.click('[data-testid="nr-selection-note"]')
  await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 })
  await page.keyboard.type(NOTE); await page.waitForTimeout(600)
  const [before] = await notes(page)
  const head = await center(page, '[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-label"]')
  // A line below the note's passage, above the card: the next paragraph's first visible line if there is one.
  const target = await page.evaluate(() => {
    const card = document.querySelector('[data-testid="nr-card"][data-kind="note"]').getBoundingClientRect()
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .map(el => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width && r.top > 100 && r.bottom < card.top - 20)
    const from = Number(words[0].el.dataset.paragraphIndex)
    const next = words.find(({ el }) => Number(el.dataset.paragraphIndex) > from) ?? words[words.length - 1]
    // The first word of that line.
    const line = words.find(({ r, el }) => Math.abs(r.top - next.r.top) < 4 && el.dataset.paragraphIndex === next.el.dataset.paragraphIndex)
    return { x: line.r.left + line.r.width / 2, y: (line.r.top + line.r.bottom) / 2, p: Number(line.el.dataset.paragraphIndex), w: Number(line.el.dataset.wordIndex) }
  })
  const cdp = await context.newCDPSession(page)
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await touch('touchStart', head.x, head.y)
  await page.waitForTimeout(600)
  for (let i = 1; i <= 10; i++) { await touch('touchMove', head.x + (target.x - head.x) * i / 10, head.y + (target.y - head.y) * i / 10); await page.waitForTimeout(30) }
  const shown = await dropShown(page)
  await shot(page, 'phone-dragging.png')
  await touch('touchEnd'); await page.waitForTimeout(800)
  ok('phone: after a long press the card itself is carried with the finger, and no line is drawn in the text', shown)
  const [after] = await notes(page)
  ok('phone: the note lands on the line let go over (its passage is that line)', after?.paragraphIndex === target.p && after.fromWord === target.w && after.toWord > after.fromWord && (after.paragraphIndex !== before?.paragraphIndex || after.fromWord !== before?.fromWord) && after.id === before?.id && after.note === NOTE, after)
  ok('phone: no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
