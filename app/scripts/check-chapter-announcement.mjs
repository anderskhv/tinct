#!/usr/bin/env node
/**
 * The spoken chapter announcement ("Chapter 1. Loomings.", Anders, 29 Dec 2026), on a built app in the new design,
 * in a real browser with a real media element. Narration and its recordings are answered here (quiet stand-in tones);
 * nothing leaves the machine and nothing is paid for.
 *
 *   1. Play in the middle of a chapter: no announcement is asked for or heard; going on into the next chapter, its
 *      announcement plays first, then a rest, then that chapter's first sentence.
 *   2. Play at the very start of a chapter: its announcement first, then its first sentence.
 *   3. Jump to another chapter's start while listening (Contents): that chapter's announcement, then its first sentence.
 *   4. The announcement fails (the server answers 500): the chapter's first sentence plays; no Retry.
 * (That it is never painted, counted in the chapter's length or saved as a place is pinned by useLabListen.announcement.test.tsx.)
 *
 *   node scripts/check-chapter-announcement.mjs [--engines chromium,webkit]   (TINCT_DIST=<dir> for another build)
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
const BOOK = 'pinocchio', EDITION = 'modern-en', SECONDS = 1.2, CUE_SECONDS = 1
const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const work = await fs.mkdtemp(path.join(os.tmpdir(), 'chapter-announcement-'))
const corePath = path.join(work, 'narrationCore.mjs')
await build({ entryPoints: [path.resolve('src/narration/narrationCore.ts')], bundle: true, format: 'esm', platform: 'node', outfile: corePath, logLevel: 'error' })
const core = await import(pathToFileURL(corePath).href)
await fs.rm(work, { recursive: true, force: true })

/**
 * A quiet tone whose length in samples names the recording, so the page can tell what it hears even from a
 * downloaded copy (a blob: link): an announcement is 8000 + 8 x chapter samples, a sentence group
 * 9600 + 800 x chapter + 8 x paragraph.
 */
function wav(samples) {
  const rate = 8000, tone = Buffer.alloc(44 + samples)
  tone.write('RIFF', 0); tone.writeUInt32LE(36 + samples, 4); tone.write('WAVEfmt ', 8); tone.writeUInt32LE(16, 16)
  tone.writeUInt16LE(1, 20); tone.writeUInt16LE(1, 22); tone.writeUInt32LE(rate, 24); tone.writeUInt32LE(rate, 28); tone.writeUInt16LE(1, 32); tone.writeUInt16LE(8, 34)
  tone.write('data', 36); tone.writeUInt32LE(samples, 40)
  for (let i = 0; i < samples; i += 1) tone[44 + i] = 128 + Math.round(6 * Math.sin(i / 6))
  return tone
}
const toneFor = clip => {
  const cue = /^announce-c(\d+)\.wav$/.exec(clip)
  if (cue) return wav(8000 + 8 * Number(cue[1]))
  const group = /^c(\d+)-p(\d+)-k\d+\.wav$/.exec(clip)
  return wav(9600 + 800 * Number(group?.[1] ?? 0) + 8 * (Number(group?.[2] ?? 0) % 100))
}

const files = await serveDist(dist)
let announced = [], failAnnouncement = false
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
  const json = (value, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(value)) }
  try {
    if (url.pathname === '/api/narration/voices') return json({ enabled: true, provider: 'grok', model: 'mock', voices: [{ key: 'f', label: 'Ara', persona: 'female' }, { key: 'm', label: 'Helios', persona: 'male' }] })
    if (url.pathname === '/api/narration/ensure') {
      const parts = []
      for await (const part of req) parts.push(part)
      const body = JSON.parse(Buffer.concat(parts).toString())
      if (body.kind === 'chapter-announcement') {
        announced.push(Number(body.chapter))
        // Words never come from the request: only the chapter.
        if (body.paragraphs?.length !== 1 || body.paragraphs[0].index !== 0 || 'text' in body) return json({ error: 'Invalid chapter announcement' }, 400)
        if (failAnnouncement) return json({ error: 'boom' }, 500)
        return json({ paragraphs: [{ paragraph: 0, status: 'ready', textHash: 'cue', chunkCount: 1, readyChunks: 1, duration: CUE_SECONDS, words: null, timingsUsable: true,
          chunks: [{ index: 0, wordFrom: 0, wordTo: 2, ready: true, duration: CUE_SECONDS, words: [], timingsUsable: true, url: `/api/audio-file?path=announce-c${body.chapter}.wav` }] }] })
      }
      if (body.kind) return json({ error: 'Unknown narration kind' }, 400)
      return json(await ensure(body))
    }
    if (url.pathname === '/api/audio-file') {
      const clip = url.searchParams.get('path') || ''
      const tone = toneFor(clip)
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
const lastParagraph = chapter => paragraphsOf(chapter).length - 1
/** The recordings heard, in order, each once (from the element's clock moving). */
const heardOrder = page => page.evaluate(() => window.__heard.map(item => item.clip))

async function open(browser, chapter, paragraph) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.fulfill({ status: 404, body: '' }))
  await context.addInitScript(([book, edition, place]) => {
    localStorage.setItem('tinct:selection-actions-used', '1')
    localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'light', primaryEdition: edition, voicePersona: 'female', voicePersonaChosen: true, audioSpeed: 1 }))
    sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: book, primaryEditionKey: edition, savedPlace: { bookId: book, chapterNumber: place[0], paragraphIndex: place[1], wordIndex: 0, page: 0 } }))
    const heard = window.__heard = [], play = HTMLMediaElement.prototype.play, seen = new WeakSet()
    window.__retry = false
    // The recording, by its length (see toneFor).
    const name = element => {
      const samples = Math.round(element.duration * 8000)
      if (!Number.isFinite(samples)) return ''
      if (samples < 9600) return `announce-c${(samples - 8000) / 8}.wav`
      const chapter = Math.floor((samples - 9600) / 800)
      return `c${chapter}-p${((samples - 9600) % 800) / 8}`
    }
    HTMLMediaElement.prototype.play = function () {
      if (!seen.has(this)) {
        seen.add(this)
        this.addEventListener('timeupdate', () => {
          if (this.loop || !(this.currentTime > 0.05)) return
          // Downloaded copies play from blob: links: the recording is named by its length.
          const clip = name(this)
          if (!clip) return
          if (heard.at(-1)?.clip !== clip) heard.push({ clip, at: Date.now() })
          heard.at(-1).end = Date.now()
        })
      }
      return play.call(this)
    }
    setInterval(() => { if ([...document.querySelectorAll('button')].some(button => /^Retry$/.test(button.textContent.trim()) && button.getClientRects().length)) window.__retry = true }, 100)
  }, [BOOK, EDITION, [chapter, paragraph]])
  const page = await context.newPage()
  await page.goto(`${origin}/reader?book=${BOOK}&edition=${EDITION}&sharedReader=1&newReader=1&layout=desktop`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
  await page.waitForTimeout(1500)
  return { context, page }
}
async function play(page) {
  const button = page.locator('[data-testid="nr-header-play"], [data-testid="lab-v2-play"], button[aria-label="Listen"], button[aria-label="Play"]').first()
  for (let i = 0; i < 4 && !await button.isVisible(); i += 1) { await page.mouse.move(640, 4); await page.waitForTimeout(800) }
  await button.click()
}

for (const engine of ENGINES) {
  const browser = await markInternal(engine === 'webkit' ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] }))
  try {
    // 1. Mid-chapter Play, then on into chapter 2.
    {
      announced = []; failAnnouncement = false
      const tag = `${engine}: mid-chapter Play and on into the next chapter`
      const last = lastParagraph(1)
      const { context, page } = await open(browser, 1, Math.max(0, last - 1))
      try {
        await play(page)
        await page.waitForFunction(() => window.__heard.some(item => item.clip.startsWith('c2-p0')), null, { timeout: 60000 }).catch(() => {})
        const order = await heardOrder(page)
        const first = order[0] || ''
        check(`${tag}: Play mid-chapter starts in the chapter, unannounced`, /^c1-p[1-9]/.test(first), order.slice(0, 3).join(' '))
        check(`${tag}: chapter 1's announcement was never asked for`, !announced.includes(1), announced.join(','))
        const cue = order.indexOf('announce-c2.wav'), next = order.findIndex(clip => clip.startsWith('c2-p0'))
        check(`${tag}: chapter 2's announcement plays before its first sentence`, cue >= 0 && next === cue + 1, order.join(' '))
        const timing = await page.evaluate(() => { const items = window.__heard; const a = items.find(item => item.clip === 'announce-c2.wav'); const b = items.find(item => item.clip.startsWith('c2-p0')); return a && b ? b.at - a.end : null })
        check(`${tag}: a short rest follows it`, timing !== null && timing >= 450, `${timing} ms`)
        check(`${tag}: no Retry`, !await page.evaluate(() => window.__retry))
      } catch (error) { check(`${tag}: reached`, false, String(error).slice(0, 300)) } finally { await context.close() }
    }
    // 2. Play at a chapter's very start; 3. then jump to another chapter's start while listening.
    {
      announced = []; failAnnouncement = false
      const tag = `${engine}: Play at a chapter's start, then a jump`
      const { context, page } = await open(browser, 3, 0)
      try {
        await play(page)
        await page.waitForFunction(() => window.__heard.some(item => item.clip.startsWith('c3-p0')), null, { timeout: 30000 }).catch(() => {})
        let order = await heardOrder(page)
        check(`${tag}: its announcement first, then its first sentence`, order[0] === 'announce-c3.wav' && (order[1] || '').startsWith('c3-p0'), order.slice(0, 3).join(' '))
        check(`${tag}: asked for once`, announced.filter(n => n === 3).length === 1, announced.join(','))
        // The new design keeps the voice where it is while another chapter is browsed ("Back to the voice"): the
        // listener pauses, goes to chapter 6 in Contents, and plays from its start.
        await page.click('[data-testid="nr-ribbon-play"]')
        await page.waitForTimeout(500)
        const paused = (await heardOrder(page)).length
        await page.mouse.move(640, 4); await page.waitForTimeout(600)
        await page.click('[data-testid="nr-header-chapter"]'); await page.waitForTimeout(900)
        await page.click('[data-testid="nr-contents-row"][data-chapter="6"]')
        await page.waitForTimeout(2000)
        await play(page)
        await page.waitForFunction(() => window.__heard.some(item => item.clip.startsWith('c6-p0')), null, { timeout: 30000 }).catch(() => {})
        order = (await heardOrder(page)).slice(paused)
        check(`${tag}: after the jump, chapter 6's announcement, then its first sentence`, order[0] === 'announce-c6.wav' && (order[1] || '').startsWith('c6-p0'), order.slice(0, 3).join(' '))
        await page.waitForTimeout(400)
      } catch (error) { check(`${tag}: reached`, false, String(error).slice(0, 300)) } finally { await context.close() }
    }
    // 4. A failed announcement.
    {
      announced = []; failAnnouncement = true
      const tag = `${engine}: a failed announcement`
      const { context, page } = await open(browser, 4, 0)
      try {
        await play(page)
        await page.waitForFunction(() => window.__heard.some(item => item.clip.startsWith('c4-p0')), null, { timeout: 30000 }).catch(() => {})
        const order = await heardOrder(page)
        check(`${tag}: was asked for`, announced.includes(4), announced.join(','))
        check(`${tag}: the chapter's first sentence plays`, (order[0] || '').startsWith('c4-p0'), order.slice(0, 3).join(' '))
        check(`${tag}: no Retry`, !await page.evaluate(() => window.__retry))
      } catch (error) { check(`${tag}: reached`, false, String(error).slice(0, 300)) } finally { await context.close() }
    }
  } finally { await browser.close() }
}
server.close(); files.close()
process.exit(failures ? 1 : 0)
