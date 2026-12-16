/**
 * Which reader the browser checks test: the old reader or the new one
 * (docs/design/reader-redesign/build/FLAG.md; SWITCH-OVER-PLAN-2026-12-16.md § 2 "Release plumbing").
 *
 * The mode, in order:
 *   1. NEW_READER_CHECKS=1 → the new reader; NEW_READER_CHECKS=0 → the old reader.
 *   2. Otherwise release/new-reader-rollout.json: "released" → the new reader, anything else → the old one.
 *      That file and the build default move together (verify-bundle.cjs gate), so with nothing set the mode is
 *      whatever a reader with empty storage gets from this build.
 *
 * Routing: when NEW_READER_CHECKS is set, every context a check makes through `markInternal`
 * (lib/internalTraffic.cjs, which every production check already uses) stores `tinct:new-reader` before any page
 * script runs, the same per-device switch a reader sets with `?newReader=1|0`. A value already stored is kept, so a
 * check that turns the switch itself (an address with newReader=) still decides for its own pages. With
 * NEW_READER_CHECKS unset nothing is stored and the build default decides, exactly as before this file existed.
 *
 * Selectors: a check that drives a part only one reader has asks `newReaderChecks()` and takes that reader's path.
 * Assertions on features the new reader removes (DESIGN-RULES.md § 14) are skipped only in new-reader mode, each with
 * a comment citing § 14. Reading-position assertions are never skipped: they are ported.
 *
 * CommonJS so both the .cjs and the .mjs scripts can load it.
 */
const fs = require('node:fs')
const path = require('node:path')

const NEW_READER_KEY = 'tinct:new-reader'
const ROLLOUT = path.join(__dirname, '..', '..', 'release', 'new-reader-rollout.json')
const ROUTED = Symbol.for('tinct.readerMode')

function rolloutPhase() {
  try {
    return JSON.parse(fs.readFileSync(ROLLOUT, 'utf8')).phase || null
  } catch {
    return null
  }
}

/** The switch value the checks force on every context: '1', '0', or null (leave the build default). */
function forcedReaderValue(env = process.env) {
  const value = env.NEW_READER_CHECKS
  return value === '1' || value === '0' ? value : null
}

/** True when the checks are testing the new reader. */
function newReaderChecks(env = process.env) {
  const forced = forcedReaderValue(env)
  if (forced) return forced === '1'
  return rolloutPhase() === 'released'
}

/** Adds the switch to a reader address when it is forced: `readerUrl('/reader?book=x')` → `/reader?book=x&newReader=1`. */
function readerUrl(url, env = process.env) {
  const forced = forcedReaderValue(env)
  if (!forced) return url
  const absolute = /^[a-z]+:/i.test(url)
  const parsed = new URL(url, 'http://placeholder.invalid')
  if (!parsed.searchParams.has('newReader')) parsed.searchParams.set('newReader', forced)
  return absolute ? parsed.toString() : parsed.pathname + parsed.search + parsed.hash
}

/** Runs in the page before any of its scripts; self-contained (it is serialised). */
function storeSwitch(value) {
  try {
    if (localStorage.getItem('tinct:new-reader') === null) localStorage.setItem('tinct:new-reader', value)
  } catch { /* opaque origin (about:blank) or storage refused */ }
}

/** Routes a BrowserContext (or Page) to the forced reader. No-op when nothing is forced. Returns the target. */
async function routeReaderMode(target, env = process.env) {
  const forced = forcedReaderValue(env)
  if (!forced || !target || target[ROUTED] || typeof target.addInitScript !== 'function') return target
  target[ROUTED] = true
  await target.addInitScript(storeSwitch, forced)
  return target
}

exports.NEW_READER_KEY = NEW_READER_KEY
exports.rolloutPhase = rolloutPhase
exports.forcedReaderValue = forcedReaderValue
exports.newReaderChecks = newReaderChecks
exports.readerUrl = readerUrl
exports.routeReaderMode = routeReaderMode
