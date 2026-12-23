#!/usr/bin/env node
/**
 * A card's answer scrolls to its last line (Anders, 16 Dec 2026, James 2: "you cant really scroll to see the bottom of a
 * card"). A card on a page measured its natural height by lifting its max-height for a moment, and it was measured on
 * every scroll (its own answer's included) and every growth of its answer: each measure put the answer's scroll back to
 * its top, so the end of a long answer could not be reached.
 *
 * For a long canned answer (2–3× the card's height) in Ask, its follow-up and Explain, on the spread, the margin reader
 * (Moby-Dick and the Bible's James 2), a tablet held sideways and upright, and the phone's sheet: scrolled to the end by
 * the wheel (by a finger on the phone, by the keyboard on desktop), the answer reaches its end, and the last line's box
 * stands whole inside the card above the follow-up field's hairline. Scrolled halfway, the answer growing (a stream)
 * keeps the reader's place. Built dist on 127.0.0.1; the AI route answers with a canned stream, every other host stubbed,
 * service workers blocked: nothing leaves the machine.
 *
 *   node scripts/check-new-reader-card-scroll.mjs
 */
import { chromium, devices } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const OUT = process.env.OUT || null
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const PARA = 'Justified here means shown or vindicated to be righteous, demonstrated rather than initiated. James argues that faith proves itself genuine by what it does, as Abraham did when he offered his son on the altar.'
const LONG = Array.from({ length: 9 }, (_, i) => `${i + 1}. ${PARA}`).join('\n\n') + '\n\nThe last line of the answer ends here.'
// Streamed in pieces, as the route streams it.
const sse = text => 'data: {"type":"message_start","message":{"id":"m","role":"assistant","content":[]}}\n\n'
  + text.match(/[^]{1,60}/g).map(piece => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: piece } })}\n\n`).join('')
  + 'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\ndata: {"type":"message_stop"}\n\n'

const MOBY = handoffAt('moby-dick', 1, 2)
const JAMES_2 = handoffAt('bible', 1148, 0, 0, 'bsb-en')
const CASES = [
  { name: 'spread, Ask and a follow-up', query: 'layout=desktop&view=two-page', handoff: MOBY, action: 'ask', followUp: true },
  { name: 'spread, Explain', query: 'layout=desktop&view=two-page', handoff: MOBY, action: 'explain' },
  { name: 'spread, Explain, then a page turn', query: 'layout=desktop&view=two-page', handoff: MOBY, action: 'explain', turn: true },
  { name: 'margin reader, Ask', query: 'layout=desktop&view=margin', handoff: MOBY, action: 'ask' },
  { name: 'margin reader, James 2, Ask', query: 'layout=desktop&view=margin', handoff: JAMES_2, action: 'ask' },
  { name: 'tablet sideways (1180 x 820), Ask', query: '', viewport: { width: 1180, height: 820 }, handoff: MOBY, action: 'ask' },
  { name: 'tablet upright (820 x 1180), Ask', query: '', viewport: { width: 820, height: 1180 }, handoff: MOBY, action: 'ask', fits: true },
  { name: 'phone sheet, Ask', query: 'layout=phone', phone: true, handoff: MOBY, action: 'ask' },
]

/** The card's scroller (the answer's body; the phone's sheet scrolls whole), its last line, the field. */
const probe = () => {
  const card = document.querySelector('[data-testid="nr-card"]')
  if (!card) return null
  const scroller = card.classList.contains('is-sheet') ? card : card.querySelector('.nr-card-body')
  const answers = card.querySelectorAll('.nr-card-answer p')
  const last = answers[answers.length - 1]
  const range = document.createRange()
  range.selectNodeContents(last)
  const rects = [...range.getClientRects()].filter(rect => rect.width > 0)
  const line = rects[rects.length - 1]
  const field = card.querySelector('.nr-ask')
  const fieldBox = field?.getBoundingClientRect()
  // The hairline over the field (cards.css .nr-ask::before, 6px above it); the field's own top where there is none.
  const rule = field ? getComputedStyle(field, '::before') : null
  const ruleTop = rule && rule.content !== 'none' ? parseFloat(rule.top) : NaN
  const hairline = fieldBox ? fieldBox.top + (Number.isFinite(ruleTop) ? Math.min(0, ruleTop) : 0) : null
  const box = card.getBoundingClientRect(), view = scroller.getBoundingClientRect()
  return {
    kind: card.className, lastText: last?.textContent.slice(-24), scrollTop: Math.round(scroller.scrollTop),
    left: Math.round(scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight), overflow: scroller.scrollHeight - scroller.clientHeight,
    line: line ? { top: line.top, bottom: line.bottom } : null, hairline, field: fieldBox ? fieldBox.top : null,
    card: { top: box.top, bottom: box.bottom }, view: { top: view.top, bottom: view.bottom },
  }
}
const lineClear = p => !!p?.line && p.left <= 1 && p.line.top >= p.view.top - 0.5 && p.line.bottom <= p.card.bottom
  && (p.hairline == null ? p.line.bottom <= p.view.bottom + 0.5 : p.line.bottom <= p.hairline + 0.5)

async function open(c) {
  let context
  if (c.phone) {
    const { defaultBrowserType: _ignored, ...device } = devices['iPhone 13']
    context = await browser.newContext({ ...device, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, serviceWorkers: 'block' })
    await context.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === origin) return route.continue()
      if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
      return route.fulfill({ status: 404, body: '' })
    })
    await context.addInitScript(handoff => {
      localStorage.setItem('tinct:selection-actions-used', '1')
      if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('qa:handoff-set', '1'); sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)) }
    }, c.handoff)
  } else {
    context = await readerContext(browser, origin, { viewport: c.viewport, init: { handoff: c.handoff } })
    if (OUT) { await context.close(); context = await browser.newContext({ viewport: c.viewport ?? { width: 1440, height: 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' }); await stubDesktop(context, c.handoff) }
  }
  // Every /api/ answered here: the AI routes with the canned stream, the rest empty. Nothing reaches a model.
  await context.route('**/api/**', route => {
    const url = new URL(route.request().url())
    if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname) && route.request().method() === 'POST') return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(LONG) })
    return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} })
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${c.query}${c.query ? '&' : ''}sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  return { context, page, errors, cdp: c.phone ? await context.newCDPSession(page) : null }
}
async function stubDesktop(context, handoff) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(h => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('qa:handoff-set', '1'); sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(h)) }
  }, handoff)
}

async function select(page) {
  await page.evaluate(() => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
      .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight * .45 && r.left > 0 && r.right < innerWidth })
    const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[8], words[8].childNodes.length)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
    words[8].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  })
  return page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
}
const answered = (page, count) => page.waitForFunction(n => {
  const card = document.querySelector('[data-testid="nr-card"]')
  return !!card && (card.textContent.match(/The last line of the answer ends here\./g) || []).length >= n && !card.querySelector('.nr-stream-caret, .nr-wait')
}, count, { timeout: 20000 }).then(() => true, () => false)

async function scrollToEnd(page, c, cdp, p) {
  if (c.phone) {
    // A finger dragged up over the answer, four times: the sheet's swipe-down must not take it.
    const x = 195, y = Math.round((p.view.top + p.field) / 2)
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at }] })
    for (let i = 0; i < 5; i++) {
      await touch('touchStart', y + 150)
      for (let k = 1; k <= 10; k++) { await touch('touchMove', y + 150 - 30 * k); await page.waitForTimeout(16) }
      await touch('touchEnd', y - 150)
      await page.waitForTimeout(250)
    }
  } else {
    const x = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-card"] .nr-card-answer').getBoundingClientRect(); return b.left + b.width / 2 })
    await page.mouse.move(x, Math.round((p.view.top + p.field) / 2))
    for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(50) }
  }
  await page.waitForTimeout(500)
}

for (const c of CASES) {
  const { context, page, errors, cdp } = await open(c)
  ok(`${c.name}: a selection opens the bar`, await select(page))
  await page.waitForTimeout(400)
  if (c.action === 'ask') {
    await page.click('[data-testid="nr-selection-ask"]')
    await page.waitForSelector('[data-testid="nr-card"]', { timeout: 8000 })
    await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('But what is meant by justified?')
    await page.keyboard.press('Enter')
  } else {
    await page.click('[data-testid="nr-selection-explain"]')
  }
  ok(`${c.name}: the long answer arrives`, await answered(page, 1))
  await page.waitForTimeout(800)
  if (c.followUp) {
    await page.locator('[data-testid="nr-card-input"]').first().pressSequentially('And how does Paul read it?')
    await page.keyboard.press('Enter')
    ok(`${c.name}: the follow-up's long answer arrives`, await answered(page, 2))
    await page.waitForTimeout(800)
  }
  if (c.turn) {
    // D18 (Anders, 17 Dec 2026): a card left open when the page turns does not float over the new spread; its passage has left it.
    ok(`${c.name}: the card is open on the passage's spread`, await page.evaluate(() => !!document.querySelector('[data-testid="nr-card"]')))
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1800)
    ok(`${c.name}: after the turn the card is not shown on the new spread`, await page.evaluate(() => !document.querySelector('[data-testid="nr-card"]')))
    ok(`${c.name}: no page error`, errors.length === 0, errors)
    await context.close()
    continue
  }
  const before = await page.evaluate(probe)
  const scrolls = !!before && before.overflow > 0
  // The tablet held upright sizes its sheet to the answer: it may hold it all, its last line clear above the field.
  ok(`${c.name}: the answer is longer than the card (it scrolls)${c.fits ? ', or the sheet holds it all' : ''}`, scrolls || (c.fits && lineClear(before)), before)
  if (OUT) await page.screenshot({ path: path.join(OUT, `card-scroll-${c.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-answered.png`) })
  if (scrolls) {
    await scrollToEnd(page, c, cdp, before)
    const end = await page.evaluate(probe)
    ok(`${c.name}: ${c.phone ? 'a finger' : 'the wheel'} scrolls the answer to its end, its last line whole above the field`, lineClear(end), end)
    if (OUT) await page.screenshot({ path: path.join(OUT, `card-scroll-${c.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-end.png`) })
    // The answer growing (a stream) keeps the reader's place halfway up.
    const half = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="nr-card"]')
      const scroller = card.classList.contains('is-sheet') ? card : card.querySelector('.nr-card-body')
      scroller.scrollTop = Math.round((scroller.scrollHeight - scroller.clientHeight) / 2)
      return scroller.scrollTop
    })
    await page.waitForTimeout(200)
    await page.evaluate(() => {
      const answers = document.querySelectorAll('[data-testid="nr-card"] .nr-card-answer')
      const more = document.createElement('p')
      more.textContent = 'More of the answer streams in under the reader. '.repeat(6)
      answers[answers.length - 1].appendChild(more)
    })
    await page.waitForTimeout(600)
    const kept = await page.evaluate(() => { const card = document.querySelector('[data-testid="nr-card"]'); return Math.round((card.classList.contains('is-sheet') ? card : card.querySelector('.nr-card-body')).scrollTop) })
    ok(`${c.name}: the answer growing keeps the reader's place`, Math.abs(kept - half) <= 1, { half, kept })
    // Scrolled, the answer's top line stops short of the label row by the hairline's own gap above the field (6px,
    // cards.css .nr-ask::before): nothing of it is drawn in that band (release review, 16 Dec 2026: the scrolled answer
    // ran flush under "Ask"). The band is read in pixels, as a reader sees it.
    if (!c.phone) {
      const band = await page.evaluate(() => {
        const card = document.querySelector('[data-testid="nr-card"]')
        const head = card.querySelector('.nr-card-head').getBoundingClientRect(), body = card.querySelector('.nr-card-body').getBoundingClientRect()
        const field = card.querySelector('.nr-ask'), rule = field ? parseFloat(getComputedStyle(field, '::before').top) : NaN
        const gap = Number.isFinite(rule) ? -rule : 6
        // Whole device pixels inside the band from the label row's foot to 6px under it.
        return { x: Math.ceil(body.left) + 2, width: Math.floor(body.width) - 4, top: Math.ceil(head.bottom), height: Math.floor(head.bottom + gap) - Math.ceil(head.bottom), gap }
      })
      const shot = await page.screenshot({ clip: { x: band.x, y: band.top, width: band.width, height: band.height }, type: 'png' })
      const ink = await page.evaluate(async data => {
        const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode()
        const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
        const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0)
        const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data
        let lightest = 0, darkest = 255
        for (let i = 0; i < px.length; i += 4) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; lightest = Math.max(lightest, l); darkest = Math.min(darkest, l) }
        return { lightest: Math.round(lightest), darkest: Math.round(darkest) }
      }, shot.toString('base64'))
      ok(`${c.name}: scrolled, the answer keeps the hairline's ${band.gap}px gap under the label row`, ink.lightest - ink.darkest <= 24, { ...ink, gap: band.gap })
    }
    if (!c.phone) {
      // The keys: a click in the answer, then End and Page Down scroll it (they do not turn the page).
      await page.evaluate(() => {
        const card = document.querySelector('[data-testid="nr-card"]')
        const scroller = card.classList.contains('is-sheet') ? card : card.querySelector('.nr-card-body')
        scroller.scrollTop = 0
      })
      const at = await page.evaluate(() => { const b = document.querySelector('[data-testid="nr-card"] .nr-card-answer p').getBoundingClientRect(); return { x: b.left + 20, y: b.top + 6 } })
      await page.mouse.click(at.x, at.y)
      await page.keyboard.press('PageDown')
      await page.waitForTimeout(400)
      const paged = await page.evaluate(probe)
      await page.keyboard.press('End')
      await page.waitForTimeout(600)
      const keyed = await page.evaluate(probe)
      ok(`${c.name}: Page Down and End scroll the answer to its end`, !!paged && paged.scrollTop > 0 && lineClear(keyed), { paged: paged?.scrollTop, keyed })
    }
  }
  ok(`${c.name}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
