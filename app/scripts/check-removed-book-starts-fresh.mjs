#!/usr/bin/env node
/**
 * A book taken off the shelf opens as a new book (Anders, 30 Dec 2026: "if a book is entirely removed from shelf, it
 * should open as a new book, not directly port you into your last place.. but the ToC/notebook should still show what
 * you've already read"). Frankenstein was read on this device to chapter 5 an hour ago, with chapters 1–4 finished and a
 * note in chapter 3; tapped on the library's shelves:
 *   removed  taken off the shelf ten minutes ago: the reader opens at the book's start, the saved place stays chapter
 *            5 until the reader reads, Contents still ticks chapters 1–4 and Notebook still lists the note; reading on
 *            saves the new place
 *   kept     still on the shelf: the reader opens at chapter 5, as before
 * Removed everywhere (Anders, 30 Dec 2026: "if you remove it from your shelf, you have removed it everywhere"):
 *   link     removed, opened from a link (/reader?book=frankenstein: the emails, the end page's suggestion): as removed
 *   bare     removed, and /reader opened with no book (the app's start, a reload): the library shows, nothing is saved
 *   bare-kept  still on the shelf, /reader with no book: the reader continues it at chapter 5, as before
 *   again    removed, opened from the shelf and left without reading, then opened again: still a new book, nothing saved
 *   bible    the Bible (read in Psalms) removed, opened from a link: opens at its first chapter, the Psalms place kept
 * A phone and a desktop window; Chromium and WebKit. Nothing leaves the machine, no sound plays.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> FRESH_ONLY=removed FRESH_DELAY_MS=300 node scripts/check-removed-book-starts-fresh.mjs
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readerContext, serveDist } from './lib/newReaderDist.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const SCREENS = [{ name: 'phone', agent: IPHONE, size: [390, 844] }, { name: 'desktop', size: [1440, 900] }]
const CASES = (process.env.FRESH_ONLY || 'removed,kept,link,bare,bare-kept,again,bible').split(',')
const SAVED = '5:3:2'
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 600)}`) }

/** The reader: the page itself, or the frame the desktop library opens it in. */
const readerOf = async page => {
  for (const end = Date.now() + 30000; Date.now() < end; await page.waitForTimeout(200)) for (const frame of page.frames()) if (/\/reader/.test(frame.url()) && await frame.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true').catch(() => false)) return frame
  throw new Error('the reader never opened')
}
const look = frame => frame.evaluate(() => {
  const lab = document.querySelector('[data-testid="lab-root"]'), record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')
  const at = record?.books?.frankenstein
  return { at: `${lab.dataset.chapter}:${lab.dataset.place}`, saved: at ? `${at.sequentialChapter}:${at.paragraphIndex}:${at.wordIndex}` : null, finished: record?.finished?.frankenstein ?? [] }
})

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const screen of SCREENS) for (const name of CASES) {
    const tag = `${engine} ${screen.name}, ${name}`, [width, height] = screen.size
    const context = await readerContext(browser, origin, { phone: !!screen.agent, scale: 1, ...(screen.agent ? { userAgent: screen.agent } : {}), viewport: { width, height } })
    await context.route(url => url.origin === origin && url.pathname === '/library', route => route.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(dist, 'lab/library_2/index.html'), 'utf8') }))
    await context.route(url => url.origin === origin && url.pathname === '/fixture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>fixture</title>' }))
    // A slow network (FRESH_DELAY_MS): every request from the page waits before it is answered.
    const delay = Number(process.env.FRESH_DELAY_MS) || 0
    if (delay) await context.route(url => url.origin === origin, async route => { await new Promise(resolve => setTimeout(resolve, delay)); await route.fallback() })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => { if (!/due to access control checks/.test(error.message)) errors.push(error.message) })
    try {
      await page.goto(`${origin}/fixture`)
      await page.evaluate(({ removed }) => {
        const hour = Date.now() - 60 * 60_000
        const place = { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 5, sequentialChapter: 5, paragraphIndex: 3, wordIndex: 2, pageIndex: 0, primaryEditionKey: 'original-en', readerMode: 'read', updatedAt: hour, deviceId: 'here', rev: 4 }
        localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { frankenstein: place }, recentChapters: {}, finished: { frankenstein: [1, 2, 3, 4] }, hidden: {}, owner: null, lastSettledBookId: 'frankenstein', lastSettledAt: hour, updatedAt: hour, deviceId: 'here' }))
        localStorage.setItem('tinct-lab-highlights', JSON.stringify([{ id: 'kept-note', bookId: 'frankenstein', editionKey: 'original-en', chapterNumber: 3, paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 2, color: 'yellow', text: 'Kept quotation', note: 'A note kept from before', createdAt: hour }]))
        localStorage.setItem('tinct-lab-highlights-tap-cleanup-v1', '1')
        // "Remove from shelf" ten minutes ago, as the library keeps it on this device (libraryTwoSaved.ts).
        if (removed) localStorage.setItem('tinct:library-2-saved:guest', JSON.stringify({ items: { frankenstein: { saved: false, at: Date.now() - 10 * 60_000 } }, pending: {} }))
      }, { removed: name !== 'kept' && name !== 'bare-kept' })
      if (name === 'bible') {
        await page.evaluate(() => {
          const hour = Date.now() - 60 * 60_000
          const psalms = { bookId: 'psalms', headerBook: 'Psalms', chapterNumber: 23, sequentialChapter: 501, paragraphIndex: 2, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'kjv-en', readerMode: 'read', updatedAt: hour, deviceId: 'here', rev: 2 }
          localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { psalms }, recentChapters: {}, finished: {}, hidden: {}, owner: null, lastSettledBookId: 'psalms', lastSettledAt: hour, updatedAt: hour, deviceId: 'here' }))
          localStorage.setItem('tinct:library-2-saved:guest', JSON.stringify({ items: { bible: { saved: false, at: Date.now() - 10 * 60_000 } }, pending: {} }))
        })
        await page.goto(`${origin}/reader?book=bible&newReader=1&sharedReader=1`)
        const reader = await readerOf(page); await page.waitForTimeout(4000)
        const bible = () => reader.evaluate(() => {
          const lab = document.querySelector('[data-testid="lab-root"]'), record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')
          const at = record?.books?.psalms
          return { at: `${lab.dataset.chapter}:${lab.dataset.place}`, psalms: at ? `${at.chapterNumber}:${at.paragraphIndex}` : null, books: Object.keys(record?.books || {}) }
        })
        const opened = await bible()
        say(/^1:0:0$/.test(opened.at) && opened.psalms === '23:2' && opened.books.join() === 'psalms', `${tag}: a removed Bible opens anew at its first chapter; the Psalms place is kept`, opened)
        let step = opened
        for (let i = 0; i < 6 && !step.books.includes('genesis'); i++) {
          if (screen.agent) await page.touchscreen.tap(width - 40, height * .7)
          else await page.keyboard.press('ArrowRight')
          await page.waitForTimeout(1500)
          step = await bible()
        }
        say(step.books.includes('genesis') && step.psalms === '23:2' && !errors.length, `${tag}: reading on in the Bible saves the new place, beside the Psalms one`, { step, errors })
        await context.close(); continue
      }
      if (name === 'bare') {
        await page.goto(`${origin}/reader?newReader=1&sharedReader=1`)
        await page.waitForURL(url => url.pathname === '/library', { timeout: 15000 }).catch(() => {})
        await page.waitForTimeout(1500)
        const left = await page.evaluate(() => ({ path: location.pathname, record: JSON.parse(localStorage.getItem('tinct-lab-position') || 'null') }))
        const at = left.record?.books?.frankenstein
        say(left.path === '/library' && at && `${at.sequentialChapter}:${at.paragraphIndex}:${at.wordIndex}` === SAVED && left.record.finished.frankenstein.join() === '1,2,3,4' && !errors.length,
          `${tag}: /reader with no book does not continue a removed book; the library shows and nothing saved changes`, { left: left.path, at, errors })
        await context.close(); continue
      }
      if (name === 'link' || name === 'bare-kept') {
        await page.goto(`${origin}/reader?${name === 'link' ? 'book=frankenstein&' : ''}newReader=1&sharedReader=1`)
      } else {
        const fromShelf = async () => {
          await page.goto(`${origin}/library?newReader=1&sharedReader=1`)
          const cover = page.locator('#shelves canvas[data-book="frankenstein"]').first()
          await cover.waitFor({ state: 'attached' }); await cover.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200)
          if (screen.agent) await cover.tap(); else await cover.click()
        }
        await fromShelf()
        if (name === 'again') {
          // Opened, looked at, left without reading: an opening alone is not reading the book again.
          const first = await readerOf(page); await page.waitForTimeout(4000)
          const seen = await look(first)
          say(seen.at === '1:0:0' && seen.saved === SAVED, `${tag}: the first opening is a new book and saves nothing`, seen)
          await fromShelf()
        }
      }
      let reader = await readerOf(page); await page.waitForTimeout(4000)
      const opened = await look(reader).catch(async () => { reader = await readerOf(page); return look(reader) })
      if (name === 'kept' || name === 'bare-kept') {
        say(/^5:/.test(opened.at) && opened.saved === SAVED && !errors.length, `${tag}: still on the shelf, it opens at its saved place`, { opened, errors })
        await context.close(); continue
      }
      say(/^1:0:0$/.test(opened.at), `${tag}: removed, it opens at the book's start`, opened)
      say(opened.saved === SAVED && opened.finished.join() === '1,2,3,4', `${tag}: opened and not yet read, the saved place and finished chapters are kept`, opened)
      if (!screen.agent && name === 'removed') {
        // Contents and Notebook still show what was read.
        await page.mouse.move(width / 2, 4); await page.waitForTimeout(400)
        await reader.click('[data-testid="nr-header-chapter"]')
        await reader.waitForSelector('[data-testid="nr-contents-row"]', { timeout: 10000 })
        // Chapters 2–4 are ticked; chapter 1 is the one open now, which Contents marks as current, not as read.
        const ticked = await reader.locator('[data-testid="nr-contents-row"]:has([data-testid="nr-contents-row-tick"])').evaluateAll(rows => rows.map(row => row.getAttribute('data-chapter')))
        say(['2', '3', '4'].every(chapter => ticked.includes(chapter)), `${tag}: Contents still ticks the chapters read`, { ticked })
        await reader.click('[data-testid="nr-contents-tab"][data-tab="notes"]'); await page.waitForTimeout(800)
        const notes = await reader.locator('[data-testid="nr-entry"]').allInnerTexts()
        say(notes.some(text => /A note kept from before/.test(text)), `${tag}: Notebook still lists the note`, { notes })
        await page.keyboard.press('Escape'); await page.waitForTimeout(800)
        const after = await look(reader)
        say(after.saved === SAVED, `${tag}: looking at Contents and Notebook saves nothing over the place`, after)
      }
      // Reading on saves the new place, as for any book.
      let step = opened
      for (let i = 0; i < 6 && !(step.at !== '1:0:0' && step.saved === step.at); i++) {
        if (screen.agent) await page.touchscreen.tap(width - 40, height * .7)
        else await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(1500)
        step = await look(reader)
      }
      say(step.at !== '1:0:0' && step.saved === step.at && step.finished.join() === '1,2,3,4' && !errors.length, `${tag}: reading on saves the new place`, { step, errors })
    } catch (error) { say(false, `${tag}: ran to its end`, String(error).slice(0, 400)) }
    finally { await context.close() }
  }
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
