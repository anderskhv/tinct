#!/usr/bin/env node
/**
 * Anders's seven corrections to notes and cards, 24 Dec 2026, each as he said it:
 *   A "the Ask in notes doesnt seem aware about what I wrote in the note"
 *   B "mainly go for straight lines over these s curves"
 *   C "avoid the bgcolor while the snake is spinning if u don't move the cursor ... if u do move it then it can show again"
 *   D "an open note should then push down / up the unopened one"
 *   E "in scroll reader the cards (e.g. explain) should pop immediatly and u should say the load in the margin card itself"
 *   F "if u highllight somethig then make a note in the menu of that highlight, it should still show as a highlight"
 *   G "once something is a note I cant select / highlight it again ... should also be able to select it with the cursor"
 * Margin reader and spread, in Chromium and WebKit. Built dist on 127.0.0.1, every answer stubbed; headless.
 *
 *   node scripts/check-new-reader-notes-dec24.mjs [--out dir]     (READER_ENGINES=webkit,chromium)
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const outAt = process.argv.indexOf('--out'), OUT = outAt > 0 ? path.resolve(process.argv[outAt + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 420) : ''}`) }
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`

async function run(engine, view) {
  const browser = await playwright[engine].launch({ headless: true })
  const name = `${engine} ${view}`
  const ours = (label, pass, detail) => ok(`${name}: ${label}`, pass, detail)
  try {
    const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 }, init: { handoff: handoffAt('bible', 501, 1, 0, 'bsb-en'), local: { 'tinct-lab-prefs': JSON.stringify({ theme: 'light', view }) } } })
    const bodies = []
    await context.route(/\/api\/(?:lab-chat|chat)(?:\?|$)/, async route => {
      if (route.request().method() !== 'POST') return route.fulfill({ status: 404, body: '' })
      bodies.push(route.request().postDataJSON())
      await new Promise(resolve => setTimeout(resolve, 1500))
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse('The shepherd image carries the whole psalm: care, food, water and rest, given without being asked.') }).catch(() => {})
    })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    const open = async () => {
      await page.goto(`${origin}/reader?layout=desktop&view=${view}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading')
      await page.waitForTimeout(1200)
    }
    await open()
    let shots = 0
    const shot = label => OUT && page.screenshot({ path: path.join(OUT, `${engine}-${view}-${String(++shots).padStart(2, '0')}-${label}.png`) })
    const point = (p, w) => page.evaluate(([p, w]) => {
      const el = [...document.querySelectorAll(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${p}"][data-word-index="${w}"]`)].find(el => el.getClientRects().length)
      const r = el.getClientRects()[0]; return { l: r.left, r: r.right, y: (r.top + r.bottom) / 2 }
    }, [p, w])
    const drag = async (p, from, to) => {
      const a = await point(p, from), b = await point(p, to)
      await page.mouse.move(a.l + 2, a.y); await page.mouse.down()
      await page.mouse.move((a.l + b.r) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.r - 2, b.y, { steps: 4 })
      await page.mouse.up(); await page.waitForTimeout(350)
      return page.locator('[data-testid="nr-selection-bar"]').count()
    }
    const away = async () => { for (let i = 0; i < 3 && await page.locator('[data-testid="nr-selection-bar"], [data-testid="nr-card"]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(350) } await page.waitForTimeout(500) }
    // Ink over a passage's first word: the note's underline, a stroke, the selection's wash.
    const ink = (p, w) => page.evaluate(([p, w]) => {
      const el = [...document.querySelectorAll(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${p}"][data-word-index="${w}"]`)].find(el => el.getClientRects().length)
      const r = el.getClientRects()[0], over = list => [...list].filter(l => { const b = l.getBoundingClientRect(); return b.left < r.right - 2 && b.right > r.left + 2 && b.top < r.bottom - 4 && b.bottom > r.top + 4 }).length
      return { stroke: over(document.querySelectorAll('.lab-highlight-stroke')), underline: over(document.querySelectorAll('.nr-note-underline')) }
    }, [p, w])
    const column = () => page.evaluate(() => {
      const box = el => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) } }
      const card = [...document.querySelectorAll('[data-testid="nr-card"]')].find(el => el.getClientRects().length)
      return { card: card ? { ...box(card), kind: card.dataset.kind } : null, notes: [...document.querySelectorAll('[data-testid="nr-margin-note"]')].map(el => ({ n: el.dataset.number, ...box(el), open: el.classList.contains('is-open'), seen: getComputedStyle(el).visibility !== 'hidden' })) }
    })
    const clear = (at) => at.notes.filter(n => !n.open).every((n, i, all) => n.seen && (!at.card || n.bottom <= at.card.top || n.top >= at.card.bottom) && all.every((m, j) => i === j || n.bottom <= m.top || n.top >= m.bottom))
    const write = async text => { await page.click('[data-testid="nr-selection-note"]'); await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]'); await page.waitForTimeout(300); await page.keyboard.type(text); await page.waitForTimeout(300) }

    // Psalm 23, a clause to a paragraph: "The LORD is my" on the first line, "He leads me beside" on the second, "I walk
    // through the valley" on the fourth, and "guides me in" between them for Explain.
    // F: highlighted, then noted from the highlight's bar.
    ours('G a passage can be selected', await drag(4, 0, 3) === 1)
    await page.click('[data-testid="nr-selection-highlight"]'); await page.waitForTimeout(250)
    await write('green pastures')
    ours('F a highlight given a note keeps its marker, with no underline', (i => i.stroke > 0 && !i.underline)(await ink(4, 1)), await ink(4, 1))
    await shot('highlight-noted')
    // A: asked from the note's card.
    await page.click('[data-tool="ask"]'); await page.waitForTimeout(300)
    await page.keyboard.type('what did i just write?'); await page.keyboard.press('Enter')
    for (let i = 0; i < 20 && !bodies.length; i++) await page.waitForTimeout(100)
    const sent = JSON.stringify(bodies.at(-1)?.messages?.at(-1)?.content ?? '')
    ours('A the note goes with the question asked from it', sent.includes('wrote this note') && sent.includes('green pastures') && sent.includes('what did i just write?'), sent.slice(-190))
    await page.waitForTimeout(1900)
    ours('A the card shows the question alone', (await page.locator('[data-testid="nr-card-question"]').first().textContent()) === 'what did i just write?')
    await away()

    // A note alone (the pencil on a new selection) is an underline still; G: it can be selected and given a colour.
    await drag(8, 3, 7); await write('the second note')
    await away()
    ours('F a note alone is still an underline', (i => !i.stroke && i.underline > 0)(await ink(8, 4)), await ink(8, 4))
    ours('G a noted passage can be selected with the cursor, and the selection shows', await drag(8, 3, 7) === 1 && (await ink(8, 4)).stroke > 0, await ink(8, 4))
    await shot('note-selected')
    await page.click('[data-testid="nr-selection-color-rose"]'); await page.waitForTimeout(300); await away()
    ours('G and highlighted: the note takes the colour', (i => i.stroke > 0 && !i.underline)(await ink(8, 4)), await ink(8, 4))
    ours('G part of a noted passage can be selected', await drag(8, 4, 5) === 1)
    await away()

    // G with a card open: a plain click only closes it, a drag selects at once.
    const number = page.locator(view === 'margin' ? '[data-testid="nr-margin-note"][data-kind="note"]' : '[data-testid="nr-margin-number"][data-kind="note"]')
    await number.first().click(); await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]'); await page.waitForTimeout(400)
    const word = await point(1, 3)
    await page.mouse.click(word.l + 4, word.y); await page.waitForTimeout(600)
    ours('G with a note open a click on the text only closes it', !(await page.locator('[data-testid="nr-card"], [data-testid="nr-selection-bar"]').count()))
    await page.waitForTimeout(700)
    await number.first().click(); await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]'); await page.waitForTimeout(400)
    ours('G with a note open a drag selects', await drag(1, 0, 3) === 1 && !(await page.locator('[data-testid="nr-card"][data-kind="note"]').count()))
    await page.click('[data-testid="nr-selection-note"]'); await page.waitForTimeout(350); await page.keyboard.type('a note above them'); await away()

    if (view === 'margin') {
      const rest = await column()
      ours('D closed, three notes stand apart', rest.notes.length === 3 && clear(rest), rest)
      for (const at of [0, 1, 2]) {
        await number.nth(at).click(); await page.waitForSelector('[data-testid="nr-card"][data-kind="note"]'); await page.waitForTimeout(450)
        const now = await column()
        ours(`D note ${at + 1} open: the others make room, in their order, all in sight`, clear(now) && now.notes.every((n, i) => n.open || (i < at ? n.bottom <= now.card.top : n.top >= now.card.bottom)), now)
        const line = await page.evaluate(() => {
          const card = document.querySelector('.nr-note-card.is-margin'), r = card.getBoundingClientRect(), s = getComputedStyle(card, '::before')
          const label = card.querySelector('.nr-card-label').getBoundingClientRect()
          const number = [...document.querySelectorAll('.nr-margin-note.is-open .nr-margin-note-number')].filter(el => getComputedStyle(el).opacity !== '0' && getComputedStyle(el).visibility !== 'hidden').length
          return { y: r.top + parseFloat(s.top) + .5, h: s.height, borders: s.borderBottomWidth + s.borderRightWidth, after: getComputedStyle(card, '::after').content, label: (label.top + label.bottom) / 2, number }
        })
        const words = [await point(1, 0), await point(4, 0), await point(8, 3)][at]
        ours(`B note ${at + 1}: one straight line at its passage, level with its label, no number across it`, Math.abs(line.y - words.y) < 1.6 && Math.abs(line.label - line.y) < 3 && line.h === '1px' && line.borders === '0px0px' && line.after === 'none' && !line.number, { ...line, words: words.y })
        await shot(`open-${at + 1}`)
        await away()
      }
      ours('D closed again they are back', JSON.stringify(await column()) === JSON.stringify(rest))
    }

    // C and E: Explain pressed, the pointer left where it is.
    await drag(6, 1, 3)
    const button = await page.locator('[data-testid="nr-selection-explain"]').boundingBox()
    await page.mouse.move(button.x + 20, button.y + 12); await page.waitForTimeout(80)
    const ground = () => page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="nr-selection-explain"]')).backgroundColor)
    await page.mouse.down(); await page.mouse.up()
    if (view === 'margin') {
      await page.waitForTimeout(250)
      const early = await column()
      ours('E the Explain card stands at once, its wait inside it, the bar gone', early.card?.kind === 'explain' && await page.locator('[data-testid="nr-card"] .nr-ask-stars').isVisible() && !(await page.locator('[data-testid="nr-selection-bar"]').count()), early.card)
      ours('D the notes make room for it', clear(early), early)
      await shot('explain-wait')
      await page.waitForTimeout(2000)
      const late = await column()
      ours('E the answer comes in the same card, which has not moved', late.card?.top === early.card?.top && !(await page.locator('[data-testid="nr-card"] .nr-ask-stars').count()) && (await page.locator('[data-testid="nr-card-answer"]').textContent()).includes('shepherd'), late.card)
      ours('D no note changed sides as it came', clear(late) && early.notes.every(n => { const m = late.notes.find(x => !x.open && Math.abs((x.bottom - x.top) - (n.bottom - n.top)) <= 1 && (x.top < late.card.top) === (n.top < early.card.top)); return !!m }), late)
      const path = await page.evaluate(() => document.querySelector('.nr-card.is-column .nr-card-leader path')?.getAttribute('d'))
      ours('B its line is straight', /^M0 [\d.]+ H27$/.test(path ?? ''), path)
    } else {
      await page.waitForTimeout(450)
      const held = await ground()
      ours('C the loading button is bare while the pointer rests on it', await page.locator('[data-testid="nr-wait-u"]').count() === 1 && /, 0\)$|transparent/.test(held), held)
      const next = await page.locator('[data-testid="nr-selection-simplify"]').boundingBox()
      await page.mouse.move(next.x + 20, next.y + 12, { steps: 3 }); await page.waitForTimeout(60)
      const beside = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="nr-selection-simplify"]')).backgroundColor)
      await page.mouse.move(button.x + 20, button.y + 12, { steps: 3 }); await page.waitForTimeout(60)
      ours('C moved, the background shows on the button beside it, and again on itself', !/, 0\)$|transparent/.test(beside) && !/, 0\)$|transparent/.test(await ground()), { beside, itself: await ground() })
      await page.waitForTimeout(1500)
    }
    await away()
    await open()
    ours('F after a reload the noted highlights are still highlights', (await ink(4, 1)).stroke > 0 && (await ink(8, 4)).stroke > 0 && !(await ink(4, 1)).underline)
    ours('no page errors', !errors.length, errors)
    await context.close()
  } catch (error) { ours('ran', false, String(error).slice(0, 400)) }
  await browser.close()
}
await Promise.all((process.env.READER_ENGINES || 'chromium,webkit').split(',').flatMap(engine => ['margin', 'spread'].map(view => run(engine, view))))
close()
console.log(`${results.filter(Boolean).length} of ${results.length}`)
process.exit(results.every(Boolean) ? 0 : 1)
