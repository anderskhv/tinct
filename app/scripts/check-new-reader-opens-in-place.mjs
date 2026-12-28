/**
 * Scroll opens at the start of the chapter the reader was in, also when the new reader's own files arrive after the
 * page has landed, and a first small scroll saves that chapter, never the end of the one before (28 Dec 2026: Safari on
 * a phone held sideways opened Revelation 14 on the end of 13, and the first scroll saved 13 as the place).
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-opens-in-place.mjs
 */
import * as playwright from '@playwright/test'
import { readerContext, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const SIZES = [
  ['phone sideways', { phone: true, userAgent: IPHONE, viewport: { width: 750, height: 296 } }, { width: 874, height: 296 }],
  ['desktop Scroll', { viewport: { width: 1280, height: 800 } }, null],
]
const newReader = process.env.NEW_READER ?? '1'
let failed = 0
const say = (ok, text) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`) }
for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const [name, options, then] of SIZES) for (const late of [0, 1500]) for (const word of [0, 40]) {
    const context = await readerContext(browser, origin, { ...options, init: {
      local: { 'tinct:reader-desktop-layout': JSON.stringify({ bible: 'margin' }) },
      handoff: { kind: 'open-reader', bookId: 'bible', primaryEditionKey: 'bsb-en', savedPlace: { bookId: 'bible', chapterNumber: 1181, paragraphIndex: 0, wordIndex: word, page: 0 } } } })
    let held = 0
    // The files the new reader's core waits for, held back until the page has landed.
    if (late) await context.route(/assets\/(?:NrFrontispiece-.*|index-.*)\.css/, async route => {
      const response = await route.fetch(), body = await response.text()
      if (/nr-title-engraving|nr-frontispiece/.test(body) && body.length < 40000) { held += 1; await new Promise(done => setTimeout(done, late)) }
      await route.fulfill({ response, body })
    })
    const page = await context.newPage()
    await page.goto(`${origin}/reader?sharedReader=1&newReader=${newReader}`)
    await page.waitForSelector('.lab[data-reader-ready="true"] [data-testid=continuous-reader]', { timeout: 40000 }).catch(() => {})
    await page.waitForTimeout(late + 1500)
    if (then) { await page.setViewportSize(then); await page.waitForTimeout(1500) }
    const see = () => page.evaluate(() => {
      const host = document.querySelector('[data-testid=continuous-reader]'), top = host.getBoundingClientRect().top
      const live = document.querySelector('.lab').dataset.chapter
      const saved = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')
      const book = saved && Object.values(saved.books)[0]
      const block = host.querySelector('[data-book-scroll-chapter="1181"]')
      return { live, saved: book && `${book.chapterNumber}:${book.paragraphIndex}:${book.wordIndex}`, chapterTop: Math.round(block.getBoundingClientRect().top - top), foot: host.clientHeight }
    })
    const where = `${engine} ${name}${late ? ', files late' : ''}, word ${word}`
    const opened = await see()
    if (late && newReader === '1') say(held > 0, `${where}: the files were held back (${held})`)
    say(opened.live === '1181' && opened.saved?.startsWith('14:0:') && opened.chapterTop <= 40, `${where}: opens on its chapter, nothing of the one before above it ${JSON.stringify(opened)}`)
    await page.evaluate(async () => {
      const host = document.querySelector('[data-testid=continuous-reader]')
      for (let i = 0; i < 6; i += 1) { host.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 6 })); host.dispatchEvent(new Event('touchmove', { bubbles: true })); host.scrollBy(0, 6); await new Promise(done => setTimeout(done, 60)) }
    })
    await page.waitForTimeout(1800)
    const read = await see()
    say(read.live === '1181' && read.saved?.startsWith('14:0:'), `${where}: a small scroll saves its own chapter ${JSON.stringify(read)}`)
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
