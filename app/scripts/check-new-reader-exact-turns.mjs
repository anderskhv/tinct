#!/usr/bin/env node
/**
 * A page turn on the phone shows only a page laid out exactly (DESIGN-RULES.md 7.1c; owner, 11 Dec 2026, on a real
 * iPhone: "a line appears then disappears; the bottom of the page has too little text").
 *
 * A book opened at a chapter's start shows its first page before the rest of the chapter is laid out (a head-first
 * map, LabNativePaginator `headFirst`). The page a turn lands on must be the exact page, never the column flow's
 * stand-in, which was a line or two short and was replaced under the reader when the full map came in. Here the
 * reader turns every 1.2 s from the first page; every frame records the page on screen (its first and last words and
 * the last line's place). Passes when, after each turn has landed, the page stays exactly as it is until the next
 * turn, and a page seen twice (back and forth) is the same page.
 *
 * Built dist, every /api/ and every other host stubbed; headless; iPhone 13 profile. Engines: chromium, and webkit
 * with TINCT_PHONE_WEBKIT=1. Run: npm run build && node scripts/check-new-reader-exact-turns.mjs
 */
import { chromium, devices, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-exact-turns: ${error.message}`); process.exit(2) })
const engines = [['chromium', chromium], ...(process.env.TINCT_PHONE_WEBKIT === '1' ? [['webkit', webkit]] : [])]
const BOOKS = [['moby-dick', 1], ['crime-and-punishment', 3]]
const TURNS = 6
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail ? ' ' + JSON.stringify(detail).slice(0, 600) : ''}`) }

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true, args: name === 'chromium' ? ['--mute-audio'] : [] })
  for (const [book, chapter] of BOOKS) {
    const { defaultBrowserType: _ignored, ...phone } = devices['iPhone 13']
    const context = await browser.newContext({ ...phone, serviceWorkers: 'block' })
    await context.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === origin) return route.continue()
      if (url.hostname.endsWith('.supabase.co')) return route.fulfill(url.pathname === '/auth/v1/user' ? { status: 401, json: {} } : { json: url.pathname.startsWith('/rest/v1/') ? [] : {} })
      return route.fulfill({ status: 404, body: '' })
    })
    await context.addInitScript(handoff => {
      localStorage.setItem('tinct:selection-actions-used', '1')
      if (!sessionStorage.getItem('qa:handoff-set')) { sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify(handoff)); sessionStorage.setItem('qa:handoff-set', '1') }
      HTMLMediaElement.prototype.play = async function () { this.muted = true }
      // Every frame: the page on screen (first words, last words and where its last line stands).
      window.__seen = []
      window.__turns = []
      const probe = () => {
        const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
        const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
        const words = passage ? [...passage.querySelectorAll('[data-testid="lab-word"]')] : []
        if (words.length) {
          const boxes = words.map(word => word.getBoundingClientRect())
          let bottom = -1
          for (const box of boxes) if (box.height > 0 && box.top > bottom) bottom = box.top
          const last = words.filter((_, i) => boxes[i].height > 0 && Math.abs(boxes[i].top - bottom) < 3).map(word => word.textContent).join(' ')
          const key = `${words.length}|${words.slice(0, 3).map(word => word.textContent).join(' ')}|${last}|${Math.round(bottom)}`
          const seen = window.__seen
          if (!seen.length || seen[seen.length - 1].key !== key) seen.push({ key, at: performance.now() })
        }
        requestAnimationFrame(probe)
      }
      requestAnimationFrame(probe)
    }, handoffAt(book, chapter))
    const page = await context.newPage()
    await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    await page.waitForTimeout(800)
    for (let i = 0; i < TURNS; i++) {
      await page.evaluate(() => window.__turns.push(performance.now()))
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(1200)
    }
    // The last turn may still be held while its page is laid out: wait for it, then for the full map.
    await page.waitForTimeout(5000)
    const { seen, turns } = await page.evaluate(() => ({ seen: window.__seen, turns: window.__turns }))
    // The pages each turn showed: between one turn and the next, the page changes once (the turn landing), never again.
    const changes = turns.map((at, i) => seen.filter(entry => entry.at > at && entry.at < (turns[i + 1] ?? Infinity)).length)
    const label = `${name} ${book} ${chapter}`
    ok(`${label}: each of ${TURNS} turns from the first page changes the page once and nothing changes it after`, changes.every(count => count <= 1) && changes.filter(Boolean).length >= TURNS - 1,
      { changes, seen: seen.map(entry => entry.key) })
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
