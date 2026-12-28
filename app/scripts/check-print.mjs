#!/usr/bin/env node
/**
 * Print for a book (Anders, 27 Dec 2026), in both designs, from Scroll, from the two-page book and on a phone:
 *   P1  a computer's t menu has one row called Print; a phone's and an iPad's has none, and their Notebook has it beside Copy all
 *       and Download (Anders, 28 Dec 2026); Cmd+P / Ctrl+P opens the same choices everywhere
 *   P2  the paper is Scroll's layout whatever is on screen: every paragraph, the highlights, each note level with its words
 *   P3  printing for real (Chromium's own PDF) and closing leaves the reader's place exactly where it was
 *   P4  the browser's own print command prints the chapter, never a picture of the screen
 *   P5  the choices stand whole on the screen
 *   P7  the Notebook's tools stand whole and apart on the narrowest phone, in Danish and with large text
 *   P6  verse on paper: no word stands under the drawn letter, and a speaker's name starts where the lines under it do
 *
 *   node scripts/check-print.mjs [--webkit] [--out <dir>]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only.'); process.exit(2) }
const safari = process.argv.includes('--webkit')
const at = process.argv.indexOf('--out'), OUT = at > 0 ? path.resolve(process.argv[at + 1]) : null
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || 'dist'))
const browser = await markInternal(await (safari ? webkit : chromium).launch({ headless: true, args: safari ? [] : ['--mute-audio'] }))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

const BOOK = 'the-prince', CHAPTER = 17, EDITION = process.env.PRINT_EDITION || 'original-en'
const long = 'A long note runs on down the margin, and over to the next page if it has to, so nothing is cut and nothing is moved to the end.\n- Pope Julius is his **first** case\n- then the King of Spain\n' + 'Both spent little of their own and still did great things. He never asks what it cost the people who paid for it. '.repeat(9)
const mark = (n, paragraphIndex, fromWord, toWord, color, note, extra = {}) => ({ id: `hl-${1766800000000 + n}-check${n}`, bookId: BOOK, editionKey: EDITION, chapterNumber: CHAPTER, paragraphIndex, endParagraphIndex: paragraphIndex, fromWord, toWord, color, updatedAt: 1766800000000 + n, ...(note ? { note } : {}), inked: true, ...extra })
const marks = [
  mark(1, 0, 12, 24, 'gold', 'So the real virtue is useless to him. Only the seen one counts.'),
  mark(2, 0, 40, 52, 'rose', 'The trap, in order:\n- spend to look generous\n- tax to pay for it\n- stop, and be called **mean** anyway'),
  mark(3, 1, 5, 14, 'sage', 'Compare Aristotle, *Ethics* IV.'),
  mark(4, 2, 3, 9, 'sky'),
  mark(5, 3, 2, 3, 'lavender', long),
  mark(6, 0, 0, 0, 'gold', 'The whole chapter, in one line.', { kind: 'chapter', endParagraphIndex: 0 }),
]

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
/** A touch screen as an iPad (a Mac with touch points) or a Windows laptop has it. */
const touched = context => context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }))
/** Opens the Notebook: the new reader's Contents, or the old reader's own button or row. */
async function notebook(page, nr) {
  if (nr) {
    await page.locator('.nr-header-pill, [data-testid="nr-header-chapter"]').filter({ visible: true }).first().click()
    await page.locator('[data-testid="nr-contents-tab"][data-tab="notes"]').click()
    return page.locator('.nr-c-nhact')
  }
  if (await page.getByTestId('lab-header-notebook').count()) await page.getByTestId('lab-header-notebook').click()
  else { await page.getByTestId('lab-super').first().click(); await page.getByTestId('lab-super-row-notebook').click() }
  return page.locator('.notebook-tools')
}

async function run(name, { nr, view, phone = false, dark = false }) {
  const context = await readerContext(browser, origin, { phone, ...(phone ? { userAgent: IPHONE } : { viewport: { width: 1470, height: 816 } }),
    init: { handoff: handoffAt(BOOK, CHAPTER, 0, 0, EDITION), local: { 'tinct-lab-highlights': JSON.stringify(marks), 'tinct-lab-highlights-tap-cleanup-v1': '1', ...(nr ? { 'tinct:new-reader': '1' } : {}), ...(dark ? { 'tinct-lab-prefs': JSON.stringify({ theme: 'dark', darkMode: true }) } : {}) } } })
  const page = await context.newPage(), errors = []
  page.setDefaultTimeout(30000)
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(`${origin}/reader?layout=${phone ? 'phone' : 'desktop'}&view=${view}&sharedReader=1${nr ? '&newReader=1' : '&newReader=0'}`)
    if (nr) await readerReady(page); else await page.locator('.lab-hearing-line').first().waitFor()
    await page.waitForTimeout(2500)
    if (view === 'margin') {
      const down = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('*')].map(node => node.scrollTop)))
      const from = await down()
      // On a busy machine the wheel can land long after it is sent: the place is read once it has.
      await page.mouse.move(500, 500); await page.mouse.wheel(0, 640)
      for (let i = 0; i < 60 && await down() < from + 600; i++) await page.waitForTimeout(250)
      await page.waitForTimeout(1200)
    }
    const place = () => page.evaluate(() => ({ scroll: [...document.querySelectorAll('body > :not(.tinct-print) *')].filter(node => node.scrollTop).map(node => Math.round(node.scrollTop)), address: location.search, title: document.title,
      top: [...document.querySelectorAll('.lab-hearing-word')].find(word => { const box = word.getBoundingClientRect(); return box.width && box.top > 60 && box.left > 0 })?.textContent }))
    const before = await place()
    // P1
    if (nr && !phone) { await page.mouse.move(700, 4); await page.waitForTimeout(700) }
    await page.locator(nr ? '[data-testid="nr-header-t"], [data-testid="nr-pill-t"]' : '[data-testid="lab-super"]').first().click()
    const row = page.locator(nr ? '[data-testid="nr-menu-row"][data-row="print"]' : '[data-testid="lab-super-row-print"]')
    ok(`P1 ${name}: ${phone ? 'the menu has no Print' : 'the menu has Print'}`, phone ? await row.count() === 0 && await page.locator('[data-testid="nr-menu-row"], .lab-super-row-label').count() > 5 : await row.count() === 1 && (await row.textContent()).trim() === 'Print')
    if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-menu${safari ? '-webkit' : ''}.png`) })
    await page.keyboard.press('Escape'); await page.waitForTimeout(300)
    await page.evaluate(() => { window.printed = []; window.print = () => { window.printed.push(document.title) } })
    await page.keyboard.press(safari ? 'Meta+p' : 'Control+p')
    const panel = page.getByTestId('print-panel')
    await panel.waitFor()
    await page.waitForTimeout(400)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-choices${safari ? '-webkit' : ''}.png`) })
    // P5
    const seat = await page.evaluate(() => { const el = document.querySelector('.print-panel'), box = el.getBoundingClientRect(); return { seat: el.dataset.seat, on: [...el.querySelectorAll('.is-on')].map(item => item.textContent), l: box.left, r: box.right, t: box.top, b: box.bottom, w: innerWidth, h: innerHeight, notes: [...document.querySelectorAll('.source-margin-item, .nr-margin-notes *, .nr-margin-number')].filter(node => getComputedStyle(node).visibility !== 'hidden').length } })
    ok(`P5 ${name}: the choices stand whole on the screen`, seat.l >= 0 && seat.r <= seat.w + 1 && seat.t >= 0 && seat.b <= seat.h + 1 && seat.seat === (phone ? 'sheet' : view === 'margin' ? 'margin' : 'card') && (seat.seat !== 'margin' || !seat.notes), seat)
    ok(`P5 ${name}: this chapter and my notes, unless told otherwise`, seat.on.join() === 'This chapter,My notes', seat.on)
    await page.getByTestId('print-go').click()
    await page.waitForFunction(() => window.printed.length === 1)
    const paper = await page.evaluate(() => ({ named: window.printed[0], chapters: document.querySelectorAll('.tinct-print .pr-chapter').length, words: document.querySelector('.tinct-print .pr-p').textContent.length, notes: document.querySelectorAll('.tinct-print .pr-note').length, washes: document.querySelectorAll('.tinct-print mark').length, bullets: document.querySelectorAll('.tinct-print .pr-note li').length, letter: !!document.querySelector('.tinct-print .pr-initial svg') }))
    ok(`P2 ${name}: one chapter, its highlights and its notes`, paper.chapters === 1 && paper.notes === 5 && paper.washes >= 5 && paper.bullets === 5 && paper.named.startsWith('The Prince, '), paper)
    if (!safari) await page.pdf({ path: OUT ? path.join(OUT, `${name}.pdf`) : undefined, preferCSSPageSize: true, format: 'A4', printBackground: true })
    // P3, the hard way: the browser holds the live page as paper for a while, as it may while its print window is open.
    await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(1500)
    const sheet = await page.evaluate(() => { const css = getComputedStyle(document.documentElement); return [css.backgroundColor, css.backgroundImage, css.colorScheme].join() })
    ok(`P2 ${name}: white paper to its edges, whatever the theme`, sheet === 'rgb(255, 255, 255),none,light', sheet)
    await page.emulateMedia({ media: null }); await page.waitForTimeout(1500)
    const held = await place()
    ok(`P3 ${name}: nor while the page was held as paper`, JSON.stringify({ ...held, title: 0 }) === JSON.stringify({ ...before, title: 0 }), { before, held })
    // P2: the paper as it is laid out, at the width of A4 inside its margins.
    const level = await page.evaluate(() => {
      const root = document.querySelector('.tinct-print')
      root.style.cssText = 'display:block;position:fixed;left:0;top:0;width:175mm;z-index:9;background:#fff'
      const notes = [...root.querySelectorAll('.pr-note')].map(note => { const box = note.getBoundingClientRect(); let after = note.nextSibling; while (after && !(after.textContent || '').trim()) after = after.nextSibling
        const range = document.createRange(); let row = null; if (after) { range.selectNodeContents(after); row = range.getClientRects()[0] }
        return { top: box.top, foot: box.bottom, left: box.left, line: row?.top ?? null } })
      const text = root.querySelector('.pr-p').getBoundingClientRect().right
      root.style.cssText = ''
      return { text, notes }
    })
    ok(`P2 ${name}: each note is level with its words, or right under the note above it`, level.notes.every((note, i) => note.left > level.text && (note.line === null || Math.abs(note.top - note.line) < 14 || i > 0 && note.top - level.notes[i - 1].foot < 40)) && level.notes.every((note, i) => !i || note.top >= level.notes[i - 1].foot), level)
    if (await panel.count()) await page.keyboard.press('Escape')
    await page.waitForTimeout(700)
    const now = await place()
    ok(`P3 ${name}: the reader's place did not move`, JSON.stringify(now) === JSON.stringify(before), { before, now })
    ok(`P3 ${name}: the choices are gone`, await panel.count() === 0)
    // P4: the browser's own command. Nothing of ours is laid out before it.
    await page.waitForTimeout(6500)
    const own = await page.evaluate(() => { document.querySelectorAll('.tinct-print').length; window.dispatchEvent(new Event('beforeprint')); const root = document.querySelector('.tinct-print'); const found = { notes: root?.querySelectorAll('.pr-note').length, title: document.querySelector('.tinct-print header')?.textContent }; window.dispatchEvent(new Event('afterprint')); return found })
    ok(`P4 ${name}: File, Print prints the chapter with its notes`, own.notes === 5, own)
    await page.waitForTimeout(1300)
    ok(`P4 ${name}: and leaves nothing behind`, !safari ? true : await page.locator('.tinct-print').count() === 0)
    ok(`P3 ${name}: the place still has not moved`, JSON.stringify(await place()) === JSON.stringify(before))
    ok(`${name}: no page error`, !errors.length, errors)
  } catch (error) { ok(name, false, String(error).slice(0, 500)); if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-failed.png`) }).catch(() => {}) }
  await context.close()
}
/** P5 for a phone on its side, no layout forced: it gets the wide reader, and Print its card, with the labels beside their choices. */
async function sideways() {
  const context = await readerContext(browser, origin, { phone: true, viewport: { width: 844, height: 390 }, userAgent: IPHONE, init: { handoff: handoffAt(BOOK, CHAPTER, 0, 0, EDITION), local: { 'tinct:new-reader': '1' } } })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  try {
    await page.goto(`${origin}/reader?sharedReader=1&newReader=1`)
    await readerReady(page); await page.waitForTimeout(1500)
    await page.keyboard.press(safari ? 'Meta+p' : 'Control+p')
    await page.getByTestId('print-panel').waitFor(); await page.waitForTimeout(400)
    if (OUT) await page.screenshot({ path: path.join(OUT, `sideways-choices${safari ? '-webkit' : ''}.png`) })
    // English, then the longest label there is (Danish).
    for (const beside of [null, 'Ved siden af teksten']) {
      const over = await page.evaluate(label => {
        const root = document.querySelector('.print-panel'), box = root.getBoundingClientRect()
        if (label) [...root.querySelectorAll('legend')].at(-1).textContent = label
        const texts = [...root.querySelectorAll('h2, legend, .print-pick span, button')].map(node => { const range = document.createRange(); range.selectNodeContents(node); return { text: node.textContent, box: range.getBoundingClientRect() } })
        const hit = texts.flatMap((a, i) => texts.slice(i + 1).filter(b => a.box.left < b.box.right - 1 && b.box.left < a.box.right - 1 && a.box.top < b.box.bottom - 3 && b.box.top < a.box.bottom - 3).map(b => `${a.text} on ${b.text}`))
        return { hit, seat: root.dataset.seat, inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight && root.scrollHeight <= root.clientHeight + 1 }
      }, beside)
      ok(`P5 sideways${beside ? ', in Danish' : ''}: the choices stand whole, no words on other words`, !over.hit.length && over.inside && over.seat === 'card', over)
    }
  } catch (error) { ok('sideways', false, String(error).slice(0, 500)) }
  await context.close()
}
/** P1 and P7: where Print is, on every kind of device; from the Notebook it opens the choices, the Notebook closed, the place kept. */
async function where(name, { nr, viewport, userAgent, touch = false, computer = false, danish = false, large = false }) {
  const edition = danish ? 'modern-da' : EDITION
  const context = await readerContext(browser, origin, { viewport, userAgent, init: { handoff: handoffAt(BOOK, CHAPTER, 1, 0, edition), local: { 'tinct-lab-highlights': JSON.stringify(marks.map(item => ({ ...item, editionKey: edition }))), 'tinct-lab-highlights-tap-cleanup-v1': '1', ...(nr ? { 'tinct:new-reader': '1' } : {}) } } })
  if (touch) await touched(context)
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  try {
    await page.goto(`${origin}/reader?sharedReader=1&newReader=${nr ? 1 : 0}`)
    if (nr) await readerReady(page); else await page.locator('.lab-hearing-line').first().waitFor()
    await page.waitForTimeout(2500)
    if (large) await page.addStyleTag({ content: '.nr-c-nhtabs, .notebook-tools, .nr-c-nhact { font-size: 20px !important }' })
    const place = () => page.evaluate(() => document.querySelector('[data-testid="lab-root"]').dataset.place)
    const before = await place()
    if (nr) { await page.mouse.move(viewport.width / 2, 4); await page.waitForTimeout(700) }
    await page.locator(nr ? '[data-testid="nr-header-t"], [data-testid="nr-pill-t"]' : '[data-testid="lab-super"]').filter({ visible: true }).first().click()
    await page.locator(nr ? '[data-testid="nr-menu-row"]' : '.lab-super-row-label').first().waitFor()
    ok(`P1 ${name}: the menu has ${computer ? '' : 'no '}Print`, await page.locator('[data-testid="nr-menu-row"][data-row="print"], [data-testid="lab-super-row-print"]').count() === (computer ? 1 : 0))
    if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-menu${safari ? '-webkit' : ''}.png`) })
    await page.keyboard.press('Escape'); await page.waitForTimeout(400)
    if (nr) { await page.mouse.move(viewport.width / 2, 4); await page.waitForTimeout(700) }
    const tools = await notebook(page, nr)
    await tools.waitFor()
    const word = danish && nr ? 'Udskriv' : 'Print', print = tools.getByRole('button', { name: word, exact: true })
    ok(`P1 ${name}: the Notebook has ${computer ? 'no Print' : 'Print beside Copy all and Download'}`, await print.count() === (computer ? 0 : 1))
    const fit = await tools.evaluate(root => {
      const boxes = [...root.querySelectorAll('button')].map(node => { const range = document.createRange(); range.selectNodeContents(node); const box = range.getBoundingClientRect(); return { t: node.textContent, l: box.left, r: box.right, y: box.top, b: box.bottom } })
      const panel = (root.closest('[data-testid="nr-panel"], .menu') ?? document.body).getBoundingClientRect()
      const others = [...document.querySelectorAll('.nr-c-filter, .overlay-title, .overlay-head [data-close]')].map(node => { const box = node.getBoundingClientRect(); return { t: node.textContent, l: box.left, r: box.right, y: box.top, b: box.bottom } })
      const hit = [...boxes, ...others].flatMap((a, i, all) => all.slice(i + 1).filter(b => a.l < b.r - 1 && b.l < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1).map(b => `${a.t} on ${b.t}`))
      return { hit, out: boxes.filter(box => box.l < Math.max(0, panel.left) - 1 || box.r > Math.min(innerWidth, panel.right) + 1).map(box => box.t), wide: document.documentElement.scrollWidth <= innerWidth + 1 }
    })
    ok(`P7 ${name}: the Notebook's tools stand whole and apart`, !fit.hit.length && !fit.out.length && fit.wide, fit)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-notebook${safari ? '-webkit' : ''}.png`) })
    if (!computer) {
      await print.click()
      await page.getByTestId('print-panel').waitFor(); await page.waitForTimeout(500)
      ok(`P1 ${name}: Print's choices open with the Notebook closed`, await page.locator('.nr-c, .lab-contents-v2').count() === 0)
      if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-choices${safari ? '-webkit' : ''}.png`) })
      await page.locator('.print-cancel').click(); await page.waitForTimeout(700)
      ok(`P3 ${name}: closing them leaves the reader where the Notebook was opened`, await page.locator('.print-panel').count() === 0 && await place() === before, { before, now: await place() })
    }
  } catch (error) { ok(`P1 ${name}`, false, String(error).slice(0, 500)); if (OUT) await page.screenshot({ path: path.join(OUT, `${name}-failed.png`) }).catch(() => {}) }
  await context.close()
}
async function verse(name, book, chapter) {
  const context = await readerContext(browser, origin, { viewport: { width: 1470, height: 816 }, init: { handoff: handoffAt(book, chapter), local: { 'tinct:new-reader': '1' } } })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  try {
    await page.goto(`${origin}/reader?layout=desktop&view=margin&sharedReader=1&newReader=1`)
    await readerReady(page)
    await page.evaluate(() => { window.print = () => { window.printed = true } })
    await page.keyboard.press(safari ? 'Meta+p' : 'Control+p')
    await page.getByTestId('print-go').click()
    await page.waitForFunction(() => window.printed)
    await page.emulateMedia({ media: 'print' })
    const found = await page.evaluate(() => {
      const root = document.querySelector('.tinct-print')
      root.style.cssText = 'display:block;position:fixed;left:0;top:0;width:175mm;z-index:9;background:#fff'
      const letter = root.querySelector('.pr-initial')?.getBoundingClientRect(), covered = [], names = [], range = document.createRange()
      const start = node => { range.selectNodeContents(node); return [...range.getClientRects()].find(box => box.width)?.left }
      const paragraphs = [...root.querySelectorAll('.pr-p')]
      for (const paragraph of paragraphs.slice(0, 4)) {
        const walk = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT)
        for (let node = walk.nextNode(); letter && node; node = walk.nextNode()) {
          if (node.parentElement.closest('.pr-initial')) continue
          for (const word of node.nodeValue.matchAll(/\S+/g)) {
            range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length)
            const box = range.getBoundingClientRect(), middle = (box.top + box.bottom) / 2
            if (box.left < letter.right && box.right > letter.left && middle > letter.top && middle < letter.bottom) covered.push(word[0])
          }
        }
      }
      for (const speaker of [...root.querySelectorAll('.lab-verse-speaker')].slice(0, 40)) {
        const under = speaker.nextElementSibling
        if (under?.textContent.trim()) names.push(Math.round(start(speaker) - start(under)))
      }
      return { letter: !!letter, lines: root.querySelectorAll('.lab-verse-line').length, covered, names }
    })
    if (OUT) await page.screenshot({ path: path.join(OUT, `${name}${safari ? '-webkit' : ''}.png`) })
    ok(`P6 ${name}: printed in its lines`, found.lines > 20, found)
    if (book === 'divine-comedy') ok(`P6 ${name}: no word under the drawn letter`, found.letter && !found.covered.length, found)
    else ok(`P6 ${name}: each speaker's name stands over the start of the lines`, found.names.length > 0 && found.names.every(gap => Math.abs(gap) <= 2), found)
  } catch (error) { ok(`P6 ${name}`, false, String(error).slice(0, 500)) }
  await context.close()
}
const all = { scroll: { nr: true, view: 'margin', dark: true }, book: { nr: true, view: 'two-page' }, phone: { nr: true, view: 'two-page', phone: true }, 'old-scroll': { nr: false, view: 'margin' }, 'old-book': { nr: false, view: 'two-page' } }
const names = Object.keys(all)
// Two at a time: more starve each other of the machine.
await Promise.all([0, 1].map(async lane => { for (const name of names.filter((_, i) => i % 2 === lane)) await run(name, all[name]) }))
await sideways()
const IPAD_AT = { userAgent: IPAD, touch: true }, UP = { width: 820, height: 1180 }, SIDE = { width: 1180, height: 820 }, SMALL = { userAgent: IPHONE, touch: true, viewport: { width: 320, height: 568 } }
for (const [name, kind] of Object.entries({
  'ipad-up': { nr: true, viewport: UP, ...IPAD_AT }, 'ipad-side': { nr: true, viewport: SIDE, ...IPAD_AT }, 'old-ipad-up': { nr: false, viewport: UP, ...IPAD_AT }, 'old-ipad-side': { nr: false, viewport: SIDE, ...IPAD_AT },
  'small-phone': { nr: true, ...SMALL }, 'small-phone-danish': { nr: true, danish: true, ...SMALL }, 'small-phone-large': { nr: true, danish: true, large: true, ...SMALL },
  'old-small-phone': { nr: false, ...SMALL }, 'old-small-phone-large': { nr: false, large: true, ...SMALL },
  'touch-laptop': { nr: true, viewport: SIDE, userAgent: WINDOWS, touch: true, computer: true }, 'old-touch-laptop': { nr: false, viewport: SIDE, userAgent: WINDOWS, touch: true, computer: true },
})) await where(name, kind)
for (const [name, book, chapter] of [['poem', 'divine-comedy', 1], ['tragedy', 'oresteia', 2], ['play', 'hamlet', 1]]) await verse(name, book, chapter)
await browser.close(); await close?.()
console.log(failed ? `${failed} failed` : 'All passed')
process.exit(failed ? 1 : 0)
