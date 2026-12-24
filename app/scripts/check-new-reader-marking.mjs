#!/usr/bin/env node
/**
 * Slice S3's marking check (docs/design/reader-redesign/build/TESTS.md, S3 row): with the switch on, in the spread, the
 * margin reader and the phone page: select a passage → the new bar → highlight it → the mark is stored in production's
 * format and survives a reload → its bar → Remove → "highlight removed · Undo" → Undo brings it back. On the spread a
 * note too: the pencil → the note card → type → close → the passage is a note with its margin number; and a note from
 * the spread's outer margin (a click beside a line; never the gutter, folio, running head or turn button; no place
 * written; kept over a reload). Built dist
 * served on 127.0.0.1; every other host stubbed; headless.
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
import { frames, pause, until } from './lib/waits.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
// The whole paper is one polygon. Its third vertex is the point, reflected
// vertically when the card sits above the mark.
const noteTip = page => page.locator('[data-testid="nr-note-pointer"]').evaluate(el => {
  const box = el.getBoundingClientRect()
  const x = parseFloat(getComputedStyle(el).clipPath.split(',')[2])
  return { x: box.left + x, y: el.closest('.is-above') ? box.bottom : box.top }
})
const results = []
// Ready, and the marking module in (it loads after the first page, V3; the root says data-nr-marking="loading" until
// then, as the state page waits for it).
const markingReady = async page => {
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 20000 })
}
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 300) : ''}`) }

const LAYOUTS = [
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
  { name: 'margin', phone: false, query: 'layout=desktop&view=margin' },
  { name: 'phone', phone: true, query: 'layout=phone' },
]
const stored = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]') } catch { return [] } })
const drawnMarks = page => page.locator('[data-testid="nr-mark"]').count()
// What is stored and what is drawn, read together: a wait on both ends when the page shows what the store holds.
const storedAndDrawn = async page => ({ marks: await stored(page), drawn: await drawnMarks(page) })
// A note card closed: gone from the page, and two frames on, so what closing it wrote is in the store.
const noteCardGone = async page => { await until('the note card to close', () => page.locator('[data-testid="nr-card"][data-kind="note"]').count(), count => count === 0); await frames(page, 2) }

/** Select words of the first visible paragraph of the book text: a mouse drag on desktop, the system's selection on the phone. */
async function select(page, phone, first = 4, last = 9) {
  const at = await page.evaluate(({ first, last }) => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 })
    const from = words[first], to = words[last]
    if (!from || !to) return null
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
    return { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 }
  }, { first, last })
  if (!at) return false
  if (phone) {
    await page.evaluate(() => {
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
        .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 120 && r.bottom < innerHeight - 140 })
      const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[9], words[9].childNodes.length)
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range)
      words[9].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    })
  } else {
    await page.mouse.move(at.x0, at.y0); await page.mouse.down()
    await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  }
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 5000 }).then(() => true, () => false)
}

async function phonePalette(page, phase) {
  const bar = page.locator('[data-testid="nr-selection-bar"]')
  await bar.locator('[data-testid="nr-selection-actions"]').waitFor({ timeout: 5000 })
  ok(`phone: ${phase} palette fits a single row`, await bar.evaluate(el => {
    const box = el.getBoundingClientRect()
    return el.querySelectorAll('.nr-sel-row').length === 1 && el.querySelectorAll('.nr-sel-swatch').length === 5
      && box.height < 55 && [...el.querySelectorAll('button')].every(button => {
        const r = button.getBoundingClientRect()
        return r.width > 0 && r.left >= box.left && r.right <= box.right && Math.abs(r.top + r.height / 2 - box.top - box.height / 2) < 2
      })
  }))
  await bar.locator('[data-testid="nr-selection-actions"]').tap()
  ok(`phone: ${phase} actions replace colours`, await bar.locator('[data-testid="nr-selection-explain"]').isVisible()
    && await bar.locator('.nr-sel-swatch').count() === 0)
  for (const [action, label] of Object.entries({ ask: 'Ask', explain: 'Explain', simplify: 'Simplify', more: '···' })) {
    const button = bar.locator(`[data-testid="nr-selection-${action}"]`)
    ok(`phone: ${phase} actions include ${action}`, await button.isVisible() && await button.innerText() === label
      && (action !== 'more' || await button.getAttribute('aria-label') === 'More'))
  }
  await bar.locator('[data-testid="nr-selection-palette"]').tap()
}

for (const layout of LAYOUTS) {
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: handoffAt('moby-dick', 1, 2) } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await markingReady(page)
  await page.waitForTimeout(1500)
  const place = await page.evaluate(() => localStorage.getItem('tinct-lab-position'))

  ok(`${layout.name}: a selection opens the new bar`, await select(page, layout.phone))
  // The phone's bar of a new selection is one row like the desktop's (owner ruling 11 Dec 2026: "the normal pop-up
  // only"): its highlighter, no row of colours until the passage is highlighted.
  if (layout.phone) ok('phone: a new selection\'s bar is one row, no colours', await page.locator('[data-testid="nr-selection-bar"] [data-testid^="nr-selection-color-"]').count() === 0
    && await page.locator('[data-testid="nr-selection-bar"] .nr-sel-row').count() === 1)
  await page.click('[data-testid="nr-selection-highlight"]')
  let marks = (await until(`${layout.name}: the highlight to be stored and its mark drawn`, () => storedAndDrawn(page), got => got.marks.length === 1 && got.drawn === 1)).marks
  ok(`${layout.name}: the highlight is stored in production's format`, marks.length === 1 && typeof marks[0].color === 'string' && Number.isInteger(marks[0].fromWord) && !('noteOnly' in marks[0]), marks)
  ok(`${layout.name}: the mark is drawn and named`, await page.locator('[data-testid="nr-mark"]').count() === 1)
  await pause(page, 400)
  if (layout.phone) await phonePalette(page, 'fresh')
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 300)

  await page.reload({ waitUntil: 'domcontentloaded' })
  await markingReady(page)
  await until(`${layout.name}: the saved highlight to be drawn after a reload`, () => drawnMarks(page), count => count === 1)
  ok(`${layout.name}: the highlight survives a reload`, await page.locator('[data-testid="nr-mark"]').count() === 1)

  await pause(page, 1500)
  await page.locator('[data-testid="nr-mark"]').first().click()
  const bar = await page.waitForSelector('[data-testid="nr-selection-remove"]', { timeout: 5000 }).then(() => true, () => false)
  ok(`${layout.name}: a click on the highlight opens its bar with Remove`, bar)
  if (bar) {
    if (layout.phone) await phonePalette(page, 'saved')
    await page.click('[data-testid="nr-selection-remove"]')
    // "At once": well inside the undo line's own time (3 s here, where the fixed wait gave it 300 ms).
    await until(`${layout.name}: Remove to take the highlight out of the store and off the page`, () => storedAndDrawn(page), got => got.marks.length === 0 && got.drawn === 0, { timeout: 3000 })
    ok(`${layout.name}: Remove takes it away at once`, (await stored(page)).length === 0 && await page.locator('[data-testid="nr-mark"]').count() === 0)
    const line = await page.locator('[data-testid="nr-notice"][data-notice="removed"]').innerText().catch(() => '')
    ok(`${layout.name}: "highlight removed · Undo" shows`, line.replace(/\s+/g, ' ').trim() === 'highlight removed · Undo', line)
    await pause(page, 300)
    await page.click('[data-testid="nr-notice-action"]').catch(() => {})
    await until(`${layout.name}: Undo to bring the highlight back`, () => stored(page), marks => marks.length === 1)
    ok(`${layout.name}: undo brings it back`, (await stored(page)).length === 1)
  }

  if (layout.name === 'spread') {
    await pause(page, 400)
    await page.mouse.click(5, 300)
    ok('spread: a second selection opens the bar', await select(page, false))
    // The words just highlighted are part of it; pick the pencil.
    await page.click('[data-testid="nr-selection-note"]')
    const card = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
    ok('spread: the pencil opens the note card with the cursor in it', card && await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'nr-card-input'))
    await page.keyboard.type('Needles point north')
    await page.waitForTimeout(300)
    await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]')
    marks = (await until('spread: the note to be saved and numbered', async () => ({ marks: await stored(page), numbers: await page.locator('[data-testid="nr-margin-number"][data-kind="note"]').count() }), got => got.marks.some(mark => mark.note === 'Needles point north') && got.numbers >= 1)).marks
    ok('spread: the note is saved as production saves it', marks.some(mark => mark.note === 'Needles point north'), marks.map(mark => mark.note))
    await page.locator('.nr-note-card').waitFor({ state: 'detached', timeout: 3000 })
    const marker = page.locator('[data-testid="nr-margin-number"][data-kind="note"]').first()
    await marker.click()
    await pause(page, 400)
    const ink = await marker.locator('.nr-longhand').boundingBox()
    const tip = await noteTip(page)
    ok('spread: a saved selection note reopens from the handwritten mark', ink &&
      Math.abs(tip.x - ink.x - ink.width / 2) <= 1 && Math.abs(tip.y - ink.y - ink.height / 2) <= 1, { tip, ink })
    await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]')
    await pause(page, 400)

    // A highlight the reader had is never lost to a note card closed empty (production removes only the marks a note
    // made: closePhoneCard `created && !note`). 1: the note's text cleared, the card minimised.
    const before = (await stored(page)).length
    await pause(page, 500)
    await page.locator('[data-testid="nr-mark"]').first().click()
    const opened = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
    await page.click('[data-testid="nr-card-input"]'); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.press('Backspace')
    await page.waitForTimeout(300)
    await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]')
    marks = await until('spread: the emptied note to be saved without its text', () => stored(page), marks => marks.length === before && marks.every(mark => !mark.note?.trim()))
    ok('spread: a note emptied and closed leaves its highlight', opened && marks.length === before && marks.every(mark => !mark.note?.trim()), marks.map(mark => ({ id: mark.id, note: mark.note })))
    // 2: the pencil on a saved highlight, then Escape.
    await pause(page, 500)
    await page.mouse.click(5, 300)
    await page.locator('[data-testid="nr-mark"]').first().click()
    const pencil = await page.waitForSelector('[data-testid="nr-selection-note"]', { timeout: 5000 }).then(() => true, () => false)
    if (pencil) await page.click('[data-testid="nr-selection-note"]')
    await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).catch(() => {})
    await page.keyboard.press('Escape'); await noteCardGone(page)
    ok('spread: the pencil on a saved highlight, closed empty, leaves the highlight', pencil && (await stored(page)).length === before, (await stored(page)).length)
    await page.reload({ waitUntil: 'domcontentloaded' }); await markingReady(page)
    await until('spread: the saved highlights to be drawn after a reload', () => storedAndDrawn(page), got => got.marks.length === before && got.drawn === before)
    ok('spread: and it is still there after a reload', (await stored(page)).length === before && await page.locator('[data-testid="nr-mark"]').count() === before)

    // The undo line brings back what it removed, even after another change (R-111).
    await pause(page, 1500)
    await page.locator('[data-testid="nr-mark"]').first().click()
    await page.waitForSelector('[data-testid="nr-selection-remove"]', { timeout: 5000 }).catch(() => {})
    await page.click('[data-testid="nr-selection-remove"]').catch(() => {})
    await page.waitForTimeout(300)
    const removedWords = before === 1 && marks[0] ? `${marks[0].paragraphIndex}:${marks[0].fromWord}:${marks[0].toWord}` : null
    await page.mouse.click(5, 300)
    const other = await select(page, false, 12, 15)
    if (other) await page.click('[data-testid="nr-selection-highlight"]').catch(() => {})
    await page.waitForTimeout(400)
    // The new highlight's bar is still open; Escape closes it (a click outside would only close it).
    await page.keyboard.press('Escape'); await page.waitForTimeout(200)
    await page.click('[data-testid="nr-notice-action"]').catch(() => {})
    marks = await until('spread: Undo to bring back the removed highlight beside the new one', () => stored(page), marks => marks.length === before + 1)
    // Restored marks may come back under a new id (useLabHighlights restore, after a tombstone): compare the words.
    ok('spread: undo brings back the removed highlight after another highlight was made', other && marks.length === before + 1 && (!removedWords || marks.some(mark => `${mark.paragraphIndex}:${mark.fromWord}:${mark.toWord}` === removedWords)), marks.map(mark => mark.id))
  }
  ok(`${layout.name}: the reading place is still stored`, !!(await page.evaluate(() => localStorage.getItem('tinct-lab-position'))) || !place)
  ok(`${layout.name}: no page error`, errors.length === 0, errors)
  await context.close()
}

// A new note in every layout (R-094; rule 5.5): the pencil on a fresh selection opens S3's note card (beside the
// passage on the spread, in the notes column of the margin reader, at the foot on the phone), and once it holds text the
// passage is drawn with the note's underline, not the marker, at once (no resize or other repaint) and after a reload.
const noteDrawing = (page, id) => page.evaluate(id => ({
  underline: document.querySelectorAll(`.nr-note-underline[data-highlight-id="${CSS.escape(id)}"]`).length,
  stroke: document.querySelectorAll(`.lab-highlight-stroke[data-highlight-id="${CSS.escape(id)}"]`).length,
}), id)
for (const layout of LAYOUTS) {
  const context = await readerContext(browser, origin, { phone: layout.phone, init: { handoff: handoffAt('moby-dick', 1, 2) } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${layout.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await markingReady(page)
  await page.waitForTimeout(1500)
  const viewport = page.viewportSize()
  ok(`${layout.name}: a fresh selection opens the bar (new note)`, await select(page, layout.phone, 20, 26))
  await page.click('[data-testid="nr-selection-note"]')
  const card = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
  ok(`${layout.name}: the pencil opens the note card with the cursor in it`, card && await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'nr-card-input'))
  await page.keyboard.type('A note of my own')
  await page.waitForTimeout(400)
  await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]').catch(() => {})
  const marks = await until(`${layout.name}: the new note to be saved`, () => stored(page), marks => marks.length === 1 && marks[0].note === 'A note of my own')
  const note = marks.find(mark => mark.note === 'A note of my own')
  ok(`${layout.name}: the new note is saved as production saves it`, !!note && marks.length === 1, marks.map(mark => ({ note: mark.note, color: mark.color })))
  // "At once": the underline is there with the saved note (3 s, where the fixed wait before the read gave both 800 ms).
  const drawn = note ? await until(`${layout.name}: the new note's underline to be drawn`, () => noteDrawing(page, note.id), drawing => drawing.underline > 0, { timeout: 3000 }) : null
  ok(`${layout.name}: the new note is drawn with its underline at once, not the marker`, !!drawn && drawn.underline > 0 && drawn.stroke === 0, drawn)
  ok(`${layout.name}: (nothing resized the window)`, JSON.stringify(page.viewportSize()) === JSON.stringify(viewport))
  await page.reload({ waitUntil: 'domcontentloaded' }); await markingReady(page)
  const reloaded = note ? await until(`${layout.name}: the note's underline to be drawn after a reload`, () => noteDrawing(page, note.id), drawing => drawing.underline > 0) : null
  ok(`${layout.name}: after a reload the note is still drawn with its underline`, !!reloaded && reloaded.underline > 0 && reloaded.stroke === 0, reloaded)
  ok(`${layout.name}: no page error (new note)`, errors.length === 0, errors)
  await context.close()
}

// A new note from the spread's outer margin (owner request, 10 Dec 2026; NrSpreadMarginNote): a click beside a line opens
// S3's note card on that line, saved as the pencil saves it; the inner gutter, the folio, the running head and the
// page-turn buttons do not; a line with a number opens that number's note; nothing writes the reading place; a reload
// keeps the note. The margin reader is unchanged (no hint). Since 18 Dec 2026 no pencil is drawn beside the hovered line
// (owner: "when you click in the margin in the 2-page spread, you see this small little pencil. Can we just remove
// that?" ... "I meant remove only the icon. The click should still work.").
{
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 2, 8) } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await markingReady(page)
  await page.waitForTimeout(1500)
  await page.evaluate(() => {
    const native = Storage.prototype.setItem
    window.__qaPlaceWrites = 0
    Storage.prototype.setItem = function (key, value) {
      if (this === window.localStorage && key === 'tinct-lab-position') window.__qaPlaceWrites += 1
      return native.call(this, key, value)
    }
  })
  const placeOf = () => page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return `${root?.dataset.chapter}:${root?.dataset.place}` })
  // The spread's geometry and a line of the right page a third of the way down: its first and last word and its middle.
  const geo = await page.evaluate(() => {
    const box = el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
    const columns = [...document.querySelectorAll('[data-testid="nr-text"]')].filter(c => c.getBoundingClientRect().width)
    const pages = { left: box(document.querySelector('[data-testid="nr-page-left"]')), right: box(document.querySelector('[data-testid="nr-page-right"]')) }
    const col = columns[columns.length - 1], text = box(col)
    const rects = [...col.querySelectorAll('[data-testid="lab-word"]')].flatMap(word => [...word.getClientRects()].map(r => ({ p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex), mid: (r.top + r.bottom) / 2, h: r.height })))
    const first = rects.find(r => r.mid > text.top + (text.bottom - text.top) / 3)
    const line = rects.filter(r => Math.abs(r.mid - first.mid) < first.h / 2)
    const last = line.reduce((a, b) => (b.p > a.p || (b.p === a.p && b.w > a.w) ? b : a))
    const folio = document.querySelector('[data-testid="nr-folio-right"]') ?? document.querySelector('.nr-folio')
    const head = document.querySelector('[data-testid="nr-running-head-right"]') ?? document.querySelector('.nr-running-head')
    return { columns: columns.map(box), pages, text, y: first.mid, from: { p: first.p, w: first.w }, to: { p: last.p, w: last.w },
      folio: folio ? box(folio) : null, head: head ? box(head) : null }
  })
  const hint = () => page.evaluate(() => { const el = document.querySelector('[data-testid="nr-margin-new-hint"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { side: el.dataset.side, mid: (r.top + r.bottom) / 2, left: r.left } })
  const cards = () => page.locator('[data-testid="nr-card"]').count()
  const x = (geo.text.right + geo.pages.right.right) / 2
  const before = await placeOf()
  await page.mouse.move(x, geo.y + 2, { steps: 4 })
  // No pencil is drawn beside the line (owner, Anders, 18 Dec 2026: "I meant remove only the icon. The click should still
  // work."); the pointer is a hand there, and the click starts the note as before.
  await page.waitForTimeout(400)
  ok('spread margin: hovering the outer margin beside a line shows no pencil; the pointer is a hand', !(await hint()) && await page.locator('[data-testid="nr-margin-new-hint"]').count() === 0 && await page.evaluate(() => document.documentElement.getAttribute('data-nr-margin-note') === 'line'))
  // Not a note: the inner gutter, the running head, the folio, the room by the page and the page-turn button.
  const misses = []
  const tryAt = async (name, px, py) => {
    await page.mouse.move(px, py, { steps: 2 }); await page.waitForTimeout(120)
    const hinted = !!(await hint())
    await page.mouse.click(px, py); await page.waitForTimeout(400)
    if (hinted || await cards() > 0 || (await stored(page)).length > 0) misses.push(name)
    await page.keyboard.press('Escape'); await page.waitForTimeout(150)
  }
  await pause(page, 250)
  await tryAt('the binding', geo.pages.right.left + 1, geo.y)
  const blankNote = async (label, px, py) => {
    await page.mouse.click(px, py)
    const field = page.locator('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-input"]')
    await field.waitFor({ state: 'visible', timeout: 5000 })
    ok(`spread: ${label} opens a focused note`, await field.evaluate(el => document.activeElement === el))
    await page.keyboard.press('Escape')
    await field.waitFor({ state: 'hidden' })
    await pause(page, 300)
    ok(`spread: closing the empty ${label} note leaves no mark`, (await stored(page)).length === 0)
  }
  await blankNote('blank paper near the spine (right)', geo.pages.right.left + 12, geo.y)
  await blankNote('blank paper near the spine (left)', geo.pages.left.right - 12, geo.y)
  if (geo.head) await tryAt('the running head', (geo.head.left + geo.head.right) / 2, (geo.head.top + geo.head.bottom) / 2)
  else await blankNote('the head margin above the text block', (geo.text.left + geo.text.right) / 2, (geo.pages.right.top + geo.text.top) / 2)
  if (geo.folio) await blankNote('beside the printed folio', geo.text.right - 24, (geo.folio.top + geo.folio.bottom) / 2)
  if (geo.folio) await tryAt('the folio', (geo.folio.left + geo.folio.right) / 2, (geo.folio.top + geo.folio.bottom) / 2)
  await blankNote('the outer margin below the text block (folio band)', x, geo.text.bottom + 14)
  await tryAt('the room beside the page', geo.pages.right.right + 6, geo.y)
  ok('spread margin: the gutter, running head, folio and room start no note', misses.length === 0, misses)

  await page.evaluate(() => { window.__qaPlaceWrites = 0 })
  await page.mouse.move(x, geo.y + 2, { steps: 2 }); await page.waitForTimeout(150)
  await page.mouse.click(x, geo.y + 2)
  const card = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
  ok('spread margin: a click opens S3\'s "your note" card with the cursor in it', card && await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'nr-card-input'))
  const checkTip = async label => {
    await pause(page, 400)
    const tip = await noteTip(page)
    ok(label, Math.abs(tip.x - x) <= 1 && Math.abs(tip.y - geo.y - 2) <= 1, { tip, x, y: geo.y + 2 })
  }
  await checkTip('spread: pointer lands on the click')
  await page.keyboard.type('From the margin')
  await page.waitForTimeout(300)
  // The note card closes with its × (owner ruling 10 Dec 2026, #1032: one note card, no minimise).
  await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]').catch(() => {})
  let marks = (await until('spread margin: the note to be saved and numbered', async () => ({ marks: await stored(page), numbers: await page.locator('[data-testid="nr-margin-number"][data-kind="note"]').count() }), got => got.marks.length === 1 && got.marks[0].note === 'From the margin' && got.numbers === 1)).marks
  const note = marks.find(mark => mark.note === 'From the margin')
  const paintedStrokes = await page.locator('.lab-highlight-stroke, .nr-note-underline').count()
  ok('spread margin: the note anchors on the clicked line as a highlight-free point note [owner ruling 14 Dec 2026]', !!note && marks.length === 1 && note.chapterNumber === 2
    && note.paragraphIndex === geo.from.p && note.fromWord === geo.from.w && note.endParagraphIndex === geo.from.p && note.toWord === geo.from.w
    && paintedStrokes === 0 && note.editionKey === 'original-en', { note, paintedStrokes, line: { from: geo.from, to: geo.to } })
  const numberAt = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-number"][data-kind="note"]')].map(el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, x: r.left + r.width / 2, y: r.top + r.height / 2 } }))
  let numbers = await numberAt()
  ok('spread margin: its gold number stands beside the line', numbers.length === 1 && Math.abs(numbers[0].top - geo.y) < 20 && numbers[0].left > geo.text.right, numbers)
  ok('spread margin: the saved number is centred on the click', numbers.length === 1 && Math.abs(numbers[0].x - x) <= 1 && Math.abs(numbers[0].y - geo.y - 2) <= 1, numbers)
  // The line now has a number: no hint there, and a click beside it opens that note (no second note).
  await pause(page, 700)
  await page.mouse.move(x + 6, geo.y + 2, { steps: 2 }); await page.waitForTimeout(200)
  const hintOnNumbered = await hint()
  await page.mouse.click(x + 6, geo.y + 2)
  const reopened = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
  const reopenedText = reopened ? await page.locator('[data-testid="nr-card-input"]').innerText().catch(() => '') : ''
  await page.keyboard.press('Escape'); await noteCardGone(page)
  ok('spread margin: beside a numbered line there is no pencil and a click opens that note', !hintOnNumbered && reopened && reopenedText.includes('From the margin') && (await stored(page)).length === 1, { hintOnNumbered, reopenedText })
  // The number itself keeps opening its note.
  await pause(page, 400)
  await page.locator('[data-testid="nr-margin-number"][data-kind="note"]').first().click()
  const byNumber = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
  await checkTip('spread: reopening by number preserves the original click')
  await page.keyboard.press('Escape'); await noteCardGone(page)
  ok('spread margin: the number still opens its note', byNumber && (await stored(page)).length === 1)
  // A note started in the margin and closed empty leaves nothing (the pencil's `created` rule).
  const other = await page.evaluate(({ y }) => {
    const cols = [...document.querySelectorAll('[data-testid="nr-text"]')].filter(c => c.getBoundingClientRect().width)
    const col = cols[0], box = col.getBoundingClientRect()
    const r = [...col.querySelectorAll('[data-testid="lab-word"]')].map(w => w.getBoundingClientRect()).find(r => r.top > y + 60)
    return r ? { y: (r.top + r.bottom) / 2, left: box.left } : null
  }, { y: geo.y })
  if (other) {
    const lx = (geo.pages.left.left + other.left) / 2
    await pause(page, 400)
    await page.mouse.move(lx, other.y, { steps: 2 })
    await pause(page, 300)
    await pause(page, 150)
    await page.mouse.click(lx, other.y)
    const opened = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
    await page.keyboard.press('Escape'); await noteCardGone(page)
    ok('spread margin: the left page\'s outer margin works too, and a note closed empty leaves nothing', opened && (await stored(page)).length === 1, { opened, marks: (await stored(page)).length })
  }
  const writes = await page.evaluate(() => window.__qaPlaceWrites)
  ok('spread margin: no reading place is written and the place is unchanged', writes === 0 && await placeOf() === before, { writes, before, after: await placeOf() })
  // The page-turn button turns the page and starts no note.
  const next = page.locator('.lab-page-next').first()
  if (await next.isVisible().catch(() => false)) {
    await pause(page, 500)
    await next.click(); await page.waitForTimeout(900)
    ok('spread margin: the page-turn button starts no note', await cards() === 0 && (await stored(page)).length === 1)
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(900)
  }
  await page.reload({ waitUntil: 'domcontentloaded' }); await markingReady(page)
  await until('spread margin: the saved note and its number to be drawn after a reload', async () => ({ marks: (await stored(page)).length, numbers: (await numberAt()).length }), got => got.marks === 1 && got.numbers >= 1)
  marks = await stored(page)
  numbers = await numberAt()
  ok('spread margin: after a reload the note and its number are still there', marks.length === 1 && marks[0].note === 'From the margin' && numbers.length >= 1, { marks: marks.length, numbers })
  ok('spread margin: no page error', errors.length === 0, errors)
  await context.close()
}
{
  // The margin reader's blank notes column (SourceMarginRail onBlankNote): with the switch on, a click there opens S3's
  // note card in the column on the line beside the click, a real range of that line's words (as on the spread), not
  // production's rail card and not a point. No spread pencil there; no place written; kept over a reload.
  const context = await readerContext(browser, origin, { init: { handoff: handoffAt('moby-dick', 2, 8) } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=margin&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await markingReady(page)
  await page.waitForTimeout(1500)
  await page.evaluate(() => {
    const native = Storage.prototype.setItem
    window.__qaPlaceWrites = 0
    Storage.prototype.setItem = function (key, value) {
      if (this === window.localStorage && key === 'tinct-lab-position') window.__qaPlaceWrites += 1
      return native.call(this, key, value)
    }
  })
  const placeOf = () => page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return `${root?.dataset.chapter}:${root?.dataset.place}` })
  const geo = await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
    const first = words.find(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 380 && r.bottom < innerHeight - 200 })
    const r = first.getClientRects()[0], mid = (r.top + r.bottom) / 2
    const line = words.filter(word => word.dataset.paragraphIndex === first.dataset.paragraphIndex && [...word.getClientRects()].some(b => b.width && Math.abs((b.top + b.bottom) / 2 - mid) < r.height / 2))
      .map(word => Number(word.dataset.wordIndex))
    const sheet = (first.closest('[data-testid="nr-sheet"]') ?? first.closest('[data-testid="nr-text"]')).getBoundingClientRect()
    return { y: mid, x: sheet.right + 120, p: Number(first.dataset.paragraphIndex), from: Math.min(...line), to: Math.max(...line) }
  })
  await page.mouse.move(geo.x, geo.y, { steps: 3 }); await page.waitForTimeout(250)
  ok('margin reader: no spread pencil in its margin', await page.locator('[data-testid="nr-margin-new-hint"]').count() === 0)
  const before = await placeOf()
  await page.mouse.click(geo.x, geo.y)
  const card = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"].is-margin', { timeout: 5000 }).then(() => true, () => false)
  ok('margin reader: a click in the blank margin opens S3\'s "your note" card in the notes column, the cursor in it',
    card && await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'nr-card-input'))
  ok('margin reader: production\'s rail note card does not open', await page.locator('.lab-pcard-note').count() === 0)
  await page.keyboard.type('Margin reader note')
  await page.waitForTimeout(300)
  // The note card closes with its × (owner ruling 10 Dec 2026, #1032: one note card, no minimise).
  await page.click('[data-testid="nr-card"][data-kind="note"] [data-testid="nr-card-close"]').catch(() => {})
  let marks = (await until('margin reader: the note to be saved and numbered in the notes column', async () => ({ marks: await stored(page), numbered: await page.locator('[data-testid="nr-margin-note"][data-kind="note"]').count() }), got => got.marks.length === 1 && got.marks[0].note === 'Margin reader note' && got.numbered === 1)).marks
  const note = marks.find(mark => mark.note === 'Margin reader note')
  const paintedStrokes = await page.locator('.lab-highlight-stroke, .nr-note-underline').count()
  ok('margin reader: the note anchors on the clicked line as a highlight-free point note [owner ruling 14 Dec 2026]', !!note && marks.length === 1 && note.chapterNumber === 2
    && note.paragraphIndex === geo.p && note.endParagraphIndex === geo.p && note.fromWord === geo.from && note.toWord === geo.from
    && paintedStrokes === 0, { note, paintedStrokes, line: geo })
  ok('margin reader: the note stands numbered in the notes column', await page.locator('[data-testid="nr-margin-note"][data-kind="note"]').count() === 1)
  // A blank-margin note closed empty leaves nothing.
  await pause(page, 800)
  await page.mouse.click(geo.x, geo.y + 120)
  const second = await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]', { timeout: 5000 }).then(() => true, () => false)
  await page.keyboard.press('Escape'); await noteCardGone(page)
  ok('margin reader: a blank-margin note closed empty leaves nothing', second && (await stored(page)).length === 1, (await stored(page)).length)
  const writes = await page.evaluate(() => window.__qaPlaceWrites)
  ok('margin reader: no reading place is written and the place is unchanged', writes === 0 && await placeOf() === before, { writes, before, after: await placeOf() })
  await page.reload({ waitUntil: 'domcontentloaded' }); await markingReady(page)
  await until('margin reader: the saved note to be drawn, numbered, after a reload', async () => ({ marks: (await stored(page)).length, numbered: await page.locator('[data-testid="nr-margin-note"][data-kind="note"]').count() }), got => got.marks === 1 && got.numbered === 1)
  marks = await stored(page)
  ok('margin reader: after a reload the note is still there, numbered', marks.length === 1 && marks[0].note === 'Margin reader note'
    && await page.locator('[data-testid="nr-margin-note"][data-kind="note"]').count() === 1)
  ok('margin reader: no page error (blank-margin note)', errors.length === 0, errors)
  await context.close()
}

await browser.close()
await close()
const passed = results.filter(Boolean).length
console.log(`${passed} of ${results.length} checks passed`)
process.exit(passed === results.length ? 0 : 1)
