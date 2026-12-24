#!/usr/bin/env node
/**
 * The Danish book, chapter and scene pages (/nudansk/{slug}, src/seo/danishPages.ts) against the local build
 * (Anders, 1 Dec 2026: "google and bing need access to danish books too", "that includes danish interface").
 * Run after `npm run build`:
 *
 *   node scripts/check-danish-pages.mjs
 *
 * Reads every built Danish page out of the packs (dist/seo/chapter-packs, after the English pages, and dist/seo/da-packs) and checks: every book offered in modern Danish has a book
 * page; every page is lang="da" with a self canonical; no English interface string shows (pageCopy.ts
 * englishLeaksIn, the book text left out); noindex exactly where the English chapter pages are; each hreflang pair
 * named both ways (the English chapter, scene or book page names the Danish one back); the sitemap lists every
 * indexable Danish page and no noindex one. Then it drives the Worker's own routing in-process over dist/ (as
 * check-chapter-pages.mjs does) for Googlebot and Bingbot fetches of a book, chapter and scene page.
 *
 * Then, in Chromium on the desktop (1440x900) and a phone (390x844), behind a local server running that routing (every
 * other host is aborted; nothing reaches production): a selection on /nudansk/frankenstein/kapitel-1 shows the
 * selection bar in Danish at the selection, and the margin says so; Forklar opens the reader in modern Danish at the
 * passage; the bar's last button (Mere) opens it there with the reader's own selection over the same words (the
 * selection ready). Screenshots go to DANISH_OUT (default artifacts/danish-pages).
 */
import { build } from 'esbuild'
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const { markInternal } = createRequire(import.meta.url)('./lib/internalTraffic.cjs')

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const DIST = path.join(ROOT, 'dist')
const ORIGIN = 'https://tinct.app'
if (!fs.existsSync(path.join(DIST, 'seo/chapter-packs'))) throw new Error('dist has no chapter packs: run npm run build first')

async function bundle(entry, name) {
  const file = path.join(ROOT, `node_modules/.cache/check-danish-${name}-${process.pid}.mjs`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await build({ entryPoints: [path.join(ROOT, entry)], bundle: true, format: 'esm', platform: 'node', target: 'node20', outfile: file, jsx: 'automatic', loader: { '.css': 'empty' }, logLevel: 'silent' })
  const module = await import(pathToFileURL(file).href)
  fs.rmSync(file, { force: true })
  return module
}
const { englishLeaksIn } = await bundle('src/seo/pageCopy.ts', 'copy')
const { nudanskBooks } = await bundle('src/seo/modernEnglishPage.ts', 'nudansk')
// A country-restricted book's pages are never in the sitemap (2 Dec 2026: US Googlebot got 451).
const { bookHasCountryRestriction } = await bundle('src/data/regionRestrictions.ts', 'region')

const danish = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/danishPages.generated.json'), 'utf8')).books
const english = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/chapterPages.generated.json'), 'utf8')).books
const sitemap = createRequire(import.meta.url)('./lib/sitemapFiles.cjs').readSitemapXml(path.join(DIST, 'sitemap.xml'))
const listed = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]))

/** The pages of one kind in a book's packs ('chapter': English, 'da': Danish, which ride after them): Map(number → html). */
function packPages(dir, kind) {
  const pages = new Map()
  if (!fs.existsSync(dir)) return pages
  for (const file of fs.readdirSync(dir).filter(name => /^\d+\.txt$/.test(name))) {
    const parts = fs.readFileSync(path.join(dir, file), 'utf8').split(/<!--tinct:(chapter|da)-page (\d+)-->\n/)
    for (let index = 1; index < parts.length; index += 3) if (parts[index] === kind) pages.set(Number(parts[index + 1]), parts[index + 2])
  }
  return pages
}
const alternates = html => Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(match => [match[1], match[2]]))
const canonicalOf = html => html.match(/<link rel="canonical" href="([^"]+)">/)?.[1]
const noindex = html => html.includes('<meta name="robots" content="noindex, follow">')

// Every offered book has its pages.
const offered = nudanskBooks().map(book => book.id).sort()
assert.deepEqual(Object.keys(danish).sort(), offered, 'every book offered in modern Danish has Danish pages')

let pages = 0
let indexable = 0
let pairs = 0
const failures = []
for (const [bookId, entry] of Object.entries(danish)) {
  const built = packPages(path.join(DIST, 'seo', entry.pack, bookId), 'da')
  const base = `${ORIGIN}/nudansk/${entry.slug}`
  const unitOf = Object.fromEntries(Object.entries(entry.units || {}).map(([unit, number]) => [number, unit]))
  const urlOf = number => number === 0 || number === 1 ? base : `${base}/${unitOf[number] || `kapitel-${number}`}`
  const englishPages = entry.english === 'chapters' ? packPages(path.join(DIST, 'seo/chapter-packs', bookId), 'chapter') : null
  assert.equal(built.size, entry.chapters + 1, `${bookId}: a book page and ${entry.chapters} pages`)
  for (const [number, html] of built) {
    pages += 1
    const where = `${bookId} ${number}`
    if (!/^<!doctype html>\n<html lang="da"/.test(html) || !html.includes('<div class="lab is-desktop" lang="da"')) failures.push(`${where}: not lang="da"`)
    if (html.includes('<!--tinct:reader-css-->') || html.includes('__TINCT_')) failures.push(`${where}: a build placeholder is left`)
    if (canonicalOf(html) !== urlOf(number)) failures.push(`${where}: canonical ${canonicalOf(html)}, not ${urlOf(number)}`)
    const leaks = englishLeaksIn(html)
    if (leaks.length) failures.push(`${where}: English interface strings: ${leaks.join(' | ')}`)
    // Noindex mirrors the English chapter pages; the book page is always indexable.
    const shouldIndex = number === 0 || entry.indexable
    if (noindex(html) === shouldIndex) failures.push(`${where}: noindex is ${noindex(html)}`)
    if (englishPages && number > 0 && englishPages.has(number) && noindex(englishPages.get(number)) !== noindex(html)) failures.push(`${where}: noindex differs from the English chapter page`)
    if (shouldIndex) indexable += 1
    // The sitemap: every indexable page under its canonical (the first chapter is the book page), never a noindex one.
    const own = number === 0 ? base : number === 1 ? null : urlOf(number)
    if (own && (shouldIndex && !bookHasCountryRestriction(bookId)) !== listed.has(own)) failures.push(`${where}: ${own} is ${listed.has(own) ? '' : 'not '}in the sitemap`)
    // The pair, both ways.
    const pair = alternates(html)
    if (!shouldIndex) { if (Object.keys(pair).length) failures.push(`${where}: a noindex page names alternates`); continue }
    if (entry.english === 'book' && number > 1) { if (Object.keys(pair).length) failures.push(`${where}: no English chapter page to pair with`); continue }
    if (pair.da !== urlOf(number) || !pair.en || pair['x-default'] !== pair.en) { failures.push(`${where}: hreflang ${JSON.stringify(pair)}`); continue }
    const enPath = new URL(pair.en).pathname
    let englishHtml = null
    if (enPath === `/read/${bookId}`) {
      englishHtml = entry.english === 'chapters' ? englishPages.get(0) : entry.english === 'scenes' ? fs.readFileSync(path.join(DIST, 'seo/book-pages', `${bookId}.html`), 'utf8') : fs.readFileSync(path.join(DIST, 'read', bookId, 'book.html'), 'utf8')
    } else if (entry.english === 'chapters') englishHtml = englishPages.get(Number(enPath.match(/chapter-(\d+)$/)?.[1]))
    else englishHtml = fs.readFileSync(path.join(DIST, `${enPath}.html`), 'utf8')
    if (!englishHtml) { failures.push(`${where}: no English page at ${enPath}`); continue }
    const back = alternates(englishHtml)
    if (back.da !== urlOf(number) || back.en !== pair.en) failures.push(`${where}: ${enPath} does not name it back (${JSON.stringify(back)})`)
    else pairs += 1
  }
}
// No Danish page in the sitemap that the build did not write.
for (const loc of listed) {
  if (!loc.startsWith(`${ORIGIN}/nudansk/`)) continue
  const [slug] = loc.slice(`${ORIGIN}/nudansk/`.length).split('/')
  if (!Object.values(danish).some(entry => entry.slug === slug)) failures.push(`sitemap: ${loc} is no Danish page`)
}
if (failures.length) {
  console.error(failures.slice(0, 40).join('\n'))
  throw new Error(`[danish pages] ${failures.length} failures`)
}

// ===== The Worker's routing over dist/ (the addresses, headers and redirects production answers) =====
const { handleSeoAndStaticRequest } = await bundle('src/worker/routes/seo.ts', 'worker')
const ASSETS = {
  fetch: async request => {
    const pathname = decodeURIComponent(new URL(request.url).pathname)
    for (const candidate of [pathname, `${pathname}.html`, path.posix.join(pathname, 'index.html')]) {
      const file = path.join(DIST, candidate)
      if (file.startsWith(DIST) && fs.existsSync(file) && fs.statSync(file).isFile()) return new Response(request.method === 'HEAD' ? null : fs.readFileSync(file))
    }
    return new Response('Not found', { status: 404 })
  },
}
const fetchAs = (url, agent) => handleSeoAndStaticRequest(new Request(url, { headers: { 'User-Agent': agent } }), { ASSETS }, { waitUntil: () => {} })
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const BINGBOT = 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'
for (const agent of [GOOGLEBOT, BINGBOT]) {
  for (const [url, robots] of [
    [`${ORIGIN}/nudansk/frankenstein`, null], [`${ORIGIN}/nudansk/frankenstein/kapitel-5`, null], [`${ORIGIN}/nudansk/hamlet/akt-3-scene-1`, null],
    [`${ORIGIN}/nudansk/kriton`, null], [`${ORIGIN}/nudansk/kriton/kapitel-2`, 'noindex, follow'],
  ]) {
    const response = await fetchAs(url, agent)
    assert.equal(response.status, 200, url)
    assert.equal(response.headers.get('X-Robots-Tag'), robots, `${url} X-Robots-Tag`)
    const html = await response.text()
    assert.match(html, /<html lang="da"/, url)
    assert.equal(canonicalOf(html), url, `${url} canonical`)
    assert.deepEqual(englishLeaksIn(html), [], `${url} English interface strings`)
  }
  const alias = await fetchAs(`${ORIGIN}/nudansk/crito`, agent)
  assert.equal(alias.status, 301)
  assert.equal(alias.headers.get('Location'), '/nudansk/kriton')
  // The first chapter or scene is the book page: one permanent redirect there, keeping the query (2 Dec 2026).
  for (const [from, to] of [['/nudansk/frankenstein/kapitel-1?ref=x', '/nudansk/frankenstein?ref=x'], ['/nudansk/hamlet/akt-1-scene-1', '/nudansk/hamlet'], ['/nudansk/romeo-og-julie/prolog', '/nudansk/romeo-og-julie']]) {
    const first = await fetchAs(`${ORIGIN}${from}`, agent)
    assert.equal(first.status, 301, from)
    assert.equal(first.headers.get('Location'), to, from)
  }
  const english = await (await fetchAs(`${ORIGIN}/read/frankenstein`, agent)).text()
  assert.equal(alternates(english).da, `${ORIGIN}/nudansk/frankenstein`, '/read/frankenstein names its Danish page')
  const library = await (await fetchAs(`${ORIGIN}/read/king-lear`, agent)).text()
  assert.equal(alternates(library).da, `${ORIGIN}/nudansk/kong-lear`, '/read/king-lear (the library page) names its Danish page')
}
const nudansk = await (await fetchAs(`${ORIGIN}/nudansk`, GOOGLEBOT)).text()
assert.ok(nudansk.includes('<a class="me-card-title" href="/nudansk/kriton">'), '/nudansk links the Danish book pages')

// ===== In a browser: a selection on a Danish page hands over to the reader in modern Danish =====
const OUT = process.env.DANISH_OUT || path.join(ROOT, 'artifacts/danish-pages')
fs.mkdirSync(OUT, { recursive: true })
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' }
/** The assets binding with content types, which a browser needs (the crawler checks above read text only). */
const TYPED_ASSETS = {
  fetch: async request => {
    const response = await ASSETS.fetch(request)
    if (!response.ok) return response
    const pathname = decodeURIComponent(new URL(request.url).pathname)
    return new Response(response.body, { headers: { 'Content-Type': TYPES[path.extname(pathname) || '.html'] || 'application/octet-stream' } })
  },
}
const server = createServer(async (req, res) => {
  try {
    const headers = new Headers()
    for (const [key, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(key, value)
    const response = await handleSeoAndStaticRequest(new Request(`${ORIGIN}${req.url}`, { method: req.method, headers }), { ASSETS: TYPED_ASSETS }, { waitUntil() {} })
    const out = {}
    response.headers.forEach((value, key) => { if (key !== 'content-security-policy' && key !== 'strict-transport-security') out[key] = value })
    res.writeHead(response.status, out)
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain' })
    res.end(String(error?.stack || error))
  }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const LOCAL = `http://127.0.0.1:${server.address().port}`
const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined)
const browser = await markInternal(await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--mute-audio'] }))
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const DEVICES = [
  ['desktop', { viewport: { width: 1440, height: 900 } }],
  ['phone', { viewport: { width: 390, height: 844 }, userAgent: IPHONE, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
]
const DA_HINT = 'Markér et stykke tekst for at få det forklaret eller forenklet, eller for at spørge om det.'
let handovers = 0
try {
  for (const [device, options] of DEVICES) {
    for (const action of ['explain', 'more']) {
      const context = await browser.newContext({ ...options, serviceWorkers: 'block', reducedMotion: 'reduce' })
      await context.route('**/*', route => new URL(route.request().url()).host === new URL(LOCAL).host ? route.continue() : route.abort())
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      const where = `${device} ${action}`
      await page.goto(`${LOCAL}/nudansk/frankenstein/kapitel-1`, { waitUntil: 'networkidle' })
      const hint = page.locator('[data-testid="margin-first-hint"] .lab-first-hint-text')
      assert.equal((await hint.textContent()).trim(), DA_HINT, `${where}: the margin's hint, in Danish`)
      if (device === 'desktop') assert.ok(await hint.isVisible(), `${where}: the hint is on screen`)
      // The start of the third paragraph of the Danish text, as a reader would select it (a selection that ends inside
      // a word takes the whole word).
      const picked = await page.evaluate(() => {
        const p = document.querySelector('[data-scene-modern] p[data-p="2"]')
        const range = document.createRange()
        range.setStart(p.firstChild, 0)
        range.setEnd(p.firstChild, 40)
        getSelection().removeAllRanges()
        getSelection().addRange(range)
        const spans = [...(p.textContent || '').matchAll(/\S+/g)]
        const last = spans.findLastIndex(match => match.index < 40)
        return { words: spans.slice(0, last + 1).map(match => match[0]), rect: range.getBoundingClientRect().toJSON() }
      })
      const bar = page.locator('.scene-selection-bar:not([hidden])')
      await bar.waitFor()
      assert.equal(await bar.getAttribute('aria-label'), 'Markering', `${where}: the bar's name`)
      assert.deepEqual(await page.locator('.scene-selection-bar button').evaluateAll(buttons => buttons.map(button => button.textContent.trim() || button.getAttribute('aria-label'))), ['Spørg', 'Forklar', 'Forenkl', 'Mere'], `${where}: the bar's buttons`)
      // On screen, just above or below the selection (the app's phone rule docked it after the page's last paragraph).
      const box = await bar.boundingBox()
      const onScreen = box.y >= 0 && box.y + box.height <= options.viewport.height
      const atSelection = Math.abs(box.y + box.height - picked.rect.top) < 40 || Math.abs(box.y - picked.rect.bottom) < 40
      assert.ok(onScreen && atSelection, `${where}: the bar is on screen at the selection (bar ${JSON.stringify(box)}, selection ${JSON.stringify(picked.rect)})`)
      if (action === 'more') await page.screenshot({ path: path.join(OUT, `selection-bar-${device}.png`) })
      const handover = page.waitForRequest(request => new URL(request.url()).pathname === '/reader')
      await page.locator(`.scene-selection-bar [data-act="${action}"]`).click()
      const query = new URL((await handover).url()).searchParams
      assert.deepEqual({ book: query.get('book'), chapter: query.get('chapter'), edition: query.get('edition'), paragraph: query.get('paragraph') }, { book: 'frankenstein', chapter: '1', edition: 'modern-da', paragraph: '2' }, `${where}: the hand-over's link`)
      // The reader: modern Danish, chapter 1, at the passage, the hand-over gone from the address.
      await page.waitForFunction(() => document.querySelector('.lab')?.dataset.readerReady === 'true', null, { timeout: 30000 })
      const reader = await page.evaluate(() => { const lab = document.querySelector('.lab'); return { edition: lab.dataset.readerEdition, chapter: lab.dataset.chapter, place: lab.dataset.place, hash: location.hash } })
      assert.equal(reader.edition, 'modern-da', `${where}: the reader opens in modern Danish`)
      assert.equal(reader.chapter, '1', `${where}: at chapter 1`)
      assert.equal(reader.place?.split(':')[0], '2', `${where}: at the passage's paragraph (${reader.place})`)
      assert.equal(reader.hash, '', `${where}: the hand-over leaves the address`)
      if (action === 'more') {
        // Mere: the reader's own selection over the same words, its actions ready.
        await page.waitForFunction(() => document.querySelector('[data-testid="lab-word"][data-paragraph-index="2"].is-selecting'), null, { timeout: 15000 })
        const selected = await page.evaluate(() => [...document.querySelectorAll('[data-testid="lab-word"].is-selecting')].map(word => ({ paragraph: word.dataset.paragraphIndex, word: Number(word.dataset.wordIndex), text: word.textContent })))
        assert.ok(selected.every(word => word.paragraph === '2'), `${where}: the selection is in paragraph 2`)
        assert.deepEqual(selected.map(word => word.word), picked.words.map((_, index) => index), `${where}: the same words are selected`)
        assert.equal(selected.map(word => word.text).join(' ').replace(/­/g, ''), picked.words.join(' '), `${where}: the same Danish words`)
        await page.waitForTimeout(400)
        await page.screenshot({ path: path.join(OUT, `reader-selection-${device}.png`) })
      }
      assert.deepEqual(errors, [], `${where}: no page errors`)
      await context.close()
      handovers += 1
    }
  }
} finally {
  await browser.close()
  server.close()
}

console.log(`[danish pages] ${Object.keys(danish).length} books, ${pages} pages (${indexable} indexable, ${pages - indexable} noindex); ${pairs} hreflang pairs named both ways; ${[...listed].filter(loc => loc.startsWith(`${ORIGIN}/nudansk/`)).length} Danish URLs in the sitemap; no English interface string; ${handovers} selection hand-overs into the reader in modern Danish (desktop and phone)`)
