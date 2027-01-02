#!/usr/bin/env node
/**
 * A big Ask becomes a card (Anders, 1 Jan 2027, screenshot S8: the Ask field that grew was a plain box with the
 * browser's spell-check underline; approved mockup "Big ask becomes a card").
 *
 * Built dist on 127.0.0.1, every other host stubbed, the AI route answered here with a canned stream held until the
 * check lets it go (nothing reaches a model). Genesis 2 in the King James; a passage is selected with the mouse and the
 * question typed over it.
 *
 *   B1  A short question stays in the slim field: the bar's box, one line, no card parts.
 *   B2  Past one line the same field becomes a card in place: the same textarea (not mounted again), its text and caret
 *       as they were, no spell-check underline; the card is paper (no glass), with ×, the label "Ask" and a ruled
 *       line; its edge that faces the passage has not moved, nor its left edge (unless the window's edge holds it);
 *       the question is in EB Garamond, nothing in capitals or mono.
 *   B3  It grows a line at a time, to eight lines, then the field scrolls inside: the card itself has no scroll area,
 *       the caret stays in view, the card stays inside the window.
 *   B4  Enter sends one request, carrying the question and the passage. On a page the Ask card stands where the field's
 *       card stood (same left edge, same edge facing the passage); in Scroll it goes to the margin beside its passage,
 *       as Ask cards do there. The question heads the card with a rule at its left, the answer arrives in that card
 *       without it moving, and the follow-up field comes last.
 *   B5  × on the field's card closes it with no card and no request. Escape returns to the selection's bar.
 *   B6  The reader's place (first word on screen, every word's box, the scroll offset, the stored position) is the
 *       same throughout.
 *   The iPhone and the upright iPad have the phone's bar and no typing over a selection: Ask still opens the Ask
 *   card with its field, and no card grows in the bar.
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
  { name: 'book-1440', query: 'layout=desktop&view=two-page&book3d=0', viewport: { width: 1440, height: 900 } },
  { name: 'book-1920', query: 'layout=desktop&view=two-page&book3d=0', viewport: { width: 1920, height: 1080 } },
  { name: '3d-1440', query: 'layout=desktop&view=two-page&book3d=1', viewport: { width: 1440, height: 900 } },
  { name: 'scroll-1440', query: 'layout=desktop&view=margin&book3d=0', viewport: { width: 1440, height: 900 }, margin: true },
  { name: 'compare-1440', query: 'layout=desktop&view=compare&book3d=0', viewport: { width: 1440, height: 900 }, compare: true },
  { name: 'ipad-sideways', query: 'book3d=0', viewport: { width: 1180, height: 820 } },
  { name: 'ipad-upright', query: 'book3d=0', viewport: { width: 820, height: 1180 }, touchBar: true },
  { name: 'iphone', query: 'layout=phone', phone: true },
].filter(c => !process.env.ONLY || process.env.ONLY.split(',').includes(c.name))

const SHORT = 'Why this tree?'
const MORE = ' He clearly gave man free will but not that sense, so what is the point of forbidding it'
const ANSWER = 'Knowing good and evil is here a kind of moral autonomy: deciding for oneself what is good.\n\nThe last line of the answer.'
const sse = text => 'data: {"type":"message_start","message":{"id":"m","role":"assistant","content":[]}}\n\n'
  + `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
  + 'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\ndata: {"type":"message_stop"}\n\n'
const appearance = theme => ({ theme, fontSize: 1, fontSizeExplicit: false, alignment: 'justify', alignmentExplicit: false, lineSpacing: 'comfortable', margins: 'medium', paragraphSpacing: 'standard', progressDisplay: {} })
const squash = text => text.replace(/\s+/g, ' ').trim()

/** The reader's place: the first word on screen, every word's box, the scroll offset, the stored position. */
const place = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index][data-word-index]')]
    .filter(word => !word.closest('[aria-hidden="true"], [inert]'))
    .map(word => ({ word, box: word.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth)
  const name = ({ word }) => `${word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? ''}:${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`
  const scroller = document.querySelector('.continuous-reader')
  // The stored place (localStorage): each book's chapter, paragraph and word.
  const position = (() => { try { const all = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null'); return JSON.stringify(Object.entries(all?.books ?? {}).map(([id, at]) => `${id}:${at.chapterNumber}:${at.paragraphIndex}:${at.wordIndex}`)) } catch { return 'unreadable' } })()
  return {
    position,
    first: words.length ? name(words[0]) : null, count: words.length,
    boxes: words.map(item => `${name(item)}@${Math.round(item.box.left)},${Math.round(item.box.top)}`).join(' '),
    scrollTop: scroller ? Math.round(scroller.scrollTop) : null,
  }
})
const samePlace = (a, b) => a.first !== null && a.first === b.first && a.count === b.count && a.boxes === b.boxes && a.scrollTop === b.scrollTop && a.position === b.position
const placeDiff = (a, b) => ({ first: [a.first, b.first], count: [a.count, b.count], scrollTop: [a.scrollTop, b.scrollTop], boxes: a.boxes === b.boxes, position: [a.position, b.position] })

/** The book has come to rest: the words to press stand where they stood. The 3D book fits itself again as its leather
 *  and paper arrive (WebKit most of all): a place or a press measured before that is measured on another layout. */
async function rest(page) {
  const spot = () => page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 210 && r.bottom < innerHeight - 380 && r.left > 0 && r.right < innerWidth })
    const r = words[12]?.getBoundingClientRect()
    return r ? `${words.length}:${Math.round(r.left * 2)}:${Math.round(r.top * 2)}:${Math.round(r.width * 2)}` : null
  })
  for (let same = 0, last = null, end = Date.now() + 15000; same < 5 && Date.now() < end; await page.waitForTimeout(150)) { const now = await spot(); same = now && now === last ? same + 1 : 0; last = now }
}
let selectSeen = null
/** Drag over five words in the upper half of the text, with room under them for a card. */
async function select(page, c) {
  await rest(page)
  const at = await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 210 && r.bottom < innerHeight - 380 && r.left > 0 && r.right < innerWidth })
    const from = words[12], to = words[16]
    if (!from || !to) return null
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect()
    return { x0: a.left + 2, y0: a.top + a.height / 2, x1: b.right - 2, y1: b.top + b.height / 2 }
  })
  if (!at) return false
  if (c.phone) return false
  await page.mouse.move(at.x0, at.y0); await page.mouse.down()
  await page.mouse.move((at.x0 + at.x1) / 2, at.y1, { steps: 4 }); await page.mouse.move(at.x1, at.y1, { steps: 4 }); await page.mouse.up()
  const shown = await page.waitForSelector('[data-testid="nr-selection-bar"] [data-testid="nr-selection-ask"]', { timeout: 8000 }).then(() => true, () => false)
  // What the page shows when no bar came, for the next reader of a red line.
  selectSeen = shown ? null : await page.evaluate(at => {
    const under = (x, y) => { const el = document.elementFromPoint(x, y); return el ? `${el.tagName}.${String(el.className).slice(0, 60)}[${el.dataset?.testid ?? ''}]` : null }
    return { pressed: at, spotNow: (() => { const w = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 210 && r.bottom < innerHeight - 380 && r.left > 0 && r.right < innerWidth }); const r = w[12]?.getBoundingClientRect(); return r ? [w.length, Math.round(r.left), Math.round(r.top)] : null })(),
      underStart: under(at.x0, at.y0), underEnd: under(at.x1, at.y1), painted: document.querySelectorAll('.is-selecting').length, native: String(getSelection()).slice(0, 80),
      bar: !!document.querySelector('[data-testid="nr-selection-bar"]'), cards: document.querySelectorAll('[data-testid="nr-card"]').length, marking: document.documentElement.getAttribute('data-nr-marking'), ready: document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady }
  }, at).catch(error => String(error))
  await page.waitForTimeout(400)
  return shown
}
const painted = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] .lab-hearing-word.is-selecting')].map(el => el.textContent).join(' '))

/** The bar with the Ask field in it: its box, what it looks like and what the field holds. */
const bar = page => page.evaluate(() => {
  const el = document.querySelector('[data-testid="nr-selection-bar"]')
  if (!el) return null
  const field = el.querySelector('textarea'), r = el.getBoundingClientRect(), style = getComputedStyle(el)
  const seen = node => { if (!node) return false; const b = node.getBoundingClientRect(), s = getComputedStyle(node); return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 }
  const label = el.querySelector('[data-testid="nr-big-ask-label"]'), x = el.querySelector('[data-testid="nr-big-ask-close"]')
  const fs = field ? getComputedStyle(field) : null, fr = field?.getBoundingClientRect()
  const can = node => { const o = getComputedStyle(node).overflowY; return o === 'auto' || o === 'scroll' }
  const lum = color => { let m = color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0]; if (/^color\(/.test(color)) m = m.map(v => v * 255); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]) }
  const caps = [...el.querySelectorAll('*')].filter(node => seen(node) && getComputedStyle(node).textTransform === 'uppercase').length
  const mono = [...el.querySelectorAll('*')].filter(node => seen(node) && /mono|courier/i.test(getComputedStyle(node).fontFamily)).length
  return {
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height,
    below: el.classList.contains('is-below'), card: el.classList.contains('is-card'), slim: !!el.querySelector('[data-testid="nr-slim-ask"]'),
    label: seen(label) ? label.textContent : null, x: seen(x), arrow: seen(el.querySelector('.nr-sel-ask-arrow')),
    glass: (style.backdropFilter || style.webkitBackdropFilter || 'none') !== 'none', radius: parseFloat(style.borderTopLeftRadius), paper: style.backgroundImage !== 'none' || style.backgroundColor !== 'rgba(0, 0, 0, 0)',
    paperLum: (() => { const probe = document.createElement('i'); probe.style.backgroundColor = 'var(--nr-big-ask, transparent)'; el.appendChild(probe); const color = getComputedStyle(probe).backgroundColor; probe.remove(); return lum(color) })(),
    inkLum: fs ? lum(fs.color) : null,
    field: field ? {
      mine: field.__qa === 1, active: document.activeElement === field, value: field.value, caret: field.selectionStart, caretEnd: field.selectionEnd,
      spellcheck: field.getAttribute('spellcheck'), face: fs.fontFamily, size: parseFloat(fs.fontSize), line: parseFloat(fs.lineHeight),
      rule: parseFloat(fs.borderBottomWidth), sides: parseFloat(fs.borderTopWidth) + parseFloat(fs.borderLeftWidth) + parseFloat(fs.borderRightWidth),
      height: fr.height, pad: parseFloat(fs.paddingTop) + parseFloat(fs.paddingBottom), scrolls: field.scrollHeight > field.clientHeight + 1, scrollTop: field.scrollTop, overflow: fs.overflowY,
    } : null,
    areas: [...el.querySelectorAll('*')].filter(node => node.tagName !== 'TEXTAREA' && can(node)).length + (can(el) ? 1 : 0),
    caps, mono, window: [innerWidth, innerHeight],
  }
})
const askCard = page => page.evaluate(() => {
  const el = [...document.querySelectorAll('[data-testid="nr-card"][data-kind="ask"]')].find(node => node.getBoundingClientRect().width > 0 && getComputedStyle(node).visibility !== 'hidden')
  if (!el) return null
  const r = el.getBoundingClientRect(), q = el.querySelector('[data-testid="nr-card-question"]'), qs = q ? getComputedStyle(q) : null
  const input = el.querySelector('[data-testid="nr-card-input"]'), answer = el.querySelector('[data-testid="nr-card-answer"]')
  return {
    left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, side: el.dataset.side ?? null, column: el.classList.contains('is-column'), stood: el.hasAttribute('data-stood'),
    question: q?.textContent ?? null, rule: qs ? parseFloat(qs.borderLeftWidth) : 0, italic: qs?.fontStyle ?? null, face: qs?.fontFamily ?? null,
    answer: answer?.textContent ?? null, quote: el.querySelectorAll('[data-testid="nr-card-quote"]').length,
    fieldLast: !!input && !!answer && !!(answer.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING), placeholder: input?.getAttribute('placeholder') ?? null,
    stars: !!el.querySelector('.nr-ask-stars'),
  }
})
const near = (a, b, by = 1.5) => Math.abs(a - b) <= by
const BOOK_FACE = /^"?EB Garamond/

for (const browserName of BROWSERS) {
  const browser = await markInternal(await (browserName === 'webkit' ? webkit : chromium).launch({ headless: true, ...(browserName === 'chromium' ? { args: ['--mute-audio'] } : {}) }))
  for (const c of CASES) for (const theme of THEMES) {
    const label = `${browserName} ${c.name} ${theme}`
    // Every step in the first theme; in the others the card is grown, looked at and sent (B2, B4, B6).
    const full = theme === THEMES[0]
    const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${browserName}-${c.name}-${theme}-${name}.png`) }).catch(() => {}) }
    const context = await readerContext(browser, origin, {
      phone: !!c.phone, viewport: c.viewport,
      init: { handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'kjv-en', savedPlace: { bookId: 'bible', chapterNumber: 2, paragraphIndex: 0, wordIndex: 0, page: 0 } } },
    })
    await context.addInitScript(({ prefs }) => {
      if (sessionStorage.getItem('qa:prefs-set')) return
      localStorage.setItem('tinct-lab-prefs', JSON.stringify(prefs))
      sessionStorage.setItem('qa:prefs-set', '1')
    }, { prefs: { version: 2, shared: { primaryEdition: 'kjv-en', ...(c.compare ? { compareEdition: 'bsb-en', compareOpen: true, compareChosen: true } : {}) }, desktop: appearance(theme), phone: appearance(theme) } })
    const requests = []
    let release = () => {}
    let gate = Promise.resolve()
    const hold = () => { gate = new Promise(resolve => { release = resolve }) }
    await context.route('**/api/**', async route => {
      const url = new URL(route.request().url())
      if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && route.request().method() === 'POST') {
        requests.push(route.request().postData() || '')
        await gate
        return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) })
      }
      return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      await page.goto(`${origin}/reader?${c.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
      await readerReady(page)
      await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 90000 })
      // If the book is opening (it is not on a plain load, as here), a press only ends that motion (MOTION.md 0.6).
      await page.waitForFunction(() => !window.__tinctOpening, null, { timeout: 40000 })
      await page.waitForTimeout(1800)
      const root = await page.evaluate(() => ({ theme: document.querySelector('[data-testid="lab-root"]')?.dataset.theme, layout: document.querySelector('[data-testid="lab-root"]')?.getAttribute('data-nr-layout') }))
      ok(`${label}: the reader is in the ${theme} theme${c.compare ? ' and Compare' : ''}`, root.theme === theme && (!c.compare || root.layout === 'compare'), root)

      if (c.phone || c.touchBar) {
        // The iPhone and the upright iPad have the phone's bar: no typing over a selection there. Ask opens the Ask
        // card with its field, as before; nothing grows in a bar.
        await page.evaluate(() => {
          const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
            .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight * .45 && r.left > 0 && r.right < innerWidth })
          const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[8], words[8].childNodes.length)
          const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
          words[8].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
        })
        const askButton = page.locator('[data-testid="nr-selection-bar"] [data-testid="nr-selection-ask"]').first()
        const shown = await askButton.waitFor({ timeout: 8000 }).then(() => true, () => false)
        ok(`${label}: a selection opens the bar with Ask`, shown)
        if (shown) {
          await page.waitForTimeout(400)
          if (c.phone) await askButton.tap(); else await askButton.click()
          const sheet = await page.locator('[data-testid="nr-card"][data-kind="ask"] [data-testid="nr-card-input"]').first().waitFor({ timeout: 8000 }).then(() => true, () => false)
          await shot(page, '1-sheet')
          ok(`${label}: Ask opens the Ask card with its field, and no card grows in a bar`, sheet && await page.locator('.nr-selection-bar.is-card').count() === 0 && requests.length === 0)
        }
        ok(`${label}: no page error`, errors.length === 0, errors)
        await context.close()
        continue
      }

      await rest(page)
      const before = await place(page)
      ok(`${label}: a selection opens the bar`, await select(page, c), selectSeen)
      const selected = await painted(page)
      const barAt = await bar(page)

      // B1: a short question stays in the slim field.
      await page.keyboard.type(SHORT)
      await page.waitForFunction(() => !!document.activeElement?.closest?.('[data-testid="nr-slim-ask"]'), null, { timeout: 8000 })
      await page.waitForTimeout(500)
      await page.evaluate(() => { document.activeElement.__qa = 1 })
      const slim = await bar(page)
      await shot(page, '1-short')
      ok(`${label} B1: a short question stays in the slim field, one line, in the bar's box`, slim.slim && !slim.card && slim.field.value === SHORT && near(slim.height, barAt.height, 6) && near(slim.left, barAt.left, 3) && near(slim.width, barAt.width, 3), { slim, barAt })
      ok(`${label} B1: no card parts on the slim field`, slim.label === null && !slim.x && !slim.arrow, slim)

      // B2: past one line it becomes a card in place.
      await page.keyboard.type(MORE)
      await page.waitForFunction(() => document.querySelector('[data-testid="nr-selection-bar"]')?.classList.contains('is-card'), null, { timeout: 8000 }).catch(() => {})
      await page.waitForTimeout(600)
      const card = await bar(page)
      await shot(page, '2-card')
      ok(`${label} B2: past one line the field is a card`, card.card && card.field.height > slim.field.height + 10, card)
      ok(`${label} B2: the same field, with its text and the caret at its end`, card.field.mine && card.field.active && card.field.value === SHORT + MORE && card.field.caret === (SHORT + MORE).length && card.field.caretEnd === card.field.caret, card.field)
      ok(`${label} B2: no spell-check underline`, card.field.spellcheck === 'false', card.field)
      ok(`${label} B2: the card is paper, not glass, with square corners`, !card.glass && card.paper && card.radius <= 2, card)
      ok(`${label} B2: it has ×, the label "Ask" and the point on the passage`, card.x && card.label === 'Ask' && card.arrow, card)
      ok(`${label} B2: the question is written on a ruled line, no box around it`, card.field.rule === 1 && card.field.sides === 0, card.field)
      ok(`${label} B2: the edge that faces the passage has not moved`, slim.below ? near(card.top, slim.top) : near(card.bottom, slim.bottom), { slim: [slim.top, slim.bottom, slim.below], card: [card.top, card.bottom] })
      ok(`${label} B2: the left edge has not moved, unless the window's edge holds the card`, near(card.left, slim.left) || near(card.right, card.window[0] - 12, 2), { slim: slim.left, card: [card.left, card.right] })
      ok(`${label} B2: the question is in EB Garamond; nothing in capitals or mono`, BOOK_FACE.test(card.field.face) && card.caps === 0 && card.mono === 0, card)
      ok(`${label} B2: the card's paper and ink are the theme's, and the ink reads on it`, (theme === 'dark' ? card.paperLum < .2 : card.paperLum > .6) && (Math.max(card.paperLum, card.inkLum) + .05) / (Math.min(card.paperLum, card.inkLum) + .05) >= 4.5, { paper: card.paperLum, ink: card.inkLum })
      ok(`${label} B2: the passage stays highlighted in the text`, !!selected && await painted(page) === selected)
      const atCard = await place(page)
      ok(`${label} B6: the reader's place is the same with the card open`, samePlace(before, atCard), placeDiff(before, atCard))

      if (full) {
        // B3: a line at a time to eight lines, then it scrolls inside.
        const lines = Math.round((card.field.height - card.field.pad - 2) / card.field.line)
        const heights = [card.field.height]
        let edge = true, inside = true
        for (let n = lines + 1; n <= 8; n++) {
          await page.keyboard.press('Shift+Enter'); await page.keyboard.type(`line ${n}`)
          await page.waitForTimeout(250)
          const now = await bar(page)
          heights.push(now.field.height)
          edge = edge && (slim.below ? near(now.top, slim.top) : near(now.bottom, slim.bottom))
          inside = inside && now.top >= 0 && now.bottom <= now.window[1]
        }
        const steps = heights.slice(1).map((height, i) => height - heights[i])
        const eight = await bar(page)
        ok(`${label} B3: it grows a line at a time to eight lines`, steps.length === 8 - lines && steps.every(step => near(step, card.field.line, 1)) && !eight.field.scrolls, { lines, heights })
        ok(`${label} B3: growing, the edge that faces the passage stays where it was, and the card stays in the window`, edge && inside, { edge, inside })
        for (let n = 9; n <= 11; n++) { await page.keyboard.press('Shift+Enter'); await page.keyboard.type(`line ${n}`) }
        await page.waitForTimeout(400)
        const full8 = await bar(page)
        await shot(page, '3-eight-lines')
        ok(`${label} B3: past eight lines it grows no more and the field scrolls inside, the caret in view`, near(full8.field.height, eight.field.height, 1) && full8.field.scrolls && full8.field.overflow === 'auto' && full8.field.scrollTop > 0, full8.field)
        ok(`${label} B3: the card has no scroll area of its own`, full8.areas === 0, full8)
        // Back to the two-line question for sending.
        await page.evaluate(() => document.activeElement.select())
        await page.keyboard.type(SHORT + MORE)
        await page.waitForTimeout(400)
      }

      // B4: Enter sends; the Ask card stands where the field's card stood.
      const sentFrom = await bar(page)
      hold()
      await page.keyboard.press('Enter')
      await page.locator('.nr-card[data-kind="ask"]').first().waitFor({ timeout: 8000 }).catch(() => {})
      await page.waitForTimeout(700)
      const waiting = await askCard(page)
      await shot(page, '4-sent')
      ok(`${label} B4: sent, the Ask card is up with the question at its head, and the field's card is gone`, !!waiting && squash(waiting.question ?? '') === squash(SHORT + MORE) && waiting.quote === 0 && await page.locator('[data-testid="nr-slim-ask"]').count() === 0, waiting)
      ok(`${label} B4: the question has a rule at its left and is in EB Garamond italic`, !!waiting && waiting.rule === 2 && waiting.italic === 'italic' && BOOK_FACE.test(waiting.face ?? ''), waiting)
      if (c.margin) ok(`${label} B4: in Scroll the card is in the margin beside its passage`, !!waiting && waiting.column, waiting)
      else {
        // It stands where the field's card stood when there is room there to read an answer in (220 px from the edge
        // that faces the passage to the window's). Short of that it is placed by its passage as any Ask card: only a
        // passage close under the top bar, which the Book cases here are not.
        const reach = sentFrom.below ? sentFrom.window[1] - sentFrom.top : sentFrom.bottom
        if (waiting?.stood || !c.compare) ok(`${label} B4: the card stands where the field's card stood`, !!waiting && waiting.stood && near(waiting.left, sentFrom.left, 2) && (sentFrom.below ? near(waiting.top, sentFrom.top, 2) : near(waiting.bottom, sentFrom.bottom, 2)), { card: waiting && [waiting.left, waiting.top, waiting.bottom, waiting.side], field: [sentFrom.left, sentFrom.top, sentFrom.bottom, sentFrom.below] })
        else ok(`${label} B4: with no room where the field stood to read an answer in, the card is placed by its passage, inside the window`, !!waiting && reach < 220 + 90 && waiting.top >= 0 && waiting.bottom <= sentFrom.window[1] && waiting.left >= 0 && waiting.right <= sentFrom.window[0], { reach, card: waiting && [waiting.left, waiting.top, waiting.right, waiting.bottom], field: [sentFrom.left, sentFrom.top, sentFrom.bottom, sentFrom.below] })
      }
      release()
      const answered = await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="ask"]')].some(el => el.textContent.includes(text)), 'The last line of the answer.', { timeout: 20000 }).then(() => true, () => false)
      await page.waitForTimeout(500)
      const done = await askCard(page)
      await shot(page, '5-answer')
      ok(`${label} B4: the answer arrives in that card, which has not moved`, answered && !!done && !!waiting && near(done.left, waiting.left, 1) && (c.margin || sentFrom.below || !waiting.stood ? near(done.top, waiting.top, 1) || (!waiting.stood && near(done.bottom, waiting.bottom, 1)) : near(done.bottom, waiting.bottom, 1)) && !done.stars, { waiting: waiting && [waiting.left, waiting.top, waiting.bottom], done: done && [done.left, done.top, done.bottom] })
      ok(`${label} B4: the caret is in the card's follow-up field, ready for the next question`, await page.evaluate(() => { const at = document.activeElement; return at?.tagName === 'TEXTAREA' && !!at.closest('[data-testid="nr-card"][data-kind="ask"]') }), await page.evaluate(() => document.activeElement?.dataset?.testid || document.activeElement?.tagName))
      ok(`${label} B4: the follow-up field comes last`, !!done && done.fieldLast && done.placeholder === 'Ask a follow-up', done)
      // Its words: a verse's number is painted as a figure on the page and set as a superscript in the request.
      const letters = text => squash(text.replace(/[^\p{L}\s]/gu, ' '))
      const strings = []
      const walk = value => { if (typeof value === 'string') strings.push(value); else if (value && typeof value === 'object') Object.values(value).forEach(walk) }
      try { walk(JSON.parse(requests[0] ?? '')) } catch { /* not JSON */ }
      const asked = strings.find(text => text.includes(SHORT))
      ok(`${label} B4: one request, carrying the question and the selected passage`, requests.length === 1 && !!asked && letters(asked).includes(letters(selected)), { requests: requests.length, selected, asked })
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('[data-testid="nr-card"][data-kind="ask"]'), null, { timeout: 8000 }).catch(() => {})
      // A click on the bare window clears what is left of the selection. The 3D book turns a page for a click beside
      // it, so there the selection is cleared by a second Escape.
      if (c.name === '3d-1440') await page.keyboard.press('Escape'); else await page.mouse.click(8, c.viewport.height / 2)
      await page.waitForTimeout(600)
      const after = await place(page)
      ok(`${label} B6: the reader's place is the same after the card is closed`, samePlace(before, after), placeDiff(before, after))

      if (full) {
        // B5: × closes the field's card with nothing left; Escape returns to the bar.
        ok(`${label} B5: a second selection opens the bar`, await select(page, c))
        // Typed a letter at a time until the field is the card, and not a letter more: the card is wider than the
        // slim field, so the words wrap anew, and the field is as tall as its words need (not the slim field's count).
        for (const letter of SHORT + MORE) {
          await page.keyboard.type(letter)
          if (await page.evaluate(() => document.querySelector('[data-testid="nr-selection-bar"]')?.classList.contains('is-card'))) break
        }
        await page.waitForFunction(() => document.querySelector('[data-testid="nr-selection-bar"]')?.classList.contains('is-card'), null, { timeout: 8000 }).catch(() => {})
        await page.waitForTimeout(500)
        const fits = await page.evaluate(() => {
          const field = document.querySelector('[data-testid="nr-selection-bar"] textarea')
          if (!field) return null
          const twin = field.cloneNode(true)
          twin.removeAttribute('id'); twin.value = field.value
          twin.style.cssText = `${field.style.cssText}; height: auto; position: absolute; visibility: hidden; width: ${field.getBoundingClientRect().width}px`
          field.parentElement.appendChild(twin)
          const need = twin.scrollHeight + 2
          twin.remove()
          return { height: Math.round(field.getBoundingClientRect().height), need, line: parseFloat(getComputedStyle(field).lineHeight) }
        })
        ok(`${label} B2: as it becomes the card the field is as tall as its words need`, !!fits && Math.abs(fits.height - fits.need) <= 2, fits)
        await page.getByTestId('nr-big-ask-close').click()
        await page.waitForTimeout(600)
        ok(`${label} B5: × closes the card: no bar, no Ask card, no request`, await page.locator('[data-testid="nr-selection-bar"], [data-testid="nr-card"][data-kind="ask"]').count() === 0 && requests.length === 1)
        ok(`${label} B5: a third selection opens the bar`, await select(page, c))
        await page.keyboard.type(SHORT + MORE)
        await page.waitForFunction(() => document.querySelector('[data-testid="nr-selection-bar"]')?.classList.contains('is-card'), null, { timeout: 8000 }).catch(() => {})
        await page.waitForTimeout(400)
        await page.keyboard.press('Escape')
        const back = await page.waitForFunction(() => !document.querySelector('[data-testid="nr-slim-ask"]') && !!document.querySelector('[data-testid="nr-selection-bar"] [data-testid="nr-selection-ask"]') && !document.querySelector('.nr-selection-bar.is-card'), null, { timeout: 8000 }).then(() => true, () => false)
        ok(`${label} B5: Escape returns to the selection's bar`, back)
        await page.keyboard.press('Escape')
        // A click on the bare window clears what is left of the selection. The 3D book turns a page for a click beside
      // it, so there the selection is cleared by a second Escape.
      if (c.name === '3d-1440') await page.keyboard.press('Escape'); else await page.mouse.click(8, c.viewport.height / 2)
        await page.waitForTimeout(600)
        const end = await place(page)
        ok(`${label} B6: the reader's place is the same at the end`, samePlace(before, end), placeDiff(before, end))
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
console.log(`\n${results.length - failed} of ${results.length} big-Ask checks passed`)
process.exit(failed ? 1 : 0)
