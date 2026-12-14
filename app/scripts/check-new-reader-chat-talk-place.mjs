#!/usr/bin/env node
/**
 * Chat and Talk never lose the reader's place (slice S4 part b; docs/design/reader-redesign/build/TESTS.md § 3,
 * progress/prep-s4.md § 3 "Reading position"). On the state page (scripts/reader-states/serve.mjs), with every route
 * canned and no AI, Talk or microphone call leaving the page:
 *   C1  opening and closing chat keeps the place (spread, margin reader, phone);
 *   C2  opening Talk and ending the call keeps the place (spread, margin reader, phone);
 *   C3  Talk's "next chapter" moves the book to chapter 2, and "undo" brings back the place before the move (F203);
 *   C4  Talk is the narration ribbon in every layout (owner ruling 11 Dec 2026, option A refined; DESIGN-RULES.md
 *       12.5a: it was minimising and reopening Talk's panel or card, which no longer exist), and the place holds
 *       while it is up.
 * The docked chat (owner, 11 Dec 2026; DESIGN-RULES.md 10.4a):
 *   D1  on the spread chat is a 280 px column at the window's right; the book shrinks and slides left (scale
 *       (1440 − 280 − 56) / 1312) and keeps its full height; the words on the pages are the same words; a page turn
 *       while chat is open turns the page and the way back returns to the place; closing puts every box back and leaves
 *       no trace (no stand-in lines, no dock attribute, no variables);
 *   D2  with reduced motion the book stands at its end state at once, and back at once;
 *   D3  the column hangs from the bar (owner ruling, Anders, 11 Dec 2026: "Option 1 alt, ending at page bottom"; rules
 *       9.2a, 10.4a) in Book, Light and Dark at 900 and 760 high: it ends level with the book's bottom edge (±2 px), the
 *       bar is --nr-bar while chat is docked, no pixel differs between the bar and the column's top across their seam,
 *       and the bar is unpainted again once chat has closed; in Dark the page stays the lightest surface: bar and column
 *       are --nr-bar-docked, one colour, and the page is at least 5 L* lighter (owner ruling, Anders, 11 Dec 2026: "B");
 *   M1  in the margin reader chat takes the notes column under "Margin | Chat": the notes step aside, "Margin" brings
 *       them back at exactly their boxes, opening chat from the t menu shows Chat again, closing gives the column back.
 * The place is the reader's own read-out (`lab-root` data-chapter and data-place); a paged layout may show the end of
 * the previous paragraph first, so a place is compared by chapter and paragraph.
 *
 *   node scripts/check-new-reader-chat-talk-place.mjs [--base http://127.0.0.1:3210/reader]
 */
import { chromium } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'

const args = process.argv.slice(2)
const at = args.indexOf('--base')
const BASE = at >= 0 ? args[at + 1] : 'http://127.0.0.1:3210/reader'
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

async function open(state, phone, reducedMotion) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, serviceWorkers: 'block', ...(reducedMotion ? { reducedMotion } : {}) })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${BASE}?state=${state}`)
  await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
  await page.waitForTimeout(800)
  return { context, page, errors }
}
const place = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const [paragraph] = String(root?.dataset.place || '').split(':')
  return { chapter: root?.dataset.chapter ?? null, paragraph: paragraph === '' ? null : Number(paragraph) }
})
// A place past the chapter's opening, so a lost place shows: the paged layouts turn two pages on, the margin reader scrolls.
async function advance(page, layout) {
  if (layout.name === 'margin') { await page.mouse.move(600, 450); await page.mouse.wheel(0, 1400) }
  else { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); await page.keyboard.press('ArrowRight') }
  await page.waitForTimeout(1200)
}
const same = (a, b) => a.chapter === b.chapter && a.paragraph === b.paragraph
const shown = (page, id) => page.waitForSelector(`[data-testid="${id}"]`, { timeout: 30000 })
const gone = (page, id) => page.waitForSelector(`[data-testid="${id}"]`, { state: 'detached', timeout: 30000 })
// The phone opens chat and Talk from the t menu.
async function fromMenu(page, row) {
  await page.click('[data-testid="nr-header-t"]', { timeout: 30000 })
  await page.waitForSelector('[data-testid="nr-panel"][data-panel="t"]', { timeout: 30000 })
  await page.evaluate(id => document.querySelector(`[data-testid="nr-menu-row"][data-row="${id}"]`)?.click(), row)
}

const box = (page, selector) => page.evaluate(selector => {
  const element = document.querySelector(selector)
  if (!element) return null
  const { x, y, width, height } = element.getBoundingClientRect()
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, width: Math.round(width * 10) / 10, height: Math.round(height * 10) / 10 }
}, selector)
const pageWords = page => page.evaluate(() => [...document.querySelectorAll('.lab-page-wrap .lab-book-col')]
  .filter(col => !col.closest('.nr-leaf-layer')).map(col => [...col.querySelectorAll('[data-testid="lab-word"]')].map(word => word.textContent).join(' ')).join(' | '))
const traces = page => page.evaluate(() => ({
  dock: document.querySelector('.lab[data-new-reader="1"]')?.getAttribute('data-nr-chat-dock') ?? null,
  lines: document.querySelectorAll('.nr-dock-lines').length,
  vars: /--nr-dock/.test(document.querySelector('.lab[data-new-reader="1"]')?.getAttribute('style') ?? ''),
}))
// The book's bottom edge as the reader sees it: its board (Book, Light, White) or Dark's paper block.
const bookEdge = page => page.evaluate(() => Math.round(document.querySelector('[data-testid="nr-book"] > .nr-cloth, .nr-book > .nr-cloth').getBoundingClientRect().bottom * 10) / 10)
// D1, while chat is docked on the spread (the caller opened it at `before`).
async function docked(page, before) {
  await page.waitForTimeout(700)
  const chat = await box(page, '[data-testid="nr-chat"]')
  const book = await box(page, '[data-testid="nr-book"]')
  const scale = (1440 - 280 - 56) / 1312
  const edge = await bookEdge(page)
  ok('spread D1: chat is a 280 px column at the window\'s right, from under the bar to the book\'s bottom edge [owner ruling 11 Dec 2026: "Option 1 alt, ending at page bottom"]', !!chat && Math.abs(chat.x - 1160) < 1.5 && Math.abs(chat.y - 56) < 1.5 && Math.abs(chat.x + chat.width - 1440) < 1 && Math.abs(chat.y + chat.height - edge) <= 2, { chat, edge })
  ok('spread D1: the book shrinks and slides left, full height', !!book && Math.abs(book.x - 28) < 1 && Math.abs(book.width - 1312 * scale) < 1.5 && Math.abs(book.y - 89) < 1 && Math.abs(book.height - 755) < 1, { book, scale })
  const lines = await page.evaluate(() => document.querySelectorAll('.lab-page-wrap .nr-dock-line').length)
  ok('spread D1: the text is drawn by its stand-in lines', lines > 20, { lines })
  return chat
}
const LAYOUTS = [
  { name: 'spread', phone: false, chat: 'F315', talk: 'F185' },
  { name: 'margin', phone: false, chat: 'F179', talk: 'F180' },
  { name: 'phone', phone: true, chat: 'F188', talk: 'F190' },
]

for (const layout of LAYOUTS) {
  // C1
  {
    const { context, page, errors } = await open(layout.chat, layout.phone)
    await advance(page, layout)
    const before = await place(page)
    if (layout.phone) await fromMenu(page, 'chat'); else await page.keyboard.press('c')
    await shown(page, 'nr-chat')
    const during = await place(page)
    if (layout.name === 'spread') await docked(page, before)
    if (layout.name === 'margin') {
      const column = await box(page, '[data-testid="nr-chat-margin"]')
      ok('margin D: chat stands in the notes column', !!column && Math.abs(column.x - 1070) < 2 && Math.abs(column.width - 300) < 2, column)
      ok('margin D: Chat is the toggle\'s choice', await page.getAttribute('[data-testid="nr-chat-tab-chat"]', 'aria-selected') === 'true')
    }
    await page.click('[data-testid="nr-chat-close"]')
    await gone(page, 'nr-chat')
    await page.waitForTimeout(600)
    const after = await place(page)
    ok(`${layout.name} C1: chat opens and closes at the same place`, before.paragraph !== null && same(before, during) && same(before, after), { before, during, after })
    ok(`${layout.name} C1: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // C2 and C4
  {
    const { context, page, errors } = await open(layout.talk, layout.phone)
    await advance(page, layout)
    const before = await place(page)
    if (layout.phone) await fromMenu(page, 'talk'); else await page.keyboard.press('t')
    await shown(page, 'nr-talk-status')
    await page.waitForSelector('[data-testid="nr-talk-status"]', { timeout: 30000 })
    await page.waitForTimeout(400)
    const minimised = await place(page)
    const surface = await page.evaluate(() => ({
      ribbon: document.querySelector('[data-testid="nr-ribbon"]')?.getAttribute('data-mode'),
      inRibbon: !!document.querySelector('[data-testid="nr-ribbon"] [data-testid="nr-talk-status"]'),
      panel: !!document.querySelector('[data-testid="nr-panel"][data-panel="talk"], .nr-talk-layer'),
    }))
    ok(`${layout.name} C4: Talk is the narration ribbon, not a panel or card`, surface.ribbon === 'talk' && surface.inRibbon && !surface.panel, surface)
    await page.waitForSelector('[data-testid="nr-talk-end"]', { timeout: 30000 })
    await page.click('[data-testid="nr-talk-end"]')
    await gone(page, 'nr-talk-status')
    await page.waitForTimeout(600)
    const after = await place(page)
    ok(`${layout.name} C4: Talk in the ribbon keeps the place`, same(before, minimised), { before, minimised })
    ok(`${layout.name} C2: Talk ends where it began`, before.paragraph !== null && same(before, after), { before, after })
    ok(`${layout.name} C2: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// The docked page against the closed page, only scaled (owner review, 11 Dec 2026: "pixel-identical to the closed
// spread, only scaled"): each closed line is scaled by s about its middle and slid to its docked place, and the picture
// is compared with the docked screen over the lines' boxes (PSNR, dB). Glyphs drawn afresh at the smaller size snap to
// whole pixels and run words together ("Siamunfurling"), which scores far lower.
async function dockedLikeClosed(page, closedPng) {
  const dockedPng = await page.screenshot()
  return page.evaluate(async ([closed, docked]) => {
    const load = src => new Promise(resolve => { const image = new Image(); image.onload = () => resolve(image); image.src = src })
    const [A, B] = await Promise.all([load(closed), load(docked)])
    const s = parseFloat(getComputedStyle(document.querySelector('.lab[data-new-reader="1"]')).getPropertyValue('--nr-dock-s'))
    const book = document.querySelector('[data-testid="nr-book"]').getBoundingClientRect()
    const canvas = document.createElement('canvas')
    canvas.width = A.width; canvas.height = A.height
    const draw = canvas.getContext('2d')
    draw.fillStyle = '#ff00ff'
    draw.fillRect(0, 0, canvas.width, canvas.height)
    for (const line of document.querySelectorAll('.lab-page-wrap .lab-book-col .nr-dock-line')) {
      const words = [...line.querySelectorAll('.nr-dock-w')].map(word => word.getBoundingClientRect())
      if (!words.length) continue
      const box = line.getBoundingClientRect()
      const left = Math.min(...words.map(word => word.left)), right = Math.max(...words.map(word => word.right))
      const middle = box.top + box.height / 2, height = box.height / s
      draw.drawImage(A, 64 + (left - book.left) / s, middle - height / 2, (right - left) / s, height, left, box.top, right - left, box.height)
    }
    const want = draw.getImageData(0, 0, canvas.width, canvas.height).data
    draw.drawImage(B, 0, 0)
    const got = draw.getImageData(0, 0, canvas.width, canvas.height).data
    let error = 0, count = 0
    for (let i = 0; i < want.length; i += 4) {
      if (want[i] === 255 && want[i + 1] === 0 && want[i + 2] === 255) continue
      for (let k = 0; k < 3; k++) { const e = want[i + k] - got[i + k]; error += e * e; count++ }
    }
    return { scale: s, pixels: count / 3, psnr: Math.round(10 * Math.log10(255 * 255 / (error / count)) * 10) / 10 }
  }, [`data:image/png;base64,${closedPng.toString('base64')}`, `data:image/png;base64,${dockedPng.toString('base64')}`])
}

// D1: the words, the docked page against the closed one, a page turn beside the chat and back, no trace after closing.
{
  const { context, page, errors } = await open('F315', false)
  await advance(page, LAYOUTS[0])
  const before = await place(page)
  const words = await pageWords(page)
  const book = await box(page, '[data-testid="nr-book"]')
  const closedPng = await page.screenshot()
  await page.keyboard.press('c')
  await shown(page, 'nr-chat')
  await docked(page, before)
  ok('spread D1: the words on the pages are the same words', await pageWords(page) === words)
  const likeness = await dockedLikeClosed(page, closedPng)
  ok('spread D1: the docked page is the closed page, only scaled (PSNR over the lines at least 30 dB; letters snapped to whole pixels score about 18)', likeness.psnr >= 30 && likeness.pixels > 100000, likeness)
  await page.click('[data-testid="lab-page-next"]')
  await page.waitForTimeout(1400)
  const turned = await place(page)
  ok('spread D1: a page turn beside the chat turns the page', !same(turned, before) || await pageWords(page) !== words, { before, turned })
  ok('spread D1: the turned page is drawn docked too', (await traces(page)).lines > 0 && Math.abs((await box(page, '[data-testid="nr-book"]')).x - 28) < 1)
  await page.click('[data-testid="lab-page-prev"]')
  await page.waitForTimeout(1400)
  ok('spread D1: and the way back returns to the place and its words', same(await place(page), before) && await pageWords(page) === words, { before, back: await place(page) })
  await page.click('[data-testid="nr-chat-close"]')
  await gone(page, 'nr-chat')
  await page.waitForTimeout(800)
  ok('spread D1: closing puts the book back where it stood', JSON.stringify(await box(page, '[data-testid="nr-book"]')) === JSON.stringify(book), { book, after: await box(page, '[data-testid="nr-book"]') })
  ok('spread D1: closing leaves no trace', JSON.stringify(await traces(page)) === JSON.stringify({ dock: null, lines: 0, vars: false }), await traces(page))
  ok('spread D1: closing keeps the place', same(await place(page), before), { before, after: await place(page) })
  ok('spread D1: no page error', errors.length === 0, errors)
  await context.close()
}

// D2: reduced motion: the end state at once, and back at once.
{
  const { context, page, errors } = await open('F315', false, 'reduce')
  await page.keyboard.press('c')
  await shown(page, 'nr-chat')
  await page.waitForTimeout(120)
  const book = await box(page, '[data-testid="nr-book"]')
  ok('spread D2: reduced motion docks the book at once', !!book && Math.abs(book.x - 28) < 1, book)
  await page.click('[data-testid="nr-chat-close"]')
  await page.waitForTimeout(150)
  const back = await box(page, '[data-testid="nr-book"]')
  ok('spread D2: and puts it back at once', !!back && Math.abs(back.x - 64) < 1 && (await traces(page)).dock === null, back)
  ok('spread D2: no page error', errors.length === 0, errors)
  await context.close()
}

// D3: the column hangs from the bar and ends at the book's bottom edge, in every theme and at two heights.
for (const theme of ['book', 'light', 'dark']) {
  for (const height of [900, 760]) {
    const context = await browser.newContext({ viewport: { width: 1440, height }, deviceScaleFactor: 1, serviceWorkers: 'block' })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(`${BASE}?state=F315&theme=${theme}`)
    await page.waitForSelector('html[data-state-ready="true"]', { timeout: 60000 })
    await page.waitForTimeout(800)
    const label = `spread D3 ${theme} ${height}:`
    const bar = () => page.evaluate(() => {
      const header = document.querySelector('[data-testid="nr-header"]')
      const probe = document.createElement('div')
      probe.style.background = 'var(--nr-bar)'
      header.parentElement.append(probe)
      const token = getComputedStyle(probe).backgroundColor
      probe.remove()
      return { now: getComputedStyle(header).backgroundColor, token }
    })
    await page.keyboard.press('c')
    await shown(page, 'nr-chat')
    await page.waitForFunction(() => document.querySelector('.lab[data-new-reader="1"]')?.getAttribute('data-nr-chat-dock') === 'open', null, { timeout: 10000 })
    await page.waitForTimeout(400)
    const panel = await box(page, '[data-testid="nr-panel"][data-panel="chat"]')
    const edge = await bookEdge(page)
    ok(`${label} the column ends level with the book's bottom edge (±2 px)`, !!panel && Math.abs(panel.y + panel.height - edge) <= 2 && panel.y + panel.height < height - 20, { panel, edge })
    ok(`${label} the column's foot corner is rounded on the room's side, square at the window's edge (9.2b)`, await page.evaluate(() => { const style = getComputedStyle(document.querySelector('[data-testid="nr-panel"][data-panel="chat"]')); return style.borderBottomLeftRadius === '16px' && style.borderBottomRightRadius === '0px' }))
    ok(`${label} the concave join on the column's left (9.2b)`, await page.locator('[data-testid="nr-panel"][data-panel="chat"] [data-testid="nr-panel-join"]').count() === 1)
    const open = await bar()
    ok(`${label} the bar is --nr-bar while chat is docked (9.2a, 9.2c)`, open.now === open.token, open)
    if (theme === 'dark') {
      const surfaces = await page.evaluate(() => {
        const lightness = colour => {
          const [r, g, b] = colour.match(/[\d.]+/g).slice(0, 3).map(value => {
            const c = Number(value) / 255
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
          })
          const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
          return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y
        }
        const style = selector => getComputedStyle(document.querySelector(selector)).backgroundColor
        const docked = getComputedStyle(document.querySelector('.lab[data-new-reader="1"]')).getPropertyValue('--nr-bar-docked').trim()
        const probe = document.createElement('div')
        probe.style.background = docked
        document.body.append(probe)
        const token = getComputedStyle(probe).backgroundColor
        probe.remove()
        const bar = style('[data-testid="nr-header"]')
        const column = style('[data-testid="nr-panel"][data-panel="chat"]')
        let paper = style('[data-testid="nr-page-right"]')
        if (paper === 'rgba(0, 0, 0, 0)' || paper === 'transparent') {
          const plate = document.querySelector('.nr-book[data-nr-plate="ready"] > canvas.nr-book-plate')
          const pageEl = document.querySelector('[data-testid="nr-page-right"]')
          if (plate && pageEl) {
            const pr = plate.getBoundingClientRect()
            const er = pageEl.getBoundingClientRect()
            const sx = Math.round(((er.left + er.width / 2 - pr.left) / pr.width) * plate.width)
            const sy = Math.round(((er.top + er.height / 2 - pr.top) / pr.height) * plate.height)
            const px = plate.getContext('2d')?.getImageData(sx, sy, 1, 1).data
            if (px && px[3] > 0) paper = `rgb(${px[0]}, ${px[1]}, ${px[2]})`
          }
        }
        return { bar, column, paper, token, difference: Math.round((lightness(paper) - lightness(bar)) * 100) / 100 }
      })
      ok(`${label} bar and column are --nr-bar-docked, one colour [owner ruling 11 Dec 2026: "B"]`, surfaces.bar === surfaces.token && surfaces.column === surfaces.token, surfaces)
      ok(`${label} the page is the lightest surface: at least 5 L* lighter than bar and column [owner ruling 11 Dec 2026: "B"]`, surfaces.difference >= 5, surfaces)
    }
    // Over the column, from the bar's icons down to the chat's head: one surface, every pixel the same.
    const seam = await page.screenshot({ clip: { x: 1170, y: 42, width: 260, height: 24 } })
    const spread = await page.evaluate(async src => {
      const image = new Image()
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')
      context.drawImage(image, 0, 0)
      const data = context.getImageData(0, 0, image.width, image.height).data
      let most = 0
      for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(data[i + c] - data[c]))
      return most
    }, `data:image/png;base64,${seam.toString('base64')}`)
    ok(`${label} no seam: the bar and the column's top are the same pixels`, spread === 0, { spread })
    await page.click('[data-testid="nr-chat-close"]')
    await gone(page, 'nr-chat')
    await page.waitForTimeout(900)
    const closed = await bar()
    ok(`${label} the bar is unpainted again after closing (9.2a)`, closed.now === 'rgba(0, 0, 0, 0)', closed)
    ok(`${label} no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// M1: the margin reader's toggle keeps the notes exactly.
{
  const { context, page, errors } = await open('F018', false)
  const notes = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-margin-note"]')].map(note => {
    const { x, y, width, height } = note.getBoundingClientRect()
    return { x, y, width, height, seen: getComputedStyle(note).visibility === 'visible' }
  }))
  const before = await place(page)
  const resting = await notes()
  await fromMenu(page, 'chat')
  await shown(page, 'nr-chat')
  await page.waitForTimeout(300)
  ok('margin M1: the reader has notes to keep', resting.length > 0 && resting.every(note => note.seen), resting.length)
  ok('margin M1: Chat takes the column and the notes step aside', (await notes()).every(note => !note.seen) && await page.isVisible('[data-testid="nr-chat-input"]'))
  await page.click('[data-testid="nr-chat-tab-margin"]')
  await page.waitForTimeout(200)
  ok('margin M1: "Margin" brings the notes back exactly', JSON.stringify(await notes()) === JSON.stringify(resting), { resting, now: await notes() })
  ok('margin M1: "Margin" is shown chosen', await page.getAttribute('[data-testid="nr-chat-tab-margin"]', 'aria-selected') === 'true')
  await fromMenu(page, 'chat')
  await page.waitForTimeout(300)
  ok('margin M1: opening chat from the t menu shows Chat again', await page.getAttribute('[data-testid="nr-chat-tab-chat"]', 'aria-selected') === 'true' && await page.isVisible('[data-testid="nr-chat-input"]'))
  await page.click('[data-testid="nr-chat-close"]')
  await gone(page, 'nr-chat-margin')
  await page.waitForTimeout(300)
  ok('margin M1: closing gives the column back to the notes', JSON.stringify(await notes()) === JSON.stringify(resting))
  ok('margin M1: the place is kept', same(await place(page), before), { before, after: await place(page) })
  ok('margin M1: no page error', errors.length === 0, errors)
  await context.close()
}

// C3
{
  const { context, page, errors } = await open('F203', false)
  await advance(page, LAYOUTS[0])
  const before = await place(page)
  await page.keyboard.press('t')
  await page.waitForSelector('[data-testid="nr-paragraph"][data-chapter="2"]', { timeout: 30000 })
  await page.waitForSelector('[data-testid="nr-notice"][data-notice="talk-moved"]', { timeout: 30000 })
  const moved = await place(page)
  await page.click('[data-testid="nr-notice"][data-notice="talk-moved"] button, [data-testid="nr-notice"][data-notice="talk-moved"] .nr-chat-quiet-link')
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.chapter === '1', null, { timeout: 30000 })
  await page.waitForTimeout(800)
  const back = await place(page)
  ok('spread C3: Talk moved the book to chapter 2', moved.chapter === '2', { before, moved })
  ok('spread C3: undo returns to the place before the move', same(before, back) || (back.chapter === before.chapter && Math.abs(back.paragraph - before.paragraph) <= 1), { before, back })
  ok('spread C3: the move line leaves with the undo', await page.locator('[data-testid="nr-notice"][data-notice="talk-moved"]').count() === 0)
  ok('spread C3: no page error', errors.length === 0, errors)
  await context.close()
}

await browser.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
