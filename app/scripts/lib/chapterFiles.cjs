// A chapter of a chapter-sharded edition, read from a built or source tree.
// dist/ serves chapters in packs (scripts/chapter-packs.ts: the v2 manifest
// names the pack, keyed by chapter number); public/ keeps one v1 file per
// chapter. Both are read the same way here.
const fs = require('fs')
const path = require('path')

const manifests = new Map()
const files = new Map()

function readJson(file) {
  if (!files.has(file)) files.set(file, JSON.parse(fs.readFileSync(file, 'utf8')))
  return files.get(file)
}

/** The file (relative to the edition directory) holding the chapter, or null when the manifest lacks it. */
function chapterFileName(root, edition, chapterNumber) {
  const dir = path.join(root, 'data', 'editions-chapters', edition)
  if (!manifests.has(dir)) manifests.set(dir, readJson(path.join(dir, 'manifest.json')))
  const entry = (manifests.get(dir).chapters || []).find(item => item.number === chapterNumber)
  if (!entry) return null
  return entry.pack || entry.path || `ch${String(chapterNumber).padStart(4, '0')}.json`
}

/** The chapter object ({number, title, paragraphs, …}) or null. */
function readChapter(root, edition, chapterNumber) {
  try {
    const name = chapterFileName(root, edition, chapterNumber)
    if (!name) return null
    const data = readJson(path.join(root, 'data', 'editions-chapters', edition, name))
    const chapter = data && data.format === 'tinct-edition-chapter-pack-v1' ? data.chapters[String(chapterNumber)] : data
    return chapter && Array.isArray(chapter.paragraphs) ? chapter : null
  } catch {
    return null
  }
}

/** The served file for a request path: dist/ when the build has it, else public/. */
function servedFile(urlPath) {
  const dist = path.join('dist', urlPath)
  return fs.existsSync(dist) ? dist : path.join('public', urlPath)
}

module.exports = { chapterFileName, readChapter, servedFile }
