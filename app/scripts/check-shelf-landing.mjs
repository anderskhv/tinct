// A just-finished book lands among Finished on My shelf (public/lab/library_2/shelf-landing.js; Anders, 29 Dec 2026).
//
// Loads the built library (dist/) in headless Chromium, signed out (this device's records) and signed in (a faked
// account: its Supabase rows and /api/lab-position answered here). The reader is "reading" Candide among two other
// books; the library is visited once (its device snapshot then holds Candide under Currently reading). Then Candide is
// finished as the reader records it (a completion record and a completed reading session), the reader's note is left
// as NrEndPage leaves it (src/lab/justFinished.ts), and the library is opened again. Asserted:
//  1. My shelf opens by itself; Candide is first drawn under Currently reading, then glides to the first place in
//     Finished with "Finished <day>" under it, within ~1.5 s; the other books close up; nothing errors.
//  2. The note is consumed: a reload opens the library as usual (no My shelf, no replay) and Candide is under Finished.
//  3. Reduced motion: no movement; My shelf opens with Candide first under Finished, dated and briefly marked.
//  4. A note for a book the records do not list as finished moves nothing: the book stays under Currently reading.
//  7. A note for a book finished long ago, never under Currently reading here (Pride and Prejudice): no glide from
//     Currently reading (it is never drawn there); it is marked in Finished with its day, and the note is consumed.
//  6. Every Finished card shows "Finished <day>" from the records' own finish time (Pride and Prejudice, 40 days ago),
//     and a book that is not finished shows none.
//  5. The library never writes a reading position.
//  8. In every animation frame (sampled with requestAnimationFrame from the first paint), the finished book's card, while
//     it can be seen, never overlaps a heading (My shelf, Currently reading, Finished) or another book's title, author
//     or date; when it moves, it starts only once the covers on screen are in; and the page never scrolls while the
//     moving book can be seen (Anders's recording, 30 Dec 2026: it crossed the Finished heading and Frankenstein's
//     title, and the page scrolled under it).
//  9. The same holds when My shelf is redrawn while the book is lifting and while it is out of sight between its two
//     places (the account's table or own books read again late): the redraw neither shows it half way nor loses it.
//
// Run after `npm run build` from app/: node scripts/check-shelf-landing.mjs
// SHELF_LANDING_ARTIFACTS=<dir> also writes frames (deviceScaleFactor 2, signed in) and a WebM (signed out, not slowed
// by screenshots) per viewport.
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { markInternal } from './lib/internalTraffic.cjs'

const DIST = path.resolve('dist')
const ARTIFACTS = process.env.SHELF_LANDING_ARTIFACTS || ''
const USER = '00000000-0000-4000-8000-00000000f1a1'
const DAY = 86400000
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' }
const VIEWPORTS = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } }

function serve() {
  const server = createServer(async (req, res) => {
    let pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname)
    if (['/', '/library', '/library/'].includes(pathname)) pathname = '/lab/library_2/index.html'
    if (pathname.endsWith('/')) pathname += 'index.html'
    const file = path.join(DIST, path.normalize(pathname))
    try {
      if (!file.startsWith(DIST + path.sep) || !(await fs.stat(file)).isFile()) throw new Error('missing')
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' })
      res.end(await fs.readFile(file))
    } catch { res.writeHead(404); res.end() }
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)))
}

async function supabaseHost() {
  for (const name of await fs.readdir(path.join(DIST, 'assets'))) {
    if (!name.endsWith('.js')) continue
    const match = (await fs.readFile(path.join(DIST, 'assets', name), 'utf8')).match(/https:\/\/([a-z0-9]+)\.supabase\.co/)
    if (match) return { host: `${match[1]}.supabase.co`, ref: match[1] }
  }
  throw new Error('The build names no Supabase project')
}

const place = (bookId, chapterNumber, updatedAt) => ({ bookId, headerBook: bookId, chapterNumber, sequentialChapter: chapterNumber, paragraphIndex: 3, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'original-en', updatedAt, deviceId: 'device-landing', rev: 1 })
const session = (bookId, owner, at, completed) => ({
  id: `s-${bookId}`, seq: completed ? 2 : 1, deviceId: 'device-landing', owner, state: completed ? 'completed' : 'progressed',
  anchor: { bookId, editionKey: 'original-en', chapterNumber: 5, chapterLabel: 'Chapter 5', page: 1, totalPages: 3, paragraphIndex: 3, wordIndex: 4,
    range: { startParagraphIndex: 0, startWordIndex: 0, startCharOffset: 0, endParagraphIndex: 3, endWordIndex: 4, endCharOffset: 20, firstWords: 'It was', lastWords: 'the end' } },
  startedAt: at - 3600000, lastActiveAt: at, endedAt: completed ? at : null, completedAt: completed ? at : null,
})

async function context(browser, origin, supabase, { signedIn, viewport, reduced, video }) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: 2, baseURL: origin, serviceWorkers: 'block', reducedMotion: reduced ? 'reduce' : 'no-preference', ...(video ? { recordVideo: { dir: video, size: viewport } } : {}) })
  const state = { positionPuts: 0, completed: {}, positions: null }
  await c.route(url => /^https?:$/.test(url.protocol) && url.origin !== origin && url.hostname !== supabase.host, route => route.abort())
  await c.route('**/*.mp4', route => route.abort())
  await c.route(`${origin}/api/**`, route => route.fulfill({ status: 204, body: '' }))
  await c.route(`${origin}/api/lab-position**`, route => {
    if (route.request().method() !== 'GET') { state.positionPuts++; return route.fulfill({ json: state.positions }) }
    return route.fulfill({ json: state.positions })
  })
  if (signedIn) {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url')
    const user = { id: USER, aud: 'authenticated', role: 'authenticated', email: 'reader@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-10-01T00:00:00Z' }
    const auth = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, exp, role: 'authenticated' })}.fixture`, refresh_token: 'fixture', token_type: 'bearer', expires_in: 3600, expires_at: exp, user }
    await c.addCookies([{ name: 'tinct_auth', value: '1', url: origin }])
    await c.addInitScript(({ key, auth }) => { try { localStorage.setItem(key, auth) } catch { /* private */ } }, { key: `sb-${supabase.ref}-auth-token`, auth: JSON.stringify(auth) })
    await c.route(`https://${supabase.host}/**`, route => {
      const url = new URL(route.request().url())
      if (url.pathname.startsWith('/auth/v1/user')) return route.fulfill({ json: user })
      if (url.pathname === '/rest/v1/rpc/commit_user_data') { const p = route.request().postDataJSON(); return route.fulfill({ json: [{ key: p.p_key, value: p.p_value, rev: 1, updated_at: new Date().toISOString(), applied: true, conflict: false }] }) }
      if (url.pathname === '/rest/v1/user_data' && (url.searchParams.get('or') || '').includes('book-completed')) {
        return route.fulfill({ json: Object.entries(state.completed).map(([id, at]) => ({ key: `book-completed:${id}`, value: { bookId: id, completedAt: at }, rev: 1 })) })
      }
      return route.fulfill({ json: [] })
    })
  }
  return { c, state, owner: signedIn ? USER : null }
}

/** The reader's records: Frankenstein, Candide and The Prince being read, Pride and Prejudice finished long ago. */
function seed(page, owner, now) {
  return page.evaluate(({ owner, now, DAY, places, sessions }) => {
    localStorage.setItem('tinct-lab-position', JSON.stringify({ books: places, finished: {}, hidden: {}, owner, deviceId: 'device-landing', lastSettledBookId: 'candide', lastSettledAt: now - 600000, updatedAt: now - 600000 }))
    localStorage.setItem('tinct:book-completed:pride-and-prejudice', JSON.stringify({ bookId: 'pride-and-prejudice', completedAt: now - 40 * DAY }))
    localStorage.setItem('tinct:reading-memory', JSON.stringify({ v: 1, sessions, updatedAt: now - 600000 }))
  }, { owner, now, DAY, places: { candide: place('candide', 5, now - 600000), frankenstein: place('frankenstein', 3, now - 2 * DAY), 'the-prince': place('the-prince', 4, now - 5 * DAY) },
    sessions: Object.fromEntries([session('candide', owner, now - 600000, false), session('pride-and-prejudice', owner, now - 40 * DAY, true)].map(s => [s.id, s])) })
}
/** Candide finished as the reader records it, and the note the reader leaves on its way to the library. */
function finish(page, owner, now, { note = 'candide', record = true } = {}) {
  return page.evaluate(({ owner, now, finished, note, record }) => {
    if (record) {
      localStorage.setItem('tinct:book-completed:candide', JSON.stringify({ bookId: 'candide', completedAt: now }))
      const memory = JSON.parse(localStorage.getItem('tinct:reading-memory'))
      memory.sessions[finished.id] = finished; memory.updatedAt = now
      localStorage.setItem('tinct:reading-memory', JSON.stringify(memory))
    }
    sessionStorage.setItem('tinct:just-finished', JSON.stringify({ v: 1, bookId: note, at: now }))
  }, { owner, now, finished: session('candide', owner, now, true), note, record })
}

const ready = page => page.waitForFunction(() => window.__library2Reading && document.documentElement.classList.contains('library-ready'), null, { timeout: 60000 })
const group = (page, id) => page.evaluate(id => [...document.querySelectorAll('#collection-books > article.collection-card')].filter(n => (n.dataset.book || n.dataset.rowBook) === id).map(n => n.dataset.shelfGroup), id)
const finishedFirst = page => page.evaluate(() => { const cards = [...document.querySelectorAll('#collection-books > article.collection-card[data-shelf-group="finished"]')]; return cards[0]?.dataset.book || cards[0]?.dataset.rowBook || null })
const dayOf = (page, id) => page.evaluate(id => [...document.querySelectorAll('#collection-books > article.collection-card')].find(n => (n.dataset.book || n.dataset.rowBook) === id)?.querySelector('.finished-on')?.textContent || '', id)
const onMyShelf = page => page.evaluate(() => !document.getElementById('collection').hidden && document.getElementById('collection-title').textContent === 'My shelf')

async function scenario(browser, origin, supabase, { label, signedIn, viewport, reduced = false, frames = false, film = false, note, record, never = false, redraw = false }) {
  const video = film && ARTIFACTS ? await fs.mkdtemp(path.join(ARTIFACTS, `.video-${label}-`)) : null
  const { c, state, owner } = await context(browser, origin, supabase, { signedIn, viewport, reduced, video })
  const page = await c.newPage(), errors = [], born = Date.now()
  let filmFrom = 0
  page.on('pageerror', error => errors.push(error.message))
  // Every group a book's card is ever drawn in, from the first paint (the glide's first picture included).
  await page.addInitScript(() => {
    window.__shelfGroups = {}
    new MutationObserver(() => {
      for (const n of document.querySelectorAll('#collection-books > article.collection-card')) {
        const id = n.dataset.book || n.dataset.rowBook; if (!id) continue
        const seen = window.__shelfGroups[id] ||= []; if (!seen.includes(n.dataset.shelfGroup)) seen.push(n.dataset.shelfGroup)
      }
    }).observe(document, { subtree: true, childList: true })
  })
  // Every frame: where the finished book's card stands against the headings and the other cards' words (8).
  await page.addInitScript(book => {
    const frames = window.__landingFrames = { count: 0, overlaps: [], motionAt: null, coversPendingAtMotion: null, scrolledWhileSeen: [], lastScroll: null }
    const box = r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })
    const hit = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5
    const textBox = node => { const range = document.createRange(); range.selectNodeContents(node); return box(range.getBoundingClientRect()) }
    const sample = () => {
      requestAnimationFrame(sample)
      const section = document.getElementById('collection'), grid = document.getElementById('collection-books')
      if (!section || section.hidden || !grid || frames.count > 3000) return
      frames.count++
      const cards = [...grid.querySelectorAll(':scope > article.collection-card')]
      const mine = cards.filter(n => (n.dataset.book || n.dataset.rowBook) === book)
      const seen = mine.filter(n => parseFloat(getComputedStyle(n).opacity) > 0.02 && n.getClientRects().length)
      const moving = mine.some(n => n.getAnimations().length || parseFloat(getComputedStyle(n).opacity) < 0.99)
      if (moving && frames.motionAt == null) {
        frames.motionAt = performance.now()
        // A Tinct cover is a canvas the library paints once its picture is in (data-painted); an own book's, an image (a
        // broken one is in: it will never load).
        frames.coversPendingAtMotion = [...grid.querySelectorAll('article.collection-card :is(canvas.cover[data-book], img.cover)')].filter(cover => {
          const r = cover.getBoundingClientRect()
          return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && (cover.tagName === 'CANVAS' ? !cover.hasAttribute('data-painted') : !cover.complete)
        }).map(img => img.closest('article')?.dataset.book || img.closest('article')?.dataset.rowBook || '?')
      }
      if (frames.lastScroll != null && Math.abs(scrollY - frames.lastScroll) >= 1 && seen.length && frames.motionAt != null) frames.scrolledWhileSeen.push(Math.round(scrollY))
      frames.lastScroll = scrollY
      const words = [document.getElementById('collection-title'), ...grid.querySelectorAll(':scope > .my-books-head'),
        ...cards.filter(n => !mine.includes(n)).flatMap(n => [...n.querySelectorAll(':scope > h2, :scope > p')])]
        .filter(node => node && node.textContent.trim() && node.getClientRects().length)
      for (const card of seen) {
        const at = box(card.getBoundingClientRect())
        for (const node of words) if (hit(at, textBox(node)) && frames.overlaps.length < 20) frames.overlaps.push(`${card.dataset.shelfGroup}:${book} over "${node.textContent.trim().slice(0, 30)}"`)
      }
    }
    requestAnimationFrame(sample)
  }, note || 'candide')
  // (9) Two redraws of My shelf as the account's table, read again, would make them: one in the lift, one between places.
  if (redraw) await page.addInitScript(book => {
    window.__redraws = 0
    let armed = false
    const watch = () => {
      const card = [...document.querySelectorAll('#collection-books > article.collection-card')].find(n => (n.dataset.book || n.dataset.rowBook) === book)
      if (!armed && card?.getAnimations().length) {
        armed = true
        const again = () => { window.__redraws++; dispatchEvent(new CustomEvent('library2:reading', { detail: { ...window.__library2Reading, mode: 'returning', fresh: true } })) }
        setTimeout(again, 100); setTimeout(again, 520)
        return
      }
      if (!armed) requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }, note || 'candide')
  const now = Date.now()
  try {
    await page.goto('/robots.txt')
    await seed(page, owner, now)
    state.positions = JSON.parse(await page.evaluate(() => localStorage.getItem('tinct-lab-position')))
    // The visit before the last chapter: the desk's snapshot holds Candide being read.
    await page.goto('/library', { waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForFunction(() => (window.__library2Reading?.reading || []).some(b => b.bookId === 'candide'), null, { timeout: 30000 })
    await page.waitForTimeout(800)
    await page.goto('/robots.txt')
    await finish(page, owner, now, { note, record })
    if (record) state.completed.candide = now
    const started = Date.now()
    filmFrom = (started - born) / 1000
    await page.goto('/library', { waitUntil: 'domcontentloaded' })
    const shots = []
    if (frames) {
      // As often as the browser will hand over a frame, from the first paint of My shelf until it has settled.
      await page.waitForFunction(() => !document.getElementById('collection').hidden, null, { timeout: 60000 })
      const t0 = Date.now()
      while (Date.now() - t0 < 3000) shots.push({ data: await page.screenshot({ type: 'jpeg', quality: 85 }), at: Date.now() - t0 })
    }
    await ready(page)
    if (never) {
      // Marked where it is, among Finished; never drawn under Currently reading on the way.
      await page.locator('#collection-books > article.collection-card.just-finished[data-book="pride-and-prejudice"]').waitFor({ timeout: 15000 })
      if (ARTIFACTS) await page.screenshot({ path: path.join(ARTIFACTS, `${label}-marked.png`) })
    }
    if (reduced && record) {
      // Still: no glide, the book first under Finished and marked for a moment.
      await page.locator('#collection-books > article.collection-card.just-finished').waitFor({ timeout: 15000 })
      if (ARTIFACTS) await page.screenshot({ path: path.join(ARTIFACTS, `${label}-marked.png`) })
    }
    await page.waitForTimeout(2500)
    assert(await onMyShelf(page), `${label}: My shelf opens by itself`)
    if (record) {
      assert.deepEqual(await group(page, 'candide'), ['finished'], `${label}: Candide is under Finished only`)
      assert.equal(await finishedFirst(page), 'candide', `${label}: Candide is first under Finished`)
      const day = await page.evaluate(() => document.querySelector('#collection-books > article.collection-card[data-shelf-group="finished"] .finished-on')?.textContent || '')
      assert.match(day, /^Finished \d{1,2} [A-Z][a-z]+/, `${label}: the day it was finished shows under it`)
      assert.deepEqual(await group(page, 'frankenstein'), ['reading'], `${label}: the other books stay where they are`)
      assert.match(await dayOf(page, 'pride-and-prejudice'), /^Finished \d{1,2} [A-Z][a-z]+/, `${label}: every Finished book shows its day`)
    } else {
      assert.deepEqual(await group(page, 'candide'), ['reading'], `${label}: a note alone moves nothing`)
      assert.equal(await dayOf(page, 'candide'), '', `${label}: no date without a finish`)
      assert.match(await dayOf(page, 'pride-and-prejudice'), /^Finished \d{1,2} [A-Z][a-z]+/, `${label}: the books finished before show their day`)
    }
    if (never) assert.deepEqual(await page.evaluate(() => window.__shelfGroups['pride-and-prejudice']), ['finished'], `${label}: a book finished long ago never shows as being read`)
    const sampled = await page.evaluate(() => window.__landingFrames)
    assert(sampled.count > 10, `${label}: frames were sampled (${sampled.count})`)
    assert.deepEqual(sampled.overlaps, [], `${label}: the finished book never lies over a heading or another book's words`)
    if (record && !reduced) {
      assert(sampled.motionAt != null, `${label}: the finished book lifts and lands`)
      assert.deepEqual(sampled.coversPendingAtMotion, [], `${label}: nothing moves before the covers on screen are in`)
      assert.deepEqual(sampled.scrolledWhileSeen, [], `${label}: the page never scrolls while the moving book can be seen`)
    }
    if (redraw) assert.equal(await page.evaluate(() => window.__redraws), 2, `${label}: My shelf was redrawn twice during the landing`)
    assert.equal(await page.evaluate(() => sessionStorage.getItem('tinct:just-finished')), null, `${label}: the note is consumed`)
    if (ARTIFACTS && !frames) await page.screenshot({ path: path.join(ARTIFACTS, `${label}-settled.png`) })
    // Plays once: a reload is an ordinary visit, the data as it is.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await ready(page)
    await page.waitForTimeout(1500)
    assert(!(await onMyShelf(page)), `${label}: a reload opens the library as usual`)
    assert.equal(await page.locator('.finished-on').count(), 0, `${label}: nothing replays after a reload`)
    assert.equal(state.positionPuts, 0, `${label}: the library never writes a reading position`)
    assert.deepEqual(errors, [], `${label}: no page errors`)
    console.log(`✓ ${label} (${Math.round((Date.now() - started) / 100) / 10} s)`)
    return shots
  } finally {
    await c.close()
    if (video) {
      const [file] = await fs.readdir(video)
      if (file) { await fs.rename(path.join(video, file), path.join(ARTIFACTS, `${label}.webm`)); console.log(`  ${label}.webm: the return to the library starts at ${filmFrom.toFixed(2)} s`) }
      await fs.rm(video, { recursive: true, force: true })
    }
  }
}

const server = await serve()
const origin = `http://127.0.0.1:${server.address().port}`
const supabase = await supabaseHost()
const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-dev-shm-usage'], ...(process.env.PW_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PW_CHROMIUM_EXECUTABLE } : {}) }))
try {
  if (ARTIFACTS) await fs.mkdir(ARTIFACTS, { recursive: true })
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    for (const signedIn of [false, true]) {
      const label = `${name}-${signedIn ? 'signed-in' : 'signed-out'}`
      const shots = await scenario(browser, origin, supabase, { label, signedIn, viewport, frames: !!ARTIFACTS && signedIn, film: !signedIn, record: true })
      if (shots.length) {
        const dir = path.join(ARTIFACTS, `${label}-frames`)
        await fs.mkdir(dir, { recursive: true })
        for (const [i, shot] of shots.entries()) await fs.writeFile(path.join(dir, `${String(i).padStart(3, '0')}-${shot.at}ms.jpg`), shot.data)
      }
    }
    await scenario(browser, origin, supabase, { label: `${name}-reduced-motion`, signedIn: false, viewport, reduced: true, record: true })
  }
  for (const [name, viewport] of Object.entries(VIEWPORTS)) await scenario(browser, origin, supabase, { label: `${name}-redrawn-during-landing`, signedIn: false, viewport, record: true, redraw: true })
  await scenario(browser, origin, supabase, { label: 'phone-note-without-finish', signedIn: false, viewport: VIEWPORTS.phone, record: false })
  for (const signedIn of [false, true]) await scenario(browser, origin, supabase, { label: `phone-finished-long-ago-${signedIn ? 'signed-in' : 'signed-out'}`, signedIn, viewport: VIEWPORTS.phone, note: 'pride-and-prejudice', record: false, never: true })
  console.log('Shelf landing: all checks passed')
} finally {
  await browser.close()
  server.close()
}
