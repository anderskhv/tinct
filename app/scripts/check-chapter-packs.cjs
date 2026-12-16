// verify-bundle: the chapter-sharded editions in dist/ are served as chapter
// packs (scripts/chapter-packs.ts, src/data/chapterPacks.ts), every chapter a
// manifest lists is in the pack it names, and dist/ stays well inside
// Cloudflare's per-Worker static file limit (20,000 on the free plan).
const fs = require('fs')
const path = require('path')

/** Cloudflare Workers free plan: static asset files per Worker version. */
const CLOUDFLARE_FILE_LIMIT = 20000
/** Fail well before the limit, so a new book cannot be what crosses it. */
const DIST_FILE_BUDGET = 12000

function countFiles(dir) {
  let total = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(path.join(dir, entry.name)) : 1
  }
  return total
}

/** Problems with dist's chapter files; empty when they are sound. */
function checkChapterPacks(distDir, { fileBudget = DIST_FILE_BUDGET } = {}) {
  const problems = []
  const root = path.join(distDir, 'data', 'editions-chapters')
  let editions = 0
  let packs = 0
  if (fs.existsSync(root)) {
    for (const name of fs.readdirSync(root).sort()) {
      const dir = path.join(root, name)
      if (!fs.statSync(dir).isDirectory()) continue
      editions += 1
      const files = fs.readdirSync(dir)
      const chapterFiles = files.filter(file => /^ch\d{4,}\.json$/.test(file))
      if (chapterFiles.length) problems.push(`${name}: ${chapterFiles.length} per-chapter files shipped (expected packs only)`)
      let manifest
      try { manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) } catch (error) {
        problems.push(`${name}: manifest.json unreadable (${error.message})`)
        continue
      }
      if (manifest.format !== 'tinct-edition-chapters-v2') problems.push(`${name}: manifest format ${manifest.format} (expected tinct-edition-chapters-v2)`)
      const named = new Set()
      const loaded = new Map()
      for (const entry of Array.isArray(manifest.chapters) ? manifest.chapters : []) {
        if (typeof entry.pack !== 'string' || !/^p\d{4,}\.json$/.test(entry.pack)) {
          problems.push(`${name}: chapter ${entry.number} names no pack`)
          continue
        }
        named.add(entry.pack)
        if (!loaded.has(entry.pack)) {
          try { loaded.set(entry.pack, JSON.parse(fs.readFileSync(path.join(dir, entry.pack), 'utf8'))) } catch (error) {
            loaded.set(entry.pack, null)
            problems.push(`${name}: ${entry.pack} unreadable (${error.message})`)
          }
        }
        const pack = loaded.get(entry.pack)
        const chapter = pack && pack.chapters && pack.chapters[String(entry.number)]
        if (pack && (pack.format !== 'tinct-edition-chapter-pack-v1' || !chapter || !Array.isArray(chapter.paragraphs))) {
          problems.push(`${name}: chapter ${entry.number} missing from ${entry.pack}`)
        }
      }
      const unnamed = files.filter(file => /^p\d{4,}\.json$/.test(file) && !named.has(file))
      if (unnamed.length) problems.push(`${name}: packs no chapter names: ${unnamed.slice(0, 5).join(', ')}`)
      packs += named.size
    }
  }
  const total = fs.existsSync(distDir) ? countFiles(distDir) : 0
  if (fileBudget && total > fileBudget) {
    problems.push(`dist has ${total} files; the budget is ${fileBudget} (Cloudflare refuses a Worker version over ${CLOUDFLARE_FILE_LIMIT} static files)`)
  }
  return { problems, editions, packs, total }
}

module.exports = { checkChapterPacks, CLOUDFLARE_FILE_LIMIT, DIST_FILE_BUDGET }
