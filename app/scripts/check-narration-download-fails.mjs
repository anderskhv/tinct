#!/usr/bin/env node
/**
 * Read aloud when the first recording's download fails (Anders, 28 Dec 2026, iPhone: the audio stopped in the first
 * minute after Play). Until 28 Dec 2026 one failed download stopped the voice for good, with "Audio couldn't start",
 * though the connection was back a moment later. On a built app at 390 x 844 with touch, in the new design and today's:
 * every recording is refused for five seconds from Play, then served. The voice starts by itself at the first
 * recording, Retry is never shown, and its sentence group is not asked for again.
 * Then the second recording takes a minute to make (the same day: a minute of silence that looked like
 * playing; it was given up after 45 seconds). In the new design a ring turns round Pause once the silence has lasted a second, Pause stays a Pause and
 * nothing in the ribbon moves; the sentence is asked for once; the voice goes on by itself, in order.
 * A real media element, so the browser's own error codes count: WebKit names a refused load "source not supported".
 * The narration is answered here with a quiet stand-in tone; nothing leaves the machine.
 *
 *   node scripts/check-narration-download-fails.mjs [--engines chromium,webkit]   (TINCT_DIST=<dir> for another build)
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

const at = process.argv.indexOf('--engines')
const ENGINES = (at > 0 ? process.argv[at + 1] : 'chromium,webkit').split(',')
const BOOK = 'pinocchio', EDITION = 'modern-en', SECONDS = 3, DOWN_MS = 5000, SLOW_MS = 60000
const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const work = await fs.mkdtemp(path.join(os.tmpdir(), 'narration-download-'))
const corePath = path.join(work, 'narrationCore.mjs')
await build({ entryPoints: [path.resolve('src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: corePath, logLevel: 'error' })
const core = await import(pathToFileURL(corePath).href)
await fs.rm(work, { recursive: true, force: true })

const rate = 8000, tone = Buffer.alloc(44 + rate * SECONDS)
tone.write('RIFF', 0); tone.writeUInt32LE(36 + rate * SECONDS, 4); tone.write('WAVEfmt ', 8); tone.writeUInt32LE(16, 16)
tone.writeUInt16LE(1, 20); tone.writeUInt16LE(1, 22); tone.writeUInt32LE(rate, 24); tone.writeUInt32LE(rate, 28); tone.writeUInt16LE(1, 32); tone.writeUInt16LE(8, 34)
tone.write('data', 36); tone.writeUInt32LE(rate * SECONDS, 40)
for (let i = 0; i < rate * SECONDS; i += 1) tone[44 + i] = 128 + Math.round(6 * Math.sin(i / 6))

const files = await serveDist(dist)
let downUntil = 0, refused = [], asked = [], slow = false, slowMade = null
const paragraphsOf = chapter => (readChapter(dist, `${BOOK}-${EDITION}`, chapter)?.paragraphs || []).map(raw => typeof raw === 'string' ? raw : raw?.text ?? '')
async function ensure(body) {
  const paragraphs = await Promise.all(body.paragraphs.map(async wanted => {
    const text = paragraphsOf(Number(body.chapter))[wanted.index] ?? ''
    const chunks = core.chunkNarrationTokens(core.narrationTokens(text))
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
      const body = JSON.parse(Buffer.concat(parts).toString())
      // The words said before a chapter ("Chapter 1. Loomings.", kind 'chapter-announcement') are their own request for
      // paragraph 0; only the book's own sentence groups count as asked for here.
      if (body.kind !== 'chapter-announcement') for (const wanted of body.paragraphs) asked.push(`${body.chapter}:${wanted.index}:${wanted.fromChunk ?? 0}`)
      if (slow && body.paragraphs[0].index === 1) await (slowMade ??= new Promise(resolve => setTimeout(resolve, SLOW_MS)))
      // One group a request while they are made on the spot, as the Worker does.
      return json(await ensure(slow ? { ...body, paragraphs: body.paragraphs.slice(0, 1) } : body))
    }
    if (url.pathname === '/api/audio-file') {
      const clip = url.searchParams.get('path')
      if (Date.now() < downUntil) { refused.push(clip); res.writeHead(503); res.end(); return }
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
      downUntil = 0; refused = []; asked = []
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' })
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.fulfill({ status: 404, body: '' }))
      await context.addInitScript(([book, edition]) => {
        localStorage.setItem('tinct:selection-actions-used', '1')
        localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', primaryEdition: edition, voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
        sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: book, primaryEditionKey: edition, savedPlace: { bookId: book, chapterNumber: 1, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
        const heard = window.__heard = [], play = HTMLMediaElement.prototype.play, seen = new WeakSet()
        window.__retry = false
        HTMLMediaElement.prototype.play = function () {
          if (!seen.has(this)) {
            seen.add(this)
            this.addEventListener('timeupdate', () => { if (this.duration > 1 && !this.loop && this.currentTime > 0.2) heard.push({ at: Date.now(), time: this.currentTime, clip: this.src }) })
          }
          return play.call(this)
        }
        setInterval(() => { if ([...document.querySelectorAll('button')].some(button => /^Retry$/.test(button.textContent.trim()) && button.getClientRects().length)) window.__retry = true }, 100)
      }, [BOOK, EDITION])
      const page = await context.newPage()
      try {
        await page.goto(`${origin}/reader?book=${BOOK}&edition=${EDITION}${newReader === '1' ? '&sharedReader=1' : ''}&newReader=${newReader}&layout=phone`, { waitUntil: 'domcontentloaded' })
        await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
        const play = page.locator('[data-testid="nr-header-play"], [data-testid="lab-v2-play"], button[aria-label="Listen"], button[aria-label="Play"]').first()
        for (let i = 0; i < 4 && !await play.isVisible(); i += 1) { await page.waitForTimeout(1500); if (!await play.isVisible()) await page.touchscreen.tap(350, 500) }
        await page.waitForTimeout(1500)
        downUntil = Date.now() + DOWN_MS
        await play.tap()
        await page.waitForFunction(() => window.__heard.length > 2, null, { timeout: 25000 }).catch(() => {})
        const heard = await page.evaluate(() => ({ sound: window.__heard.length, retry: window.__retry }))
        check(`${tag}: the first recording was refused at first`, refused.includes('c1-p0-k0.wav'), `${refused.length} refused`)
        check(`${tag}: the voice starts by itself once recordings can be fetched again`, heard.sound > 2)
        check(`${tag}: Retry is not shown meanwhile`, !heard.retry)
        check(`${tag}: its sentence group is not made anew`, asked.filter(group => group === '1:0:0').length === 1, asked.slice(0, 6).join(' '))
        if (newReader === '1') {
          downUntil = 0; asked = []; slow = true; slowMade = null
          await page.reload({ waitUntil: 'domcontentloaded' })
          await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
          await page.waitForTimeout(1500)
          if (!await play.isVisible()) await page.touchscreen.tap(350, 500)
          await play.tap()
          await page.evaluate(() => {
            const seen = window.__disc = []
            setInterval(() => {
              const disc = document.querySelector('[data-testid="nr-ribbon-play"]')
              if (!disc) return
              const box = disc.getBoundingClientRect(), last = window.__heard.at(-1)
              seen.push({ quiet: last ? Date.now() - last.at : null, ring: disc.classList.contains('is-waiting'), turning: getComputedStyle(disc, '::before').animationName, label: disc.getAttribute('aria-label'), x: Math.round(box.x), cancel: !!document.querySelector('[data-testid="nr-ribbon-cancel"]') })
            }, 100)
          })
          await page.waitForFunction(() => window.__disc.some(at => at.ring), null, { timeout: 15000 }).catch(() => {})
          if (process.env.TINCT_SHOT) await page.screenshot({ path: `${process.env.TINCT_SHOT}-${engine}.png` })
          await page.waitForFunction(() => { const at = window.__disc.findIndex(one => one.ring); return at >= 0 && window.__disc.slice(at).some(one => !one.ring && one.quiet !== null && one.quiet < 400) }, null, { timeout: SLOW_MS + 15000 }).catch(() => {})
          const disc = await page.evaluate(() => window.__disc.filter(at => at.quiet !== null))
          const ringed = disc.filter(at => at.ring)
          check(`${tag}: a wait between two sentences turns a ring round Pause`, ringed.length > 10 && ringed.every(at => at.label === 'Pause' && at.turning === 'nr-ribbon-spin'), `${ringed.length} looks`)
          check(`${tag}: not before a second of silence`, ringed.every(at => at.quiet >= 950), String(Math.min(...ringed.map(at => at.quiet))))
          check(`${tag}: nothing in the ribbon moves, no Cancel`, new Set(disc.map(at => at.x)).size === 1 && disc.every(at => !at.cancel))
          check(`${tag}: the sentence waited for is asked for once`, asked.filter(group => group.startsWith('1:1:')).length === 1, asked.slice(0, 9).join(' '))
          check(`${tag}: the voice goes on by itself and the ring goes`, disc.at(-1)?.ring === false && disc.at(-1).quiet < 1000)
          slow = false
        }
      } catch (error) { check(`${tag}: the reader was reached`, false, String(error).slice(0, 300)) } finally { await context.close() }
    }
  } finally { await browser.close() }
}
server.close(); files.close()
process.exit(failures ? 1 : 0)
