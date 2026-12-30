#!/usr/bin/env node
/**
 * On a phone the reader's own book opens first when it was read last (Anders, 30 Dec 2026: "yes, lets also open
 * personal books first on phones"; src/lab/phoneOwnStart.ts). Signed in, Frankenstein is the registered book this
 * phone resumes, the account and its answers are made here, and an own EPUB is kept in this device's Add a book store:
 *   own        the own book was read after Frankenstein on this phone: /reader opens it at its own address
 *   home       the same from home (/): the library's boot goes to the reader, which opens the own book
 *   public     Frankenstein was read after the own book: the reader opens Frankenstein, as before
 *   other      the own book on this device is another account's: Frankenstein opens, the book is never opened
 *   signedout  no account: Frankenstein's place on this device opens, nothing else is read
 *   elsewhere  no own book here; the account says one was read on another device after Frankenstein: the page stays
 *              on Frankenstein (never moved under the reader), one quiet line offers "Continue your book", and it opens
 *              that book
 *   desktop    a desktop window with the own book read last: unchanged, the desktop's Continue opens it (continueLatest)
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> OWN_ONLY=own,elsewhere OWN_SHOTS=<dir> node scripts/check-own-book-first-phone.mjs
 */
import * as playwright from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readerContext, serveDist } from './lib/newReaderDist.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(here, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const USER = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222'
const HEX = 'b'.repeat(24), AWAY = 'c'.repeat(24), sleep = ms => new Promise(done => setTimeout(done, ms))
const ref = fs.readdirSync(path.join(dist, 'assets')).filter(file => file.endsWith('.js')).map(file => /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(fs.readFileSync(path.join(dist, 'assets', file), 'utf8'))?.[1]).find(Boolean)
const libraryPage = ['lab/library_2/index.html', 'library.html', 'index.html'].map(file => path.join(dist, file)).find(file => fs.existsSync(file))
const only = (process.env.OWN_ONLY || 'own,home,public,other,signedout,elsewhere,desktop').split(',')
let failures = 0
const say = (ok, text, detail) => { if (!ok) failures += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 800)}`) }
const minutes = n => Date.now() - n * 60_000

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await playwright[engine].launch()
  for (const name of only) {
    const phone = name !== 'desktop', label = `${engine} ${name}`
    const context = await readerContext(browser, origin, { phone })
    const asked = { places: 0 }
    const user = { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }
    await context.route(url => url.hostname.endsWith('.supabase.co'), route => route.fulfill(new URL(route.request().url()).pathname.startsWith('/auth/') ? { json: user } : { json: [] }))
    await context.route(url => url.origin === origin && url.pathname === '/fixture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>fixture</title>' }))
    if (libraryPage) await context.route(url => url.origin === origin && url.pathname === '/', route => route.fulfill({ contentType: 'text/html', body: fs.readFileSync(libraryPage, 'utf8') }))
    await context.route(url => url.origin === origin && url.pathname === '/api/lab-position', route => route.fulfill({ json: { books: {}, recentChapters: {}, finished: {}, hidden: {}, updatedAt: 0 } }))
    await context.route(url => url.origin === origin && url.pathname === '/api/user-books/places', route => {
      asked.places += 1
      return route.fulfill({ json: { places: name === 'elsewhere' ? { [AWAY]: { page: 4, frac: 0.1, updatedAt: minutes(1), rev: 3 } } : {} } })
    })
    await context.route(url => url.origin === origin && url.pathname === '/api/user-books', route => route.fulfill({ json: { books: [] } }))
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      await page.goto(`${origin}/fixture`)
      const publicAt = name === 'public' ? minutes(5) : name === 'home' ? minutes(4 * 24 * 60) : minutes(30)
      const ownAt = name === 'public' ? minutes(30) : minutes(5)
      await page.evaluate(async ({ ref, USER, OTHER, HEX, publicAt, ownAt, signedIn, ownOwner, keepOwn }) => {
        if (signedIn) localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' } }))
        const at = { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 3, sequentialChapter: 3, paragraphIndex: 2, wordIndex: 0, pageIndex: 0, primaryEditionKey: 'modern-en', readerMode: 'read', updatedAt: publicAt, deviceId: 'here', rev: 1 }
        localStorage.setItem('tinct-lab-position', JSON.stringify({ books: { frankenstein: at }, recentChapters: {}, finished: {}, owner: signedIn ? USER : null, hidden: {}, lastSettledBookId: 'frankenstein', lastSettledAt: publicAt, updatedAt: publicAt, deviceId: 'here' }))
        if (!keepOwn) return
        localStorage.setItem(`tinct-addbook:place:${HEX}`, JSON.stringify({ chapterNumber: 2, paragraphIndex: 4, wordIndex: 1, updatedAt: ownAt }))
        await new Promise((resolve, reject) => {
          const open = indexedDB.open('tinct-addbook', 1)
          open.onupgradeneeded = () => open.result.createObjectStore('books', { keyPath: 'key' })
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const tx = open.result.transaction('books', 'readwrite')
            tx.objectStore('books').put({ key: `epub:${HEX}`, kind: 'epub', owner: ownOwner === 'other' ? OTHER : USER, name: 'mine.epub', title: 'Mine', openedAt: ownAt - 60_000, addedAt: ownAt - 120_000 })
            tx.oncomplete = () => { open.result.close(); resolve() }
            tx.onerror = () => reject(tx.error)
          }
        })
      }, { ref, USER, OTHER, HEX, publicAt, ownAt, signedIn: name !== 'signedout', ownOwner: name === 'other' ? 'other' : 'mine', keepOwn: name !== 'elsewhere' })
      const start = name === 'home' ? `${origin}/` : `${origin}/reader?sharedReader=1`
      await page.goto(start, { waitUntil: 'domcontentloaded' })
      if (name === 'own' || name === 'home' || name === 'desktop') {
        await page.waitForURL(url => url.searchParams.get('userBook') === HEX, { timeout: 20000 }).catch(() => {})
        const at = new URL(page.url())
        say(at.pathname === '/reader' && at.searchParams.get('userBook') === HEX, `${label}: the own book read last opens at its own address`, { url: page.url(), errors })
        continue
      }
      await page.waitForFunction(() => !!document.querySelector('[data-testid="lab-root"]'), null, { timeout: 45000 })
      await sleep(name === 'elsewhere' ? 6000 : 4000)
      const at = new URL(page.url())
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tinct-lab-position') || '{}'))
      const leaked = JSON.stringify(stored).includes(HEX) || JSON.stringify(stored).includes(AWAY)
      say(at.pathname === '/reader' && !at.searchParams.get('userBook') && !leaked, `${label}: the registered book opens and no own book is named in the position record`, { url: page.url(), leaked, errors })
      if (name === 'signedout') say(asked.places === 0, `${label}: the account's own places are not asked for`, asked)
      if (name === 'public' || name === 'other') {
        const offered = await page.locator('[data-notice="own-book"], [data-testid="lab-continue-own"]').count()
        say(offered === 0, `${label}: nothing is offered`, { offered })
      }
      if (name === 'elsewhere') {
        const line = page.locator('[data-notice="own-book"] [data-testid="nr-notice-action"], [data-testid="lab-continue-own"]').first()
        const shown = await line.waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false)
        const text = shown ? (await page.locator('[data-notice="own-book"], [data-testid="lab-continue-own"]').first().innerText()) : ''
        say(shown && /continue your book/i.test(text) && !/mine/i.test(text) && new URL(page.url()).searchParams.get('userBook') === null,
          `${label}: one quiet line offers the book read on another device; the page stays where it was`, { shown, text, url: page.url() })
        if (shown && process.env.OWN_SHOTS) await page.screenshot({ path: path.join(process.env.OWN_SHOTS, `${engine}-elsewhere.png`) })
        if (shown) {
          await line.click()
          await page.waitForURL(url => url.searchParams.get('userBook') === AWAY, { timeout: 15000 }).catch(() => {})
          say(new URL(page.url()).searchParams.get('userBook') === AWAY, `${label}: "Continue your book" opens it`, { url: page.url() })
        }
      }
    } catch (error) { say(false, `${label}: ran to its end`, String(error).slice(0, 400)) }
    finally { await context.close() }
  }
  await browser.close()
}
close()
console.log(failures ? `${failures} FAILED` : 'All passed')
process.exit(failures ? 1 : 0)
