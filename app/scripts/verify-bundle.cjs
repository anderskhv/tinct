#!/usr/bin/env node
// Pre-deploy guard. Reads the latest dist/assets/index-*.js and confirms the
// production env vars baked in at build time. Exits non-zero if any are missing
// — prevents the "Auth not configured" outage that hit prod when a build ran
// without .env present (or with SKIP_ENV_CHECK=1).
const fs = require('fs')
const path = require('path')

const assetsDir = path.join(__dirname, '..', 'dist', 'assets')
const files = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : []
const bundles = files.filter(n => n.startsWith('index-') && n.endsWith('.js'))
if (bundles.length > 1) {
  console.error('✗ ambiguous reader entry bundles — shared chunks must not use index-*')
  process.exit(1)
}
const bundle = bundles[0]
if (!bundle) {
  console.error('✗ no dist/assets/index-*.js bundle found — run `npm run build` first')
  process.exit(1)
}

// Vite can factor shared client code into an imported chunk when the build has
// more than one browser entry (the Lab auth surfaces are deliberately separate
// from the reader SPA). Verify the complete reachable app graph rather than
// assuming every public env value remains textually inside index-*.js.
const visited = new Set()
function readBundleGraph(filePath) {
  const resolved = path.resolve(filePath)
  if (visited.has(resolved) || !fs.existsSync(resolved)) return ''
  visited.add(resolved)
  const source = fs.readFileSync(resolved, 'utf8')
  const imports = [...source.matchAll(/(?:from\s*|import\s*)["']([^"']+\.js)["']/g)]
    .map(match => path.resolve(path.dirname(resolved), match[1]))
  return [source, ...imports.map(readBundleGraph)].join('\n')
}

const content = readBundleGraph(path.join(assetsDir, bundle))

const checks = [
  ['supabase URL',       'yazjyiqsxjystvpkyouk'],
  ['supabase anon JWT',  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'],
  ['Worker audio route', '/api/audio-file'],
]

const missing = checks.filter(([, needle]) => !content.includes(needle))
if (missing.length) {
  console.error(`\n✗ BUNDLE VERIFICATION FAILED — ${bundle} is missing:`)
  for (const [label] of missing) console.error('  •', label)
  console.error('\nThis bundle would deploy a broken app (auth/audio dead).')
  console.error('Re-run `npm run build` with .env present. Do NOT deploy.\n')
  process.exit(1)
}

// SECURITY GUARD — fail loud if a secret-shaped string slipped into the
// client bundle. Added 2026-04-27 after Poetry Editor leaked an Anthropic
// key via VITE_ANTHROPIC_API_KEY. Tinct uses a Worker proxy so this
// shouldn't happen, but a defensive grep is free insurance against a
// future regression where someone adds VITE_*ANTHROPIC*, dangerouslyAllowBrowser,
// or otherwise pulls a secret into client code.
const secretPatterns = [
  ['Anthropic API key (sk-ant-)',     /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['OpenAI API key (sk-proj- / sk-)', /sk-(proj-)?[a-zA-Z0-9_-]{40,}/],
  ['Google API key (AIza...)',         /AIza[A-Za-z0-9_-]{35}/],
  ['dangerouslyAllowBrowser flag',     /dangerouslyAllowBrowser/],
  ['anthropic-dangerous-direct hdr',   /anthropic-dangerous-direct-browser-access/],
]

const leaks = []
for (const [label, pattern] of secretPatterns) {
  const m = content.match(pattern)
  if (m) leaks.push({ label, snippet: m[0].slice(0, 24) + (m[0].length > 24 ? '…' : '') })
}
if (leaks.length) {
  console.error(`\n✗ SECURITY: ${bundle} contains potential secret leaks:`)
  for (const { label, snippet } of leaks) console.error('  •', label, '→', snippet)
  console.error('\nDO NOT DEPLOY. Move the secret behind worker.ts or revoke it.')
  console.error('See SECURITY-AUDIT-2026-04-27.md for the audit pattern.\n')
  process.exit(1)
}

console.log(`✓ bundle ${bundle} contains all expected env vars and no leaked secrets`)

// Every module a served /lab/*.js or /assets/*.js imports must be in dist, and
// every cache tag on a reference to a /lab or /omarchy js/css file in dist must
// be the one derived from that file's content (2026-10-15: a stale
// /lab/library-add.js imported chunks the deploy had removed; 2026-11-06: an
// unbumped hand tag kept library_2/reviewed-introductions.js stale).
const { checkDist } = require('./check-lab-bundle.cjs')
// The Android release (TINCT_BUNDLE=android, android-release.yml) checks imports only: no web cache tags there.
const androidBundle = process.env.TINCT_BUNDLE === 'android'
const labProblems = checkDist(path.join(__dirname, '..', 'dist'), path.join(__dirname, '..', 'public'), { cacheTags: !androidBundle })
if (labProblems.length) {
  console.error('\n✗ LAB BUNDLE CHECK FAILED:')
  for (const line of labProblems) console.error('  •', line)
  console.error('\nRe-run `npm run build` (it stamps the /lab and /omarchy tags). Do NOT deploy.\n')
  process.exit(1)
}
console.log(androidBundle ? '✓ lab bundle (Android): every import exists' : '✓ lab bundle: every import exists and every /lab and /omarchy tag matches its content')

// Add a book's `?v=__TINCT_BUILD__` (public/lab/addbook) is replaced with the
// build's bundle hash by scripts/stamp-lab-entry-tags.cjs; one left in dist
// would be served as a tag that never changes, so the day cache would not bust.
const { BUILD_PLACEHOLDER } = require('./stamp-lab-entry-tags.cjs')
const distDir = path.join(__dirname, '..', 'dist')
const unstamped = []
const scan = rel => {
  for (const entry of fs.readdirSync(path.join(distDir, rel), { withFileTypes: true })) {
    const name = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) scan(name)
    else if (/\.(?:html|js|mjs|css)$/.test(name) && fs.readFileSync(path.join(distDir, name), 'utf8').includes(BUILD_PLACEHOLDER)) unstamped.push(name)
  }
}
scan('')
if (unstamped.length) {
  console.error(`\n✗ BUILD STAMP MISSING: ${BUILD_PLACEHOLDER} left in ${unstamped.length} dist file(s):`)
  for (const name of unstamped.slice(0, 20)) console.error('  •', name)
  console.error('\nRe-run `npm run build` (scripts/stamp-lab-entry-tags.cjs stamps it). Do NOT deploy.\n')
  process.exit(1)
}
console.log(`✓ build stamp: no ${BUILD_PLACEHOLDER} left in dist`)

// Chapter-sharded editions ship as chapter packs (scripts/chapter-packs.ts):
// every chapter is in the pack its manifest names, and dist stays far below
// Cloudflare's 20,000-file limit per Worker version (free plan).
const { checkChapterPacks } = require('./check-chapter-packs.cjs')
const packCheck = checkChapterPacks(distDir, { fileBudget: androidBundle ? 0 : undefined })
if (packCheck.problems.length) {
  console.error('\n✗ CHAPTER PACK CHECK FAILED:')
  for (const line of packCheck.problems.slice(0, 30)) console.error('  •', line)
  console.error('\nRe-run `npm run build` (it writes the packs). Do NOT deploy.\n')
  process.exit(1)
}
console.log(`✓ chapter packs: ${packCheck.editions} editions in ${packCheck.packs} packs; dist holds ${packCheck.total} files`)

// Book text is asked for under each file's content tag (scripts/edition-versions.ts) and kept by the browser for a
// year: every tag must name exactly the bytes dist serves, or a reader would keep old text.
const { checkEditionVersions } = require('./check-edition-versions.cjs')
const versionCheck = checkEditionVersions(distDir, { headScript: !androidBundle })
if (versionCheck.problems.length) {
  console.error('\n✗ EDITION VERSION CHECK FAILED:')
  for (const line of versionCheck.problems.slice(0, 30)) console.error('  •', line)
  console.error('\nRe-run `npm run build` (it writes the tags). Do NOT deploy.\n')
  process.exit(1)
}
console.log(`✓ edition versions: ${versionCheck.files} files and ${versionCheck.packs} packs tagged by their content (${versionCheck.mapName})`)

// The state page's harness (scripts/reader-states/, docs/design/reader-redesign/build/STATE-PAGE.md § 2)
// never reaches dist: no page, script or stylesheet may carry its fixture global.
const FIXTURE_GLOBAL = '__tinct' + 'Fixture'
const leaked = []
const scanFixture = rel => {
  for (const entry of fs.readdirSync(path.join(distDir, rel), { withFileTypes: true })) {
    const name = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) scanFixture(name)
    else if (/\.(?:html|js|mjs|css)$/.test(name) && fs.readFileSync(path.join(distDir, name), 'utf8').includes(FIXTURE_GLOBAL)) leaked.push(name)
  }
}
scanFixture('')
if (leaked.length) {
  console.error(`\n✗ STATE PAGE LEAK: ${FIXTURE_GLOBAL} found in ${leaked.length} dist file(s):`)
  for (const name of leaked.slice(0, 20)) console.error('  •', name)
  console.error('\nThe state page harness must never reach dist. Do NOT deploy.\n')
  process.exit(1)
}
console.log(`✓ state page: no ${FIXTURE_GLOBAL} in dist`)

// The 3D book (src/lab/newReader/book3d/) is fetched only by a device that will show it (on by default where supported since
// 2 Jan 2027, lab/book3dSeam.ts), and only once it is decided (book3dStart.ts). Whatever its files are called, none may be in
// what the service worker or the library fetches ahead for everyone, nor in what the reader's page itself loads or preloads
// (app.html), which phones and every machine without it load too.
const ahead = ['sw.js', 'lab/reader-warm.json', 'app.html'].flatMap(list => {
  const file = path.join(distDir, list)
  if (!fs.existsSync(file)) return []
  return [...fs.readFileSync(file, 'utf8').matchAll(/assets\/([\w.-]+\.(?:js|css))/g)].map(match => [list, match[1]])
})
const threeD = ahead.filter(([, name]) => { const file = path.join(assetsDir, name); return fs.existsSync(file) && /WebGLRenderer|nr-book3d-lies|nr-b3-fit/.test(fs.readFileSync(file, 'utf8')) })
if (!ahead.length || threeD.length) {
  console.error('\n✗ 3D BOOK: ' + (ahead.length ? `fetched ahead for every reader: ${threeD.map(([list, name]) => `${name} (${list})`).join(', ')}` : 'no file lists found to check') + '. Do NOT deploy.\n')
  process.exit(1)
}
console.log(`✓ 3D book: in none of the ${ahead.length} files fetched ahead`)

// The new reader's release gate (docs/design/reader-redesign/build/FLAG.md § 8): the emitted switch
// module's build default must match release/new-reader-rollout.json, so the new look cannot reach
// every reader by accident.
;(async () => {
  const rollout = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'release', 'new-reader-rollout.json'), 'utf8'))
  if (rollout.phase !== 'dark' && rollout.phase !== 'released') {
    console.error(`\n✗ NEW READER GATE: release/new-reader-rollout.json phase ${JSON.stringify(rollout.phase)}; only "dark" or "released". Do NOT deploy.\n`)
    process.exit(1)
  }
  const activationFile = path.join(distDir, 'lab', 'new-reader-activation.js')
  if (!fs.existsSync(activationFile)) {
    console.error('\n✗ NEW READER GATE: dist/lab/new-reader-activation.js is missing. Re-run `npm run build`. Do NOT deploy.\n')
    process.exit(1)
  }
  const source = fs.readFileSync(activationFile)
  const activation = await import(`data:text/javascript;base64,${source.toString('base64')}`)
  const expected = rollout.phase === 'released'
  if (activation.NEW_READER_DEFAULT !== expected) {
    console.error(`\n✗ NEW READER GATE: phase "${rollout.phase}" needs NEW_READER_DEFAULT === ${expected}; the build has ${activation.NEW_READER_DEFAULT}. Do NOT deploy.\n`)
    process.exit(1)
  }
  console.log(`✓ new reader switch: phase "${rollout.phase}", build default ${expected ? 'on' : 'off'}`)
})().catch(error => {
  console.error('\n✗ NEW READER GATE could not run:', error && error.message ? error.message : error)
  process.exit(1)
})
