#!/usr/bin/env node
/**
 * The place is never lost across the new reader's switch (docs/design/reader-redesign/build/TESTS.md § 3).
 * Slice S0 adds the cases that need no new surface:
 *   P13  Old and new reader share one place: open at paragraph 12 with the switch on, reload with newReader=0;
 *        then the reverse. Both open at paragraph 12, and no stored place record differs in shape.
 *   P14  Sign-out keeps the switch and clears reading data. The reader's sign-out path is clearLocalUserData()
 *        (src/services/storage.ts); src/services/storage.newReader.test.ts proves it, and RELEASE.md § 4 check R8
 *        proves it on production with a real test account. Here: the switch survives the reader's own reloads.
 * Slice S1 adds, with the switch on, in the three layouts it builds (the spread, the margin reader, the phone page):
 *   P1   two turns: every stored place is one tuple of this book, chapter 1 and a paragraph that exists
 *   P2   view changes keep the place: spread → margin → spread, 1440 → 1100 → 1440; phone upright → sideways → upright
 *   P3   appearance changes keep the place: theme and text size (smallest, largest) stored, then the reader reloaded
 *   P9   chapter advance and retreat: past the last page opens chapter 2 at its first word; back opens chapter 1's last page
 *   P11  a stored place beyond the chapter opens at a valid place
 *   P12  returning opens at the place on the first laid-out page
 * Slice S2 adds P5: opening and closing each panel (contents, reading now, edition, Aa, t) keeps data-place and
 * writes no place.
 * Built dist, every /api/ and every other host stubbed; headless, muted.
 */
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_PLACE_DIST || path.join(HERE, '..', 'dist'))
if (!fs.existsSync(path.join(DIST, 'app.html'))) { console.error(`check-new-reader-place: no ${DIST}/app.html; run npm run build`); process.exit(2) }

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  let pathname = decodeURIComponent(url.pathname)
  if (pathname.startsWith('/api/')) {
    const body = pathname === '/api/edition-patches' ? '[]' : '{}'
    res.writeHead(pathname === '/api/edition-patches' ? 200 : 404, { 'content-type': 'application/json' }); res.end(body); return
  }
  if (pathname === '/reader' || pathname === '/') pathname = '/app.html'
  const file = path.join(DIST, pathname)
  if (file.startsWith(DIST + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' }[path.extname(file)] || 'application/octet-stream'
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' })
    fs.createReadStream(file).pipe(res)
    return
  }
  if (!path.extname(pathname)) { res.writeHead(200, { 'content-type': 'text/html' }); fs.createReadStream(path.join(DIST, 'app.html')).pipe(res); return }
  res.writeHead(404); res.end()
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
const results = []
const ok = (label, pass, detail) => { results.push(pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

async function openContext(phone, place = { paragraphIndex: 12, wordIndex: 0 }, stored = null) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block' })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
    return route.fulfill({ status: 404, body: '' })
  })
  await context.addInitScript(({ place, stored }) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    if (stored && !sessionStorage.getItem('qa:stored-set')) {
      localStorage.setItem('tinct-lab-position', JSON.stringify(stored))
      sessionStorage.setItem('qa:stored-set', '1')
    }
    if (!stored && !sessionStorage.getItem('qa:handoff-set')) {
      sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'moby-dick', primaryEditionKey: 'original-en', savedPlace: { bookId: 'moby-dick', chapterNumber: 1, paragraphIndex: place.paragraphIndex, wordIndex: place.wordIndex, page: 0 } }))
      sessionStorage.setItem('qa:handoff-set', '1')
    }
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
    HTMLMediaElement.prototype.play = async function () { this.muted = true }
  }, { place, stored })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  return { context, page, errors }
}

const ready = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 45000 })
const read = page => page.evaluate(() => {
  const root = document.querySelector('[data-testid="lab-root"]')
  let record = null
  try { record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null') } catch { record = null }
  const place = record && record.books ? record.books['moby-dick'] : null
  return {
    newReader: document.documentElement.getAttribute('data-new-reader'),
    chapter: root?.dataset.chapter ?? null,
    place: root?.dataset.place ?? null,
    stored: place ? { chapterNumber: place.chapterNumber, paragraphIndex: place.paragraphIndex, keys: Object.keys(place).sort() } : null,
    switchValue: localStorage.getItem('tinct:new-reader'),
  }
})
const paragraphOf = got => got.place ? Number(got.place.split(':')[0]) : null

for (const phone of [false, true]) {
  const name = phone ? 'phone' : 'desktop'
  for (const [first, second] of [['1', '0'], ['0', '1']]) {
    const { context, page, errors } = await openContext(phone)
    const base = `${origin}/reader?layout=${name}&sharedReader=1${phone ? '' : '&view=two-page'}`
    await page.goto(`${base}&newReader=${first}`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(2500)
    const before = await read(page)
    await page.goto(`${base}&newReader=${second}`, { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(1500)
    const after = await read(page)
    const label = `${name} P13: switch ${first === '1' ? 'on → off' : 'off → on'}`
    ok(`${label}: opened at paragraph 12`, paragraphOf(before) === 12 && before.chapter === '1', before)
    ok(`${label}: the place is saved there`, before.stored?.chapterNumber === 1 && before.stored?.paragraphIndex === 12, before.stored)
    ok(`${label}: the other reader opens at paragraph 12`, paragraphOf(after) === 12 && after.chapter === '1', after)
    ok(`${label}: the stored place keeps its shape`, JSON.stringify(before.stored?.keys) === JSON.stringify(after.stored?.keys), { before: before.stored?.keys, after: after.stored?.keys })
    ok(`${label}: the switch is what the address set`, before.newReader === (first === '1' ? '1' : null) && after.newReader === (second === '1' ? '1' : null) && after.switchValue === second, after)
    ok(`${label}: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// ---- Slice S1: P1, P2, P3, P9, P11, P12 with the switch on, in the spread, the margin reader and the phone page ----
const LAYOUTS = [
  { name: 'spread', phone: false, query: 'layout=desktop&view=two-page' },
  { name: 'margin', phone: false, query: 'layout=desktop&view=margin' },
  { name: 'phone', phone: true, query: 'layout=phone' },
]
const PARAGRAPHS_IN_CHAPTER_1 = 15
const address = layout => `${origin}/reader?${layout.query}&sharedReader=1&newReader=1`
// The page's place is the first word on it; a paged layout may begin with the end of paragraph 11.
const near = (got, paragraph) => { const at = paragraphOf(got); return at !== null && Math.abs(at - paragraph) <= 1 && got.chapter === '1' }
async function turn(page, layout, forward = true) {
  if (layout.name === 'margin') { await page.mouse.move(600, 450); await page.mouse.wheel(0, forward ? 700 : -700) }
  else await page.keyboard.press(forward ? 'ArrowRight' : 'ArrowLeft')
  await page.waitForTimeout(900)
}
const storedTuple = page => page.evaluate(() => {
  try { return JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.['moby-dick'] ?? null } catch { return null }
})
async function opened(layout, place, stored) {
  const opening = await openContext(layout.phone, place, stored)
  await opening.page.goto(address(layout), { waitUntil: 'domcontentloaded' })
  await ready(opening.page)
  await opening.page.waitForTimeout(1500)
  return opening
}

for (const layout of LAYOUTS) {
  // P12 and P1
  {
    const { context, page, errors } = await opened(layout)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await ready(page)
    const first = await read(page)
    ok(`${layout.name} P12: the first laid-out page after a reload holds paragraph 12`, near(first, 12), first)
    await page.waitForTimeout(1000)
    const tuples = []
    for (let i = 0; i < 2; i++) { await turn(page, layout); tuples.push(await storedTuple(page)) }
    // Paragraph 12 stands near the end of chapter 1: two turns may carry the reader into chapter 2.
    ok(`${layout.name} P1: every stored place after two turns is one tuple of this book, a chapter and its paragraph`,
      tuples.every(t => t && t.bookId === 'moby-dick' && ((t.chapterNumber === 1 && t.paragraphIndex >= 11 && t.paragraphIndex < PARAGRAPHS_IN_CHAPTER_1) || (t.chapterNumber === 2 && t.paragraphIndex <= 3))),
      tuples.map(t => t && [t.bookId, t.chapterNumber, t.paragraphIndex]))
    ok(`${layout.name} P1, P12: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // P2
  {
    const { context, page, errors } = await opened(layout)
    const seen = []
    if (layout.phone) {
      await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(2500); seen.push(await read(page))
      await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(2500); seen.push(await read(page))
    } else {
      const other = LAYOUTS.find(l => !l.phone && l !== layout)
      await page.goto(address(other), { waitUntil: 'domcontentloaded' }); await ready(page); await page.waitForTimeout(1500); seen.push(await read(page))
      await page.goto(address(layout), { waitUntil: 'domcontentloaded' }); await ready(page); await page.waitForTimeout(1500); seen.push(await read(page))
      await page.setViewportSize({ width: 1100, height: 900 }); await page.waitForTimeout(2500); seen.push(await read(page))
      await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(2500); seen.push(await read(page))
    }
    ok(`${layout.name} P2: every view change keeps paragraph 12`, seen.every(got => near(got, 12)), seen.map(got => [got.chapter, got.place]))
    ok(`${layout.name} P2: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // P3
  {
    const { context, page, errors } = await opened(layout)
    const seen = []
    const changes = [{ theme: 'dark' }, { theme: 'light', paper: 'white' }, { fontSize: 0.8, fontSizeExplicit: true }, { fontSize: 2.2, fontSizeExplicit: true }, { theme: 'book', fontSize: 1, fontSizeExplicit: false }]
    for (const change of changes) {
      await page.evaluate(next => {
        const prefs = { ...(JSON.parse(localStorage.getItem('tinct-lab-prefs') || '{}')), ...next }
        localStorage.setItem('tinct-lab-prefs', JSON.stringify(prefs))
      }, change)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await ready(page)
      await page.waitForTimeout(1500)
      seen.push({ change, got: await read(page), stored: await storedTuple(page) })
    }
    ok(`${layout.name} P3: theme and text size keep paragraph 12`, seen.every(entry => near(entry.got, 12)), seen.map(entry => [entry.change, entry.got.place]))
    ok(`${layout.name} P3: no write to an earlier chapter`, seen.every(entry => !entry.stored || entry.stored.chapterNumber === 1), seen.map(entry => entry.stored?.chapterNumber))
    ok(`${layout.name} P3: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // P9, in the paged layouts (the margin reader scrolls on into the next chapter's sheet)
  if (layout.name !== 'margin') {
    const { context, page, errors } = await opened(layout, { paragraphIndex: 14, wordIndex: 60 })
    let got = await read(page)
    for (let i = 0; i < 3 && got.chapter === '1'; i++) { await turn(page, layout); await page.waitForTimeout(1500); got = await read(page) }
    // On the spread chapter 2's opening already faced chapter 1's last page, so its first unread word is on its next page.
    ok(`${layout.name} P9: past the last page, chapter 2 opens at its first unread word`, got.chapter === '2' && (layout.name === 'spread' ? paragraphOf(got) <= 2 : got.place === '0:0'), got)
    await turn(page, layout, false)
    await page.waitForTimeout(2000)
    got = await read(page)
    ok(`${layout.name} P9: back, chapter 1 opens at its last page`, got.chapter === '1' && paragraphOf(got) >= 13, got)
    ok(`${layout.name} P9: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // P11
  {
    const stored = { books: { 'moby-dick': { bookId: 'moby-dick', headerBook: 'Moby Dick', chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 999, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'original-en', readerMode: 'read', updatedAt: Date.now() - 60000, deviceId: 'qa-device' } } }
    const { context, page, errors } = await opened(layout, undefined, stored)
    await page.waitForTimeout(1000)
    const got = await read(page)
    const tuple = await storedTuple(page)
    ok(`${layout.name} P11: a place beyond the chapter opens at a valid place`, paragraphOf(got) !== null && paragraphOf(got) < PARAGRAPHS_IN_CHAPTER_1, got)
    // Production (position code, unchanged under the switch: CLAUDE.md "Reading-position invariants") keeps the stored
    // record until the reader's next write; the new reader must do exactly what the old one does with it.
    const old = await openContext(layout.phone, undefined, stored)
    await old.page.goto(address(layout).replace('newReader=1', 'newReader=0'), { waitUntil: 'domcontentloaded' })
    await ready(old.page)
    await old.page.waitForTimeout(2500)
    const oldTuple = await storedTuple(old.page)
    await old.context.close()
    ok(`${layout.name} P11: the stored record is treated as the old reader treats it`, JSON.stringify(tuple?.paragraphIndex) === JSON.stringify(oldTuple?.paragraphIndex), { new: tuple?.paragraphIndex, old: oldTuple?.paragraphIndex })
    await turn(page, layout)
    await page.waitForTimeout(1000)
    const written = await storedTuple(page)
    ok(`${layout.name} P11: after a turn the stored place is valid or gone`, !written || (written.paragraphIndex < 40 && written.chapterNumber >= 1), written)
    ok(`${layout.name} P11: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

// ---- Slice S2: P5, opening and closing each panel does not move the page ----
// Every panel under the bar (contents, reading now, edition, Aa, the t menu; the phone's contents, t menu and reading
// now card), opened from its control and closed with Escape: data-place is identical before and after, and opening
// and closing wrote no place (tinct-lab-position is not written at all while the panels open and close).
const P5_PANELS = {
  desktop: ['nr-header-chapter', 'nr-header-title', 'nr-header-edition', 'nr-header-aa', 'nr-header-t'],
  phone: ['nr-header-chapter', 'nr-header-title', 'nr-header-t'],
}
for (const layout of LAYOUTS) {
  const { context, page, errors } = await opened(layout)
  await page.evaluate(() => {
    const native = Storage.prototype.setItem
    window.__qaPlaceWrites = 0
    Storage.prototype.setItem = function (key, value) {
      if (this === window.localStorage && key === 'tinct-lab-position') window.__qaPlaceWrites += 1
      return native.call(this, key, value)
    }
  })
  await page.waitForTimeout(1500)
  const before = await read(page)
  await page.evaluate(() => { window.__qaPlaceWrites = 0 })
  const missed = []
  for (const control of P5_PANELS[layout.phone ? 'phone' : 'desktop']) {
    const button = page.locator(`[data-testid="${control}"]`).first()
    let shown = false
    for (let i = 0; i < 2 && !shown; i++) {
      if (await button.isVisible().catch(() => false)) await button.click()
      else await page.mouse.click(195, 420)
      await page.waitForTimeout(900)
      shown = await page.locator('[data-testid="nr-panel"]').count() > 0
    }
    if (!shown) { missed.push(control); continue }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(700)
    if (await page.locator('[data-testid="nr-panel"]').count() > 0) missed.push(`${control} (did not close)`)
  }
  await page.waitForTimeout(1000)
  const after = await read(page)
  const writes = await page.evaluate(() => window.__qaPlaceWrites)
  ok(`${layout.name} P5: every panel opened and closed`, missed.length === 0, missed)
  ok(`${layout.name} P5: data-place is identical before and after the panels`, before.place === after.place && before.chapter === after.chapter, { before: before.place, after: after.place })
  ok(`${layout.name} P5: opening and closing the panels wrote no place`, writes === 0, { writes })
  ok(`${layout.name} P5: no page error`, errors.length === 0, errors)
  await context.close()
}

// ---- Slice S4: an AI card or panel opened and closed keeps the place (prep-s4.md § 3; TESTS.md § 3) ----
// Every /api/ answers 404 here, so the cards show their failure line: what is tested is the place, not the answer.
for (const layout of LAYOUTS) {
  // The primer card at the chapter's head, opened and closed (Escape).
  {
    const { context, page, errors } = await opened(layout, { paragraphIndex: 0, wordIndex: 0 })
    await page.waitForTimeout(800)
    const before = await read(page)
    await page.locator('[data-testid="nr-primer-line-primer"]').first().click()
    const shown = await page.waitForSelector('[data-testid="nr-card"][data-kind="primer"]', { timeout: 15000 }).then(() => true, () => false)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(900)
    const after = await read(page)
    ok(`${layout.name} S4 primer card: it opened`, shown)
    ok(`${layout.name} S4 primer card: closed, the reader is where it was`, after.place === before.place && after.chapter === before.chapter, { before: before.place, after: after.place })
    ok(`${layout.name} S4 primer card: the stored place did not move`, JSON.stringify(after.stored) === JSON.stringify(before.stored), { before: before.stored, after: after.stored })
    ok(`${layout.name} S4 primer card: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // Catch me up from the t menu, opened and closed, at paragraph 12.
  {
    const { context, page, errors } = await opened(layout)
    await page.waitForTimeout(800)
    const before = await read(page)
    await page.locator('[data-testid="nr-header-t"]').first().click()
    await page.locator('[data-testid="nr-menu-row"][data-row="catch-me-up"]').first().click({ timeout: 15000 }).catch(() => {})
    const shown = await page.waitForSelector('[data-testid="nr-card"][data-kind="catch-up"]', { timeout: 15000 }).then(() => true, () => false)
    await page.locator('[data-testid="nr-card"][data-kind="catch-up"] [data-testid="nr-card-close"]').first().click().catch(() => {})
    await page.waitForTimeout(900)
    const after = await read(page)
    ok(`${layout.name} S4 catch me up: it opened`, shown)
    ok(`${layout.name} S4 catch me up: closed, the reader is where it was`, after.place === before.place && after.chapter === before.chapter, { before: before.place, after: after.place })
    ok(`${layout.name} S4 catch me up: the stored place did not move`, JSON.stringify(after.stored) === JSON.stringify(before.stored), { before: before.stored, after: after.stored })
    ok(`${layout.name} S4 catch me up: no page error`, errors.length === 0, errors)
    await context.close()
  }
  // Owner rulings 11 Dec 2026: an Explain card on a passage, opened, then closed as each layout closes it (a click
  // outside it on desktop; on the phone, whose sheet has no ×, Escape for the scrim and the swipe), keeps the place, and
  // the page does not move on screen while the card is up (the phone's sheet no longer lifts the page).
  {
    const { context, page, errors } = await opened(layout)
    await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(800)
    const before = await read(page)
    const firstWordTop = () => page.evaluate(() => {
      const word = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].find(el => { const r = el.getBoundingClientRect(); return r.width && r.top > 100 && r.bottom < innerHeight })
      return word ? `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}@${Math.round(word.getBoundingClientRect().top)}` : null
    })
    const shownBefore = await firstWordTop()
    const at = await page.evaluate(() => {
      const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.top > 140 && r.bottom < innerHeight - 160 })
      const a = words[4], b = words[8]
      if (!a || !b) return null
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
      return { x0: ra.left + 2, y0: (ra.top + ra.bottom) / 2, x1: rb.right - 2, y1: (rb.top + rb.bottom) / 2 }
    })
    if (layout.phone) {
      await page.evaluate(() => {
        const words = [...document.querySelectorAll('[data-testid="nr-text"] [data-testid="lab-word"]')].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.top > 140 && r.bottom < innerHeight - 160 })
        const range = document.createRange(); range.setStart(words[4], 0); range.setEnd(words[8], words[8].childNodes.length)
        getSelection().removeAllRanges(); getSelection().addRange(range)
        words[8].dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))
      })
    } else if (at) {
      await page.mouse.move(at.x0, at.y0); await page.mouse.down(); await page.mouse.move(at.x1, at.y1, { steps: 6 }); await page.mouse.up()
    }
    await page.waitForSelector('[data-testid="nr-selection-explain"]', { timeout: 8000 }).catch(() => {})
    await page.locator('[data-testid="nr-selection-explain"]').first().click({ timeout: 8000 }).catch(() => {})
    const shown = await page.waitForSelector('[data-testid="nr-card"][data-kind="explain"]', { timeout: 15000 }).then(() => true, () => false)
    await page.waitForTimeout(900)
    const shownOpen = await firstWordTop()
    const during = await read(page)
    if (layout.phone) await page.keyboard.press('Escape')
    else await page.mouse.click(at ? at.x0 : 700, layout.name === 'spread' ? 120 : 160)
    const closed = await page.waitForFunction(() => !document.querySelector('[data-testid="nr-card"][data-kind="explain"]'), null, { timeout: 5000 }).then(() => true, () => false)
    await page.waitForTimeout(900)
    const after = await read(page)
    ok(`${layout.name} 11 Dec explain card: it opened`, shown)
    ok(`${layout.name} 11 Dec explain card: the page does not move while it is up`, shownBefore === shownOpen, { before: shownBefore, open: shownOpen })
    ok(`${layout.name} 11 Dec explain card: ${layout.phone ? 'Escape' : 'a click outside it'} closes it`, closed)
    ok(`${layout.name} 11 Dec explain card: open and closed, the reader is where it was`, during.place === before.place && after.place === before.place && after.chapter === before.chapter, { before: before.place, during: during.place, after: after.place })
    ok(`${layout.name} 11 Dec explain card: the stored place did not move`, JSON.stringify(after.stored) === JSON.stringify(before.stored), { before: before.stored, after: after.stored })
    ok(`${layout.name} 11 Dec explain card: no page error`, errors.length === 0, errors)
    await context.close()
  }
}

await browser.close()
server.close()
const failed = results.filter(pass => !pass).length
console.log(`\n${results.length - failed} of ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
