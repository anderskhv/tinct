#!/usr/bin/env node
/**
 * Read aloud never saves over a newer place (30 Dec 2026). The voice reaches its chapter's end in a tab that has not
 * been back in front since another tab on this device read on. Reading on by itself is written as a chapter entered,
 * and a stale tab wrote that over the newer place. Signed in, the account and its answers made here:
 *   tab      another tab stored a newer place (chapter 23, the original) while the voice read chapter 1 here, and this
 *            tab saw no focus: the voice stops at its chapter's end, chapter 2 is neither heard nor saved, the newer
 *            place is shown, and reading on from it is saved
 *   alone    no other tab: the voice reads on into chapter 2 as before, and that is saved
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> VOICE_ONLY=tab node scripts/check-voice-newer-place.mjs
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { build } from 'esbuild'
import chapterFiles from './lib/chapterFiles.cjs'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(here, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const USER = '11111111-1111-4111-8111-111111111111', sleep = ms => new Promise(done => setTimeout(done, ms))
const ref = fs.readdirSync(path.join(dist, 'assets')).filter(file => file.endsWith('.js')).map(file => /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(fs.readFileSync(path.join(dist, 'assets', file), 'utf8'))?.[1]).find(Boolean)
const only = (process.env.VOICE_ONLY || 'tab,alone').split(',')
let failures = 0
const say = (ok, text, detail) => { if (!ok) failures += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 800)}`) }
const pin = (chapter, paragraphIndex, wordIndex, age, deviceId, rev, primaryEditionKey = 'modern-en') => ({ bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: chapter, sequentialChapter: chapter, paragraphIndex, wordIndex, pageIndex: 0, primaryEditionKey, readerMode: 'read', updatedAt: Date.now() - age, deviceId, rev })
const look = page => page.evaluate(() => {
  const lab = document.querySelector('[data-testid="lab-root"]'), at = JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books?.frankenstein
  return { shown: `${lab.dataset.chapter}:${lab.dataset.place}`, saved: at && [at.sequentialChapter, at.paragraphIndex, at.wordIndex].join(':'), finding: /finding your place/i.test(document.body.innerText) }
})
const spokenChapters = page => page.evaluate(() => [...new Set((window.__spoken || []).map(url => /fixture=(\d+)-/.exec(url)?.[1]))])
const bundle = await build({ entryPoints: [path.resolve(here, '../src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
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
/** A silent player whose clock runs on a timer, window.__rate times as fast. Nothing is heard. */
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

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const name of only) {
    const context = await readerContext(browser, origin, { scale: 1, viewport: { width: 1440, height: 900 } }), label = `${engine} ${name}`
    const account = { books: {}, recentChapters: {}, finished: {}, hidden: {}, updatedAt: 0 }, sent = []
    const user = { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }
    await context.route(url => url.hostname.endsWith('.supabase.co'), route => route.fulfill({ json: new URL(route.request().url()).pathname.startsWith('/auth/') ? user : [] }))
    await context.route(url => url.origin === origin && url.pathname === '/fixture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>fixture</title>' }))
    await context.route(url => url.origin === origin && url.pathname === '/api/lab-position', async route => {
      if (route.request().method() === 'PUT') {
        for (const [id, at] of Object.entries(route.request().postDataJSON().books ?? {})) { sent.push(at.sequentialChapter); if (!(account.books[id]?.updatedAt > at.updatedAt)) account.books[id] = at }
      }
      await route.fulfill({ json: account }).catch(() => {})
    })
    await context.addInitScript(silentPlayer)
    await context.route(url => url.origin === origin && url.pathname.startsWith('/api/narration/'), route => /\/(voices|ensure)$/.test(new URL(route.request().url()).pathname) ? route.fulfill({ json: route.request().url().endsWith('/voices')
      ? { enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] } : narration(route.request().postDataJSON() ?? {}) }) : route.fulfill({ status: 404, json: {} }))
    const tab = await context.newPage(), errors = []
    tab.on('pageerror', error => errors.push(error.message))
    try {
      await tab.goto(`${origin}/fixture`)
      // Chapter 1's last paragraph, read here ten minutes ago.
      await tab.evaluate(({ ref, USER, at }) => {
        localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' } }))
        localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { frankenstein: at }, recentChapters: {}, finished: {}, owner: USER, hidden: {}, lastSettledBookId: 'frankenstein', lastSettledAt: at.updatedAt, updatedAt: at.updatedAt, deviceId: 'here' }))
      }, { ref, USER, at: pin(1, 12, 0, 600000, 'here', 1) })
      await tab.goto(`${origin}/reader?sharedReader=1&newReader=1&view=two-page&layout=desktop`)
      await readerReady(tab); await sleep(3000)
      await tab.evaluate(() => { window.__rate = 0.05 }); await tab.mouse.move(710, 4); await tab.click('[data-testid="nr-header-play"]')
      await tab.waitForFunction(() => window.__spoken?.length > 0); await sleep(1500)
      if (name === 'tab') {
        // Another tab reads on to chapter 23 in the original and stores it. This tab is not brought back: no focus.
        const newer = pin(23, 3, 2, 0, 'other-tab', 9, 'original-en')
        account.books.frankenstein = newer; sent.length = 0
        const beside = await context.newPage(); await beside.goto(`${origin}/fixture`)
        await beside.evaluate(at => { const all = JSON.parse(localStorage.getItem('tinct-lab-position')); all.books.frankenstein = at; all.updatedAt = all.lastSettledAt = at.updatedAt; localStorage.setItem('tinct-lab-position', JSON.stringify(all)) }, newer)
        await sleep(500)
        // The voice reaches the end of chapter 1.
        await tab.evaluate(() => { window.__rate = 40 }); await sleep(6000)
        const ended = await look(tab), spoken = await spokenChapters(tab)
        say(spoken.join() === '1' && ended.saved === '23:3:2' && sent.every(chapter => chapter === 23) && account.books.frankenstein.sequentialChapter === 23,
          `${label}: the voice stops at its chapter's end and saves nothing over the newer place`, { ended, spoken, sent, account: account.books.frankenstein })
        await sleep(2000); const shown = await look(tab)
        say(shown.shown === '23:3:2' && shown.saved === '23:3:2' && !shown.finding && !errors.length, `${label}: the newer place is shown`, { shown, errors })
        await tab.keyboard.press('ArrowRight'); await sleep(2500); const on = await look(tab)
        say(on.shown !== shown.shown && /^23:/.test(on.shown) && on.saved === on.shown && !errors.length, `${label}: read on from there, and that is saved`, { on, errors })
      } else {
        await tab.evaluate(() => { window.__rate = 40 }); await sleep(8000)
        const on = await look(tab), spoken = await spokenChapters(tab)
        say(/^2:/.test(on.shown) && /^2:/.test(on.saved || '') && spoken.includes('2') && sent.includes(2) && !errors.length, `${label}: the voice reads on into chapter 2, and that is saved`, { on, spoken, sent, errors })
      }
    } catch (error) { say(false, `${label}: ran to its end`, String(error).slice(0, 400)) }
    finally { await context.close() }
  }
  await browser.close()
}
close()
console.log(failures ? `${failures} FAILED` : 'All passed')
process.exit(failures ? 1 : 0)
