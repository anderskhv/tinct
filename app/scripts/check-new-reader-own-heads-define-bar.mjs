#!/usr/bin/env node
/**
 * Two owner reports of 2 Jan 2027 (Anders), in the new reader:
 *
 *   H  "A repeated source line under every chapter title" of a reader's own PDF: under "CHAPTER 2." stood "From your
 *      PDF · AUTHOR, TITLE", then Primer · Summary. Own books feel like library books (CLAUDE.md), and a library
 *      chapter's head is its title and Primer · Summary only.
 *      H1  No chapter head of an own PDF carries a source line: no `.nr-pdf-source`, no "From your PDF", in any head,
 *          the copies laid out for measuring included. Each head still has its own Primer · Summary.
 *      H2  A PDF read as one piece (its first section has the book's own title) keeps its author once, under that title,
 *          the author alone ("Gale Example"), never in another chapter's head.
 *   D  "Menu pills shouldn't pop when you click Define": opening a Define card leaves the top bar as it was. The bar is
 *      made quiet the reader's own way (the spread: 3 s at rest; Scroll: a scroll down; the phone: a page turn or a
 *      scroll), then Define is opened (desktop: a click on a word, and Define from the selection bar's More; phone:
 *      Define from the bar's More). Every frame from the press until the card has settled, the bar stays quiet: it
 *      never reads lit and its title part never gains strength. Ask from the selection bar is the same (same cause:
 *      an open passage card counted as an open panel). Highlight and Note never lit it and are checked too.
 *      D2  The bar still comes back the ordinary way after the card closes: the pointer at the top (desktop), a press on
 *          the quiet bar (phone).
 *
 * Synthetic books only (a made-up PDF text "Field Conjectures" by "Gale Example"; Genesis 2 in the King James). Built
 * dist on 127.0.0.1, every /api/ answered here (the AI route with a canned definition), every other host stubbed,
 * service workers blocked: nothing leaves the machine. Book, the 3D book, Scroll, Scroll on the 3D design at 1440 × 900;
 * the phone (390 × 844, paged and Scroll). deviceScaleFactor 1.
 *
 *   NEW_READER_DIST=<dir> BROWSERS=chromium ONLY=<case names> SHOTS=<dir> node scripts/check-new-reader-own-heads-define-bar.mjs
 *
 * Exit 1 on any failed check.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'

if (REMOTE_ORIGIN) { console.error('This check runs on a local build only (it answers the AI route itself).'); process.exit(2) }
const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const SHOTS = process.env.SHOTS || null
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })
const BROWSERS = (process.env.BROWSERS || 'chromium').split(',').filter(Boolean)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const { origin, close } = await serveDist(dist)
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 900) : ''}`) }

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const DESK = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 }
const SURFACES = [
  { name: 'book', query: 'layout=desktop&view=two-page&book3d=0', viewport: DESK },
  { name: 'book-3d', query: 'layout=desktop&view=two-page&book3d=1', viewport: DESK },
  { name: 'scroll', query: 'layout=desktop&view=margin&book3d=0', viewport: DESK, scroll: true },
  { name: 'scroll-3d', query: 'layout=desktop&view=margin&book3d=1', viewport: DESK, scroll: true },
  { name: 'phone', query: 'layout=phone', viewport: PHONE, phone: true },
  { name: 'phone-scroll', query: 'layout=phone&view=margin', viewport: PHONE, phone: true, scroll: true },
].filter(surface => !ONLY || ONLY.some(name => name === surface.name || name === 'heads:' + surface.name || name === 'define:' + surface.name))
const wanted = (part, surface) => !ONLY || ONLY.includes(surface.name) || ONLY.includes(`${part}:${surface.name}`)

// ── H: a reader's own PDF, made a Tinct text ─────────────────────────────────────────────────────────────────────
const prose = (n, seed) => Array.from({ length: n }, (_, i) => ['Every', 'lamp', 'in', 'the', 'harbour', 'was', 'lit', 'before', 'evening', seed][i % 10]).join(' ') + '.'
const paras = seed => Array.from({ length: 8 }, (_, i) => prose(60 + i, seed + i))
const AUTHOR = 'Gale Example'
const ownPdf = (name, title, first) => ({ name, title, edition: { format: 'tinct-user-edition-v1', source: 'pdf', converter: 10, title, author: AUTHOR, language: 'en',
  chapters: [[first, paras('salt')], ['The Shade', paras('glass')], ['The Room', paras('stone')]].map(([chapter, text], i) => ({ number: i + 1, title: chapter, paragraphs: text,
    kinds: text.map(() => null), links: [], figures: [], pages: text.map((_, p) => 1 + i * 3 + Math.floor(p / 3)) })) } })
const OWN = [ownPdf('chapters', 'Field Conjectures', 'The Lamp'), ownPdf('one-piece', 'The Harbour Moment', 'The Harbour Moment')]
const USER = '00000000-0000-4000-8000-0000000000d7'
const keys = new Set(['sb-qa-auth-token'])
for (const name of fs.readdirSync(path.join(dist, 'assets'))) if (name.endsWith('.js')) for (const match of fs.readFileSync(path.join(dist, 'assets', name), 'utf8').matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) keys.add(`sb-${match[1]}-auth-token`)
const person = { id: USER, aud: 'authenticated', email: 'qa-own-heads@test.tinct.app', user_metadata: {} }
const session = JSON.stringify({ access_token: 'qa-own-heads', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: person })

/** Every chapter head in the document (the measuring copies too): its chapter, the source line, its Primer · Summary. */
const heads = page => page.evaluate(() => [...document.querySelectorAll('header.nr-chapter-head')].map(head => ({
  chapter: head.getAttribute('data-chapter'), measuring: !head.hasAttribute('data-testid'),
  shown: head.getBoundingClientRect().width > 0 && !head.closest('[aria-hidden="true"], [inert]'),
  source: head.querySelector('.nr-pdf-source')?.textContent.trim() ?? null,
  fromYour: /from your pdf/i.test(head.textContent),
  primer: !!head.querySelector('.nr-primer-line:not(.nr-own-whole) [data-testid="nr-primer-line-primer"], .nr-primer-line:not(.nr-own-whole) .nr-head-link'),
})))

async function ownHeads(browser, browserName, surface, book) {
  const label = `${browserName} ${surface.name} own PDF "${book.name}"`
  const hex = createHash('sha256').update('own-heads-' + book.name).digest('hex').slice(0, 24)
  const context = await readerContext(browser, origin, { phone: !!surface.phone, scale: 1, viewport: surface.viewport, userAgent: surface.phone ? IPHONE : undefined, init: {
    local: { 'tinct:wipe-v1-done': '1', ...Object.fromEntries([...keys].map(key => [key, session])), 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true, ['intro:account:' + USER]: true } }), ['tinct-addbook:edition:' + hex]: JSON.stringify('text') } } })
  await context.route('**/api/**', route => { const url = new URL(route.request().url())
    const kept = url.pathname === '/api/edition-patches' ? [] : url.pathname === '/api/user-books' ? { books: [] } : url.pathname === '/api/user-books/places' ? { places: {} } : /^\/api\/user-books\/(marks|cards)\//.test(url.pathname) ? { marks: [], cards: [], rev: 0 } : null
    return route.fulfill(kept ? { json: kept } : { status: 404, json: {} }) })
  await context.route(url => url.hostname.endsWith('.supabase.co'), route => { const p = new URL(route.request().url()).pathname
    return route.fulfill({ json: p === '/auth/v1/user' ? person : p.startsWith('/rest/v1/') && !p.startsWith('/rest/v1/rpc/') ? [] : {} }) })
  const page = await context.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(origin + '/privacy.html')
    await page.evaluate(async ({ book, hex, user }) => {
      const db = await new Promise((resolve, reject) => { const request = indexedDB.open('tinct-addbook', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'key' }); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
      const record = { key: 'pdf:' + hex, kind: 'pdf', owner: user, cloudId: hex + '0000d7d7', name: 'field.pdf', title: book.title, author: book.edition.author, pages: 9, edition: book.edition, layout: { default: 'text' }, scan: { v: 1, pages: 9, textPages: 9, layout: { default: 'text' } } }
      await new Promise((resolve, reject) => { const tx = db.transaction('books', 'readwrite'); tx.objectStore('books').put(record); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
      db.close()
    }, { book, hex, user: USER })
    await page.goto(`${origin}/reader?userBook=${hex}&sharedReader=1&${surface.query}`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 })
    await page.waitForFunction(() => document.querySelector('[data-testid="nr-chapter-head"]'), null, { timeout: 20000 })
    await page.waitForTimeout(1500)
    // Read on to the second chapter's head where the layout turns pages (Scroll has it laid out below already).
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${browserName}-${surface.name}-own-${book.name}-1.png`) })
    const first = await heads(page)
    if (!surface.scroll) {
      await page.locator('[data-testid="nr-chapter-head"]').first().waitFor()
      for (let i = 0; i < 12 && !(await heads(page)).some(head => head.chapter === '2' && head.shown); i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500) }
    } else {
      await page.evaluate(() => { const head = [...document.querySelectorAll('[data-testid="nr-chapter-head"][data-chapter="2"]')][0]; head?.scrollIntoView({ block: 'center' }) })
      await page.waitForTimeout(900)
    }
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${browserName}-${surface.name}-own-${book.name}-2.png`) })
    const all = [...first, ...await heads(page)]
    const shown = all.filter(head => head.shown)
    ok(`${label}: its chapter heads are drawn`, shown.length > 0, all)
    if (book.name === 'chapters') {
      ok(`${label} H1: no chapter head carries a source line ("From your PDF · …")`, all.every(head => head.source === null && !head.fromYour), all.filter(head => head.source || head.fromYour))
    } else {
      ok(`${label} H2: the author stands once, alone, under the first section's title`, shown.some(head => head.chapter === '1' && head.source === AUTHOR)
        && all.every(head => head.source === null || (head.chapter === '1' && head.source === AUTHOR)) && all.every(head => !head.fromYour), all)
    }
    ok(`${label}: every head shown has its own Primer · Summary`, shown.every(head => head.primer), shown)
    ok(`${label}: no page error`, errors.length === 0, errors.slice(0, 3))
  } catch (error) {
    ok(`${label}: ran`, false, String(error).slice(0, 300))
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${browserName}-${surface.name}-own-${book.name}-error.png`) }).catch(() => {})
  }
  await context.close().catch(() => {})
}

// ── D: Define leaves the top bar as it was ───────────────────────────────────────────────────────────────────────
const DEFINITION = JSON.stringify({ kind: 'definition', definition: 'Noun. An aromatic resin or gum, prized in the ancient Near East.' })
const sse = text => 'data: {"type":"message_start","message":{"id":"m","role":"assistant","content":[]}}\n\n'
  + `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
  + 'data: {"type":"message_delta","delta":{"stop_reason":"end_turn"}}\n\ndata: {"type":"message_stop"}\n\n'
const bar = page => page.evaluate(() => {
  const header = document.querySelector('[data-testid="nr-header"]')
  const title = header?.querySelector('[data-testid="nr-header-chapter"], [data-testid="nr-header-title"]')
  return header ? { quiet: header.getAttribute('data-quiet'), strength: title ? Number(getComputedStyle(title).opacity) : null } : null
})
/** Every frame's bar from now until `stop()`: whether it reads quiet and how strong its title part is. */
const watch = page => page.evaluate(() => {
  window.__qaBar = []; window.__qaBarOn = true
  const start = performance.now()
  const tick = () => {
    const header = document.querySelector('[data-testid="nr-header"]')
    const title = header?.querySelector('[data-testid="nr-header-chapter"], [data-testid="nr-header-title"]')
    window.__qaBar.push([Math.round(performance.now() - start), header?.getAttribute('data-quiet') ?? null, title ? Math.round(Number(getComputedStyle(title).opacity) * 100) / 100 : null])
    if (window.__qaBarOn) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
const stop = page => page.evaluate(() => { window.__qaBarOn = false; return window.__qaBar })
const changes = frames => frames.filter((frame, i) => !i || frame[1] !== frames[i - 1][1] || frame[2] !== frames[i - 1][2])

async function defineBar(browser, browserName, surface, action) {
  const label = `${browserName} ${surface.name} ${action}`
  const context = await readerContext(browser, origin, { phone: !!surface.phone, scale: 1, viewport: surface.viewport, userAgent: surface.phone ? IPHONE : undefined,
    init: { handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'kjv-en', savedPlace: { bookId: 'bible', chapterNumber: 2, paragraphIndex: 0, wordIndex: 0, page: 0 } } } })
  await context.route('**/api/**', route => { const url = new URL(route.request().url())
    if (/^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse(DEFINITION) })
    return route.fulfill(url.pathname === '/api/edition-patches' ? { json: [] } : { status: 404, json: {} }) })
  const page = await context.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  const shot = async name => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${browserName}-${surface.name}-${action}-${name}.png`) }).catch(() => {}) }
  const press = async locator => { await locator.waitFor({ timeout: 8000 }); if (surface.phone) await locator.tap(); else await locator.click() }
  try {
    await page.goto(`${origin}/reader?${surface.query}&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 90000 })
    await page.waitForFunction(() => !window.__tinctOpening, null, { timeout: 40000 })
    await page.waitForTimeout(1500)
    // The bar made quiet the reader's own way.
    if (surface.phone) {
      if (surface.scroll) { await page.evaluate(() => { const scroller = document.querySelector('.continuous-reader'); scroller?.dispatchEvent(new Event('touchstart', { bubbles: true })); scroller?.scrollBy(0, 300) }); await page.waitForTimeout(900) }
      if ((await bar(page))?.quiet !== 'true') { await page.touchscreen.tap(surface.viewport.width - 12, surface.viewport.height / 2); await page.waitForTimeout(1200) }
    } else if (surface.scroll) {
      await page.mouse.move(700, 500); for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(150) }
      await page.waitForTimeout(900)
    } else { await page.mouse.move(700, 500); await page.mouse.move(720, 520); await page.waitForTimeout(3600) }
    const before = await bar(page)
    await shot('1-quiet')
    ok(`${label}: the bar is quiet before`, before?.quiet === 'true', before)
    if (action === 'define-click') {
      // A click on a plain word well inside the text: Define.
      const at = await page.evaluate(() => {
        const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width > 30 && r.top > 230 && r.bottom < innerHeight - 300 && r.left > 0 && r.right < innerWidth && /^[a-z]{5,}$/.test(word.textContent.trim()) && !word.closest('[aria-hidden="true"], [inert]') })
        const word = words[Math.floor(words.length / 2)]; if (!word) return null
        const r = word.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      })
      if (!at) throw new Error('no word to click')
      await watch(page)
      await page.mouse.click(at.x, at.y)
    } else {
      // One word chosen, then the action from the selection bar.
      await page.evaluate(() => {
        const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width > 20 && r.top > 200 && r.bottom < innerHeight * .5 && r.left > 0 && r.right < innerWidth && /^[a-z]{3,}$/i.test(word.textContent.trim()) && !word.closest('[aria-hidden="true"], [inert]') })
        const word = words[4]
        const range = document.createRange(); range.setStart(word, 0); range.setEnd(word, word.childNodes.length)
        const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
        word.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
      })
      await page.locator('[data-testid="nr-selection-bar"]').waitFor({ timeout: 8000 })
      await page.waitForTimeout(500)
      await watch(page)
      if (action === 'define') { await press(page.locator('[data-testid="nr-selection-more"]').first()); await page.waitForTimeout(350); await press(page.locator('[data-testid="nr-more-row"][data-row="define"]').first()) }
      else await press(page.locator(`[data-testid="nr-selection-${action}"]`).first())
    }
    const card = action === 'highlight' ? null : action === 'note' ? '.nr-note-input' : action === 'ask' ? '[data-testid="nr-card"]' : '[data-testid="nr-card"][data-kind="define"]'
    const opened = card ? await page.locator(card).first().waitFor({ timeout: 10000 }).then(() => true, () => false) : true
    await page.waitForTimeout(2200)
    const frames = await stop(page)
    await shot('2-open')
    ok(`${label}: it opened`, opened)
    const lit = frames.filter(frame => frame[1] !== 'true')
    const gained = before?.strength == null ? [] : frames.filter(frame => frame[2] != null && frame[2] > before.strength + .01)
    ok(`${label} D: the bar stays quiet in every frame while it opens (${frames.length} frames)`, frames.length >= 5 && frames[frames.length - 1][0] >= 1500 && lit.length === 0 && gained.length === 0,
      { before, changes: changes(frames).slice(0, 12) })
    // D2: the bar still comes back the ordinary way.
    await page.keyboard.press('Escape')
    await page.waitForTimeout(700)
    if (surface.phone) {
      if ((await bar(page))?.quiet === 'true') await page.touchscreen.tap(surface.viewport.width / 2, 20)
    } else { await page.mouse.move(700, 300); await page.mouse.move(720, 12, { steps: 6 }) }
    await page.waitForTimeout(900)
    const after = await bar(page)
    await shot('3-back')
    ok(`${label} D2: the bar comes back the ordinary way afterwards`, after?.quiet === 'false', after)
    ok(`${label}: no page error`, errors.length === 0, errors.slice(0, 3))
  } catch (error) {
    ok(`${label}: ran`, false, String(error).slice(0, 300))
    await shot('error')
  }
  await context.close().catch(() => {})
}

for (const browserName of BROWSERS) {
  const browser = await markInternal(await (browserName === 'webkit' ? webkit : chromium).launch({ headless: true,
    ...(browserName === 'chromium' ? { args: ['--mute-audio'], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) } : {}) }))
  for (const surface of SURFACES) {
    if (wanted('heads', surface)) for (const book of OWN) await ownHeads(browser, browserName, surface, book)
    if (wanted('define', surface)) {
      // Define both ways, and Ask, everywhere; Highlight and Note (which never lit the bar) on the two-page book.
      const actions = { book: ['define-click', 'define', 'ask', 'highlight', 'note'], scroll: ['define-click', 'define', 'ask'], phone: ['define', 'ask'], 'phone-scroll': ['define'] }[surface.name] ?? ['define-click', 'ask']
      for (const action of actions) await defineBar(browser, browserName, surface, action)
    }
  }
  await browser.close()
}
close()
const failed = results.filter(pass => !pass).length
console.log(failed ? `${failed} of ${results.length} checks failed` : `all ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
