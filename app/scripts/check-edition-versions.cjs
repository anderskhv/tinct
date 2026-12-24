// verify-bundle: every content tag the reader asks for book text under names
// exactly the bytes dist serves (scripts/edition-versions.ts). The Worker lets
// the browser keep a content-tagged edition file for a year, so a tag that
// named other bytes would keep the old text: a reader's place is keyed to the
// text, and losing it is the worst failure this product has. Checked from dist
// itself, after every build step, never from the build's own arithmetic.
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const VERSIONS_FILE = /^edition-versions-([0-9a-f]{10})\.json$/
const TAG = /^[0-9a-f]{10}$/

function tagOf(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 10)
}

/** Problems with dist's edition tags; empty when every tag names its file's bytes. */
function checkEditionVersions(distDir, { headScript = true } = {}) {
  const problems = []
  const assets = path.join(distDir, 'assets')
  const maps = fs.existsSync(assets) ? fs.readdirSync(assets).filter(name => VERSIONS_FILE.test(name)) : []
  if (maps.length !== 1) return { problems: [`expected one assets/edition-versions-<tag>.json, found ${maps.length}`], files: 0, packs: 0 }
  const mapName = maps[0]
  const mapBytes = fs.readFileSync(path.join(assets, mapName))
  if (tagOf(mapBytes) !== VERSIONS_FILE.exec(mapName)[1]) problems.push(`${mapName}: its name is not its content's tag`)
  let map
  try { map = JSON.parse(mapBytes.toString('utf8')) } catch (error) {
    return { problems: [...problems, `${mapName}: unreadable (${error.message})`], files: 0, packs: 0 }
  }
  if (map.format !== 'tinct-edition-versions-v1' || !map.files || typeof map.files !== 'object') problems.push(`${mapName}: not a tinct-edition-versions-v1 map`)
  const files = map.files || {}
  const data = path.join(distDir, 'data')
  for (const [key, tag] of Object.entries(files)) {
    if (!TAG.test(tag)) { problems.push(`${key}: tag ${JSON.stringify(tag)} is not 10 hex`); continue }
    const file = path.join(data, key)
    if (!file.startsWith(data + path.sep) || !fs.existsSync(file)) { problems.push(`${key}: named by the map, missing from dist`); continue }
    if (tagOf(fs.readFileSync(file)) !== tag) problems.push(`${key}: tag ${tag} does not match the file in dist`)
  }
  // Every file a reader starts from is named, so none falls back to a per-deploy address by mistake.
  const editions = path.join(data, 'editions')
  if (fs.existsSync(editions)) {
    for (const name of fs.readdirSync(editions)) if (name.endsWith('.json') && !files[`editions/${name}`]) problems.push(`editions/${name}: missing from the map`)
  }
  let packs = 0
  const chapters = path.join(data, 'editions-chapters')
  if (fs.existsSync(chapters)) {
    for (const name of fs.readdirSync(chapters)) {
      const dir = path.join(chapters, name)
      const manifestFile = path.join(dir, 'manifest.json')
      if (!fs.statSync(dir).isDirectory() || !fs.existsSync(manifestFile)) continue
      if (!files[`editions-chapters/${name}/manifest.json`]) problems.push(`editions-chapters/${name}/manifest.json: missing from the map`)
      let manifest
      try { manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8')) } catch { continue }
      const versions = manifest.fileVersions || {}
      const named = new Set((manifest.chapters || []).map(entry => entry && (entry.pack || entry.path)).filter(Boolean))
      for (const file of named) {
        const tag = versions[file]
        if (!TAG.test(tag || '')) { problems.push(`editions-chapters/${name}/${file}: no content tag in its manifest`); continue }
        const target = path.join(dir, file)
        if (!fs.existsSync(target)) continue // check-chapter-packs reports a missing pack
        packs += 1
        if (tagOf(fs.readFileSync(target)) !== tag) problems.push(`editions-chapters/${name}/${file}: tag ${tag} does not match the file in dist`)
      }
    }
  }
  // The reader's head script and the app must ask for this very map (the app's bundle names it too).
  if (headScript) {
    const boots = fs.readdirSync(assets).filter(name => /^reader-boot-[0-9a-f]{10}\.js$/.test(name))
    if (!boots.some(name => fs.readFileSync(path.join(assets, name), 'utf8').includes(`/assets/${mapName}`))) problems.push(`no reader head script names /assets/${mapName}`)
  }
  return { problems, files: Object.keys(files).length, packs, mapName }
}

module.exports = { checkEditionVersions, tagOf }
