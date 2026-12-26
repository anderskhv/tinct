/**
 * The page that turns carries its words (Anders, 26 Dec 2026: "the left page looks empty when you see it first").
 *
 * Safari drew the back of the turning sheet without its words when the faint print behind them was a canvas on the
 * graphics card. Playwright's own pictures repaint the page and cannot show that fault, so this holds its cause: once
 * the reader has rested, the arriving page's print is a prepared picture; in a quick run of turns it may still be a
 * canvas, but only one kept in memory. scripts/safari-turn.swift takes real pictures on a Mac.
 *
 *   node scripts/check-new-reader-turn-words.mjs --base http://127.0.0.1:3262
 */
import { webkit } from '@playwright/test'

const at = process.argv.indexOf('--base')
const base = at > 0 ? process.argv[at + 1] : 'http://127.0.0.1:3262'
let failed = 0
const check = (ok, name, detail) => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${JSON.stringify(detail)}`) }

const browser = await webkit.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1470, height: 830 } })
  await page.addInitScript(() => localStorage.setItem('tinct:new-reader', '1'))
  await page.goto(`${base}/reader?book=the-prince&chapter=3&newReader=1&sharedReader=1`)
  await page.waitForSelector('.lab[data-reader-ready="true"][data-nr-settled="true"]', { timeout: 60_000 })
  await page.waitForSelector('.nr-book > .nr-page > .nr-ghost[data-print]', { state: 'attached', timeout: 30_000 })
  const turn = (key = 'ArrowRight') => page.evaluate(key => new Promise(done => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }))
    const from = performance.now()
    const look = () => {
      const back = document.querySelector('.nr-strip.is-arriving .nr-arriving')
      const print = back?.querySelector(':scope > .nr-ghost[data-print]')
      if (!back) { if (performance.now() - from > 5000) done(null); else requestAnimationFrame(look); return }
      done({
        print: print?.tagName ?? null,
        memory: print?.tagName === 'CANVAS' ? !!print.getContext('2d').getContextAttributes?.().willReadFrequently : null,
        words: back.parentElement.querySelector('.lab-book-columns')?.textContent.trim().length ?? 0,
      })
    }
    look()
  }), key)
  const drawn = seen => !!seen && seen.words > 200 && (seen.print !== 'CANVAS' || seen.memory === true)
  await page.waitForTimeout(3000)
  await turn()
  for (const n of [1, 2]) {
    await page.waitForTimeout(3000)
    const seen = await turn()
    check(drawn(seen) && seen.print === 'IMG', `after a rest, turn ${n}: the back has its words over a prepared print`, seen)
  }
  for (const [n, key] of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft'].entries()) {
    await page.waitForTimeout(150)
    const seen = await turn(key)
    check(drawn(seen), `quick turn ${n + 1} (${key}): the back has its words, and no print in a layer of its own`, seen)
  }
} finally { await browser.close() }
console.log(failed ? `${failed} failed` : 'all good')
process.exit(failed ? 1 : 0)
