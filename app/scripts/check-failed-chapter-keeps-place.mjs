#!/usr/bin/env node
/**
 * A chapter that fails to load never costs the reader their place (found 23 Dec 2026). The reader said "Your current
 * reading place has been preserved" while the saved place was already the start of the chapter that failed.
 *
 * On a built app, Moby Dick, a signed-in reader (the account is a stand-in here), with chapter texts from 41 on
 * unreachable, so chapter 40 cannot open from chapter 39:
 *   turn   past chapter 39's last page: the old reader's spread, the new reader's spread and phone
 *   jump   a link to another chapter from inside one: the desktop app's Next chapter on the spread, the book map in the Margin reader
 *   voice  the narration reaches the end of chapter 39 and hands over to chapter 40 (new reader, phone and spread)
 * After each failure: the stored place is the very record it was, no upload to the account ever named the failed
 * chapter, the page and place on screen are as they were, and the book reopens there. Then "try again" while it still
 * fails changes nothing, "back to chapter 39" goes on saving, and "try again" once the text is back opens the chapter
 * and saves it at once.
 * And the save of a jump that works: `slow`, a chapter whose text takes a while is saved as soon as it has arrived.
 *
 * Chromium and WebKit, all scenarios at once; nothing leaves the machine, no sound plays.
 *   node scripts/check-failed-chapter-keeps-place.mjs [--engines chromium,webkit] [--only turn,jump,voice,slow]
 *   NEW_READER_DIST=<dir> for another build.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { chromium, webkit } from '@playwright/test'
import { build } from 'esbuild'
import { markInternal } from './lib/internalTraffic.cjs'
import { readChapter } from './lib/chapterFiles.cjs'
import { readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const option = (name, fallback) => { const at = args.indexOf(name); return at >= 0 && args[at + 1] ? args[at + 1] : fallback }
const ENGINES = option('--engines', 'chromium,webkit').split(',').filter(Boolean)
const ONLY = option('--only', 'turn,jump,voice,slow').split(',').filter(Boolean)
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)

const BOOK = 'moby-dick', EDITION = 'original-en', LAST_READABLE = 40
const USER = '11111111-1111-4111-8111-111111111111'
const WORDS_A_SECOND = 3
const supabase = fs.readdirSync(path.join(dist, 'assets')).filter(file => file.endsWith('.js'))
  .map(file => /https:\/\/([a-z0-9-]+)\.supabase\.co/.exec(fs.readFileSync(path.join(dist, 'assets', file), 'utf8'))?.[1]).find(Boolean)
if (!supabase) { console.error('check-failed-chapter-keeps-place: the build names no account service'); process.exit(2) }

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'tinct-failed-chapter-'))
await build({ entryPoints: [path.join(HERE, '..', 'src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: path.join(scratch, 'core.mjs'), logLevel: 'error' })
const core = await import(path.join(scratch, 'core.mjs'))
fs.rmSync(scratch, { recursive: true, force: true })
const paragraphsOf = number => (readChapter(dist, `${BOOK}-${EDITION}`, number)?.paragraphs ?? []).map(p => typeof p === 'string' ? p : p?.text ?? '')

const results = []
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== undefined && !ok ? ` ${JSON.stringify(detail).slice(0, 600)}` : ''}`) }

/** The narration's answer for a chapter: even word timings, a silent file per piece. */
function narration(body) {
  const source = paragraphsOf(Number(body.chapter))
  return { generated: 0, paragraphs: (body.paragraphs || []).map(item => {
    const text = core.narrationTextForParagraph(source[item.index] || ''), words = text ? text.split(' ') : []
    const chunks = core.chunkNarrationText(source[item.index] || '').map(chunk => {
      const duration = (chunk.wordTo - chunk.wordFrom) / WORDS_A_SECOND
      return { ...chunk, ready: true, hash: `${body.chapter}-${item.index}-${chunk.index}`, url: `/api/audio-file?fixture=${body.chapter}-${item.index}-${chunk.index}-d${duration}.mp3`, duration,
        words: words.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: i / WORDS_A_SECOND, end: (i + 1) / WORDS_A_SECOND })), timingsUsable: true }
    })
    if (!chunks.length) return { paragraph: item.index, status: 'failed', reason: 'unavailable' }
    return { paragraph: item.index, status: 'ready', textHash: item.textHash || crypto.createHash('sha256').update(text).digest('hex'), chunkCount: chunks.length, readyChunks: chunks.length,
      duration: words.length / WORDS_A_SECOND, words: null, timingsUsable: true, chunks, source: 'cache' }
  }) }
}

/** Runs in the page: the signed-in reader, the stored place, and a silent player on a timer (×window.__audioRate). */
function seed({ edition, user, authKey, record }) {
  class SilentAudio extends EventTarget {
    constructor() { super(); Object.assign(this, { _src: '', currentTime: 0, duration: NaN, paused: true, ended: false, playbackRate: 1, defaultPlaybackRate: 1, preload: 'auto', muted: true, volume: 1, readyState: 0, networkState: 1, _timer: 0 }) }
    get buffered() { const end = Number.isFinite(this.duration) ? this.duration : 0; return { length: 1, start: () => 0, end: () => end } }
    get src() { return this._src }
    set src(value) {
      this._src = value ? new URL(value, location.href).href : ''
      this.currentTime = 0; this.ended = false
      const m = /-d([\d.]+)\.mp3/.exec(decodeURIComponent(this._src))
      this.duration = m ? Number(m[1]) : 1
      this.readyState = 4
      queueMicrotask(() => { for (const type of ['loadstart', 'durationchange', 'loadedmetadata', 'loadeddata', 'progress', 'canplay', 'canplaythrough']) this.dispatchEvent(new Event(type)) })
    }
    get currentSrc() { return this._src }
    play() {
      this.paused = false; this.ended = false
      clearInterval(this._timer)
      this._timer = setInterval(() => {
        if (this.paused) return
        this.currentTime = Math.min(this.duration, this.currentTime + 0.1 * this.playbackRate * (window.__audioRate || 1))
        this.dispatchEvent(new Event('timeupdate')); this.dispatchEvent(new Event('progress'))
        if (this.currentTime >= this.duration) {
          this.paused = true; this.ended = true; clearInterval(this._timer)
          this.dispatchEvent(new Event('pause')); this.dispatchEvent(new Event('ended'))
        }
      }, 100)
      queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
      return Promise.resolve()
    }
    pause() { clearInterval(this._timer); if (!this.paused) { this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) } }
    load() {}
    canPlayType() { return 'probably' }
    setAttribute() {}
    removeAttribute(name) { if (name === 'src') this._src = '' }
  }
  window.Audio = SilentAudio
  HTMLMediaElement.prototype.play = async function () { this.muted = true }
  if (localStorage.getItem('qa:failed-chapter-seeded')) return
  localStorage.setItem('qa:failed-chapter-seeded', '1')
  const expires = Math.floor(Date.now() / 1000) + 36000
  localStorage.setItem(authKey, JSON.stringify({ access_token: 'qa-token', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 36000, expires_at: expires, user: { id: user, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } }))
  localStorage.setItem('tinct:wipe-v1-done', '1')
  localStorage.setItem('tinct:selection-actions-used', '1')
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', compareOpen: false, primaryEdition: edition, voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
  localStorage.setItem('tinct-lab-position', JSON.stringify(record))
}

const DESKTOP = { viewport: { width: 1440, height: 900 } }
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
const SURFACES = {
  'old spread': { options: DESKTOP, query: 'layout=desktop&view=two-page&sharedReader=1&newReader=0' },
  'old margin': { options: DESKTOP, query: 'layout=desktop&view=margin&sharedReader=1&newReader=0' },
  'new spread': { options: DESKTOP, query: 'layout=desktop&view=two-page&sharedReader=1&newReader=1', nr: true },
  'new margin': { options: DESKTOP, query: 'layout=desktop&view=margin&sharedReader=1&newReader=1', nr: true },
  'new phone': { options: PHONE, query: 'layout=phone&sharedReader=1&newReader=1', nr: true },
}

async function openReader(browser, surface, start) {
  const at = Date.now() - 60000
  const place = { bookId: BOOK, headerBook: 'Moby-Dick', chapterNumber: start.chapter, sequentialChapter: start.chapter, paragraphIndex: start.paragraph, wordIndex: start.word ?? 0, primaryEditionKey: EDITION, readerMode: 'read', updatedAt: at, deviceId: 'qa', rev: 1 }
  const record = { owner: USER, books: { [BOOK]: place }, recentChapters: {}, finished: {}, hidden: {}, lastSettledBookId: BOOK, lastSettledAt: at, updatedAt: at, deviceId: 'qa' }
  // `reader`: the one page the texts are back for (the reopened book); the page that failed stays cut off meanwhile.
  const world = { blocked: true, held: null, reader: null, uploads: [], account: record, errors: [] }
  const context = await browser.newContext({ serviceWorkers: 'block', ...surface.options })
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }).catch(() => {})
    if (url.hostname.endsWith('.supabase.co')) return json(url.pathname.startsWith('/auth/') ? { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } : url.pathname.startsWith('/rest/v1/') ? [] : {})
    if (url.origin !== origin) return route.abort().catch(() => {})
    if (url.pathname === '/api/lab-position') {
      if (request.method() === 'PUT') {
        const next = request.postDataJSON()
        world.uploads.push(next.books?.[BOOK]?.sequentialChapter ?? null)
        if ((next.books?.[BOOK]?.updatedAt ?? 0) >= (world.account.books[BOOK]?.updatedAt ?? 0)) world.account = next
      }
      return json(world.account)
    }
    if (url.pathname === '/api/narration/voices') return json({ enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
    if (url.pathname === '/api/narration/ensure') return json(narration(request.postDataJSON() || {}))
    if (url.pathname === '/api/edition-patches') return json([])
    if (url.pathname.startsWith('/api/')) return json({}, 404)
    const chapter = /moby-dick.*\/(?:p|ch)(\d{4})\.json/.exec(url.pathname)
    const beyond = chapter ? Number(chapter[1]) > LAST_READABLE : url.pathname === `/data/editions/${BOOK}-${EDITION}.json`
    const from = (() => { try { return request.frame().page() } catch { return null } })()
    if (beyond && world.blocked && !(world.reader && from === world.reader)) return route.abort().catch(() => {})
    if (beyond && world.held) await world.held
    return route.continue().catch(() => {})
  })
  await context.addInitScript(seed, { edition: EDITION, user: USER, authKey: `sb-${supabase}-auth-token`, record })
  const url = `${origin}/reader?book=${BOOK}&${surface.query}`
  const load = async ({ readable = false } = {}) => {
    const page = await context.newPage()
    if (readable) world.reader = page
    page.setDefaultTimeout(20000)
    page.on('pageerror', error => world.errors.push(error.message))
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(700)
    return page
  }
  return { context, world, load, page: await load() }
}

/** The stored record of the book, and what is on screen: chapter, place and the first word in view. */
const look = page => page.evaluate(book => {
  const lab = document.querySelector('[data-testid="lab-root"]')
  const first = [...document.querySelectorAll('[data-testid="lab-reading-stage"] [data-testid="lab-word"], [data-testid="continuous-reader"] [data-word-index]')]
    .find(word => { const r = word.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.left >= 0 && r.right <= innerWidth })
  const state = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')
  const [paragraph, word] = (lab?.dataset.place ?? '').split(':')
  const box = [...document.querySelectorAll(`[data-testid="lab-word"][data-paragraph-index="${paragraph}"][data-word-index="${word}"]`)].map(node => node.getBoundingClientRect()).find(r => r.height > 0)
  return {
    placeInView: !!box && box.top >= 0 && box.bottom <= innerHeight,
    saved: state?.books?.[book], settled: state?.lastSettledAt,
    screen: { chapter: Number(lab?.dataset.chapter), place: lab?.dataset.place, first: first ? `${first.dataset.paragraphIndex}:${first.dataset.wordIndex}` : null },
  }
}, BOOK)
const brief = at => at.saved && `${at.saved.sequentialChapter}:${at.saved.paragraphIndex}:${at.saved.wordIndex}`
const failed = page => page.locator('[data-testid="nr-chapter-error"], [data-testid="lab-reader-load-error"]')
const until = async (page, test, timeout = 15000) => {
  const start = Date.now()
  let last
  do { last = await look(page); if (test(last)) return last; await page.waitForTimeout(40) } while (Date.now() - start < timeout)
  return last
}

/** What must hold after any failed chapter, the way back, and the way on. */
async function afterFailure(tag, reader, page, before, from, surface, { voice = false } = {}) {
  const { world, load } = reader
  // The Margin reader is laid out again around its place, so its first line may differ by a few; the place may not.
  const scrolls = surface.query.includes('view=margin')
  const same = (a, b) => scrolls ? a.screen.chapter === b.screen.chapter && a.screen.place === b.screen.place && a.placeInView : isDeepStrictEqual(a.screen, b.screen)
  await failed(page).waitFor()
  await page.waitForTimeout(400)
  const after = await look(page)
  // The voice reads on until it hands over, so its last place is the last one it saved, not one taken by the check.
  if (voice) check(`${tag}: the saved place is still in chapter ${from}, at a word heard`, after.saved.sequentialChapter === from && after.saved.paragraphIndex >= before.saved.paragraphIndex, brief(after))
  else {
    check(`${tag}: the stored place is the very record it was`, isDeepStrictEqual(after.saved, before.saved) && after.settled === before.settled, { before: before.saved, after: after.saved })
    check(`${tag}: chapter, place and page on screen are as they were`, same(after, before), { before: before.screen, after: after.screen })
  }
  check(`${tag}: the account never heard of the failed chapter`, world.uploads.every(chapter => chapter === from) && world.account.books[BOOK].sequentialChapter === from, world.uploads)

  // With the texts back, so a wrong place opens and is seen, instead of failing in its turn. Back for the reopened
  // page only: the page that failed is still open, and it fetches the whole edition again on its own a few seconds
  // after a failure; had the texts been back for it too, it would hold chapter ${from + 1} from then on, and the
  // "try again" below would open it instead of failing (WebKit, verify 53161366081 attempt 2, 1 Jan 2027).
  const again = await load({ readable: true })
  const reopened = await look(again)
  check(`${tag}: reopened, the book is where it was`, reopened.screen.chapter === from && (voice || (scrolls ? reopened.screen.place === before.screen.place && reopened.placeInView : reopened.screen.first === before.screen.first)), { before: before.screen, reopened: reopened.screen })
  await again.close()
  world.reader = null
  if (!surface.nr) return

  const kept = await look(page)
  // After the voice, straight back: "try again" would tidy up what a failed hand-over may have left behind.
  if (!voice) {
    await page.locator('[data-action="retry"]').click()
    await page.waitForTimeout(300)
    await failed(page).waitFor()
    const retried = await look(page)
    check(`${tag}: "try again" that fails again changes nothing`, isDeepStrictEqual(retried.saved, kept.saved) && same(retried, kept), { kept: brief(kept), retried: brief(retried), screen: retried.screen })
  }
  await page.locator('[data-action="back"]').click()
  await failed(page).waitFor({ state: 'detached' })
  const back = await look(page)
  check(`${tag}: "back to chapter ${from}" shows the same page`, same(back, kept), back.screen)
}

async function opensOnRetry(tag, reader, page, to) {
  await failed(page).waitFor()
  reader.world.blocked = false
  await page.locator('[data-action="retry"]').click()
  const left = (await look(page)).screen.chapter
  const opened = await until(page, at => to === null ? at.screen.chapter !== left : at.screen.chapter === to)
  to ??= opened.screen.chapter
  check(`${tag}: "try again" with the text back opens the chapter`, opened.screen.chapter === to && to > LAST_READABLE - 1, opened.screen)
  check(`${tag}: and it is saved as it opens`, opened.saved.sequentialChapter === to, brief(opened))
  await page.waitForTimeout(500)
  check(`${tag}: the account has it too`, reader.world.account.books[BOOK].sequentialChapter === to, reader.world.uploads)
}

async function turn(browser, engine, name) {
  const surface = SURFACES[name], tag = `${engine} turn, ${name}`
  // The spread holds the whole chapter: its place is one the turn can lose. The phone turns to such a place itself.
  const reader = await openReader(browser, surface, { chapter: 39, paragraph: name === 'new phone' ? 0 : 3 })
  const { page, world } = reader
  const onward = async () => {
    for (let i = 0; i < 12; i++) {
      const at = await look(page)
      await page.keyboard.press('ArrowRight')
      const moved = await Promise.race([
        failed(page).waitFor().then(() => 'failed', () => 'timeout'),
        page.waitForFunction(place => document.querySelector('[data-testid="lab-root"]').dataset.place !== place, at.screen.place).then(() => 'turned', () => 'timeout'),
      ])
      if (moved === 'failed') return at
      await page.waitForTimeout(500)
      if (await failed(page).count()) return at
    }
    throw new Error('chapter 39 never ended')
  }
  await afterFailure(tag, reader, page, await onward(), 39, surface)
  if (surface.nr) {
    // Reading on in the chapter saves again, and the chapter opens once its text is back.
    const kept = await look(page)
    await page.keyboard.press('ArrowLeft')
    const turned = await until(page, at => at.saved.updatedAt > kept.saved.updatedAt, 3000)
    if (kept.screen.place !== '0:0') check(`${tag}: a page turned after that is saved`, turned.saved.sequentialChapter <= 39 && turned.saved.updatedAt > kept.saved.updatedAt, brief(turned))
    if ((await look(page)).screen.chapter === 39) {
      await onward()
      await opensOnRetry(tag, reader, page, 40)
    }
  }
  check(`${tag}: no page errors`, world.errors.length === 0, world.errors)
  await reader.context.close()
}

/** The desktop app's "Next chapter" (its "]" key), run as that app runs it. */
const nextChapterCommand = page => page.evaluate(() => { void window.__tinctDesktopCommands.commands.find(command => command.id === 'next-chapter').run() })

async function jump(browser, engine, name) {
  const surface = SURFACES[name], tag = `${engine} jump, ${name}`
  const margin = name.endsWith('margin'), map = name === 'old margin'
  // The map: from the middle of a long chapter, where losing the place loses far more than a page.
  const from = map ? 36 : 39
  const reader = await openReader(browser, surface, { chapter: from, paragraph: map ? 20 : margin ? 0 : 3 })
  const { page, world } = reader
  if (margin) {
    // Read on by scrolling: the place is then one the reader made, not the one the chapter opened at.
    await page.mouse.move(700, 450)
    const opened = await look(page)
    for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(150) }
    const scrolled = await until(page, at => at.saved.updatedAt > opened.saved.updatedAt && brief(at) !== brief(opened))
    check(`${tag}: a scroll is saved first`, brief(scrolled) !== brief(opened), brief(scrolled))
    await page.waitForTimeout(800)
  }
  const before = await look(page)
  let target = 40
  const go = async () => {
    if (!map) return nextChapterCommand(page)
    // The book map is a slim strip: press it where chapter 60 is drawn.
    const at = await page.evaluate(() => {
      const box = document.querySelector('[data-map-chapter="60"] line').getBoundingClientRect()
      return { x: box.left + box.width / 2, y: box.top + 2 }
    })
    await page.mouse.click(at.x, at.y)
    target = null
  }
  await go()
  await afterFailure(tag, reader, page, before, from, surface)
  if (surface.nr) {
    if (margin) {
      // Reading on from there saves from there, not from an older spot.
      await page.mouse.move(700, 450)
      await page.mouse.wheel(0, 60)
      await page.waitForTimeout(900)
      const on = await look(page)
      check(`${tag}: a scroll after "back" reads on from the place`, on.saved.sequentialChapter === from && on.saved.paragraphIndex >= before.saved.paragraphIndex && Math.abs(on.saved.wordIndex - before.saved.wordIndex) < 80, { before: brief(before), on: brief(on) })
    }
    await go()
    await opensOnRetry(tag, reader, page, target)
  }
  check(`${tag}: no page errors`, world.errors.length === 0, world.errors)
  await reader.context.close()
}

async function voice(browser, engine, name) {
  const surface = SURFACES[name], tag = `${engine} voice, ${name}`
  const reader = await openReader(browser, surface, { chapter: 39, paragraph: 0 })
  const { page, world } = reader
  const before = await look(page)
  await page.getByTestId('nr-header-play').click()
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]').dataset.playing === 'true')
  await page.evaluate(() => { window.__audioRate = 20 })
  await failed(page).waitFor({ timeout: 40000 })
  await afterFailure(tag, reader, page, before, 39, surface, { voice: true })
  // Listening again in the chapter must save as it did: a hand-over that failed is over. From the chapter's opening,
  // and measured 40 words on: Play saves its own first word, which proves nothing.
  await page.evaluate(() => { window.__audioRate = 1 })
  if (name === 'new phone') {
    for (let i = 0; i < 4 && (await look(page)).screen.first !== '0:0'; i++) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(500) }
  }
  await page.getByTestId('nr-header-play').click()
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]').dataset.playing === 'true')
  await page.evaluate(() => { window.__audioRate = 4 })
  const heard = await page.evaluate(async book => {
    const words = () => [...document.querySelectorAll('[data-testid="lab-word"]')].filter(node => node.getBoundingClientRect().height > 0)
    const now = () => { const all = words(); return { at: all.findIndex(node => node.classList.contains('is-current')), all } }
    const end = Date.now() + 15000
    let first = -1, last = null
    while (Date.now() < end) {
      const { at, all } = now()
      if (at >= 0 && first < 0) first = at
      if (at >= 0) last = { at, node: all[at] }
      if (first >= 0 && at - first >= 40) break
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    window.dispatchEvent(new Event('pagehide'))
    const { at, all } = now()
    const node = all[at] ?? last?.node
    const saved = JSON.parse(localStorage.getItem('tinct-lab-position')).books[book]
    return { on: last ? last.at - first : null, voice: node ? [Number(node.dataset.paragraphIndex), Number(node.dataset.wordIndex)] : null, saved: [saved.paragraphIndex, saved.wordIndex], chapter: saved.sequentialChapter }
  }, BOOK)
  check(`${tag}: heard again after "back", the word being read is saved`, heard.chapter === 39 && heard.on >= 40 && heard.voice[0] === heard.saved[0] && Math.abs(heard.voice[1] - heard.saved[1]) <= 6, heard)
  check(`${tag}: no page errors`, world.errors.length === 0, world.errors)
  await reader.context.close()
}

async function slow(browser, engine, name) {
  const surface = SURFACES[name], tag = `${engine} slow, ${name}`
  const reader = await openReader(browser, surface, { chapter: 39, paragraph: 0 })
  const { page, world } = reader
  const before = await look(page)
  let release
  world.held = new Promise(resolve => { release = resolve })
  world.blocked = false
  await page.evaluate(book => {
    const lab = document.querySelector('[data-testid="lab-root"]')
    window.__seen = {}
    const watch = () => {
      const saved = JSON.parse(localStorage.getItem('tinct-lab-position')).books[book].sequentialChapter
      if (saved === 40 && window.__seen.saved === undefined) window.__seen.saved = performance.now()
      if (lab.dataset.chapter === '40') { window.__seen.shown = performance.now(); return }
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }, BOOK)
  await nextChapterCommand(page)
  await page.waitForTimeout(500)
  const waiting = await look(page)
  check(`${tag}: while the text is on its way the saved place is the page on screen`, waiting.screen.chapter === 39 && isDeepStrictEqual(waiting.saved, before.saved), brief(waiting))
  release()
  await page.waitForFunction(() => window.__seen.shown !== undefined)
  const seen = await page.evaluate(() => window.__seen)
  check(`${tag}: the new chapter is saved no later than it is shown`, seen.saved !== undefined && seen.saved <= seen.shown, seen)
  check(`${tag}: no page errors`, world.errors.length === 0, world.errors)
  await reader.context.close()
}

const SCENARIOS = [
  [turn, 'turn', 'old spread'], [turn, 'turn', 'new spread'], [turn, 'turn', 'new phone'],
  [jump, 'jump', 'new spread'], [jump, 'jump', 'new margin'], [jump, 'jump', 'old margin'],
  [voice, 'voice', 'new spread'], [voice, 'voice', 'new phone'],
  [slow, 'slow', 'new spread'],
].filter(([, kind]) => ONLY.includes(kind))

await Promise.all(ENGINES.map(async engine => {
  let browser
  try {
    browser = await markInternal(engine === 'webkit' ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, executablePath: process.env.PW_CHROMIUM || undefined, args: ['--mute-audio'] }))
  } catch (error) {
    console.log(`note ${engine} is not installed here: ${String(error).split('\n')[0].slice(0, 160)}`)
    if (process.env.CI) check(`${engine}: the browser starts`, false)
    return
  }
  // Four at a time in each engine: more would slow the pages down enough to change what they do.
  const queue = [...SCENARIOS]
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [run, kind, name] = next
      try { await run(browser, engine, name) } catch (error) { check(`${engine} ${kind}, ${name}: ran to its end`, false, String(error?.stack || error).slice(0, 500)) }
    }
  }))
  await browser.close()
}))
close()
const bad = results.filter(ok => !ok).length
console.log(bad || !results.length ? `${bad} of ${results.length} check(s) failed` : `all ${results.length} checks passed`)
process.exit(bad || !results.length ? 1 : 0)
