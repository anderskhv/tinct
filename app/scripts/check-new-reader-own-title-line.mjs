#!/usr/bin/env node
/**
 * Primer and Summary stand under the title in a reader's own book, and under the author lines that belong to it
 * (Anders, 28 Dec 2026: "primer and summary are in the wrong spot in converted books, should be under the title as they
 * are in library books"). The whole book's line stood above the first chapter's heading.
 * PDFs made a Tinct text (author's post under the name, as converted today and before; no author line; no title of its
 * own), own EPUBs with and without a subtitle and author, a pasted text and an article, on the two-page book, Scroll,
 * the tablet both ways and the phone: the order down the page, the room between the lines as in a library chapter,
 * nothing over anything else, the open Primer under its own link, a mark on an author line, the place kept over a reload,
 * and a library chapter for comparison. Every book, own PDFs included, has its chapter's own Primer and Summary too.
 *   READER_ENGINES=chromium,webkit NEW_READER_DIST=<dir> node scripts/check-new-reader-own-title-line.mjs [--only <surface>] [--book <name>] [--out <dir>]
 */
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import * as playwright from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { handoffAt, readerContext, readerReady, serveDist } from './lib/newReaderDist.mjs'
import { zip } from '../../addbooks/web/test/make-epub.mjs'

const option = name => { const at = process.argv.indexOf(name); return at < 0 ? null : process.argv[at + 1] }
const out = option('--out')
if (out) fs.mkdirSync(out, { recursive: true })
const { origin, close } = await serveDist(process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname)
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
const picked = (list, name) => list.filter(item => !option(name) || option(name).split(',').includes(item.name))
const SURFACES = picked([
  { name: 'desktop-book', size: [1440, 900], view: 'two-page' },
  { name: 'desktop-scroll', size: [1440, 900], view: 'margin' },
  { name: 'ipad-upright', size: [834, 1112], agent: IPAD, touch: true, tablet: true },
  { name: 'ipad-sideways', size: [1194, 790], agent: IPAD, touch: true, tablet: true },
  { name: 'phone', size: [390, 844], agent: IPHONE, touch: true },
], '--only')
const prose = (n, seed) => Array.from({ length: n }, (_, i) => ['Every', 'lamp', 'in', 'the', 'harbour', 'was', 'lit', 'before', 'evening', seed][i % 10]).join(' ') + '.'
const paras = (seed, n = 8) => Array.from({ length: n }, (_, i) => prose(60 + i, seed + i))
const POST = 'Keeper, Example Harbour Trust'
const VERSE = ['The lamps go out along the shore,', 'the boats come in by one and one,', 'and no one asks them any more.', '—Another Keeper, “Harbour”']
const pdf = (name, title, first, { author = 'Gale Example', kinds = [], opening = [], converter = 10 } = {}) => ({ name, kind: 'pdf', title,
  edition: { format: 'tinct-user-edition-v1', source: 'pdf', converter, title, author, language: 'en',
    chapters: [[first, [...opening, ...paras('salt')], kinds], ['The Shade', paras('glass'), []], ['The Room', paras('stone'), []]].map(([chapter, text, k], i) => ({ number: i + 1, title: chapter, paragraphs: text,
      kinds: text.map((_, p) => k[p] ?? null), links: [], figures: [], pages: text.map((_, p) => 1 + i * 3 + Math.floor(p / 3)) })) } })
const container = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
const xhtml = (title, body) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body>${body}</body></html>`
const epub = (name, title, credits = '') => {
  const chapters = [['c1', 'The Lamp', credits], ['c2', 'The Shade', ''], ['c3', 'The Room', '']]
  return { name, kind: 'epub', title, bytes: zip([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', container],
    ['OEBPS/content.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">own-title-${name}</dc:identifier><dc:title>${title}</dc:title><dc:creator>Gale Example</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map(([id]) => `<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${chapters.map(([id]) => `<itemref idref="${id}"/>`).join('')}</spine></package>`],
    ['OEBPS/nav.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>${chapters.map(([id, chapter]) => `<li><a href="${id}.xhtml">${chapter}</a></li>`).join('')}</ol></nav></body></html>`],
    ...chapters.map(([id, chapter, lines]) => ['OEBPS/' + id + '.xhtml', xhtml(chapter, `<h1>${chapter}</h1>${lines}${paras(id).map(p => `<p>${p}</p>`).join('')}`), { deflate: true }])]) }
}
/** As Add a book's Paste text and Insert link write it (library_2/paste-text.js pasteEpub). */
const pasted = (name, title, author, source) => ({ name, kind: 'epub', title, bytes: zip([['mimetype', 'application/epub+zip'], ['META-INF/container.xml', container],
  ['OEBPS/content.opf', `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:5e7e0000-0000-4000-8000-${name.padEnd(12, '0').replace(/[^0-9a-f]/g, 'a').slice(0, 12)}</dc:identifier><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>`],
  ['OEBPS/chapter.xhtml', xhtml(title, `<h1>${title}</h1>${source}${['The Lamp', 'The Shade', 'The Room'].map((h, i) => `<h2>${h}</h2>${paras('w' + i, 14).map(p => `<p>${p}</p>`).join('')}`).join('')}`)]]) })
const BOOKS = picked([
  pdf('pdf-post', 'The Harbour Moment', 'The Harbour Moment', { opening: [POST, ...VERSE], kinds: ['byline', 'line', 'line', 'line', 'line'] }),
  pdf('pdf-post-older', 'The Harbour Moment', 'The Harbour Moment', { opening: [POST, ...VERSE], kinds: [null, 'line', 'line', 'line', 'line'], converter: 8 }),
  pdf('pdf-author', 'The Harbour Moment', 'The Harbour Moment'),
  pdf('pdf-no-author', 'The Harbour Moment', 'The Harbour Moment', { author: '' }),
  pdf('pdf-chapters', 'Field Conjectures', 'The Lamp'),
  pdf('pdf-untitled', 'harbour-scan', 'Pages 1–20', { author: '' }),
  epub('epub', 'Lamplit Conjectures'),
  epub('epub-credits', 'Lamplit Conjectures', '<p class="subtitle">A Study of Harbours</p><p class="byline">by Gale Example</p>'),
  pasted('pasted', 'A Pasted Essay', 'Pasted text', ''),
  pasted('article', 'The Winter Ferry', 'Iris Lake', '<p>From <a href="https://example.com/ferry">example.com</a></p>'),
  { name: 'library', kind: 'library' },
], '--book')
const PRIMER = { kind: 'textbook', role: 'In brief', gist: 'A short book on lamps, read as one argument about light.', sections: [{ title: 'Watch for', items: [{ text: 'How each chapter answers the one before it.', cite: '{p. 2}' }] }] }

// The built client's own session key, so the reader is signed in from its first paint: own books are the account's.
const dist = process.env.NEW_READER_DIST || new URL('../dist', import.meta.url).pathname
const USER = '00000000-0000-4000-8000-0000000000c1'
const keys = new Set(['sb-qa-auth-token'])
for (const name of fs.readdirSync(dist + '/assets')) if (name.endsWith('.js')) for (const match of fs.readFileSync(dist + '/assets/' + name, 'utf8').matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) keys.add(`sb-${match[1]}-auth-token`)
const person = { id: USER, aud: 'authenticated', email: 'qa-own-title@test.tinct.app', user_metadata: {} }
const session = JSON.stringify({ access_token: 'qa-own-title', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: person })

let failed = 0
const say = (ok, text, detail) => { if (!ok) failed += 1; console.log((ok ? 'ok   ' : 'FAIL ') + text + (ok ? '' : ' ' + JSON.stringify(detail))) }

/** The first chapter's opening as drawn: each part's words, top and foot. */
const look = page => page.evaluate(() => {
  const seen = el => { if (!el) return null; const r = el.getBoundingClientRect(), s = getComputedStyle(el); if (!r.width || !r.height || s.visibility === 'hidden') return null
    const range = document.createRange(); range.selectNodeContents(el); const rects = [...range.getClientRects()].filter(q => q.width > 1 && q.height > 1)
    return { text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60), top: Math.min(...rects.map(q => q.top)), foot: Math.max(...rects.map(q => q.bottom)), left: Math.min(...rects.map(q => q.left)), right: Math.max(...rects.map(q => q.right)) } }
  const head = [...document.querySelectorAll('[data-testid="nr-chapter-head"]')].find(el => el.getBoundingClientRect().width > 0)
  const scope = head?.parentElement
  const lines = [...(scope?.querySelectorAll('.lab-hearing-line') ?? [])].map(el => ({ ...seen(el), paragraph: Number(el.dataset.paragraph), kind: /is-kind-(\w+)/.exec(el.className)?.[1] ?? null })).filter(line => line.text)
  return { title: seen(head?.querySelector('.nr-head-name')) ?? seen(head?.querySelector('.nr-head-chapter')), unit: seen(head?.querySelector('.nr-head-chapter')), author: seen(head?.querySelector('.nr-pdf-source, .nr-article-author')),
    chapterLine: seen(head?.querySelector('.nr-primer-line:not(.nr-own-whole) .nr-primer-run')), wholeLine: seen(head?.querySelector('.nr-own-whole-run')), lines, width: innerWidth, height: innerHeight }
})

for (const engine of (process.env.READER_ENGINES || 'chromium,webkit').split(',')) {
  const browser = await markInternal(await playwright[engine].launch())
  for (const surface of SURFACES) for (const book of BOOKS) {
    const label = engine + ' · ' + surface.name + ' · ' + book.name
    const hex = book.kind === 'library' ? null : createHash('sha256').update(book.name).digest('hex').slice(0, 24)
    const id = hex ? 'userbook-' + hex : 'moby-dick'
    const context = await readerContext(browser, origin, { phone: !!surface.touch && engine !== 'firefox', scale: surface.name === 'phone' ? 2 : 1, userAgent: surface.agent, viewport: { width: surface.size[0], height: surface.size[1] }, init: {
      ...(hex ? {} : { handoff: handoffAt('moby-dick', 1, 0, 0) }),
      local: { 'tinct:wipe-v1-done': '1', ...(hex ? Object.fromEntries([...keys].map(key => [key, session])) : {}), 'tinct-lab-prefs': JSON.stringify({ theme: 'light', seenOnce: { 'intro:device': true, ['intro:account:' + USER]: true } }), ...(book.kind === 'pdf' ? { ['tinct-addbook:edition:' + hex]: JSON.stringify('text') } : {}) } } })
    if (surface.tablet) await context.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' }); Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }) })
    await context.route('**/api/**', route => { const url = new URL(route.request().url())
      if (/^\/api\/(lab-)?chat$/.test(url.pathname)) return route.fulfill({ json: { content: [{ type: 'text', text: JSON.stringify(PRIMER) }], stop_reason: 'end_turn' } })
      const kept = url.pathname === '/api/edition-patches' ? [] : url.pathname === '/api/user-books' ? { books: [] } : url.pathname === '/api/user-books/places' ? { places: {} } : /^\/api\/user-books\/(marks|cards)\//.test(url.pathname) ? { marks: [], cards: [], rev: 0 } : null
      return route.fulfill(kept ? { json: kept } : { status: 404, json: {} }) })
    if (hex) await context.route(url => url.hostname.endsWith('.supabase.co'), route => { const path = new URL(route.request().url()).pathname
      return route.fulfill({ json: path === '/auth/v1/user' ? person : path.startsWith('/rest/v1/') && !path.startsWith('/rest/v1/rpc/') ? [] : {} }) })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    try {
      if (hex) {
        await page.goto(origin + '/privacy.html')
        await page.evaluate(async ({ book, hex, user }) => {
          const db = await new Promise((resolve, reject) => { const request = indexedDB.open('tinct-addbook', 1)
            request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'key' }); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
          const record = book.kind === 'pdf' ? { key: 'pdf:' + hex, kind: 'pdf', owner: user, cloudId: hex + '0000c1c1', name: 'field.pdf', title: book.title, author: book.edition.author, pages: 9, edition: book.edition, layout: { default: 'text' }, scan: { v: 1, pages: 9, textPages: 9, layout: { default: 'text' } } }
            : { key: 'epub:' + hex, kind: 'epub', owner: user, cloudId: hex + '0000c1c1', name: book.title + '.epub', title: book.title, bytes: new Uint8Array(book.bytes).buffer }
          await new Promise((resolve, reject) => { const tx = db.transaction('books', 'readwrite'); tx.objectStore('books').put(record); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
          db.close()
        }, { book: { ...book, bytes: book.bytes ? [...book.bytes] : null }, hex, user: USER })
      }
      const url = origin + '/reader?' + (hex ? 'userBook=' + hex + '&' : '') + 'sharedReader=1' + (surface.view ? '&layout=desktop&view=' + surface.view : '')
      const open = async () => { await page.goto(url, { waitUntil: 'domcontentloaded' }); await readerReady(page); await page.evaluate(() => document.fonts.ready); await page.waitForFunction(() => document.documentElement.getAttribute('data-nr-marking') !== 'loading', null, { timeout: 30000 }); await page.waitForTimeout(2000) }
      await open()
      const now = await look(page)
      if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-${book.name}.png` })
      if (process.argv.includes('--print')) console.log(label, JSON.stringify(now, (k, v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v).slice(0, 1500))
      const credits = now.lines.filter((line, i) => ['subtitle', 'byline'].includes(line.kind) && now.lines.slice(0, i).every(before => ['subtitle', 'byline'].includes(before.kind)))
      const body = now.lines[credits.length]
      const order = [now.unit, now.title === now.unit || now.title?.text === now.unit?.text ? null : now.title, now.author, ...credits, now.chapterLine, now.wholeLine, body].filter(Boolean)
      const apart = order.every((part, i) => !i || part.top >= order[i - 1].foot - 8)
      say(order.length >= 3 && apart && order.every(part => part.left >= 0 && part.right <= now.width + 1), label + ': title, author lines, Primer and Summary, text, one under the other', order.map(part => [part.text, Math.round(part.top), Math.round(part.foot)]))
      // Every chapter's own Primer and Summary under its title, as a library chapter has them; an own PDF's source line
      // took their place until 31 Dec 2026 (Anders: "in an imported book you don't get the primer and summary pills").
      say(!!now.chapterLine, label + ': the chapter\'s own Primer and Summary stand under its title', { chapterLine: now.chapterLine, author: now.author })
      if (book.kind !== 'library') say(!!now.wholeLine && (book.name.endsWith('post') || book.name.endsWith('older') || book.name === 'epub-credits' ? credits.length > 0 : credits.length === 0), label + ': the whole book\'s line is there, and the author lines are the title\'s', { whole: now.wholeLine, kinds: now.lines.slice(0, 5).map(line => line.kind) })
      const aid = now.chapterLine ?? now.wholeLine, above = order[order.indexOf(aid) - 1], last = now.wholeLine ?? now.chapterLine
      console.log('     ' + label + ': room above ' + Math.round(aid.top - above.foot) + ', below ' + Math.round(body.top - last.foot))
      if (hex) {
        await page.locator('[data-testid="nr-whole-book-line"] [data-testid="nr-primer-line-primer"]').first()[surface.touch ? 'tap' : 'click']({ timeout: 8000 })
        const opened = await page.locator('[data-testid="nr-card"]').first().waitFor({ timeout: 8000 }).then(() => true, () => false)
        await page.waitForTimeout(600)
        say(opened && await page.locator('[data-testid="nr-whole-book-line"].is-on').count() > 0, label + ': its Primer opens and the line shows it')
        if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-${book.name}-open.png` })
      }
      if (credits.length && !surface.touch) {
        // A mark on an author line is drawn on its words, where the line stands.
        await open()
        const words = page.locator('.lab-hearing-line:is(.is-kind-subtitle, .is-kind-byline) .lab-hearing-word:visible')
        const from = await words.nth(0).boundingBox(), to = await words.nth(2).boundingBox()
        await page.mouse.move(from.x + 2, from.y + from.height / 2); await page.mouse.down(); await page.mouse.move(to.x + 4, to.y + to.height / 2, { steps: 5 }); await page.mouse.move(to.x + to.width - 2, to.y + to.height / 2, { steps: 5 }); await page.mouse.up()
        await page.locator('[data-testid="nr-selection-bar"]').waitFor({ timeout: 8000 })
        const drawn = () => page.evaluate(() => { const box = el => el?.getBoundingClientRect(), word = box(document.querySelector('.lab-hearing-line:is(.is-kind-subtitle, .is-kind-byline) .lab-hearing-word')), ink = [...document.querySelectorAll('.lab-hearing-line:is(.is-kind-subtitle, .is-kind-byline) .lab-highlight-stroke')].map(box).filter(r => r.width > 0).sort((x, y) => x.left - y.left)[0]
          return { word: word && [word.top, word.bottom, word.left], ink: ink && [ink.top, ink.bottom, ink.left], on: !!word && !!ink && ink.top < word.bottom && ink.bottom > word.top && Math.abs(ink.left - word.left) < 24 } })
        await page.waitForTimeout(500)
        const mark = await drawn()
        if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-${book.name}-mark.png` })
        say(mark.on, label + ': words chosen on an author line are marked where they stand', mark)
        await page.keyboard.press('Escape')
      }
      if (hex) {
        // Read on, come back: the same word.
        await open()
        const place = () => page.evaluate(() => { const word = [...document.querySelectorAll('.lab-hearing-line[data-paragraph] .lab-hearing-word')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 64 && r.bottom < innerHeight }).sort((x, y) => { const p = x.getBoundingClientRect(), q = y.getBoundingClientRect(); return p.top - q.top || p.left - q.left })[0]
          return word && [document.querySelector('.lab').dataset.chapter, word.closest('.lab-hearing-line').dataset.paragraph, word.dataset.wordIndex ?? word.dataset.fragmentWord ?? word.textContent].join(':') })
        // Scrolled text comes back with the kept word on the reading line, not at the top edge: there, the kept word itself is compared, and it must be on the screen.
        const kept = above => page.evaluate(above => { const root = document.querySelector('[data-testid="lab-root"]'), [paragraph, word] = (root.dataset.place ?? '').split(':')
          const shown = [...document.querySelectorAll(`.lab-hearing-line[data-paragraph="${paragraph}"] .lab-hearing-word`)].filter(el => (el.dataset.wordIndex ?? el.dataset.fragmentWord) === word).some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom >= above && r.top < innerHeight })
          return { at: root.dataset.chapter + ':' + root.dataset.place, shown, stored: Object.keys(localStorage).filter(key => key.startsWith('tinct-addbook:place:')).map(key => JSON.parse(localStorage.getItem(key))).map(b => [b.chapterNumber, b.paragraphIndex, b.wordIndex].join(':')).join() } }, above)
        const start = await place()
        const scroller = page.locator('[data-testid="continuous-reader"]:visible')
        if (await scroller.count() && !surface.touch) { await page.mouse.move(560, 500); for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 150); await page.waitForTimeout(120) } } else if (await scroller.count()) await scroller.first().evaluate(el => { el.dispatchEvent(new Event('touchstart', { bubbles: true })); el.scrollBy(0, 900) }); else await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(3000)
        const scrolled = await scroller.count() > 0
        const left = await place(), keptLeft = await kept(0)
        await open()
        const back = await place(), keptBack = await kept(56)
        say(left !== start && (scrolled ? keptLeft.at === keptBack.at && keptLeft.stored === keptLeft.at && keptBack.stored === keptLeft.at && keptLeft.shown && keptBack.shown : back === left), label + ': read on and opened again, the same place', { start, left, back, keptLeft, keptBack })
      }
      say(errors.length === 0, label + ': no page errors', errors.slice(0, 3))
    } catch (error) { say(false, label + ': ran', String(error).slice(0, 300)); if (out) await page.screenshot({ path: `${out}/${engine}-${surface.name}-${book.name}-error.png` }).catch(() => {}) }
    await context.close()
  }
  await browser.close()
}
close()
console.log(failed ? failed + ' failed' : 'all good')
process.exit(failed ? 1 : 0)
