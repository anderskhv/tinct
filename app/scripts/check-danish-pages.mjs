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
 * check-chapter-pages.mjs does) for Googlebot and Bingbot fetches of a book, chapter and scene page. No browser, no
 * network.
 */
import { build } from 'esbuild'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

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

const danish = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/danishPages.generated.json'), 'utf8')).books
const english = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/chapterPages.generated.json'), 'utf8')).books
const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8')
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
    if (own && shouldIndex !== listed.has(own)) failures.push(`${where}: ${own} is ${listed.has(own) ? '' : 'not '}in the sitemap`)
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
  const english = await (await fetchAs(`${ORIGIN}/read/frankenstein`, agent)).text()
  assert.equal(alternates(english).da, `${ORIGIN}/nudansk/frankenstein`, '/read/frankenstein names its Danish page')
  const library = await (await fetchAs(`${ORIGIN}/read/king-lear`, agent)).text()
  assert.equal(alternates(library).da, `${ORIGIN}/nudansk/kong-lear`, '/read/king-lear (the library page) names its Danish page')
}
const nudansk = await (await fetchAs(`${ORIGIN}/nudansk`, GOOGLEBOT)).text()
assert.ok(nudansk.includes('<a class="me-card-title" href="/nudansk/kriton">'), '/nudansk links the Danish book pages')

console.log(`[danish pages] ${Object.keys(danish).length} books, ${pages} pages (${indexable} indexable, ${pages - indexable} noindex); ${pairs} hreflang pairs named both ways; ${[...listed].filter(loc => loc.startsWith(`${ORIGIN}/nudansk/`)).length} Danish URLs in the sitemap; no English interface string`)
