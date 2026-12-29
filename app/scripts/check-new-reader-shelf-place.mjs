#!/usr/bin/env node
/**
 * A book opened by a tap on the library's shelf saves the reader's place as soon as they read on, and reopens there
 * (28 Dec 2026: the new reader held the Bible's place back for a title page the Bible does not have, so nothing was saved
 * and it reopened at Genesis 1:1). A new guest, from the built library page itself:
 *   bible         opens on its text; saved from the first turn
 *   frankenstein  opens on its title page; nothing saved there, saved once the text is read
 *   hamlet        a play, the same
 *   own           the reader's own EPUB, tapped on My shelf (a stand-in account)
 *   signed-in     the Bible again, with a stand-in account that has no place in it
 *   unread        the Bible, with an account whose place in Genesis 20 cannot be read just then: opening alone saves nothing
 *   no-front      Frankenstein with the title page's code unreachable: its text shows, so its place is saved
 * On a phone, an iPad upright (Scroll) and sideways, and a desktop: at each step the stored place is the page's place.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> SHELF_ONLY=bible,own SHELF_SCREENS=phone,desktop node scripts/check-new-reader-shelf-place.mjs
 * After a release it runs against the site in TINCT_ORIGIN (deploy.yml, group new-reader): marked as Tinct's own traffic,
 * paid routes stubbed, in the reader the site gives by itself, and with a stand-in account no request of its own reaches the site's API.
 */
import * as playwright from '@playwright/test'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { markInternal } from './lib/internalTraffic.cjs'
import { readerContext, readerReady, REMOTE_ORIGIN, serveDist } from './lib/newReaderDist.mjs'
import { makeNumberedEpub } from '../../addbooks/web/test/make-epub.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(process.env.NEW_READER_DIST || path.join(HERE, '..', 'dist'))
const { origin, close } = await serveDist(dist)
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const SCREENS = [
  { name: 'phone', agent: IPHONE, size: [390, 844] }, { name: 'iPad upright', agent: IPAD, size: [834, 1112], tablet: true },
  { name: 'iPad sideways', agent: IPAD, size: [1194, 790], tablet: true }, { name: 'desktop', size: [1440, 900] },
].filter(screen => !process.env.SHELF_SCREENS || process.env.SHELF_SCREENS.split(',').includes(screen.name))
const CASES = ['bible', 'frankenstein', 'hamlet', 'own', 'signed-in', 'unread', 'no-front'].filter(name => !process.env.SHELF_ONLY || process.env.SHELF_ONLY.split(',').includes(name))
for (const [name, asked, known] of [['SHELF_SCREENS', process.env.SHELF_SCREENS, ['phone', 'iPad upright', 'iPad sideways', 'desktop']], ['SHELF_ONLY', process.env.SHELF_ONLY, ['bible', 'frankenstein', 'hamlet', 'own', 'signed-in', 'unread', 'no-front']]]) {
  const strange = asked?.split(',').filter(item => item && !known.includes(item)) ?? []
  if (strange.length) throw new Error(`${name}: no ${strange.join(', ')}; there are ${known.join(', ')}`)
}
const ref = fs.readdirSync(path.join(dist, 'assets')).filter(file => file.endsWith('.js')).map(file => /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(fs.readFileSync(path.join(dist, 'assets', file), 'utf8'))?.[1]).find(Boolean)
const bytes = Buffer.from(makeNumberedEpub()), sha256 = createHash('sha256').update(bytes).digest('hex'), hex = sha256.slice(0, 24), USER = '11111111-1111-4111-8111-111111111111'
let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}${ok ? '' : ' ' + JSON.stringify(detail).slice(0, 600)}`) }

/** The reader: the page itself, or the frame the desktop library opens it in. */
const readerOf = async page => {
  for (const end = Date.now() + 30000; Date.now() < end; await page.waitForTimeout(200)) for (const frame of page.frames()) if (/\/reader/.test(frame.url()) && await frame.evaluate(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true').catch(() => false)) return frame
  throw new Error('the reader never opened')
}
/** Mobile WebKit takes no wheel from the test: the sheet under the finger is scrolled in steps, with the events of a hand. */
const swipe = frame => frame.evaluate(async () => {
  const under = document.elementFromPoint(innerWidth / 3, innerHeight / 2)
  let box = under
  while (box && !(box.scrollHeight > box.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
  for (let i = 0; i < 10; i++) {
    under.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 50 }))
    box?.scrollBy(0, 50); await new Promise(done => setTimeout(done, 40))
  }
})
/** `id`: the book tapped. Its own place, never another book's (28 Dec 2026: a reader who landed in Genesis passed). */
const look = (frame, id) => frame.evaluate(({ hex, id }) => {
  const lab = document.querySelector('[data-testid="lab-root"]'), record = JSON.parse(localStorage.getItem('tinct-lab-position') || 'null')
  const own = Object.entries(localStorage).find(([key, value]) => key.includes(hex) && /paragraphIndex/.test(value))
  const at = own ? JSON.parse(own[1]) : record && record.books[id === 'bible' ? 'genesis' : id], place = at?.place ?? at
  return { at: `${lab.dataset.chapter}:${lab.dataset.place}`, fresh: lab.dataset.newReader === '1',
    words: [...document.querySelectorAll('[data-testid="lab-word"]')].filter(word => { const box = word.getBoundingClientRect(); return box.width && word.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) }).length,
    saved: place?.paragraphIndex === undefined ? null : `${place.sequentialChapter ?? place.chapterNumber}:${place.paragraphIndex}:${place.wordIndex}`, front: !!document.querySelector('.nr-front:not([hidden])') }
}, { hex, id })

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  const run = async ({ screen, name }) => {
    const tag = `${engine} ${screen.name}, ${name}`, [width, height] = screen.size, account = ['own', 'signed-in', 'unread'].includes(name)
    const id = name === 'signed-in' || name === 'unread' ? 'bible' : name === 'no-front' ? 'frankenstein' : name
    const context = await readerContext(browser, origin, { phone: !!screen.agent, scale: 1, ...(screen.agent ? { userAgent: screen.agent } : {}), viewport: { width, height } })
    if (screen.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    if (!REMOTE_ORIGIN) await context.route(url => url.origin === origin && url.pathname === '/library', route => route.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(dist, 'lab/library_2/index.html'), 'utf8') }))
    await context.route(url => url.origin === origin && url.pathname === '/fixture', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>fixture</title>' }))
    if (name === 'no-front') await context.route(/\/assets\/frontMatter-[^/]*\.js/, route => route.abort())
    const uploads = []
    if (account) {
      if (REMOTE_ORIGIN) await context.route(url => url.origin === origin && url.pathname.startsWith('/api/'), route => route.fulfill({ status: 404, json: {} }))
      const user = { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }
      await context.route(url => url.hostname.endsWith('.supabase.co'), route => route.fulfill({ json: new URL(route.request().url()).pathname.startsWith('/auth/') ? user : [] }))
      await context.route(url => url.origin === origin && url.pathname === '/api/lab-position', route => { if (route.request().method() === 'PUT') uploads.push(route.request().postDataJSON()); else if (name === 'unread') return route.fulfill({ status: 503, json: { error: 'unavailable' } }); return route.fulfill({ json: uploads.at(-1) ?? { books: {} } }) })
      await context.route(url => url.origin === origin && url.pathname.startsWith('/api/user-books'), route => {
        const at = new URL(route.request().url()).pathname
        if (at === '/api/user-books') return route.fulfill({ json: { books: name === 'own' ? [{ id: sha256.slice(0, 32), type: 'epub', sha256, name: 'span.epub', title: 'The Span of Accounts', author: '', size: bytes.length, createdAt: '2026-10-01T00:00:00Z', cover: null }] : [] } })
        return at === `/api/user-books/${sha256.slice(0, 32)}` ? route.fulfill({ contentType: 'application/epub+zip', body: bytes }) : route.fulfill({ json: { places: {}, place: null, cover: null, marks: [], cards: [], rev: 0, primer: null } })
      })
    }
    const page = await context.newPage(), errors = []
    // WebKit reports a request that a page load cut short as an error of the page.
    page.on('pageerror', error => { if (!/due to access control checks/.test(error.message)) errors.push(error.message) })
    try {
      if (account) {
        await page.goto(`${origin}/fixture`)
        await page.evaluate(async ({ ref, USER, hex, sha256, bytes, own }) => {
          localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify({ access_token: 'qa', refresh_token: 'qa', token_type: 'bearer', expires_in: 36000, expires_at: Math.floor(Date.now() / 1000) + 36000, user: { id: USER, email: 'fixture@example.invalid', aud: 'authenticated', role: 'authenticated' } }))
          if (!own) return
          await new Promise((resolve, reject) => {
            const open = indexedDB.open('tinct-addbook', 1)
            open.onupgradeneeded = () => open.result.createObjectStore('books', { keyPath: 'key' })
            open.onerror = () => reject(open.error)
            open.onsuccess = () => { const tx = open.result.transaction('books', 'readwrite'); tx.objectStore('books').put({ key: `epub:${hex}`, kind: 'epub', owner: USER, cloudId: sha256.slice(0, 32), name: 'span.epub', title: 'The Span of Accounts', bytes: new Uint8Array(bytes).buffer }); tx.oncomplete = () => { open.result.close(); resolve() } }
          })
        }, { ref, USER, hex, sha256, bytes: [...bytes], own: name === 'own' })
      }
      await page.goto(`${origin}/library${REMOTE_ORIGIN ? '' : '?newReader=1&sharedReader=1'}${name === 'own' ? '#my-shelf' : ''}`)
      const cover = name === 'own' ? page.locator('button:visible, a:visible').filter({ hasText: 'The Span of Accounts' }).or(page.locator('[aria-label*="The Span of Accounts"]:visible')).first() : page.locator(`#shelves canvas[data-book="${id}"]`).first()
      await cover.waitFor({ state: 'attached' })
      // The shelf may redraw as the account's books come in: the cover is then a new element.
      for (let left = 3; left; left--) { try { await cover.scrollIntoViewIfNeeded(); left = 1 } catch (error) { if (left === 1) throw error } }
      await page.waitForTimeout(1200)
      if (screen.agent) await cover.tap(); else await cover.click()
      let reader = await readerOf(page); await page.waitForTimeout(3500)
      const steps = [await look(reader, id).catch(async () => { reader = await readerOf(page); return look(reader, id) })]
      if (name === 'unread') {
        await page.waitForTimeout(9000)
        const step = await look(reader, id); say(step.at === '1:0:0' && step.saved === null && uploads.length === 0, `${tag}: opened and left alone, nothing is saved over the account's place`, { step, uploads })
        await context.close(); return
      }
      say(steps[0].fresh, `${tag}: opens in the new reader`, steps[0])
      let late = 0, text = 0
      const read = []
      for (let i = 0; i < 14 && text < 4; i++) {
        if (await reader.locator('[data-testid="continuous-reader"]').count()) { await page.mouse.move(width / 3, height / 2); if (engine === 'webkit' && screen.agent) await swipe(reader).catch(() => {}); else await page.mouse.wheel(0, 500) }
        else if (screen.agent) await page.touchscreen.tap(width - 40, height * .7)
        else await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(1500)
        let step = await look(reader, id).catch(async () => { reader = await readerOf(page); await page.waitForTimeout(1500); return look(reader, id) })
        // A busy machine writes later: up to four seconds more, with no hand on the page.
        // Nor is a page still turning read: its words are covered, and its place is the one before.
        const settling = () => (step.saved !== step.at && !/^1:0:0$/.test(step.at)) || step.words <= 10 || step.at === steps.at(-1).at
        for (let wait = 0; wait < 20 && settling(); wait++) { await page.waitForTimeout(200); step = { ...await look(reader, id).catch(async () => { reader = await readerOf(page); return look(reader, id) }), waited: (wait + 1) * 200 } }
        steps.push(step)
        if (!/^1:0:0$/.test(step.at)) { text++; read.push(step); if (step.saved !== step.at) late++ }
      }
      say(text === 4 && late === 0, `${tag}: each page read is saved`, steps)
      say(new Set(read.map(step => step.at)).size === read.length, `${tag}: each turn shows another page`, read)
      say(read.every(step => step.words > 10), `${tag}: the words of each page can be seen`, read)
      if (['frankenstein', 'hamlet'].includes(name)) say(steps[0].saved === null, `${tag}: nothing is saved on its title page`, steps[0])
      if (name === 'signed-in') say(uploads.length > 0 && Object.values(uploads.at(-1).books)[0]?.paragraphIndex > 0, `${tag}: the account has it`, uploads.length)
      const last = steps.at(-1), url = reader.url()
      await page.goto(url); await readerReady(page); await page.waitForTimeout(2000)
      let again = await look(page, id)
      for (let wait = 0; wait < 40 && again.words <= 10; wait++) { await page.waitForTimeout(200); again = await look(page, id).catch(() => again) }
      say(again.at === last.at && again.words > 10, `${tag}: reopened where it was`, { last, again })
      say(!errors.length, `${tag}: no page errors`, errors)
    } catch (error) { say(false, `${tag}: ran to its end`, [String(error).slice(0, 300), page.url()]); if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${tag.replace(/[ ,]+/g, '-')}.png`) }).catch(() => {}) }
    await context.close()
  }
  const waiting = SCREENS.flatMap(screen => CASES.map(name => ({ screen, name })))
  await Promise.all([1, 2, 3].map(async () => { while (waiting.length) await run(waiting.shift()) }))
  await browser.close()
}
close()
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
