#!/usr/bin/env node
/**
 * A long note opens as a page (Anders, 1 Jan 2027, feedback items 9 and 10 and screenshot S1: "When a note in book mode
 * becomes long, it opens a full page (that is easy to close) – and maybe with chat on the side rather than at the
 * bottom?", "Need to fix this scroll bar situation"; approved mockup "Long note opens as a page").
 *
 * Built dist on 127.0.0.1, every other host stubbed, the AI route answered here with a canned stream (nothing reaches a
 * model), synthetic notes only. Genesis 2 in the King James with a long note on verse 1 and a short note beside verse 6.
 *
 *   L1  The short note's card: no open-as-page control, no scroll area inside the card.
 *   L2  The long note's card: the note is clipped and fades at the foot, the card has no scroll area of its own, the
 *       open-as-page control stands beside ×. A short note typed past the card's height gets the control too, the caret
 *       still in view.
 *   L3  The control opens the page: the mockup's box (1272 × 724 at 84, 104 in a 1440 × 900 window), the note on the
 *       left at reading size in EB Garamond under "Your note · Genesis 2:1" and its passage, "Ask about this note" in a
 *       column on the right (one column that scrolls as a whole on a phone or an upright tablet). No scroll area stands
 *       inside another; titles and text in EB Garamond, controls in the system UI face, nothing in capitals or mono.
 *   L4  Typing on the page saves the note as it is typed. A question asked there is answered in the page's Ask column,
 *       with one request; the thread scrolls in its own column.
 *   L5  ×, Escape and a press outside each close it. "⁂ Ask" on the long note's card opens the page with the caret in
 *       the Ask field.
 *   L7  The phone, its keyboard up: typing in the long note's second paragraph keeps the caret in the room over
 *       the keyboard. (L5 also holds Tab to the page and the focus back on the note's mark when it closes.)
 *   L6  The reader's place: the first word on screen, every word's box and the scroll offset are the same before the
 *       page opens, while it is open (also after the wheel is turned over it) and after it closes.
 *
 * Desktop 1280, 1440 and 1920 (Book), the 3D book, Scroll and Compare at 1440, the iPad both ways and the iPhone; in
 * Light and Dark; Chromium and WebKit. BROWSERS=chromium,webkit (default both), ONLY=<case names>, THEMES=light,dark,
 * SHOTS=<dir> saves a picture of each step. Exit 1 on any failure.
 */
import { chromium, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined && !pass ? ' ' + JSON.stringify(detail).slice(0, 1200) : ''}`) }
const SHOTS = process.env.SHOTS
const BROWSERS = (process.env.BROWSERS || 'chromium,webkit').split(',').filter(Boolean)
const THEMES = (process.env.THEMES || 'light,dark').split(',').filter(Boolean)
const CASES = [
  { name: 'book-1280', query: 'layout=desktop&view=two-page&book3d=0', viewport: { width: 1280, height: 800 } },
  { name: 'book-1440', query: 'layout=desktop&view=two-page&book3d=0', viewport: { width: 1440, height: 900 }, mockup: true },
  { name: 'book-1920', query: 'layout=desktop&view=two-page&book3d=0', viewport: { width: 1920, height: 1080 } },
  { name: '3d-1440', query: 'layout=desktop&view=two-page&book3d=1', viewport: { width: 1440, height: 900 }, mockup: true },
  { name: 'scroll-1440', query: 'layout=desktop&view=margin&book3d=0', viewport: { width: 1440, height: 900 }, mockup: true },
  { name: 'compare-1440', query: 'layout=desktop&view=compare&book3d=0', viewport: { width: 1440, height: 900 }, mockup: true, compare: true },
  { name: 'ipad-sideways', query: 'book3d=0', viewport: { width: 1180, height: 820 } },
  { name: 'ipad-upright', query: 'book3d=0', viewport: { width: 820, height: 1180 }, column: true },
  { name: 'iphone', query: 'layout=phone', phone: true, column: true },
].filter(c => !process.env.ONLY || process.env.ONLY.split(',').includes(c.name))

const LONG = 'qa-long-note', SHORT = 'qa-short-note'
const PARAS = [
  'Two accounts side by side: chapter 1 is ordered by days, chapter 2 starts again from the ground, with the man formed before any plant has grown.',
  'The seventh day has no evening and morning. The rest is left open rather than closed off, which reads like an invitation.',
  'The other creation myths of the region: there the gods rest because people are made to take over their labour. Here God rests from work that is finished and called good.',
  'In other words there was a beginning. Before the Bible most ancient cosmologies took matter to be eternal; worth reading next to Lemaitre, though he kept the two apart.',
  'The last line of the long note.',
]
const made = Date.now() - 60_000
// Compare draws no page notes, so its short note is on a marked passage.
const SHORT_MARKED = { id: SHORT, note: 'A short note.', text: 'ended his work', color: 'gold', inked: true, bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 2,
  paragraphIndex: 0, fromWord: 24, endParagraphIndex: 0, toWord: 26, updatedAt: made }
const NOTES = [
  { id: LONG, note: PARAS.join('\n\n'), text: 'Thus the heavens and the earth were finished, and all the host of them.', color: 'gold', inked: true, bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 2,
    paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 15, updatedAt: made },
  { id: SHORT, note: 'A short note.', text: '', color: 'gold', bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 2,
    paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 0, spreadPoint: { x: 0.93, dy: 0 }, updatedAt: made },
]
const ANSWER = Array.from({ length: 7 }, (_, i) => `${i + 1}. Georges Lemaitre, a Belgian priest and physicist, proposed in 1931 that the universe began from a single primeval atom, and kept the science and the theology apart.`).join('\n\n') + '\n\nThe last line of the answer.'
const sse = text => 'data: {"type":"message_start","message":{"id":"m","role":"assistant","content":[]}}\n\n'
  + text.match(/[^]{1,80}/g).map(piece => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: piece } })}\n\n`).join('')
  + 'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\ndata: {"type":"message_stop"}\n\n'
const appearance = theme => ({ theme, fontSize: 1, fontSizeExplicit: false, alignment: 'justify', alignmentExplicit: false, lineSpacing: 'comfortable', margins: 'medium', paragraphSpacing: 'standard', progressDisplay: {} })

const stored = (page, id) => page.evaluate(id => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').find(mark => mark.id === id)?.note ?? null, id)

/** The reader's place: the first word on screen, every word's box, the scroll offset, the stored position. */
const place = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index][data-word-index]')]
    .filter(word => !word.closest('[aria-hidden="true"], [inert]'))
    .map(word => ({ word, box: word.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth)
  const name = ({ word }) => `${word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? ''}:${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
  const scroller = document.querySelector('.continuous-reader')
  let position = null
  try { position = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.bible ?? null } catch { position = null }
  return {
    first: words.length ? name(words[0]) : null, count: words.length,
    boxes: words.map(item => `${name(item)}@${Math.round(item.box.left)},${Math.round(item.box.top)}`).join(' '),
    scrollTop: scroller ? Math.round(scroller.scrollTop) : null,
    position: position ? `${position.chapterNumber}:${position.paragraphIndex}:${position.wordIndex}` : null,
  }
})
const samePlace = (a, b) => a.first !== null && a.first === b.first && a.count === b.count && a.boxes === b.boxes && a.scrollTop === b.scrollTop && a.position === b.position
const placeDiff = (a, b) => ({ first: [a.first, b.first], count: [a.count, b.count], scrollTop: [a.scrollTop, b.scrollTop], position: [a.position, b.position], boxes: a.boxes === b.boxes })

/** Every scroll area inside `selector` (a box the reader can scroll), and whether any stands inside another. */
const scrollAreas = (page, selector) => page.evaluate(selector => {
  const root = [...document.querySelectorAll(selector)].find(el => el.getBoundingClientRect().width > 0)
  if (!root) return null
  const can = el => { const o = getComputedStyle(el).overflowY; return (o === 'auto' || o === 'scroll') && el.tagName !== 'TEXTAREA' }
  const all = [root, ...root.querySelectorAll('*')].filter(can)
  const nested = all.filter(el => { for (let up = el.parentElement; up && root.contains(up); up = up.parentElement) if (can(up)) return true; return false })
  const name = el => el.dataset.testid || el.className
  return { areas: all.map(name), nested: nested.map(name), overflowing: all.filter(el => el.scrollHeight > el.clientHeight + 1).map(name) }
}, selector)

async function openCard(page, c, id) {
  const visible = sel => page.locator(sel).locator('visible=true').first()
  const mark = visible(`[data-testid="nr-margin-number"][data-anchor="${id}"], [data-testid="nr-margin-note"][data-anchor="${id}"], [data-testid="nr-paper-note"][data-anchor="${id}"]`)
  // A note on words with no mark of its own in the margin (the phone, the upright tablet) opens from its words.
  const target = await mark.count() ? mark : visible(`[data-testid="nr-text"] [data-highlight-id~="${id}"]`)
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  if (c.phone) await page.touchscreen.tap(box.x + Math.min(box.width / 2, 12), box.y + box.height / 2)
  else await page.mouse.click(box.x + Math.min(box.width / 2, 12), box.y + box.height / 2)
  const card = visible('[data-testid="nr-card"][data-kind="note"]')
  await card.waitFor({ timeout: 10000 })
  await page.waitForTimeout(800)
  return card
}
/** The page stands open and still (it grows out of the card). */
async function pageOpen(page) {
  await page.getByTestId('nr-note-page').waitFor({ timeout: 8000 })
  await page.waitForFunction(() => { const sheet = document.querySelector('[data-testid="nr-note-page"]'); return !!sheet && sheet.getAnimations().every(animation => animation.playState !== 'running' && animation.playState !== 'pending') }, null, { timeout: 8000 })
  await page.waitForTimeout(250)
}
const press = (page, c, locator) => c.phone ? locator.tap() : locator.click()
const pageGone = page => page.waitForFunction(() => !document.querySelector('[data-testid="nr-note-page"]') && !document.querySelector('[data-testid="nr-card"][data-kind="note"]'), null, { timeout: 8000 }).then(() => true, () => false)
async function openPage(page, c) {
  const card = await openCard(page, c, LONG)
  await press(page, c, card.getByTestId('nr-note-expand'))
  await pageOpen(page)
}

/** What the page looks like: its box, columns, faces, sizes, and what is in it. */
const look = page => page.evaluate(() => {
  const sheet = document.querySelector('[data-testid="nr-note-page"]')
  if (!sheet) return null
  const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) } }
  const face = el => el ? getComputedStyle(el).fontFamily : null
  const q = sel => sheet.querySelector(sel)
  const word = document.querySelector('[data-testid="nr-text"] [data-testid="lab-word"]')
  const everything = [sheet, ...sheet.querySelectorAll('*')]
  const input = q('[data-testid="nr-card-input"]'), field = q('textarea.nr-ask-input')
  return {
    sheet: box(sheet), window: { width: innerWidth, height: innerHeight },
    left: box(q('.nr-note-page-left')), right: box(q('.nr-note-page-right')), body: box(q('[data-testid="nr-note-page-body"]')), tools: box(q('[data-testid="nr-note-tools"]')),
    thread: box(q('[data-testid="nr-note-page-thread"]')), field: box(field), close: box(q('[data-testid="nr-note-page-close"]')),
    where: q('[data-testid="nr-note-page-where"]')?.textContent ?? null, quote: q('[data-testid="nr-note-page-quote"]')?.textContent ?? null,
    askHead: q('.nr-note-page-ask-head')?.textContent ?? null, placeholder: field?.getAttribute('placeholder') ?? null,
    note: input?.innerText ?? null,
    faces: { where: face(q('[data-testid="nr-note-page-where"]')), quote: face(q('[data-testid="nr-note-page-quote"]')), note: face(input), askHead: face(q('.nr-note-page-ask-head')), field: face(field),
      bold: face(q('[data-tool="bold"]')), close: face(q('[data-testid="nr-note-page-close"]')), question: face(q('.nr-card-question')), answer: face(q('.nr-card-answer')) },
    noteSize: input ? parseFloat(getComputedStyle(input).fontSize) : null, readingSize: word ? parseFloat(getComputedStyle(word).fontSize) : null,
    noteStyle: input ? getComputedStyle(input).fontStyle : null,
    mono: everything.filter(el => /mono|courier|consolas|menlo/i.test(getComputedStyle(el).fontFamily)).length,
    capitals: everything.filter(el => getComputedStyle(el).textTransform === 'uppercase').length,
    active: document.activeElement?.dataset?.testid ?? document.activeElement?.tagName ?? null,
    activeInField: !!field && document.activeElement === field,
    colours: { paper: getComputedStyle(sheet).backgroundColor, note: input ? getComputedStyle(input).color : null, where: getComputedStyle(q('[data-testid="nr-note-page-where"]')).color },
    theme: document.querySelector('[data-testid="lab-root"]')?.dataset.theme ?? null,
    layout: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') ?? null,
  }
})
const luminance = colour => {
  const [r, g, b] = (colour.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(v => { const c = v / 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4 })
  return .2126 * r + .7152 * g + .0722 * b
}
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05) }
const BOOK_FACE = /^"?EB Garamond/, UI_FACE = /system-ui|-apple-system|BlinkMacSystemFont|Segoe UI|sans-serif/

for (const browserName of BROWSERS) {
  const browser = await markInternal(await (browserName === 'webkit' ? webkit : chromium).launch({ headless: true, ...(browserName === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  for (const c of CASES) for (const theme of THEMES) {
    const label = `${browserName} ${c.name} ${theme}`
    // Every step in the first theme. In the others the page is opened, looked at, typed in and closed: L2 (the long
    // note's card), L3, L4 (typing saves), L5 (×) and L6; what a theme cannot change (keys, wheel, Ask) is not run twice.
    const full = theme === THEMES[0]
    const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${browserName}-${c.name}-${theme}-${name}.png`) }).catch(() => {}) }
    const context = await readerContext(browser, origin, {
      phone: !!c.phone, viewport: c.viewport,
      init: { handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'kjv-en', savedPlace: { bookId: 'bible', chapterNumber: 2, paragraphIndex: 0, wordIndex: 0, page: 0 } } },
    })
    await context.addInitScript(({ notes, prefs }) => {
      if (sessionStorage.getItem('qa:notes-set')) return
      localStorage.setItem('tinct-lab-highlights', JSON.stringify(notes))
      localStorage.setItem('tinct-lab-prefs', JSON.stringify(prefs))
      sessionStorage.setItem('qa:notes-set', '1')
    }, { notes: c.compare ? [NOTES[0], SHORT_MARKED] : NOTES, prefs: { version: 2, shared: { primaryEdition: 'kjv-en', ...(c.compare ? { compareEdition: 'bsb-en', compareOpen: true, compareChosen: true } : {}) }, desktop: appearance(theme), phone: appearance(theme) } })
    // Every /api/ answered here: the AI route with the canned stream, the rest empty. Nothing reaches a model.
    let asked = 0
    await context.route('**/api/**', route => {
      const url = new URL(route.request().url())
      if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && route.request().method() === 'POST') { asked++; return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) }) }
      return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      await page.goto(`${origin}/reader?${c.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 45000 })
      await page.waitForTimeout(1800)
      const root = await page.evaluate(() => ({ theme: document.querySelector('[data-testid="lab-root"]')?.dataset.theme, layout: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') }))
      ok(`${label}: the reader is in the ${theme} theme${c.compare ? ' and Compare' : ''}`, root.theme === theme && (!c.compare || root.layout === 'compare'), root)
      const before = await place(page)

      // L1: the short note's card.
      if (full) {
      const short = await openCard(page, c, SHORT)
      const shortAreas = await scrollAreas(page, '[data-testid="nr-card"][data-kind="note"]')
      ok(`${label} L1: the short note's card has no open-as-page control`, await short.getByTestId('nr-note-expand').count() === 0)
      ok(`${label} L1: and no scroll area inside it`, shortAreas && shortAreas.areas.filter(name => name !== 'nr-card').length === 0, shortAreas)
      // L2: typed past the card's height, it gets the control, the caret still in view.
      await press(page, c, short.getByTestId('nr-card-input'))
      await page.keyboard.press('Control+End')
      for (let i = 0; i < 30; i++) { await page.keyboard.press('Enter'); await page.keyboard.type(`line ${i + 1}`) }
      await page.waitForTimeout(500)
      const grown = await page.evaluate(() => {
        const card = [...document.querySelectorAll('[data-testid="nr-card"][data-kind="note"]')].find(el => el.getBoundingClientRect().width > 0)
        const body = card.querySelector('.nr-note-body'), box = body.getBoundingClientRect()
        const range = getSelection().rangeCount ? getSelection().getRangeAt(0) : null
        const caret = range ? (range.getClientRects()[0] ?? range.startContainer.parentElement?.getBoundingClientRect()) : null
        return { expand: !!card.querySelector('[data-testid="nr-note-expand"]'), long: card.classList.contains('is-long'), overflow: getComputedStyle(body).overflowY,
          caretIn: !!caret && caret.top >= box.top - 2 && caret.bottom <= box.bottom + 2, caret: caret ? [Math.round(caret.top), Math.round(caret.bottom)] : null, body: [Math.round(box.top), Math.round(box.bottom)] }
      })
      await shot(page, '1-short-grown')
      ok(`${label} L2: a short note typed past the card's height gets the open-as-page control`, grown.expand && grown.long, grown)
      ok(`${label} L2: the caret is still in view, and the note has no scroll area`, grown.caretIn && grown.overflow !== 'auto' && grown.overflow !== 'scroll', grown)
      await press(page, c, short.getByTestId('nr-card-close'))
      await pageGone(page)
      await page.waitForTimeout(300)
      }

      // L2: the long note's card.
      const card = await openCard(page, c, LONG)
      // The card measures its note once it is laid out: the control follows that measure.
      await page.waitForFunction(() => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="note"]')].some(el => el.getBoundingClientRect().width > 0 && el.querySelector('[data-testid="nr-note-expand"]')), null, { timeout: 20000 }).catch(() => {})
      const long = await page.evaluate(() => {
        const card = [...document.querySelectorAll('[data-testid="nr-card"][data-kind="note"]')].find(el => el.getBoundingClientRect().width > 0)
        const body = card.querySelector('.nr-note-body'), input = card.querySelector('[data-testid="nr-card-input"]'), style = getComputedStyle(body)
        const expand = card.querySelector('[data-testid="nr-note-expand"]'), x = card.querySelector('[data-testid="nr-card-close"]')
        const a = expand?.getBoundingClientRect(), b = x?.getBoundingClientRect()
        return { expand: !!expand, title: expand?.getAttribute('title') ?? null, overflow: style.overflowY, clipped: input.offsetHeight > body.clientHeight + 1,
          fade: (style.maskImage || style.webkitMaskImage || 'none') !== 'none', face: getComputedStyle(input).fontFamily,
          beside: !!a && !!b && a.right <= b.left + 1 && b.left - a.right < 24 && Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 6 }
      })
      const longAreas = await scrollAreas(page, '[data-testid="nr-card"][data-kind="note"]')
      // The place the page must keep. On the 3D book in WebKit a note's card itself redraws the pages larger, on main
      // too (a fault of the 3D book, reported 2 Jan 2027, not of the page): there the place is read with the card open,
      // so the page's own open and close are still held to moving nothing.
      const held = browserName === 'webkit' && c.name === '3d-1440' ? await place(page) : before
      await shot(page, '2-long-card')
      ok(`${label} L2: the long note's card shows the open-as-page control beside ×`, long.expand && long.beside && long.title === 'Open as a page', long)
      ok(`${label} L2: the note is clipped and fades at the foot, with no scroll area of its own`, long.clipped && long.fade && long.overflow !== 'auto' && long.overflow !== 'scroll', long)
      ok(`${label} L2: nothing inside the card scrolls`, longAreas && longAreas.areas.filter(name => name !== 'nr-card').length === 0 && longAreas.nested.length === 0, longAreas)
      ok(`${label} L2: the note is set in EB Garamond`, BOOK_FACE.test(long.face), long.face)

      // L3: the page.
      await press(page, c, card.getByTestId('nr-note-expand'))
      await pageOpen(page)
      const seen = await look(page)
      await shot(page, '3-page')
      const s = seen.sheet, w = seen.window
      ok(`${label} L3: the card gives way to the page`, await page.locator('[data-testid="nr-card"][data-kind="note"]').count() === 0)
      ok(`${label} L3: the page stands inside the window`, s.left >= 0 && s.top >= 0 && s.right <= w.width && s.bottom <= w.height && s.width >= Math.min(w.width, 320) * .85, s)
      if (c.mockup) ok(`${label} L3: it is the mockup's box, 1272 × 724 at 84, 104`, Math.abs(s.left - 84) <= 1 && Math.abs(s.top - 104) <= 1 && Math.abs(s.width - 1272) <= 1 && Math.abs(s.height - 724) <= 1, s)
      if (!c.column) {
        ok(`${label} L3: the note is on the left, Ask in a column on the right`, seen.right && seen.left.right <= seen.right.left + 1 && seen.body.right <= seen.right.left && seen.right.right <= s.right + 1
          && seen.right.width >= 300 && seen.right.width <= 400 && seen.right.height >= s.height - 2, { left: seen.left, right: seen.right })
        if (c.mockup) ok(`${label} L3: the Ask column is 400 wide, the note at most 640`, seen.right.width === 400 && seen.body.width <= 640 && seen.body.width >= 560, { right: seen.right, body: seen.body })
        ok(`${label} L3: the Ask field stands at the column's foot`, seen.field && seen.field.bottom <= s.bottom && seen.field.bottom >= s.bottom - 40 && seen.field.left >= seen.right.left, seen.field)
      } else {
        ok(`${label} L3: one column: Ask comes under the note`, seen.right && seen.right.top >= seen.tools.bottom - 1 && Math.abs(seen.right.left - seen.left.left) <= 1, { left: seen.left, right: seen.right, tools: seen.tools })
        ok(`${label} L3: the Ask field is held at the page's foot, in view`, seen.field && seen.field.bottom <= s.bottom + 1 && seen.field.bottom >= s.bottom - 60 && seen.field.top > s.top, { field: seen.field, sheet: s })
      }
      const areas = await scrollAreas(page, '[data-testid="nr-note-page"]')
      ok(`${label} L3: no scroll area stands inside another`, areas && areas.nested.length === 0 && areas.areas.length >= 1 && areas.areas.length <= 2, areas)
      ok(`${label} L3: it says where the note is, and shows its passage`, seen.where === 'Your note · Genesis 2:1' && seen.quote === NOTES[0].text, { where: seen.where, quote: seen.quote })
      ok(`${label} L3: the whole note is on the page`, PARAS.every(p => seen.note?.includes(p)), seen.note)
      ok(`${label} L3: "Ask about this note" over an "Ask a follow-up" field`, /Ask about this note$/.test(seen.askHead ?? '') && seen.placeholder === 'Ask a follow-up', { head: seen.askHead, placeholder: seen.placeholder })
      ok(`${label} L3: the note, its place, its passage and the Ask column are set in EB Garamond`, ['where', 'quote', 'note', 'askHead', 'field'].every(key => BOOK_FACE.test(seen.faces[key] ?? '')), seen.faces)
      ok(`${label} L3: the controls are set in the system UI face`, UI_FACE.test(seen.faces.bold ?? '') && UI_FACE.test(seen.faces.close ?? '') && !BOOK_FACE.test(seen.faces.bold ?? ''), seen.faces)
      ok(`${label} L3: the note is upright, at reading size`, seen.noteStyle === 'normal' && Math.abs(seen.noteSize - Math.max(17, Math.min(26, seen.readingSize))) < .1, { note: seen.noteSize, reading: seen.readingSize })
      const paperIs = luminance(seen.colours.paper)
      ok(`${label} L3: the page is the theme's paper (${theme}), the note and its place readable on it (WCAG AA)`, (theme === 'dark' ? paperIs < .2 : paperIs > .6) && contrast(seen.colours.note, seen.colours.paper) >= 7 && contrast(seen.colours.where, seen.colours.paper) >= 4.5,
        { ...seen.colours, note: contrast(seen.colours.note, seen.colours.paper), where: contrast(seen.colours.where, seen.colours.paper) })
      ok(`${label} L3: nothing in mono, nothing in capitals`, seen.mono === 0 && seen.capitals === 0, { mono: seen.mono, capitals: seen.capitals })
      // L6: nothing under the page moved, also after the wheel is turned over it.
      const open = await place(page)
      ok(`${label} L6: the reader's place is the same under the open page`, samePlace(held, open), placeDiff(held, open))
      if (!full) { /* the wheel, keys and fingers are tried in the first theme */ } else if (!c.phone) {
        await page.mouse.move(seen.body.left + 40, seen.body.top + 40)
        for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(80) }
        await page.mouse.move(seen.sheet.left + seen.sheet.width / 2, Math.max(2, seen.sheet.top - 20))
        for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(80) }
        await page.waitForTimeout(600)
        const wheeled = await place(page)
        ok(`${label} L6: the wheel turned over the page moves nothing under it`, samePlace(held, wheeled) && !!await page.getByTestId('nr-note-page').count(), placeDiff(held, wheeled))
        // The turn keys, with the focus on the page.
        await page.getByTestId('nr-note-page').focus()
        for (const key of ['ArrowRight', 'PageDown', 'Space']) { await page.keyboard.press(key); await page.waitForTimeout(150) }
        await page.waitForTimeout(600)
        const keyed = await place(page)
        ok(`${label} L6: the turn keys turn nothing under it`, samePlace(held, keyed) && !!await page.getByTestId('nr-note-page').count(), placeDiff(held, keyed))
      } else if (browserName === 'chromium') {
        // A finger swept across the page (a page turn on the paper under it).
        const cdp = await context.newCDPSession(page)
        const y = Math.round(seen.body.top + 80)
        const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
        for (const [from, to] of [[330, 60], [60, 330]]) {
          await touch('touchStart', from)
          for (let k = 1; k <= 8; k++) { await touch('touchMove', from + (to - from) * k / 8); await page.waitForTimeout(16) }
          await touch('touchEnd', to)
          await page.waitForTimeout(500)
        }
        const swept = await place(page)
        ok(`${label} L6: a finger swept across the page turns nothing under it`, samePlace(held, swept) && !!await page.getByTestId('nr-note-page').count(), placeDiff(held, swept))
      }

      // L4: typing on the page saves.
      const input = page.getByTestId('nr-note-page-body').getByTestId('nr-card-input')
      await press(page, c, input)
      await page.keyboard.press('Control+End')
      await page.keyboard.type(' Edited on the page.')
      await page.waitForTimeout(700)
      const saved = await stored(page, LONG)
      ok(`${label} L4: typing on the page saves the note`, saved === `${NOTES[0].note} Edited on the page.`, saved?.slice(-60))
      // A question asked on the page is answered in its Ask column.
      if (full) {
      const field = page.getByTestId('nr-note-page').locator('textarea.nr-ask-input')
      await press(page, c, field)
      await page.keyboard.type('Who proposed the primeval atom?')
      await page.keyboard.press('Enter')
      const answered = await page.waitForFunction(() => {
        const thread = document.querySelector('[data-testid="nr-note-page-thread"]')
        return !!thread && thread.textContent.includes('The last line of the answer.') && !thread.querySelector('.nr-stream-caret, .nr-wait')
      }, null, { timeout: 20000 }).then(() => true, () => false)
      await page.waitForTimeout(500)
      const after = await look(page)
      const thread = await page.evaluate(() => {
        const sheet = document.querySelector('[data-testid="nr-note-page"]'), thread = sheet.querySelector('[data-testid="nr-note-page-thread"]')
        const question = thread.querySelector('.nr-card-question'), answer = thread.querySelector('.nr-card-answer')
        const scroller = [thread, sheet.querySelector('[data-testid="nr-note-page-sheet"]')].find(el => /auto|scroll/.test(getComputedStyle(el).overflowY))
        const start = scroller.scrollTop
        scroller.scrollTop = scroller.scrollHeight
        const last = [...thread.querySelectorAll('.nr-card-answer p')].pop()?.getBoundingClientRect(), field = sheet.querySelector('textarea.nr-ask-input').getBoundingClientRect()
        const reached = !!last && last.bottom <= field.top + 1 && last.top >= sheet.getBoundingClientRect().top
        scroller.scrollTop = start
        return { question: question?.textContent ?? null, questionLeft: question ? Math.round(question.getBoundingClientRect().left) : null, answerLeft: answer ? Math.round(answer.getBoundingClientRect().left) : null,
          rule: question ? parseFloat(getComputedStyle(question).borderLeftWidth) : 0, scrolls: scroller.scrollHeight > scroller.clientHeight + 1, reached, scroller: scroller.dataset.testid }
      })
      await shot(page, '4-asked')
      ok(`${label} L4: a question asked on the page is answered there, with one request`, answered && asked === 1 && thread.question === 'Who proposed the primeval atom?', { answered, asked, thread })
      ok(`${label} L4: the question stands apart by its rule; question and answer are set in EB Garamond`, thread.rule >= 1.5 && BOOK_FACE.test(after.faces.question ?? '') && BOOK_FACE.test(after.faces.answer ?? ''), { thread, faces: after.faces })
      if (!c.column) ok(`${label} L4: the thread is in the Ask column`, thread.questionLeft >= after.right.left && thread.answerLeft >= after.right.left, { thread, right: after.right })
      ok(`${label} L4: the long answer scrolls to its last line above the field`, thread.scrolls && thread.reached, thread)
      const areasAsked = await scrollAreas(page, '[data-testid="nr-note-page"]')
      ok(`${label} L4: still no scroll area inside another`, areasAsked && areasAsked.nested.length === 0, areasAsked)
      ok(`${label} L4: the Ask field is still in the page, in view`, after.field && after.field.bottom <= after.sheet.bottom + 1 && after.field.top >= after.sheet.top, { field: after.field, sheet: after.sheet })
      }

      // L5: × closes it; the place is the same.
      await press(page, c, page.getByTestId('nr-note-page-close'))
      ok(`${label} L5: × closes the page, and no card is left`, await pageGone(page))
      await page.waitForTimeout(500)
      const closed = await place(page)
      await shot(page, '5-closed')
      ok(`${label} L6: the reader's place is the same after the page closes`, samePlace(held, closed), placeDiff(held, closed))
      // Escape closes it.
      if (full) {
      await openPage(page, c)
      const again = await look(page)
      ok(`${label} L5: opened again, the page shows the edited note`, again.note?.includes('Edited on the page.'), again.note?.slice(-60))
      // Tab stays on the page (a modal dialog): the reader under it never takes the focus.
      const stops = []
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press(i < 24 ? 'Tab' : 'Shift+Tab')
        stops.push(await page.evaluate(() => { const at = document.activeElement; return { inside: !!at?.closest('[data-testid="nr-note-page"]'), name: at?.dataset?.testid || at?.tagName } }))
      }
      ok(`${label} L5: Tab and Shift+Tab stay on the page, and move through it`, stops.every(stop => stop.inside) && new Set(stops.map(stop => stop.name)).size >= 3, stops.map(stop => `${stop.inside ? '' : 'OUT '}${stop.name}`).join(' '))
      await page.keyboard.press('Escape')
      ok(`${label} L5: Escape closes the page`, await pageGone(page))
      await page.waitForTimeout(800)
      const back = await page.evaluate(id => {
        const marks = [...document.querySelectorAll('button[data-anchor]')].filter(el => el.dataset.anchor === id && el.getClientRects().length > 0), at = document.activeElement
        return { marks: marks.length, onMark: marks.includes(at), at: at?.dataset?.testid || at?.className || at?.tagName }
      }, LONG)
      ok(`${label} L5: closed, the focus is back on the note's mark`, back.marks === 0 ? !/lab-page-(next|prev)/.test(String(back.at)) : back.onMark, back)
      // A press outside closes it (where the page leaves the reader in view).
      if (!c.phone) {
        await openPage(page, c)
        const box = (await look(page)).sheet
        await page.mouse.click(Math.max(4, box.left - 30), box.top + box.height / 2)
        ok(`${label} L5: a press outside closes the page`, await pageGone(page))
        await page.waitForTimeout(400)
        ok(`${label} L5: and opens nothing under it`, await page.locator('[data-testid="nr-selection-bar"], [data-testid="nr-card"]').locator('visible=true').count() === 0)
      }
      // "⁂ Ask" on the long note's card opens the page, the caret in the Ask field.
      const askCard = await openCard(page, c, LONG)
      await press(page, c, askCard.locator('[data-testid="nr-note-tool"][data-tool="ask"]'))
      const fromAsk = await pageOpen(page).then(() => true, () => false)
      const asking = fromAsk ? await look(page) : null
      ok(`${label} L5: "Ask" on the long note's card opens the page with the caret in the Ask field`, fromAsk && asking.activeInField, asking && { active: asking.active })
      await page.keyboard.press('Escape')
      await pageGone(page)
      await page.waitForTimeout(500)
      // L7: the phone's keyboard is up (the room the reader sees is 430 high): typing in the note's second paragraph
      // keeps that line in view. The note's foot was brought to the page's foot, the caret some 1,400 px above it.
      if (c.phone) {
        await openPage(page, c)
        await page.evaluate(() => { Object.defineProperty(visualViewport, 'height', { value: 430, configurable: true }); visualViewport.dispatchEvent(new Event('resize')) })
        const second = page.getByTestId('nr-note-page-body').getByTestId('nr-card-input').locator(':scope > *').nth(2)
        await second.scrollIntoViewIfNeeded()
        const line = await second.boundingBox()
        await page.touchscreen.tap(line.x + 30, line.y + 10)
        await page.waitForTimeout(500)
        const caret = () => page.evaluate(() => {
          const range = getSelection().rangeCount ? getSelection().getRangeAt(0).cloneRange() : null
          const input = document.querySelector('[data-testid="nr-note-page-body"] [data-testid="nr-card-input"]')
          if (!range || !input.contains(range.endContainer)) return null
          range.collapse(false)
          const box = range.getClientRects()[0] ?? range.getBoundingClientRect(), sheet = document.querySelector('[data-testid="nr-note-page"]').getBoundingClientRect()
          return { top: Math.round(box.top), bottom: Math.round(box.bottom), room: visualViewport.height, sheetTop: Math.round(sheet.top), sheetBottom: Math.round(sheet.bottom),
            keyboard: document.querySelector('[data-testid="nr-note-page"]').hasAttribute('data-nr-keyboard'), text: input.children[2]?.textContent.slice(0, 40), paragraph: [...input.children].findIndex(el => el.contains(range.endContainer)) }
        })
        const inView = at => !!at && at.keyboard && at.paragraph === 2 && at.top >= Math.max(0, at.sheetTop) && at.bottom <= at.room && at.sheetBottom <= at.room + 1
        const tapped = await caret()
        ok(`${label} L7: keyboard up, the caret tapped into the second paragraph is in the room over the keyboard`, inView(tapped), tapped)
        await page.keyboard.type('Zq')
        await page.waitForTimeout(900)
        const typed = await caret()
        ok(`${label} L7: and stays there as the reader types`, inView(typed), typed)
        const kept = await stored(page, LONG)
        ok(`${label} L7: what was typed there is saved`, !!kept && kept.includes('Zq') && !!typed?.text?.includes('Zq') && kept.includes(typed.text.slice(0, 20)), kept && { at: kept.indexOf('Zq'), typed: typed?.text })
        await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace')
        await page.evaluate(() => { document.activeElement?.blur?.(); delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')) })
        await page.waitForTimeout(300)
        await press(page, c, page.getByTestId('nr-note-page-close'))
        await pageGone(page)
        await page.waitForTimeout(500)
      }
      const end = await place(page)
      ok(`${label} L6: the reader's place is the same at the end`, samePlace(held, end), placeDiff(held, end))
      }
      ok(`${label}: no page error`, errors.length === 0, errors)
    } catch (error) {
      await shot(page, 'error')
      ok(`${label}: ran to the end`, false, String(error?.message ?? error).slice(0, 1200))
    }
    await context.close()
  }
  await browser.close()
}

close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} long-note checks passed`)
process.exit(failed ? 1 : 0)
