#!/usr/bin/env node
/**
 * A highlight across a page boundary on the phone (owner, 11 Dec 2026, on a real iPhone: "you can't highlight across a
 * page boundary"; DESIGN-RULES.md 11.4a). Two ways, each must save one continuous range:
 *   A. production's own gesture: long-press a word near the page's foot, drag into the foot's zone and hold: the page
 *      turns and the selection runs on; lift on a word near the top of the new page and mark it.
 *   B. a highlight that ends on the last word of a page, then a selection from the first word of the next page: marked,
 *      the two are one highlight.
 * Touch is sent as the page's own pointer events (pointerType "touch"), so it runs the same in WebKit and Chromium.
 * Built dist, every /api/ and every other host stubbed; headless; iPhone 13 profile. Engines: chromium, and webkit
 * with TINCT_PHONE_WEBKIT=1. Run: npm run build && node scripts/check-new-reader-cross-page-highlight.mjs
 */
import { chromium, devices, webkit } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(DIST).catch(error => { console.error(`check-new-reader-cross-page-highlight: ${error.message}`); process.exit(2) })
const engines = [['chromium', chromium], ...(process.env.TINCT_PHONE_WEBKIT === '1' ? [['webkit', webkit]] : [])]
let failed = 0
const ok = (label, pass, detail) => { if (!pass) failed++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${!pass && detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`) }

/** In the page: the words on the page now, with their places and centres. */
const pageWords = () => {
  const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]')
  const passage = wrap && [...wrap.children].find(child => child.classList.contains('lab-passage'))
  return passage ? [...passage.querySelectorAll('[data-testid="lab-word"]')].map(word => {
    const box = word.getBoundingClientRect()
    return { p: Number(word.dataset.paragraphIndex), w: Number(word.dataset.wordIndex), text: word.textContent, x: box.left + box.width / 2, y: box.top + box.height / 2, h: box.height }
  }).filter(word => word.h > 0) : []
}
/** In the page: a pointer event of the reader's finger at (x, y), sent where the finger is. */
const touch = ([type, x, y]) => {
  // As a finger's events: sent to the element under it (the passage takes them as they bubble), the move and the lift
  // to the passage that holds the pointer, as pointer capture does.
  const target = type === 'pointerdown' ? document.elementFromPoint(x, y) : (window.__captured ?? document.elementFromPoint(x, y))
  if (type === 'pointerdown') window.__captured = target?.closest('.lab-passage') ?? null
  target?.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
}
const marks = page => page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-highlights') || '[]').filter(mark => mark.bookId === 'moby-dick'))
const words = page => page.evaluate(pageWords)
const plain = word => /^[a-z]{3,}[,;.]?$/i.test(word.text)

async function open(browser) {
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
  }, handoffAt('moby-dick', 1, 3, 0))
  const page = await context.newPage()
  await page.goto(`${origin}/reader?layout=phone&sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
  await readerReady(page)
  await page.waitForTimeout(2500)
  return { context, page }
}
const send = async (page, steps) => { for (const step of steps) { if (typeof step === 'number') await page.waitForTimeout(step); else await page.evaluate(touch, step) } }
const markIt = async page => {
  await page.getByTestId('nr-selection-bar').waitFor({ timeout: 5000 })
  const colour = page.locator('[data-testid^="nr-selection-color-"]').first()
  if (await colour.count()) await colour.click(); else await page.getByTestId('nr-selection-highlight').click()
  await page.waitForTimeout(600)
}
const span = mark => `${mark.paragraphIndex}:${mark.fromWord}–${mark.endParagraphIndex}:${mark.toWord}`

for (const [name, engine] of engines) {
  const browser = await engine.launch({ headless: true })
  // A. Hold at the foot while selecting.
  {
    const { context, page } = await open(browser)
    const first = await words(page)
    const bottom = Math.max(...first.map(word => word.y))
    const start = first.filter(word => plain(word) && word.y < bottom - 60 && word.y > bottom - 120).at(-1)
    const foot = await page.evaluate(() => { const wrap = document.querySelector('.lab-page-wrap[data-nr-surface]'); const passage = [...wrap.children].find(c => c.classList.contains('lab-passage')); return passage.getBoundingClientRect().bottom })
    await send(page, [['pointerdown', start.x, start.y], 400, ['pointermove', start.x - 20, start.y + 4], 80, ['pointermove', 190, foot - 12], 60, ['pointermove', 192, foot - 11], 900, ['pointermove', 193, foot - 10], 700])
    const second = await words(page)
    const turned = second[0] && (second[0].p !== first[0].p || second[0].w !== first[0].w)
    ok(`${name} A: holding the selection at the page's foot turns the page`, !!turned, { before: first[0], after: second[0] })
    const end = second.filter(plain).find(word => word.y > second[0].y + 30)
    if (turned && end) {
      await send(page, [['pointermove', end.x, end.y], 120, ['pointermove', end.x + 1, end.y], 120, ['pointerup', end.x + 1, end.y]])
      await markIt(page)
      const saved = await marks(page)
      const one = saved.length === 1 ? saved[0] : null
      ok(`${name} A: marked, one highlight from "${start.text}" on the first page to "${end.text}" on the next`,
        !!one && one.paragraphIndex * 1e4 + one.fromWord <= start.p * 1e4 + start.w && one.endParagraphIndex * 1e4 + one.toWord > end.p * 1e4 + end.w
          && one.endParagraphIndex * 1e4 + one.toWord > first.at(-1).p * 1e4 + first.at(-1).w,
        { saved: saved.map(span), start, end })
    } else ok(`${name} A: a word to end on`, false)
    await context.close()
  }
  // B. A highlight to the page's last word, then the next page's first words.
  {
    const { context, page } = await open(browser)
    const first = await words(page)
    const last = first.at(-1)
    const from = first.filter(word => word.y === last.y || Math.abs(word.y - last.y) < 2)[0]
    await send(page, [['pointerdown', from.x, from.y], 400, ['pointermove', from.x + 4, from.y], 60, ['pointermove', last.x, last.y], 120, ['pointermove', last.x + 1, last.y], 120, ['pointerup', last.x + 1, last.y]])
    await markIt(page)
    const before = await marks(page)
    ok(`${name} B: a highlight ends on the page's last word`, before.length === 1 && before[0].endParagraphIndex === last.p && before[0].toWord === last.w + 1, { saved: before.map(span), last })
    await page.mouse.click(10, 300).catch(() => {})
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(1800)
    const second = await words(page)
    const head = second[0], to = second.filter(word => Math.abs(word.y - head.y) < 2).at(-1)
    await send(page, [['pointerdown', head.x, head.y], 400, ['pointermove', head.x + 4, head.y], 60, ['pointermove', to.x, to.y], 120, ['pointermove', to.x + 1, to.y], 120, ['pointerup', to.x + 1, to.y]])
    await markIt(page)
    const after = await marks(page)
    const one = after.length === 1 ? after[0] : null
    ok(`${name} B: marked, the next page's first line joins it: one highlight across the two pages`,
      !!one && one.paragraphIndex === before[0]?.paragraphIndex && one.fromWord === before[0]?.fromWord && one.endParagraphIndex === to.p && one.toWord === to.w + 1,
      { saved: after.map(span), head, to })
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
