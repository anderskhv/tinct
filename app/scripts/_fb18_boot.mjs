// Records the reader's boot as a video and cuts it into frames. usage: node _fb18_boot.mjs <outdir> [bookId chapter edition theme]
import { chromium } from '@playwright/test'
import path from 'node:path'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
const [OUT, bookId = 'bible', chapter = '11', edition = 'web-en', theme = 'book', query = ''] = process.argv.slice(2)
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true })
const { origin, close } = await serveDist(path.resolve('dist'))
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', recordVideo: { dir: OUT, size: { width: 1440, height: 900 } } })
await context.route('**/*', route => { const url = new URL(route.request().url()); if (url.origin === origin) return route.continue(); if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} }); return route.fulfill({ status: 404, body: '' }) })
await context.addInitScript(extra => {
  localStorage.setItem('tinct:selection-actions-used', '1')
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: extra.theme, primaryEdition: extra.handoff.primaryEditionKey, seenOnce: { 'intro:device': true } }))
  if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(extra.handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
  window.__log = []
  const t0 = performance.now()
  const note = what => window.__log.push([Math.round(performance.now() - t0), what])
  new MutationObserver(() => {
    const lab = document.querySelector('.lab[data-new-reader="1"]'), book = document.querySelector('.nr-book'), root = document.querySelector('[data-testid="lab-root"]')
    const s = JSON.stringify({ lab: !!lab, settled: lab?.dataset.nrSettled, plate: book?.dataset.nrPlate, ready: root?.dataset.readerReady, words: document.querySelectorAll('.lab-page-wrap [data-testid="lab-word"]').length, folio: document.querySelector('.nr-folio')?.textContent, hold: document.documentElement.getAttribute('data-nr-enter') })
    if (window.__last !== s) { window.__last = s; note(s) }
  }).observe(document, { subtree: true, childList: true, attributes: true })
}, { handoff: handoffAt(bookId, Number(chapter), 0, 0, edition), theme })
const page = await context.newPage()
page.on('pageerror', e => console.log('pageerror', e.message))
await page.goto(`${origin}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1${query}`, { waitUntil: 'commit', referer: `${origin}/library?sharedReader=1` })
await readerReady(page)
await page.waitForTimeout(3000)
console.log((await page.evaluate(() => window.__log)).map(r => r.join(' ')).join('\n'))
const video = page.video()
await context.close()
const file = await video.path()
execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'fps=25', path.join(OUT, 'f-%03d.png')])
await browser.close(); close()
console.log('frames', fs.readdirSync(OUT).filter(f => f.startsWith('f-')).length)
