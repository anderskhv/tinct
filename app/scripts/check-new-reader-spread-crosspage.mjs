#!/usr/bin/env node
/**
 * A highlight across a spread on the desktop two-page spread (owner, 16 Dec 2026, Philippians 2:6–8: "I can't
 * highlight across a page in two page spread"; the selection stopped at the right page's last line). The phone's
 * cross-page highlight (check-new-reader-cross-page-highlight.mjs, rule 11.4a) brought to the spread:
 *   D1  a mouse drag held below the right page's last line turns to the next spread and keeps extending: marked, one
 *       highlight from the first spread to the next; the selection bar stands at the range's end; the highlight is
 *       drawn on both spreads and again after a reload
 *   D2  the other way: a drag held above the left page's first line turns back a spread; marked, one highlight
 *   D3  a drag held at the spread's outer right edge still turns and keeps extending (the turn the spread had before)
 *   D4  the keyboard and the mouse: a selection on the right page's last line, Shift+ArrowRight past the spread's last
 *       word turns to the next spread with the selection carried on; Shift+click on a word there extends it; marked,
 *       one highlight; Shift+ArrowLeft back across the spread shortens it again
 * Built dist, every /api/ and every other host stubbed; headless; 1440 x 900. Engines: chromium, and webkit with
 * TINCT_SPREAD_WEBKIT=1. Run: npm run build && node scripts/check-new-reader-spread-crosspage.mjs
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const SHOTS = process.env.SPREAD_CROSSPAGE_SHOTS || ''
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-spread-crosspage: ${error.message}`); process.exit(2) })
const engines = [['chromium', chromium], ...(process.env.TINCT_SPREAD_WEBKIT === '1' ? [['webkit', webkit]] : [])]
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

/** In the page: the spread's words on screen, with their places, centres and whether a saved highlight paints them. */
const spreadWords = () => {
  const passage = document.querySelector('.lab-page-wrap[data-nr-surface] > .lab-passage')
  const left = document.querySelector('.nr-page.is-left')?.getBoundingClientRect()
  return passage ? [...passage.querySelectorAll('[data-testid="lab-word"]')].filter(word => !word.closest('.lab-opening-passage')).map(word => {
    const box = word.getBoundingClientRect()
    return { p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex), text: word.textContent, x: box.left + box.width / 2, y: box.top + box.height / 2, top: box.top, bottom: box.bottom, right: box.right, h: box.height, width: box.width,
      side: left && box.left + box.width / 2 < left.right ? 'left' : 'right', marked: /\bis-hl-/.test(word.className) }
  }).filter(word => word.width > 0 && word.right > 0 && word.x < innerWidth) : []
}
const words = page => page.evaluate(spreadWords)
const marks = page => page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').filter(mark => mark.bookId === 'moby-dick'))
const plain = word => /^[a-z]{3,}[,;.]?$/i.test(word.text)
const order = (p, w) => p * 1e5 + w
const span = mark => `${mark.paragraphIndex}:${mark.fromWord}–${mark.endParagraphIndex}:${mark.toWord}`
const covers = (mark, start, end) => !!mark && order(mark.paragraphIndex, mark.fromWord) <= order(start.p, start.w) && order(mark.endParagraphIndex, mark.toWord) > order(end.p, end.w)
const sameSpread = (a, b) => a[0] && b[0] && a[0].p === b[0].p && a[0].w === b[0].w

async function open(browser, handoff) {
  const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: { handoff } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2200)
  return { context, page, errors }
}
// A hyphenated word (e.g. “pedestrian” in Linux Chromium) can span two lines.
// Its union box is a column wide and its centre falls on blank paper, which
// belongs to Longhand. Keep the chosen source word and press its printed ink.
async function pressWord(page, start, label) {
  const point = await page.evaluate(({ p, w }) => {
    const word = document.querySelector(`.lab-page-wrap[data-nr-surface] > .lab-passage [data-testid="lab-word"][data-paragraph-index="${p}"][data-word-index="${w}"]`)
    const rect = Array.from(word?.getClientRects() || []).find(r => r.width > 0 && r.height > 0)
    if (!rect) return null
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
    return { x, y, hit: word.contains(document.elementFromPoint(x, y)) }
  }, start)
  ok(`${label}: the press hits the chosen word “${start.text}”`, point?.hit, { start, point })
  if (!point?.hit) throw new Error(`${label}: no ink at the drag origin`)
  await page.mouse.move(point.x, point.y)
  await page.mouse.down()
  return point
}
/** Hold the mouse at (x, y), nudging it as a hand does, long enough for the edge hold to turn. */
const hold = async (page, x, y) => { for (let i = 0; i < 8; i++) { await page.mouse.move(x + (i % 2), y); await page.waitForTimeout(140) } await page.waitForTimeout(500) }
const turn = async (page, key) => { await page.keyboard.press(key); await page.waitForTimeout(1600) }
const markIt = async page => {
  const colour = page.locator('[data-testid^="nr-selection-color-"]').first()
  if (await colour.count()) await colour.click(); else await page.getByTestId('nr-selection-highlight').click()
  await page.waitForTimeout(700)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
}
/** The selection bar's box, or null. */
const bar = page => page.evaluate(() => { const el = document.querySelector('[data-testid="nr-selection-bar"]'); if (!el) return null; const b = el.getBoundingClientRect(); return b.width ? { left: b.left, right: b.right, top: b.top, bottom: b.bottom } : null })
/** The bar stands by the range's end word: within 160 px of it, on the same page. */
const barAt = (box, word) => !!box && !!word && Math.abs((box.top + box.bottom) / 2 - word.y) < 160 && word.x > box.left - 400 && word.x < box.right + 400
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name) }) }

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true })
  // D1. Held below the right page's last line; then back a spread, and a reload.
  {
    const { context, page, errors } = await open(browser, handoffAt('moby-dick', 1, 3, 0))
    const first = await words(page)
    const right = first.filter(word => word.side === 'right')
    const last = right.at(-1)
    const start = right.filter(word => plain(word) && word.y < last.y - 40 && word.y > last.y - 110).at(-1)
    const press = await pressWord(page, start, `${name} D1`)
    await page.mouse.move(press.x + 20, press.y + 4, { steps: 3 })
    await page.mouse.move(last.x, last.y, { steps: 5 })
    await page.mouse.move(last.x - 30, last.bottom + 22, { steps: 4 })
    await hold(page, last.x - 30, last.bottom + 22)
    const second = await words(page)
    const turned = !sameSpread(first, second)
    ok(`${name} D1: a selection held below the right page's last line turns to the next spread`, turned, { before: first[0], after: second[0] })
    const end = second.filter(word => word.side === 'left' && plain(word) && word.y > second[0].y + 60)[0]
    if (turned && end) {
      await page.mouse.move(end.x, end.y, { steps: 6 })
      await page.mouse.move(end.x + 1, end.y)
      await page.mouse.up()
      await page.waitForTimeout(700)
      const box = await bar(page)
      ok(`${name} D1: the selection bar shows at the range's end, "${end.text}" on the next spread`, barAt(box, end), { box, end })
      await shot(page, `${name}-D1-selected.png`)
      await markIt(page)
      const saved = await marks(page)
      const one = saved.length === 1 ? saved[0] : null
      ok(`${name} D1: marked, one highlight from "${start.text}" on the first spread to "${end.text}" on the next`, covers(one, start, end), { saved: saved.map(span), start, end })
      const here = await words(page)
      ok(`${name} D1: the highlight is drawn on the next spread, up to "${end.text}"`,
        here.filter(word => order(word.p, word.w) <= order(end.p, end.w)).every(word => word.marked) && here.some(word => word.marked), here.slice(0, 4))
      await turn(page, 'ArrowLeft')
      const back = await words(page)
      const tail = back.filter(word => order(word.p, word.w) >= order(start.p, start.w))
      ok(`${name} D1: and on the spread before, from "${start.text}" to the right page's foot`, sameSpread(back, first) && tail.length > 0 && tail.every(word => word.marked), { back: back[0], tail: tail.slice(0, 3) })
      await shot(page, `${name}-D1-before-spread.png`)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.waitForTimeout(2500)
      const reloaded = await marks(page)
      const after = await words(page)
      ok(`${name} D1: after a reload the one highlight is kept and drawn`, reloaded.length === 1 && span(reloaded[0]) === span(one ?? {}) && after.some(word => word.marked), { saved: reloaded.map(span), shown: after.filter(word => word.marked).length })
    } else ok(`${name} D1: a word to end on`, false)
    ok(`${name} D1: no page errors`, errors.length === 0, errors)
    await context.close()
  }
  // D2. Backward: from the left page of the next spread, held above its first line.
  {
    const { context, page } = await open(browser, handoffAt('moby-dick', 1, 3, 0))
    const opening = await words(page)
    await turn(page, 'ArrowRight')
    const first = await words(page)
    const left = first.filter(word => word.side === 'left')
    const start = left.filter(word => plain(word) && word.y > left[0].y + 40 && word.y < left[0].y + 110)[0]
    const press = await pressWord(page, start, `${name} D2`)
    await page.mouse.move(press.x - 20, press.y - 4, { steps: 3 })
    await page.mouse.move(left[0].x, left[0].y, { steps: 5 })
    await page.mouse.move(left[0].x + 30, left[0].top - 22, { steps: 4 })
    await hold(page, left[0].x + 30, left[0].top - 22)
    const second = await words(page)
    const turned = sameSpread(second, opening)
    ok(`${name} D2: a selection held above the left page's first line turns back a spread`, turned, { before: first[0], after: second[0], expected: opening[0] })
    const end = second.filter(word => word.side === 'right' && plain(word) && word.y < second.at(-1).y - 60).at(-1)
    if (turned && end) {
      await page.mouse.move(end.x, end.y, { steps: 6 })
      await page.mouse.move(end.x + 1, end.y)
      await page.mouse.up()
      await page.waitForTimeout(700)
      ok(`${name} D2: the selection bar shows at the range's end, "${end.text}"`, barAt(await bar(page), end))
      await markIt(page)
      const saved = await marks(page)
      ok(`${name} D2: marked, one highlight from "${end.text}" back on the spread before to "${start.text}"`, saved.length === 1 && covers(saved[0], end, start), { saved: saved.map(span), start, end })
    } else ok(`${name} D2: a word to end on`, false)
    await context.close()
  }
  // D3. The outer right edge still turns.
  {
    const { context, page } = await open(browser, handoffAt('moby-dick', 1, 3, 0))
    const first = await words(page)
    const right = first.filter(word => word.side === 'right')
    const last = right.at(-1)
    const start = right.filter(word => plain(word) && word.y < last.y - 40).at(-1)
    const edge = await page.evaluate(() => document.querySelector('.lab-page-wrap[data-nr-surface] > .lab-passage').getBoundingClientRect().right)
    const press = await pressWord(page, start, `${name} D3`)
    await page.mouse.move(press.x + 20, press.y + 4, { steps: 3 })
    await page.mouse.move(last.x, last.y, { steps: 5 })
    await page.mouse.move(edge - 8, last.y, { steps: 4 })
    await hold(page, edge - 8, last.y)
    const second = await words(page)
    const end = second.filter(word => word.side === 'left' && plain(word))[3]
    const turned = !sameSpread(first, second)
    ok(`${name} D3: a selection held at the spread's outer edge turns to the next spread`, turned)
    if (turned && end) {
      await page.mouse.move(end.x, end.y, { steps: 6 })
      await page.mouse.up()
      await page.waitForTimeout(700)
      await markIt(page)
      const saved = await marks(page)
      ok(`${name} D3: marked, one highlight across the two spreads`, saved.length === 1 && covers(saved[0], start, end), { saved: saved.map(span) })
    } else ok(`${name} D3: a word to end on`, false)
    await context.close()
  }
  // D4. Shift+ArrowRight past the spread's end, then Shift+click on the next spread.
  {
    const { context, page } = await open(browser, handoffAt('moby-dick', 1, 3, 0))
    const first = await words(page)
    const right = first.filter(word => word.side === 'right')
    const last = right.at(-1)
    const line = right.filter(word => Math.abs(word.y - last.y) < 2)
    const start = line[Math.max(0, line.length - 3)]
    await pressWord(page, start, `${name} D4`)
    await page.mouse.move(last.x, last.y, { steps: 6 })
    await page.mouse.up()
    await page.waitForTimeout(700)
    ok(`${name} D4: a selection on the right page's last line opens its bar`, !!(await bar(page)))
    // From the last word: one more word is the next spread's first.
    for (let i = 0; i < 2; i++) { await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(i ? 300 : 1800) }
    const second = await words(page)
    const turned = !sameSpread(first, second)
    ok(`${name} D4: Shift+ArrowRight past the spread's last word turns to the next spread`, turned, { before: first[0], after: second[0] })
    ok(`${name} D4: the selection is carried on, its bar at the new end`, !!(await bar(page)) && barAt(await bar(page), second[1]), { box: await bar(page), word: second[1] })
    await shot(page, `${name}-D4-shift-arrow.png`)
    const end = second.filter(word => word.side === 'left' && plain(word) && word.y > second[0].y + 90)[0]
    if (turned && end) {
      await page.keyboard.down('Shift')
      await page.mouse.click(end.x, end.y)
      await page.keyboard.up('Shift')
      await page.waitForTimeout(700)
      ok(`${name} D4: Shift+click on "${end.text}" extends the selection there`, barAt(await bar(page), end), { box: await bar(page), end })
      await page.keyboard.press('Shift+ArrowLeft')
      await page.waitForTimeout(400)
      await page.keyboard.press('Shift+ArrowRight')
      await page.waitForTimeout(400)
      await shot(page, `${name}-D4-shift-click.png`)
      await markIt(page)
      const saved = await marks(page)
      ok(`${name} D4: marked, one highlight from "${start.text}" to "${end.text}" on the next spread`, saved.length === 1 && covers(saved[0], start, end) && saved[0].endParagraphIndex === end.p && saved[0].toWord === end.w + 1, { saved: saved.map(span), start, end })
      const here = await words(page)
      ok(`${name} D4: drawn on the next spread up to "${end.text}"`, here.filter(word => order(word.p, word.w) <= order(end.p, end.w)).every(word => word.marked))
    } else ok(`${name} D4: a word to extend to`, false)
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
