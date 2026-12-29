#!/usr/bin/env node
/**
 * A direct link whose page is loaded again after its book has left the address and before its first place is saved opens the
 * link again, never the book read before it (28 Dec 2026), and no place is lost by it. Both readers:
 *   other    another book read before, the link's own never opened
 *   begun    the link's book has an older place of its own as well
 * Then a page is turned and the page loaded once more: the place read to, not the link's, opens.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> NR=1,0 node scripts/check-link-reloaded-at-once.mjs
 */
import * as playwright from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'

const { origin, close } = await serveDist(path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')))
const sleep = ms => new Promise(done => setTimeout(done, ms))
let failures = 0
const say = (ok, text, detail) => { if (!ok) failures += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 700)}`) }
const look = page => page.evaluate(() => {
  const lab = document.querySelector('[data-testid="lab-root"]'), books = JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books ?? {}
  return { shown: `${lab.dataset.bookId} ${lab.dataset.chapter}:${lab.dataset.place}`, saved: Object.fromEntries(Object.entries(books).map(([id, at]) => [id, [at.sequentialChapter, at.paragraphIndex, at.wordIndex].join(':')])) }
})

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const reader of (process.env.NR || '1,0').split(',')) for (const name of ['other', 'begun']) {
    const label = `${engine} ${reader === '1' ? 'new' : 'today'} ${name}`, context = await readerContext(browser, origin, { scale: 1, viewport: { width: 1440, height: 900 } }), page = await context.newPage()
    const link = (book, chapter) => page.goto(`${origin}/reader?sharedReader=1&newReader=${reader}&view=two-page&layout=desktop&book=${book}&chapter=${chapter}`).catch(() => {})
    const read = async (book, chapter) => { await link(book, chapter); await readerReady(page); await sleep(3000); await page.keyboard.press('ArrowRight'); await sleep(2000) }
    try {
      if (name === 'begun') await read('the-prince', 6)
      await read('frankenstein', 2)
      const before = await look(page)
      // Loaded again the moment the link's book has left the address: no place of it is saved yet.
      await page.addInitScript(() => {
        const replace = history.replaceState
        history.replaceState = function (...args) {
          const had = location.search.includes('book=the-prince'); replace.apply(this, args)
          if (had && !location.search.includes('book=') && !sessionStorage.cut) { sessionStorage.cut = JSON.stringify(Object.keys(JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books ?? {})); location.reload() }
        }
      })
      await link('the-prince', 4); await sleep(1500); await readerReady(page); await sleep(3500)
      const cut = await page.evaluate(() => sessionStorage.cut), at = await look(page)
      say(!!cut && !!before.saved.frankenstein && /^the-prince 4:/.test(at.shown) && at.saved.frankenstein === before.saved.frankenstein, `${label}: the link's chapter opens, the other book's place untouched`, { cut, before, at })
      await page.keyboard.press('ArrowRight'); await sleep(2000); const on = await look(page)
      await page.reload(); await readerReady(page); await sleep(3500); const again = await look(page)
      say(on.shown !== at.shown && on.shown === `the-prince ${on.saved['the-prince']}` && again.shown === on.shown, `${label}: read on, and a reload keeps that place`, { at, on, again })
    } catch (error) { say(false, `${label}: ran to its end`, String(error).slice(0, 300)) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failures ? `${failures} FAILED` : 'All passed')
process.exit(failures ? 1 : 0)
