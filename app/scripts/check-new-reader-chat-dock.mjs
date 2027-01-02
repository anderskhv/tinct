#!/usr/bin/env node
/**
 * The desktop book beside the docked chat, the turn tabs and the chat column (owner feedback, Anders, 18 Dec 2026). On
 * the state page (scripts/reader-states/serve.mjs), every route canned, headless Chromium, 1440 × 900 unless said.
 *
 *   B1  "the book format goes bad when you open chat": docked, the book is a book set at the narrower width, not a
 *       squeezed one. Its box is the room left of the 280 px column less 28 px on either side, full height (y 76,
 *       H − 130), at 1440 × 900 and 1280 × 800, in Book and Dark; nothing on the way from a text column to the reader's
 *       root is transformed or scaled and every column is as wide on screen as it is laid out; no stand-in lines; every
 *       word stands inside its column; the type is the size it was; the plate is drawn at the docked box (Book: leather
 *       left of the pages); the place is kept open and closed; closed again the pages hold the words they held
 *   T1  "page turns are bad when chat is up": a turn beside the column, its animations held and stepped (9 frames,
 *       forward and back). In every frame every strip of the turning leaf stands inside the book's box and is unscaled
 *       sideways (it was cut in the unsqueezed book's coordinates and reached into the column); at the first frame the
 *       strips cover the page they lift from, edge to edge; the leaf is the same share of its page in every frame as in
 *       the same turn with chat closed
 *   H1  "when chat is closed the highlight now is missing the text to the right": a mark is painted from end to end of
 *       each of its lines (the screen's own pixels at both ends of every box of the marked range) before, while docked
 *       and after closing; the same words are marked throughout; closed again the boxes stand exactly where they stood
 *   M1  "when chat is open you can't see appearance and other menus.. they should come on top of chat": with the
 *       column open the edition panel, Appearance and the t menu each open over it: at every probe point of the panel
 *       that lies over the column the panel is what is hit, and the panel is inside the window
 *   A1  "the button turning icons should only appear if you hover in that area": no tab while the pointer is over the
 *       middle of the book or far up its edge; the next tab alone when the pointer is at the right edge half-way up,
 *       the previous tab alone at the left edge; gone 300 ms after the pointer leaves the zone; keyboard focus on a tab
 *       shows it
 *   C1  "chat should look clean because it's scrolled up, but you can scroll up to see history": a chat with earlier
 *       turns opens with no turn in view and its field; scrolling up brings them into view
 *   F1  "chat input field needs trimming": the desktop field is 30 px high on one line and its controls 21 px apart
 *   S1  "the font is also too big in chat …, should be same as explain cards etc.. not bigger than the text itself":
 *       in the docked column and the margin reader's column, at the default and the smallest text size and in Dark,
 *       answers and questions are min(15 px, the book's text) on a 1.4 line; the quoted passage and the divider smaller
 *   J1  "chat is connected to the pill the same way the menus are" (2 Jan 2027): at 1440 and 1920 (flat) and 1440 (3D),
 *       Book and Dark, the docked column meets the bar as Appearance does: flat, over the bar's hairline with the same
 *       16 px join at its open side (same place, same size) and the same shadow, the bar's foot inside it the panel's own
 *       surface; 3D, at the pill's foot, as wide as the pill, square there, with the menu's corners and shadow
 *
 *   node scripts/check-new-reader-chat-dock.mjs [--base http://127.0.0.1:3210/reader] [--shots <dir>]
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { waitForDockedSpread } from './lib/waitForDockedSpread.mjs'
import { markInternal } from './lib/internalTraffic.cjs'
// Report only (Anders, 29 Dec 2026; DECISIONS.md): see the softCheck below; every other check still fails.
import { softCheck } from './lib/reportOnly.cjs'

const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const BASE = option('--base', 'http://127.0.0.1:3210/reader')
const SHOTS = option('--shots', '')
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

async function open(state, { viewport = { width: 1440, height: 900 }, theme = '', scale = 1, init } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, serviceWorkers: 'block' })
  const host = new URL(BASE).host
  await context.route('**/*', route => { const url = new URL(route.request().url()); return url.protocol === 'data:' || url.protocol === 'blob:' || url.host === host ? route.continue() : route.abort() })
  if (init) await context.addInitScript(init)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${BASE}?state=${state}${theme ? `&theme=${theme}` : ''}`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(900)
  return { context, page, errors }
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name) }) }
const place = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const [paragraph] = String(root?.dataset.place || '').split(':')
  return { chapter: root?.dataset.chapter ?? null, paragraph: paragraph === '' ? null : Number(paragraph) }
})
const same = (a, b) => a.chapter === b.chapter && a.paragraph === b.paragraph
const pageWords = page => page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap .lab-book-col')]
  .filter(col => !col.closest('.nr-leaf-layer')).map(col => [...col.querySelectorAll('[data-testid="lab-word"]')].map(word => word.textContent).join(' ')).join(' | '))
const openChat = async page => { await page.keyboard.press('c'); await page.waitForSelector('[data-testid="nr-chat"]', { timeout: 30000 }); await settled(page) }
const closeChat = async page => { await page.click('[data-testid="nr-chat-close"]'); await page.waitForSelector('[data-testid="nr-chat"]', { state: 'detached', timeout: 30000 }); await page.waitForFunction(() => !document.querySelector('.lab[data-nr-chat-dock]'), null, { timeout: 5000 }); await settled(page) }
/** The pages have been set for the book's box as it stands: the measured columns are as wide as the shown ones, twice 250 ms apart. */
async function settled(page) {
  let last = ''
  for (let i = 0; i < 24; i++) {
    await page.waitForTimeout(250)
    const now = await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.lab-page-wrap .lab-book-col')].filter(c => !c.closest('.nr-leaf-layer')).map(c => [Math.round(c.getBoundingClientRect().width), c.textContent.length])) + document.querySelector('.nr-book')?.dataset.nrPlate)
    if (now === last) return
    last = now
  }
}
/** The book as it stands: boxes, transforms on the way up from a text column, overflow, type, plate. */
const bookState = page => page.evaluate(() => {
  const r = e => { const b = e.getBoundingClientRect(); return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 } }
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface="spread"]')
  const book = document.querySelector('[data-testid="nr-book"]')
  const cols = [...wrap.querySelectorAll('.lab-book-col')].filter(c => !c.closest('.nr-leaf-layer'))
  const transformed = []
  for (let e = cols[0]; e && !e.matches('body'); e = e.parentElement) {
    const cs = getComputedStyle(e)
    if (cs.transform !== 'none' || (cs.scale && cs.scale !== 'none') || (cs.translate && cs.translate !== 'none' && cs.translate !== '0px')) transformed.push(e.className.slice(0, 40))
  }
  let outside = 0, words = 0
  for (const col of cols) {
    const c = col.getBoundingClientRect()
    for (const word of col.querySelectorAll('[data-testid="lab-word"]')) {
      const b = word.getBoundingClientRect()
      if (b.width === 0) continue
      words++
      if (b.left < c.left - 1.5 || b.right > c.right + 1.5) outside++
    }
  }
  const canvas = document.querySelector('.nr-book-plate')
  const b = book.getBoundingClientRect()
  let leather = null, paper = null
  if (canvas && canvas.width > 0) {
    const k = canvas.width / (canvas.clientWidth || 1), c = canvas.getBoundingClientRect()
    const at = (x, y) => [...canvas.getContext('2d').getImageData(Math.round((x - c.left) * k), Math.round((y - c.top) * k), 1, 1).data]
    // The board's rim left of the pages: the most opaque pixel of the 18 px beside the book's box.
    leather = [0, 0, 0, 0]
    for (let dx = -18; dx <= 0; dx += 2) { const px = at(b.left + dx, b.top + b.height * 0.3); if (px[3] > leather[3]) leather = px }
    paper = at(b.left + b.width / 4, b.top + b.height / 2)
  }
  const word = cols[0]?.querySelector('[data-testid="lab-word"]')
  return {
    book: r(book), wrap: r(wrap), cols: cols.map(c => ({ shown: Math.round(c.getBoundingClientRect().width * 10) / 10, laid: c.offsetWidth })),
    transformed, lines: wrap.querySelectorAll('.nr-dock-line, .nr-dock-lines').length, outside, words,
    font: word ? getComputedStyle(word).fontSize : null, fill: word ? getComputedStyle(word).webkitTextFillColor : null, ink: word ? getComputedStyle(word).color : null,
    plate: book.dataset.nrPlate ?? null, leather, paper,
    next: (() => { const n = document.querySelector('[data-testid="lab-page-next"]'); return n ? r(n) : null })(),
    foot: (() => { const n = document.querySelector('.nr-foot.is-desktop .nr-progress'); return n ? r(n) : null })(),
    chat: (() => { const n = document.querySelector('[data-testid="nr-chat"]'); return n ? r(n) : null })(),
    dock: document.querySelector('.lab[data-new-reader="1"]').getAttribute('data-nr-chat-dock'),
  }
})

// ---- B1 ----
for (const [width, height] of [[1440, 900], [1280, 800]]) {
  for (const theme of ['book', 'dark']) {
    const label = `B1 ${width} × ${height} ${theme}`
    const { context, page, errors } = await open('F315', { viewport: { width, height }, theme })
    const before = await place(page), words = await pageWords(page), rest = await bookState(page)
    await shot(page, `b1-${width}-${theme}-closed.png`)
    await openChat(page)
    const s = await bookState(page)
    await shot(page, `b1-${width}-${theme}-docked.png`)
    const w = Math.min(1712, width - 280 - 56), x = (width - 280 - w) / 2
    ok(`${label}: the docked book is the room left of the column less 28 px either side, full height`, Math.abs(s.book.x - x) < 1 && Math.abs(s.book.w - w) < 1 && Math.abs(s.book.y - rest.book.y) < 0.6 && Math.abs(s.book.h - rest.book.h) < 0.6 && Math.abs(s.book.y - 76) < 0.6 && Math.abs(s.book.h - (height - 130)) < 0.6, { book: s.book, want: { x, w }, rest: rest.book })
    ok(`${label}: nothing is squeezed: no transform from a text column up, every column as wide on screen as laid out, no stand-in lines, the text drawn in its own ink`,
      s.transformed.length === 0 && s.cols.length === 2 && s.cols.every(c => Math.abs(c.shown - c.laid) < 1) && s.lines === 0 && s.fill === s.ink, { transformed: s.transformed, cols: s.cols, lines: s.lines, fill: s.fill, ink: s.ink })
    ok(`${label}: every word stands inside its column, at the size it was`, s.words > 100 && s.outside === 0 && s.font === rest.font, { words: s.words, outside: s.outside, font: s.font, was: rest.font })
    ok(`${label}: the plate is drawn at the docked box${theme === 'book' ? ' (the board\'s rim left of the pages as at rest)' : ''}`, s.plate === 'ready' && !!s.paper && s.paper[3] > 200 && (theme !== 'book' || (!!s.leather && s.leather[3] > 40 && Math.abs(s.leather[3] - rest.leather[3]) < 30)), { plate: s.plate, leather: s.leather, atRest: rest.leather, paper: s.paper })
    ok(`${label}: the next tab stands on the docked book's edge, the foot line under its middle, neither in the column`, !!s.next && s.next.x + s.next.w <= s.chat.x && s.next.x + s.next.w >= s.book.x + s.book.w - 2 && !!s.foot && Math.abs(s.foot.x + s.foot.w / 2 - (s.book.x + s.book.w / 2)) < 2, { next: s.next, foot: s.foot, chat: s.chat })
    ok(`${label}: the place is kept docked`, before.paragraph !== null && same(before, await place(page)), { before, docked: await place(page) })
    await closeChat(page)
    const back = await bookState(page)
    ok(`${label}: closed again the book stands where it stood, holds the words it held, at the place`, JSON.stringify(back.book) === JSON.stringify(rest.book) && await pageWords(page) === words && same(before, await place(page)) && back.dock === null, { book: back.book, rest: rest.book, place: await place(page) })
    ok(`${label}: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// ---- T1 ----
{
  const hold = () => {
    window.__turn = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...a) { const made = animate.apply(this, a); if (this.closest?.('.nr-leaf-layer')) { made.pause(); window.__turn.push(made) } return made }
  }
  const STEPS = 8
  /** One turn, held: per frame the strips' boxes and the book's. */
  async function turn(page, key, name) {
    await page.evaluate(() => { window.__turn = [] })
    const book = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-book"]').getBoundingClientRect(); const p = document.querySelector('.nr-page.is-right').getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, spine: p.left, page: p.width, paper: (() => { const x = window.nrLeafClip('right', p.width, p.height, 0, p.width).match(/polygon\((.*)\)/)[1].split(',').map(point => parseFloat(point)); return Math.max(...x) - Math.min(...x) })() } })
    // By its tab, as a reader with the field in focus turns (an arrow key there moves the caret).
    const tab = await page.evaluate(id => { const b = document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } }, key === 'ArrowRight' ? 'lab-page-next' : 'lab-page-prev')
    await page.mouse.move(tab.x, tab.y, { steps: 2 })
    await page.mouse.click(tab.x, tab.y)
    await page.waitForFunction(() => window.__turn.length > 0, null, { timeout: 10000 }).catch(() => {})
    await page.waitForTimeout(300)
    const length = await page.evaluate(() => Math.max(0, ...window.__turn.map(a => Number(a.effect.getComputedTiming().endTime))))
    const frames = []
    for (let k = 0; k <= STEPS; k++) {
      await page.evaluate(t => { for (const a of window.__turn) a.currentTime = t }, Math.min(length - 0.01, length * k / STEPS))
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
      frames.push(await page.evaluate(() => {
        // What is drawn of a strip lying flat is its clip: a strip's box may reach past the paper (the curl's) or not (the soft leaf's).
        // Turned over, a strip is drawn mirrored in its box. Either leaf may be the one that turns here (the soft one loads after opening).
        const xs = clip => [...(clip?.match(/^polygon\((.*)\)$/)?.[1] ?? '').split(',')].map(point => parseFloat(point)).filter(Number.isFinite)
        const strips = [...document.querySelectorAll('.nr-leaf-layer .nr-strip')].map(s => ({ b: s.getBoundingClientRect(), laid: s.offsetWidth, cut: xs(getComputedStyle(s).clipPath).map(x => new DOMMatrix(getComputedStyle(s).transform).a < 0 ? s.offsetWidth - x : x) })).filter(s => s.b.width > 0.3)
        const layer = document.querySelector('.nr-leaf-layer')
        let scaled = false
        for (let e = layer; e && !e.matches('body'); e = e.parentElement) { const cs = getComputedStyle(e); if (cs.transform !== 'none' || (cs.scale && cs.scale !== 'none')) scaled = true }
        return { n: strips.length, left: Math.min(...strips.map(s => s.b.left)), right: Math.max(...strips.map(s => s.b.right)), top: Math.min(...strips.map(s => s.b.top)), bottom: Math.max(...strips.map(s => s.b.bottom)), laid: strips.reduce((sum, s) => sum + s.laid, 0), scaled, drawn: strips.every(s => s.cut.length) ? Math.max(...strips.map(s => s.b.left + Math.max(...s.cut))) - Math.min(...strips.map(s => s.b.left + Math.min(...s.cut))) : null }
      }))
      if (name) await shot(page, `${name}-${String(k).padStart(2, '0')}.png`)
    }
    await page.evaluate(() => { for (const a of window.__turn) a.finish() })
    await page.waitForFunction(() => !document.querySelector('.nr-leaf-layer > *'), null, { timeout: 10000 }).catch(() => {})
    await page.waitForTimeout(400)
    return { book, frames, length }
  }
  const share = t => t.frames.map(f => Math.round((f.right - f.left) / t.book.page * 100) / 100)
  const runs = {}
  for (const docked of [false, true]) {
    const { context, page, errors } = await open('F315', { theme: 'dark', init: hold, scale: SHOTS && docked ? 2 : 1 })
    if (docked) await openChat(page)
    await page.mouse.move(600, 880)
    runs[docked ? 'docked' : 'closed'] = { forward: await turn(page, 'ArrowRight', docked ? 't1-docked-forward' : ''), back: await turn(page, 'ArrowLeft', docked ? 't1-docked-back' : '') }
    ok(`T1 ${docked ? 'docked' : 'closed'}: no page error`, errors.length === 0, errors)
    await context.close()
  }
  for (const way of ['forward', 'back']) {
    const t = runs.docked[way], c = runs.closed[way]
    const outside = t.frames.filter(f => f.n === 0 || f.left < t.book.left - 2 || f.right > t.book.right + 2 || f.top < t.book.top - 2 || f.bottom > t.book.bottom + 2)
    ok(`T1 ${way}: beside the column the leaf stands in every frame, inside the book's box, with no sideways scale above it`, t.length > 0 && t.frames.length === STEPS + 1 && outside.length === 0 && t.frames.every(f => !f.scaled), { book: t.book, bad: outside.length, first: outside[0] ?? null })
    const first = way === 'forward' ? t.frames[0] : t.frames[STEPS]
    ok(`T1 ${way}: lying flat the leaf covers the paper of its page edge to edge (the docked page's own width)`, first.drawn !== null && Math.abs(first.drawn - t.book.paper) < 1.5 && t.book.paper / t.book.page > 0.95, { leaf: first.drawn, paper: t.book.paper, page: t.book.page })
    const a = share(t), b = share(c)
    ok(`T1 ${way}: the leaf is the same share of its page in every frame as with chat closed (±0.03)`, a.every((v, i) => Math.abs(v - b[i]) <= 0.03), { docked: a, closed: b })
  }
}

// ---- H1 ----
{
  const { context, page, errors } = await open('F021')
  const judge = await (await browser.newContext()).newPage()
  /** The marks as drawn: every box of every marked range (CSS Custom Highlight API), and the paint at both its ends. */
  const marks = async () => {
    const found = await page.evaluate(() => {
      const boxes = [], texts = []
      for (const [name, highlight] of CSS.highlights) {
        if (!/^tinct-mark/.test(name)) continue
        for (const range of highlight) {
          if (!range.startContainer.isConnected || range.startContainer.parentElement?.closest('.nr-leaf-layer, .lab-page-measure')) continue
          // Only a mark the reader sees: on CI a range of a page laid out ahead (out of sight, "meditation and water are
          // wedded for ever.", the chapter's last words) was read with the page on screen, closed but not docked.
          const shown = [...range.getClientRects()].filter(b => b.width > 6 && b.height > 6 && b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight)
          const host = range.startContainer.parentElement
          if (!shown.length || (host?.checkVisibility && !host.checkVisibility({ visibilityProperty: true, opacityProperty: true }))) continue
          texts.push(range.toString().replace(/\s+/g, ' ').trim())
          for (const b of shown) boxes.push([b.left, b.top, b.width, b.height])
        }
      }
      const cols = [...document.querySelectorAll('.lab-page-wrap .lab-book-col')].filter(c => !c.closest('.nr-leaf-layer')).map(c => { const b = c.getBoundingClientRect(); return [b.left, b.right] })
      const paper = (() => { const b = document.querySelector('.nr-page.is-left').getBoundingClientRect(); return [b.left + 30, b.top + b.height - 24] })()
      // The words on screen, for which marks the page can show (the docked page is narrower and holds fewer words).
      const onScreen = [...document.querySelectorAll('[data-testid="lab-word"]')].filter(word => {
        if (word.closest('.nr-leaf-layer, .lab-page-measure')) return false
        const b = word.getBoundingClientRect()
        return b.width > 0 && b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight && (!word.checkVisibility || word.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      }).map(word => word.textContent.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ')
      return { boxes, texts, cols, paper, onScreen }
    })
    const png = (await page.screenshot()).toString('base64')
    const paint = await judge.evaluate(async ([b64, boxes, paper]) => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0))
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
      const x = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })
      x.drawImage(bitmap, 0, 0)
      const at = (px, py) => [...x.getImageData(Math.round(px), Math.round(py), 1, 1).data].slice(0, 3)
      const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
      const ground = at(paper[0], paper[1])
      // A mark is a fill or a line under its words: in the lower half of each box some row of pixels is painted from
      // the box's left end to its right end (at least 95 % of it differs from the paper).
      let unpainted = 0
      for (const [l, t, w, h] of boxes) {
        let best = 0
        for (let y = Math.round(t + h * 0.5); y <= Math.round(t + h + 3); y++) {
          const row = x.getImageData(Math.round(l + 1), y, Math.max(1, Math.round(w - 2)), 1).data
          let n = 0
          for (let i = 0; i < row.length; i += 4) if (far([row[i], row[i + 1], row[i + 2]], ground) >= 12) n++
          best = Math.max(best, n / (row.length / 4))
        }
        if (best < 0.95) unpainted++
      }
      return { unpainted, ground }
    }, [png, found.boxes, found.paper])
    const outside = found.boxes.filter(([l, , w]) => !found.cols.some(([a, b]) => l >= a - 1.5 && l + w <= b + 1.5)).length
    return { boxes: found.boxes.map(b => b.map(Math.round)), texts: found.texts, onScreen: found.onScreen, outside, ...paint }
  }
  const before = await marks()
  const beforePng = await page.screenshot()
  await shot(page, 'h1-closed.png')
  const chat = await page.keyboard.press('c').then(() => page.waitForSelector('[data-testid="nr-chat"]', { timeout: 8000 })).catch(() => null)
  ok('H1: the page has marks, painted from end to end of each line, and chat opens on it', before.boxes.length > 1 && before.unpainted === 0 && before.outside === 0 && !!chat, { boxes: before.boxes.length, unpainted: before.unpainted, outside: before.outside })
  if (chat) {
    await settled(page)
    await waitForDockedSpread(page)
    // The marks are drawn again after the docked re-fit has laid the page out (the highlight ranges follow the new
    // words): wait for the same words to be marked, up to 8 s, then judge what was last read.
    // The same words are marked: every mark docked is one of the closed page's, and every closed mark whose words are still
    // on the docked page is marked there. On CI's metrics the closed spread held "meditation and water are wedded for
    // ever." at its foot, which the narrower docked page carries over to the next page.
    const same = docked => docked.texts.length > 0 && docked.texts.every(text => before.texts.includes(text)) &&
      before.texts.filter(text => docked.onScreen.includes(text.replace(/[.,;:!?]+$/, ''))).every(text => docked.texts.includes(text))
    let docked = await marks()
    for (let waited = 0; waited < 8000 && !same(docked); waited += 250) {
      await page.waitForTimeout(250)
      docked = await marks()
    }
    await shot(page, 'h1-docked.png')
    // On a failure the pictures and both reads go with the CI artifacts (artifacts/new-reader/chat-dock-h1).
    if (!(docked.boxes.length > 1 && docked.unpainted === 0 && docked.outside === 0 && same(docked))) {
      const dump = path.join('artifacts', 'new-reader', 'chat-dock-h1')
      fs.mkdirSync(dump, { recursive: true })
      await page.screenshot({ path: path.join(dump, 'h1-docked.png') })
      fs.writeFileSync(path.join(dump, 'h1-closed.png'), beforePng)
      fs.writeFileSync(path.join(dump, 'h1-marks.json'), JSON.stringify({ before, docked, viewport: page.viewportSize(), fonts: await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family} ${f.weight} ${f.style}`)) }, null, 1))
    }
    ok('H1: docked, the same words are marked, each line of a mark painted from end to end inside its column', docked.boxes.length > 1 && docked.unpainted === 0 && docked.outside === 0 && same(docked), { boxes: docked.boxes.length, unpainted: docked.unpainted, outside: docked.outside })
    await closeChat(page)
    const after = await marks()
    await shot(page, 'h1-closed-again.png')
    ok('H1: chat closed again, the marks stand exactly where they stood, painted to their right ends', JSON.stringify(after.boxes) === JSON.stringify(before.boxes) && after.unpainted === 0 && JSON.stringify(after.texts) === JSON.stringify(before.texts), { before: before.boxes.slice(0, 3), after: after.boxes.slice(0, 3), unpainted: after.unpainted })
  }
  ok('H1: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- M1 ----
{
  const { context, page, errors } = await open('F315')
  await openChat(page)
  for (const [name, button] of [['Appearance', 'nr-header-aa'], ['the edition panel', 'nr-header-edition'], ['the t menu', 'nr-header-t']]) {
    const there = await page.locator(`[data-testid="${button}"]`).count()
    if (!there) { ok(`M1 ${name}: its control is in the bar`, false); continue }
    await page.click(`[data-testid="${button}"]`)
    const panel = await page.waitForSelector('[data-testid="nr-panel"]:not([data-panel="chat"])', { timeout: 8000 }).catch(() => null)
    if (!panel) { ok(`M1 ${name}: opens beside the docked chat`, false); continue }
    await page.waitForTimeout(500)
    const probe = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="nr-panel"]:not([data-panel="chat"])')
      const chat = document.querySelector('[data-testid="nr-panel"][data-panel="chat"]')
      const p = panel.getBoundingClientRect(), c = chat.getBoundingClientRect()
      let over = 0, hit = 0
      for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) {
        const x = p.left + p.width * i / 12, y = p.top + p.height * j / 12
        if (x < c.left || x > c.right || y < c.top || y > c.bottom) continue
        over++
        if (panel.contains(document.elementFromPoint(x, y))) hit++
      }
      return { over, hit, panel: [Math.round(p.left), Math.round(p.top), Math.round(p.right), Math.round(p.bottom)], window: [innerWidth, innerHeight], kind: panel.dataset.panel }
    })
    await shot(page, `m1-${button}.png`)
    ok(`M1 ${name}: opens over the docked column, whole and inside the window`, probe.over > 10 && probe.hit === probe.over && probe.panel[0] >= 0 && probe.panel[2] <= probe.window[0] + 0.5 && probe.panel[3] <= probe.window[1] + 0.5, probe)
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-testid="nr-panel"]:not([data-panel="chat"])', { state: 'detached', timeout: 8000 }).catch(() => {})
    await page.waitForTimeout(300)
    if (!await page.locator('[data-testid="nr-chat"]').count()) await openChat(page)
  }
  ok('M1: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- A1 ----
{
  const { context, page, errors } = await open('F315')
  const tabs = () => page.evaluate(() => ({ attr: document.querySelector('.lab[data-new-reader="1"]').getAttribute('data-nr-tabs'), prev: Number(getComputedStyle(document.querySelector('[data-testid="lab-page-prev"]')).opacity), next: Number(getComputedStyle(document.querySelector('[data-testid="lab-page-next"]')).opacity) }))
  const b = await page.evaluate(() => { const r = document.querySelector('[data-testid="nr-book"]').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } })
  const mid = (b.top + b.bottom) / 2
  const at = async (x, y, wait = 300) => { await page.mouse.move(x, y, { steps: 3 }); await page.waitForTimeout(wait); return tabs() }
  let s = await at((b.left + b.right) / 2, mid)
  ok('A1: no tab while the pointer is over the middle of the book', s.prev === 0 && s.next === 0, s)
  s = await at(b.right - 40, b.top + 60)
  ok('A1: no tab at the book\'s edge far above the tab', s.prev === 0 && s.next === 0, s)
  s = await at(b.right - 40, mid + 20)
  ok('A1: the next tab alone when the pointer is at the right edge half-way up', s.next > 0.9 && s.prev === 0, s)
  await shot(page, 'a1-next-zone.png')
  s = await at(b.right - 260, mid + 20)
  ok('A1: gone 300 ms after the pointer leaves the zone, still over the book', s.prev === 0 && s.next === 0, s)
  await shot(page, 'a1-left-zone.png')
  s = await at(b.left + 40, mid - 30)
  ok('A1: the previous tab alone at the left edge (dimmer where there is no page before)', s.prev > 0.3 && s.next === 0, s)
  s = await at((b.left + b.right) / 2, mid)
  await page.evaluate(() => document.querySelector('[data-testid="lab-page-next"]').focus({ focusVisible: true }))
  await page.waitForTimeout(300)
  s = await tabs()
  ok('A1: keyboard focus on a tab shows it', s.next > 0.9, s)
  ok('A1: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- C1, F1 ----
{
  const { context, page, errors } = await open('F184')
  if (!await page.locator('[data-testid="nr-chat"]').count()) await openChat(page)
  await page.waitForTimeout(700)
  const view = () => page.evaluate(() => {
    const thread = document.querySelector('[data-testid="nr-chat-thread"]')
    const t = thread.getBoundingClientRect()
    const turns = [...thread.querySelectorAll('[data-testid="nr-chat-question"], [data-testid="nr-chat-answer"]')].map(e => e.getBoundingClientRect())
    const field = document.querySelector('[data-testid="nr-chat"] .nr-chat-field-input').getBoundingClientRect()
    const buttons = [...document.querySelectorAll('[data-testid="nr-chat"] .nr-chat-field-button')].map(e => e.getBoundingClientRect())
    return { turns: turns.length, inView: turns.filter(b => b.bottom > t.top + 1 && b.top < t.bottom - 1).length, scrollTop: Math.round(thread.scrollTop), field: { h: Math.round(field.height * 10) / 10, inWindow: field.bottom <= innerHeight }, pitch: buttons.slice(1).map((b, i) => Math.round((b.left - buttons[i].left) * 10) / 10) }
  })
  const opened = await view()
  await shot(page, 'c1-opened.png')
  ok('C1: a chat with earlier turns opens clean: no turn in view, the field in the window', opened.turns >= 2 && opened.inView === 0 && opened.field.inWindow && opened.scrollTop > 0, opened)
  const box = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-chat-thread"]').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 } })
  await page.mouse.move(box.x, box.y)
  await page.mouse.wheel(0, -4000)
  await page.waitForTimeout(500)
  const up = await view()
  await shot(page, 'c1-scrolled-up.png')
  ok('C1: scrolling up brings the earlier turns into view', up.inView >= 2 && up.scrollTop < opened.scrollTop, up)
  ok('F1: the desktop field and its two controls are there', !!opened.field && opened.pitch.length === 2, { field: opened.field, pitch: opened.pitch })
  softCheck(Math.abs(opened.field.h - 30) < 0.6 && opened.pitch.every(p => Math.abs(p - 21) < 0.6), 'Chat dock F1: the desktop field is 30 px high and its controls 21 px apart', { field: opened.field, pitch: opened.pitch })
  ok('C1/F1: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- S1: the desktop chat's type is the cards', never larger than the book's ----
for (const [state, name] of [['F184', 'docked column'], ['F179', 'margin column']]) {
  for (const [query, label] of [['', 'default size'], ['textSize=smallest', 'smallest size'], ['theme=dark', 'Dark']]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' })
    const host = new URL(BASE).host
    await context.route('**/*', route => { const url = new URL(route.request().url()); return url.protocol === 'data:' || url.protocol === 'blob:' || url.host === host ? route.continue() : route.abort() })
    const page = await context.newPage()
    await page.goto(`${BASE}?state=${state}${query ? '&' + query : ''}`)
    await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
    if (!await page.locator('[data-testid="nr-chat"]').count()) await openChat(page)
    await page.waitForTimeout(600)
    const type = await page.evaluate(() => {
      const px = (selector, root = document) => { const e = root.querySelector(selector); return e ? parseFloat(getComputedStyle(e).fontSize) : null }
      const line = (selector) => { const e = document.querySelector(selector); return e ? parseFloat(getComputedStyle(e).lineHeight) : null }
      const word = [...document.querySelectorAll('[data-testid="lab-word"]')].find(w => !w.closest('.nr-chat, .nr-leaf-layer, .lab-page-measure') && w.getBoundingClientRect().width > 0)
      return { answer: px('[data-testid="nr-chat-answer"] p, [data-testid="nr-chat-answer"]'), answerLine: line('[data-testid="nr-chat-answer"] p, [data-testid="nr-chat-answer"]'), question: px('[data-testid="nr-chat-question"]'), passage: px('.nr-chat-passage'), divider: px('[data-testid="nr-chat-divider"]'), book: word ? parseFloat(getComputedStyle(word).fontSize) : null }
    })
    const cap = Math.min(15, type.book ?? 15)
    ok(`S1 ${name}, ${label}: answers and questions at the cards' 15 px on 21, never larger than the book's text; the quote and the divider smaller still`,
      type.answer !== null && type.book !== null && Math.abs(type.answer - cap) < 0.1 && Math.abs(type.question - cap) < 0.1 && Math.abs(type.answerLine - cap * 1.4) < 0.2 && (type.passage === null || type.passage < type.answer) && (type.divider === null || type.divider <= type.answer), type)
    await context.close()
  }
}
{
  // The empty chat's placeholder on one line in the 280 px column.
  const { context, page, errors } = await open('F315')
  await openChat(page)
  const h = await page.evaluate(() => document.querySelector('[data-testid="nr-chat"] .nr-chat-field-input').getBoundingClientRect().height)
  softCheck(Math.abs(h - 30) < 0.6, 'Chat dock F1: the empty docked chat\'s field is one line, 30 px high (its placeholder wrapped it to 58 px)', { h })
  ok('F1: no page error', errors.length === 0, errors)
  await context.close()
}

// ---- J1: the docked column hangs from the bar (the 3D book's pill) as the bar's menus do (Anders, 2 Jan 2027) ----
{
  /** The joint of whatever hangs from the bar now: the bar's or pill's foot, the panel's box and corners, its joins, its shadow. */
  const joint = (page, chat) => page.evaluate(chat => {
    const r = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom } }
    const panel = chat ? document.querySelector('.nr-panel-layer[data-nr-chat-place="dock"]:not([data-leaving]) > .nr-panel[data-panel="chat"]') : document.querySelector('.nr-panel.is-desktop:not([data-panel="chat"])')
    if (!panel) return null
    const layer = panel.parentElement, header = document.querySelector('[data-testid="nr-header"]'), icons = document.querySelector('.nr-header-icons')
    const join = [...layer.querySelectorAll('[data-testid="nr-panel-join"]')].filter(j => getComputedStyle(j).display !== 'none' && j.getBoundingClientRect().width > 0).map(r)
    const p = r(panel), cs = getComputedStyle(panel), ic = getComputedStyle(icons)
    // What shows at the bar's foot just inside the panel's open side: the panel's own surface (a menu, or the column's strip)
    // painted over the bar and its hairline (by the stacking order: neither takes the pointer there, so no hit test tells it).
    const fx = p.l + 30, fy = r(header).b - 0.5, hz = Number(getComputedStyle(header).zIndex) || 0
    const over = el => { const z = Number(getComputedStyle(el).zIndex); return Number.isFinite(z) && (z > hz || (z === hz && !!(header.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))) }
    const foot = [layer, ...layer.querySelectorAll('*')].find(el => { const b = el.getBoundingClientRect(); return b.left <= fx && b.right >= fx && b.top <= fy && b.bottom >= fy && over(el) && getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)' })
    return { three: !!document.querySelector('.lab[data-nr-b3]'), header: r(header), icons: r(icons), panel: p, join, radius: [cs.borderTopLeftRadius, cs.borderTopRightRadius], shadow: cs.boxShadow,
      pill: [ic.borderBottomLeftRadius, ic.borderBottomRightRadius], footIsPanel: !!foot }
  }, chat)
  /** The menu's joint and the column's, each told from its own panel: where the join meets the panel, how the panel meets the bar. */
  const shape = j => j && (j.three
    ? { top: +(j.panel.t - j.icons.b).toFixed(2), left: +(j.panel.l - j.icons.l).toFixed(2), right: +(j.panel.r - j.icons.r).toFixed(2), radius: j.radius.join(' '), pill: j.pill.join(' '), shadow: j.shadow }
    : { top: +(j.panel.t - j.header.b).toFixed(2) <= 0 ? 'at the bar' : 'below', join: j.join.map(b => ({ top: +(b.t - j.header.b).toFixed(2), meets: +(b.r - j.panel.l).toFixed(2), w: +(b.r - b.l).toFixed(2), h: +(b.b - b.t).toFixed(2) })).slice(0, 1), foot: j.footIsPanel, shadow: j.shadow })
  for (const [width, three] of [[1440, false], [1920, false], [1440, true]]) for (const theme of ['book', 'dark']) {
    const label = `J1 ${three ? '3D ' : ''}${width} ${theme}`
    const { context, page, errors } = await open(three ? 'F315&book3d=1' : 'F315', { viewport: { width, height: 900 }, theme })
    if (three) await page.waitForFunction(() => window.__book3d?.on === true, null, { timeout: 60000 }).catch(() => {})
    await page.mouse.move(width - 120, 28); await page.waitForTimeout(400)
    await page.click('[data-testid="nr-header-aa"]')
    await page.waitForTimeout(700)
    const menu = await joint(page, false)
    await page.keyboard.press('Escape'); await page.waitForTimeout(500)
    await openChat(page)
    await page.waitForTimeout(700)
    const column = await joint(page, true)
    const [want, got] = [shape(menu), shape(column)]
    if (three && !menu?.three) { ok(`${label}: the 3D book stands on the state page`, false); await context.close(); continue }
    ok(`${label}: the docked column meets the ${three ? 'pill' : 'bar'} as Appearance does (${three ? 'at the pill\'s foot, as wide, square there' : 'over the hairline, the same 16 px join at its open side, the same shadow'})`,
      !!want && !!got && JSON.stringify(got) === JSON.stringify(want) && (three || (got.join.length === 1 && got.foot)), { menu: want, column: got })
    ok(`${label}: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
