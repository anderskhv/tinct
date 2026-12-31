#!/usr/bin/env node
/**
 * The Bible opens from the library's shelf as every library book does (Anders, 30 Dec 2026, on the desktop: "the book
 * opening is also kinda not so great on desktop rn? strangely its mainly the bible .. the bible also doesnt open on the
 * edition picker but straight on genesis 1"). Before this, the reader left the Bible out of the title page and of Book
 * mode's opening: the library's picture went at once, the bare room showed "Opening your book" until the reader was
 * ready, and then the spread at Genesis 1 appeared with no board swinging open. A new guest at 1440 × 900, the cover
 * tapped on the built library page, the Bible and Frankenstein (the control), Chromium and WebKit:
 *   B1  it lands on the title page with the version (edition) picker
 *   B2  no chapter text is on screen before the title page (it does not land straight on Genesis 1)
 *   B3  Book mode: the board swings open onto the title page (the reader's root reaches data-nr-fly="flyleaf")
 *   B4  nothing is saved while the title page is in front (the place is saved from the first page read)
 *   B5  a returning reader: after reading on, the same cover reopens the place read, with no title page in front
 *   NEW_READER_DIST=<dir> READER_ENGINES=chromium,webkit BIBLE_OPENING_BOOKS=bible,frankenstein node scripts/check-new-reader-bible-opening.mjs
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readerContext, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const BOOKS = (process.env.BIBLE_OPENING_BOOKS || 'bible,frankenstein').split(',')
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 700)}`) }

/** What each frame of the page shows now (the desktop library may open the reader in a frame over itself). */
const lookAll = async (page, id) => {
  const views = []
  for (const frame of page.frames()) {
    const view = await frame.evaluate(id => {
      const root = document.querySelector('[data-testid="lab-root"]')
      if (!root) return null
      const shown = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && getComputedStyle(el).visibility !== 'hidden' && Number(getComputedStyle(el).opacity) > 0.05 }
      const title = [...document.querySelectorAll('[data-testid="nr-title-page"]')].find(shown)
      const words = [...document.querySelectorAll('[data-testid="lab-word"]')].filter(el => shown(el) && !el.closest('.nr-front'))
      let record = null
      try { record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null') } catch { /* none */ }
      const at = record?.books?.[id === 'bible' ? 'genesis' : id]
      const place = at?.place ?? at
      return {
        ready: root.dataset.readerReady === 'true', fly: root.dataset.nrFly ?? null, chapter: root.dataset.chapter ?? null, place: root.dataset.place ?? null,
        title: !!title, picker: !!title && [...title.querySelectorAll('.nr-tp-pill')].some(shown), heading: title?.querySelector('.nr-tp-title')?.textContent ?? null,
        words: words.length, saved: place?.paragraphIndex === undefined ? null : `${place.sequentialChapter ?? place.chapterNumber}:${place.paragraphIndex}:${place.wordIndex}`,
      }
    }, id).catch(() => null)
    if (view) views.push(view)
  }
  return views.find(view => view.ready) ?? views[0] ?? null
}

async function tapCover(page, id) {
  await page.goto(`${origin}/library?newReader=1&sharedReader=1`)
  await page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 45000 }).catch(() => {})
  const cover = page.locator(`#shelves canvas[data-book="${id}"]`).first()
  await cover.waitFor({ state: 'attached', timeout: 30000 }); await cover.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200)
  await cover.click()
}

/** Watches the page until `done` holds for a view (or 60 s); returns every distinct view seen, in order. */
async function watch(page, id, done) {
  const seen = []
  for (const end = Date.now() + 60000; Date.now() < end; await page.waitForTimeout(60)) {
    const view = await lookAll(page, id)
    if (!view) continue
    const key = JSON.stringify(view)
    if (seen.at(-1)?.key !== key) seen.push({ key, ...view })
    if (done(view)) break
  }
  return seen
}

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const id of BOOKS) {
    const tag = `${engine} desktop 1440×900, ${id}`
    const context = await readerContext(browser, origin, { viewport: { width: 1440, height: 900 } })
    await context.route(url => url.origin === origin && url.pathname === '/library', route => route.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(dist, 'lab/library_2/index.html'), 'utf8') }))
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => { if (!/due to access control checks/.test(error.message)) errors.push(error.message) })
    try {
      await tapCover(page, id)
      // First opening: until the book rests open on its title page (or the reader is ready on text with none in front).
      const seen = await watch(page, id, view => (view.title && view.fly === 'flyleaf') || (view.ready && !view.title && view.words > 0 && view.fly == null))
      await page.waitForTimeout(1500)
      const rest = await lookAll(page, id)
      const firstTitle = seen.findIndex(view => view.title)
      const firstText = seen.findIndex(view => view.words > 0)
      say(!!rest?.title && rest.picker, `${tag}: B1 lands on the title page with the version picker`, { rest, seen: seen.map(({ key, ...view }) => view).slice(-4) })
      say(firstTitle >= 0 && (firstText < 0 || firstText > firstTitle), `${tag}: B2 no chapter text on screen before the title page`, { firstTitle, firstText, at: seen[firstText] })
      say(seen.some(view => view.fly === 'pending') && rest?.fly === 'flyleaf', `${tag}: B3 the board swings open onto the title page (Book mode)`, { flies: [...new Set(seen.map(view => view.fly))], rest: rest?.fly })
      say(rest?.saved === null, `${tag}: B4 nothing saved while the title page is in front`, rest)
      // Read on: the flyleaf turns onto chapter 1, then a few pages; the place is saved from the first page read.
      for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1600) }
      let read = await lookAll(page, id)
      for (let wait = 0; wait < 25 && (read?.saved == null || read.saved !== `${read.chapter}:${read.place}`); wait++) { await page.waitForTimeout(200); read = await lookAll(page, id) }
      // A returning reader: back to the library, the same cover again.
      await tapCover(page, id)
      const back = await watch(page, id, view => view.ready && view.words > 0 && !view.title)
      await page.waitForTimeout(2500)
      const again = await lookAll(page, id)
      say(!!read?.saved && read.saved !== '1:0:0' && !again?.title && again?.chapter === read.chapter && again?.place === read.place && !back.some(view => view.title),
        `${tag}: B5 a returning reader reopens the place read (${read?.saved}), with no title page in front`, { read, again, titleSeen: back.some(view => view.title) })
      say(!errors.length, `${tag}: no page errors`, errors)
    } catch (error) {
      say(false, `${tag}: ran`, String(error).slice(0, 400))
    }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
