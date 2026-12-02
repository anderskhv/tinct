#!/usr/bin/env node
// Chapter pages (src/seo/chapterPages.tsx): /read/{bookId}/chapter-N for every book with an unheld modern-en
// edition except the Shakespeare plays, the Modern English beside the original. Also the shelf hubs
// (/read/shelf/{shelf}) and the edition notes the book pages show. Runs in `prebuild` after build-scene-pages.mjs
// (whose page scripts the chapter pages share) and before generate-sitemap.cjs (which reads what this writes).
//
// About five thousand pages would take Cloudflare's asset count past its limit (about 18,100 files before them;
// 20,000 per deploy on the free plan), so the pages of a book are written in packs of a few hundred kilobytes, one
// file per pack, and the Worker serves one page out of its pack (src/worker/lib/chapterPages.ts).
//
// Writes (generated, not committed):
//   public/seo/chapter-packs/{bookId}/{n}.txt   chapter pages, each after <!--tinct:chapter-page N--> (N = 0: the
//                                               book page, /read/{bookId}, ahead of chapter 1); the reader's
//                                               CSS links are stamped in after vite build (stamp-scene-pages.cjs)
//                                               and, after them, the book's Danish pages of the same chapters,
//                                               each after <!--tinct:da-page N--> (src/seo/danishPages.ts, 1 Dec 2026)
//   public/seo/da-packs/{bookId}/{n}.txt        the Danish pages of a book without English chapter pages (the plays)
//   public/read/shelf/{shelf}.html              the shelf hubs
//   public/read/chapter-page.css                the chapter pages' own stylesheet
// and the committed manifests src/data/chapterPages.generated.json (the Worker's routes, the sitemap and the book
// pages read it), src/data/editionNotes.generated.json (the book pages' edition notes) and
// src/data/danishPages.generated.json (the Danish pages' routes and packs).
// Book text is read, never written.
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { coverArtSrc } from '../../public/lab/book-cover.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const READ_DIR = join(root, 'public/read')
const PACK_DIR = join(root, 'public/seo/chapter-packs')
const HUB_DIR = join(READ_DIR, 'shelf')
const EDITIONS_DIR = join(root, 'public/data/editions')
const MANIFEST = join(root, 'src/data/chapterPages.generated.json')
const NOTES = join(root, 'src/data/editionNotes.generated.json')
/** The Danish pages (src/seo/danishPages.ts): packs as the chapter pages', and their committed manifest. */
const DA_PACK_DIR = join(root, 'public/seo/da-packs')
const DA_MANIFEST = join(root, 'src/data/danishPages.generated.json')
/** A pack closes once it holds this many bytes (the Worker reads one pack per page view). */
export const PACK_BYTES = 400_000
/** A Danish pack of its own (a book without English chapter packs) closes at this many bytes. */
const DA_PACK_BYTES = 1_000_000

const started = Date.now()
const cache = join(root, 'node_modules/.cache')
mkdirSync(cache, { recursive: true })
const rendererFile = join(cache, `chapter-pages-build-${process.pid}.mjs`)
await build({
  entryPoints: [join(root, 'src/seo/chapterPages.tsx')], bundle: true, format: 'esm', platform: 'node', target: 'node20',
  outfile: rendererFile, jsx: 'automatic', packages: 'external', loader: { '.css': 'empty' }, logLevel: 'silent',
})
const renderer = await import(pathToFileURL(rendererFile).href)
rmSync(rendererFile, { force: true })
const daRendererFile = join(cache, `danish-pages-build-${process.pid}.mjs`)
await build({
  entryPoints: [join(root, 'src/seo/danishPages.ts')], bundle: true, format: 'esm', platform: 'node', target: 'node20',
  outfile: daRendererFile, jsx: 'automatic', packages: 'external', loader: { '.css': 'empty' }, logLevel: 'silent',
})
const da = await import(pathToFileURL(daRendererFile).href)
rmSync(daRendererFile, { force: true })

// The scene pages' scripts (build-scene-pages.mjs wrote them), at the same versioned addresses.
const scriptUrl = {}
for (const name of ['scene-page.js', 'scene-layout.js']) {
  const file = join(READ_DIR, name)
  if (!existsSync(file)) throw new Error(`[chapter pages] ${file} is missing: run scripts/seo/build-scene-pages.mjs first`)
  scriptUrl[name] = `/read/${name}?v=${createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10)}`
}

// The chapter pages' stylesheet, versioned by its content.
const css = renderer.chapterPageCss()
writeFileSync(join(READ_DIR, 'chapter-page.css'), css)
scriptUrl[renderer.CHAPTER_CSS_PLACEHOLDER] = `/read/chapter-page.css?v=${createHash('sha256').update(css).digest('hex').slice(0, 10)}`

const sitemap = require('../generate-sitemap.cjs')
const availability = require('../../src/data/editionAvailability.json')
const publisherPermissions = require('../../src/data/publisherPermissions.json').books
const editionFile = (bookId, key) => join(EDITIONS_DIR, `${bookId}-${key}.json`)
const available = (bookId, key) => !availability.editions[`${bookId}/${key}`] && existsSync(editionFile(bookId, key))
const readEdition = (bookId, key) => JSON.parse(readFileSync(editionFile(bookId, key), 'utf8'))

const plans = renderer.chapterPagePlans({
  available, wholeHolds: availability.wholeBooks, publisherPermissions, machineMade: sitemap.MACHINE_MADE_ORIGINALS,
})
// The books with Danish pages (written below); each English book page, and its chapter pages when indexable, names its
// Danish counterpart (hreflang).
const daPlans = da.danishPagePlans({ available, englishChapters: new Map(plans.map(plan => [plan.book.id, { indexable: plan.indexable }])) })
const daBooks = new Set(daPlans.map(plan => plan.book.id))

// Shelf hubs: every book with a book page, its cover, and whether it has a Modern English edition.
const publicBooks = sitemap.loadPublicBooks().filter(book => sitemap.preferredEditionPath(book.id))
// A hub is indexable when it lists an indexable book: a book whose chapter pages are, or a play with scene pages
// (build-scene-pages.mjs wrote them before this runs; every scene page is indexable), so /read/shelf/shakespeare-tragedy
// is indexable and the plays' book pages link it.
const indexableBooks = new Set([
  ...plans.filter(plan => plan.indexable).map(plan => plan.book.id),
  ...renderer.SCENE_PAGE_BOOKS.filter(bookId => sitemap.scenePagesOf(bookId).length),
])
const hubs = renderer.renderShelfHubs({
  books: publicBooks.map(book => ({
    id: book.id, title: book.title, modern: sitemap.hasModernEdition(book),
    cover: existsSync(join(root, 'public/covers/v2', `${book.id}.webp`)) ? coverArtSrc(book.id) : null,
  })),
  indexableBooks,
})
// Each book page links to the indexable hubs of its shelves (scenePages.tsx bookShelfLinks).
const hubIndexable = Object.fromEntries(hubs.map(hub => [hub.shelfId, hub.indexable]))

const withAssets = html => {
  for (const [name, url] of Object.entries(scriptUrl)) html = html.split(name === renderer.CHAPTER_CSS_PLACEHOLDER ? name : renderer.sceneAssetPlaceholder(name)).join(url)
  return html
}

// ===== The Danish pages (src/seo/danishPages.ts): /nudansk/{slug}, its chapters or scenes =====
// Cloudflare counts files (about 19,800 before them; 20,000 per deploy on the free plan), so a book's Danish pages
// ride in its English chapter packs, each after the English pages of the same chapters (marker da-page N); only the
// books without English chapter pages (the plays) get packs of their own, in seo/da-packs.
const englishPlan = new Map(plans.map(plan => [plan.book.id, plan]))
const daRendered = new Map()
for (const plan of daPlans) {
  const bookId = plan.book.id
  // The original beside the Danish is the one the English pages show: the chapter plan's, else original-en (a play).
  const originalKey = englishPlan.get(bookId)?.originalKey ?? (available(bookId, 'original-en') && !sitemap.MACHINE_MADE_ORIGINALS.has(`${bookId}/original-en`) ? 'original-en' : null)
  const linesFile = join(EDITIONS_DIR, `${bookId}-lines.json`)
  const rendered = da.renderDanishPages({
    plan, modern: readEdition(bookId, 'modern-da'), english: readEdition(bookId, 'modern-en'),
    original: originalKey ? readEdition(bookId, originalKey) : null, originalKey,
    originalLines: plan.kind === 'scenes' && existsSync(linesFile) ? JSON.parse(readFileSync(linesFile, 'utf8')) : null,
  })
  const numbers = rendered.filter(page => page.chapterNumber > 0).map(page => page.chapterNumber)
  if (plan.kind === 'chapters' && numbers.some((number, index) => number !== index + 1)) throw new Error(`[danish pages] ${bookId}: chapters are not numbered 1..${numbers.length}`)
  daRendered.set(bookId, { plan, rendered: rendered.map(page => ({ ...page, html: withAssets(page.html) })), numbers })
}
const daMarker = number => `<!--tinct:da-page ${number}-->`

rmSync(PACK_DIR, { recursive: true, force: true })
const manifest = { note: 'Generated by scripts/seo/build-chapter-pages.mjs. Do not hand-edit.', books: {}, hubs: {} }
const daManifest = {}
let pages = 0
let indexablePages = 0
let packFiles = 0
let packBytes = 0
let daBytes = 0
for (const plan of plans) {
  const modern = readEdition(plan.book.id, 'modern-en')
  const original = plan.originalKey ? readEdition(plan.book.id, plan.originalKey) : null
  const rendered = renderer.renderChapterPages({
    book: plan.book, modern, original, originalKey: plan.originalKey,
    note: plan.source ? renderer.editionNoteHtml(plan.source) : null, indexable: plan.indexable, bookPage: true, shelves: renderer.bookShelfLinks(plan.book.id, hubIndexable), related: sitemap.relatedBookLinks(plan.book, publicBooks),
    danish: daBooks.has(plan.book.id) ? da.danishCounterpart(plan.book.id) : null,
  })
  const dir = join(PACK_DIR, plan.book.id)
  mkdirSync(dir, { recursive: true })
  // The English pages in packs of about PACK_BYTES; each pack then takes the Danish pages of the same chapters.
  const groups = []
  let size = 0
  for (const page of rendered) {
    const html = withAssets(page.html)
    if (!groups.length || size >= PACK_BYTES) { groups.push([]); size = 0 }
    const text = `${renderer.chapterPageMarker(page.chapterNumber)}\n${html}`
    groups[groups.length - 1].push({ number: page.chapterNumber, text })
    size += Buffer.byteLength(text)
  }
  const starts = groups.map(group => group[0].number)
  const danish = daRendered.get(plan.book.id)
  groups.forEach((group, index) => {
    const from = starts[index]
    const to = index + 1 < starts.length ? starts[index + 1] : Infinity
    const daText = danish ? danish.rendered.filter(page => page.chapterNumber >= from && page.chapterNumber < to).map(page => `${daMarker(page.chapterNumber)}\n${page.html}`).join('') : ''
    const text = group.map(page => page.text).join('') + daText
    writeFileSync(join(dir, `${index}.txt`), text)
    packFiles += 1
    packBytes += Buffer.byteLength(text)
    daBytes += Buffer.byteLength(daText)
  })
  if (danish) daManifest[plan.book.id] = { pack: 'chapter-packs', packs: starts }
  // The book page (/read/{bookId}) is page 0 of the first pack: the first chapter under the book's header.
  const chapterCount = rendered.filter(page => page.chapterNumber > 0).length
  pages += rendered.length
  if (plan.indexable) indexablePages += rendered.length
  manifest.books[plan.book.id] = {
    chapters: chapterCount, bookPage: rendered.some(page => page.chapterNumber === 0), packs: starts, indexable: plan.indexable, original: plan.originalKey,
    labels: [renderer.editionLabelOf(plan.book, 'modern-en'), plan.originalKey ? renderer.editionLabelOf(plan.book, plan.originalKey) : null],
  }
}

// The Danish pages of a book without English chapter pages: packs of their own (larger: a play is a few files).
rmSync(DA_PACK_DIR, { recursive: true, force: true })
let daPackFiles = 0
for (const [bookId, { rendered }] of daRendered) {
  if (daManifest[bookId]) continue
  const dir = join(DA_PACK_DIR, bookId)
  mkdirSync(dir, { recursive: true })
  const starts = []
  let pack = ''
  const flush = () => {
    if (!pack) return
    writeFileSync(join(dir, `${starts.length - 1}.txt`), pack)
    daPackFiles += 1
    daBytes += Buffer.byteLength(pack)
    pack = ''
  }
  for (const page of rendered) {
    if (!pack) starts.push(page.chapterNumber)
    pack += `${daMarker(page.chapterNumber)}\n${page.html}`
    if (Buffer.byteLength(pack) >= DA_PACK_BYTES) flush()
  }
  flush()
  daManifest[bookId] = { pack: 'da-packs', packs: starts }
}
let daPages = 0
let daIndexable = 0
const daLines = []
for (const [bookId, { plan, rendered, numbers }] of daRendered) {
  daPages += rendered.length
  daIndexable += rendered.filter(page => page.indexable).length
  const entry = {
    slug: plan.slug, kind: plan.kind, english: plan.english, chapters: numbers.length, ...daManifest[bookId], indexable: plan.indexable,
    ...(plan.kind === 'scenes' ? { units: Object.fromEntries(rendered.filter(page => page.chapterNumber > 0).map(page => [page.unit, page.chapterNumber])) } : {}),
  }
  daLines.push(`  ${JSON.stringify(bookId)}: ${JSON.stringify(entry)}`)
}
writeFileSync(DA_MANIFEST, `{\n "note": "Generated by scripts/seo/build-chapter-pages.mjs (src/seo/danishPages.ts). Do not hand-edit.",\n "books": {\n${daLines.join(',\n')}\n }\n}\n`)

rmSync(HUB_DIR, { recursive: true, force: true })
mkdirSync(HUB_DIR, { recursive: true })
for (const hub of hubs) {
  writeFileSync(join(HUB_DIR, `${hub.shelfId}.html`), hub.html)
  manifest.hubs[hub.shelfId] = hub.indexable
}

// One book per line: a small file and a readable diff.
const lines = Object.entries(manifest.books).map(([bookId, entry]) => `  ${JSON.stringify(bookId)}: ${JSON.stringify(entry)}`)
writeFileSync(MANIFEST, `{\n "note": ${JSON.stringify(manifest.note)},\n "books": {\n${lines.join(',\n')}\n },\n "hubs": ${JSON.stringify(manifest.hubs)}\n}\n`)

// Edition notes for every public book with a known source (the book pages; plays included).
const notes = {}
for (const book of publicBooks) {
  const source = renderer.editionSourceFor(book.id)
  if (source && sitemap.hasModernEdition(book)) notes[book.id] = renderer.editionNoteHtml(source)
}
writeFileSync(NOTES, `{\n "note": "Generated by scripts/seo/build-chapter-pages.mjs. Do not hand-edit.",\n "books": {\n${Object.entries(notes).map(([id, note]) => `  ${JSON.stringify(id)}: ${JSON.stringify(note)}`).join(',\n')}\n }\n}\n`)

console.log(`[danish pages] Wrote ${daPages} Danish pages (${daPlans.length} book pages, ${daPages - daPlans.length} chapter and scene pages, ${(daBytes / 1e6).toFixed(1)} MB): in the chapter packs of ${Object.values(daManifest).filter(entry => entry.pack === 'chapter-packs').length} books, and ${daPackFiles} packs of their own; ${daIndexable} indexable`)

const unknown = plans.filter(plan => !plan.source).map(plan => plan.book.id)
const heldBack = plans.filter(plan => !plan.indexable && renderer.SEO_INDEX_ALLOWLIST.includes(plan.book.id)).map(plan => plan.book.id)
console.log(`[chapter pages] Wrote ${pages} chapter pages for ${plans.length} books in ${packFiles} packs (${(packBytes / 1e6).toFixed(1)} MB with the Danish pages they carry); ${indexablePages} indexable (${plans.filter(plan => plan.indexable).length} books); ${hubs.length} shelf hubs (${hubs.filter(hub => hub.indexable).length} indexable) in ${((Date.now() - started) / 1000).toFixed(1)} s`)
if (heldBack.length) console.warn(`[chapter pages] Allowlisted but not indexable (edition source unknown in the registry): ${heldBack.join(', ')}`)
if (unknown.length) console.log(`[chapter pages] No edition note (source unknown in the registry): ${unknown.join(', ')}`)
