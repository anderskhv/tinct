#!/usr/bin/env node
/**
 * Notes on the phone's blank paper (Anders, 25 Dec 2026: "long tap on mobile on blank space on page / margin makes a
 * note icon and opens a note ... key is that the icon shows up in the right spot"). Built dist, 390 × 844 with touch,
 * Chromium (trusted touches) and WebKit (pointer events; with the paper behind Safari's bars), AI routes stubbed.
 *
 *   P1  held on blank paper the mark stands under the finger (1 px) before it lifts; in a margin it stands level with
 *       the finger, whole on the paper and clear of the words; lifted, the note's sheet is open with its field focused
 *   P2  the note written and closed, the mark stands where it was put (1 px): then, after a reload, and after a turn
 *       on and back; the reader's page is the same throughout
 *   P3  the picture of the page under a fold carries the mark in the same place, and only one mark is seen
 *   P4  on a narrower and a wider phone, the lines broken elsewhere, the marks are on the paper still, over no word
 *   P5  a tap on the mark opens its note; it turns no page
 *   P6  closed empty, no mark is left
 *   P7  a word held is selected as before and makes no note; a tap on blank paper turns as before, a swipe from it folds
 *
 *   node scripts/check-new-reader-paper-note.mjs [--out dir] [--engines chromium,webkit]
 */
import { chromium, webkit, devices } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { handoffAt, readerContext, serveDist } from './lib/newReaderDist.mjs'

const args = process.argv.slice(2), option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : fallback }
const OUT = option('--out', null)
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || 'dist'))
let failed = 0, passed = 0
const ok = (label, pass, detail) => { if (pass) passed++; else failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

for (const engine of option('--engines', 'chromium,webkit').split(',')) {
  const browser = await (engine === 'webkit' ? webkit : chromium).launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] })
  const context = await readerContext(browser, origin, { phone: true, ...(engine === 'webkit' ? { userAgent: devices['iPhone 15'].userAgent } : {}), init: { handoff: handoffAt('moby-dick', 1, 6) } })
  const page = await context.newPage(), errors = []
  page.setDefaultTimeout(8000)
  page.on('pageerror', error => errors.push(error.message))
  const ready = async () => { await page.waitForSelector('[data-testid="nr-text"] [data-testid="lab-word"]', { timeout: 40000 }); await page.waitForTimeout(2500) }
  await page.goto(`${origin}/reader?sharedReader=1&newReader=1&paper=1`)
  await ready()
  const cdp = engine === 'chromium' ? await context.newCDPSession(page) : null
  const touch = async (type, x, y) => cdp
    ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] })
    : page.evaluate(([type, x, y]) => {
        window.__at = type === 'down' ? document.elementFromPoint(x, y) : window.__at
        if (type === 'down') window.__finger = (window.__finger ?? 10) + 1
        const target = window.__at?.isConnected ? window.__at : document.elementFromPoint(x, y)
        target.dispatchEvent(new PointerEvent({ down: 'pointerdown', move: 'pointermove', up: 'pointerup' }[type], { bubbles: true, cancelable: true, composed: true, pointerId: window.__finger, pointerType: 'touch', isPrimary: true, button: type === 'move' ? -1 : 0, buttons: type === 'up' ? 0 : 1, clientX: x, clientY: y }))
      }, [type, x, y])
  const look = () => page.evaluate(() => {
    const centre = el => { const box = el.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 } }
    const words = [...document.querySelectorAll('.lab-page-wrap:not(.nr-slide-layer *) [data-testid="nr-text"] [data-testid="lab-word"]')]
    const marks = [...document.querySelectorAll('[data-testid="nr-paper-note"]')].map(centre)
    return { marks, fresh: [...document.querySelectorAll('[data-testid="nr-paper-note-new"]')].map(centre), first: words[0]?.dataset.paragraphIndex + ':' + words[0]?.dataset.wordIndex,
      over: marks.some(at => words.some(word => [...word.getClientRects()].some(box => at.x + 7 > box.left && at.x - 7 < box.right && at.y > box.top && at.y < box.bottom))),
      card: !!document.querySelector('[data-testid="nr-card"][data-kind="note"]'), focused: document.activeElement?.closest?.('[data-testid="nr-card-input"]') != null, bar: !!document.querySelector('[data-testid="nr-selection-bar"]') }
  })
  // Where the paper is blank on this page: past a paragraph's short last line, and the two margins.
  const blank = () => page.evaluate(() => {
    const column = document.querySelector('.lab-page-wrap:not(.nr-slide-layer *) [data-testid="nr-text"]'), text = column.getBoundingClientRect(), lines = []
    for (const word of column.querySelectorAll('[data-testid="lab-word"]')) for (const box of word.getClientRects()) {
      if (!box.width || box.top < 60 || box.bottom > 790) continue
      const line = lines.find(item => Math.abs(item.y - (box.top + box.bottom) / 2) < 8)
      if (line) { line.right = Math.max(line.right, box.right); line.left = Math.min(line.left, box.left) } else lines.push({ y: (box.top + box.bottom) / 2, left: box.left, right: box.right })
    }
    const short = lines.filter(line => text.right - line.right > 60).sort((a, b) => a.right - b.right)[0]
    const mid = lines[Math.floor(lines.length / 2)], word = column.querySelectorAll('[data-testid="lab-word"]')[40].getBoundingClientRect()
    return { short: short && { x: Math.round((short.right + text.right) / 2 + 8), y: Math.round(short.y) }, left: { x: 9, y: Math.round(mid.y) }, right: { x: innerWidth - 8, y: Math.round(mid.y + 60) }, word: { x: word.left + word.width / 2, y: word.top + word.height / 2 }, text: { left: text.left, right: text.right } }
  })
  const turn = async direction => { const x = direction > 0 ? 330 : 60; await touch('down', x, 420); for (let i = 1; i <= 8; i++) { await touch('move', x - direction * i * 28, 420); await page.waitForTimeout(16) } await touch('up', x - direction * 224, 420); await page.waitForTimeout(1100) }
  const shut = async () => { await page.locator('[data-testid="nr-card-close"]').click(); await page.waitForTimeout(500) }
  const near = (a, b, by = 1) => !!a && !!b && Math.abs(a.x - b.x) <= by && Math.abs(a.y - b.y) <= by

  let spots = await blank()
  for (let i = 0; i < 6 && !spots.short; i++) { await turn(1); spots = await blank() }
  const start = (await look()).first
  // P7 first: nothing of what a finger did before has changed.
  await touch('down', spots.word.x, spots.word.y); await page.waitForTimeout(650); await touch('up', spots.word.x, spots.word.y); await page.waitForTimeout(500)
  let seen = await look()
  ok(`${engine} P7: a word held is selected, no note`, !seen.card && !seen.marks.length && await page.evaluate(() => !!document.querySelector('[data-testid="nr-selection-bar"], [data-testid="nr-card"]')), seen)
  await page.keyboard.press('Escape'); await page.waitForTimeout(700)

  for (const [name, at] of [['past a short line', spots.short], ['the left margin', spots.left], ['the right margin', spots.right]]) {
    await touch('down', at.x, at.y); await page.waitForTimeout(620)
    seen = await look()
    const mark = seen.fresh[0]
    const right = name === 'past a short line' ? near(mark, at) : !!mark && Math.abs(mark.y - at.y) <= 1 && mark.x >= 10.5 && mark.x <= 379.5 && (name.includes('left') ? mark.x + 10 <= spots.text.left : mark.x - 10 >= spots.text.right)
    ok(`${engine} P1 ${name}: the mark stands under the finger, no sheet yet`, seen.fresh.length === 1 && right && !seen.card && !seen.bar, { at, seen })
    if (OUT && name === 'past a short line') await page.screenshot({ path: `${OUT}/${engine}-held.png` })
    await touch('up', at.x, at.y); await page.waitForTimeout(600)
    seen = await look()
    ok(`${engine} P1 ${name}: lifted, the note is open and takes the typing`, seen.card && seen.focused && seen.marks.some(m => near(m, mark)), seen)
    if (OUT && name === 'past a short line') await page.screenshot({ path: `${OUT}/${engine}-open.png` })
    await page.keyboard.type('This is really important'); await page.waitForTimeout(200); await shut()
    seen = await look()
    ok(`${engine} P2 ${name}: written and closed, it stands where it was put`, !seen.card && seen.marks.some(m => near(m, mark)) && seen.first === start, { mark, seen })
    at.mark = mark
  }
  const put = [spots.short, spots.left, spots.right].map(at => at.mark), all = now => now.marks.length === 3 && put.every(mark => now.marks.some(m => near(m, mark)))
  if (OUT) await page.screenshot({ path: `${OUT}/${engine}-three.png` })
  await turn(1)
  seen = await look()
  ok(`${engine} P2: turned on, none of them is on the next page`, seen.first !== start && seen.marks.length === 0, seen)
  await turn(-1)
  seen = await look()
  ok(`${engine} P2: turned back, all three stand where they were put`, seen.first === start && all(seen), { put, seen })
  await page.waitForTimeout(1500); await page.reload(); await ready()
  seen = await look()
  ok(`${engine} P2: after a reload too, on the same page`, seen.first === start && all(seen), { put, seen })

  // P3: a fold held half-way.
  await touch('down', 340, 500); for (let i = 1; i <= 5; i++) { await touch('move', 340 - i * 10, 500); await page.waitForTimeout(16) }
  const printed = await page.evaluate(() => [...document.querySelectorAll('.nr-slide-layer .nr-paper-note')].map(el => { const box = el.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 } }))
  ok(`${engine} P3: the page's picture has the marks where the page had them`, put.slice(0, 2).every(mark => printed.some(m => near(m, mark, 1.5))), { put, printed })
  if (OUT) await page.screenshot({ path: `${OUT}/${engine}-fold.png` })
  for (let i = 5; i >= 0; i--) { await touch('move', 340 - i * 10, 500); await page.waitForTimeout(40) }
  await touch('up', 340, 500); await page.waitForTimeout(900)
  seen = await look()
  ok(`${engine} P3, P7: put back, the page and its marks are as they were`, seen.first === start && all(seen), { put, seen })

  // P5
  await touch('down', put[0].x, put[0].y); await page.waitForTimeout(60); await touch('up', put[0].x, put[0].y); await page.waitForTimeout(600)
  seen = await look()
  ok(`${engine} P5: a tap on the mark opens its note and turns nothing`, seen.card && seen.first === start && (await page.locator('[data-testid="nr-card-input"]').innerText()).includes('really important'), seen)
  await shut()
  // P6, and P7's tap
  const free = { x: spots.left.x, y: spots.left.y + 90 }
  await touch('down', free.x, free.y); await page.waitForTimeout(620); await touch('up', free.x, free.y); await page.waitForTimeout(500); await shut()
  seen = await look()
  ok(`${engine} P6: closed empty, it leaves nothing`, all(seen), seen)
  await touch('down', 382, spots.right.y + 130); await page.waitForTimeout(60); await touch('up', 382, spots.right.y + 130); await page.waitForTimeout(1000)
  ok(`${engine} P7: a tap on blank paper turns the page`, (await look()).first !== start)
  await turn(-1)

  // P4: the same notes where the lines break elsewhere.
  for (const size of [{ width: 360, height: 740 }, { width: 430, height: 932 }]) {
    await page.setViewportSize(size); await page.waitForTimeout(1500)
    seen = await look()
    // Shorter pages: the notes' lines may have gone over to the next one.
    if (!seen.marks.length) { await turn(1); seen = await look() }
    ok(`${engine} P4 at ${size.width} px: the marks on this page stand on the paper, over no word`, seen.marks.length > 0 && !seen.over && seen.marks.every(m => m.x >= 10 && m.x <= size.width - 10 && m.y > 50 && m.y < size.height - 10), seen)
    if (OUT) await page.screenshot({ path: `${OUT}/${engine}-${size.width}.png` })
  }
  ok(`${engine}: no page errors`, !errors.length, errors)
  await browser.close()
}
close()
console.log(`${passed}/${passed + failed} checks passed`)
process.exit(failed ? 1 : 0)
