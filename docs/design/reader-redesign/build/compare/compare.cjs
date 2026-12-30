#!/usr/bin/env node
/*
 * compare.cjs — design frame vs. built screen, for the Tinct reader redesign.
 *
 *   node compare.cjs --base <url> --slice S1          the acceptance run of a slice (frames judged in S1)
 *   node compare.cjs --base <url> [--only F012,F013] [--home S1] [--sample] [--section 03-reading]
 *   node compare.cjs --base <url> --boot              every fixture boots to ready, steps skipped (slice S0)
 *   node compare.cjs --base <url> --audit-all         Dark, largest and smallest text: nothing clipped, no text on text
 *   node compare.cjs                                  reference mode: no app needed (see COMPARE.md)
 *   node compare.cjs --self-test                      proves the thresholds catch known faults
 *
 * For every frame in ../../frames.json it opens the state page for that frame id at the frame's own viewport and
 * scale, takes a screenshot, and writes:
 *   report/index.html     design | built | diff, grouped by section, worst first, pass/fail per frame
 *   report/results.json   the same numbers for scripts (exit code 1 when any frame fails)
 *   report/img/           built and diff pictures (WebP; --png for lossless)
 *   report/contact-sheet.jpg   design and built side by side for every frame of the run, small
 *
 * Per frame it reads `slice`, `judged_in`, `owner_sample`, `compare` (pixel | structural | manual), `errata` and the
 * fixture from ../../states/states.json, token values from ../../tokens/tokens.css, and from ../STATE-PAGE.md § 6
 * the test ids of the parts that lie over the page (between its two "over-page" marker comments): where such a part
 * covers book text, that part of the text region is judged to the pixel (COMPARE.md § 5). Before anything runs it checks
 * every fixture against ../../states/states.lock.json: a changed fixture must be listed in
 * ../../states/fixture-changes.json with its reason (COMPARE.md § 7).
 *
 * Needs only Playwright (playwright or @playwright/test). The pixel maths runs inside Chromium on a canvas, so there
 * is no pixelmatch/pngjs dependency. Everything about thresholds and assertions is specified in ../COMPARE.md.
 */
'use strict'
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const crypto = require('crypto')

const HERE = __dirname
const PKG = path.resolve(HERE, '..', '..')
/** The browser checks' waits on a real signal (app/scripts/lib/waits.mjs): a timeout throws with what was last seen. */
const WAITS = pathToFileURL(path.resolve(PKG, '..', '..', '..', 'app', 'scripts', 'lib', 'waits.mjs')).href

// ---------------------------------------------------------------------------------------------------------------
// Thresholds (COMPARE.md § Thresholds). Change them there first, then here.
// ---------------------------------------------------------------------------------------------------------------
const T = {
  pixelDelta: 0.1,          // per-pixel colour tolerance (YIQ, pixelmatch scale 0..1)
  neighbour: 1,             // a pixel also passes if the other image has a matching pixel within this many CSS px
  strictMaxPct: 0.25,       // max % of differing pixels outside flow and accepted regions
  cellCssPx: 8,             // coarse grid cell, in CSS px
  cellDelta: 6,             // max difference of a cell's mean colour, per channel, 0..255
  coarseMaxPct: 0.5,        // max % of differing coarse cells outside flow and accepted regions
  clusterMaxCells: 6,       // largest allowed patch of touching differing cells (6 cells = 384 CSS px², about 24×16)
  flowMeanDelta: 6,         // max difference of a whole flow region's mean colour, per channel, 0..255
  boxTolerancePx: 2,        // default tolerance for "box" assertions, CSS px
  stylePxTolerance: 0.5,    // tolerance for computed lengths, CSS px
  acceptMaxAreaPct: 15,     // accepted and ignored regions together may cover at most this share of a frame
  anchoredMaxAreaPct: 30,   // regions of line-anchored parts that moved with their line: at most this share of a frame
  anchorTolerancePx: 2,     // an anchored part "moved" when its box is further than this from the design's box
  // Book-text regions (data-compare="flow") may cover at most this share of a frame, by fixture layout. The figures
  // are the text blocks of the design at the frames' windows (tokens/measurements.md) plus 2 points.
  // margin: 50 since the owner's ruling of 10 Dec 2026 made the margin reader's text block 20 % wider (744 px; was 42).
  // phone: 72 since the owner's ruling of 10 Dec 2026 made the phone's text block 338 × 684 at 390 × 844 (it was 338 × 627): 70.2 % + 2 (was 66).
  flowMaxAreaPct: { spread: 50, compare: 50, margin: 50, 'one-pane': 33, 'tablet-upright': 42, 'tablet-flat': 55, phone: 72, 'phone-sideways': 63 },
  flowMaxAreaPctOther: 66,
}
const STRICT = { ...T, pixelDelta: 0.02, neighbour: 0, strictMaxPct: 0, cellDelta: 1, coarseMaxPct: 0, clusterMaxCells: 0, flowMeanDelta: 0.5 }

// Fallback only, for a frame list whose entries carry no `compare` (states/states.json gives every frame its kind):
// frames that are explanations or motion stills, not a screen the app renders 1:1 (COMPARE.md § 5).
const MANUAL_DEFAULT = ['F001', 'F003', 'F346', 'F350', 'F351']

// Fallback only, for a frame list whose entries carry no `slice` (states/states.json gives every frame its slice).
// It is the usual slice of each board section; states.json moves single frames (F035 is S7, not S1).
const SLICE_BY_SECTION = {
  reading: 'S1', chapter: 'S1', themes: 'S1', own: 'S1',
  panels: 'S2', empty: 'S2',
  marking: 'S3',
  ask: 'S4', asking: 'S4', wrong: 'S4', limits: 'S4',
  audio: 'S5',
  open: 'S6', title: 'S6', returning: 'S6', end: 'S6',
  bible: 'S7', edition: 'S7', access: 'S7', compare: 'S7', free: 'S7', edges: 'S7',
}

// ---------------------------------------------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------------------------------------------
function parseArgs(argv) {
  const a = { only: null, slice: null, section: null, base: null, out: path.join(HERE, 'report'), design: null,
    snapshot: null, frames: path.join(PKG, 'frames.json'), states: path.join(PKG, 'states', 'states.json'),
    assertions: path.join(HERE, 'assertions'), tokens: path.join(PKG, 'tokens', 'tokens.css'),
    reference: path.join(PKG, 'reference'), errata: path.join(PKG, 'ERRATA.md'), statePage: path.join(HERE, '..', 'STATE-PAGE.md'), concurrency: 4, timeout: 30000, strict: false, selfTest: false,
    requireAssertions: null, allowNetwork: false, png: false, audit: false, auditAll: false, boot: false, home: null, sample: false, help: false }
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], next = () => { if (i + 1 >= argv.length) throw new Error(`${k} needs a value`); return argv[++i] }
    if (k === '--base') a.base = next()
    else if (k === '--only') a.only = next().split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
    else if (k === '--slice') a.slice = next().toUpperCase()
    else if (k === '--home') a.home = next().toUpperCase()
    else if (k === '--sample') a.sample = true
    else if (k === '--audit-all') a.auditAll = true
    else if (k === '--boot') a.boot = true
    else if (k === '--section') a.section = next()
    else if (k === '--out') a.out = path.resolve(next())
    else if (k === '--design') a.design = path.resolve(next())
    else if (k === '--snapshot') a.snapshot = path.resolve(next())
    else if (k === '--frames') a.frames = path.resolve(next())
    else if (k === '--states') a.states = path.resolve(next())
    else if (k === '--assertions') a.assertions = path.resolve(next())
    else if (k === '--tokens') a.tokens = path.resolve(next())
    else if (k === '--reference') a.reference = path.resolve(next())
    else if (k === '--errata') a.errata = path.resolve(next())
    else if (k === '--state-page') a.statePage = path.resolve(next())
    else if (k === '--concurrency') a.concurrency = Math.max(1, Number(next()) || 1)
    else if (k === '--timeout') a.timeout = Number(next()) || 30000
    else if (k === '--strict') a.strict = true
    else if (k === '--self-test') a.selfTest = true
    else if (k === '--require-assertions') a.requireAssertions = true
    else if (k === '--no-require-assertions') a.requireAssertions = false
    else if (k === '--allow-network') a.allowNetwork = true
    else if (k === '--png') a.png = true
    else if (k === '--audit') a.audit = true
    else if (k === '--pictures-report-only') a.picturesReportOnly = true
    else if (k === '-h' || k === '--help') a.help = true
    else throw new Error(`unknown argument ${k}`)
  }
  // Against the app every frame must carry assertions; in reference mode there is no app DOM to assert on.
  if (a.requireAssertions === null) a.requireAssertions = Boolean(a.base)
  if ((a.audit || a.auditAll || a.boot) && !a.base) throw new Error('--audit, --audit-all and --boot need --base')
  if (a.slice && a.home) throw new Error('give --slice (frames judged in the slice) or --home (frames built in it), not both')
  if (a.audit || a.auditAll || a.boot) a.requireAssertions = false
  return a
}

const HELP = `node compare.cjs [options]

  --base <url>          the state page. The frame id is appended as ?state=Fnnn (or &state= when the url already has
                        a query). A literal {id} in the url is replaced instead. Without --base: reference mode.
  --only F012,F013      only these frames
  --slice S1            the acceptance run of a slice: the frames whose "judged_in" in states/states.json is S1
  --home S1             the frames whose "slice" is S1 (built in S1, some judged later). Work in progress only: it
                        is never an acceptance run
  --sample              of the frames chosen, only those with "owner_sample": true (twelve per slice)
  --section 03-reading  only one board section (its folder name under frames/, or its id, e.g. reading)
  --out <dir>           report directory (default: ./report beside this script)
  --design <dir>        compare against <dir>/<id>.png instead of the design frames (a baseline taken earlier).
                        Against a baseline nothing is exempt: no text region, no ignored, accepted or anchored part
  --snapshot <dir>      only save the built screenshots as <dir>/<id>.png; no comparison (taking a baseline)
  --strict              zero tolerance (use with --design for "switch off = unchanged")
  --frames <json>       another frame list with the frames.json shape (e.g. the old-reader baseline set)
  --states <json>       the fixtures (default: ../../states/states.json). The lock file states.lock.json and the list
                        fixture-changes.json are read from the same folder
  --assertions <dir>    the assertion files (default: ./assertions beside this script)
  --tokens <css>        the token file (default: ../../tokens/tokens.css)
  --reference <dir>     the reference pages for reference mode (default: ../../reference)
  --concurrency <n>     pages in parallel (default 4)
  --timeout <ms>        per frame (default 30000)
  --require-assertions / --no-require-assertions
                        a frame with no assertion file fails (default: on with --base, off in reference mode)
  --errata <file>       the errata table (default: ../../ERRATA.md)
  --state-page <file>   the file whose § 6 lists the parts that lie over the page (default: ../STATE-PAGE.md)
  --allow-network       do not block requests to other hosts (never use against production with real accounts)
  --pictures-report-only
                        the picture measures (pixels, blocks, largest patch) report instead of failing a frame: a
                        warning on the run and a line in its summary (Anders, 29 Dec 2026; DECISIONS.md). A part that
                        lies over book text is still judged: the same measures and limits, counting only its own
                        differences, still fail the frame. Assertions
                        (missing buttons or text), text regions, page errors and every other reason still fail
  --audit               no picture comparison: check each state for parts clipped by their container or by the
                        window and for text lying on text (COMPARE.md § 9). Needs --base.
  --audit-all           the three audit runs of COMPARE.md § 9 in one command: Dark theme, largest text, smallest
                        text. Reports go to <out>/audit-dark, <out>/audit-largest, <out>/audit-smallest. The last
                        line printed is "audit: <n> problem(s) in 3 runs"; exit code 0 only when n is 0. Needs --base.
  --boot                slice S0's check: open every state, wait for the ready signal, run no steps, compare nothing.
                        A frame fails on a state-page error, a blocked request or a page error. Frames whose compare
                        kind is "manual" are not opened: they are counted and named on the line before the last.
                        Needs --base.
  --png                 keep the report's built and diff pictures as lossless PNG (default: WebP)
  --self-test           run the built-in fault-injection test and print the numbers
`

// ---------------------------------------------------------------------------------------------------------------
// Playwright
// ---------------------------------------------------------------------------------------------------------------
function loadPlaywright() {
  const tries = ['playwright', '@playwright/test', 'playwright-core']
  const roots = [undefined]
  // Run from anywhere in the Tinct repository: app/node_modules holds @playwright/test.
  let dir = HERE
  for (let i = 0; i < 8; i++) {
    const candidate = path.join(dir, 'app', 'node_modules')
    if (fs.existsSync(candidate)) roots.push(candidate)
    dir = path.dirname(dir)
  }
  for (const root of roots) for (const name of tries) {
    try { return require(root ? require.resolve(name, { paths: [root] }) : name) } catch { /* next */ }
  }
  throw new Error('Playwright not found. Run from app/ after `npm ci`, or `npm i -D @playwright/test`.')
}
function chromiumPath() {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM
  const local = '/opt/pw-browsers/chromium'
  return fs.existsSync(local) ? local : undefined
}

// ---------------------------------------------------------------------------------------------------------------
// Inputs: frames, states, assertions, tokens
// ---------------------------------------------------------------------------------------------------------------
function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')) }

function loadFrames(file) {
  const raw = readJson(file)
  const frames = Array.isArray(raw) ? raw : raw.frames
  if (!Array.isArray(frames)) throw new Error(`${file}: no frames array`)
  return frames.map(f => ({ ...f, id: String(f.id).toUpperCase() }))
}

/** states.json in any of: [..], {frames:[..]}, {states:[..]}, {F001:{..}}. Returns id -> entry. */
function loadStates(file) {
  if (!fs.existsSync(file)) return {}
  const raw = readJson(file)
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.frames) ? raw.frames : Array.isArray(raw.states) ? raw.states
    : Object.entries(raw).filter(([k, v]) => /^F\d+$/i.test(k) && v && typeof v === 'object').map(([k, v]) => ({ id: k, ...v }))
  const out = {}
  for (const entry of list) {
    const id = String(entry.id || entry.frame || (entry.fixture && entry.fixture.id) || '').toUpperCase()
    if (id) out[id] = entry
  }
  return out
}

function viewportFor(frame, state) {
  const fixture = state && (state.fixture || state)
  const v = fixture && fixture.viewport
  if (v && typeof v === 'object' && v.width && v.height) return { width: v.width, height: v.height, scale: v.scale || 1, clip: v.clip || null }
  if (typeof v === 'string') { // "390x844@2"
    const m = /^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?$/.exec(v.trim())
    if (m) return { width: +m[1], height: +m[2], scale: m[3] ? +m[3] : 1, clip: null }
  }
  const { width: w, height: h } = frame
  if (w === 780 && h === 1688) return { width: 390, height: 844, scale: 2, clip: null }
  if (w === 2480 && h === 1484) return { width: 1240, height: 742, scale: 2, clip: null }
  return { width: w, height: h, scale: 1, clip: null }
}

function compareKind(frame, state) {
  const fixture = state && (state.fixture || state)
  const kind = (state && state.compare) || (fixture && fixture.compare)
  if (kind === 'pixel' || kind === 'structural' || kind === 'manual') return kind
  return MANUAL_DEFAULT.includes(frame.id) ? 'manual' : 'pixel'
}

function judgedIn(frame, state) {
  return String((state && state.judged_in) || sliceFor(frame, state)).toUpperCase()
}

/** The text a fixture checksum is taken over: JSON with sorted keys and no spaces (the same as check/pkglib.py). */
function canonical(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']'
  return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}'
}
const sha256 = v => crypto.createHash('sha256').update(canonical(v), 'utf8').digest('hex')

/**
 * The fixtures as handed over are locked: states.lock.json (beside states.json) holds one checksum per fixture and per
 * named mark or text set. A fixture that no longer matches must be listed in fixture-changes.json (same folder):
 * [{ "frame": "F021", "reason": "…" }]. Returns { changed: [{frame, reason}], problems: [text] }.
 */
function checkLock(statesFile, isDefault) {
  const dir = path.dirname(statesFile)
  const lockFile = path.join(dir, 'states.lock.json'), changesFile = path.join(dir, 'fixture-changes.json')
  if (!fs.existsSync(lockFile)) return { changed: [], problems: isDefault ? [`${lockFile} is missing: restore it from the package as handed over`] : [] }
  const lock = readJson(lockFile), raw = readJson(statesFile)
  const listed = fs.existsSync(changesFile) ? readJson(changesFile) : []
  if (!Array.isArray(listed)) return { changed: [], problems: ['fixture-changes.json must be an array of { "frame", "reason" }'] }
  const reasons = {}
  const problems = []
  for (const entry of listed) {
    if (!entry || typeof entry.frame !== 'string' || typeof entry.reason !== 'string' || entry.reason.trim().length < 20) { problems.push('fixture-changes.json: each entry needs "frame" (a frame id or the name of a set) and a "reason" of 20+ characters'); continue }
    reasons[entry.frame] = entry.reason.trim()
  }
  const differs = []
  const frames = Array.isArray(raw.frames) ? raw.frames : []
  for (const f of frames) if ((lock.frames || {})[f.id] !== sha256(f.fixture)) differs.push(f.id)
  for (const id of Object.keys(lock.frames || {})) if (!frames.some(f => f.id === id)) differs.push(id)
  for (const key of ['canned_marks', 'canned_text']) {
    const now = raw[key] || {}, then = lock[key] || {}
    for (const name of new Set([...Object.keys(now), ...Object.keys(then)])) if (!(name in now) || then[name] !== sha256(now[name])) differs.push(name)
  }
  const changed = []
  for (const id of differs) {
    if (reasons[id]) changed.push({ frame: id, reason: reasons[id] })
    else problems.push(`the fixture of ${id} is not the one handed over (states.lock.json) and fixture-changes.json has no entry for it`)
  }
  for (const id of Object.keys(reasons)) if (!differs.includes(id)) problems.push(`fixture-changes.json lists ${id}, but its fixture is unchanged: remove the entry`)
  return { changed, problems }
}

function sliceFor(frame, state) {
  const fixture = state && (state.fixture || state)
  return String((state && state.slice) || (fixture && fixture.slice) || SLICE_BY_SECTION[frame.section] || '').toUpperCase()
}

/**
 * assertions/_accept.json: accepted differences shared by many frames (an ERRATA.md row that touches every spread).
 * [{ "layout": "spread", "rect": [x,y,w,h], "reason": "…" }, { "frames": ["F233","F235"], "rect": […], "reason": "…" }]
 */
function loadSharedAccepts(dir) {
  const file = path.join(dir, '_accept.json')
  if (!fs.existsSync(file)) return []
  const list = readJson(file)
  if (!Array.isArray(list)) throw new Error('_accept.json must be an array')
  for (const entry of list) {
    if (!entry || (!entry.layout && !Array.isArray(entry.frames))) throw new Error('_accept.json: each entry needs "layout" or "frames"')
    const bad = Object.keys(entry).filter(k => !['layout', 'frames', 'rect', 'reason'].includes(k))
    if (bad.length) throw new Error(`_accept.json: unknown key(s) ${bad.join(', ')}`)
  }
  return list
}

/**
 * Expected differences: every row of ERRATA.md that names frame ids ("F233, F235", "F228–F232") and every
 * "errata" line in states/states.json. Returns id -> [text]. Rows for "Any spread frame" / "Every frame" name no id;
 * they are covered by flow regions (hyphenation) and by a shared accept whose reason names the rule (page buttons).
 */
function loadErrata(file, states) {
  const out = {}
  const add = (id, text) => { const list = (out[id] ||= []); if (text && !list.includes(text)) list.push(text) }
  if (file && fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.startsWith('|')) continue
      const cells = line.split('|').slice(1, -1).map(s => s.trim())
      if (cells.length < 4 || !/F\d{3}/.test(cells[0])) continue
      for (const m of cells[0].matchAll(/F(\d{3})(?:\s*[–-]\s*F(\d{3}))?/g)) {
        const from = Number(m[1]), to = m[2] ? Number(m[2]) : from
        for (let n = from; n <= to; n++) add(`F${String(n).padStart(3, '0')}`, `${cells[2]} (rule ${cells[3]})`)
      }
    }
  }
  // states.json carries the same rows per frame as a list of { shows, build, rule } (check-refs.py proves the two agree).
  for (const [id, state] of Object.entries(states || {})) {
    if (!state) continue
    if (typeof state.errata === 'string') add(id, state.errata)
    else if (Array.isArray(state.errata)) { out[id] = []; for (const e of state.errata) add(id, `${e.build} (${/^\d/.test(String(e.rule)) ? 'rule ' : ''}${e.rule})`) }
  }
  return out
}
/** An accepted difference must rest on an erratum of that frame, or name the rule it follows. */
const NAMES_A_RULE = /\b(rule|rules|DR|DESIGN-RULES(\.md)?)\s*§?\s*\d+\.\d+[a-z]?|\bM-\d\d\b|\bR-\d{3}\b/i

/**
 * The parts that lie over the page (COMPARE.md § 5, difference 2): the test ids between the two marker comments
 * <!-- over-page:start --> and <!-- over-page:end --> in STATE-PAGE.md § 6. Where a visible element with one of
 * these ids lies over a book-text region, that part of the region is judged to the pixel. The list lives in
 * STATE-PAGE.md, beside the ids themselves, so a new id and its entry in the list are written in the same place.
 */
function loadOverIds(file) {
  if (!fs.existsSync(file)) throw new Error(`${file} is missing: it lists the parts that lie over the page (--state-page <file>)`)
  const m = /<!--\s*over-page:start\s*-->([\s\S]*?)<!--\s*over-page:end\s*-->/.exec(fs.readFileSync(file, 'utf8'))
  const ids = m ? [...m[1].matchAll(/`([a-z][a-z0-9-]*)`/g)].map(x => x[1]) : []
  if (!ids.length) throw new Error(`${path.basename(file)} § 6 has no over-page list (test ids between <!-- over-page:start --> and <!-- over-page:end -->)`)
  return [...new Set(ids)]
}

/** --boot opens only frames that are app screens: a frame whose compare kind is "manual" is counted, not opened. */
function bootSplit(list, states) {
  const skipped = list.filter(f => compareKind(f, states[f.id]) === 'manual')
  return { open: list.filter(f => !skipped.includes(f)), skipped }
}

/** assertions/<id>.json, or assertions/<id>-anything.json. Files starting with "_" are examples. */
function loadAssertions(dir, id) {
  if (!fs.existsSync(dir)) return null
  const file = fs.readdirSync(dir).find(n => !n.startsWith('_') && n.endsWith('.json') && (n === `${id}.json` || n.startsWith(`${id}-`)))
  if (!file) return null
  const data = readJson(path.join(dir, file))
  if (String(data.frame || '').toUpperCase() !== id) throw new Error(`${file}: "frame" must be "${id}"`)
  // The same keys as assertions.schema.json, so a misspelt key cannot silently check nothing.
  const known = ['name', 'selector', 'count', 'index', 'visible', 'text', 'domText', 'contains', 'pattern', 'attrs', 'pseudo', 'style', 'box', 'anchored']
  for (const [i, check] of (Array.isArray(data.checks) ? data.checks : []).entries()) {
    if (!check || typeof check.selector !== 'string' || typeof check.name !== 'string') throw new Error(`${file}: check ${i + 1} needs "name" and "selector"`)
    const bad = Object.keys(check).filter(k => !known.includes(k))
    if (bad.length) throw new Error(`${file}: check "${check.name}" has unknown key(s) ${bad.join(', ')}`)
    const badBox = Object.keys(check.box || {}).filter(k => !['x', 'y', 'width', 'height', 'tolerance'].includes(k))
    if (badBox.length) throw new Error(`${file}: check "${check.name}" box has unknown key(s) ${badBox.join(', ')}`)
    const badAnchor = Object.keys(check.anchored || {}).filter(k => !['dx', 'dy', 'tolerance'].includes(k))
    if (badAnchor.length) throw new Error(`${file}: check "${check.name}" anchored has unknown key(s) ${badAnchor.join(', ')}`)
    if (check.pattern !== undefined) { try { new RegExp(check.pattern, 'u') } catch { throw new Error(`${file}: check "${check.name}" pattern is not a regular expression`) } }
  }
  return { file, skeleton: data.skeleton === true, checks: Array.isArray(data.checks) ? data.checks : [], accept: Array.isArray(data.accept) ? data.accept : [] }
}

/**
 * tokens.css -> { base: {name: value}, themes: { dark: {name: value}, ... } }.
 * A block whose selector mentions a theme ([data-theme="dark"], .t-dark, [data-theme=dark]) belongs to that theme.
 * The block whose selector has [data-eink="true"] is kept as "eink": it lies over whichever theme is chosen.
 */
function loadTokens(file) {
  const out = { base: {}, themes: {} }
  if (!fs.existsSync(file)) return out
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim()
    const theme = /data-eink/i.test(selector) ? 'eink' : (/data-theme=["']?([a-z0-9-]+)/i.exec(selector) || /\.t-([a-z0-9-]+)/i.exec(selector) || [])[1]
    const target = theme ? (out.themes[theme.toLowerCase()] ||= {}) : out.base
    for (const d of m[2].matchAll(/--([a-zA-Z0-9_-]+)\s*:\s*([^;]+);?/g)) target[d[1]] = d[2].trim()
  }
  return out
}
function resolveToken(tokens, name, theme, eink) {
  const themed = (theme && tokens.themes[String(theme).toLowerCase()]) || {}
  const over = (eink && tokens.themes.eink) || {}
  const look = key => key in over ? over[key] : key in themed ? themed[key] : tokens.base[key]
  let value = look(name.replace(/^--/, ''))
  for (let i = 0; value && i < 6; i++) { // var(--other) chains
    const ref = /^var\(\s*--([a-zA-Z0-9_-]+)\s*(?:,[^)]*)?\)$/.exec(value)
    if (!ref) break
    value = look(ref[1])
  }
  return value
}
/** Replaces "token:name" values in a frame's checks; unknown tokens stay, and fail in the page with a clear message. */
function resolveChecks(checks, tokens, theme, eink) {
  const fix = v => {
    if (typeof v !== 'string' || !v.startsWith('token:')) return v
    const value = resolveToken(tokens, v.slice(6), theme, eink)
    return value === undefined ? `!!unknown token ${v.slice(6)}` : value
  }
  return checks.map(c => ({ ...c, style: c.style ? Object.fromEntries(Object.entries(c.style).map(([k, v]) => [k, fix(v)])) : undefined }))
}

// ---------------------------------------------------------------------------------------------------------------
// Where a frame is rendered
// ---------------------------------------------------------------------------------------------------------------
function referenceFile(dir, id) {
  if (!fs.existsSync(dir)) return null
  const name = fs.readdirSync(dir).find(n => n.endsWith('.html') && (n === `${id}.html` || n.startsWith(`${id}-`)))
  return name ? path.join(dir, name) : null
}
/** A page that shows the design PNG itself at its CSS size: the end-to-end plumbing test when nothing else exists. */
function stubHtml(pngFile, vp, extraStyle = '', extraHtml = '') {
  const src = `data:image/png;base64,${fs.readFileSync(pngFile).toString('base64')}`
  // The same picture sits behind the <img> so a self-test shift does not uncover a bare strip at the edge.
  return `<!doctype html><meta charset="utf-8"><title>stub</title><style>html,body{margin:0;overflow:hidden}`
    + `body{width:${vp.width}px;height:${vp.height}px;background:url(${src}) 0 0/${vp.width}px ${vp.height}px no-repeat}`
    + `img{display:block;width:${vp.width}px;height:${vp.height}px;${extraStyle}}</style><img src="${src}">${extraHtml.replace(/\{SRC\}/g, src)}`
}
function frameUrl(base, id) {
  if (base.includes('{id}')) return base.replace(/\{id\}/g, id)
  return base + (base.includes('?') ? '&' : '?') + 'state=' + id
}

// ---------------------------------------------------------------------------------------------------------------
// In-page code: assertions and the pixel diff
// ---------------------------------------------------------------------------------------------------------------
/**
 * Runs in the built page. Returns [{name, ok, message}] plus the compare rectangles the page declares.
 * `over`: the test ids of the parts that lie over the page (loadOverIds).
 */
function pageInspect({ checks, tol, over }) {
  const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim()
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'
  document.documentElement.appendChild(probe)
  const canon = (prop, value, el) => {
    // The browser canonicalises a value by computing it on a probe placed beside the element.
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'
    const cs = el ? getComputedStyle(el) : null
    if (cs) { probe.style.fontSize = cs.fontSize; probe.style.fontFamily = cs.fontFamily }
    try { probe.style.setProperty(prop, value) } catch { return null }
    if (!probe.style.getPropertyValue(prop)) return null
    return getComputedStyle(probe).getPropertyValue(prop)
  }
  const num = v => { const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(v).trim()); return m ? Number(m[1]) : null }
  const visible = el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0
  }
  // The first (or, with data-anchor-line="last", the last) line box of the thing an anchored element belongs to.
  const anchorLine = el => {
    const id = el.getAttribute('data-anchor')
    if (!id) return null
    let rects
    if (id === 'selection') { const sel = getSelection(); rects = sel && sel.rangeCount ? [...sel.getRangeAt(0).getClientRects()] : [] }
    else {
      const target = document.querySelector(`[data-anchor-id="${CSS.escape(id)}"]`)
      if (!target) return null
      const range = document.createRange(); range.selectNodeContents(target)
      rects = [...range.getClientRects()]
      if (!rects.length) rects = [...target.getClientRects()]
    }
    rects = rects.filter(r => r.width > 0 && r.height > 0)
    if (!rects.length) return null
    return el.getAttribute('data-anchor-line') === 'last' ? rects[rects.length - 1] : rects[0]
  }
  const anchoredMoved = [], anchoredChecked = new Set()
  const results = []
  for (const check of checks) {
    const name = check.name || check.selector
    const fail = message => results.push({ name, ok: false, message })
    let nodes
    try { nodes = [...document.querySelectorAll(check.selector)] } catch { fail(`bad selector ${check.selector}`); continue }
    const want = check.count === undefined ? null : check.count
    if (want !== null && nodes.length !== want) { fail(`found ${nodes.length} element(s), expected ${want}`); continue }
    if (want === 0) { results.push({ name, ok: true, message: 'absent, as required' }); continue }
    if (!nodes.length) { fail('element not found'); continue }
    const el = nodes[check.index || 0]
    if (!el) { fail(`no element at index ${check.index}`); continue }
    const problems = []
    if (check.visible !== false && !visible(el)) problems.push('not visible')
    if (check.visible === false && visible(el)) problems.push('visible, expected hidden')
    if (check.text !== undefined) {
      const got = norm(el.innerText ?? el.textContent)
      if (got !== norm(check.text)) problems.push(`text "${got.slice(0, 120)}" ≠ "${norm(check.text).slice(0, 120)}"`)
    }
    if (check.domText !== undefined && norm(el.textContent) !== norm(check.domText)) problems.push(`DOM text "${norm(el.textContent).slice(0, 120)}" ≠ "${norm(check.domText).slice(0, 120)}"`)
    if (check.contains !== undefined && !norm(el.innerText ?? el.textContent).includes(norm(check.contains))) problems.push(`text does not contain "${norm(check.contains).slice(0, 120)}"`)
    if (check.pattern !== undefined) {
      const got = norm(el.innerText ?? el.textContent)
      if (!new RegExp(`^(?:${check.pattern})$`, 'u').test(got)) problems.push(`text "${got.slice(0, 120)}" does not match /${check.pattern}/`)
    }
    for (const [attr, value] of Object.entries(check.attrs || {})) {
      const got = el.getAttribute(attr)
      if (value === null ? got !== null : got !== String(value)) problems.push(`[${attr}] "${got}" ≠ "${value}"`)
    }
    const cs = getComputedStyle(el, check.pseudo || null)
    for (const [rawProp, expected] of Object.entries(check.style || {})) {
      const includes = rawProp.endsWith('~')
      const prop = includes ? rawProp.slice(0, -1) : rawProp
      const got = cs.getPropertyValue(prop).trim()
      if (String(expected).startsWith('!!')) { problems.push(`${prop}: ${String(expected).slice(2)}`); continue }
      if (includes) { if (!got.toLowerCase().includes(String(expected).toLowerCase())) problems.push(`${prop}: "${got}" does not include "${expected}"`); continue }
      const wantValue = canon(prop, String(expected), el)
      if (wantValue === null) { problems.push(`${prop}: cannot parse expected "${expected}"`); continue }
      const a = num(got), b = num(wantValue.trim())
      if (a !== null && b !== null) { if (Math.abs(a - b) > tol.stylePxTolerance) problems.push(`${prop}: ${got} ≠ ${wantValue.trim()} (${expected})`) }
      else if (got !== wantValue.trim()) problems.push(`${prop}: ${got} ≠ ${wantValue.trim()} (${expected})`)
    }
    // A part anchored to a text line (COMPARE.md § 5, difference 3): it is held by its offset from the first line box
    // of its anchor, not by its place in the window. A side that has an offset (dx, dy) is not also held by the box.
    if (check.anchored) {
      anchoredChecked.add(el)
      const r = el.getBoundingClientRect(), t = check.anchored.tolerance ?? tol.anchorTolerancePx
      const line = anchorLine(el)
      if (el.getAttribute('data-compare') !== 'anchored') problems.push('anchored: the element lacks data-compare="anchored"')
      else if (!line) problems.push(`anchored: no anchor for data-anchor="${el.getAttribute('data-anchor')}"`)
      else for (const [key, got] of [['dx', r.left - line.left], ['dy', r.top - line.top]]) {
        const wantOffset = check.anchored[key]
        if (wantOffset === undefined || wantOffset === null) continue
        if (Math.abs(got - wantOffset) > t) problems.push(`anchored.${key}: ${Math.round(got * 10) / 10} ≠ ${wantOffset} (±${t}) from the anchor line`)
      }
      const b = check.box
      if (b && [b.x, b.y, b.width, b.height].every(v => typeof v === 'number')) {
        const moved = Math.abs(r.left - b.x) > t || Math.abs(r.top - b.y) > t
        if (moved) anchoredMoved.push({ name, built: [r.left, r.top, r.width, r.height], design: [b.x, b.y, b.width, b.height] })
      }
    }
    if (check.box) {
      const r = el.getBoundingClientRect(), t = check.box.tolerance ?? tol.boxTolerancePx
      for (const [key, got] of [['x', r.left], ['y', r.top], ['width', r.width], ['height', r.height]]) {
        const wantBox = check.box[key]
        if (wantBox === undefined || wantBox === null) continue
        if (check.anchored && ((key === 'x' && typeof check.anchored.dx === 'number') || (key === 'y' && typeof check.anchored.dy === 'number'))) continue
        // "anchored": {} (no offset given): the part hangs on its anchor by production's own placement rule, so the
        // picture's x and y are not asserted. They only say where the picture drew the part.
        if (check.anchored && (key === 'x' || key === 'y') && typeof check.anchored.dx !== 'number' && typeof check.anchored.dy !== 'number') continue
        if (Math.abs(got - wantBox) > t) problems.push(`box.${key}: ${Math.round(got * 10) / 10} ≠ ${wantBox} (±${t})`)
      }
    }
    results.push({ name, ok: problems.length === 0, message: problems.join('; ') || 'ok' })
  }
  probe.remove()
  const rects = kind => [...document.querySelectorAll(`[data-compare="${kind}"]`)].map(el => {
    const r = el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]
  }).filter(r => r[2] > 0 && r[3] > 0)
  // The part of an element that can be seen: inside the window and inside every ancestor that clips it (a scrolling
  // or overflow-hidden container). An ancestor clips only what it contains: an absolutely placed element is not
  // clipped by a static ancestor between it and its containing block, a fixed one only by a transformed ancestor.
  const seenRect = el => {
    const r = el.getBoundingClientRect()
    let x0 = Math.max(r.left, 0), y0 = Math.max(r.top, 0), x1 = Math.min(r.right, window.innerWidth), y1 = Math.min(r.bottom, window.innerHeight)
    let pos = getComputedStyle(el).position
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p)
      const holds = cs.transform !== 'none' || cs.filter !== 'none' || cs.perspective !== 'none' || /paint|layout|strict|content/.test(cs.contain)
      if (pos === 'fixed' && !holds) continue
      if (pos === 'absolute' && cs.position === 'static' && !holds) continue
      pos = cs.position
      if (p === document.body) continue // the body's overflow belongs to the window, which already clips
      const pr = p.getBoundingClientRect()
      if (cs.overflowX !== 'visible') { x0 = Math.max(x0, pr.left + p.clientLeft); x1 = Math.min(x1, pr.left + p.clientLeft + p.clientWidth) }
      if (cs.overflowY !== 'visible') { y0 = Math.max(y0, pr.top + p.clientTop); y1 = Math.min(y1, pr.top + p.clientTop + p.clientHeight) }
    }
    return x1 - x0 > 0 && y1 - y0 > 0 ? [x0, y0, x1 - x0, y1 - y0] : null
  }
  // Visible, and no ancestor makes it invisible either.
  const shown = el => { if (!visible(el)) return false; for (let p = el.parentElement; p; p = p.parentElement) if (Number(getComputedStyle(p).opacity) === 0) return false; return true }
  // Book-text regions (COMPARE.md § 5, difference 2). Each is the seen part of its container, less every part that
  // lies over the page there: a panel, a card, a sheet, the ribbon, the selection bar… (`over`, from STATE-PAGE.md
  // § 6). What lies over book text is judged to the pixel. A region inside such a part (a passage quoted in a card)
  // is that part's own text and stays a region; any other part over it is cut out of it too.
  const overParts = (over && over.length ? [...document.querySelectorAll(over.map(id => `[data-testid="${id}"]`).join(','))] : []).filter(shown)
  const flow = []
  for (const el of document.querySelectorAll('[data-compare="flow"]')) {
    const rect = seenRect(el)
    if (!rect) continue
    const cuts = []
    for (const part of overParts) {
      if (part === el || part.contains(el)) continue
      const pr = seenRect(part)
      if (!pr) continue
      const x0 = Math.max(rect[0], pr[0]), y0 = Math.max(rect[1], pr[1]), x1 = Math.min(rect[0] + rect[2], pr[0] + pr[2]), y1 = Math.min(rect[1] + rect[3], pr[1] + pr[3])
      if (x1 - x0 > 0 && y1 - y0 > 0) cuts.push({ rect: [x0, y0, x1 - x0, y1 - y0], id: part.getAttribute('data-testid') })
    }
    flow.push({ rect, cuts })
  }
  const html = document.documentElement
  return { results, flow, ignore: rects('ignore'), anchoredMoved, anchoredUnchecked: [...document.querySelectorAll('[data-compare="anchored"]')].filter(el => !anchoredChecked.has(el)).map(el => `${el.getAttribute('data-testid') || el.tagName.toLowerCase()}[data-anchor="${el.getAttribute('data-anchor')}"]`),
    stateError: html.dataset.stateError || null, blocked: (window.__tinctStates && window.__tinctStates.blocked) || [] }
}

/**
 * Runs in the built page (--audit). The pass test of COMPARE.md § 9. A problem is one of:
 *   - an element with a test id (data-testid="nr-…") is clipped by its container or by the window;
 *   - two text boxes in the same container intersect.
 * A card or a panel lying over the page is not a problem. Book text (data-compare="flow") is not examined.
 */
function pageAudit() {
  const problems = []
  const W = window.innerWidth, H = window.innerHeight
  const visible = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0 }
  const label = el => `${el.getAttribute('data-testid')}${el.dataset.panel ? `[${el.dataset.panel}]` : ''}${el.dataset.kind ? `[${el.dataset.kind}]` : ''}${el.dataset.row ? `[${el.dataset.row}]` : ''}`
  const named = [...document.querySelectorAll('[data-testid^="nr-"]')].filter(visible)
  const inFlow = el => Boolean(el.closest('[data-compare="flow"]'))
  const hides = v => v === 'hidden' || v === 'clip'
  const scrolls = v => v === 'auto' || v === 'scroll'
  const hasOwnText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
  const pageScrolls = document.documentElement.scrollHeight > H + 1
  const isFixed = el => { for (let p = el; p && p !== document.documentElement; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true; return false }
  for (const el of named) {
    if (inFlow(el) || el.closest('[data-audit="clip-ok"]')) continue
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    // 1. Clipped by itself: its own text does not fit its box.
    if (hasOwnText(el)) {
      if (hides(cs.overflowX) && el.scrollWidth - el.clientWidth > 1) problems.push(`${label(el)}: text clipped sideways (${el.scrollWidth}px in ${el.clientWidth}px)`)
      if (hides(cs.overflowY) && el.scrollHeight - el.clientHeight > 1) problems.push(`${label(el)}: text clipped below (${el.scrollHeight}px in ${el.clientHeight}px)`)
    }
    // 2. Clipped by a container that hides overflow. A container that scrolls does not clip: the rest is reached by scrolling.
    let held = pageScrolls && !isFixed(el), cut = false
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const ps = getComputedStyle(p)
      if (scrolls(ps.overflowX) || scrolls(ps.overflowY)) { held = true; break }
      if (!hides(ps.overflowX) && !hides(ps.overflowY)) continue
      const pr = p.getBoundingClientRect()
      const cutX = hides(ps.overflowX) && (r.left < pr.left - 1 || r.right > pr.right + 1)
      const cutY = hides(ps.overflowY) && (r.top < pr.top - 1 || r.bottom > pr.bottom + 1)
      if (cutX || cutY) { problems.push(`${label(el)}: clipped by its container ${p.getAttribute('data-testid') || p.tagName.toLowerCase()}`); cut = true; break }
    }
    // 3. Clipped by the window.
    if (!cut && !held && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) problems.push(`${label(el)}: clipped by the window (${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)} in ${W}×${H})`)
  }
  // 4. Two text boxes in the same container intersect. The container is the nearest ancestor with a test id.
  const groups = new Map()
  for (const el of named) {
    if (inFlow(el) || !hasOwnText(el) || el.dataset.audit === 'over-ok') continue
    const box = el.parentElement && el.parentElement.closest('[data-testid^="nr-"]')
    if (!groups.has(box)) groups.set(box, [])
    groups.get(box).push(el)
  }
  for (const list of groups.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]
    if (a.contains(b) || b.contains(a)) continue
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
    const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top)
    if (w > 1 && h > 1) problems.push(`${label(a)} and ${label(b)}: text boxes intersect by ${Math.round(w)}×${Math.round(h)}px`)
  }
  // 5. The page itself must not scroll sideways.
  if (document.documentElement.scrollWidth > W + 1) problems.push(`the page is ${document.documentElement.scrollWidth}px wide in a ${W}px window`)
  return { problems, named: named.length }
}

/** Runs in a blank page. Two PNG data URLs in, numbers and a diff PNG out. Rectangles are in device pixels. */
async function pageDiff({ design, built, flow, masked, anchored, T, scale, lossless }) {
  const load = src => new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('image failed to decode')); i.src = src })
  const [a, b] = await Promise.all([load(design), load(built)])
  const W = a.naturalWidth, H = a.naturalHeight
  const sizeMismatch = b.naturalWidth !== W || b.naturalHeight !== H
  const data = img => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H); return x.getImageData(0, 0, W, H).data }
  const A = data(a), B = data(b)
  // 0 = strict area, 1 = flow (book text may reflow), 2 = masked out (ignored or accepted), 3 = a line-anchored part that moved
  const zone = new Uint8Array(W * H)
  const paint = (rects, value) => { for (const [x, y, w, h] of rects) { const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h)); for (let yy = y0; yy < y1; yy++) zone.fill(value, yy * W + x0, yy * W + x1) } }
  // A book-text region is zone 1 except where a part lies over it (its cuts): those pixels are judged like the rest
  // of the screen. A region inside such a part (a passage quoted in a card) is painted by its own entry.
  const inside = (cuts, x, y) => { for (const [cx, cy, cw, ch] of cuts) if (x >= cx && x < cx + cw && y >= cy && y < cy + ch) return true; return false }
  // Pixels of a part that lies over book text (inside a cut): counted on their own as well, so a panel, card or ribbon
  // over the text is judged even when the picture measures only report (--pictures-report-only).
  const overCut = new Uint8Array(W * H)
  for (const f of flow) {
    const [x, y, w, h] = f.rect
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h))
    // A cut is rounded outwards, so a pixel half under a part is judged.
    const cuts = (f.cuts || []).map(([cx, cy, cw, ch]) => [Math.floor(cx), Math.floor(cy), Math.ceil(cx + cw) - Math.floor(cx), Math.ceil(cy + ch) - Math.floor(cy)])
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) if (!cuts.length || !inside(cuts, xx, yy)) zone[yy * W + xx] = 1; else overCut[yy * W + xx] = 1
  }
  paint(anchored || [], 3); paint(masked, 2)
  const maxDelta = 35215 * T.pixelDelta * T.pixelDelta
  const delta = (i, j) => {
    const r1 = A[i], g1 = A[i + 1], b1 = A[i + 2], r2 = B[j], g2 = B[j + 1], b2 = B[j + 2]
    const y = (r1 - r2) * 0.29889531 + (g1 - g2) * 0.58662247 + (b1 - b2) * 0.11448223
    const ii = (r1 - r2) * 0.59597799 - (g1 - g2) * 0.2741761 - (b1 - b2) * 0.32180189
    const q = (r1 - r2) * 0.21147017 - (g1 - g2) * 0.52261711 + (b1 - b2) * 0.31114694
    return 0.5053 * y * y + 0.299 * ii * ii + 0.1957 * q * q
  }
  const N = Math.round(T.neighbour * scale) // CSS px → device px
  const differs = (x, y) => {
    const i = (y * W + x) * 4
    if (delta(i, i) <= maxDelta) return false
    if (!N) return true
    // Anti-aliasing and sub-pixel placement: forgiven when either image holds the other's colour next door.
    let fwd = false, back = false
    for (let dy = -N; dy <= N && !(fwd && back); dy++) for (let dx = -N; dx <= N; dx++) {
      const xx = x + dx, yy = y + dy
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue
      const j = (yy * W + xx) * 4
      if (!fwd && delta(i, j) <= maxDelta) fwd = true
      if (!back && delta(j, i) <= maxDelta) back = true
    }
    return !(fwd && back)
  }
  const out = document.createElement('canvas'); out.width = W; out.height = H
  const ctx = out.getContext('2d')
  const img = ctx.createImageData(W, H), D = img.data
  let strictTotal = 0, strictDiff = 0, overTextDiff = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x, i = p * 4, z = zone[p]
    // Backdrop: the built screen, washed out, so the marks read.
    const grey = (B[i] * 0.3 + B[i + 1] * 0.59 + B[i + 2] * 0.11)
    D[i] = D[i + 1] = D[i + 2] = 255 - (255 - grey) * 0.28; D[i + 3] = 255
    if (z >= 2) { D[i] *= 0.82; D[i + 1] *= 0.82; D[i + 2] *= 0.82; continue }
    const bad = differs(x, y)
    if (z === 0) { strictTotal++; if (bad) { strictDiff++; if (overCut[p]) overTextDiff++; D[i] = 214; D[i + 1] = 28; D[i + 2] = 132 } }
    else if (bad) { D[i] = 120; D[i + 1] = 150; D[i + 2] = 235 } // reflowed text: shown, not counted
  }
  // Coarse cells over the strict area. Like the pixel test it forgives a shift of T.neighbour px: a design cell
  // passes when the built image matches its mean colour at any offset within that distance.
  const cell = Math.max(2, Math.round(T.cellCssPx * scale))
  const cols = Math.ceil(W / cell), rowsN = Math.ceil(H / cell)
  const grid = new Uint8Array(cols * rowsN) // 0 not judged, 1 ok, 2 differs
  const meanAt = (S, x0, y0, x1, y1, dx, dy) => {
    let n = 0, r = 0, g = 0, bl = 0
    for (let y = y0; y < y1; y++) { const yy = Math.min(H - 1, Math.max(0, y + dy)); for (let x = x0; x < x1; x++) { const xx = Math.min(W - 1, Math.max(0, x + dx)); const i = (yy * W + xx) * 4; n++; r += S[i]; g += S[i + 1]; bl += S[i + 2] } }
    return [r / n, g / n, bl / n]
  }
  let cells = 0, cellsBad = 0, overTextCellsBad = 0
  const badCells = []
  const cellOver = new Uint8Array(cols * rowsN) // a judged cell with a pixel on a part that lies over book text
  for (let gy = 0; gy < rowsN; gy++) for (let gx = 0; gx < cols; gx++) {
    const cx = gx * cell, cy = gy * cell, x1 = Math.min(W, cx + cell), y1 = Math.min(H, cy + cell)
    let skip = false
    for (let y = cy; y < y1 && !skip; y++) for (let x = cx; x < x1; x++) if (zone[y * W + x] !== 0) { skip = true; break }
    if (skip) continue
    cells++
    for (let y = cy; y < y1 && !cellOver[gy * cols + gx]; y++) for (let x = cx; x < x1; x++) if (overCut[y * W + x]) { cellOver[gy * cols + gx] = 1; break }
    const ma = meanAt(A, cx, cy, x1, y1, 0, 0)
    let best = Infinity
    for (let dy = -N; dy <= N && best > T.cellDelta; dy++) for (let dx = -N; dx <= N; dx++) {
      const mb = meanAt(B, cx, cy, x1, y1, dx, dy)
      best = Math.min(best, Math.max(Math.abs(ma[0] - mb[0]), Math.abs(ma[1] - mb[1]), Math.abs(ma[2] - mb[2])))
      if (best <= T.cellDelta) break
    }
    if (best > T.cellDelta) { grid[gy * cols + gx] = 2; cellsBad++; if (cellOver[gy * cols + gx]) overTextCellsBad++; if (badCells.length < 4000) badCells.push([cx, cy, x1 - cx, y1 - cy]) } else grid[gy * cols + gx] = 1
  }
  // The largest patch of touching differing cells: one wrong element is caught even when the page-wide share is tiny.
  let largestCluster = 0
  const seen = new Uint8Array(cols * rowsN)
  for (let start = 0; start < grid.length; start++) {
    if (grid[start] !== 2 || seen[start]) continue
    let size = 0; const stack = [start]; seen[start] = 1
    while (stack.length) {
      const at = stack.pop(); size++
      const gx = at % cols, gy = (at - gx) / cols
      for (const [nx, ny] of [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]]) {
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rowsN) continue
        const to = ny * cols + nx
        if (grid[to] === 2 && !seen[to]) { seen[to] = 1; stack.push(to) }
      }
    }
    if (size > largestCluster) largestCluster = size
  }
  // The same, through the cells on a part that lies over book text only.
  let overTextCluster = 0
  const seenOver = new Uint8Array(cols * rowsN)
  for (let start = 0; start < grid.length; start++) {
    if (grid[start] !== 2 || !cellOver[start] || seenOver[start]) continue
    let size = 0; const stack = [start]; seenOver[start] = 1
    while (stack.length) {
      const at = stack.pop(); size++
      const gx = at % cols, gy = (at - gx) / cols
      for (const [nx, ny] of [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]]) {
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rowsN) continue
        const to = ny * cols + nx
        if (grid[to] === 2 && cellOver[to] && !seenOver[to]) { seenOver[to] = 1; stack.push(to) }
      }
    }
    if (size > overTextCluster) overTextCluster = size
  }
  // Flow regions: the whole region's mean colour (paper + ink density), never the glyph positions.
  const flowResults = flow.map(({ rect: [x, y, w, h] }) => {
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(W, Math.ceil(x + w)), y1 = Math.min(H, Math.ceil(y + h))
    let n = 0, sa = [0, 0, 0], sb = [0, 0, 0]
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const p = yy * W + xx; if (zone[p] !== 1) continue
      const i = p * 4; n++
      sa[0] += A[i]; sa[1] += A[i + 1]; sa[2] += A[i + 2]; sb[0] += B[i]; sb[1] += B[i + 1]; sb[2] += B[i + 2]
    }
    const d = n ? Math.max(Math.abs(sa[0] - sb[0]), Math.abs(sa[1] - sb[1]), Math.abs(sa[2] - sb[2])) / n : 0
    return { rect: [x0, y0, x1 - x0, y1 - y0], meanDelta: Math.round(d * 100) / 100, ok: d <= T.flowMeanDelta }
  })
  ctx.putImageData(img, 0, 0)
  ctx.lineWidth = Math.max(1, scale)
  ctx.strokeStyle = 'rgba(232,130,12,.9)'; for (const [x, y, w, h] of badCells) ctx.strokeRect(x + .5, y + .5, w - 1, h - 1)
  ctx.setLineDash([6 * scale, 4 * scale])
  flowResults.forEach(f => { ctx.strokeStyle = f.ok ? 'rgba(40,90,220,.9)' : 'rgba(214,28,60,1)'; ctx.strokeRect(f.rect[0] + 1, f.rect[1] + 1, f.rect[2] - 2, f.rect[3] - 2) })
  ctx.strokeStyle = 'rgba(90,90,90,.9)'; for (const [x, y, w, h] of masked) ctx.strokeRect(x + 1, y + 1, w - 2, h - 2)
  // A part that lies over book text: judged to the pixel. Drawn with short purple dashes.
  ctx.setLineDash([2 * scale, 3 * scale]); ctx.strokeStyle = 'rgba(128,40,160,.95)'
  let overPx = 0
  for (const f of flow) for (const [x, y, w, h] of (f.cuts || [])) { ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); overPx += Math.max(0, w) * Math.max(0, h) }
  ctx.setLineDash([6 * scale, 4 * scale])
  let maskedPx = 0, flowPx = 0, anchoredPx = 0; for (let p = 0; p < zone.length; p++) { if (zone[p] === 2) maskedPx++; else if (zone[p] === 1) flowPx++; else if (zone[p] === 3) anchoredPx++ }
  ctx.strokeStyle = 'rgba(20,130,110,.95)'; for (const [x, y, w, h] of (anchored || [])) ctx.strokeRect(x + 1, y + 1, w - 2, h - 2)
  return {
    width: W, height: H, sizeMismatch, builtSize: [b.naturalWidth, b.naturalHeight],
    strictPct: strictTotal ? (strictDiff / strictTotal) * 100 : 0, strictDiff, strictTotal,
    overText: { strictPct: strictTotal ? (overTextDiff / strictTotal) * 100 : 0, coarsePct: cells ? (overTextCellsBad / cells) * 100 : 0, largestCluster: overTextCluster },
    coarsePct: cells ? (cellsBad / cells) * 100 : 0, cellsBad, cells, largestCluster,
    flow: flowResults, maskedPct: (maskedPx / (W * H)) * 100, flowPct: (flowPx / (W * H)) * 100, anchoredPct: (anchoredPx / (W * H)) * 100,
    overTextPct: Math.min(100, (overPx / (W * H)) * 100),
    diffImg: out.toDataURL(lossless ? 'image/png' : 'image/webp', 0.85).split(',')[1],
    builtImg: lossless ? null : (() => { const c = document.createElement('canvas'); c.width = b.naturalWidth; c.height = b.naturalHeight; c.getContext('2d').drawImage(b, 0, 0); return c.toDataURL('image/webp', 0.92).split(',')[1] })(),
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Steps: what a person does after the state page is ready (STATE-PAGE.md § 5). Real input, so hover and focus count.
// ---------------------------------------------------------------------------------------------------------------
async function runSteps(page, steps, timeout, vp) {
  for (const [i, step] of steps.entries()) {
    const where = `step ${i + 1} (${step.do}${step.target ? ' ' + step.target : ''})`
    const target = step.target ? page.locator(step.target).nth(step.index || 0) : null
    const need = () => { if (!target) throw new Error(`${where}: needs "target"`); return target }
    try {
      if (step.do === 'click') await need().click({ timeout })
      else if (step.do === 'hover') await need().hover({ timeout })
      else if (step.do === 'focus') await need().focus({ timeout })
      else if (step.do === 'type') await need().pressSequentially(String(step.text ?? ''), { timeout })
      else if (step.do === 'key') await page.keyboard.press(String(step.key))
      else if (step.do === 'scroll') await scrollTo(page, step, vp)
      else if (step.do === 'wait') { if (step.for) await page.waitForSelector(step.for, { state: step.gone ? 'hidden' : 'visible', timeout }); else await page.waitForTimeout(Math.min(5000, step.ms || 0)) }
      else if (step.do === 'select') {
        // Characters [from, to) of the target's text. Dragged with the mouse; "via":"range" sets the selection directly
        // (for touch layouts, where a drag scrolls).
        const ends = await need().evaluate((el, { from, to, direct }) => {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
          const at = offset => { let left = offset, node; walker.currentNode = el; while ((node = walker.nextNode())) { if (left <= node.length) return [node, left]; left -= node.length } return null }
          const a = at(from), b = at(to)
          if (!a || !b) return null
          const range = document.createRange(); range.setStart(a[0], a[1]); range.setEnd(b[0], b[1])
          if (direct) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range); document.dispatchEvent(new Event('selectionchange')); el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return 'done' }
          const rects = [...range.getClientRects()].filter(r => r.width > 0)
          if (!rects.length) return null
          const first = rects[0], last = rects[rects.length - 1]
          return [first.left + 1, first.top + first.height / 2, last.right - 1, last.top + last.height / 2]
        }, { from: step.from || 0, to: step.to || 0, direct: step.via === 'range' })
        if (!ends) throw new Error(`${where}: no text at ${step.from}–${step.to}`)
        if (ends !== 'done') { await page.mouse.move(ends[0], ends[1]); await page.mouse.down(); await page.mouse.move((ends[0] + ends[2]) / 2, ends[3], { steps: 4 }); await page.mouse.move(ends[2], ends[3], { steps: 4 }); await page.mouse.up() }
      } else throw new Error(`${where}: unknown step`)
    } catch (error) {
      throw new Error(String(error.message || error).startsWith('step ') ? error.message : `${where}: ${String(error.message || error).split('\n')[0]}`)
    }
  }
  // Let the result settle: two frames, then fonts.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await page.evaluate(() => (document.fonts && document.fonts.ready) || null)
}

/**
 * state.place.front: "last" (STATE-PAGE.md § 3 and § 5, row 1): the last spread of the title-and-introduction pages,
 * the one that has the head of chapter 1 on it. How many pages come before it depends on the build, so no count of
 * key presses names it. ArrowRight is pressed until a chapter head is visible in the window. Each turn is let finish
 * before the next press: two animation frames, then every finite animation is fast-forwarded. Real key presses, so
 * the reader's own page turn runs. Returns the number of presses.
 */
const FRONT_MAX_PRESSES = 60
async function turnToChapterHead(page) {
  const seen = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="nr-chapter-head"]')].some(el => {
    // Visible in the window: it has a box, nothing hides it, and what its containers and the window leave of it is not empty.
    const own = getComputedStyle(el)
    if (own.display === 'none' || own.visibility === 'hidden') return false
    const r = el.getBoundingClientRect()
    let left = Math.max(r.left, 0), top = Math.max(r.top, 0), right = Math.min(r.right, innerWidth), bottom = Math.min(r.bottom, innerHeight)
    for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
      const cs = getComputedStyle(p)
      if (cs.display === 'none' || Number(cs.opacity) === 0) return false
      if (p !== el && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
        const c = p.getBoundingClientRect()
        if (cs.overflowX !== 'visible') { left = Math.max(left, c.left); right = Math.min(right, c.right) }
        if (cs.overflowY !== 'visible') { top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom) }
      }
    }
    return right - left >= 1 && bottom - top >= 1
  }))
  const finishTurn = () => page.evaluate(async () => {
    const twoFrames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await twoFrames()
    for (const a of document.getAnimations()) {
      const end = a.effect ? a.effect.getComputedTiming().endTime : 0
      if (Number.isFinite(Number(end))) { try { a.finish() } catch { /* an animation that cannot be finished is left running */ } }
    }
    await twoFrames()
  })
  for (let presses = 0; ; presses++) {
    if (await seen()) return presses
    if (presses >= FRONT_MAX_PRESSES) throw new Error('place.front: the head of chapter 1 never came')
    await page.keyboard.press('ArrowRight')
    await finishTurn()
  }
}

/**
 * state.scroll (STATE-PAGE.md § 3) and the step "scroll" (§ 5): turns the mouse wheel over the book text until the
 * top of paragraph n stands `top` px below the top of the window. Real input, so the reader's own scroll handling runs.
 */
async function scrollTo(page, scroll, vp) {
  const selector = `[data-testid="nr-paragraph"][data-paragraph="${Number(scroll.paragraph) || 0}"]` + (scroll.chapter ? `[data-chapter="${scroll.chapter}"]` : '')
  const want = Number(scroll.top) || 0
  const text = page.locator('[data-testid="nr-text"]').first()
  const box = await text.boundingBox().catch(() => null)
  await page.mouse.move(box ? Math.min(vp.width - 4, Math.max(4, box.x + box.width / 2)) : vp.width / 2, vp.height / 2)
  let last = null
  for (let i = 0; i < 60; i++) {
    const top = await page.evaluate(sel => { const el = document.querySelector(sel); return el ? el.getBoundingClientRect().top : null }, selector)
    if (top === null) throw new Error(`scroll: no ${selector}`)
    if (Math.abs(top - want) <= 0.5) {
      // Neighbouring chapters can finish layout after the wheel event.
      // Keep using real wheel input until the target stays put at rest,
      // before a panel takes focus and prevents any further scrolling.
      const settled = await page.evaluate(async ({ selector, want }) => {
        const node = document.querySelector(selector)
        let host = node?.parentElement
        while (host && host.scrollHeight <= host.clientHeight) host = host.parentElement
        const height = host?.scrollHeight
        const start = performance.now()
        do {
          await new Promise(resolve => requestAnimationFrame(resolve))
          if (!node?.isConnected || Math.abs(node.getBoundingClientRect().top - want) > 0.5 ||
              height !== host?.scrollHeight) return false
        } while (performance.now() - start < 180)
        return true
      }, { selector, want })
      if (settled) return
      last = null
      continue
    }
    if (last !== null && Math.abs(top - last) < 0.01 && i > 3) throw new Error(`scroll: the page stops with paragraph ${scroll.paragraph} at ${Math.round(top)}px, wanted ${want}px`)
    last = top
    await page.mouse.wheel(0, top - want)
    await page.waitForTimeout(120)
  }
  throw new Error(`scroll: paragraph ${scroll.paragraph} did not settle at ${want}px`)
}

/**
 * state.header (STATE-PAGE.md § 3; spec/MOTION.md M-09). "quiet": the pointer rests in the middle of the window until
 * the header reports data-quiet="true". "lit" (the default): if the header is quiet, the pointer goes to the top-left
 * corner of the window, which brings it back. Not done after a hover step: the pointer must stay where the step put it.
 */
async function settleHeader(page, fstate, vp, timeout) {
  const header = page.locator('[data-testid="nr-header"]').first()
  if (!(await header.count())) return null
  const quiet = () => header.evaluate(el => el.getAttribute('data-quiet') === 'true').catch(() => false)
  const steps = Array.isArray(fstate.steps) ? fstate.steps : []
  const hovering = steps.length && steps[steps.length - 1].do === 'hover'
  if (fstate.header === 'quiet') {
    if (!hovering && !(await quiet())) await page.mouse.move(vp.width / 2, vp.height / 2)
    try { await page.waitForSelector('[data-testid="nr-header"][data-quiet="true"]', { state: 'attached', timeout }) } catch { return 'the fixture says the header is quiet; it stayed lit' }
    return null
  }
  if (!(await quiet()) || hovering) return null
  await page.mouse.move(2, 2)
  try { await page.waitForFunction(() => { const el = document.querySelector('[data-testid="nr-header"]'); return el && el.getAttribute('data-quiet') !== 'true' }, null, { timeout }) } catch { return 'the fixture says the header is lit; it stayed quiet with the pointer at the top of the window' }
  // Scroll mode eases the bar back in with a CSS transition (leather book step 5): the picture is the bar at rest, once
  // its transitions have ended, not the frame data-quiet changes in.
  await page.waitForFunction(() => { const el = document.querySelector('[data-testid="nr-header"]'); return !el || !el.getAnimations({ subtree: true }).some(a => a.playState === 'running') }, null, { timeout }).catch(() => {})
  return null
}

/** state.open (STATE-PAGE.md § 3): what must be open when the picture is taken. */
function openSelector(open) {
  if (!open || typeof open !== 'object') return null
  if (open.panel) return `[data-testid="nr-panel"][data-panel="${open.panel}"]`
  if (open.card) return `[data-testid="nr-card"][data-kind="${open.card}"]`
  if (open.talk) return '[data-testid="nr-talk"]'
  if (open.chat) return '[data-testid="nr-chat"]'
  return null
}

// ---------------------------------------------------------------------------------------------------------------
// One frame
// ---------------------------------------------------------------------------------------------------------------
async function runFrame(ctx, frame) {
  const { args, browser, states, tokens, thresholds, diffPage } = ctx
  const state = states[frame.id]
  const fixture = state && (state.fixture || state)
  const vp = viewportFor(frame, state)
  const kind = compareKind(frame, state)
  const result = { id: frame.id, name: frame.name, section: frame.section, sectionNo: frame.section_no, sectionTitle: frame.section_title,
    row: frame.row, caption: frame.caption, slice: sliceFor(frame, state), judgedIn: judgedIn(frame, state), ownerSample: Boolean(state && state.owner_sample),
    fixtureChanged: (ctx.changed && ctx.changed[frame.id]) || null, flowAreaPct: null, acceptedAreaPct: null, anchoredAreaPct: null, anchored: 0,
    overText: [], overTextAreaPct: null,
    viewport: `${vp.width}×${vp.height}@${vp.scale}`, kind,
    source: '', designPng: '', builtPng: '', diffPng: '', verdict: 'fail', reasons: [], assertions: [], accepted: [], errata: (ctx.errata && ctx.errata[frame.id]) || [], metrics: null, ms: 0 }
  const started = Date.now()
  const designFile = args.design ? path.join(args.design, `${frame.id}.png`) : frame.png ? path.join(PKG, frame.png) : ''
  result.designPng = designFile
  if (!args.snapshot && !args.audit && !args.boot && !(designFile && fs.existsSync(designFile))) { result.reasons.push(`design image missing: ${designFile || 'this frame list has no pictures; pass --design <baseline dir>'}`); return result }
  if (!args.base && !designFile) { result.reasons.push('this frame list needs --base: there is no picture or reference page to open'); return result }

  // Where to render
  let url, html = null
  if (args.base) { url = frameUrl(args.base, frame.id); if (ctx.query) url += (url.includes('?') ? '&' : '?') + ctx.query; result.source = url }
  else {
    const ref = referenceFile(args.reference, frame.id)
    if (ref) { url = pathToFileURL(ref).href; result.source = `reference/${path.basename(ref)}` }
    else { html = stubHtml(designFile, vp, ctx.stubStyle || '', ctx.stubHtml || ''); result.source = 'stub (the design image itself)' }
  }

  let assertions = null
  try { assertions = loadAssertions(args.assertions, frame.id) } catch (error) { result.reasons.push(error.message) }
  const theme = fixture && fixture.theme
  const fstate = (fixture && fixture.state) || {}
  const checks = assertions ? resolveChecks(assertions.checks, tokens, theme, Boolean(fstate.eink)) : []
  if (assertions && assertions.skeleton) result.reasons.push(`${assertions.file} is still a skeleton: complete it and delete "skeleton" (COMPARE.md § 6)`)
  if (fstate.pagination && checks.some(c => c.pattern !== undefined)) result.reasons.push('a "pattern" check is not allowed here: the fixture pins the printed numbers (state.pagination), so assert the exact text')

  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.scale,
    serviceWorkers: 'block', hasTouch: /phone|tablet/.test(String((fixture && fixture.layout) || frame.device_guess || '')), locale: 'en-US', timezoneId: 'UTC',
    colorScheme: fstate.colorScheme === 'dark' ? 'dark' : 'light', reducedMotion: fstate.reducedMotion ? 'reduce' : 'no-preference' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 300)))
  try {
    if (args.base && !args.allowNetwork) {
      // Second fence (the state harness is the first): nothing leaves for another host. No AI, audio or account call.
      const host = new URL(args.base.replace(/\{id\}/g, 'x')).host
      await page.route('**/*', route => {
        const u = new URL(route.request().url())
        if (u.protocol === 'data:' || u.protocol === 'blob:' || u.host === host) return route.continue()
        errors.push(`blocked request to ${u.host}${u.pathname}`.slice(0, 200))
        return route.abort()
      })
    }
    if (html !== null) await page.setContent(html, { waitUntil: 'load' })
    else await page.goto(url, { waitUntil: 'load', timeout: args.timeout })
    if (args.base) {
      await page.waitForFunction(() => document.documentElement.dataset.stateReady === 'true' || document.documentElement.dataset.stateError, null, { timeout: args.timeout })
      const failedState = await page.evaluate(() => document.documentElement.dataset.stateError || null)
      const act = !failedState && !args.boot, stepTimeout = Math.min(args.timeout, 10000)
      // Order (STATE-PAGE.md § 5): state.place.front, state.scroll, the steps, the Talk buttons, the header, then what must be open.
      if (act && fstate.place && fstate.place.front !== undefined) {
        if (fstate.place.front !== 'last') throw new Error(`place.front: "${fstate.place.front}" is not known; the only value is "last"`)
        result.frontPresses = await turnToChapterHead(page)
      }
      if (act && fstate.scroll) await scrollTo(page, fstate.scroll, vp)
      // A step can send the reader back to setting its pages (F036: "f" for full screen makes the spread a new size; the
      // reader hides the text and reports data-reader-ready="false" until the pages are set again, 0.4 s here and
      // seconds on a loaded runner). The state page was ready before the steps (STATE-PAGE.md § 5), so the picture
      // waits until the reader says so again: two frames later it was read with both text regions "not visible"
      // (CI, 17 Dec 2026, F036 in S4, 2 assertions, on several branches).
      const hasSteps = act && Array.isArray(fstate.steps) && fstate.steps.length > 0
      const readerSet = () => page.evaluate(() => { const root = document.querySelector('[data-testid="lab-root"]'); return root ? root.getAttribute('data-reader-ready') : null })
      const wasSet = hasSteps ? await readerSet() : null
      if (hasSteps) await runSteps(page, fstate.steps, stepTimeout, vp)
      if (wasSet === 'true') {
        const { until } = await import(WAITS)
        await until('the reader to report ready again after the steps (data-reader-ready="true")', readerSet, ready => ready !== 'false', { timeout: args.timeout })
      }
      // state.talk.muted / .minimised (STATE-PAGE.md § 3) are reached with real clicks, after the fixture's own steps.
      const talkSteps = [fstate.talk && fstate.talk.muted && 'nr-talk-mute', fstate.talk && fstate.talk.minimised && 'nr-talk-minimise'].filter(Boolean)
      if (act && talkSteps.length) await runSteps(page, talkSteps.map(id => ({ do: 'click', target: `[data-testid="${id}"]` })), stepTimeout, vp)
      if (act && !/^(phone|phone-sideways|library|board)$/.test(String(fixture && fixture.layout))) {
        const headerProblem = await settleHeader(page, fstate, vp, 6000)
        if (headerProblem) result.reasons.push(headerProblem)
      }
      // A real wheel movement also wakes the progress readout. A still frame
      // must reach rest, even when the header settles before the readout.
      if (act && fstate.scroll && !fstate.motion && !args.boot) {
        await page.waitForFunction(() => {
          const progress = document.querySelector('[data-testid="nr-scroll-progress"]')
          return !progress || (!progress.closest('[data-nr-scrolling]') && getComputedStyle(progress).opacity === '0')
        }, undefined, { timeout: 4000 })
      }
      const mustBeOpen = act ? openSelector(fstate.open) : null
      if (mustBeOpen && !(await page.locator(mustBeOpen).first().isVisible().catch(() => false))) result.reasons.push(`the fixture says ${JSON.stringify(fstate.open)} is open; ${mustBeOpen} is not visible`)
      if (args.boot) {
        const booted = await page.evaluate(() => ({ error: document.documentElement.dataset.stateError || null, blocked: (window.__tinctStates && window.__tinctStates.blocked) || [] }))
        if (booted.error) result.reasons.push(`state page error: ${booted.error}`)
        if (booted.blocked.length) result.reasons.push(`state harness blocked ${booted.blocked.length} request(s): ${booted.blocked.slice(0, 3).join(', ')}`)
        if (errors.length) result.reasons.push(`page errors: ${errors.slice(0, 2).join(' | ')}`)
        result.verdict = result.reasons.length ? 'fail' : 'pass'
        return result
      }
    } else {
      // Reference pages: wait for their own ready promise if they have one, then fonts and images.
      await page.evaluate(async () => {
        const ready = window.__ready || window.__r7Ready || window.__kitReady
        if (ready && typeof ready.then === 'function') await ready
        if (document.fonts && document.fonts.ready) await document.fonts.ready
        await Promise.all([...document.images].map(i => i.decode ? i.decode().catch(() => {}) : null))
      })
      await page.waitForTimeout(150)
    }
    // A still from the middle of a motion (STATE-PAGE.md § 3 "motion"): every animation running on or inside an
    // element marked data-motion="<id>" is paused at that share of its length.
    let frozen = null
    if (args.base && !args.boot && fstate.motion && fstate.motion.id) {
      frozen = await page.evaluate(({ id, progress }) => {
        const list = document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest(`[data-motion="${id}"]`))
        for (const a of list) { const end = a.effect.getComputedTiming().endTime; a.pause(); a.currentTime = Math.max(0, Math.min(1, progress)) * (Number.isFinite(end) ? end : 0) }
        return list.length
      }, { id: String(fstate.motion.id), progress: Number(fstate.motion.progress) || 0 })
      if (!frozen) result.reasons.push(`motion ${fstate.motion.id}: no running animation inside [data-motion="${fstate.motion.id}"]`)
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    }
    // STATE-PAGE.md § 5: every finite animation is brought to its end before the assertions are read, so a part a
    // step has just opened (a card, a sheet, the ribbon) is measured where it comes to rest. Not when a motion is frozen.
    if (!frozen) {
      await page.evaluate(async () => {
        const twoFrames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        await twoFrames()
        for (const a of document.getAnimations()) {
          const end = a.effect ? a.effect.getComputedTiming().endTime : 0
          if (Number.isFinite(Number(end))) { try { a.finish() } catch { /* an animation that cannot be finished is left running */ } }
        }
        await twoFrames()
      })
    }
    const inspected = await page.evaluate(pageInspect, { checks, tol: thresholds, over: ctx.overIds || [] })
    if (inspected.stateError) result.reasons.push(`state page error: ${inspected.stateError}`)
    if (inspected.blocked.length) result.reasons.push(`state harness blocked ${inspected.blocked.length} request(s): ${inspected.blocked.slice(0, 3).join(', ')}`)
    result.assertions = inspected.results
    const shot = await page.screenshot({ type: 'png', animations: frozen ? 'allow' : 'disabled', caret: 'hide', scale: 'device',
      clip: vp.clip ? { x: vp.clip.x, y: vp.clip.y, width: vp.clip.width, height: vp.clip.height } : undefined })
    if (args.audit) {
      const audit = await page.evaluate(pageAudit)
      const imgDir = path.join(args.out, 'img'); fs.mkdirSync(imgDir, { recursive: true })
      result.builtPng = path.join(imgDir, `${frame.id}-built.jpg`)
      fs.writeFileSync(result.builtPng, await page.screenshot({ type: 'jpeg', quality: 80, animations: 'disabled', caret: 'hide' }))
      result.assertions = audit.problems.map(message => ({ name: 'audit', ok: false, message }))
      if (!audit.named && kind !== 'manual') result.reasons.push('no element with a data-testid starting "nr-": is the switch on?')
      if (audit.problems.length) result.reasons.push(`${audit.problems.length} layout problem(s)`)
      if (errors.length) result.reasons.push(`page errors: ${errors.slice(0, 2).join(' | ')}`)
      result.verdict = kind === 'manual' ? 'manual' : result.reasons.length ? 'fail' : 'pass'
      return result
    }
    if (args.snapshot) {
      fs.mkdirSync(args.snapshot, { recursive: true })
      fs.writeFileSync(path.join(args.snapshot, `${frame.id}.png`), shot)
      result.verdict = 'saved'; result.builtPng = path.join(args.snapshot, `${frame.id}.png`)
      return result
    }
    const imgDir = path.join(args.out, 'img'); fs.mkdirSync(imgDir, { recursive: true })

    // Rectangles to device pixels. Accepted differences come from the assertion file, each with a reason.
    const s = vp.scale, off = vp.clip ? [vp.clip.x, vp.clip.y] : [0, 0]
    const px = r => [(r[0] - off[0]) * s, (r[1] - off[1]) * s, r[2] * s, r[3] * s]
    const accept = []
    // An accepted difference is a difference from the design frame. A run against a baseline taken earlier (--design,
    // the old reader of COMPARE.md § 8) accepts nothing: there every pixel is held.
    const sharedAccepts = args.design ? [] : (ctx.sharedAccepts || []).filter(a => (Array.isArray(a.frames) && a.frames.map(x => String(x).toUpperCase()).includes(frame.id)) || (a.layout && fixture && a.layout === fixture.layout))
    for (const a of [...(assertions && !args.design ? assertions.accept : []), ...sharedAccepts]) {
      if (!Array.isArray(a.rect) || a.rect.length !== 4 || typeof a.reason !== 'string' || a.reason.trim().length < 20) { result.reasons.push('an "accept" entry needs rect [x,y,w,h] and a reason of 20+ characters'); continue }
      if (!result.errata.length && !NAMES_A_RULE.test(a.reason)) { result.reasons.push(`accepted difference [${a.rect.join(', ')}] rests on nothing: ${frame.id} has no row in ERRATA.md and the reason names no rule (write "rule 5.8")`); continue }
      accept.push(a); result.accepted.push({ rect: a.rect, reason: a.reason.trim() })
    }
    // The same holds for book text, ignored regions and anchored parts: against a baseline nothing is exempt.
    const baseline = Boolean(args.design)
    const masked = baseline ? [] : [...inspected.ignore.map(px), ...accept.map(a => px(a.rect))]
    // A line-anchored part that moved with its line: neither its place in the picture nor its place on the screen is judged.
    const anchoredRects = baseline ? [] : (inspected.anchoredMoved || []).flatMap(a => [px(a.built), px(a.design)])
    result.anchored = (inspected.anchoredMoved || []).length
    if (args.base && checks.length && (inspected.anchoredUnchecked || []).length) result.reasons.push(`${inspected.anchoredUnchecked.length} part(s) marked data-compare="anchored" have no "anchored" check: ${inspected.anchoredUnchecked.slice(0, 3).join(', ')}`)
    const metrics = await diffPage.evaluate(pageDiff, { design: `data:image/png;base64,${fs.readFileSync(designFile).toString('base64')}`,
      built: `data:image/png;base64,${shot.toString('base64')}`, flow: baseline ? [] : inspected.flow.map(f => ({ rect: px(f.rect), cuts: f.cuts.map(c => px(c.rect)) })), masked, anchored: anchoredRects, T: thresholds, scale: s, lossless: args.png })
    // Parts that lie over book text (COMPARE.md § 5, difference 2): named in the report, judged to the pixel.
    result.overText = baseline ? [] : [...new Set(inspected.flow.flatMap(f => f.cuts.map(c => c.id)))]
    // Report pictures are WebP (a full run is about 55 MB instead of 220 MB); --png keeps them lossless.
    // The comparison itself always runs on the lossless screenshot.
    const ext = args.png ? 'png' : 'webp'
    result.builtPng = path.join(imgDir, `${frame.id}-built.${ext}`)
    fs.writeFileSync(result.builtPng, args.png ? shot : Buffer.from(metrics.builtImg, 'base64'))
    result.diffPng = path.join(imgDir, `${frame.id}-diff.${ext}`)
    fs.writeFileSync(result.diffPng, Buffer.from(metrics.diffImg, 'base64'))
    delete metrics.diffImg; delete metrics.builtImg
    result.metrics = metrics

    // Verdict
    // Areas that are not held to the pixel, each with its cap (COMPARE.md § 5). They are printed for every frame.
    const layout = String((fixture && fixture.layout) || '')
    const flowCap = (thresholds.flowMaxAreaPct && thresholds.flowMaxAreaPct[layout]) ?? thresholds.flowMaxAreaPctOther ?? 100
    result.flowAreaPct = Math.round(metrics.flowPct * 10) / 10
    result.acceptedAreaPct = Math.round(metrics.maskedPct * 10) / 10
    result.anchoredAreaPct = Math.round(metrics.anchoredPct * 10) / 10
    result.overTextAreaPct = Math.round(metrics.overTextPct * 10) / 10
    if (kind === 'pixel') {
      if (metrics.flowPct > flowCap) result.reasons.push(`book-text regions cover ${metrics.flowPct.toFixed(1)}% of the frame (max ${flowCap}% for layout "${layout || 'unknown'}")`)
      if (metrics.maskedPct > thresholds.acceptMaxAreaPct) result.reasons.push(`accepted and ignored regions cover ${metrics.maskedPct.toFixed(1)}% of the frame (max ${thresholds.acceptMaxAreaPct}%)`)
      if (metrics.anchoredPct > thresholds.anchoredMaxAreaPct) result.reasons.push(`line-anchored parts that moved cover ${metrics.anchoredPct.toFixed(1)}% of the frame (max ${thresholds.anchoredMaxAreaPct}%)`)
      if (metrics.sizeMismatch) result.reasons.push(`screenshot is ${metrics.builtSize.join('×')}, design is ${metrics.width}×${metrics.height}: set the fixture viewport`)
      // The picture measures. With --pictures-report-only they are reported, and the frame is judged on the rest.
      const picture = args.picturesReportOnly ? (result.reported = []) : result.reasons
      if (metrics.strictPct > thresholds.strictMaxPct) picture.push(`pixels ${metrics.strictPct.toFixed(2)}% > ${thresholds.strictMaxPct}%`)
      if (metrics.coarsePct > thresholds.coarseMaxPct) picture.push(`blocks ${metrics.coarsePct.toFixed(2)}% > ${thresholds.coarseMaxPct}%`)
      if (metrics.largestCluster > thresholds.clusterMaxCells) picture.push(`one differing patch of ${metrics.largestCluster} blocks > ${thresholds.clusterMaxCells}`)
      // A part that lies over book text (a panel, card or ribbon) is still judged, flag or not (COMPARE.md § 5): the same
      // three measures and limits, counting only the differences on such parts, still fail the frame.
      if (args.picturesReportOnly) {
        const o = metrics.overText, on = `on a part that lies over book text (${result.overText.join(', ')})`
        if (o.strictPct > thresholds.strictMaxPct) result.reasons.push(`pixels ${o.strictPct.toFixed(2)}% > ${thresholds.strictMaxPct}% ${on}`)
        if (o.coarsePct > thresholds.coarseMaxPct) result.reasons.push(`blocks ${o.coarsePct.toFixed(2)}% > ${thresholds.coarseMaxPct}% ${on}`)
        if (o.largestCluster > thresholds.clusterMaxCells) result.reasons.push(`one differing patch of ${o.largestCluster} blocks > ${thresholds.clusterMaxCells} ${on}`)
      }
      if (args.picturesReportOnly && result.reported.length) {
        require('../../../../../app/scripts/lib/reportOnly.cjs').reportOnly(`Compare ${frame.id}: the picture differs from the design`,
          `${result.reported.join('; ')}; pictures: ${[designFile, result.builtPng, result.diffPng].map(file => path.relative(process.cwd(), file)).join(', ')}`)
      }
      metrics.flow.forEach((f, i) => { if (!f.ok) result.reasons.push(`text region ${i + 1} mean colour off by ${f.meanDelta} > ${thresholds.flowMeanDelta}`) })
    }
    const failed = result.assertions.filter(a => !a.ok)
    if (failed.length) result.reasons.push(`${failed.length} assertion(s) failed`)
    if (args.requireAssertions && kind !== 'manual' && !checks.length) result.reasons.push(`no assertions (add ${path.relative(PKG, args.assertions)}/${frame.id}.json)`)
    if (errors.length) result.reasons.push(`page errors: ${errors.slice(0, 2).join(' | ')}`)
    result.verdict = kind === 'manual' ? 'manual' : result.reasons.length ? 'fail' : 'pass'
  } catch (error) {
    result.reasons.push(String(error.message || error).split('\n')[0].slice(0, 300))
    if (errors.length) result.reasons.push(`page errors: ${errors.slice(0, 2).join(' | ')}`)
    try { const imgDir = path.join(args.out, 'img'); fs.mkdirSync(imgDir, { recursive: true }); result.builtPng = path.join(imgDir, `${frame.id}-built.png`); fs.writeFileSync(result.builtPng, await page.screenshot({ type: 'png' })) } catch { result.builtPng = '' }
  } finally {
    result.ms = Date.now() - started
    await context.close().catch(() => {})
  }
  return result
}

// ---------------------------------------------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------------------------------------------
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
function badness(r) {
  const rank = { fail: 3, pass: 1, manual: 0, saved: 0 }[r.verdict] ?? 2
  const m = r.metrics
  return rank * 1000 + (m ? m.strictPct + m.coarsePct + Math.min(100, m.largestCluster) : 500) + r.assertions.filter(a => !a.ok).length * 5
}
function writeReport(args, results, thresholds, mode, extra = {}) {
  const rel = file => file ? path.relative(args.out, file).split(path.sep).join('/') : ''
  const sections = []
  for (const r of results) {
    let s = sections.find(x => x.id === r.section)
    if (!s) sections.push(s = { id: r.section, no: r.sectionNo, title: r.sectionTitle || r.section, rows: [] })
    s.rows.push(r)
  }
  sections.sort((a, b) => (a.no || 0) - (b.no || 0))
  const count = v => results.filter(r => r.verdict === v).length
  const fmt = n => (n === undefined || n === null) ? '–' : n.toFixed(2)
  const pct = n => (n === undefined || n === null) ? '–' : `<b>${n.toFixed(1)}%</b>`
  const changed = extra.changed || []
  const row = r => {
    const m = r.metrics
    const failed = r.assertions.filter(a => !a.ok)
    return `<article class="f v-${r.verdict}" id="${r.id}">
<header><h3><a href="#${r.id}">${r.id}</a> <span>${esc(r.name)}</span></h3><p>${esc(r.row)} · ${esc(r.caption)}</p>
<ul class="m"><li class="badge">${r.verdict}</li><li>${esc(r.kind)}</li><li>${esc(r.viewport)}</li><li>built in ${esc(r.slice || '–')}, judged in ${esc(r.judgedIn || '–')}</li>${r.ownerSample ? '<li>owner sample</li>' : ''}
<li>pixels <b>${m ? fmt(m.strictPct) : '–'}%</b></li><li>blocks <b>${m ? fmt(m.coarsePct) : '–'}%</b></li><li>largest patch <b>${m ? m.largestCluster : '–'}</b></li>
<li>text regions <b>${m ? m.flow.length : 0}</b>, ${pct(r.flowAreaPct)} of the frame</li>${r.overText && r.overText.length ? `<li>over book text, judged to the pixel: ${esc(r.overText.join(', '))}, ${pct(r.overTextAreaPct)}</li>` : ''}<li>accepted or ignored ${pct(r.acceptedAreaPct)}</li><li>anchored parts moved <b>${r.anchored || 0}</b>, ${pct(r.anchoredAreaPct)}</li><li>assertions <b>${r.assertions.length - failed.length}/${r.assertions.length}</b></li></ul>
${r.fixtureChanged ? `<ul class="why"><li>fixture changed since the handover: ${esc(r.fixtureChanged)}</li></ul>` : ''}
${r.reasons.length ? `<ul class="why">${r.reasons.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${r.reported && r.reported.length ? `<ul class="why">${r.reported.map(x => `<li>report only: ${esc(x)}</li>`).join('')}</ul>` : ''}
${failed.length ? `<ul class="why a">${failed.map(a => `<li><b>${esc(a.name)}</b>: ${esc(a.message)}</li>`).join('')}</ul>` : ''}
${r.errata.length ? `<ul class="acc">${r.errata.map(x => `<li>erratum (build the ruling, not the picture): ${esc(x)}</li>`).join('')}</ul>` : ''}
${r.accepted.length ? `<ul class="acc">${r.accepted.map(a => `<li>accepted [${a.rect.join(', ')}]: ${esc(a.reason)}</li>`).join('')}</ul>` : ''}
<p class="src">${esc(r.source)}</p></header>
<div class="tri"><figure><figcaption>design</figcaption><a href="${esc(rel(r.designPng))}"><img loading="lazy" src="${esc(rel(r.designPng))}" alt="design ${r.id}"></a></figure>
<figure><figcaption>built</figcaption>${r.builtPng ? `<a href="${esc(rel(r.builtPng))}"><img loading="lazy" src="${esc(rel(r.builtPng))}" alt="built ${r.id}"></a>` : '<p class="none">no screenshot</p>'}</figure>
<figure><figcaption>diff</figcaption>${r.diffPng ? `<a href="${esc(rel(r.diffPng))}"><img loading="lazy" src="${esc(rel(r.diffPng))}" alt="diff ${r.id}"></a>` : '<p class="none">no diff</p>'}</figure></div>
</article>`
  }
  const html = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Compare report</title>
<style>
/* One column of frames, grouped by board section; each frame is a header plus design | built | diff. */
:root{--bg:#f6f4ee;--card:#fff;--ink:#1a1712;--meta:#6a6256;--line:#ddd8cc;--pass:#2c6e49;--fail:#b3261e;--manual:#7a6a2a;--chip:#eeeae0}
@media (prefers-color-scheme:dark){:root{--bg:#151618;--card:#1e1f22;--ink:#e6e2d8;--meta:#a09a8e;--line:#34363a;--pass:#6fbf8f;--fail:#ef8a80;--manual:#d6bd7d;--chip:#2a2c30}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1680px;margin:0 auto;padding:24px 16px 80px}
h1{font:600 22px/1.2 system-ui;margin:0 0 6px}h2{font:600 17px/1.2 system-ui;margin:36px 0 10px;padding-top:12px;border-top:1px solid var(--line)}
h2 small{font-weight:400;color:var(--meta);margin-left:8px}
.sum{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;padding:0;list-style:none}
.sum li,.m li{background:var(--chip);border-radius:6px;padding:3px 9px;font-variant-numeric:tabular-nums}
.sum .pass b{color:var(--pass)}.sum .fail b{color:var(--fail)}.sum .manual b{color:var(--manual)}
.note{color:var(--meta);max-width:100ch;margin:6px 0}
.filter{margin:14px 0}.filter button{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:6px;padding:5px 12px;margin-right:6px;cursor:pointer}
.filter button[aria-pressed=true]{border-color:var(--ink)}
.f{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--line);border-radius:8px;margin:12px 0;padding:14px}
.f.v-pass{border-left-color:var(--pass)}.f.v-fail{border-left-color:var(--fail)}.f.v-manual{border-left-color:var(--manual)}
.f h3{margin:0;font:600 15px/1.3 system-ui}.f h3 a{color:inherit}.f h3 span{font-weight:400;color:var(--meta)}
.f header p{margin:2px 0;color:var(--meta)}.m{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:8px 0}
.badge{text-transform:uppercase;font-size:12px;letter-spacing:.06em;font-weight:600}
.v-pass .badge{color:var(--pass)}.v-fail .badge{color:var(--fail)}.v-manual .badge{color:var(--manual)}
.why{margin:6px 0;padding-left:18px;color:var(--fail)}.why.a{color:var(--ink)}.acc{margin:6px 0;padding-left:18px;color:var(--manual)}
.src{font-size:12px;word-break:break-all}
.tri{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}
.tri figure{margin:0;min-width:0}.tri figcaption{font-size:12px;color:var(--meta);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px}
.tri img{display:block;max-width:100%;max-height:78vh;height:auto;border:1px solid var(--line);background:#000}
.none{color:var(--meta)}
.chg{border:2px solid var(--fail);border-radius:8px;padding:4px 14px 8px;margin:14px 0}.chg h2{border:0;margin:8px 0 4px;padding:0}.chg ul{margin:4px 0;padding-left:18px}
body.only-fail .f:not(.v-fail){display:none}
@media (max-width:720px){.tri{grid-template-columns:1fr}}
</style>
<main>
<h1>Compare report</h1>
<p class="note">${esc(mode)} · ${results.length} frame(s) · ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC</p>
<ul class="sum"><li class="pass">pass <b>${count('pass')}</b></li><li class="fail">fail <b>${count('fail')}</b></li><li class="manual">manual <b>${count('manual')}</b></li>
<li>pixels ≤ ${thresholds.strictMaxPct}%</li><li>blocks ≤ ${thresholds.coarseMaxPct}%</li><li>largest patch ≤ ${thresholds.clusterMaxCells} blocks</li><li>text-region mean ≤ ${thresholds.flowMeanDelta}</li><li>pixel tolerance ${thresholds.pixelDelta}, ±${thresholds.neighbour}px</li></ul>
${changed.length ? `<div class="chg"><h2>Fixtures changed since the handover (${changed.length})</h2><ul>${changed.map(c => `<li><b>${esc(c.frame)}</b>: ${esc(c.reason)}</li>`).join('')}</ul></div>` : '<p class="note">Every fixture is the one handed over (states/states.lock.json).</p>'}
${extra.contactSheet ? `<p class="note"><a href="${esc(rel(extra.contactSheet))}">contact-sheet.jpg</a>: design and built side by side for all ${results.length} frame(s) of this run; the owner's sample comes first, with a dark frame round each pair.</p>` : ''}
<p class="note">Diff image: magenta = differing pixel that counts; orange box = differing ${thresholds.cellCssPx}px block; blue dashes = a text region (book text may reflow, only its mean colour is held); pale blue = reflowed text, shown but not counted; grey dashes = ignored or accepted area; teal box = a part anchored to a text line that moved with its line; short purple dashes = a part that lies over book text (a panel, a card, a sheet, the ribbon): judged to the pixel, not as book text. Rules: build/COMPARE.md.</p>
<div class="filter"><button type="button" id="all" aria-pressed="true">All</button><button type="button" id="fails" aria-pressed="false">Failures only</button></div>
${sections.map(s => `<section><h2>${esc(String(s.no || '').padStart(2, '0'))} ${esc(s.title)}<small>${s.rows.filter(r => r.verdict === 'fail').length} failing of ${s.rows.length}</small></h2>
${s.rows.sort((a, b) => badness(b) - badness(a) || a.id.localeCompare(b.id)).map(row).join('\n')}</section>`).join('\n')}
</main>
<script>
const all=document.getElementById('all'),fails=document.getElementById('fails')
function set(only){document.body.classList.toggle('only-fail',only);all.setAttribute('aria-pressed',String(!only));fails.setAttribute('aria-pressed',String(only))}
all.onclick=()=>set(false);fails.onclick=()=>set(true)
</script>`
  fs.mkdirSync(args.out, { recursive: true })
  fs.writeFileSync(path.join(args.out, 'index.html'), html)
  const slim = results.map(r => ({ ...r, designPng: rel(r.designPng), builtPng: rel(r.builtPng), diffPng: rel(r.diffPng) }))
  fs.writeFileSync(path.join(args.out, 'results.json'), JSON.stringify({ mode, thresholds, generated: new Date().toISOString(),
    totals: { frames: results.length, pass: count('pass'), fail: count('fail'), manual: count('manual') }, fixtureChanges: changed,
    contactSheet: extra.contactSheet ? rel(extra.contactSheet) : null, results: slim }, null, 1))
}

// ---------------------------------------------------------------------------------------------------------------
// Contact sheet (COMPARE.md § 7): every frame of the run, design beside built, small, on one picture
// ---------------------------------------------------------------------------------------------------------------
/** Runs in the blank page. op "start" makes the canvas, "draw" paints one frame, "end" returns the JPEG as base64. */
async function pageSheet({ op, layout, item }) {
  if (op === 'start') {
    const c = document.createElement('canvas'); c.width = layout.width; c.height = layout.height
    const g = c.getContext('2d'); g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = '#1a1712'; g.font = '600 20px system-ui, sans-serif'; g.fillText(layout.title, 16, 30)
    g.font = '13px system-ui, sans-serif'; g.fillStyle = '#6a6256'; g.fillText(layout.legend, 16, 52)
    window.__sheet = { c, g, layout }
    return null
  }
  const { c, g, layout: L } = window.__sheet
  if (op === 'end') return c.toDataURL('image/jpeg', 0.82).split(',')[1]
  const load = async src => { if (!src) return null; const im = new Image(); im.src = src; try { await im.decode(); return im } catch { return null } }
  const x = item.x, y = item.y
  L.tw = item.tw; L.th = item.th; L.cellW = item.cellW
  g.fillStyle = item.verdict === 'fail' ? '#b3261e' : item.verdict === 'pass' ? '#2c6e49' : '#7a6a2a'
  g.font = '600 13px system-ui, sans-serif'; g.fillText(`${item.id} ${item.verdict}${item.sample ? ' · owner sample' : ''}`, x, y + 14)
  g.fillStyle = '#6a6256'; g.font = '12px system-ui, sans-serif'
  let name = item.name; while (name.length > 4 && g.measureText(name).width > L.cellW - 190) name = name.slice(0, -2)
  g.fillText(name === item.name ? name : name + '…', x + 176, y + 14)
  const slot = async (src, sx, word) => {
    g.fillStyle = '#e4dfd3'; g.fillRect(sx, y + 22, L.tw, L.th)
    const im = await load(src)
    if (im) { const k = Math.min(L.tw / im.naturalWidth, L.th / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; g.imageSmoothingQuality = 'high'; g.drawImage(im, sx + (L.tw - w) / 2, y + 22 + (L.th - h) / 2, w, h) }
    else { g.fillStyle = '#6a6256'; g.fillText(`no ${word} picture`, sx + 8, y + 44) }
  }
  await slot(item.design, x, 'design'); await slot(item.built, x + L.tw + L.gap, 'built')
  if (item.sample) { g.strokeStyle = '#1a1712'; g.lineWidth = 3; g.strokeRect(x - 4, y + 18, 2 * L.tw + L.gap + 8, L.th + 8) }
  return null
}

async function writeContactSheet(diffPage, args, results, mode) {
  const width = 2336, pad = 16, gap = 6, top = 68
  // The owner's sample comes first, then every other frame, each group in frame order. A sample pair is drawn
  // larger: its group has half as many columns as the other group.
  const sample = results.filter(r => r.ownerSample).sort((a, b) => a.id.localeCompare(b.id))
  const others = results.filter(r => !r.ownerSample).sort((a, b) => a.id.localeCompare(b.id))
  const grid = (cols, count) => {
    const cellW = Math.floor((width - 2 * pad) / cols), tw = Math.floor((cellW - gap - 16) / 2), th = Math.round(tw * 0.66), cellH = th + 40
    return { cols, cellW, tw, th, cellH, height: Math.ceil(count / cols) * cellH }
  }
  let cols = 4, big, small
  for (;; cols++) {
    big = grid(Math.max(2, Math.ceil(cols / 2)), sample.length); small = grid(cols, others.length)
    if (top + big.height + small.height + pad <= 16000 || cols >= 12) break
  }
  const layout = { width, height: top + big.height + small.height + pad, gap,
    title: `Contact sheet · ${results.length} frame(s) · ${mode}`, legend: 'Each pair: the design on the left, the built screen on the right. The frames the owner looks at come first and larger, with a dark frame round each.' }
  await diffPage.evaluate(pageSheet, { op: 'start', layout })
  const dataUrl = file => { if (!file || !fs.existsSync(file)) return ''; const ext = path.extname(file).slice(1).toLowerCase(); return `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${fs.readFileSync(file).toString('base64')}` }
  const place = (g, index, y0) => ({ x: pad + (index % g.cols) * g.cellW, y: y0 + Math.floor(index / g.cols) * g.cellH, tw: g.tw, th: g.th, cellW: g.cellW })
  const ordered = [...sample.map((r, i) => [r, place(big, i, top)]), ...others.map((r, i) => [r, place(small, i, top + big.height)])]
  for (const [r, at] of ordered) {
    await diffPage.evaluate(pageSheet, { op: 'draw', item: { ...at, id: r.id, name: r.name || '', verdict: r.verdict, sample: r.ownerSample, design: dataUrl(r.designPng), built: dataUrl(r.builtPng) } })
  }
  const file = path.join(args.out, 'contact-sheet.jpg')
  fs.mkdirSync(args.out, { recursive: true })
  fs.writeFileSync(file, Buffer.from(await diffPage.evaluate(pageSheet, { op: 'end' }), 'base64'))
  return file
}

// ---------------------------------------------------------------------------------------------------------------
// Runs
// ---------------------------------------------------------------------------------------------------------------
async function pool(items, size, worker) {
  const out = new Array(items.length); let next = 0
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    for (;;) { const i = next++; if (i >= items.length) return; out[i] = await worker(items[i], i) }
  }))
  return out
}

function selectFrames(args, frames, states) {
  let list = frames
  if (args.only) { const missing = args.only.filter(id => !frames.some(f => f.id === id)); if (missing.length) throw new Error(`unknown frame id(s): ${missing.join(', ')}`); list = list.filter(f => args.only.includes(f.id)) }
  if (args.slice) list = list.filter(f => judgedIn(f, states[f.id]) === args.slice)
  if (args.home) list = list.filter(f => sliceFor(f, states[f.id]) === args.home)
  if (args.sample) list = list.filter(f => states[f.id] && states[f.id].owner_sample === true)
  if (args.section) list = list.filter(f => f.section === args.section || path.basename(path.dirname(f.png || '')) === args.section)
  return list
}

async function selfTest(args) {
  // The design image of a few frames is shown as a page with one known fault injected; the thresholds must catch
  // every real fault and let the harmless ones through. Prints the numbers used for the table in COMPARE.md.
  const { chromium } = loadPlaywright()
  const frames = loadFrames(args.frames)
  const pick = (args.only || ['F020', 'F018', 'F024', 'F113', 'F214']).map(id => frames.find(f => f.id === id)).filter(Boolean)
  const patch = (w, h, colour) => `<div style="position:fixed;left:40px;top:200px;width:${w}px;height:${h}px;background:${colour}"></div>`
  const cases = [
    ['identical', '', '', true],
    ['sub-pixel blur (0.3px)', 'filter:blur(.3px);', '', true],
    ['shifted 1px down', 'transform:translateY(1px);', '', true],
    ['shifted 1px right and down', 'transform:translate(1px,1px);', '', true],
    ['shifted 2px down', 'transform:translateY(2px);', '', false],
    ['shifted 3px down', 'transform:translateY(3px);', '', false],
    ['shifted 4px right', 'transform:translateX(4px);', '', false],
    ['scaled 101%', 'transform:scale(1.01);transform-origin:50% 50%;', '', false],
    ['1.5% darker', 'filter:brightness(.985);', '', true],
    ['5% darker', 'filter:brightness(.95);', '', false],
    ['whole screen washed 6% teal', '', `<div style="position:fixed;inset:0;background:rgba(31,74,92,.06)"></div>`, false],
    ['whole screen washed 2% teal', '', `<div style="position:fixed;inset:0;background:rgba(31,74,92,.02)"></div>`, true],
    ['a 120×40px patch in the wrong colour', '', patch(120, 40, '#1f4a5c'), false],
    ['a 32×32px patch in the wrong colour', '', patch(32, 32, '#a67c12'), false],
    ['a 6×6px speck', '', patch(6, 6, '#a67c12'), true],
  ]
  const browser = await chromium.launch({ executablePath: chromiumPath() })
  const diffPage = await (await browser.newContext()).newPage()
  const out = path.join(args.out, 'self-test'); fs.rmSync(out, { recursive: true, force: true })
  const overIds = loadOverIds(args.statePage)
  const rows = []; let ok = true
  for (const [label, style, extraHtml, expectPass] of cases) {
    const ctx = { args: { ...args, base: null, out: path.join(out, label.replace(/[^a-z0-9]+/gi, '-')), reference: path.join(out, '__none__'), assertions: path.join(out, '__none__'), requireAssertions: false, design: null, snapshot: null },
      browser, states: {}, tokens: { base: {}, themes: {} }, thresholds: T, diffPage, stubStyle: style, stubHtml: extraHtml, overIds }
    const results = await pool(pick, 3, f => runFrame(ctx, { ...f, id: f.id }))
    const judged = results.filter(r => r.kind !== 'manual')
    const passed = judged.every(r => r.verdict === 'pass'), failedAll = judged.every(r => r.verdict === 'fail')
    const good = expectPass ? passed : failedAll
    if (!good) ok = false
    const max = k => Math.max(...judged.map(r => r.metrics ? r.metrics[k] : 0)), min = k => Math.min(...judged.map(r => r.metrics ? r.metrics[k] : 0))
    rows.push({ label, expect: expectPass ? 'pass' : 'fail', got: passed ? 'pass' : failedAll ? 'fail' : 'mixed', good,
      pixels: `${min('strictPct').toFixed(2)}–${max('strictPct').toFixed(2)}`, blocks: `${min('coarsePct').toFixed(2)}–${max('coarsePct').toFixed(2)}`, patch: `${min('largestCluster')}–${max('largestCluster')}` })
  }

  // ---- Regions (COMPARE.md § 5): book text, the parts that lie over it, anchored parts, accepted differences.
  // Each case lays real elements over the design picture of two frames (a spread at 1× and a phone at 2×). The boxes
  // are shares of the window, so one case serves both. A "reflow" is the picture's own text drawn 9px right and one
  // line (29px) down inside a region; a "fault" is a 32×32px patch in a wrong colour.
  const regionFrames = ['F020', 'F024'].map(id => frames.find(f => f.id === id)).filter(Boolean)
  const regionCases = vp => {
    const W = vp.width, H = vp.height, r = n => Math.round(n)
    const text = [r(W * .1), r(H * .2), r(W * .5), r(H * .6)]            // a container of book text
    const part = [r(W * .3), r(H * .4), r(W * .5), r(H * .3)]            // a part lying over its right half
    const at = ([x, y, w, h]) => `position:fixed;left:${x}px;top:${y}px;width:${w}px;height:${h}px`
    const shifted = ([x, y, w, h]) => `<div style="${at([x, y, w, h])};background:url({SRC}) ${-(x + 9)}px ${-(y + 29)}px / ${W}px ${H}px no-repeat"></div>`
    const fault = (x, y) => `<div style="position:fixed;left:${x}px;top:${y}px;width:32px;height:32px;background:#a67c12"></div>`
    const flow = `<div data-compare="flow" data-testid="nr-text" style="${at(text)}"></div>`
    const beside = [text[0], text[1], part[0] - text[0], text[3]]        // the part of the text the panel does not cover
    const onPart = [part[0] + 16, part[1] + 16]                          // a point on the panel and over the text
    const panel = `<div data-testid="nr-panel" data-panel="contents" style="${at(part)}"></div>`
    const quote = [part[0] + 8, part[1] + 60, r(part[2] * .5), 100]      // a quoted passage inside a card
    const card = extra => `<div data-testid="nr-card" data-kind="explain" ${extra} style="${at(part)}"><div data-compare="flow" style="${at(quote)}"></div></div>`
    const clipTop = text[1] + r(text[3] / 2)                             // a scrolling window that shows the lower half of the text
    const moved = [part[0], part[1] - 60, part[2], part[3]]              // where "the picture" drew an anchored part
    const anchor = `<span data-anchor-id="m1" style="position:fixed;left:${text[0]}px;top:${part[1] - 20}px;width:60px;height:20px"></span>`
    const accepted = [onPart[0], onPart[1], 32, 32]
    return [
      { label: 'book text reflowed, nothing over it', html: flow + shifted(text), expect: true },
      { label: 'book text reflowed beside a panel', html: flow + panel + shifted(beside), expect: true },
      { label: 'a fault on a panel that lies over book text', html: flow + panel + fault(...onPart), expect: false },
      { label: 'book text reflowed under a panel', html: flow + panel + shifted([part[0], part[1], text[0] + text[2] - part[0], part[3]]), expect: false },
      { label: 'a passage quoted in a card, reflowed', html: flow + card('') + shifted(quote), expect: true },
      { label: 'a fault on a card beside its quoted passage', html: flow + card('') + fault(quote[0] + quote[2] + 8, quote[1]), expect: false },
      { label: 'a fault on book text scrolled out of its window', html: `<div style="${at([text[0], clipTop, text[2], text[3] - (clipTop - text[1])])};overflow:hidden"><div data-compare="flow" style="${at(text)};position:absolute;left:0;top:${text[1] - clipTop}px"></div></div>` + fault(text[0] + 16, text[1] + 16), expect: false },
      { label: 'a card that moved with its line, a fault on it', html: flow + anchor + card('data-compare="anchored" data-anchor="m1"') + fault(...onPart),
        checks: [{ name: 'card', selector: '[data-testid="nr-card"]', anchored: { dy: 20 }, box: { x: moved[0], y: moved[1], width: moved[2], height: moved[3] } }], expect: true },
      { label: 'a card that stands where the picture has it, a fault on it', html: flow + anchor + card('data-compare="anchored" data-anchor="m1"') + fault(...onPart),
        checks: [{ name: 'card', selector: '[data-testid="nr-card"]', anchored: { dy: 20 }, box: { x: part[0], y: part[1], width: part[2], height: part[3] } }], expect: false },
      { label: 'a bar hung on its anchor ("anchored": {}), elsewhere than drawn', html: flow + anchor + `<div data-testid="nr-selection-bar" data-compare="anchored" data-anchor="m1" style="${at([part[0], part[1], 160, 64])}"></div>` + fault(...onPart),
        checks: [{ name: 'bar', selector: '[data-testid="nr-selection-bar"]', anchored: {}, box: { x: part[0] + 40, y: part[1] - 80, width: 160, height: 64 } }], expect: true },
      { label: 'a fault inside an accepted region', html: fault(...onPart), accepts: [{ layout: 'self-test', rect: accepted, reason: 'self-test: accepted by rule 5.8 for this row only' }], expect: true },
      { label: 'the same, compared with a baseline (--design)', html: fault(...onPart), accepts: [{ layout: 'self-test', rect: accepted, reason: 'self-test: accepted by rule 5.8 for this row only' }], baseline: true, expect: false },
      { label: 'book text reflowed, compared with a baseline (--design)', html: flow + shifted(text), baseline: true, expect: false },
      { label: 'an ignored region with a fault, compared with a baseline', html: `<div data-compare="ignore" style="${at(accepted)}"></div>` + fault(...onPart), baseline: true, expect: false },
    ]
  }
  const labels = regionCases(viewportFor(regionFrames[0], null)).map(c => c.label)
  for (const [index, label] of labels.entries()) {
    const results = []
    for (const frame of regionFrames) {
      const c = regionCases(viewportFor(frame, null))[index]
      const dir = path.join(out, 'regions', `${index + 1}-${frame.id}`)
      fs.mkdirSync(dir, { recursive: true })
      if (c.checks) fs.writeFileSync(path.join(dir, `${frame.id}.json`), JSON.stringify({ frame: frame.id, checks: c.checks, accept: [] }))
      // A baseline run compares with a picture taken earlier: here, a copy of the design picture.
      if (c.baseline) fs.copyFileSync(path.join(PKG, frame.png), path.join(dir, `${frame.id}.png`))
      const ctx = { args: { ...args, base: null, out: dir, reference: path.join(out, '__none__'), assertions: dir, requireAssertions: false, design: c.baseline ? dir : null, snapshot: null },
        browser, states: { [frame.id]: { compare: 'pixel', fixture: { id: frame.id, layout: 'self-test' } } }, tokens: { base: {}, themes: {} }, thresholds: T, diffPage,
        stubStyle: '', stubHtml: c.html, overIds, sharedAccepts: c.accepts || [] }
      results.push({ ...(await runFrame(ctx, { ...frame })), expect: c.expect })
    }
    const passed = results.every(r => r.verdict === 'pass'), failedAll = results.every(r => r.verdict === 'fail')
    const good = results[0].expect ? passed : failedAll
    if (!good) { ok = false; for (const r of results) console.log(`  ${r.id} ${r.verdict}: ${r.reasons.join('; ') || 'no reason'}${r.assertions.filter(a => !a.ok).map(a => ` [${a.name}: ${a.message}]`).join('')}`) }
    const max = k => Math.max(...results.map(r => r.metrics ? r.metrics[k] : 0)), min = k => Math.min(...results.map(r => r.metrics ? r.metrics[k] : 0))
    rows.push({ group: 'regions', label, expect: results[0].expect ? 'pass' : 'fail', got: passed ? 'pass' : failedAll ? 'fail' : 'mixed', good,
      pixels: `${min('strictPct').toFixed(2)}–${max('strictPct').toFixed(2)}`, blocks: `${min('coarsePct').toFixed(2)}–${max('coarsePct').toFixed(2)}`, patch: `${min('largestCluster')}–${max('largestCluster')}` })
  }
  // ---- state.place.front: ArrowRight until the head of chapter 1 is in the window. A stand-in reader of five spreads
  // that turns with a 400 ms transition; the head is on the fourth (three presses), or on none.
  const frontPage = html => `<!doctype html><style>body{margin:0;overflow:hidden}#win{width:800px;height:400px;overflow:hidden}
#strip{display:flex;width:4000px;transition:transform .4s linear}.spread{flex:0 0 800px;height:400px}</style>
<div id="win"><div id="strip">${[0, 1, 2, 3, 4].map(i => `<div class="spread">${html(i)}</div>`).join('')}</div></div>
<script>let at=0;addEventListener('keydown',e=>{if(e.key==='ArrowRight'&&at<4){at++;document.getElementById('strip').style.transform='translateX('+(-800*at)+'px)'}})</script>`
  const frontRows = []
  for (const [label, html, want] of [
    ['place.front: the head of chapter 1 on the fourth spread', i => i === 3 ? '<h2 data-testid="nr-chapter-head">CHAPTER 1.</h2>' : '', 3],
    ['place.front: the head already in the window', i => i === 0 ? '<h2 data-testid="nr-chapter-head">CHAPTER 1.</h2>' : '', 0],
    ['place.front: no head of chapter 1 on any spread', () => '', 'place.front: the head of chapter 1 never came'],
  ]) {
    const context = await browser.newContext({ viewport: { width: 800, height: 400 } }), page = await context.newPage()
    await page.setContent(frontPage(html), { waitUntil: 'load' })
    let got
    try { got = await turnToChapterHead(page) } catch (error) { got = String(error.message || error) }
    await context.close()
    frontRows.push({ label, want, got, good: got === want })
    if (got !== want) ok = false
  }

  await browser.close()

  // ---- The boot check opens app screens only: manual frames are set aside (no browser needed).
  const split = bootSplit([{ id: 'F001' }, { id: 'F002' }, { id: 'F346' }], { F001: { compare: 'manual' }, F002: { compare: 'pixel' }, F346: { compare: 'manual' } })
  const bootOk = split.open.map(f => f.id).join() === 'F002' && split.skipped.map(f => f.id).join() === 'F001,F346'
  if (!bootOk) ok = false

  console.log(`self-test on ${pick.map(f => f.id).join(', ')} (pixels ≤ ${T.strictMaxPct}%, blocks ≤ ${T.coarseMaxPct}%, largest patch ≤ ${T.clusterMaxCells})`)
  console.log('  ' + 'fault'.padEnd(64) + 'expect  got    pixels %        blocks %        largest patch')
  const line = r => console.log(`${r.good ? '✓' : '✗'} ${r.label.padEnd(64)}${r.expect.padEnd(8)}${r.got.padEnd(7)}${r.pixels.padEnd(16)}${r.blocks.padEnd(16)}${r.patch}`)
  for (const r of rows.filter(r => !r.group)) line(r)
  console.log(`regions on ${regionFrames.map(f => f.id).join(', ')} (book text, the parts over it, anchored parts, accepted differences, a baseline)`)
  for (const r of rows.filter(r => r.group)) line(r)
  for (const r of frontRows) console.log(`${r.good ? '✓' : '✗'} ${r.label}: ${typeof r.want === 'number' ? `${r.got} press(es), expected ${r.want}` : `"${r.got}"`}`)
  console.log(`${bootOk ? '✓' : '✗'} --boot sets manual frames aside and opens the rest`)
  fs.writeFileSync(path.join(out, 'self-test.json'), JSON.stringify(rows, null, 1))
  console.log(ok ? 'self-test passed' : 'self-test FAILED')
  return ok ? 0 : 1
}

async function runList(args, shared, list, mode, query) {
  const { browser, diffPage, thresholds } = shared
  const ctx = { ...shared, args, query }
  let done = 0
  const results = await pool(list, args.concurrency, async frame => {
    const r = await runFrame(ctx, frame)
    done++
    const m = r.metrics
    const areas = m ? ` flow ${r.flowAreaPct.toFixed(1)}% accepted ${r.acceptedAreaPct.toFixed(1)}%${r.anchored ? ` anchored ${r.anchoredAreaPct.toFixed(1)}%` : ''}${r.overText.length ? ` over-text ${r.overTextAreaPct.toFixed(1)}%` : ''}` : ''
    console.log(`${String(done).padStart(3)}/${list.length} ${r.id} ${r.verdict.padEnd(6)} ${m ? `px ${m.strictPct.toFixed(2)}% blk ${m.coarsePct.toFixed(2)}%${areas}` : ''} ${r.reasons[0] ? '— ' + r.reasons[0] : ''}`)
    return r
  })
  if (args.snapshot) return results
  const extra = { changed: shared.lock.changed }
  if (!args.audit && !args.boot) extra.contactSheet = await writeContactSheet(diffPage, args, results, mode)
  writeReport(args, results, thresholds, mode, extra)
  return results
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) { console.log(HELP); return 0 }
  if (args.selfTest) return selfTest(args)
  const frames = loadFrames(args.frames)
  const states = loadStates(args.states)
  const tokens = loadTokens(args.tokens)
  const chosen = selectFrames(args, frames, states)
  if (!chosen.length) throw new Error('no frames match')
  // The boot check opens app screens only (STATE-PAGE.md § 8): manual frames are counted and named, not opened.
  const boot = args.boot ? bootSplit(chosen, states) : { open: chosen, skipped: [] }
  const list = boot.open
  if (!list.length) throw new Error('no frames match: every frame chosen is a manual frame, and the boot check skips those')
  // The fixtures are locked (COMPARE.md § 7). An unlisted change stops the run before any frame is opened.
  const lock = fs.existsSync(args.states) ? checkLock(args.states, args.states === path.join(PKG, 'states', 'states.json')) : { changed: [], problems: [] }
  if (lock.problems.length) { for (const p of lock.problems) console.error(`compare: ${p}`); console.error('compare: no frame was run'); return 2 }
  if (lock.changed.length) { console.log(`${lock.changed.length} fixture(s) changed since the handover:`); for (const c of lock.changed) console.log(`  ${c.frame}: ${c.reason}`); console.log('') }
  const thresholds = args.strict ? STRICT : T
  const overIds = loadOverIds(args.statePage)
  const { chromium } = loadPlaywright()
  const browser = await chromium.launch({ executablePath: chromiumPath() })
  const rawDiffPage = await (await browser.newContext()).newPage()
  // The diff page is shared, so diffs queue on it; rendering runs in parallel.
  let chain = Promise.resolve()
  const diffPage = { evaluate: (fn, arg) => (chain = chain.then(() => rawDiffPage.evaluate(fn, arg), () => rawDiffPage.evaluate(fn, arg))) }
  const changed = Object.fromEntries(lock.changed.map(c => [c.frame, c.reason]))
  const shared = { browser, states, tokens, thresholds, diffPage, lock, changed, sharedAccepts: loadSharedAccepts(args.assertions), errata: loadErrata(args.errata, states), overIds }
  const n = (results, v) => results.filter(r => r.verdict === v).length

  if (args.auditAll) {
    // The three audit runs of COMPARE.md § 9. The address overrides are those of STATE-PAGE.md § 4.
    const runs = [['dark', 'theme=dark', 'Dark theme'], ['largest', 'textSize=largest', 'largest text'], ['smallest', 'textSize=smallest', 'smallest text']]
    let problems = 0
    for (const [name, query, label] of runs) {
      const out = path.join(args.out, `audit-${name}`)
      console.log(`\naudit run: ${label} (${query}) → ${path.join(out, 'index.html')}`)
      const results = await runList({ ...args, audit: true, out }, shared, list, `layout audit, ${label}: ${args.base}`, query)
      const count = results.reduce((sum, r) => sum + (r.verdict === 'fail' ? Math.max(1, r.assertions.filter(a => !a.ok).length) : 0), 0)
      console.log(`${label}: ${n(results, 'pass')} pass, ${n(results, 'fail')} fail, ${n(results, 'manual')} manual, ${count} problem(s)`)
      problems += count
    }
    await browser.close()
    console.log(`\naudit: ${problems} problem(s) in 3 runs`)
    return problems ? 1 : 0
  }

  const mode = args.boot ? `boot check, steps skipped: ${args.base}` : args.audit ? `layout audit: ${args.base}` : args.snapshot ? `snapshot of ${args.base || 'reference pages'}`
    : args.base ? `app: ${args.base}${args.design ? ` vs baseline ${args.design}` : ''}${args.strict ? ' (strict)' : ''}`
      : 'reference mode (reference/*.html where present, else the design image itself)'
  const results = await runList(args, shared, list, mode, '')
  await browser.close()
  if (args.snapshot) { console.log(`saved ${results.filter(r => r.verdict === 'saved').length} screenshot(s) to ${args.snapshot}`); return results.some(r => r.verdict !== 'saved') ? 1 : 0 }
  const kinds = k => results.filter(r => r.kind === k).length
  console.log(`\n${n(results, 'pass')} pass, ${n(results, 'fail')} fail, ${n(results, 'manual')} manual → ${path.join(args.out, 'index.html')}`)
  if (args.boot) {
    console.log(`boot: skipped ${boot.skipped.length} manual frame(s), which are not app screens${boot.skipped.length ? ': ' + boot.skipped.map(f => f.id).join(', ') : ''}`)
    console.log(`boot: ${n(results, 'fail')} of ${results.length} fixture(s) failed the boot check`)
    return n(results, 'fail') ? 1 : 0
  }
  if (!args.audit) console.log(`contact sheet → ${path.join(args.out, 'contact-sheet.jpg')}`)
  const judged = args.slice ? ` · acceptance run of ${args.slice}` : args.home ? ` · work in progress (--home ${args.home}): not an acceptance run` : ''
  console.log(`kinds: ${kinds('pixel')} pixel, ${kinds('structural')} structural, ${kinds('manual')} manual · ${results.filter(r => r.errata.length).length} frame(s) carry an erratum · tokens: ${Object.keys(tokens.base).length} from ${path.relative(PKG, args.tokens) || args.tokens}${judged}`)
  return n(results, 'fail') ? 1 : 0
}

main().then(code => process.exit(code), error => { console.error(`compare: ${error.message}`); process.exit(2) })
