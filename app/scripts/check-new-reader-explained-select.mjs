#!/usr/bin/env node
/**
 * Selecting a passage that has been explained (owner, 16 Dec 2026: "when you select a segment that has been explained
 * then you get a weird looking screen. It should be easy to add a highlight marker to something you've e.g explained";
 * his screenshot "on second try": short dashes under every space of the selected passage). In the margin reader (Book
 * and Dark), the spread and the phone:
 *
 * 1. Explain a passage (stubbed answer), close the card, select the same words again, twice (the second time after the
 *    first selection is cleared).
 *    - Only the selection bar shows: no card.
 *    - The explained passage's underline is whole under the selection: every word and every space between them carries
 *      it, and a pixel of the underline's band in a space matches the band inside the words beside it.
 *    - A highlight is one tap away (the highlighter or a colour), and that tap saves a highlight over the explained words.
 *    - Both marks render: the highlight's stroke and its mark, and the explained passage's mark and whole underline.
 * 2. Tapping (not selecting) the explained passage still opens its explanation (desktop layouts).
 * 3. The marker hugs the text (owner, 16 Dec 2026: "we should lose these small little hints you can highlight in the
 *    margin - just let it happen"): no stroke of a selection or a highlight shows past the words it paints.
 *
 * Built dist served on 127.0.0.1; the AI route answers with a canned stream (nothing leaves the machine); every other
 * host stubbed; service workers blocked; headless and muted.
 *
 *   npm run build && node scripts/check-new-reader-explained-select.mjs
 */
import { chromium } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { pause, until } from './lib/waits.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const SHOTS = process.env.EXPLAINED_SELECT_SHOTS || ''
const { origin, close } = await serveDist(dist)
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) }))
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

const ANSWER = 'The shepherd provides rest before he provides direction.'
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_stop"}\n\n`

async function open({ phone, query, theme, at }) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: phone ? 3 : 2, hasTouch: phone, isMobile: phone, serviceWorkers: 'block',
  })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && /^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) {
      return route.request().method() === 'POST' ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(ANSWER) }) : route.fulfill({ status: 404, body: '' })
    }
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ handoff, theme }) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme, darkMode: theme === 'dark' }))
    if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { handoff: handoffAt(...at), theme })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(`${origin}/reader?${query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
  await page.waitForTimeout(2000)
  return { context, page, errors }
}

/** The words of the text on screen, clear of the bars, as [paragraph, word] places. */
const onScreen = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')]
  .filter(word => { const r = word.getBoundingClientRect(); return r.width && r.top > 140 && r.bottom < innerHeight - 160 && r.left > 0 && r.right < innerWidth && /\w/.test(word.textContent) })
  .map(word => ({ p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex) })))

/** Select the words from `a` to `b` (places): a mouse drag on desktop, the system's selection on the phone. */
async function select(page, phone, a, b) {
  if (phone) {
    await page.evaluate(({ a, b }) => {
      const at = place => document.querySelector(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${place.p}"][data-word-index="${place.w}"]`)
      const from = at(a), to = at(b)
      const range = document.createRange(); range.setStart(from, 0); range.setEnd(to, to.childNodes.length)
      const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
      to.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    }, { a, b })
  } else {
    const box = await page.evaluate(({ a, b }) => {
      const at = place => document.querySelector(`[data-testid="nr-text"] [data-testid="lab-word"][data-paragraph-index="${place.p}"][data-word-index="${place.w}"]`).getBoundingClientRect()
      const ra = at(a), rb = at(b)
      return { x0: ra.right - Math.min(ra.width - 2, ra.width * 0.6), y0: ra.top + ra.height / 2, x1: rb.right - 2, y1: rb.top + rb.height / 2 }
    }, { a, b })
    await page.mouse.move(box.x0, box.y0); await page.mouse.down()
    await page.mouse.move((box.x0 + box.x1) / 2, box.y1, { steps: 5 }); await page.mouse.move(box.x1, box.y1, { steps: 5 }); await page.mouse.up()
  }
  const bar = await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 8000 }).then(() => true, () => false)
  await page.waitForTimeout(700)
  return bar
}
async function clear(page, phone) {
  if (phone) await page.evaluate(() => getSelection()?.removeAllRanges())
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { state: 'detached', timeout: 4000 }).catch(() => {})
  await page.waitForTimeout(500)
}
const visibleCards = page => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-card"], .nr-note-card')]
  .filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden').map(el => el.dataset.kind || el.className))

/**
 * The explained passage's underline over words `a`..`b`: every word after the first and every space between them
 * carries it (computed background image), the first word's AI mark carries it, and in the screenshot a pixel of its
 * band in each space inside a line's run matches the band's median inside the words on both sides (the artefact
 * Anders saw differs by about 50 per channel; the marker's own grain stays under 30).
 */
/** The AI passage's words, first-word marks and spaces on screen, and how many carry an underline. */
const aiUnderlines = page => page.evaluate(() => { const all = [...document.querySelectorAll('[data-testid="nr-text"] [data-nr-ai], [data-testid="nr-text"] .nr-ai-first')].filter(el => el.getClientRects().length); return { total: all.length, on: all.filter(el => /gradient/.test(getComputedStyle(el).backgroundImage)).length } })
async function underline(page, a, b) {
  const geometry = await page.evaluate(({ a, b }) => {
    const before = (p, w, q) => p < q.p || (p === q.p && w < q.w)
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => {
      const p = Number(word.dataset.paragraphIndex), w = Number(word.dataset.wordIndex)
      return !before(p, w, a) && !before(b.p, b.w, { p, w }) && word.getClientRects().length
    })
    const bare = words.slice(1).filter(word => !/gradient/.test(getComputedStyle(word).backgroundImage)).map(word => word.textContent)
    const first = words[0]?.querySelector('.nr-ai-first')
    const firstOk = !!first && /gradient/.test(getComputedStyle(first).backgroundImage)
    const gaps = []
    // Each line's run of the passage: a space at either end of it lies under the marker's uneven end, not between words.
    const runs = new Map()
    for (const word of words) {
      const r = word.getBoundingClientRect(), key = Math.round(r.top)
      const run = runs.get(key) ?? { left: Infinity, right: -Infinity }
      runs.set(key, { left: Math.min(run.left, r.left), right: Math.max(run.right, r.right) })
    }
    for (const [index, word] of words.entries()) {
      if (index === 0) continue
      const previous = words[index - 1].getBoundingClientRect()
      const gap = word.previousElementSibling?.matches?.('[data-nr-ai]:not([data-testid])') ? word.previousElementSibling : null
      const wr = word.getBoundingClientRect()
      if (gap && !/gradient/.test(getComputedStyle(gap).backgroundImage)) bare.push(`gap before ${word.textContent}`)
      // A space inside the word's span (where it carries its own leading space), or a space span before it.
      const range = document.createRange()
      const text = [...word.childNodes].find(node => node.nodeType === 3 && /^\s+$/.test(node.textContent))
      let gr = null
      if (gap) gr = gap.getBoundingClientRect()
      else if (text) { range.selectNodeContents(text); gr = range.getBoundingClientRect() }
      if (!gr || gr.width < 2 || Math.abs(gr.top - wr.top) > 2 || Math.abs(previous.top - wr.top) > 2) continue
      const run = runs.get(Math.round(wr.top))
      const gx = gr.left + gr.width / 2
      if (!run || gx - run.left < 10 || run.right - gx < 10) continue
      // The band inside the words on both sides of the space, clear of their edges.
      gaps.push({ word: word.textContent.trim(), gx, spans: [[previous.left + 2, Math.min(previous.right, gr.left) - 2], [Math.max(gr.right, wr.left) + 2, wr.right - 2]], y: wr.top + wr.height * 0.93 })
    }
    return { bare, firstOk, gaps }
  }, { a, b })
  const shot = await page.screenshot({ type: 'png' })
  const pixels = await page.evaluate(async ({ png, gaps }) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob())
    const canvas = new OffscreenCanvas(image.width, image.height), ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const scale = image.width / innerWidth
    const px = (x, y) => [...ctx.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data.slice(0, 3)]
    return gaps.map(gap => {
      const inside = []
      for (const [x0, x1] of gap.spans) for (let x = x0; x < x1; x += 1 / scale) inside.push(px(x, gap.y))
      const median = [0, 1, 2].map(c => inside.map(p => p[c]).sort((m, n) => m - n)[Math.floor(inside.length / 2)])
      const space = px(gap.gx, gap.y)
      return { word: gap.word, space, median, diff: Math.max(...space.map((v, c) => Math.abs(v - median[c]))) }
    })
  }, { png: shot.toString('base64'), gaps: geometry.gaps })
  return { ...geometry, pixels, artefacts: pixels.filter(p => p.diff > 30) }
}

/** Every selection or highlight stroke's visible part lies over the words it paints (no ends past them). */
const strokesHug = page => page.evaluate(() => {
  const out = []
  for (const layer of document.querySelectorAll('[data-testid="nr-text"] .lab-highlight-stroke, [data-testid="nr-text"] .lab-highlight-fill')) {
    const line = layer.closest('.lab-hearing-line')
    const id = layer.dataset.highlightId
    const words = [...line.querySelectorAll('[data-testid="lab-word"]')].filter(word => word.classList.contains('is-selecting') || (id && word.dataset.highlightId === id))
    if (!words.length) continue
    const r = layer.getBoundingClientRect()
    const inset = /inset\(([^)]*)\)/.exec(getComputedStyle(layer).clipPath)?.[1].split(/\s+/).map(parseFloat) ?? [0, 0, 0, 0]
    const [, right = 0, , left = right] = inset.length === 1 ? [inset[0], inset[0], inset[0], inset[0]] : inset.length === 2 ? [inset[0], inset[1], inset[0], inset[1]] : inset
    const ink = layer.querySelector('path')?.getBoundingClientRect() ?? r
    const shownLeft = Math.max(r.left + left, ink.left), shownRight = Math.min(r.right - right, ink.right)
    const textLeft = Math.min(...words.map(word => word.getBoundingClientRect().left)), textRight = Math.max(...words.map(word => word.getBoundingClientRect().right))
    const lineBox = line.getBoundingClientRect()
    if (shownLeft < textLeft - 0.75 || shownRight > textRight + 0.75 || shownLeft < lineBox.left - 0.5 || shownRight > lineBox.right + 0.5) {
      out.push({ id: id ?? 'selection', past: [+(textLeft - shownLeft).toFixed(1), +(shownRight - textRight).toFixed(1)] })
    }
  }
  return out
})

const CASES = [
  { name: 'margin reader, Book', query: 'layout=desktop&view=margin', theme: 'book', at: ['bible', 501, 1, 0, 'bsb-en'], phone: false, from: 4, to: 14 },
  { name: 'margin reader, Dark', query: 'layout=desktop&view=margin', theme: 'dark', at: ['moby-dick', 23, 1], phone: false, from: 6, to: 30 },
  { name: 'spread, Light', query: 'layout=desktop&view=two-page', theme: 'light', at: ['moby-dick', 23, 1], phone: false, from: 6, to: 30 },
  { name: 'phone, Book', query: 'layout=phone', theme: 'book', at: ['bible', 501, 1, 0, 'bsb-en'], phone: true, from: 4, to: 14 },
]

for (const c of CASES) {
  const { context, page, errors } = await open(c)
  const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${c.name.replace(/[^a-z]+/gi, '-')}-${name}.png`) }) }
  const words = await onScreen(page)
  const a = words[c.from], b = words[c.to]
  if (!a || !b) { ok(`${c.name}: words on the page`, false, words.length); await context.close(); continue }
  // Explain the passage, then close the card.
  ok(`${c.name}: a selection opens the bar`, await select(page, c.phone, a, b))
  await page.click('[data-testid="nr-selection-explain"]')
  const answered = await page.waitForFunction(text => [...document.querySelectorAll('[data-testid="nr-card"][data-kind="explain"]')].some(el => el.textContent.includes(text)), 'direction', { timeout: 15000 }).then(() => true, () => false)
  ok(`${c.name}: Explain answers`, answered)
  await page.waitForTimeout(600)
  await page.locator('[data-testid="nr-card-close"]:visible').first().click().catch(() => page.keyboard.press('Escape'))
  await page.waitForTimeout(800)
  await clear(page, c.phone)
  await shot('0-explained')

  // Tapping the explained passage (no drag) still opens its explanation (desktop; the phone's tap is the system's).
  if (!c.phone) {
    const middle = await page.evaluate(({ a, b }) => {
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => {
        const p = Number(word.dataset.paragraphIndex), w = Number(word.dataset.wordIndex)
        return (p > a.p || (p === a.p && w > a.w)) && (p < b.p || (p === b.p && w < b.w)) && word.getClientRects().length
      })
      const r = words[Math.floor(words.length / 2)]?.getBoundingClientRect()
      return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null
    }, { a, b })
    if (middle) await page.mouse.click(middle.x, middle.y)
    const cards = await until(`${c.name}: the explanation to open again on a tap of its passage`, () => visibleCards(page), cards => cards.includes('explain'))
    ok(`${c.name}: tapping the explained passage opens its explanation again`, cards.includes('explain'), cards)
    await pause(page, 900)
    await page.locator('[data-testid="nr-card-close"]:visible').first().click().catch(() => page.keyboard.press('Escape'))
    await page.waitForTimeout(800)
    await clear(page, false)
  }

  // Select the explained words, twice (the second after the first selection is cleared: "on second try").
  for (const attempt of ['first', 'second']) {
    ok(`${c.name}: selecting the explained passage (${attempt}) opens the selection bar`, await select(page, c.phone, a, b))
    const cards = await visibleCards(page)
    ok(`${c.name}: (${attempt}) only the selection bar shows, no card`, cards.length === 0, cards)
    const line = await underline(page, a, b)
    // An AI passage's underline is drawn only while its line or number is pointed at or its card is open (owner
    // feedback, Anders, 18 Dec 2026: "I'd also prefer the underlines to only be there if you highlight the card, not by
    // default", and "this should also be in all other modes. So this should only be underlined if it's a note"): at
    // rest there is none, on any word or space, in every layout, so nothing is left in the gaps.
    { const lit = await aiUnderlines(page); ok(`${c.name}: (${attempt}) at rest the explained passage carries no underline, on any word or space`, lit.total > 0 && lit.on === 0, lit) }
    ok(`${c.name}: (${attempt}) no mark shows in a space between words that the words beside it lack`, line.pixels.length > 0 && line.artefacts.length === 0, { measured: line.pixels.length, artefacts: line.artefacts })
    const past = await strokesHug(page)
    ok(`${c.name}: (${attempt}) the selection's marker shows nothing past its words`, past.length === 0, past)
    await shot(`1-selected-${attempt}`)
    if (attempt === 'first') await clear(page, c.phone)
  }

  // A highlight is one tap away, and saves over the explained words.
  const highlighter = page.locator('[data-testid="nr-selection-highlight"]:visible, [data-testid^="nr-selection-color-"]:visible').first()
  const reachable = await highlighter.count() > 0
  ok(`${c.name}: a highlight colour is one tap away in the bar`, reachable)
  if (reachable) await highlighter.click()
  const over = m => m.paragraphIndex === a.p && m.fromWord <= a.w && (m.endParagraphIndex > b.p || (m.endParagraphIndex === b.p && m.toWord > b.w))
  const saved = await until(`${c.name}: the tap to save a highlight over the explained words`, () => page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]')), saved => saved.some(over))
  const mark = saved.find(over)
  ok(`${c.name}: that tap saves a highlight over the explained words`, !!mark, saved.map(m => `${m.paragraphIndex}:${m.fromWord}-${m.endParagraphIndex}:${m.toWord}`))
  await pause(page, 900)
  await clear(page, c.phone)
  // The stroke is painted after the save settles. Over the highlight the underline is judged on the page's elements
  // (every word and space carries it, the first word's AI mark too): the marker's grain and its tip, denser where it
  // lands, vary the band's pixels too much for the space-against-word comparison used for the selection.
  const both = await until(`${c.name}: the highlight's mark and stroke and the explained passage's mark to be drawn`, () => page.evaluate(id => ({
    highlight: !!document.querySelector(`[data-testid="nr-text"] [data-testid="nr-mark"][data-kind="highlight"][data-anchor-id="${id}"]`),
    stroke: document.querySelectorAll(`[data-testid="nr-text"] .lab-highlight-stroke[data-highlight-id="${id}"]`).length,
    ai: !!document.querySelector('[data-testid="nr-text"] [data-testid="nr-mark"][data-kind="ai"]'),
  }), mark?.id ?? ''), both => both.highlight && both.stroke > 0 && both.ai)
  const line = await underline(page, a, b)
  ok(`${c.name}: both marks render: the highlight (its mark and stroke) and the explained passage's mark`, both.highlight && both.stroke > 0 && both.ai, both)
  {
    const rest = await aiUnderlines(page)
    // Its line in the notes column (margin reader) or its number (spread): pointed at, the underline is whole. The phone
    // has no pointer: there it shows only with its card open.
    const handle = page.locator('[data-testid="nr-margin-note"][data-kind="ai"], [data-testid="nr-margin-number"][data-kind="ai"]').first()
    if (!c.phone && await handle.count()) {
      await handle.hover()
      await page.waitForTimeout(250)
      const lit = await underline(page, a, b)
      await page.mouse.move(8, 400)
      ok(`${c.name}: over the highlight the explained passage has no underline at rest, and a whole one while its line or number is pointed at`, rest.on === 0 && lit.bare.length === 0 && lit.firstOk, { rest, bare: lit.bare, firstOk: lit.firstOk })
    } else ok(`${c.name}: over the highlight the explained passage has no underline at rest`, rest.total > 0 && rest.on === 0, rest)
  }
  const past = await strokesHug(page)
  ok(`${c.name}: the highlight's marker shows nothing past its words`, past.length === 0, past)
  await shot('2-highlighted')

  ok(`${c.name}: no page error`, errors.length === 0, errors)
  await context.close()
}

await browser.close()
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
