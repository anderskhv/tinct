#!/usr/bin/env node
/**
 * Turning an iPad never leaves the reader with an empty book (27 Dec 2026). A library chapter is laid out whole for the
 * page's new shape before its text shows; the book stood blank meanwhile (6 s for a short chapter, 19 s for a long one
 * in WebKit).
 *   T1  While a turned chapter is laid out, the loading page's bars stand on it: the page is never empty of both text
 *       and bars for more than GRACE ms (the bars wait 400 ms, so that a quick turn does not flash).
 *   T2  Afterwards the reader's own word is on the page, the bars are gone, and the stored place has not changed;
 *       the same after turning back, and after turning there and back at once.
 *   T3  A phone turned sideways (Scroll) and back upright in a long chapter never shows a page without the reader's own
 *       word: it waits behind the bars. It showed an estimated page, far from the place, until the chapter was laid out.
 * In T1 and T2 the browser names itself as an iPad does: upright it reads Scroll, sideways the open book.
 * One pixel per point: WebKit on Linux draws in software, and at an iPad's two it took seconds to draw the open book
 * itself, bars or not, which says nothing of the layout tested here.
 * `sharedReader=1`: a pull request is built without the switch the release is built with, and showed another reader.
 * Built dist on 127.0.0.1; other hosts stubbed; headless.
 *
 *   node scripts/check-new-reader-turn-wait.mjs     (READER_ENGINES=webkit,chromium)
 */
import * as playwright from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const UP = { width: 834, height: 1194 }, SIDE = { width: 1194, height: 834 }
const BOOK = 'frankenstein', CHAPTER = 28, PARAGRAPH = 12, GRACE = 1500
const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist')))
const results = []
const ok = (label, pass, detail) => { results.push(!!pass); console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

const state = page => page.evaluate(book => {
  const root = document.querySelector('[data-testid="lab-root"]')
  const words = [...document.querySelectorAll('.lab-hearing-word[data-paragraph-index]')].filter(word => {
    if (word.closest('.lab-page-measure, .nr-leaf-layer')) return false
    const r = word.getBoundingClientRect()
    return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 40 && r.bottom <= innerHeight && getComputedStyle(word).visibility === 'visible'
  }).map(word => Number(word.dataset.paragraphIndex) * 100000 + Number(word.dataset.wordIndex))
  const [paragraph, word] = String(root?.dataset.place ?? '').split(':').map(Number)
  const stored = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books?.[book]
  return { width: innerWidth, ready: root?.dataset.readerReady === 'true', place: root?.dataset.place, stored: stored && `${stored.chapterNumber}:${stored.paragraphIndex}:${stored.wordIndex}`,
    words: words.length, holds: Math.min(...words) <= paragraph * 100000 + word && paragraph * 100000 + word <= Math.max(...words), bars: document.querySelectorAll('.nr-loading-leaf').length }
}, BOOK)

async function settled(page, width) {
  let last = ''
  for (let i = 0; i < 400; i++) {
    const now = await state(page), key = JSON.stringify(now)
    if (now.width === width && now.ready && now.words > 20 && key === last) return now
    last = key
    await page.waitForTimeout(400)
  }
  return state(page)
}

/** In the page: how long it showed neither text nor bars, and whether bars were seen, from now until it is read. */
const watch = page => page.evaluate(() => {
  const seen = window.__turn = { longest: 0, bars: false }
  let since = null
  const text = () => [...document.querySelectorAll('article.lab-passage')].some(passage => !passage.closest('.lab-page-measure') && getComputedStyle(passage).visibility === 'visible' && passage.querySelector('.lab-hearing-word'))
    || !!document.querySelector('[data-testid="continuous-reader"] .lab-hearing-word')
  const look = () => {
    const bars = [...document.querySelectorAll('.nr-loading-leaf')].some(leaf => getComputedStyle(leaf).visibility === 'visible')
    const now = performance.now()
    if (bars) seen.bars = true
    if (bars || text()) since = null
    else { since ??= now; seen.longest = Math.max(seen.longest, Math.round(now - since)) }
    if (window.__turn === seen) setTimeout(look, 50)
  }
  look()
})

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch({ headless: true })
  try {
    const context = await readerContext(browser, origin, { viewport: UP, userAgent: IPAD, scale: 1, init: { handoff: handoffAt(BOOK, CHAPTER, PARAGRAPH) } })
    await context.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' })
      Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 })
    })
    const page = await context.newPage()
    await page.goto(`${origin}/reader?sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(page)
    const start = await settled(page, UP.width)
    const same = now => now.holds && now.bars === 0 && now.stored === start.stored && now.place === start.place
    await watch(page)
    await page.setViewportSize(SIDE)
    const side = await settled(page, SIDE.width)
    const turn = await page.evaluate(() => window.__turn)
    ok(`${engine} T1 the first turn sideways is never empty of text and bars`, turn.longest <= GRACE, turn)
    ok(`${engine} T2 turned sideways, the same place`, same(side), { start, side })
    await page.setViewportSize(UP)
    const back = await settled(page, UP.width)
    ok(`${engine} T2 turned back, the same place`, same(back), back)
    await page.setViewportSize(SIDE); await page.waitForTimeout(250); await page.setViewportSize(UP)
    const quick = await settled(page, UP.width)
    ok(`${engine} T2 there and back at once, the same place`, same(quick), quick)
    await context.close()

    const phone = await readerContext(browser, origin, { phone: true, userAgent: IPHONE, init: { handoff: handoffAt(BOOK, CHAPTER, 60) } })
    const small = await phone.newPage()
    await small.goto(`${origin}/reader?sharedReader=1&newReader=1`, { waitUntil: 'domcontentloaded' })
    await readerReady(small)
    const upright = await settled(small, 390)
    await small.setViewportSize({ width: 844, height: 390 })
    await settled(small, 844)
    await small.evaluate(() => {
      const seen = window.__wrong = { samples: 0, wrong: 0, page: '' }
      const look = () => {
        const passage = [...document.querySelectorAll('article.lab-passage')].find(node => !node.closest('.lab-page-measure, .nr-slide-layer'))
        if (innerWidth === 390 && passage && !document.querySelector('[data-testid="continuous-reader"]') && getComputedStyle(passage).visibility === 'visible') {
          const words = [...passage.querySelectorAll('.lab-hearing-word[data-paragraph-index]')].map(word => Number(word.dataset.paragraphIndex) * 100000 + Number(word.dataset.wordIndex))
          const [paragraph, word] = document.querySelector('[data-testid="lab-root"]').dataset.place.split(':').map(Number), own = paragraph * 100000 + word
          seen.samples += 1
          if (words.length && !(Math.min(...words) <= own && own <= Math.max(...words))) { seen.wrong += 1; seen.page ||= `${words[0]}-${words.at(-1)} for ${own}` }
        }
        requestAnimationFrame(look)
      }
      look()
    })
    await small.setViewportSize({ width: 390, height: 844 })
    const again = await settled(small, 390)
    const wrong = await small.evaluate(() => window.__wrong)
    ok(`${engine} T3 a phone turned back upright shows no other page first`, wrong.samples > 0 && wrong.wrong === 0, wrong)
    ok(`${engine} T3 and the same place`, again.holds && again.stored === upright.stored, { upright, again })
    await phone.close()
  } finally { await browser.close() }
}
close()
console.log(`${results.filter(Boolean).length}/${results.length} passed`)
process.exit(results.every(Boolean) ? 0 : 1)
