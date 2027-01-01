#!/usr/bin/env node
/**
 * The phone's keyboard over a sheet's text field (owner, Anders, 19 Dec 2026, iPhone: "I can't see the keyboard when I
 * type" — the iOS keyboard covered an Explain card's follow-up field, and the page behind showed one highlighted word).
 * DESIGN-RULES 17.5: the sheet is pinned above the keyboard. The handling is the shared reader's (PR #915, PR #971,
 * marginPhone/LabPhoneCard.tsx, useLabKeyboardDock.ts), ported to the new reader as core/nrKeyboardSheet.ts.
 *
 * For each phone text field in a sheet: the card's follow-up (Explain), Ask, Define's field, the note editor, Chat and
 * AI settings' instructions. The field takes the focus, then a keyboard is simulated:
 *   - `overlay` (iOS Safari): the visual viewport loses 336 px at its foot, the window keeps its height (the check's
 *     stand-in visualViewport, as check-phone-card-follow-ups-keep-page.mjs does it);
 *   - `resize` (Chromium on Android): the window itself is 336 px shorter;
 *   - `safari` (Safari on an iPhone, WebKit, where the document is a little taller than the window and rests scrolled,
 *     realism/NrPaperBleed.tsx): `overlay`, and then Safari scrolls the document to show the field, by as much as the
 *     field lay under the keyboard when it took the focus. The visual viewport reports no scroll of its own. With the
 *     chat's layer in the document, its sheet went up with the document, off the screen, and the reader saw the book's
 *     text over the keyboard and not what they typed (Anders's iPhone, 31 Dec 2026, an own PDF's Chat).
 * and the check asserts, with the keyboard up and again after typing a line:
 *   K1  the focused field lies fully inside the visual viewport (above the keyboard) and is the topmost element at its
 *       centre (nothing covers it);
 *   K6  under the sheet, where Safari's bar and the keyboard stand, there is only the sheet's own paper, no strip of the
 *       book's page (Anders, 25 Dec 2026), read from the screen's pixels;
 *   K2  the sheet's top is inside the visual viewport (its content readable above the field);
 *   K3  the page behind is not laid out again: the reader's shell keeps its height and the first word on the page and
 *       the chapter's page count are those before the focus (so no single highlighted word, and the place is kept);
 * and once the field lets go and the keyboard goes:
 *   K4  the sheet stands on the window's foot again, not on the keyboard's line, and the place is still the same.
 *   K5  one touch sends exactly one question, even when blur immediately dismisses the keyboard.
 * and before the field is touched, on a card with an answer (Explain, Define):
 *   K7  the answer is read whole: at the foot of the sheet's scroll its last line stands over nothing, the field's cover
 *       included (Anders's iPhone, 31 Dec 2026: a Define card's second line was cut through and would not scroll).
 *
 * Library book (Moby-Dick) with every field; a reader's own PDF read as Tinct text (signed in, Add a book's store
 * filled here) with Define and Chat, since own books get the same sheets (CLAUDE.md).
 *
 * A real software keyboard cannot be raised here: the stand-ins prove that the sheet follows the figures iOS and Android
 * report (visualViewport, the window's height) and that the shell holds. iPhone 15 emulation, WebKit and Chromium, touch.
 *
 * Built dist, every /api/ and every other host stubbed (the AI route answers a canned stream).
 * Run: npm run build && node scripts/check-new-reader-phone-keyboard.mjs [--out dir] [--engines webkit,chromium] [--fields chat,define]
 */
import { chromium, webkit, devices } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const OUT = option('--out', null)
const ENGINES = option('--engines', 'webkit,chromium').split(',')
/** `--fields chat,define`: only the fields whose names hold one of these (case ignored); every field by default. */
const ONLY = option('--fields', '').toLowerCase().split(',').filter(Boolean)
if (OUT) fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-phone-keyboard: ${error.message}`); process.exit(2) })
let failed = 0
let passed = 0
const ok = (label, pass, detail) => { if (pass) passed++; else failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }
const KEYBOARD = 336
/** Safari scrolls to the focused field once its keyboard is up: later than the reader's last measure of the new height
 *  (labChrome bindLabVisualViewportHeight settles at 1200 ms), so nothing the reader does on that schedule undoes it. */
const SAFARI_REVEAL_MS = 1600
const sse = text => `data: ${JSON.stringify({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })}\n\n`
const ANSWER = 'The phrase names the sea as an enemy that never rests, cold and patient, waiting for anyone who goes out on it. '.repeat(4)

/** K7: the card's answer at the foot of its scroll, and whether anything (the field and its cover) lies over its last line. */
async function answerWhole(page, selector) {
  const at = await page.evaluate(selector => {
    const card = document.querySelector(selector)
    const answer = card && [...card.querySelectorAll('[data-testid="nr-card-answer"]')].pop()
    if (!answer) return null
    for (const node of [card, ...card.querySelectorAll('*')]) if (/(auto|scroll)/.test(getComputedStyle(node).overflowY)) node.scrollTop = node.scrollHeight
    const rects = []
    for (const walker = document.createTreeWalker(answer, NodeFilter.SHOW_TEXT); walker.nextNode();) {
      const range = document.createRange(); range.selectNodeContents(walker.currentNode)
      rects.push(...[...range.getClientRects()].filter(r => r.width > 1 && r.height > 1))
    }
    if (!rects.length) return null
    const foot = Math.max(...rects.map(r => r.bottom))
    const line = rects.filter(r => r.bottom > foot - 2)
    const top = Math.min(...line.map(r => r.top)), box = answer.getBoundingClientRect(), sheet = card.getBoundingClientRect()
    const head = card.querySelector('.nr-card-head')?.getBoundingClientRect().bottom ?? sheet.top
    return { x: Math.max(0, Math.floor(box.left)), y: Math.max(0, Math.floor(top) - 1), width: Math.ceil(box.width), height: Math.ceil(foot - top) + 2,
      inSheet: top >= head - 1 && foot <= sheet.bottom + 1, lines: rects.length, text: answer.textContent.trim().slice(-40) }
  }, selector)
  if (!at) return { whole: false, reason: 'no answer' }
  const clip = { x: at.x, y: at.y, width: at.width, height: at.height }
  await page.waitForTimeout(300)
  const shown = await page.screenshot({ clip })
  await page.evaluate(selector => document.querySelector(selector)?.querySelectorAll('.nr-ask').forEach(field => { field.style.visibility = 'hidden' }), selector)
  const bare = await page.screenshot({ clip })
  await page.evaluate(selector => document.querySelector(selector)?.querySelectorAll('.nr-ask').forEach(field => { field.style.visibility = '' }), selector)
  return { whole: at.inSheet && shown.equals(bare), covered: !shown.equals(bare), ...at }
}

/** The colours on the screen under the sheet that stands on the keyboard, against the sheet's own. */
async function underSheet(page) {
  const at = await page.evaluate(() => { const box = document.querySelector('[data-nr-keyboard]').getBoundingClientRect(); return { top: box.bottom, height: innerHeight - box.bottom, width: innerWidth } })
  // From 1 px above its foot: the first row is the sheet's own paper.
  const png = await page.screenshot({ clip: { x: 0, y: at.top - 1, width: at.width, height: at.height + 1 } })
  return page.evaluate(async src => {
    const image = new Image(); image.src = src; await image.decode()
    const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height
    const ink = canvas.getContext('2d'); ink.drawImage(image, 0, 0)
    const data = ink.getImageData(0, 0, canvas.width, canvas.height).data
    let far = 0
    for (let i = 0; i < data.length; i += 4) if (Math.max(...[0, 1, 2].map(c => Math.abs(data[i + c] - data[2 * 4 + c]))) > 3) far++
    return { colours: far ? 2 : 1, same: far === 0, differing: far, height: canvas.height }
  }, `data:image/png;base64,${png.toString('base64')}`)
}

// A reader's own PDF made a Tinct text (as check-new-reader-own-title-line.mjs keeps one), read signed in.
const USER = '00000000-0000-4000-8000-0000000000c1'
const PERSON = { id: USER, aud: 'authenticated', email: 'qa-phone-keyboard@test.tinct.app', user_metadata: {} }
const SESSION_KEYS = ['sb-qa-auth-token']
for (const name of fs.readdirSync(path.join(DIST, 'assets'))) if (name.endsWith('.js')) for (const match of fs.readFileSync(path.join(DIST, 'assets', name), 'utf8').matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) SESSION_KEYS.push(`sb-${match[1]}-auth-token`)
const OWN_HEX = '5e7e0000a1b2c3d4e5f6c4b1'
const prose = (n, seed) => Array.from({ length: n }, (_, i) => ['Every', 'lamp', 'along', 'the', 'harbour', 'wall', 'was', 'burning', 'before', 'evening'][(i + seed) % 10]).join(' ') + '.'
const OWN_PDF = { format: 'tinct-user-edition-v1', source: 'pdf', converter: 10, title: 'Field Conjectures', author: 'Gale Example', language: 'en',
  chapters: ['The Lamp', 'The Shade', 'The Room'].map((title, i) => { const paragraphs = Array.from({ length: 10 }, (_, p) => prose(60 + p, i + p))
    return { number: i + 1, title, paragraphs, kinds: paragraphs.map(() => null), links: [], figures: [], pages: paragraphs.map((_, p) => 1 + i * 3 + Math.floor(p / 4)) } }) }

async function phone(engine, handoff = handoffAt('moby-dick', 3, 20, 0), own = false) {
  const browser = await (engine === 'webkit' ? webkit : chromium).launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] })
  const { defaultBrowserType: _ignored, ...device } = devices['iPhone 15']
  const context = await browser.newContext({ ...device, deviceScaleFactor: 3, serviceWorkers: 'block', ...(engine === 'chromium' ? { userAgent: undefined } : {}) })
  const questions = []
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin && /^\/api\/(?:lab-chat|chat)$/.test(url.pathname)) {
      if (route.request().method() === 'POST') questions.push(route.request().postData())
      return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: `${sse(ANSWER)}data: {"type":"message_stop"}\n\n` })
    }
    const kept = url.pathname === '/api/edition-patches' ? [] : url.pathname === '/api/user-books' ? { books: [] } : url.pathname === '/api/user-books/places' ? { places: {} } : /^\/api\/user-books\/(marks|cards)\//.test(url.pathname) ? { marks: [], cards: [], rev: 0 } : null
    if (url.origin === origin && url.pathname.startsWith('/api/')) return route.fulfill(kept ? { json: kept } : { status: 404, json: {} })
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname === '/auth/v1/user') return route.fulfill(own ? { json: PERSON } : { status: 401, json: {} })
      return route.fulfill({ json: url.pathname.startsWith('/rest/v1/') && !url.pathname.startsWith('/rest/v1/rpc/') ? [] : {} })
    }
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ handoff, own, revealMs }) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (!sessionStorage.getItem('qa:seeded')) {
      sessionStorage.setItem('qa:seeded', '1')
      localStorage.setItem('tinct:wipe-v1-done', '1')
      if (own) {
        const session = JSON.stringify({ access_token: 'qa-phone-keyboard', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: own.person })
        for (const key of own.keys) localStorage.setItem(key, session)
        localStorage.setItem(`tinct-addbook:edition:${own.hex}`, JSON.stringify('text'))
        localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'dark', seenOnce: { 'intro:device': true, [`intro:account:${own.person.id}`]: true } }))
      } else sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff))
    }
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
    // A visual viewport the check shrinks as the software keyboard does (window.__keyboard(px)). With `safari`, Safari
    // then scrolls the document to show the focused field, by as much as the field lay under the keyboard as it took
    // the focus, once its keyboard is up (SAFARI_REVEAL_MS: after the reader's own measures of the new height have run);
    // while the keyboard is up the document can scroll past its end by the keyboard's height.
    const real = window.visualViewport
    const fake = new EventTarget()
    let keyboard = 0
    for (const key of ['width', 'offsetLeft', 'offsetTop', 'pageLeft', 'pageTop', 'scale']) Object.defineProperty(fake, key, { get: () => real ? real[key] : 0 })
    Object.defineProperty(fake, 'height', { get: () => (real ? real.height : innerHeight) - keyboard })
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake })
    real?.addEventListener('resize', () => fake.dispatchEvent(new Event('resize')))
    window.__keyboard = (px, safari = false) => {
      const field = document.activeElement?.getBoundingClientRect()
      keyboard = px
      fake.dispatchEvent(new Event('resize'))
      document.documentElement.style.paddingBottom = px && safari ? `${px}px` : ''
      clearTimeout(window.__reveal)
      if (px && safari && field) window.__reveal = setTimeout(() => window.scrollBy(0, Math.max(0, Math.ceil(field.bottom + 12 - (innerHeight - px)))), revealMs)
    }
  }, { handoff, own: own ? { hex: OWN_HEX, keys: SESSION_KEYS, person: PERSON } : null, revealMs: SAFARI_REVEAL_MS })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => { if (!/^ResizeObserver loop/.test(error.message)) errors.push(error.message) })
  if (own) {
    await page.goto(`${origin}/privacy.html`)
    await page.evaluate(async ({ edition, hex, user }) => {
      const db = await new Promise((resolve, reject) => { const request = indexedDB.open('tinct-addbook', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'key' }); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
      await new Promise((resolve, reject) => { const tx = db.transaction('books', 'readwrite')
        tx.objectStore('books').put({ key: `pdf:${hex}`, kind: 'pdf', owner: user, cloudId: `${hex}0000c4b1`, name: 'field.pdf', title: edition.title, author: edition.author, pages: 9, edition, layout: { default: 'text' }, scan: { v: 1, pages: 9, textPages: 9, layout: { default: 'text' } } })
        tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
      db.close()
    }, { edition: OWN_PDF, hex: OWN_HEX, user: USER })
  }
  await page.goto(`${origin}/reader?${own ? `userBook=${OWN_HEX}&` : ''}layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  return { browser, context, page, errors, questions, view: device.viewport }
}

/** What the page behind shows: the shell's height, its first word on the page and the chapter's page count. */
const placeOf = page => page.evaluate(() => {
  const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => { const r = word.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight })
  const first = words[0]
  const foot = /page \d+ of (\d+)/.exec(document.querySelector('.nr-foot .nr-progress')?.getAttribute('aria-label') ?? '')
  return { shell: document.querySelector('.lab')?.style.getPropertyValue('--lab-vvh') || null, first: first ? `${first.dataset.paragraphIndex}:${first.dataset.wordIndex}` : null, words: words.length, of: foot ? Number(foot[1]) : null }
})

/** The focused field and its sheet against the visual viewport. */
const fieldState = (page, sheetSelector) => page.evaluate(selector => {
  const field = document.activeElement
  const vv = window.visualViewport
  const top = vv.offsetTop, bottom = vv.offsetTop + vv.height
  const box = field?.getBoundingClientRect()
  const sheet = field?.closest(selector) ?? document.querySelector(selector)
  const sheetBox = sheet?.getBoundingClientRect()
  const hit = box ? document.elementFromPoint(box.left + Math.min(40, box.width / 2), box.top + box.height / 2) : null
  return {
    tag: field?.tagName, editable: !!field && (field.tagName === 'TEXTAREA' || field.tagName === 'INPUT' || field.isContentEditable),
    field: box && { top: Math.round(box.top), bottom: Math.round(box.bottom) }, view: { top: Math.round(top), bottom: Math.round(bottom) },
    inside: !!box && box.height > 0 && box.top >= top - 1 && box.bottom <= bottom + 1,
    uncovered: !!hit && (hit === field || field.contains(hit) || hit.contains(field)),
    sheet: sheetBox && { top: Math.round(sheetBox.top), bottom: Math.round(sheetBox.bottom) }, sheetInside: !!sheetBox && sheetBox.top >= top - 1,
    keyboardAttr: !!sheet?.hasAttribute('data-nr-keyboard'), inner: innerHeight,
  }
}, sheetSelector)

async function select(page, count) {
  await page.evaluate(count => {
    const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(w => { const r = w.getBoundingClientRect(); return r.width && r.top > 160 && r.bottom < innerHeight - 160 && /^[A-Za-z]{4,}$/.test(w.textContent.trim()) })
    const from = words[6], to = words[6 + count - 1]
    const range = document.createRange(); range.setStart(from, 0); range.setEnd(to, to.childNodes.length)
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range)
    to.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
  }, count)
  await page.waitForSelector('[data-testid="nr-selection-bar"]', { timeout: 10000 })
  await page.waitForTimeout(500)
}

const CARD = '[data-testid="nr-card"]'
const FIELDS = [
  { name: 'the card\'s follow-up (Explain)', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`, answer: true,
    send: `${CARD} [data-button="send"]`,
    open: async page => { await select(page, 3); await page.click('[data-testid="nr-selection-explain"]'); await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(2500) } },
  { name: 'Ask', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`,
    open: async page => { await select(page, 3); await page.click('[data-testid="nr-selection-ask"]'); await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(1200) } },
  { name: 'Define\'s field', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`, answer: true, own: true,
    open: async page => {
      await select(page, 1); await page.click('[data-testid="nr-selection-more"]')
      await page.locator('[data-testid="nr-more-row"][data-row="define"]').click({ timeout: 10000 })
      await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(2500)
    } },
  { name: 'the note editor', sheet: CARD, field: `${CARD} [data-testid="nr-card-input"]`,
    open: async page => { await select(page, 3); await page.click('[data-testid="nr-selection-note"]'); await page.waitForSelector(CARD, { timeout: 10000 }); await page.waitForTimeout(1000) } },
  { name: 'Chat', sheet: '[data-testid="nr-chat"]', field: '[data-testid="nr-chat-input"]', own: true,
    send: '[data-testid="nr-chat-send"]',
    open: async page => { await page.getByTestId('nr-header-t').tap(); await page.waitForSelector('[data-testid="nr-menu-row"]'); await page.locator('[data-row="chat"]').tap(); await page.waitForSelector('[data-testid="nr-chat-input"]', { timeout: 10000 }); await page.waitForTimeout(1000) } },
  { name: 'AI settings\' instructions', sheet: '[data-testid="nr-panel"]', field: '[data-testid="nr-panel"][data-panel="ai-settings"] textarea.is-instructions',
    open: async page => { await page.getByTestId('nr-header-t').tap(); await page.waitForSelector('[data-testid="nr-menu-row"]'); await page.locator('[data-row="ai-settings"]').tap(); await page.waitForSelector('[data-testid="nr-panel"][data-panel="ai-settings"]', { timeout: 10000 }); await page.waitForTimeout(800) } },
]

for (const engine of ENGINES) for (const book of ['library', 'own']) {
  // The macOS job covers the long saved chapter in WebKit. WebKitGTK also exercises
  // all six fields, from the reported iPhone passage, with the same readiness gate.
  const peter = engine === 'webkit' && args.includes('--webkit-peter') && book === 'library'
  const own = book === 'own'
  const session = await phone(engine, peter ? handoffAt('bible', 1154, 2, 116, 'kjv-en') : undefined, own)
  const { page, view } = session
  // Safari's own scroll needs Safari's document: the paper behind its bars, on by itself in WebKit's iPhone profile.
  const bleed = await page.evaluate(() => document.documentElement.hasAttribute('data-nr-bleed'))
  if (engine === 'webkit') ok(`${engine} ${book}: the document is Safari's, a little taller than the window (the paper behind its bars)`, bleed)
  for (const mode of engine === 'chromium' ? ['overlay', 'resize'] : ['overlay', 'safari']) {
    for (const spec of FIELDS.filter(field => (!own || field.own) && (!ONLY.length || ONLY.some(part => field.name.toLowerCase().includes(part))))) {
      const label = `${engine}${own ? ' own PDF' : ''} ${mode}: ${spec.name}`
      try {
        const before = await placeOf(page)
        await spec.open(page)
        if (spec.answer && mode !== 'resize') {
          const read = await answerWhole(page, spec.sheet)
          ok(`${label}: K7 the answer is read whole, nothing over its last line at the foot of its scroll`, read.whole, read)
          if (OUT && engine === 'webkit' && mode === 'overlay') await page.screenshot({ path: path.join(OUT, `${own ? 'own-' : ''}${spec.name.replace(/[^a-z]+/gi, '-').toLowerCase()}-answer.png`) })
        }
        await page.locator(spec.field).first().tap()
        await page.waitForTimeout(300)
        if (mode !== 'resize') await page.evaluate(([px, safari]) => window.__keyboard(px, safari), [KEYBOARD, mode === 'safari'])
        else await page.setViewportSize({ width: view.width, height: view.height - KEYBOARD })
        await page.waitForTimeout(mode === 'safari' ? SAFARI_REVEAL_MS + 900 : 900)
        const up = await fieldState(page, spec.sheet)
        const during = await placeOf(page)
        ok(`${label}: the focused field is a text field`, up.editable, up)
        ok(`${label}: K1 with the keyboard up the field lies above it, in the visual viewport, and nothing covers it`, up.inside && up.uncovered, up)
        ok(`${label}: K2 the sheet's top is in view above the field`, up.sheetInside, up)
        ok(`${label}: K3 the page behind is not laid out again (shell height, first word, page count kept)`, during.shell === before.shell && during.first === before.first && during.of === before.of, { before, during })
        if (mode !== 'resize') {
          const strip = await underSheet(page)
          ok(`${label}: K6 only the sheet's paper under it, down to the window's foot`, strip.colours === 1 && strip.same, strip)
        }
        if (OUT && engine === 'webkit') await page.screenshot({ path: path.join(OUT, `${own ? 'own-' : ''}${mode === 'safari' ? 'safari-' : ''}${spec.name.replace(/[^a-z]+/gi, '-').toLowerCase()}-keyboard.png`) })
        const question = 'What does he mean by this, and why does he say it here?'
        await page.keyboard.type(question)
        await page.waitForTimeout(500)
        const typed = await fieldState(page, spec.sheet)
        ok(`${label}: K1 after typing a line the field is still above the keyboard`, typed.inside && typed.uncovered, typed)
        await page.evaluate(() => document.activeElement?.blur())
        if (mode !== 'resize') await page.evaluate(() => window.__keyboard(0))
        else await page.setViewportSize(view)
        await page.waitForTimeout(1400)
        const down = await page.evaluate(selector => { const sheet = document.querySelector(selector); const box = sheet?.getBoundingClientRect(); return box ? { bottom: Math.round(box.bottom), inner: innerHeight, attr: sheet.hasAttribute('data-nr-keyboard'), sheets: document.querySelectorAll(selector).length, scrollY: Math.round(scrollY), kind: sheet.dataset.kind ?? null, height: Math.round(box.height) } : null }, spec.sheet)
        const after = await placeOf(page)
        ok(`${label}: K4 the keyboard gone, the sheet stands on the window's foot again`, !!down && Math.abs(down.bottom - down.inner) <= 2 && !down.attr, down)
        ok(`${label}: K4 and the place is the same`, after.first === before.first && after.of === before.of, { before, after })
        if (OUT && engine === 'webkit' && spec === FIELDS[0]) await page.screenshot({ path: path.join(OUT, `${spec.name.replace(/[^a-z]+/gi, '-').toLowerCase()}-after.png`) })
        if (spec.send && mode === 'overlay') {
          // Reopen the keyboard with the draft intact. WebKit synthesizes a mousedown
          // after touchend. If it blurs the field, Send moves away before the click.
          const field = page.locator(spec.field).first()
          await field.tap()
          await field.evaluate((input, height) => {
            window.__keyboard(height)
            input.addEventListener('blur', () => window.__keyboard(0), { once: true })
          }, KEYBOARD)
          await page.waitForTimeout(500)
          const count = session.questions.length
          await page.locator(spec.send).tap({ timeout: 5000 })
          await page.waitForTimeout(700)
          const sent = session.questions.slice(count)
          ok(`${label}: K5 one tap sends the typed question once`,
            sent.length === 1 && sent[0]?.includes(question) && await field.inputValue() === '', { count: sent.length })
          await page.evaluate(() => window.__keyboard(0))
        }
      } catch (error) {
        // With the wait that ran out (the selection's bar, or the card): on 30-31 Dec 2026 the macOS runner timed out three
        // times on the first field's 10 s wait, and the first line alone could not say which of them it was.
        ok(`${label}: reached`, false, error.message.split('\n').filter(line => !/^\s*$/.test(line)).slice(0, 3).join(' / '))
      }
      // Close whatever is open (Escape closes every card, panel and Chat) and let the page settle.
      await page.evaluate(() => document.activeElement?.blur())
      await page.keyboard.press('Escape'); await page.waitForTimeout(500)
      await page.keyboard.press('Escape'); await page.waitForTimeout(900)
    }
  }
  ok(`${engine} ${book}: no page error`, session.errors.length === 0, session.errors)
  await session.browser.close()
}

// 1 Peter 3:15. Check the actual text above the raised card, not only the shell dimensions.
for (const engine of ENGINES) {
  const { browser, page } = await phone(engine, handoffAt('bible', 1154, 2, 116, 'kjv-en'))
  try {
    const hope = page.locator('[data-testid="nr-text"] [data-testid="lab-word"]').filter({ hasText: /^\s*hope\s*$/i }).first()
    await hope.evaluate(word => {
      const range = document.createRange()
      range.selectNodeContents(word)
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      word.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
    }, undefined, { timeout: 10000 })
    await page.getByTestId('nr-selection-explain').click()
    await page.getByTestId('nr-card-input').first().tap()
    await page.evaluate(px => window.__keyboard(px), KEYBOARD)
    await page.waitForTimeout(1000)
    const shown = await page.evaluate(() => {
      const top = document.querySelector('[data-testid="nr-card"]').getBoundingClientRect().top
      return [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(word => {
        const r = word.getBoundingClientRect()
        return r.width && r.top >= 0 && r.bottom <= top && r.left >= 0 && r.right <= innerWidth && word.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      }).map(w => w.textContent.trim())
    })
    ok(`${engine}: 1 Peter 3 has running text above Explain with the keyboard up`, shown.length > 1 && shown.some(w => w !== 'hope'), shown)
    if (OUT) await page.screenshot({ path: path.join(OUT, `${engine}-hope.png`) })
  } finally { await browser.close() }
}

close()
console.log(`\n${passed}/${passed + failed} checks passed`)
process.exit(failed ? 1 : 0)
