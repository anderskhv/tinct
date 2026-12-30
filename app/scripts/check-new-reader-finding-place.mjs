#!/usr/bin/env node
/**
 * "finding your place…" always ends, and never costs the place (28 Dec 2026: a signed-in reader stayed dim under it, and
 * every page read from there on was lost at the next reload). Signed in, the account and its answers made here:
 *   tabs     another tab chose another edition and read on: the first page key here takes that place, the next is saved
 *   twice    the same, with a second key 60 ms after the first
 *   slow     one tab, the account's answer (a phone read on to chapter 23 in the original) 3 s late, page keys pressed meanwhile
 *   never    that place's text never comes: turns are held, after 10 s the page says so, the place stays; a chapter chosen
 *            from Contents is the reader's way on, read and saved
 *   late     that text comes after the message: the place opens
 *   failed   that text fails: said at once, six page keys behind the message save nothing
 *   voice    the voice comes to its chapter's end while that text is awaited: it stops there, saves nothing, the place opens
 *   passed   the place comes while a chapter chosen here still loads: no loading page is left over it, and it is read on
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> FIND_ONLY=tabs,slow node scripts/check-new-reader-finding-place.mjs
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { build } from 'esbuild'
import chapterFiles from './lib/chapterFiles.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const dist = path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'))
const { origin, close } = await serveDist(dist)
const USER = '11111111-1111-4111-8111-111111111111', sleep = ms => new Promise(done => setTimeout(done, ms))
const ref = fs.readdirSync(path.join(dist, 'assets')).filter(file => file.endsWith('.js')).map(file => /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(fs.readFileSync(path.join(dist, 'assets', file), 'utf8'))?.[1]).find(Boolean)
const only = (process.env.FIND_ONLY || 'tabs,twice,slow,never,late,failed,voice,passed').split(',')
let failures = 0
const say = (ok, text, detail) => { if (!ok) failed(); console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 800)}`) }
function failed() { failures += 1 }
const pin = (chapter, paragraphIndex, wordIndex, age, deviceId, rev, primaryEditionKey = 'modern-en') => ({ bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: chapter, sequentialChapter: chapter, paragraphIndex, wordIndex, pageIndex: 0, primaryEditionKey, readerMode: 'read', updatedAt: Date.now() - age, deviceId, rev })
const look = page => page.evaluate(() => {
  const lab = document.querySelector('[data-testid="lab-root"]'), at = JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books?.frankenstein
  return { shown: `${lab.dataset.chapter}:${lab.dataset.place}`, saved: at && [at.sequentialChapter, at.paragraphIndex, at.wordIndex].join(':'), finding: /finding your place/i.test(document.body.innerText), message: !!document.querySelector('[data-testid="lab-reader-load-error"]') }
})
const bundle = await build({ entryPoints: [path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
const core = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
/** The narration of a chapter as the Worker answers it, three words a second, with nothing recorded. */
function narration({ chapter, paragraphs = [] }) {
  const source = chapterFiles.readChapter(dist, 'frankenstein-modern-en', Number(chapter)).paragraphs.map(item => typeof item === 'string' ? item : item.text)
  return { generated: 0, paragraphs: paragraphs.map(item => {
    const spoken = core.narrationTextForParagraph(source[item.index] || ''), words = spoken ? spoken.split(' ') : []
    const chunks = core.chunkNarrationText(source[item.index] || '').map(chunk => {
      const duration = (chunk.wordTo - chunk.wordFrom) / 3, id = `${chapter}-${item.index}-${chunk.index}`
      return { ...chunk, ready: true, hash: id, url: `/api/audio-file?fixture=${id}-d${duration}.mp3`, duration, timingsUsable: true,
        words: words.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: i / 3, end: (i + 1) / 3 })) }
    })
    return { paragraph: item.index, status: 'ready', textHash: item.textHash || crypto.createHash('sha256').update(spoken).digest('hex'), chunkCount: chunks.length, readyChunks: chunks.length, duration: words.length / 3, words: null, timingsUsable: true, chunks, source: 'cache' }
  }) }
}
/** A silent player whose clock runs on a timer, window.__rate times as fast. */
function silentPlayer() {
  window.Audio = class extends EventTarget {
    constructor() { super(); Object.assign(this, { url: '', currentTime: 0, duration: NaN, paused: true, ended: false, playbackRate: 1, defaultPlaybackRate: 1, readyState: 0, networkState: 1, volume: 1 }) }
    get buffered() { return { length: 1, start: () => 0, end: () => this.duration || 0 } }
    get src() { return this.url }
    get currentSrc() { return this.url }
    set src(value) {
      this.url = value ? new URL(value, location.href).href : ''
      Object.assign(this, { currentTime: 0, ended: false, readyState: 4, duration: Number(/-d([\d.]+)\.mp3/.exec(decodeURIComponent(this.url))?.[1] ?? 1) })
      queueMicrotask(() => { for (const type of ['loadstart', 'durationchange', 'loadedmetadata', 'loadeddata', 'canplay', 'canplaythrough']) this.dispatchEvent(new Event(type)) })
    }
    async play() {
      window.__spoken = [...(window.__spoken || []), this.url]
      this.paused = this.ended = false; clearInterval(this.clock)
      this.clock = setInterval(() => {
        this.currentTime = Math.min(this.duration, this.currentTime + 0.1 * this.playbackRate * (window.__rate || 1))
        this.dispatchEvent(new Event('timeupdate'))
        if (this.currentTime < this.duration) return
        clearInterval(this.clock); this.paused = this.ended = true
        this.dispatchEvent(new Event('pause')); this.dispatchEvent(new Event('ended'))
      }, 100)
      queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
    }
    pause() { clearInterval(this.clock); if (!this.paused) { this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) } }
    load() {}
    canPlayType() { return 'probably' }
    setAttribute() {}
    removeAttribute(name) { if (name === 'src') this.url = '' }
  }
}
const key = async (page, wait = 1500) => { await page.keyboard.press('ArrowRight'); await sleep(wait) }

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const name of only) {
    const context = await readerContext(browser, origin, { scale: 1, viewport: { width: 1440, height: 900 } }), label = `${engine} ${name}`
    const account = { books: {}, recentChapters: {}, finished: {}, hidden: {}, updatedAt: 0 }, sent = []
    let answerAfter = 0, text = 'comes', release
    const released = new Promise(done => { release = done })
    const user = { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }
    await context.route(url => url.hostname.endsWith('.supabase.co'), route => route.fulfill({ json: new URL(route.request().url()).pathname.startsWith('/auth/') ? user : [] }))
    await context.route(url => url.origin === origin && url.pathname === '/fixture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>fixture</title>' }))
    await context.route(url => url.origin === origin && url.pathname === '/api/lab-position', async route => {
      if (route.request().method() === 'PUT') {
        for (const [id, at] of Object.entries(route.request().postDataJSON().books ?? {})) { sent.push(at.sequentialChapter); if (!(account.books[id]?.updatedAt > at.updatedAt)) account.books[id] = at }
      } else await sleep(answerAfter)
      await route.fulfill({ json: account }).catch(() => {})
    })
    if (name === 'voice') {
      await context.addInitScript(silentPlayer)
      await context.route(url => url.origin === origin && url.pathname.startsWith('/api/narration/'), route => /\/(voices|ensure)$/.test(new URL(route.request().url()).pathname) ? route.fulfill({ json: route.request().url().endsWith('/voices')
        ? { enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] } : narration(route.request().postDataJSON() ?? {}) }) : route.fulfill({ status: 404, json: {} }))
    }
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      await page.goto(`${origin}/fixture`)
      await page.evaluate(({ ref, USER, at }) => {
        localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' } }))
        localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { frankenstein: at }, recentChapters: {}, finished: {}, owner: USER, hidden: {}, lastSettledBookId: 'frankenstein', lastSettledAt: at.updatedAt, updatedAt: at.updatedAt, deviceId: 'here' }))
      }, { ref, USER, at: pin(1, name === 'voice' ? 12 : 0, 0, 600000, 'here', 1) })
      const url = `${origin}/reader?sharedReader=1&newReader=1&view=two-page&layout=desktop`
      const open = async tab => { await tab.goto(url); await readerReady(tab); await sleep(2500) }
      const goesOn = async (from, what) => {
        await key(page); await key(page, 2500)
        const on = await look(page); await page.reload(); await readerReady(page); await sleep(4000)
        const again = await look(page)
        say(!on.finding && on.saved === on.shown && on.saved !== from && again.shown === on.shown && !errors.length, `${label}: ${what}`, { from, on, again, errors })
      }
      if (name === 'tabs' || name === 'twice') {
        await open(page)
        const other = await context.newPage(); await open(other)
        await other.mouse.move(700, 4); await other.click('[data-testid="nr-header-edition"]'); await other.click('[data-testid="nr-edition-row"][data-edition="original-en"]'); await sleep(1800)
        await key(other, 1800); const there = await look(other)
        await page.bringToFront(); await page.keyboard.press('ArrowRight')
        if (name === 'twice') { await sleep(60); await page.keyboard.press('ArrowRight') }
        await sleep(3500); const here = await look(page)
        say(there.saved !== '1:0:0' && here.shown === there.saved && here.saved === there.saved && !here.finding, `${label}: the place read in the other tab is shown`, { there, here })
        await goesOn(here.saved, 'read on, and a reload keeps it')
      } else {
        const here = name === 'voice' || name === 'passed'
        // The place as another tab adopts it: this one hears of it by the storage event.
        const newerInTab = async () => {
          newer(); const beside = await context.newPage(); await beside.goto(`${origin}/fixture`)
          await beside.evaluate(at => { const all = JSON.parse(localStorage.getItem('tinct-lab-position')); all.books.frankenstein = at; all.updatedAt = all.lastSettledAt = at.updatedAt; localStorage.setItem('tinct-lab-position', JSON.stringify(all)) }, account.books.frankenstein)
          await tab.bringToFront(); await tab.evaluate(() => window.dispatchEvent(new Event('focus')))
        }
        const newer = () => { account.books.frankenstein = pin(23, 3, 2, 0, 'phone', 9, 'original-en'); sent.length = 0 }
        await open(page)
        if (!here) newer()
        await page.close(); const tab = await context.newPage(); tab.on('pageerror', error => errors.push(error.message))
        let started = false
        await context.route(url => url.origin === origin && url.pathname.startsWith('/data/editions') && /original-en(?:\.json|\/(?:p0020|ch0?23)\.json)/.test(url.pathname), async route => {
          if (text === 'comes' || !started) return route.fallback()
          if (text === 'fails') return route.fulfill({ status: 503, json: {} })
          await released; await route.fallback().catch(() => {})
        })
        if (!here) answerAfter = 3000
        await tab.goto(url, { waitUntil: 'domcontentloaded' })
        await tab.waitForSelector('[data-testid="lab-word"]')
        if (name === 'slow') {
          for (let i = 0; i < 9; i++) { await sleep(500); await tab.keyboard.press('ArrowRight') }
          await sleep(3000); const here = await look(tab)
          say(!here.finding && Number(here.shown.split(':')[0]) >= 23 && here.saved === here.shown, `${label}: the phone's chapter is shown, and what is read from there saved`, here)
          await tab.keyboard.press('ArrowRight'); await sleep(2500)
          const on = await look(tab); await tab.reload(); await readerReady(tab); await sleep(5000); const again = await look(tab)
          say(on.saved === on.shown && on.saved !== here.saved && again.shown === on.shown && !errors.length, `${label}: read on, and a reload keeps it`, { here, on, again, errors })
        } else if (name === 'passed') {
          let arrived; const own = new Promise(done => { arrived = done })
          await context.route(url => url.origin === origin && /frankenstein-modern-en(?:\.json|\/p0012\.json)/.test(url.pathname), async route => { await own; await route.fallback().catch(() => {}) })
          await sleep(2500); await tab.mouse.move(710, 4); await tab.click('[data-testid="nr-header-chapter"]'); await tab.click('[data-testid="nr-contents-row"][data-chapter="12"]')
          await tab.waitForSelector('[data-nr-loading="true"]', { timeout: 5000 })
          await newerInTab()
          // Heard of once the reader is back on this tab: only then is the chapter chosen here let in, or that newer choice rightly wins.
          for (let i = 0; i < 20 && !(await look(tab)).shown.startsWith('23:'); i++) { await tab.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(500) }
          arrived(); await sleep(2500)
          const opened = await look(tab), loading = await tab.locator('[data-nr-loading="true"]').count()
          await tab.keyboard.press('ArrowRight'); await sleep(2500); const on = await look(tab)
          say(opened.shown === '23:3:2' && !loading && on.shown !== opened.shown && on.saved === on.shown && !on.finding && !errors.length, `${label}: the place is shown, read on and saved`, { opened, loading, on, errors })
        } else {
          started = true; text = name === 'failed' ? 'fails' : 'waits'
          if (name === 'voice') {
            await sleep(3000); await tab.evaluate(() => { window.__rate = 0.05 }); await tab.mouse.move(710, 4); await tab.click('[data-testid="nr-header-play"]'); await tab.waitForFunction(() => window.__spoken?.length > 0); await sleep(1500)
            await newerInTab()
            // Heard of once the reader is back on this tab, as in "passed": focus again until the newer place is being found.
            let tries = 0
            while (!(await look(tab)).finding && tries++ < 20) { await tab.evaluate(() => window.dispatchEvent(new Event('focus'))); await sleep(500) }
            if (!(await look(tab)).finding) say(false, `${label}: the newer place is heard of within 20 focus tries`, await look(tab))
          }
          await tab.waitForFunction(() => JSON.parse(localStorage.getItem('tinct-lab-position')).books.frankenstein.sequentialChapter === 23, null, { timeout: 15000 })
          await sleep(300); const before = await look(tab)
          if (name === 'voice') {
            await tab.evaluate(() => { window.__rate = 40 }); await sleep(6000)
            const ended = await look(tab), spoken = await tab.evaluate(() => [...new Set(window.__spoken.map(url => /fixture=(\d+)-/.exec(url)?.[1]))])
            say(before.finding && ended.finding && /^1:/.test(ended.shown) && ended.saved === '23:3:2' && sent.every(chapter => chapter === 23) && spoken.join() === '1', `${label}: the voice ends with its chapter and saves nothing over the place`, { before, ended, spoken, sent })
            text = 'comes'; release(); await sleep(4000); const opened = await look(tab)
            say(opened.shown === '23:3:2' && opened.saved === '23:3:2' && !opened.finding && !errors.length, `${label}: the place opens when its text comes`, { opened, errors })
            continue
          }
          const from = Date.now()
          if (name !== 'failed') {
            for (let i = 0; i < 3; i++) { await tab.keyboard.press('ArrowRight'); await sleep(300) }
            const held = await look(tab)
            say(before.finding && held.finding && held.shown === before.shown, `${label}: turns are held while the text is awaited`, { before, held })
          }
          await tab.waitForSelector('[data-testid="lab-reader-load-error"]', { timeout: 20000 }); const told = Date.now() - from
          say(name === 'failed' || (told > 7000 && told < 13000), `${label}: the page says the place cannot be shown`, { told })
          for (let i = 0; i < 6; i++) { await tab.keyboard.press('ArrowRight'); await sleep(500) }
          const after = await look(tab)
          say(after.shown === before.shown && after.saved === '23:3:2' && account.books.frankenstein.sequentialChapter === 23 && sent.every(chapter => chapter === 23) && after.message && !after.finding, `${label}: page keys behind the message save nothing`, { before, after, sent })
          if (name !== 'never') { text = 'comes'; release() }
          if (name === 'late') {
            await sleep(5000); const here = await look(tab)
            say(here.shown === '23:3:2' && here.saved === '23:3:2' && !here.message && !here.finding, `${label}: the text comes after all, and the place opens`, here)
          } else if (name === 'failed') {
            await tab.reload(); await readerReady(tab); await sleep(6000); const here = await look(tab)
            say(here.shown === '23:3:2' && !here.message, `${label}: loaded again, the place opens`, here)
          }
        }
        if (name === 'never') {
          await tab.mouse.move(710, 4); await tab.click('[data-testid="nr-header-chapter"]'); await tab.click('[data-testid="nr-contents-row"][data-chapter="3"]'); await sleep(2500); const chosen = await look(tab)
          await tab.keyboard.press('ArrowRight'); await sleep(2500); const here = await look(tab)
          say(chosen.shown === '3:0:0' && chosen.saved === chosen.shown && here.shown !== chosen.shown && here.saved === here.shown && !here.message && !here.finding && !errors.length, `${label}: a chapter chosen from Contents is read and saved`, { chosen, here, errors })
        }
      }
    } catch (error) { say(false, `${label}: ran to its end`, String(error).slice(0, 400)) }
    finally { release?.(); await context.close() }
  }
  await browser.close()
}
close()
console.log(failures ? `${failures} FAILED` : 'All passed')
process.exit(failures ? 1 : 0)
