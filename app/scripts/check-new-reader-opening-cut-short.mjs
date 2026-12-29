#!/usr/bin/env node
/**
 * A book tapped on the shelf whose opening is cut short by a second page load is the book that opens, at its own place
 * (28 Dec 2026: the reader stands in a frame over the library, the hand-off that names the book is read once, and a
 * second load before the book had saved a place opened Genesis, or the book read before). Cut short as soon as the
 * reader is there, before it is ready and after, by the frame loading again (our recovery when a file is missing) and by
 * the reader's own refresh:
 *   new        a book never opened: that book, and its place saved once read
 *   begun      a book begun, with another read since: its own place, and the other's untouched
 *   another    back to the library and a second book: the second, not the first
 *   link       a link to a third book in the same window, loaded again once that book's place is saved: that book. NOT CURED:
 *              loaded again before that first place is saved, a link still opens the book read before it, in both readers
 *   own        an own book tapped after a library book: the own book, and the library book's place untouched
 *   account    a begun book whose place (5:2:3) is only in the account, which cannot be read just then: no other place is
 *              ever saved or sent for it. `older`: the same, with an older place of it on this device (TIN-17's find)
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> CUT_ONLY=new,own node scripts/check-new-reader-opening-cut-short.mjs
 */
import * as playwright from '@playwright/test'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readerContext, serveDist } from './lib/newReaderDist.mjs'
import { makeNumberedEpub } from '../../addbooks/web/test/make-epub.mjs'

const dist = path.resolve(process.env.NEW_READER_DIST || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'))
const { origin, close } = await serveDist(dist)
const only = (process.env.CUT_ONLY || 'new,begun,another,link,own,account,older').split(','), moments = (process.env.CUT_AT || '0,300,ready').split(',')
const ref = fs.readdirSync(path.join(dist, 'assets')).filter(file => file.endsWith('.js')).map(file => /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(fs.readFileSync(path.join(dist, 'assets', file), 'utf8'))?.[1]).find(Boolean)
const bytes = Buffer.from(makeNumberedEpub()), sha256 = createHash('sha256').update(bytes).digest('hex'), hex = sha256.slice(0, 24), USER = '11111111-1111-4111-8111-111111111111'
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 700)}`) }

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  const run = async (name, how, at) => {
    const signed = ['own', 'account', 'older'].includes(name), uploads = []
    const tag = `${engine} ${name}, ${how} loaded again ${name === 'link' ? 'once its place is saved' : at === 'ready' ? 'when ready' : `${at} ms in`}`
    const context = await readerContext(browser, origin, { scale: 1, viewport: { width: 1440, height: 900 } })
    await context.route(url => url.origin === origin && url.pathname === '/library', route => route.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(dist, 'lab/library_2/index.html'), 'utf8') }))
    await context.route(url => url.origin === origin && url.pathname === '/fixture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>fixture</title>' }))
    const page = await context.newPage()
    /** The reader: the page itself, or the frame the library opens it in. */
    const reader = async ready => {
      for (const end = Date.now() + 40000; Date.now() < end; await page.waitForTimeout(ready ? 150 : 15)) for (const frame of page.frames()) if (await frame.evaluate(ready => { const lab = document.querySelector('[data-testid="lab-root"]'); return !!lab && (!ready || lab.dataset.readerReady === 'true') }, ready).catch(() => false)) return frame
      throw new Error('the reader never opened')
    }
    const places = async () => (await reader(true)).evaluate(hex => {
      const books = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')?.books ?? {}, own = Object.entries(localStorage).find(([key, value]) => key.includes(hex) && /paragraphIndex/.test(value))
      const list = Object.fromEntries(Object.entries(books).map(([id, at]) => [id, [at.sequentialChapter, at.paragraphIndex, at.wordIndex].join(':')]))
      if (own) { const at = JSON.parse(own[1]), place = at.place ?? at; list.own = [place.chapterNumber, place.paragraphIndex, place.wordIndex].join(':') }
      return list
    }, hex)
    const shown = async () => (await reader(true)).evaluate(() => { const lab = document.querySelector('[data-testid="lab-root"]'); return `${lab.dataset.chapter}:${lab.dataset.place}` })
    // While the book still opens a key only ends the motion (MOTION.md 0.6): on a slow machine the first turns were lost to it.
    const opened = async () => {
      for (const end = Date.now() + 40000; Date.now() < end; await page.waitForTimeout(50)) if (await (await reader(true)).evaluate(() => !window.__tinctOpening).catch(() => false)) return
      throw new Error('the opening never ended')
    }
    const turn = async times => { await opened(); for (let i = 0; i < times; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1300) } }
    const link = async (book, chapter) => { await page.goto(`${origin}/reader?sharedReader=1&newReader=1&book=${book}&chapter=${chapter}`); await reader(true); await page.waitForTimeout(2500) }
    const tap = async id => {
      const cover = id === 'own' ? page.locator('button:visible, a:visible').filter({ hasText: 'The Span of Accounts' }).or(page.locator('[aria-label*="The Span of Accounts"]:visible')).first() : page.locator(`#shelves canvas[data-book="${id}"]`).first()
      // The shelf draws its covers again as its books arrive: the cover to tap is the one that has stood for a second.
      for (let stood = 0, last = null, end = Date.now() + 40000; stood < 5; await page.waitForTimeout(200)) {
        if (Date.now() > end) throw new Error('the shelf never settled')
        const now = await cover.elementHandle({ timeout: 30000 })
        const kept = !!last && await now.evaluate((element, before) => element === before && element.isConnected, last).catch(() => false)
        stood = kept ? stood + 1 : 0; last = now
      }
      await cover.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200); await cover.click()
    }
    const cut = async () => {
      const frame = await reader(at === 'ready')
      // Refreshed before the address is the reader's, the library itself comes back: another matter.
      if (how === 'the window') await page.waitForURL(/\/reader/)
      if (name === 'link') await page.waitForFunction(() => !!JSON.parse(localStorage.getItem('tinct-lab-position') || '{}').books?.['the-prince'])
      if (at !== 'ready') await page.waitForTimeout(Number(at))
      if (how === 'the window') await page.reload({ waitUntil: 'commit' }); else await frame.evaluate(() => { location.reload() }).catch(() => {})
      await page.waitForTimeout(1500); await reader(true); await page.waitForTimeout(3500)
    }
    const library = hash => page.goto(`${origin}/library?newReader=1&sharedReader=1${hash ?? ''}`)
    try {
      if (signed) {
        const user = { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }
        await context.route(url => url.hostname.endsWith('.supabase.co'), route => route.fulfill({ json: new URL(route.request().url()).pathname.startsWith('/auth/') ? user : [] }))
        await context.route(url => url.origin === origin && url.pathname === '/api/lab-position', route => { if (route.request().method() === 'PUT') uploads.push(route.request().postDataJSON()); else if (name !== 'own') return route.fulfill({ status: 503, json: { error: 'unavailable' } }); return route.fulfill({ json: uploads.at(-1) ?? { books: {} } }) })
        await context.route(url => url.origin === origin && url.pathname.startsWith('/api/user-books'), route => {
          const at = new URL(route.request().url()).pathname
          if (at === '/api/user-books') return route.fulfill({ json: { books: [{ id: sha256.slice(0, 32), type: 'epub', sha256, name: 'span.epub', title: 'The Span of Accounts', author: '', size: bytes.length, createdAt: '2026-10-01T00:00:00Z', cover: null }] } })
          return at === `/api/user-books/${sha256.slice(0, 32)}` ? route.fulfill({ contentType: 'application/epub+zip', body: bytes }) : route.fulfill({ json: { places: {}, place: null, cover: null, marks: [], cards: [], rev: 0, primer: null } })
        })
        await page.goto(`${origin}/fixture`)
        await page.evaluate(async ({ ref, USER, hex, sha256, bytes }) => {
          localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' } }))
          await new Promise((resolve, reject) => {
            const open = indexedDB.open('tinct-addbook', 1)
            open.onupgradeneeded = () => open.result.createObjectStore('books', { keyPath: 'key' })
            open.onerror = () => reject(open.error)
            open.onsuccess = () => { const tx = open.result.transaction('books', 'readwrite'); tx.objectStore('books').put({ key: `epub:${hex}`, kind: 'epub', owner: USER, cloudId: sha256.slice(0, 32), name: 'span.epub', title: 'The Span of Accounts', bytes: new Uint8Array(bytes).buffer }); tx.oncomplete = () => { open.result.close(); resolve() } }
          })
        }, { ref, USER, hex, sha256, bytes: [...bytes] })
      }
      if (name === 'account' || name === 'older') {
        await page.evaluate(async ({ USER, older }) => {
          const now = Date.now(), entry = (bookId, chapter, age) => ({ bookId, headerBook: bookId, chapterNumber: chapter, sequentialChapter: chapter, paragraphIndex: 2, wordIndex: 3, pageIndex: 0, primaryEditionKey: 'original-en', readerMode: 'read', updatedAt: now - age, deviceId: 'check', rev: 1 })
          localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { 'pride-and-prejudice': entry('pride-and-prejudice', 7, 10000), ...(older ? { frankenstein: entry('frankenstein', 3, 60000) } : {}) }, recentChapters: {}, finished: {}, owner: USER, hidden: {}, lastSettledBookId: 'pride-and-prejudice', lastSettledAt: now - 10000, updatedAt: now - 10000, deviceId: 'check' }))
          sessionStorage.setItem('tinct:lab-reader-handoff', JSON.stringify({ kind: 'open-reader', bookId: 'frankenstein', primaryEditionKey: 'original-en', resumeLatest: true, savedPlace: { bookId: 'frankenstein', chapterNumber: 5, paragraphIndex: 2, wordIndex: 3, page: 0 } }))
          const { hostReader } = await import('/lab/library_2/reader-frame.js'), host = hostReader('/reader?sharedReader=1&newReader=1', { shown() {}, closed() {} })
          addEventListener('popstate', event => host.pop(event))
        }, { USER, older: name === 'older' })
        await cut(); const now = await places(), at = await shown()
        await page.waitForURL(/\/reader/); await page.reload(); await reader(true); await page.waitForTimeout(3500)
        const then = await places(), sent = uploads.map(put => put.books?.frankenstein).filter(Boolean).map(put => [put.sequentialChapter, put.paragraphIndex, put.wordIndex].join(':'))
        const right = place => place === undefined || place === '5:2:3' || (name === 'older' && place === '3:2:3')
        say(right(now.frankenstein) && right(then.frankenstein) && sent.every(right) && (how === 'the window' || /^5:2:/.test(at)), `${tag}: no place made up, here or in the account`, { at, now, then, sent })
      } else if (name === 'new') {
        await library(); await tap('frankenstein'); await cut(); await turn(4)
        const now = await places(); say(Object.keys(now).join() === 'frankenstein', `${tag}: the book tapped, its place saved`, now)
      } else if (name === 'begun') {
        await link('frankenstein', 2); await turn(2); await link('the-prince', 4); await turn(1)
        const before = await places(); await library(); await tap('frankenstein'); await cut()
        const at = await shown(), now = await places()
        say(at === before.frankenstein && now['the-prince'] === before['the-prince'], `${tag}: its own place`, { before, at, now })
      } else {
        await library(); await tap('frankenstein'); await reader(true); await page.waitForTimeout(3500); await turn(4)
        const before = await places()
        if (name === 'link') await page.goto(`${origin}/reader?sharedReader=1&newReader=1&book=the-prince&chapter=4`)
        else { await page.goBack(); await page.waitForTimeout(1500); if (name === 'own') { await library('#my-shelf'); await tap('own') } else await tap('hamlet') }
        await cut(); const at = await shown(); await turn(name === 'another' ? 4 : 2)
        const now = await places(), book = { link: 'the-prince', another: 'hamlet', own: 'own' }[name]
        say(!!before.frankenstein && now.frankenstein === before.frankenstein && !!now[book] && Object.keys(now).length === 2 && (name !== 'link' || /^4:/.test(at)), `${tag}: the book chosen last, the first one's place untouched`, { before, at, now })
      }
    } catch (error) { say(false, `${tag}: ran to its end`, [String(error).slice(0, 300), page.url()]) }
    await context.close()
  }
  const waiting = only.flatMap(name => (name === 'link' ? ['the window'] : ['the frame', 'the window']).flatMap(how => (['new', 'begun'].includes(name) ? moments : moments.slice(0, 1)).map(at => [name, how, at])))
  await Promise.all([1, 2, 3].map(async () => { while (waiting.length) await run(...waiting.shift()) }))
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
