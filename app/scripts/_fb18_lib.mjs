// Records reader → back → library. usage: node _fb18_lib.mjs <outdir> [throttleMs]
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const [OUT, slow = '0'] = process.argv.slice(2)
const ORIGIN = 'http://127.0.0.1:3317'
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', recordVideo: { dir: OUT, size: { width: 1440, height: 900 } } })
const log = []
await context.route('**/*', async route => {
  const url = new URL(route.request().url())
  if (url.origin !== ORIGIN) { if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} }); return route.fulfill({ status: 404, body: '' }) }
  if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 404, json: {} })
  if (globalThis.__inLibrary) log.push([Date.now() - globalThis.__t0, route.request().resourceType(), url.pathname.slice(0, 90)])
  if (Number(slow) && globalThis.__inLibrary && /\.(webp|jpg|jpeg|png|avif)$/.test(url.pathname)) await new Promise(r => setTimeout(r, Number(slow)))
  return route.continue()
})
await context.addInitScript(() => {
  localStorage.setItem('tinct:selection-actions-used', '1')
  if (!sessionStorage.getItem('qa:handoff-set')) {
    sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'web-en', savedPlace: { bookId: 'bible', chapterNumber: 1156, paragraphIndex: 0, wordIndex: 0, page: 0 } }))
    sessionStorage.setItem('qa:handoff-set', '1')
  }
})
const page = await context.newPage()
page.on('pageerror', e => console.log('pageerror', e.message))
await page.goto(`${ORIGIN}/reader?layout=desktop&view=two-page&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
await page.waitForTimeout(Number(process.env.IDLE_MS || 6000))
const started = Date.now()
globalThis.__inLibrary = true; globalThis.__t0 = Date.now()
await page.click('[data-testid="nr-header-back"]')
await page.waitForURL(/library/, { timeout: 20000 }).catch(() => console.log('no library url', page.url()))
await page.waitForTimeout(5000)
console.log('url', page.url())
console.log(log.filter(r => /image|font/.test(r[1]) || /scene|room|hero/.test(r[2])).map(r => r.join(' ')).slice(0, 40).join('\n'))
const video = page.video(); await context.close()
const file = await video.path()
execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'fps=25', path.join(OUT, 'f-%03d.png')])
console.log('frames', fs.readdirSync(OUT).filter(f => f.startsWith('f-')).length, 'reader ms before back', started - 0)
await browser.close()
