// A link imports the article (Anders, 9 Nov 2026: "import articles rather than pasting text via link"), from
// "Insert link", one of the three choices of "Add your own" (Anders, 9 Nov 2026: "3 options, upload, insert
// link, paste text… no extra links, keep it clean"). A link pasted alone into Paste text goes to Insert link.
//
// Loads the built site (dist/) in headless Chromium, desktop and phone, and asserts:
// 1. Signed in, the library pop-up: the one line for a link or text, then Add, takes a
//    link; nothing is fetched until Add; Add imports it ("Importing the article from …") and the reader opens
//    the article: its title, its "From <site>" line and its paragraphs, without the site's menu, ads or
//    comments. A pasted link stays on its one line, as pasted, and imports the same way.
// 2. Signed out, /byob: Insert link (and a link pasted into Paste text) keeps the link on the device; sign-in
//    names the article by its site; after a faked sign-in /preparing imports it and the reader opens it.
// 3. A page that shares no text (a JavaScript-only page, a paywall): the honest message, the link kept, no
//    book and no upload. In the pop-up and on /preparing (with the way back to /byob, where the link still is).
// 4. Pasted text behaves as before: no import request, the text in the reader.
// 5. A link to a PDF (Anders, 11 Nov 2026: "when someone inserts a pdf link we shud just open it"): in the
//    pop-up and via /byob, Tinct's server fetches the file once (/api/import-file, the real route) and it is
//    added as a chosen file. The rights question comes before the download, in the pop-up or on /preparing
//    (signed out: sign-in's line), never back in the library. Too large and not-a-PDF links say why.
//
// /api/import-article is the real Worker route (src/worker/routes/importArticle.ts, loaded through Vite's
// SSR loader), whose page fetch is answered from src/worker/__fixtures__/articles: nothing leaves the
// machine. Every account call is answered here too. Run after `npm run build`, from app/ or app/scripts:
// node scripts/check-import-article.mjs   (IMPORT_ARTIFACTS=<dir> also writes screenshots)
import { chromium, webkit } from '@playwright/test'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'
import { createServer as createViteServer } from 'vite'
import { makePdf } from '../../addbooks/web/test/make-pdf.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(APP, 'dist')
const FIXTURES = path.join(APP, 'src/worker/__fixtures__/articles')
const ARTIFACTS = process.env.IMPORT_ARTIFACTS || ''
const USER = '00000000-0000-4000-8000-00000000a771'
const CSP = (await fs.readFile(path.join(APP, 'src/worker/routes/seo.ts'), 'utf8')).match(/'Content-Security-Policy': "([^"]+)"/)[1]
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.wasm': 'application/wasm' }
const PAGES = { '/library': '/lab/library_2/index.html', '/library/': '/lab/library_2/index.html', '/byob': '/byob.html', '/byob/': '/byob.html', '/sign-in': '/lab/sign-in/index.html', '/preparing': '/preparing.html', '/reader': '/app.html' }

// The web, as far as the import route can see it: each fixture page at its own address.
const WEB = {
  'https://news.example.org/2026/11/otters': 'news.html',
  'https://fieldnotes.example.net/commonplace': 'blog.html',
  'https://app.example.org/read/1': 'spa.html',
  'https://review.example.org/census': 'paywall.html',
}
const PAPER = 'https://papers.example.org/files/variational-bayes.pdf'
const UNNAMED = 'https://papers.example.org/download/17'
const HUGE = 'https://papers.example.org/files/atlas.pdf'
const NOT_PDF = 'https://papers.example.org/files/data.zip'
const PAPER_BYTES = Buffer.from(makePdf({ pages: [
  { lines: [{ x: 72, y: 740, size: 24, text: 'Variational Bayes' }, { x: 72, y: 700, size: 14, text: 'A linked paper opened straight from its address.' }] },
  { lines: [{ x: 72, y: 700, size: 14, text: 'Its second page keeps the reader company.' }] },
] }))
const NEWS = 'https://news.example.org/2026/11/otters'
const BLOG = 'https://fieldnotes.example.net/commonplace'

const vite = await createViteServer({ root: APP, configFile: false, logLevel: 'silent', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const { handleImportArticle } = await vite.ssrLoadModule('/src/worker/routes/importArticle.ts')
const { handleImportFile } = await vite.ssrLoadModule('/src/worker/routes/importFile.ts')

const account = { books: [], uploads: 0, imports: [], importHold: 0, siteFetches: [], fileImports: [] }
/** The web's files: the paper (at its own name and at an address that names no file), one over the 50 MB cap (its length only) and a ZIP. */
async function webFile(url) {
  if ([PAPER, UNNAMED, HUGE, NOT_PDF].includes(url)) account.siteFetches.push(url)
  if (url === PAPER || url === UNNAMED) return new Response(PAPER_BYTES, { headers: { 'content-type': 'application/pdf' } })
  if (url === HUGE) return new Response(PAPER_BYTES, { headers: { 'content-type': 'application/pdf', 'content-length': String(60 * 1024 * 1024) } })
  if (url === NOT_PDF) return new Response(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0]), { headers: { 'content-type': 'application/zip' } })
  return null
}
async function fileRoute(req, res, body) {
  const request = new Request('http://127.0.0.1/api/import-file', { method: 'POST', headers: { 'content-type': 'application/json', authorization: req.headers.authorization || '', 'content-length': String(body.length) }, body })
  account.fileImports.push(JSON.parse(body.toString() || '{}').url)
  const response = await handleImportFile(request, {}, {
    verifyUser: async (_env, r) => (/^Bearer \S+/.test(r.headers.get('authorization') || '') ? { id: USER, email: 'reader@example.com' } : null),
    checkRateLimit: async () => true,
    fetchOptions: { fetchImpl: async url => (await webFile(url)) || new Response('Not found', { status: 404 }) },
  })
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
}
async function importRoute(req, res, body) {
  const request = new Request('http://127.0.0.1/api/import-article', { method: 'POST', headers: { 'content-type': 'application/json', authorization: req.headers.authorization || '', 'content-length': String(body.length) }, body })
  account.imports.push(JSON.parse(body.toString() || '{}').url)
  if (account.importHold) await new Promise(resolve => setTimeout(resolve, account.importHold))
  const response = await handleImportArticle(request, {}, {
    verifyUser: async (_env, r) => (/^Bearer \S+/.test(r.headers.get('authorization') || '') ? { id: USER, email: 'reader@example.com' } : null),
    checkRateLimit: async () => true,
    fetchOptions: { fetchImpl: async url => {
      const linked = await webFile(url)
      if (linked) return linked
      account.siteFetches.push(url)
      const name = WEB[url]
      if (!name) return new Response('Not found', { status: 404 })
      return new Response(await fs.readFile(path.join(FIXTURES, name)), { headers: { 'content-type': 'text/html; charset=utf-8' } })
    } },
  })
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
}

function serve() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local')
    if (url.pathname === '/api/import-article' && req.method === 'POST') {
      const chunks = []; for await (const chunk of req) chunks.push(chunk)
      return importRoute(req, res, Buffer.concat(chunks))
    }
    if (url.pathname === '/api/import-file' && req.method === 'POST') {
      const chunks = []; for await (const chunk of req) chunks.push(chunk)
      return fileRoute(req, res, Buffer.concat(chunks))
    }
    if (url.pathname === '/api/user-books' && req.method === 'POST') {
      const chunks = []; for await (const chunk of req) chunks.push(chunk)
      const bytes = Buffer.concat(chunks)
      account.uploads += 1
      const sha256 = createHash('sha256').update(bytes).digest('hex')
      const book = { id: sha256.slice(0, 24), sha256, type: bytes.subarray(0, 4).toString('latin1') === '%PDF' ? 'pdf' : 'epub', size: bytes.length, name: decodeURIComponent(req.headers['x-book-name'] || 'Book'), title: decodeURIComponent(req.headers['x-book-title'] || ''), author: decodeURIComponent(req.headers['x-book-author'] || ''), createdAt: new Date(0).toISOString(), rev: 0, bytes }
      if (!account.books.some(b => b.sha256 === sha256)) account.books.push(book)
      res.writeHead(201, { 'content-type': 'application/json' }); res.end(JSON.stringify({ book: { ...book, bytes: undefined } })); return
    }
    let pathname = PAGES[url.pathname] || decodeURIComponent(url.pathname)
    if (pathname.endsWith('/')) pathname += 'index.html'
    const file = path.join(DIST, path.normalize(pathname))
    try {
      if (!file.startsWith(DIST + path.sep) || !(await fs.stat(file)).isFile()) throw new Error('missing')
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', ...(file.endsWith('.html') ? { 'content-security-policy': CSP } : {}) })
      res.end(await fs.readFile(file))
    } catch { res.writeHead(404); res.end() }
  })
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)))
}

async function supabaseHost() {
  for (const name of await fs.readdir(path.join(DIST, 'assets'))) {
    if (!name.endsWith('.js')) continue
    const match = (await fs.readFile(path.join(DIST, 'assets', name), 'utf8')).match(/https:\/\/([a-z0-9]+)\.supabase\.co/)
    if (match) return { host: `${match[1]}.supabase.co`, ref: match[1] }
  }
  throw new Error('The build names no Supabase project: the signed-in library cannot be faked')
}
const userRecord = { id: USER, aud: 'authenticated', role: 'authenticated', email: 'reader@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-10-01T00:00:00Z' }
function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER, exp, role: 'authenticated' })}.fixture`, refresh_token: 'fixture', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: userRecord }
}
async function signInHere(page, supabase) {
  await page.evaluate(({ key, value }) => { localStorage.setItem(key, value); document.cookie = 'tinct_auth=1; path=/; SameSite=Lax' }, { key: `sb-${supabase.ref}-auth-token`, value: JSON.stringify(session()) })
}
async function context(browser, origin, supabase, { signedIn, viewport }) {
  const c = await browser.newContext({ viewport, baseURL: origin, serviceWorkers: 'block', reducedMotion: 'reduce' })
  await c.route(url => /^https?:$/.test(url.protocol) && url.origin !== origin && url.hostname !== supabase.host, route => route.abort())
  await c.route('**/*.mp4', route => route.abort())
  await c.route(`${origin}/api/**`, route => {
    const request = route.request(), p = new URL(request.url()).pathname, method = request.method()
    if (p === '/api/import-article' || p === '/api/import-file' || (p === '/api/user-books' && method === 'POST')) return route.continue()
    if (p === '/api/lab-position') return route.fulfill({ json: { books: {}, finished: {}, owner: USER, hidden: {}, updatedAt: 0 } })
    if (p === '/api/public-books/import/access') return route.fulfill({ json: { canAdd: true } })
    if (p === '/api/user-books' && method === 'GET') return route.fulfill({ json: { books: account.books.map(b => ({ ...b, bytes: undefined })) } })
    const own = account.books.find(b => p === `/api/user-books/${b.id}`)
    if (own && method === 'GET') return route.fulfill({ status: 200, contentType: own.type === 'pdf' ? 'application/pdf' : 'application/epub+zip', body: own.bytes })
    if (p === '/api/user-books/places') return route.fulfill({ json: { places: {} } })
    if (/^\/api\/user-books\/(places|covers)\//.test(p)) return route.fulfill({ json: { place: null, cover: null } })
    if (/^\/api\/user-books\/(marks|cards)\//.test(p)) return route.fulfill({ json: { marks: [], cards: [], rev: 0 } })
    if (p.startsWith('/api/user-books/primers/')) return route.fulfill({ json: { primer: null } })
    return route.fulfill({ status: 204, body: '' })
  })
  await c.route(`https://${supabase.host}/**`, route => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/auth/v1/user')) return route.fulfill({ json: userRecord })
    return route.fulfill({ json: [] })
  })
  if (signedIn) {
    await c.addCookies([{ name: 'tinct_auth', value: '1', url: origin }])
    await c.addInitScript(({ key, value }) => { try { if (!localStorage.getItem(key)) localStorage.setItem(key, value) } catch { /* private */ } }, { key: `sb-${supabase.ref}-auth-token`, value: JSON.stringify(session()) })
  }
  return c
}

// WebKit alone reports a request of this site cut off by leaving the page as an error.
const leftEarly = message => process.argv.includes('--webkit') && /\/127\.0\.0\.1:\d+\/\S* due to access control checks\.$/.test(message)
const DESKTOP = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 }
const NO_TEXT = 'This page didn’t share its text. Paste the article text instead.'
const shot = async (page, name) => { if (ARTIFACTS) await page.screenshot({ path: path.join(ARTIFACTS, `${name}.png`) }) }
const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
const libraryReady = page => page.waitForFunction(() => document.documentElement.classList.contains('library-ready'), null, { timeout: 60000 })
const signInReady = page => page.waitForFunction(() => document.querySelector('#tinct-lab-sign-in')?.dataset.ready === 'true', null, { timeout: 30000 })
/** Paste as a browser does: text/plain, and the link as text/html too when `html` is set. */
const pasteInto = (page, selector, plain, html = '') => page.locator(selector).evaluate((el, { plain, html }) => {
  el.focus()
  const clipboard = new DataTransfer(); if (html) clipboard.setData('text/html', html); clipboard.setData('text/plain', plain)
  el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clipboard }))
}, { plain, html })
const readerReady = page => page.waitForFunction(() => document.querySelector('[data-testid="lab-root"]')?.dataset.readerReady === 'true', null, { timeout: 60000 })
/** The reader shows the imported article: its title, where it came from and its paragraphs, none of the site's parts. */
async function showsArticle(page, { title, site, first, chrome }) {
  await page.waitForURL(/\/reader\?userBook=[0-9a-f]{24}&sharedReader=1/, { timeout: 60000 })
  await readerReady(page)
  await page.getByText(first, { exact: false }).first().waitFor({ timeout: 30000 })
  const text = await page.locator('[data-testid="lab-root"]').innerText()
  assert(text.includes(title), `the reader shows the article's title "${title}"`)
  assert(text.includes(`From ${site}`), `the reader names where it came from ("From ${site}")`)
  for (const part of chrome) assert(!text.includes(part), `"${part}" from the site is not in the book`)
  // The reader draws a link word by word (a.lab-link): the site's last word carries the page's address.
  const last = site.split(' ').pop()
  return page.locator('[data-testid="lab-root"] a.lab-link', { hasText: last }).first().getAttribute('href', { timeout: 5000 }).catch(() => null)
}
async function openAddPopUp(page, flags = '') {
  await page.goto('/library?sharedReader=1' + flags)
  await libraryReady(page)
  await page.locator('#library-add:visible').click()
  await page.locator('.own-file-dialog[data-step="choose"]').waitFor()
  assert.equal(await page.locator('.own-file-dialog').getAttribute('aria-label'), 'Add your own')
  assert.equal((await page.locator('.own-file-dialog .add-entry__file').innerText()).replace(/\s+/g, ' ').trim(), 'Choose a file')
}
async function openPastePopUp(page) {
  await openAddPopUp(page)
}
async function openLinkPopUp(page, flags = '') {
  await openAddPopUp(page, flags)
}
const LINK_FIELD = '.own-file-dialog .paste-box'
const oneLine = page => page.locator('.own-file-dialog .paste-wrap').getAttribute('data-lines')
const NEWS_CHROME = ['Accept all', 'Advertisement', 'Share on', 'Herons nest', 'morning briefing', 'Wonderful news', 'Council approves', 'All rights reserved']

async function main() {
  if (ARTIFACTS) await fs.mkdir(ARTIFACTS, { recursive: true })
  const server = await serve(), origin = `http://127.0.0.1:${server.address().port}`
  const supabase = await supabaseHost()
  // --webkit: a kept profile each time, as WebKit stores no files in a private one.
  const browser = process.argv.includes('--webkit')
    ? { newContext: async options => webkit.launchPersistentContext(await fs.mkdtemp(path.join(tmpdir(), 'tinct-webkit-')), options), close: async () => {} }
    : await chromium.launch({ args: ['--mute-audio'] })
  const failures = []
  const run = async (label, fn) => { try { await fn(); console.log(`ok   ${label}`) } catch (error) { failures.push(label); console.log(`FAIL ${label}\n     ${error.message.split('\n').slice(0, 8).join('\n     ')}`) } }
  const reset = () => { account.books = []; account.uploads = 0; account.imports = []; account.siteFetches = []; account.fileImports = []; account.importHold = 0 }
  try {
    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      await run(`fresh reader, ${name}: an imported article opens with its own heading and intact source`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: true, viewport })
        try {
          const page = await c.newPage()
          await openLinkPopUp(page, '&newReader=1&opening=2')
          await page.locator(LINK_FIELD).fill(NEWS)
          await page.getByRole('button', { name: 'Add', exact: true }).click()
          assert.equal(await showsArticle(page, { title: 'The quiet return of the river otter', site: 'The Northern Ledger', first: 'For most of the last century', chrome: NEWS_CHROME }), NEWS)
          const root = page.getByTestId('lab-root')
          assert.equal(await root.getAttribute('data-nr-layout'), name === 'desktop' ? 'margin' : 'phone')
          if (name === 'desktop') await page.waitForSelector('[data-nr-scroll="1"]')
          const head = root.locator('.nr-chapter-head:visible').first()
          assert.equal(await head.locator('h1').textContent(), 'The quiet return of the river otter')
          assert.equal(await head.locator('.nr-article-author').innerText(), 'Maren Holt')
          assert.equal(await root.getAttribute('data-nr-article'), 'link')
          assert.equal(await root.locator('.nr-roller:visible').count(), 0)
          assert.equal(await head.getByRole('button', { name: /^Primer for/ }).count(), 1)
          assert.equal(await head.getByRole('button', { name: /^Summary of/ }).count(), 1)
          assert.equal(await head.locator('.nr-initial').count(), 0)
          assert(await noSideScroll(page))
          await shot(page, `article-opening-${name}`)
        } finally { await c.close() }
      })
      for (const via of ['a typed link', 'a pasted link']) await run(`library pop-up, ${name}, ${via}: the link -> importing -> the reader shows the article`, async () => {
        reset(); account.importHold = 1500
        const c = await context(browser, origin, supabase, { signedIn: true, viewport }), page = await c.newPage()
        const errors = []; page.on('pageerror', e => { if (!leftEarly(e.message)) errors.push(e.message) })
        const tag = via === 'a typed link' ? 'link' : 'pasted'
        if (via === 'a typed link') {
          await openLinkPopUp(page)
          await page.locator(LINK_FIELD).fill(NEWS)
        } else {
          await openPastePopUp(page)
          assert.equal(await page.locator('.paste-dialog .paste-box').getAttribute('data-placeholder'), 'Paste a link or text')
          assert.equal(await page.locator('.paste-dialog').getByText('Tinct imports the article', { exact: false }).count(), 0, 'no link line in the paste box')
          await pasteInto(page, '.paste-dialog .paste-box', NEWS, `<a href="${NEWS}">${NEWS}</a>`)
        }
        assert.equal(await page.locator(LINK_FIELD).innerText().then(t => t.trim()), NEWS, 'the line holds the link as it was given')
        assert.equal(await oneLine(page), 'one', 'a link keeps to one line')
        assert.equal(account.imports.length, 0, 'nothing is fetched until Add')
        assert(await noSideScroll(page))
        await page.locator(LINK_FIELD).evaluate(el => el.blur())
        await shot(page, `01-${tag}-${name}`)
        await page.getByRole('button', { name: 'Add', exact: true }).click()
        await page.locator('.own-file-note', { hasText: 'Importing the article from news.example.org…' }).waitFor({ timeout: 10000 })
        await shot(page, `02-importing-${tag}-${name}`)
        const href = await showsArticle(page, { title: 'The quiet return of the river otter', site: 'The Northern Ledger', first: 'For most of the last century', chrome: NEWS_CHROME })
        assert.equal(href, NEWS, 'the "From" line links the article\'s own page')
        await page.getByText('Many of them, Brand suspects', { exact: false }).first().waitFor({ state: 'attached' })
        if (via === 'a typed link') await shot(page, `03-reader-article-${name}`)
        assert.deepEqual(account.imports, [NEWS], 'one import request, carrying the link')
        assert.deepEqual(account.siteFetches, [NEWS], 'the server fetched the page once')
        assert.equal(account.uploads, 1)
        assert.equal(account.books[0].title, 'The quiet return of the river otter', 'the account copy carries the article\'s title')
        assert.equal(account.books[0].author, 'Maren Holt', 'and its byline')
        assert.deepEqual(errors, [])
        await c.close()
      })
    }

    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      await run(`/byob signed out, ${name}: a link -> sign-in names the article -> Preparing imports it -> the reader`, async () => {
        reset(); account.importHold = 2000
        const c = await context(browser, origin, supabase, { signedIn: false, viewport }), page = await c.newPage()
        const errors = [], refused = []
        page.on('pageerror', e => { if (!leftEarly(e.message)) errors.push(e.message) })
        page.on('console', m => { if (/Content Security Policy/i.test(m.text())) refused.push(m.text().slice(0, 160)) })
        await page.goto('/byob')
        assert.deepEqual(await page.locator('.drop .add-choice .add-choice__label').allInnerTexts(), ['Upload', 'Insert link', 'Paste text'])
        if (name === 'desktop') {
          await page.locator('#link').click()
          await page.locator('#link-area').waitFor()
          assert.equal(await page.locator('#link-title').innerText(), 'Insert link')
          await page.locator('#link-area .add-link__input').fill(BLOG)
        } else {
          // A link pasted into Paste text goes to Insert link, as pasted.
          await page.locator('#paste').click()
          await page.locator('#paste-area').waitFor()
          await pasteInto(page, '#paste-area .paste-box', BLOG)
          await page.locator('#link-area').waitFor()
          assert.equal(await page.locator('#paste-area').isVisible(), false)
          assert.equal(await page.locator('#link-area .add-link__input').inputValue(), BLOG)
        }
        assert(await page.locator('#link-back').isVisible(), 'a back chevron to the three choices')
        assert.equal(await page.locator('.add-choices').isVisible(), false, 'the choices give way to the step')
        assert(await noSideScroll(page))
        await page.locator('#link-area .add-link__input').evaluate(el => el.blur())
        await shot(page, `04-byob-link-${name}`)
        await page.locator('#link-area .add-link__add').click()
        await page.waitForURL(/\/sign-in\?/)
        assert.equal(new URL(page.url()).searchParams.get('returnTo'), '/preparing?own=paste')
        await signInReady(page)
        await page.waitForFunction(() => !document.querySelector('[data-signin-file]')?.hidden, null, { timeout: 10000 })
        assert.equal(await page.locator('[data-signin-title]').innerText(), 'Sign in or join to add this article')
        assert.equal(await page.locator('[data-signin-file] b').innerText(), 'Article from fieldnotes.example.net')
        assert.equal(account.imports.length, 0, 'nothing is fetched before sign-in')
        await shot(page, `05-sign-in-article-${name}`)
        await signInHere(page, supabase)
        await page.reload()
        await page.waitForURL(url => url.pathname === '/preparing', { timeout: 30000 })
        await page.locator('#line').getByText('Importing the article from fieldnotes.example.net…').waitFor({ timeout: 15000 })
        await shot(page, `06-preparing-importing-${name}`)
        await showsArticle(page, { title: 'Notes on keeping a commonplace book', site: 'Field Notes', first: 'For about ten years I have kept a commonplace book', chrome: ['Recent posts', 'Share this post', 'small house by the sea'] })
        await page.getByText('Why by hand', { exact: false }).first().waitFor({ state: 'attached' })
        await shot(page, `07-reader-blog-${name}`)
        assert.equal(account.books[0].author, 'Tomas Ward')
        assert.equal(await page.evaluate(async () => (await import('/lab/addbook/js/file-handoff.js')).peekPasteHandoff()), null, 'the kept link is gone once the article is in')
        assert.deepEqual(refused, []); assert.deepEqual(errors, [])
        await c.close()
      })
    }

    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      await run(`a page with no text, ${name}: the honest message in the pop-up, the link kept, no book`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: true, viewport }), page = await c.newPage()
        await openLinkPopUp(page)
        await page.locator(LINK_FIELD).fill('https://app.example.org/read/1')
        await page.getByRole('button', { name: 'Add', exact: true }).click()
        await page.locator('.own-file-dialog .own-paste-error', { hasText: NO_TEXT }).waitFor({ timeout: 20000 })
        assert.equal(await oneLine(page), 'one', 'back on the line')
        assert.equal(await page.locator(LINK_FIELD).innerText().then(t => t.trim()), 'https://app.example.org/read/1', 'the link is still in the field')
        assert.equal(account.uploads, 0, 'no book is made')
        assert(await page.getByRole('button', { name: 'Add', exact: true }).isEnabled(), 'the reader can try again or paste the text')
        assert(await noSideScroll(page))
        await shot(page, `08-refused-popup-${name}`)
        await c.close()
      })
    }

    await run('a paywalled page via /byob, signed in: /preparing says so and /byob shows the link again', async () => {
      reset()
      const c = await context(browser, origin, supabase, { signedIn: true, viewport: PHONE }), page = await c.newPage()
      await page.goto('/byob')
      await page.locator('#link').click()
      await page.locator('#link-area .add-link__input').fill('https://review.example.org/census')
      await page.locator('#link-area .add-link__add').click()
      await page.waitForURL(url => url.pathname === '/preparing')
      await page.locator('#problem').waitFor({ timeout: 30000 })
      assert.equal(await page.locator('#problem').innerText(), NO_TEXT)
      assert.equal(await page.locator('#line').innerText(), 'The article is not added yet')
      assert.equal(account.uploads, 0)
      await shot(page, '09-refused-preparing-phone')
      await page.locator('#back').click()
      await page.waitForURL(url => url.pathname === '/byob')
      await page.locator('#link-area').waitFor()
      await page.waitForFunction(() => document.querySelector('#link-area .add-link__input')?.value === 'https://review.example.org/census', null, { timeout: 10000 })
      await c.close()
    })

    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      await run(`a PDF link in the pop-up, ${name}: downloaded once, the rights step, then the PDF opens`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: true, viewport }), page = await c.newPage()
        const errors = []; page.on('pageerror', e => { if (!leftEarly(e.message)) errors.push(e.message) })
        await openLinkPopUp(page)
        await page.locator(LINK_FIELD).fill(PAPER)
        await page.getByRole('button', { name: 'Add', exact: true }).click()
        // The rights step a chosen file gets, before anything is fetched (Anders, 28 Dec 2026).
        await page.locator('.own-file-dialog[data-step="rights"]').waitFor({ timeout: 20000 })
        assert.deepEqual([account.imports, account.fileImports], [[], []], 'nothing is fetched before the question is answered')
        assert.equal(await page.locator('.own-file-card strong').innerText(), 'variational-bayes.pdf')
        if (name === 'phone') assert.match(await page.locator('.own-file-layer').evaluate(e => getComputedStyle(e).backgroundColor), /0\.9/, 'the book does not show through the words')
        await shot(page, `11-pdf-link-rights-${name}`)
        await page.locator('.own-file-rights-box').check()
        await page.locator('.own-file-continue').click()
        await page.waitForURL(/\/(reader|lab\/addbook\/)\?userBook=[0-9a-f]{24}/, { timeout: 60000 })
        await page.getByText('Variational Bayes', { exact: false }).first().waitFor({ timeout: 60000 })
        await shot(page, `12-pdf-link-reader-${name}`)
        assert.deepEqual(account.imports, [PAPER], 'the article import saw a PDF')
        assert.deepEqual(account.fileImports, [PAPER], 'then one file import')
        assert.equal(account.siteFetches.filter(u => u === PAPER).length, 2, 'the article check reads only the head; the file is fetched once')
        assert.deepEqual(errors, [])
        await c.close()
      })
    }

    await run('a PDF link via /byob, signed in: /preparing downloads it and adds it as a file', async () => {
      reset()
      const c = await context(browser, origin, supabase, { signedIn: true, viewport: DESKTOP }), page = await c.newPage()
      const errors = []; page.on('pageerror', e => { if (!leftEarly(e.message)) errors.push(e.message) })
      await page.goto('/byob')
      await page.locator('#link').click()
      await page.locator('#link-area .add-link__input').fill(PAPER)
      await page.locator('#link-area .add-link__add').click()
      // The question is on /preparing itself, before the download; the library is never passed (Anders, 28 Dec 2026).
      const passed = []; page.on('framenavigated', f => { if (f === page.mainFrame()) passed.push(new URL(f.url()).pathname) })
      await page.waitForURL(url => url.pathname === '/preparing', { timeout: 30000 })
      await page.locator('#rights-box').waitFor({ timeout: 30000 })
      assert.deepEqual([account.imports, account.fileImports, account.uploads], [[], [], 0], 'nothing is fetched or uploaded before the answer')
      assert.equal(await page.locator('#rights-file').innerText(), 'variational-bayes.pdf')
      assert(await page.locator('#rights-continue').isDisabled())
      await shot(page, '13-pdf-link-byob-rights')
      await page.locator('#rights-box').check()
      await page.locator('#rights-continue').click()
      await page.waitForURL(/\/(reader|lab\/addbook\/)\?userBook=[0-9a-f]{24}/, { timeout: 60000 })
      assert(!passed.includes('/library'), `never back through the library: ${passed.join(' ')}`)
      await page.getByText('Variational Bayes', { exact: false }).first().waitFor({ timeout: 60000 })
      await shot(page, '14-pdf-link-byob-reader')
      assert.deepEqual(account.fileImports, [PAPER])
      assert.equal(await page.evaluate(async () => (await import('/lab/addbook/js/file-handoff.js')).peekPasteHandoff()), null, 'the kept link is gone')
      assert.deepEqual(errors, [])
      await c.close()
    })

    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      await run(`a PDF link from the library's sheet, signed out, ${name}: sign-in says what adding it confirms, then the PDF opens`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: false, viewport }), page = await c.newPage()
        const errors = [], passed = []; page.on('pageerror', e => { if (!leftEarly(e.message)) errors.push(e.message) })
        await page.goto('/library?sharedReader=1'); await libraryReady(page)
        await page.locator('#hero-own').click()
        await pasteInto(page, '[data-testid="own-start"] .paste-box', PAPER)
        await page.getByRole('button', { name: 'Continue', exact: true }).click()
        await page.waitForURL(/\/sign-in\?/); await signInReady(page)
        await page.locator('[data-signin-rights]').waitFor()
        assert.equal(await page.locator('[data-signin-rights]').innerText(), 'Adding it confirms you may read this file.')
        assert.equal(await page.locator('[data-signin-file] b').innerText(), 'variational-bayes.pdf')
        await shot(page, `17-pdf-link-sign-in-${name}`)
        await page.locator('input[name=email]').fill('reader@example.com')
        await page.getByRole('button', { name: 'Continue with email' }).click()
        await page.waitForTimeout(300)
        await signInHere(page, supabase)
        page.on('framenavigated', f => { if (f === page.mainFrame()) passed.push(new URL(f.url()).pathname) })
        await page.goto('/preparing?own=paste&sharedReader=1')
        await page.waitForURL(/\/reader\?userBook=[0-9a-f]{24}/, { timeout: 60000 })
        assert(!passed.includes('/library'), `never back through the library: ${passed.join(' ')}`)
        assert.deepEqual(errors, [])
        await c.close()
      })
      for (const kind of ['link', 'file']) await run(`signed in from another tab while the sheet is open, ${kind}, ${name}: sign-in passes straight through, so /preparing asks`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: false, viewport }), page = await c.newPage(), other = await c.newPage()
        await page.goto('/library?sharedReader=1'); await libraryReady(page)
        await page.locator('#hero-own').click()
        await other.goto('/byob'); await signInHere(other, supabase)
        if (kind === 'link') {
          await pasteInto(page, '[data-testid="own-start"] .paste-box', PAPER)
          await page.getByRole('button', { name: 'Continue', exact: true }).click()
        } else {
          await page.evaluate(() => localStorage.setItem('tinct-addbook:guest-pdf', '{"removed":true}')) // the one free PDF is used
          await page.locator('[data-testid="own-start"] input[type=file]').setInputFiles({ name: 'variational-bayes.pdf', mimeType: 'application/pdf', buffer: PAPER_BYTES })
        }
        await page.locator('#rights-box').waitFor({ timeout: 30000 })
        assert.deepEqual([account.imports, account.fileImports, account.uploads], [[], [], 0])
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('tinct-addbook:rights:'))), [], 'nothing is confirmed for the reader')
        await shot(page, `18-preparing-asks-${kind}-${name}`)
        await page.locator('#rights-box').check(); await page.locator('#rights-continue').click()
        await page.waitForURL(/\/(reader|lab\/addbook\/)\?userBook=[0-9a-f]{24}/, { timeout: 60000 })
        await c.close()
      })
      await run(`another file kept in another tab while sign-in names the first, ${name}: signing in confirms only what was named`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: false, viewport }), page = await c.newPage(), other = await c.newPage()
        const keep = (on, file) => on.evaluate(async name => {
          localStorage.setItem('tinct-addbook:guest-pdf', '{"removed":true}')
          await (await import('/lab/addbook/js/file-handoff.js')).putHandoff(new File(['%PDF-1.4'], name, { type: 'application/pdf' }))
        }, file)
        const given = () => page.evaluate(async () => { const entry = await (await import('/lab/addbook/js/file-handoff.js')).peekHandoffEntry(); return [entry.file.name, entry.rights === true] })
        await other.goto('/byob')
        for (const swapped of [true, false]) {
          await keep(other, 'first.pdf')
          await page.goto('/sign-in?returnTo=' + encodeURIComponent('/preparing?own=file&sharedReader=1')); await signInReady(page)
          await page.locator('[data-signin-file] b', { hasText: 'first.pdf' }).waitFor()
          if (swapped) await keep(other, 'second.pdf')
          await page.locator('input[name=email]').fill('reader@example.com')
          await page.getByRole('button', { name: 'Continue with email' }).click()
          await page.waitForTimeout(500)
          assert.deepEqual(await given(), swapped ? ['second.pdf', false] : ['first.pdf', true])
        }
        await c.close()
      })
      await run(`a link that turns out to be a PDF, /preparing, ${name}: asked there before the download; Cancel adds nothing`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: true, viewport }), page = await c.newPage()
        for (const answer of ['cancel', 'yes']) {
          await page.goto('/byob')
          await page.locator('#link').click()
          await page.locator('#link-area .add-link__input').fill(UNNAMED)
          await page.locator('#link-area .add-link__add').click()
          await page.locator('#rights-box').waitFor({ timeout: 30000 })
          assert.deepEqual([account.fileImports, account.uploads], [[], 0], 'no download before the answer')
          assert(await noSideScroll(page), 'no sideways scroll')
          if (answer === 'cancel') {
            await page.locator('#rights-cancel').click()
            await page.waitForURL(url => url.pathname === '/library', { timeout: 30000 })
            assert.deepEqual([account.fileImports, account.uploads], [[], 0], 'cancelled: nothing is added')
            assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('tinct-addbook:rights:'))), [], 'nor is a confirmation kept')
          } else {
            await page.locator('#rights-box').check(); await page.locator('#rights-continue').click()
            await page.waitForURL(/\/(reader|lab\/addbook\/)\?userBook=[0-9a-f]{24}/, { timeout: 60000 })
          }
        }
        await c.close()
      })
    }

    for (const [url, reason] of [[HUGE, 'This file is larger than 50 MB, the limit for your own books.'], [NOT_PDF, 'This link is not a PDF or an EPUB.']]) {
      await run(`a linked file that cannot be added (${reason}): the reason, the link kept, no book`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: true, viewport: DESKTOP }), page = await c.newPage()
        await openLinkPopUp(page)
        await page.locator(LINK_FIELD).fill(url)
        await page.getByRole('button', { name: 'Add', exact: true }).click()
        await page.locator('.own-file-rights-box').check(); await page.locator('.own-file-continue').click()
        await page.locator('.own-file-dialog .own-paste-error', { hasText: reason }).waitFor({ timeout: 20000 })
        assert.equal(await page.locator(LINK_FIELD).innerText().then(t => t.trim()), url)
        assert.equal(account.uploads, 0)
        await shot(page, url === HUGE ? '15-pdf-link-too-large' : '16-link-not-a-pdf')
        await c.close()
      })
    }

    for (const [name, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      await run(`pasted text, ${name}: as before, no import request`, async () => {
        reset()
        const c = await context(browser, origin, supabase, { signedIn: true, viewport }), page = await c.newPage()
        await openPastePopUp(page)
        const prose = 'The harbour wall was rebuilt in the spring, stone by stone, by men who had learned the work from their fathers. '.repeat(4)
        await pasteInto(page, '.paste-dialog .paste-box', `Harbour notes\n\n${prose}\n\nSee https://example.org/more for the photographs.`)
        assert.equal((await page.locator('.paste-dialog .paste-title__text').innerText()).trim(), 'Harbour notes')
        assert.match(await page.locator('.paste-dialog .paste-meta').innerText(), /^\d+ words$/)
        await page.getByRole('button', { name: 'Add', exact: true }).click()
        await page.waitForURL(/\/reader\?userBook=[0-9a-f]{24}&sharedReader=1/, { timeout: 60000 })
        await readerReady(page)
        await page.getByText('The harbour wall was rebuilt in the spring', { exact: false }).first().waitFor({ timeout: 30000 })
        assert.equal(account.imports.length, 0, 'pasted text is never sent to the import route')
        assert.equal(account.books[0].title, 'Harbour notes')
        await shot(page, `10-reader-pasted-text-${name}`)
        await c.close()
      })
    }
  } finally {
    await browser.close()
    server.close()
    await vite.close()
  }
  if (failures.length) { console.log(`\n${failures.length} failed`); process.exit(1) }
  console.log('\nAll import-article checks passed')
}

await main()
