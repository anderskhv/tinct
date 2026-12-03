#!/usr/bin/env node
// llms-full.txt (src/seo/llmsFull.ts): every live public book for AI crawlers, built in `prebuild` after the sitemap
// and the chapter pages (it reads the manifests they write). The books are exactly the ones whose pages the sitemap
// lists (generate-sitemap.cjs listedBooks), so the two never disagree. Writes public/llms-full.txt (committed: the
// output is deterministic, so a rebuild changes it only when the library does).
//
//   node scripts/seo/build-llms-txt.mjs            write public/llms-full.txt
//   node scripts/seo/build-llms-txt.mjs --stdout   print it instead (tests)
import { build } from 'esbuild'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const OUT = join(root, 'public/llms-full.txt')
const EDITIONS_DIR = join(root, 'public/data/editions')

const cache = join(root, 'node_modules/.cache')
mkdirSync(cache, { recursive: true })
const rendererFile = join(cache, `llms-full-build-${process.pid}.mjs`)
await build({
  entryPoints: [join(root, 'src/seo/llmsFull.ts')], bundle: true, format: 'esm', platform: 'node', target: 'node20',
  outfile: rendererFile, jsx: 'automatic', packages: 'external', loader: { '.css': 'empty' }, logLevel: 'silent',
})
const renderer = await import(pathToFileURL(rendererFile).href)
rmSync(rendererFile, { force: true })

const sitemap = require('../generate-sitemap.cjs')
const readJson = file => JSON.parse(readFileSync(file, 'utf8'))
const scenes = readJson(join(root, 'src/data/scenePages.generated.json')).books || {}
const danish = readJson(join(root, 'src/data/danishPages.generated.json')).books || {}

/** The chapters the book page counts: a play's scenes, else Modern English's chapters, else the page's edition's. */
function chaptersOf(book, modern) {
  const playScenes = sitemap.scenePagesOf(book.id)
  if (playScenes.length) return { scenes: true, chapters: (scenes[book.id] || []).map(scene => ({ number: scene.chapter, title: scene.title })) }
  const file = modern ? join(EDITIONS_DIR, `${book.id}-modern-en.json`) : sitemap.preferredEditionPath(book.id)
  if (!file || !existsSync(file)) return { scenes: false, chapters: [] }
  const chapters = readJson(file).chapters
  return { scenes: false, chapters: Array.isArray(chapters) ? chapters.map(chapter => ({ number: chapter.number, title: String(chapter.title ?? '') })) : [] }
}

const books = sitemap.listedBooks(sitemap.loadPublicBooks()).map(book => {
  const modern = sitemap.hasModernEdition(book)
  return { id: book.id, modern, danishSlug: danish[book.id]?.slug ?? null, ...chaptersOf(book, modern) }
})
const text = renderer.renderLlmsFull(books)

if (process.argv.includes('--stdout')) {
  process.stdout.write(text)
} else {
  writeFileSync(OUT, text)
  console.log(`[llms] Wrote public/llms-full.txt: ${books.length} books (${books.filter(book => book.modern).length} in Modern English, ${books.filter(book => book.danishSlug).length} in modern Danish)`)
}
