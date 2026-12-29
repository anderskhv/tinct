#!/usr/bin/env node
/**
 * The whole book's Primer on a reader's own book in the new reader (Anders, 10 Dec 2026: "book-level primers are
 * missing from your own books"), on the built dist with the switch on. A library book has "⁂ the whole book · primer ·
 * summary" on its title page; an own book of two or more chapters has the same line in its first chapter's head.
 * For an own EPUB, a pasted text and a PDF made a Tinct text, at 1440 × 900 (and the EPUB at 390 × 844):
 *
 *   1. the line shows in the first chapter's head, under its title (Anders, 28 Dec 2026), with its primer and summary links; no other chapter has it;
 *   2. primer opens the chapter primers' card and is made through the chapter primers' route (the companion's primer,
 *      `/api/chat`, answered here by a stub: no model is reached), as the unit "book" with every chapter as a page;
 *   3. the card shows the stub's beats, and the primer is kept on this device as the chapters' primers are
 *      (`tinct:chapter-notes`, chapter "0");
 *   4. after a reload, primer opens the same card from what was kept, with no second request;
 *   5. summary opens the whole book's Summary (the own book's, through `/api/own-catch-up`, stubbed);
 *   6. a one-chapter own book has no such line (its chapter's primer is the whole book's), and no page error anywhere.
 *
 * Every /api/ route and Supabase are answered in the browser; headless and muted. Exit 1 on any failure.
 *
 *   cd app && npm run build && node scripts/check-new-reader-own-book-primer.mjs   (TINCT_DIST=<dir>, OWN_PRIMER_OUTPUT=<dir>)
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { chromium, devices } from '@playwright/test'
import { markInternal } from './lib/internalTraffic.cjs'
import { zip } from '../../addbooks/web/test/make-epub.mjs'

const dist = path.resolve(process.env.TINCT_DIST || 'dist')
const output = path.resolve(process.env.OWN_PRIMER_OUTPUT || 'artifacts/new-reader-own-book-primer')
await fs.mkdir(output, { recursive: true })
try { await fs.access(path.join(dist, 'app.html')) } catch { console.error(`check-new-reader-own-book-primer: no ${dist}/app.html; run npm run build`); process.exit(2) }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain' }
const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  const pathname = url.pathname === '/reader' ? '/app.html' : url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)
  const file = path.resolve(dist, '.' + pathname)
  if (!file.startsWith(dist + path.sep)) { res.writeHead(403); res.end(); return }
  try {
    const body = await fs.readFile(file)
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body)
  } catch { res.writeHead(404); res.end() }
})
await new Promise(resolve => server.listen(Number(process.env.OWN_PRIMER_PORT || 0), '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`

// The built client's own session key (sb-<project>-auth-token), so the reader is signed in from its first paint.
const sessionKeys = new Set(['sb-qa-auth-token'])
for (const name of await fs.readdir(path.join(dist, 'assets'))) {
  if (!name.endsWith('.js')) continue
  for (const match of (await fs.readFile(path.join(dist, 'assets', name), 'utf8')).matchAll(/https:\/\/([a-z0-9]+)\.supabase\.co/g)) sessionKeys.add(`sb-${match[1]}-auth-token`)
}
const USER = '00000000-0000-4000-8000-0000000000c1'

let failures = 0
const ok = (label, pass, detail) => { if (!pass) failures++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${label}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`) }

// ── The books ────────────────────────────────────────────────────────────────────────────────────────────────────
const words = (n, seed) => Array.from({ length: n }, (_, i) => `${seed}${'abcdefghij'[i % 10]}${i % 13}`).join(' ')
const CHAPTERS = [['c1', 'The Lamp'], ['c2', 'The Shade'], ['c3', 'The Room']]
  .map(([id, title], i) => [id, title, Array.from({ length: 6 }, (_, p) => `${i === 0 && p === 0 ? 'Lamplight ' : ''}${words(70, `${id}p${p}w`)}.`)])
const container = '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
const xhtml = (title, body) => `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body>${body}</body></html>`

/** An own EPUB of three chapters, with a contents. */
function chaptersEpub() {
  return zip([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', container],
    ['OEBPS/content.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">own-primer-qa</dc:identifier><dc:title>Lamplit Conjectures</dc:title><dc:creator>Gale Example</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${CHAPTERS.map(([id]) => `<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${CHAPTERS.map(([id]) => `<itemref idref="${id}"/>`).join('')}</spine></package>`],
    ['OEBPS/nav.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol>${CHAPTERS.map(([id, title]) => `<li><a href="${id}.xhtml">${title}</a></li>`).join('')}</ol></nav></body></html>`],
    ...CHAPTERS.map(([id, title, paras]) => [`OEBPS/${id}.xhtml`, xhtml(title, `<h1>${title}</h1>${paras.map(p => `<p>${p}</p>`).join('')}`), { deflate: true }]),
  ])
}

/** A pasted text as Add a book's Paste text writes it (library_2/paste-text.js pasteEpub): one document, stored. */
function pastedEpub(sections) {
  const body = sections.map(([, title, paras]) => `<h2>${title}</h2>${paras.map(p => `<p>${p}</p>`).join('')}`).join('')
  return zip([
    ['mimetype', 'application/epub+zip'],
    ['META-INF/container.xml', container],
    ['OEBPS/content.opf', '<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:5e7e0000-0000-4000-8000-0000000000c2</dc:identifier><dc:title>A Pasted Essay</dc:title><dc:creator></dc:creator><dc:language>en</dc:language></metadata><manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>'],
    ['OEBPS/chapter.xhtml', xhtml('A Pasted Essay', `<h1>A Pasted Essay</h1>${body}`)],
  ])
}

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const epubBook = (label, bytes, title) => ({ label, kind: 'epub', hex: sha(bytes).slice(0, 24), fileId: sha(bytes).slice(32, 64), title, bytes: [...bytes] })
const BOOKS = {
  epub: epubBook('own EPUB', chaptersEpub(), 'Lamplit Conjectures'),
  // Prose over SHORT_PIECE_WORDS with three top-level headings: three chapters (epubEdition.ts splitAtHeadings).
  pasted: epubBook('pasted text', pastedEpub(CHAPTERS.map(([id, title], i) => [id, title, Array.from({ length: 14 }, (_, p) => `${words(70, `${id}q${p}w`)}.`)])), 'A Pasted Essay'),
  single: epubBook('one-chapter pasted text', pastedEpub(CHAPTERS.slice(0, 1)), 'A Pasted Essay'),
  // A PDF made a Tinct text (as the state page keeps one, harness.d/s7-editions.js): its converted edition, read as text.
  pdf: { label: 'own PDF (Tinct text)', kind: 'pdf', hex: '5e7e0000a1b2c3d4e5f600c3', fileId: '5ea7e0000000000000000000000000c3', title: 'Field Conjectures',
    edition: { format: 'tinct-user-edition-v1', source: 'pdf', converter: 8, title: 'Field Conjectures', author: 'Gale Example', language: 'en',
      chapters: CHAPTERS.map(([, title, paras], i) => ({ number: i + 1, title, paragraphs: paras, kinds: [], links: [], figures: [], pages: paras.map((_, p) => 1 + i * 3 + Math.floor(p / 2)) })) } },
}

// ── The stub backend ─────────────────────────────────────────────────────────────────────────────────────────────
const PRIMER = { kind: 'textbook', role: 'In brief', gist: 'A short book on lamps and shades, read as one argument about light.',
  sections: [{ title: "How it's built", items: [{ text: 'Three chapters: the lamp, the shade, the room where they meet.', cite: '{p. 1}' }] },
    { title: 'Watch for', items: [{ text: 'How each chapter answers the one before it.', cite: '{p. 2}' }] }] }
const answer = text => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text }], stop_reason: 'end_turn' }) })

async function open(browser, book, { phone = false, spread = false, tablet = false, log, reuse = null } = {}) {
  const viewport = tablet ? { width: 810, height: 986 } : phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const context = reuse ?? await browser.newContext({ viewport, deviceScaleFactor: 2,
    userAgent: tablet ? devices['iPad Pro 11'].userAgent : undefined,
    hasTouch: phone || tablet, isMobile: phone || tablet, serviceWorkers: 'block', reducedMotion: 'reduce' })
  if (!reuse) {
    await context.route('**/*', async route => {
      const request = route.request(), u = new URL(request.url())
      const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
      if (u.hostname.endsWith('.supabase.co')) {
        if (u.pathname === '/auth/v1/user') return json(200, { id: USER, aud: 'authenticated', email: 'qa-own-primer@test.tinct.app', user_metadata: {} })
        if (u.pathname.startsWith('/rest/v1/') && !u.pathname.startsWith('/rest/v1/rpc/')) return json(200, [])
        return json(200, {})
      }
      if (u.origin !== origin) return route.fulfill({ status: 404, body: '' })
      if ((u.pathname === '/api/chat' || u.pathname === '/api/lab-chat') && request.method() === 'POST') {
        const body = request.postDataJSON() ?? {}
        const action = body.companion?.chapter?.action
        log.chat.push({ path: u.pathname, action, pages: body.companion?.context?.pages?.length ?? 0, bookId: JSON.stringify(body).includes('userbook') })
        if (action?.kind === 'primer') return route.fulfill(answer(JSON.stringify(PRIMER)))
        return json(404, {})
      }
      if (u.pathname === '/api/own-catch-up') {
        log.catchUp.push(request.method())
        if (request.method() === 'GET') return json(200, { notes: [], overview: null, steps: [], current: null })
        const body = request.postDataJSON() ?? {}
        return json(200, body.kind === 'overview' ? { overview: 'The book in brief.', cached: false } : { note: `Chapter ${body.chapter} in brief.`, recap: `Chapter ${body.chapter} in brief.`, chapter: body.chapter, cached: false })
      }
      if (u.pathname === '/api/user-books' && request.method() === 'GET') return json(200, { books: [] })
      if (/^\/api\/user-books\/(marks|cards)\//.test(u.pathname)) return json(200, { marks: [], cards: [], rev: 0 })
      if (u.pathname === '/api/user-books/places') return json(200, { places: {} })
      if (u.pathname === '/api/edition-patches') return json(200, [])
      if (u.pathname.startsWith('/api/')) return json(404, {})
      return route.continue()
    })
    await context.addInitScript(({ keys, user }) => {
      if (sessionStorage.getItem('own-primer-seeded')) return
      sessionStorage.setItem('own-primer-seeded', '1')
      localStorage.setItem('tinct:wipe-v1-done', '1')
      localStorage.setItem('tinct:new-reader', '1')
      // A returning reader: the full chapter head, not the first-visit hint.
      localStorage.setItem('tinct:selection-actions-used', '1')
      localStorage.setItem('tinct-lab-prefs', JSON.stringify({ theme: 'book', seenOnce: { 'intro:device': true, [`intro:account:${user}`]: true } }))
      const session = JSON.stringify({ access_token: 'qa-own-primer', refresh_token: 'qa-refresh', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: { id: user, email: 'qa-own-primer@test.tinct.app', aud: 'authenticated', user_metadata: {} } })
      for (const key of keys) localStorage.setItem(key, session)
      Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { throw new Error('No microphone') } } })
      HTMLMediaElement.prototype.play = async function () { this.muted = true }
    }, { keys: [...sessionKeys], user: USER })
  }
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  if (!reuse) {
    await page.goto(`${origin}/robots.txt`)
    await page.evaluate(async ({ book, user }) => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('tinct-addbook', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'key' })
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      const record = book.kind === 'pdf'
        ? { key: `pdf:${book.hex}`, kind: 'pdf', owner: user, name: 'field.pdf', title: book.title, author: 'Gale Example', pages: 9, cloudId: book.fileId, edition: book.edition, layout: { default: 'text' }, scan: { v: 1, pages: 9, textPages: 9, layout: { default: 'text' } } }
        : { key: `epub:${book.hex}`, kind: 'epub', name: `${book.title}.epub`, title: book.title, owner: user, cloudId: book.fileId, bytes: new Uint8Array(book.bytes).buffer }
      if (book.kind === 'pdf') localStorage.setItem(`tinct-addbook:edition:${book.hex}`, JSON.stringify('text'))
      await new Promise((resolve, reject) => {
        const tx = db.transaction('books', 'readwrite')
        tx.objectStore('books').put(record)
        tx.oncomplete = resolve
        tx.onerror = () => reject(tx.error)
      })
      db.close()
    }, { book: { ...book, bytes: book.bytes ?? null }, user: USER })
  }
  if (tablet) await page.evaluate(({ hex, converter }) => {
    localStorage.setItem(`tinct-addbook:place:${hex}`, JSON.stringify({ chapterNumber: 1, paragraphIndex: 2, wordIndex: 0, updatedAt: Date.now(), converter }))
  }, { hex: book.hex, converter: book.edition.converter })
  const view = tablet ? '&view=margin' : phone ? '&layout=phone' : `&layout=desktop&view=${spread ? 'two-page' : 'margin'}`
  await page.goto(`${origin}/reader?userBook=${book.hex}&sharedReader=1${view}`, { waitUntil: 'domcontentloaded' })
  try {
    await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 90000 })
  } catch (error) {
    await page.screenshot({ path: path.join(output, `not-ready-${book.hex}.png`) }).catch(() => {})
    console.log('   not ready:', JSON.stringify(await page.evaluate(() => ({ url: location.href, stored: localStorage.getItem('tinct:new-reader'), html: document.documentElement.dataset.newReader, lab: document.querySelector('.lab')?.className ?? null, text: document.body.innerText.slice(0, 300) })).catch(() => null)), errors.slice(0, 3))
    throw error
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  return { context, page, errors }
}

const line = page => page.locator('[data-testid="nr-whole-book-line"]')
const visibleLine = async page => (await line(page).count()) > 0 && await line(page).first().isVisible()

/** Opens the whole book's Primer from its line and waits for the card's beats. */
async function openPrimer(page) {
  await line(page).first().scrollIntoViewIfNeeded()
  await line(page).first().locator('[data-testid="nr-primer-line-primer"]').click()
  const card = page.locator('[data-testid="nr-card"]').filter({ has: page.locator('[data-testid="nr-card-answer"]') }).first()
  await card.waitFor({ timeout: 20000 })
  return card
}

const storedBookPrimer = (page, bookId) => page.evaluate(bookId => {
  const map = JSON.parse(localStorage.getItem('tinct:chapter-notes') || '{}')
  return Object.entries(map).filter(([key]) => key.includes(`/${bookId}/`) && /\/0\/primer\//.test(key)).map(([key, value]) => ({ key, beats: value.beats.map(beat => beat.title) }))
}, bookId)

async function run(browser, name, { phone = false, spread = false } = {}) {
  const book = BOOKS[name]
  const shot = `${name}${phone ? '-phone' : spread ? '-spread' : ''}`
  const tag = `${book.label}${phone ? ' (phone)' : spread ? ' (spread)' : ''}`
  const log = { chat: [], catchUp: [] }
  const first = await open(browser, book, { phone, spread, log })
  const { page } = first
  const info = await page.evaluate(() => {
    const root = document.querySelector('.lab')
    return { newReader: root?.dataset.newReader, layout: root?.dataset.nrLayout, bookId: root?.dataset.bookId, chapter: root?.dataset.chapter,
      heads: [...document.querySelectorAll('[data-testid="nr-chapter-head"]')].map(head => ({ chapter: head.dataset.chapter, line: !!head.querySelector('[data-testid="nr-whole-book-line"]') })) }
  })
  ok(`${tag}: the new reader opened the own book (${info.layout})`, info.newReader === '1' && /^userbook-/.test(info.bookId || ''), info)
  if (name === 'single') {
    ok(`${tag}: a one-chapter book has no line for the whole book`, (await line(page).count()) === 0, info.heads)
    ok(`${tag}: no page errors`, first.errors.length === 0, first.errors.slice(0, 3))
    await first.context.close()
    return
  }
  ok(`${tag}: "⁂ the whole book · primer · summary" stands in the first chapter's head`, await visibleLine(page)
    && info.heads.every(head => head.line === (head.chapter === String(info.heads[0]?.chapter)))
    && /the whole book\s*·\s*primer\s*·\s*summary/i.test((await line(page).first().innerText()).replace(/\s+/g, ' ')), info.heads)
  const geometry = await page.evaluate(() => {
    const whole = document.querySelector('[data-testid="nr-whole-book-line"]')?.getBoundingClientRect()
    const unit = whole && document.querySelector('[data-testid="nr-whole-book-line"]')?.closest('[data-testid="nr-chapter-head"]')?.querySelector('[data-testid="nr-head-chapter"]')?.getBoundingClientRect()
    return whole && unit ? { line: Math.round(whole.top), head: Math.round(unit.bottom) } : null
  })
  ok(`${tag}: the line is under the chapter's "CHAPTER 1."`, !!geometry && geometry.line >= geometry.head, geometry)
  await page.screenshot({ path: path.join(output, `${shot}-entry.png`) })

  // Primer: the chapter primers' card, made through their route, as the whole book.
  const card = await openPrimer(page)
  await card.locator('h4').first().waitFor({ timeout: 20000 })
  const shown = await card.innerText()
  ok(`${tag}: primer opens the chapter primers' card with the book's primer`, /In brief/.test(shown) && /lamps and shades/.test(shown) && /Watch for/i.test(shown), shown.slice(0, 200))
  const primers = log.chat.filter(entry => entry.action?.kind === 'primer')
  ok(`${tag}: made once through the companion's primer route as the unit "book", every chapter a page, no book id`, primers.length === 1
    && primers[0].path === '/api/chat' && primers[0].action.unitKey === 'book' && primers[0].action.unitKind === 'book' && primers[0].pages === 3 && !primers[0].bookId, primers)
  ok(`${tag}: the open card marks its line`, await page.locator('[data-testid="nr-whole-book-line"].is-on').count() === 1)
  const stored = await storedBookPrimer(page, info.bookId)
  ok(`${tag}: kept on this device with the chapters' primers (tinct:chapter-notes, chapter 0)`, stored.length === 1 && stored[0].beats[0] === 'In brief', stored)
  await page.screenshot({ path: path.join(output, `${shot}-primer.png`) })

  // Reopened after a reload: from what was kept, with no second request.
  await page.close()
  const again = await open(browser, book, { phone, spread, log, reuse: first.context })
  const reopened = await openPrimer(again.page)
  const reshown = await reopened.innerText()
  ok(`${tag}: after a reload, primer reopens from this device with no new request`, /lamps and shades/.test(reshown) && log.chat.filter(entry => entry.action?.kind === 'primer').length === 1, { requests: log.chat.length })
  // The phone's sheet has no × (owner ruling 11 Dec 2026: swiped down, or its scrim); Escape closes every card.
  if (phone) await again.page.keyboard.press('Escape')
  else await reopened.locator('[data-testid="nr-card-close"]').dispatchEvent('click')
  await again.page.waitForTimeout(400)

  // Summary: the own book's whole-book Summary.
  await line(again.page).first().locator('[data-testid="nr-primer-line-summary"]').click()
  const summary = again.page.locator('[data-testid="lab-catch-up-body"]').first()
  const summaryShown = await summary.getByText('The book in brief.').waitFor({ timeout: 20000 }).then(() => true, () => false)
  ok(`${tag}: summary opens the whole book's Summary`, summaryShown && log.catchUp.length > 0, { catchUp: log.catchUp.length })
  await again.page.screenshot({ path: path.join(output, `${shot}-summary.png`) })
  ok(`${tag}: no page errors`, first.errors.length === 0 && again.errors.length === 0, [...first.errors, ...again.errors].slice(0, 3))
  await first.context.close()
}

async function checkTabletCatchUp(browser) {
  const log = { chat: [], catchUp: [] }
  const { context, page, errors } = await open(browser, BOOKS.pdf, { tablet: true, log })
  try {
    const root = page.locator('.lab')
    const requests = []
    page.on('request', request => {
      if (/\/api\/(?:own-catch-up|lab-catch-up|lab-recap)/.test(request.url())) requests.push(request)
    })
    const start = await root.evaluate(el => [el.dataset.place, el.dataset.nrLayout, el.dataset.marginRoom])
    ok('converted PDF: starts in Scroll at the saved word', start.join() === '2:0,margin,tablet-portrait', start)
    await page.getByTestId('nr-header-t').tap()
    await page.locator('[data-testid="nr-menu-row"][data-row="catch-me-up"]').tap()
    const card = page.locator('[data-testid="nr-card"][data-kind="catch-up"]')
    await card.getByText('Chapter 1 in brief.').waitFor({ timeout: 10000 })
    const post = requests.find(request => request.method() === 'POST')?.postDataJSON()
    ok('converted PDF: Catch me up calls only the private route through this paragraph',
      requests.length === 2 && log.catchUp.join() === 'GET,POST' && post?.book === BOOKS.pdf.hex && post.through === 2
      && post.text === BOOKS.pdf.edition.chapters[0].paragraphs.slice(0, 3).join('\n\n'))
    ok('converted PDF: shows progress in the current chapter', /\d+% in/.test(await card.locator('[data-here="true"]').innerText()))
    await card.getByTestId('nr-card-close').tap()
    await card.waitFor({ state: 'hidden' })
    ok('converted PDF: returns to the saved word without errors', await root.getAttribute('data-place') === '2:0' && errors.length === 0, errors)
  } finally { await context.close() }
}

const browser = await markInternal(await chromium.launch({ headless: true, args: ['--mute-audio'] }))
try {
  const only = (process.env.OWN_PRIMER_ONLY || '').split(',').filter(Boolean)
  if (!only.length || only.includes('pdf')) await checkTabletCatchUp(browser)
  for (const [name, options] of [['epub', {}], ['epub', { spread: true }], ['pasted', {}], ['pdf', {}], ['epub', { phone: true }], ['single', {}]]) {
    if (only.length && !only.includes(name)) continue
    try { await run(browser, name, options) } catch (error) { ok(`${BOOKS[name].label}${options.phone ? ' (phone)' : options.spread ? ' (spread)' : ''}: ran to the end`, false, String(error?.message || error).slice(0, 300)) }
  }
} finally {
  await browser.close()
  server.close()
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed')
process.exit(failures ? 1 : 0)
