#!/usr/bin/env node
// The checks deploy.yml runs after a release, run before a merge on the pull request's own build.
//
// On 28 Dec 2026 a check that had fallen behind an intended change (the Omarchy check) failed on the live site and
// rolled a good release back: no pull request had run it. So verify.yml's release-checks job runs the same steps
// first. The list is deploy.yml's own checks job, read here step by step (its command, settings and condition), so a
// step added there runs before the merge as well, and there is no second list to forget.
// app/scripts/serve-release-build.mjs stands in for https://tinct.app meanwhile.
//
//   node scripts/release-checks.mjs --list            every step, by group, and what waits for the release
//   node scripts/release-checks.mjs --parts           the groups as JSON, the short ones in one part (the job's matrix)
//   node scripts/release-checks.mjs --group library   runs that group's steps (or several, with commas); exit 1 when
//                                                     one fails, after running the rest
//
// No dependencies: the workflow is read as text.
import { spawnSync } from 'node:child_process'
import { lookup } from 'node:dns/promises'
import fs from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const WORKFLOW = '.github/workflows/deploy.yml'
const ROOT = fileURLToPath(new URL('..', import.meta.url))

// Steps only a release can prove, by name, and why. Anything else in the job runs before the merge.
export const AFTER_RELEASE = {
  'Verify real Grok microphone recovery silently': 'it speaks to the real voice service, and only when the commit asks for it',
}
// Steps whose live run needs what only production holds: they run here with these settings instead, and why.
const EDGE = { env: { SMOKE_BEFORE_MERGE: '1' }, why: "www.tinct.app is Cloudflare's redirect, not this build's: that one line waits for the release" }
export const BEFORE_MERGE = {
  'Smoke test': EDGE,
  'Smoke test production': EDGE,
  'Verify inline audio loading silently': { env: { READER_LIVE: '0' }, why: 'the recordings are in Cloudflare; here the check answers with silent ones of its own' },
}
// Groups that are minutes long after a release: one runner takes them all here. A new group gets a part of its own.
export const SHORT = ['audio-smoke', 'new-reader', 'library', 'production']
// Steps of every group that make the job ready, and the actions that do.
const ACTIONS = ['actions/checkout@', './.github/actions/prepare', 'actions/download-artifact@', 'actions/upload-artifact@']
const SETUP = ['Unpack the deployed build', 'Confirm the origin still serves this build']

const unquote = value => value.trim().replace(/^(['"])(.*)\1$/, '$2')

/** Every step of the job named checks: name, condition, settings, command or action. */
function readJob(text) {
  const lines = text.split('\n')
  const start = lines.indexOf('  checks:')
  if (start < 0) throw new Error(WORKFLOW + ': no checks job')
  const length = lines.slice(start + 1).findIndex(line => /^ {0,2}\S/.test(line) && !/^\s*#/.test(line))
  const job = lines.slice(start + 1, length < 0 ? undefined : start + 1 + length)
  const steps = []
  let step = null, inside = '', block = false
  for (const line of job) {
    if (/^ {6}- /.test(line)) { step = { name: '', condition: '', env: {}, run: '', uses: '', inline: false }; steps.push(step); inside = ''; block = false }
    if (!step) continue
    if (block) {
      if (!line.trim() || /^ {10}/.test(line)) { step.run += line.slice(10) + '\n'; continue }
      block = false
    }
    if (/^\s*#/.test(line)) continue
    const key = /^(?: {6}- | {8})([\w-]+):\s*(.*)$/.exec(line)
    if (key) {
      const [, name, value] = key
      inside = name
      if (name === 'name') step.name = unquote(value)
      else if (name === 'uses') step.uses = value
      else if (name === 'env' && value) step.inline = true
      else if (name === 'if') step.condition = value.replace(/^\$\{\{\s*(.*?)\s*\}\}$/, '$1')
      else if (name === 'run' && value === '|') block = true
      else if (name === 'run') step.run = value
      continue
    }
    const setting = /^ {10}(\w+):\s*(.*)$/.exec(line)
    if (setting && inside === 'env') step.env[setting[1]] = unquote(setting[2])
  }
  return steps
}

/** The checks: the job's steps that run a command, less those that make it ready. */
export const readSteps = text => readJob(text).filter(item => item.run && !SETUP.includes(item.name))

/** The groups a release checks (the deploy job writes them as JSON; a direct release has them all). */
export function readGroups(text) {
  const lists = [...text.matchAll(/echo 'groups=(\[.*?\])'/g)].map(match => JSON.parse(match[1]))
  if (!lists.length) throw new Error(WORKFLOW + ': no groups')
  return [...new Set(lists.flat())]
}

/** The job's matrix: every group in exactly one part. */
export const partsOf = groups => [...groups.filter(group => !SHORT.includes(group)), groups.filter(group => SHORT.includes(group)).join(',')].filter(Boolean)

// What deploy.yml's expressions stand for on a pull request's build: a merge to main releases as a repair.
const values = ({ group = '', bundle = '', sha = '' }) => ({
  'matrix.group': group,
  'needs.deploy.outputs.release_phase': 'repair',
  'needs.deploy.outputs.bundle': bundle,
  'needs.deploy.outputs.origin': 'https://tinct.app',
  'github.event.head_commit.message': '',
  'github.sha': sha,
})

/** Whether a step runs in this group. An expression this script does not know is an error, never a silent skip. */
export function applies(condition, facts) {
  if (!condition) return true
  const known = values(facts)
  let source = condition
  for (const [name, value] of Object.entries(known)) source = source.replaceAll(name, JSON.stringify(value))
  source = source.replaceAll('cancelled()', 'false').replace(/'([^']*)'/g, (_, text) => JSON.stringify(text))
  const words = source.replace(/"(?:[^"\\]|\\.)*"/g, '').match(/[\w.]+/g) ?? []
  const strange = words.filter(word => !['false', 'true', 'contains'].includes(word))
  if (strange.length) throw new Error('release-checks.mjs does not know ' + strange.join(', ') + ' in: ' + condition)
  return Function('contains', 'return !!(' + source + ')')((text, part) => text.includes(part))
}

export function fill(value, facts) {
  const known = values(facts)
  return value.replace(/\$\{\{\s*(.*?)\s*\}\}/g, (_, name) => {
    if (!(name in known)) throw new Error('release-checks.mjs does not know ' + name)
    return known[name]
  })
}

export const stepsOf = (text, group) => readSteps(text).filter(step => applies(step.condition, { group }))

/** What would leave a check out unnoticed: a step in no group, one this script cannot read, or an exception that names no step. */
export function problems(text) {
  const found = [], groups = readGroups(text), seen = new Set()
  for (const step of readJob(text)) {
    if (step.uses && !ACTIONS.some(action => step.uses.startsWith(action))) found.push('"' + (step.name || step.uses) + '" uses an action, which cannot run before the merge')
    if (!step.uses && !step.run) found.push('"' + step.name + '" has no command this script can read')
    if (step.inline) found.push('"' + step.name + '" has its settings on one line; write each on its own')
  }
  for (const step of readSteps(text)) {
    if (!step.name) found.push('A step has no name: ' + step.run.trim())
    if (seen.has(step.name)) found.push('Two steps are named "' + step.name + '"')
    seen.add(step.name)
    if (!groups.some(group => applies(step.condition, { group })) && !(step.name in AFTER_RELEASE)) found.push('"' + step.name + '" runs in no group')
  }
  const names = new Set(readSteps(text).map(step => step.name))
  for (const name of [...Object.keys(AFTER_RELEASE), ...Object.keys(BEFORE_MERGE)]) if (!names.has(name)) found.push('"' + name + '" is an exception, but ' + WORKFLOW + ' has no such step')
  return found
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = fs.readFileSync(ROOT + WORKFLOW, 'utf8')
  const wrong = problems(text)
  if (wrong.length) { console.error(wrong.join('\n')); process.exit(1) }
  const asked = (process.argv[process.argv.indexOf('--group') + 1] ?? '').split(',')
  const groups = readGroups(text)
  if (process.argv.includes('--parts')) console.log(JSON.stringify(partsOf(groups)))
  else if (process.argv.includes('--list')) {
    for (const group of groups) {
      console.log(group)
      for (const step of stepsOf(text, group)) console.log('  ' + (AFTER_RELEASE[step.name] ? 'after the release only: ' : '') + step.name + (AFTER_RELEASE[step.name] || BEFORE_MERGE[step.name] ? ' (' + (AFTER_RELEASE[step.name] ?? BEFORE_MERGE[step.name].why) + ')' : ''))
    }
  } else if (!process.argv.includes('--group') || !asked.every(group => groups.includes(group))) {
    console.error('Which group? ' + groups.join(', '))
    process.exit(1)
  } else {
    const facts = { bundle: process.env.BUNDLE, sha: process.env.GITHUB_SHA ?? 'local' }
    if (!facts.bundle) { console.error('BUNDLE is not set: start app/scripts/serve-release-build.mjs first'); process.exit(1) }
    const failed = []
    for (const { group, ...step } of asked.flatMap(group => stepsOf(text, group).map(step => ({ ...step, group })))) {
      const own = { ...facts, group }
      if (AFTER_RELEASE[step.name]) { console.log('Waits for the release: ' + step.name + ' (' + AFTER_RELEASE[step.name] + ')'); continue }
      const { address } = await lookup('tinct.app')
      if (address !== '127.0.0.1') { console.error('tinct.app is the real site here (' + address + '): nothing is checked before a merge there'); process.exit(1) }
      console.log('::group::' + step.name)
      const started = Date.now()
      const env = { ...process.env, CI: 'true', TINCT_ORIGIN: 'https://tinct.app', TEST_ORIGIN: 'https://tinct.app', BUNDLE: facts.bundle }
      for (const [name, value] of Object.entries({ ...step.env, ...BEFORE_MERGE[step.name]?.env })) env[name] = fill(value, own)
      const { status } = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', fill(step.run, own)], { cwd: ROOT + 'app', stdio: 'inherit', env })
      console.log('::endgroup::')
      console.log((status === 0 ? 'ok   ' : 'FAIL ') + step.name + ' (' + Math.round((Date.now() - started) / 1000) + ' s)')
      if (status !== 0) { failed.push(step.name); console.log('::error::After a release this would roll it back: ' + step.name) }
    }
    if (failed.length) process.exit(1)
  }
}
