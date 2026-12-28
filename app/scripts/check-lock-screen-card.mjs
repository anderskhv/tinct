#!/usr/bin/env node
/**
 * The phone's lock-screen card stays still while the voice reads (Anders, 28 Dec 2026, iPhone: "the icon seems to be
 * resizing constantly it blinks a lot"). Until then every second heard set a new title and cover and took the seven
 * buttons away and put them back, four times a second. On a built app at 390 x 844, in the new design and today's reader,
 * in the Danish text: once the voice has settled, the title, cover, buttons and "playing" are not set again, the
 * position is stated a few times a recording and never goes back, the card has the Danish title, and neither the tab's
 * title or icon nor the buttons and pictures of the page's own player change.
 * The narration is answered here with silence; nothing leaves the machine. The card itself is only on a
 * phone: this counts what the page asks for.
 *
 *   node scripts/check-lock-screen-card.mjs [--engines chromium,webkit] [--seconds 30]   (TINCT_DIST=<dir> for another build)
 */
import { chromium, webkit } from '@playwright/test'
import { build } from 'esbuild'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { readChapter } from './lib/chapterFiles.cjs'
import { markInternal } from './lib/internalTraffic.cjs'
import { serveDist } from './lib/newReaderDist.mjs'

const option = (name, fallback) => { const at = process.argv.indexOf(name); return at > 0 ? process.argv[at + 1] : fallback }
if (process.env.TINCT_ORIGIN) throw new Error('This check runs on a local build only: unset TINCT_ORIGIN')
const ENGINES = option('--engines', 'chromium,webkit').split(',')
const WATCH = Number(option('--seconds', '30'))
const BOOK = 'pinocchio', EDITION = 'modern-da', TITLE = 'Pinocchios eventyr', SECONDS = 6
const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const work = await fs.mkdtemp(path.join(os.tmpdir(), 'lock-screen-'))
const corePath = path.join(work, 'narrationCore.mjs')
await build({ entryPoints: [path.resolve('src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: corePath, logLevel: 'error' })
const core = await import(pathToFileURL(corePath).href)
await fs.rm(work, { recursive: true, force: true })

const rate = 8000, tone = Buffer.alloc(44 + rate * SECONDS, 128)
tone.write('RIFF', 0); tone.writeUInt32LE(36 + rate * SECONDS, 4); tone.write('WAVEfmt ', 8); tone.writeUInt32LE(16, 16)
tone.writeUInt16LE(1, 20); tone.writeUInt16LE(1, 22); tone.writeUInt32LE(rate, 24); tone.writeUInt32LE(rate, 28); tone.writeUInt16LE(1, 32); tone.writeUInt16LE(8, 34)
tone.write('data', 36); tone.writeUInt32LE(rate * SECONDS, 40)

const files = await serveDist(dist)
const paragraphsOf = chapter => (readChapter(dist, `${BOOK}-${EDITION}`, chapter)?.paragraphs || []).map(raw => typeof raw === 'string' ? raw : raw?.text ?? '')
async function ensure(body) {
  const paragraphs = await Promise.all(body.paragraphs.map(async wanted => {
    const text = paragraphsOf(Number(body.chapter))[wanted.index] ?? ''
    const chunks = core.chunkNarrationTokens(core.narrationTokens(text), undefined, 'da')
    if (!chunks.length) return { paragraph: wanted.index, status: 'failed', reason: 'empty_paragraph' }
    return {
      paragraph: wanted.index, status: 'ready', textHash: await core.sha256Hex(core.narrationTextForParagraph(text)), chunkCount: chunks.length, readyChunks: chunks.length, duration: chunks.length * SECONDS, words: null, source: 'cache',
      chunks: chunks.map(chunk => ({ index: chunk.index, wordFrom: chunk.wordFrom, wordTo: chunk.wordTo, ready: true, duration: SECONDS, words: null, timingsUsable: false, url: `/api/audio-file?path=c${body.chapter}-p${wanted.index}-k${chunk.index}.wav` })),
    }
  }))
  return { paragraphs, generated: 0 }
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local')
  const json = value => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(value)) }
  try {
    if (url.pathname === '/api/narration/voices') return json({ enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
    if (url.pathname === '/api/narration/ensure') {
      const parts = []
      for await (const part of req) parts.push(part)
      return json(await ensure(JSON.parse(Buffer.concat(parts).toString())))
    }
    if (url.pathname === '/api/audio-file') {
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '')
      const from = range ? Number(range[1]) : 0, to = range?.[2] ? Math.min(Number(range[2]), tone.length - 1) : tone.length - 1
      res.writeHead(range ? 206 : 200, { 'content-type': 'audio/wav', 'accept-ranges': 'bytes', 'content-length': to - from + 1, ...(range ? { 'content-range': `bytes ${from}-${to}/${tone.length}` } : {}) })
      res.end(tone.subarray(from, to + 1)); return
    }
    const answer = await fetch(files.origin + req.url, { headers: { 'accept-encoding': 'identity' } })
    res.writeHead(answer.status, { 'content-type': answer.headers.get('content-type') || 'application/octet-stream' })
    res.end(Buffer.from(await answer.arrayBuffer()))
  } catch (error) { if (!res.headersSent) res.writeHead(500); res.end(String(error)) }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

let failures = 0
const check = (name, ok, detail = '') => { if (!ok) failures += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`) }
for (const engine of ENGINES) {
  const browser = await markInternal(engine === 'webkit' ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ['--mute-audio'] }))
  try {
    for (const newReader of ['1', '0']) {
      const tag = `${engine}, ${newReader === '1' ? 'new design' : "today's reader"}`
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.fulfill({ status: 404, body: '' }))
      await context.addInitScript(([book, edition]) => {
        localStorage.setItem('tinct:selection-actions-used', '1')
        localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', primaryEdition: edition, voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
        sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: book, primaryEditionKey: edition, savedPlace: { bookId: book, chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
        const none = () => ({ title: 0, cover: 0, buttons: 0, state: 0, position: 0, back: 0, recordings: 0, tab: 0, player: 0 })
        window.__card = none()
        window.__reset = () => { window.__card = none() }
        let details = null, state = 'none', last = -1
        Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: {
          get metadata() { return details }, set metadata(value) { window.__card.title += 1; if (value?.artwork !== details?.artwork) window.__card.cover += 1; details = value },
          get playbackState() { return state }, set playbackState(value) { window.__card.state += 1; state = value },
          setActionHandler() { window.__card.buttons += 1 },
          setPositionState(value) { window.__card.position += 1; if (value && value.position < last - 0.5) window.__card.back += 1; last = value?.position ?? -1 },
        } })
        const play = HTMLMediaElement.prototype.play, seen = new WeakSet()
        HTMLMediaElement.prototype.play = function () {
          if (!seen.has(this)) {
            seen.add(this)
            this.addEventListener('playing', () => { if (this.duration > 1 && !this.loop) { window.__card.recordings += 1; window.__sounded = true } })
          }
          return play.call(this)
        }
        addEventListener('DOMContentLoaded', () => {
          const icon = node => node.nodeName === 'TITLE' || node.parentNode?.nodeName === 'TITLE' || (node.nodeName === 'LINK' && /icon/.test(node.rel))
          const player = '[data-testid="nr-ribbon"], [data-testid="nr-header"], [data-testid="lab-desktop-audio-dock"]'
          new MutationObserver(records => {
            for (const record of records) {
              if ([record.target, ...record.addedNodes, ...record.removedNodes].some(icon)) window.__card.tab += 1
              if (record.target.closest?.(player) && (record.type === 'childList' || record.target.matches('img, svg, button'))) window.__card.player += 1
            }
          }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true })
        })
      }, [BOOK, EDITION])
      const page = await context.newPage()
      try {
        await page.goto(`${origin}/reader?book=${BOOK}&edition=${EDITION}${newReader === '1' ? '&sharedReader=1' : ''}&newReader=${newReader}&layout=phone`, { waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
        const play = page.locator('[data-testid="nr-header-play"], [data-testid="lab-v2-play"], button[aria-label="Listen"], button[aria-label="Play"]').first()
        for (let i = 0; i < 4 && !await play.isVisible(); i += 1) { await page.waitForTimeout(1500); if (!await play.isVisible()) await page.touchscreen.tap(350, 500) }
        await play.tap()
        await page.waitForFunction(() => window.__sounded, null, { timeout: 25000 })
        await page.waitForTimeout(3000)
        await page.evaluate(() => window.__reset())
        await page.waitForTimeout(WATCH * 1000)
        const card = await page.evaluate(() => ({ ...window.__card, playing: navigator.mediaSession.playbackState, name: navigator.mediaSession.metadata?.title }))
        console.log(`     ${tag}: in ${WATCH} s ${JSON.stringify(card)}`)
        check(`${tag}: the voice read on across recordings`, card.recordings >= 2, `${card.recordings}`)
        check(`${tag}: the title, cover, buttons and "playing" are not set again`, !card.title && !card.cover && !card.buttons && !card.state && card.playing === 'playing')
        check(`${tag}: the position is stated a few times a recording and never goes back`, card.position <= 5 * (card.recordings + 1) && card.back === 0, `${card.position} for ${card.recordings} recordings`)
        check(`${tag}: the card has the title of the edition heard`, card.name?.startsWith(`${TITLE} · `), card.name?.slice(0, 40))
        check(`${tag}: the tab's title and icon, and the page's own player, do not change`, card.tab === 0 && card.player === 0, `${card.tab}, ${card.player}`)
      } catch (error) { check(`${tag}: the reader was reached`, false, String(error).slice(0, 300)) } finally { await context.close() }
    }
  } finally { await browser.close() }
}
server.close(); files.close()
process.exit(failures ? 1 : 0)
