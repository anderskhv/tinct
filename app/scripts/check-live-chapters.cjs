#!/usr/bin/env node
/**
 * The live text of a chapter-sharded book, chapter by chapter, against this commit's source and its build.
 *
 * Since chapter packs (#955, 2 Dec 2026) the site serves a v2 chapter list naming packs of chapters, built from the
 * source's one-file-per-chapter v1 directory (scripts/chapter-packs.ts). Comparing the live files with the unbuilt
 * source compared two formats and failed on every deploy (triage, 11 Dec 2026). This check compares like with like:
 *
 *   1. the live chapter list and every live pack are byte for byte the files `npm run build` wrote into dist/ from this
 *      commit (so run it after the build; with no dist/ it fails, it never falls back to the source);
 *   2. every chapter the source lists is in the live list under its own number, title and paragraph count, and its
 *      text in the live pack is the source chapter file's content exactly (parsed and compared field for field).
 *
 *   npm run build && TEST_ORIGIN=https://tinct.app TEST_BOOK=crime-and-punishment node scripts/check-live-chapters.cjs
 *
 * TEST_EDITIONS (comma separated) defaults to original-en,modern-en. Every request is marked as Tinct's own check
 * (internalTraffic.cjs). Exit 1 on any difference.
 */
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { checkFetch } = require('./lib/internalTraffic.cjs')
const { readChapter } = require('./lib/chapterFiles.cjs')

const origin = (process.env.TEST_ORIGIN || 'https://tinct.app').replace(/\/+$/, '')
const book = process.env.TEST_BOOK || 'crime-and-punishment'
const editions = (process.env.TEST_EDITIONS || 'original-en,modern-en').split(',').map(value => value.trim()).filter(Boolean)

async function live(urlPath) {
  const response = await checkFetch(`${origin}${urlPath}`, { cache: 'no-store' })
  if (response.status !== 200) throw new Error(`${urlPath}: HTTP ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

;(async () => {
  let failures = 0
  const report = (ok, line) => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`) }
  for (const edition of editions) {
    const id = `${book}-${edition}`
    const base = `/data/editions-chapters/${id}`
    const builtDir = path.join('dist', 'data', 'editions-chapters', id)
    if (!fs.existsSync(path.join(builtDir, 'manifest.json'))) {
      report(false, `${id}: dist/ has no built chapter list; run \`npm run build\` first (the live files are built files)`)
      continue
    }
    const sourceList = JSON.parse(fs.readFileSync(path.join('public', base, 'manifest.json'), 'utf8'))
    const liveListBytes = await live(`${base}/manifest.json`)
    report(liveListBytes.equals(fs.readFileSync(path.join(builtDir, 'manifest.json'))), `${id}: the live chapter list is the built one, byte for byte (${liveListBytes.length} bytes)`)
    const liveList = JSON.parse(liveListBytes.toString('utf8'))
    const packs = new Map()
    let matched = 0
    const differing = []
    for (const entry of sourceList.chapters) {
      try {
        const served = liveList.chapters.find(item => item.number === entry.number)
        assert.ok(served, 'missing from the live chapter list')
        const { path: _sourcePath, ...listed } = entry
        const { pack: _pack, ...servedListed } = served
        assert.deepEqual(servedListed, listed, 'the live list describes it differently')
        if (!packs.has(served.pack)) {
          const bytes = await live(`${base}/${served.pack}`)
          const built = path.join(builtDir, served.pack)
          assert.ok(fs.existsSync(built) && bytes.equals(fs.readFileSync(built)), `live pack ${served.pack} is not the built one`)
          packs.set(served.pack, JSON.parse(bytes.toString('utf8')))
        }
        const chapter = packs.get(served.pack).chapters?.[String(entry.number)]
        const source = readChapter('public', id, entry.number)
        assert.ok(source, 'the source chapter file does not read')
        assert.deepEqual(chapter, JSON.parse(fs.readFileSync(path.join('public', base, entry.path), 'utf8')), 'the live text differs from the source')
        matched++
      } catch (error) {
        differing.push(`${entry.number}: ${String(error.message || error).split('\n')[0]}`)
      }
    }
    report(differing.length === 0 && matched === sourceList.chapters.length && matched > 0,
      `${id}: ${matched} of ${sourceList.chapters.length} chapters live are the source text, in ${packs.size} packs identical to the build${differing.length ? ` — ${differing.slice(0, 5).join('; ')}` : ''}`)
  }
  console.log(failures ? `${failures} check(s) failed` : 'all checks passed')
  process.exit(failures ? 1 : 0)
})().catch(error => { console.error(error); process.exit(1) })
