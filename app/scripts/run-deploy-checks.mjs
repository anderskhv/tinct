#!/usr/bin/env node
/**
 * Runs the deploy's acceptance checks (the `checks` job of .github/workflows/deploy.yml) here, against any origin,
 * with the old or the new reader: the dry run of SWITCH-OVER-PLAN-2026-12-16.md § 2 ("Release plumbing").
 *
 * The steps are read from deploy.yml itself, so this runs exactly what the deploy runs: each group's steps whose
 * `if:` holds for that group and release phase, with the step's own env and the job's env (TINCT_ORIGIN, TEST_ORIGIN,
 * BUNDLE), in app/, against the build in app/dist (the deploy's "deployed build"; run `npm run build` first).
 *
 *   node scripts/run-deploy-checks.mjs [--origin https://tinct.app] [--new-reader 1|0] [--groups a,b]
 *     [--phase repair|normal|reader|floor] [--only <regex>] [--skip <regex>] [--no-retry] [--list] [--out <file>]
 *
 * --new-reader 1 sets NEW_READER_CHECKS=1 (lib/readerMode.cjs): every reader the checks open is the new one, and
 *   the new reader's own group runs, as the deploy will once release/new-reader-rollout.json is "released".
 *   Without it the mode follows release/new-reader-rollout.json, as in the deploy.
 * --phase defaults to the phase a push to main releases as (release/shared-reader-rollout.json).
 * --only / --skip filter steps by name. --list prints the plan without running it.
 *
 * Needs python3 with PyYAML to read the workflow (GitHub's Ubuntu runners have it).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { newReaderChecks } = require('./lib/readerMode.cjs')

const HERE = path.dirname(fileURLToPath(import.meta.url))
const APP = path.resolve(HERE, '..')
const ROOT = path.resolve(APP, '..')
const WORKFLOW = path.join(ROOT, '.github', 'workflows', 'deploy.yml')

const args = process.argv.slice(2)
const option = (name, fallback = null) => {
  const at = args.indexOf(name)
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : fallback
}
const flag = name => args.includes(name)

const origin = String(option('--origin', process.env.TINCT_ORIGIN || 'https://tinct.app')).replace(/\/+$/, '')
const newReaderArg = option('--new-reader')
if (newReaderArg !== null && newReaderArg !== '1' && newReaderArg !== '0') { console.error('--new-reader takes 1 or 0'); process.exit(2) }
const env = { ...process.env }
if (newReaderArg !== null) env.NEW_READER_CHECKS = newReaderArg
const newReader = newReaderChecks(env)

function defaultPhase() {
  try {
    const shared = JSON.parse(fs.readFileSync(path.join(APP, 'release', 'shared-reader-rollout.json'), 'utf8'))
    return shared.phase === 'repair-pending' ? 'repair' : 'normal'
  } catch {
    return 'normal'
  }
}
const phase = option('--phase', defaultPhase())
const only = option('--only') ? new RegExp(option('--only'), 'i') : null
const skip = option('--skip') ? new RegExp(option('--skip'), 'i') : null
const retry = !flag('--no-retry')
const out = option('--out', path.join(APP, 'artifacts', `deploy-checks-dry-run-${newReader ? 'new' : 'old'}.json`))

const workflow = JSON.parse(execFileSync('python3', ['-I', '-c', 'import json,sys,yaml; print(json.dumps(yaml.safe_load(open(sys.argv[1]))))', WORKFLOW], { encoding: 'utf8' }))
const job = workflow.jobs.checks
const handoff = workflow.jobs.deploy.steps.find(step => step.id === 'handoff')

// The groups a direct release runs: the longest `groups=[…]` the handoff writes, plus the new reader's groups when on.
function directGroups() {
  const lists = [...String(handoff.run).matchAll(/groups='?(\[[^\]]*\])/g)].map(match => JSON.parse(match[1]))
  const groups = lists.reduce((longest, list) => (list.length > longest.length ? list : longest), [])
  return newReader ? [...groups, 'new-reader', 'new-reader-ui'] : groups
}
const groups = option('--groups') ? option('--groups').split(',').map(group => group.trim()).filter(Boolean) : directGroups()

function liveBundle() {
  const result = spawnSync('curl', ['-sf', `${origin}/reader`], { encoding: 'utf8' })
  return (String(result.stdout).match(/\/assets\/index-[A-Za-z0-9_-]+\.js/) || [''])[0]
}
const bundle = option('--bundle', liveBundle())
const sha = option('--sha', process.env.EXPECTED_BUILD_SHA || (() => {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim() } catch { return '' }
})())

// GitHub expressions, for the few names these steps use.
const contexts = group => ({
  'matrix.group': group,
  'needs.deploy.outputs.release_phase': phase,
  'needs.deploy.outputs.bundle': bundle,
  'needs.deploy.outputs.origin': origin,
  'needs.deploy.outputs.new_reader': newReader ? 'true' : 'false',
  'github.sha': sha,
  'github.workspace': ROOT,
})
function evaluate(expression, group) {
  const names = contexts(group)
  let js = expression
    .replace(/!cancelled\(\)/g, 'true')
    .replace(/\bcontains\(github\.event\.head_commit\.message,\s*'[^']*'\)/g, 'false')
    .replace(/\b(matrix\.group|needs\.deploy\.outputs\.[a-z_]+|github\.sha|github\.workspace)\b/g, name => JSON.stringify(names[name] ?? ''))
    .replace(/(?<![=!])==(?!=)/g, '===').replace(/!=(?!=)/g, '!==')
    .replace(/'([^']*)'/g, (_, text) => JSON.stringify(text))
  if (/[a-z_]+\.[a-z_]+/i.test(js.replace(/"[^"]*"/g, ''))) throw new Error(`unknown name in expression: ${expression}`)
  // eslint-disable-next-line no-new-func
  return new Function(`return (${js})`)()
}
const unwrap = value => String(value).replace(/\$\{\{\s*([\s\S]*?)\s*\}\}/g, (_, expression) => String(evaluate(expression, currentGroup)))
let currentGroup = null

function stepRuns(step, group) {
  if (!step.run || step.uses) return false
  if (/RUNNER_TEMP/.test(step.run)) return false // unpacking the deploy's artifact: app/dist is the build here
  if (step.if === undefined) return true
  return Boolean(evaluate(String(step.if).replace(/^\$\{\{\s*|\s*\}\}$/g, ''), group))
}

const plan = []
const seen = new Set()
for (const group of groups) {
  currentGroup = group
  for (const step of job.steps) {
    if (!stepRuns(step, group)) continue
    if (only && !only.test(step.name || '')) continue
    if (skip && skip.test(step.name || '')) continue
    // A step every group runs (confirming the origin serves the build) runs once here.
    if (!/matrix\.group/.test(String(step.if || ''))) {
      if (seen.has(step.name)) continue
      seen.add(step.name)
    }
    const stepEnv = Object.fromEntries(Object.entries(step.env || {}).map(([key, value]) => [key, unwrap(value)]))
    plan.push({ group, name: step.name || step.run.split('\n')[0], run: step.run, env: stepEnv })
  }
}

console.log(`Deploy checks dry run: ${origin}, ${newReader ? 'NEW' : 'old'} reader, release phase ${phase}, bundle ${bundle || '(none)'}`)
console.log(`Groups: ${groups.join(', ')}; ${plan.length} steps\n`)
if (flag('--list')) {
  for (const step of plan) console.log(`[${step.group}] ${step.name}`)
  process.exit(0)
}
if (!fs.existsSync(path.join(APP, 'dist', 'app.html'))) { console.error('app/dist/app.html is missing: run `npm run build` first'); process.exit(2) }
if (!bundle) { console.error(`${origin}/reader serves no bundle`); process.exit(2) }

const jobEnv = { ...env, CI: 'true', TINCT_ORIGIN: origin, TEST_ORIGIN: origin, BUNDLE: bundle }
const results = []
for (const step of plan) {
  const started = Date.now()
  console.log(`\n=== [${step.group}] ${step.name}`)
  const script = retry ? step.run : step.run.replace(/bash scripts\/retry-once\.sh /g, '')
  const result = spawnSync('bash', ['-eo', 'pipefail', '-c', script], { cwd: APP, env: { ...jobEnv, ...step.env }, stdio: 'inherit' })
  const seconds = Math.round((Date.now() - started) / 1000)
  results.push({ group: step.group, name: step.name, pass: result.status === 0, exit: result.status, seconds })
  console.log(`=== ${result.status === 0 ? 'PASS' : `FAIL (exit ${result.status})`} [${step.group}] ${step.name} (${seconds} s)`)
}

console.log(`\nDeploy checks dry run, ${newReader ? 'NEW' : 'old'} reader, ${origin}, phase ${phase}, bundle ${bundle}:`)
for (const result of results) console.log(`${result.pass ? 'pass' : 'FAIL'}  [${result.group}] ${result.name} (${result.seconds} s)`)
const failed = results.filter(result => !result.pass).length
console.log(`${results.length - failed} of ${results.length} steps passed`)
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, JSON.stringify({ origin, newReader, phase, bundle, sha, results }, null, 2))
process.exit(failed ? 1 : 0)
