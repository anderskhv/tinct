#!/usr/bin/env node
// The staging rehearsal deploys one build twice: to staging first, and only once every acceptance group passed
// there, the same files to production (deploy.yml; AGENTS.md "Deploy flow"). A second `npm run build` would not be
// the same build (each build stamps its own version into the bundle), so production deploys the staged dist/.
//
//   node scripts/staged-dist.mjs record <manifest.json>   after `npm run build`: every dist/ file's SHA-256 and HEAD
//   node scripts/staged-dist.mjs build                    in `npm run deploy` / `release.sh upload`, in place of
//                                                         `npm run build`: with TINCT_STAGED_DIST=<manifest.json>,
//                                                         require dist/ to be exactly the staged build of this
//                                                         commit and build nothing; without it, `npm run build`.
import { createHash } from 'node:crypto'
import { spawnSync, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

/** { 'app.html': '<sha256>', 'assets/index-….js': '…', … } for every file under `dir`, sorted. */
export function hashTree(dir) {
  const files = {}
  const walk = relative => {
    for (const entry of fs.readdirSync(path.join(dir, relative), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const name = relative ? `${relative}/${entry.name}` : entry.name
      if (entry.isDirectory()) walk(name)
      else if (entry.isFile()) files[name] = createHash('sha256').update(fs.readFileSync(path.join(dir, name))).digest('hex')
      else throw new Error(`dist/${name} is neither a file nor a directory`)
    }
  }
  walk('')
  return files
}

/** Every way `actual` differs from the staged manifest: wrong commit, and files missing, added or changed. */
export function compareStaged(manifest, actual) {
  const problems = []
  if (!manifest || typeof manifest.files !== 'object' || !/^[0-9a-f]{40}$/.test(manifest.commit || '')) return ['the staged manifest is unreadable']
  if (manifest.commit !== actual.commit) problems.push(`staged from ${manifest.commit.slice(0, 12)}, deploying ${String(actual.commit).slice(0, 12)}`)
  for (const [name, hash] of Object.entries(manifest.files)) {
    if (!(name in actual.files)) problems.push(`missing ${name}`)
    else if (actual.files[name] !== hash) problems.push(`changed ${name}`)
  }
  for (const name of Object.keys(actual.files)) if (!(name in manifest.files)) problems.push(`added ${name}`)
  return problems
}

const head = () => execFileSync('git', ['rev-parse', 'HEAD'], { cwd: app, encoding: 'utf8' }).trim()

function main([command, file]) {
  if (command === 'record') {
    if (!file) throw new Error('usage: staged-dist.mjs record <manifest.json>')
    const files = hashTree(path.join(app, 'dist'))
    if (!files['app.html']) throw new Error('dist/app.html is missing: run npm run build first')
    fs.writeFileSync(file, JSON.stringify({ commit: head(), files }) + '\n')
    console.log(`staged build of ${head().slice(0, 12)} recorded: ${Object.keys(files).length} files`)
    return
  }
  if (command === 'build') {
    const staged = process.env.TINCT_STAGED_DIST
    if (!staged) {
      const result = spawnSync('npm', ['run', 'build'], { cwd: app, stdio: 'inherit' })
      process.exit(result.status ?? 1)
    }
    const manifest = JSON.parse(fs.readFileSync(staged, 'utf8'))
    if (!fs.existsSync(path.join(app, 'dist', 'app.html'))) {
      console.error('Deployment blocked: dist/ is not the build staging accepted (dist/ is missing; unpack the staged build first)')
      process.exit(1)
    }
    const problems = compareStaged(manifest, { commit: head(), files: hashTree(path.join(app, 'dist')) })
    if (problems.length) {
      console.error(`Deployment blocked: dist/ is not the build staging accepted (${problems.length} differences):`)
      for (const problem of problems.slice(0, 20)) console.error(`  ${problem}`)
      process.exit(1)
    }
    console.log(`✓ deploying the build staging accepted (${Object.keys(manifest.files).length} files, ${manifest.commit.slice(0, 12)}); not rebuilding`)
    return
  }
  throw new Error('usage: staged-dist.mjs record <manifest.json> | build')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try { main(process.argv.slice(2)) } catch (error) { console.error(error instanceof Error ? error.message : error); process.exit(1) }
}
