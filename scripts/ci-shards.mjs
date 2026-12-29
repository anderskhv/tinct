#!/usr/bin/env node
// The parts of verify.yml's `new-reader` job: every step runs in exactly one part, or in every part by name.
//
// The job is one list of steps run by a matrix (`shard: [1..N]`). A check step ends its `if:` with
// `&& matrix.shard == <k>` (or is `if: ${{ matrix.shard == <k> }}`) and so runs in part k only; the few steps every
// part needs (SHARED) carry no shard. A step with no shard that is not in SHARED would run N times, and a step
// naming a part the matrix does not have would never run: both are errors here.
//
//   node scripts/ci-shards.mjs                    the parts and their steps; exit 1 on a problem
//   node scripts/ci-shards.mjs --against <ref>    also proves, against the job in <ref>'s verify.yml (split or not),
//                                                 that the steps are the same ones in the same order: each old step
//                                                 is here once, unchanged but for its part, and nothing was added
//
// No dependencies (the app job runs the test from the repository root's scripts/): the workflow is read as text.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const JOB = 'new-reader'
export const WORKFLOW = '.github/workflows/verify.yml'

/** Steps every part runs, by `name:` or `uses:`. Order in the file is order in every part. */
export const SHARED = [
  'actions/checkout@v4',
  './.github/actions/prepare',
  'Font setup the design frames were drawn with',
  'Start the state page',
  // Sets PW_CHROMIUM for the steps below it. It must stay shared and in place: steps above it run without it.
  'Compare with the full Chromium of the pinned Playwright',
  'Save the compare reports',
]

const SHARD_TAIL = / && matrix\.shard == (\d+) \}\}$/
const SHARD_ONLY = /^\$\{\{ matrix\.shard == (\d+) \}\}$/

/** The job's own lines: from `  <job>:` to the next job (or the end). */
function jobLines(text, job) {
  const lines = text.split('\n')
  const start = lines.indexOf(`  ${job}:`)
  if (start < 0) throw new Error(`no job ${job}`)
  let end = lines.findIndex((line, i) => i > start && /^  [A-Za-z0-9_-]+:\s*$/.test(line))
  if (end < 0) end = lines.length
  return lines.slice(start, end)
}

/**
 * The job read as text: its header lines and its steps. A step is the lines from `      - ` to the next step,
 * without comment and blank lines; `shard` is the part its `if:` names (null: none), `body` the step with the
 * part taken out of its `if:` (what the unsplit job had).
 */
export function readJob(text, job = JOB) {
  const lines = jobLines(text, job)
  const stepsAt = lines.indexOf('    steps:')
  if (stepsAt < 0) throw new Error(`job ${job} has no steps`)
  const header = lines.slice(0, stepsAt)
  const steps = []
  for (const line of lines.slice(stepsAt + 1)) {
    if (/^\s*(#.*)?$/.test(line)) continue
    if (line.startsWith('      - ')) steps.push({ lines: [line] })
    else if (steps.length) steps[steps.length - 1].lines.push(line)
    else throw new Error(`unexpected line before the first step: ${line}`)
  }
  for (const step of steps) {
    const first = step.lines[0].match(/^      - (name|uses): (.*)$/)
    if (!first) throw new Error(`a step must start with name: or uses: (${step.lines[0]})`)
    step.label = first[2].replace(/^'(.*)'$/, '$1')
    const ifAt = step.lines.findIndex(line => /^        if: /.test(line))
    const condition = ifAt < 0 ? null : step.lines[ifAt].slice('        if: '.length)
    step.shard = null
    step.body = [...step.lines]
    step.mentions = step.lines.join('\n').split('matrix.shard').length - 1
    if (condition !== null) {
      const only = condition.match(SHARD_ONLY)
      const tail = condition.match(SHARD_TAIL)
      if (only) { step.shard = Number(only[1]); step.body.splice(ifAt, 1) }
      else if (tail) { step.shard = Number(tail[1]); step.body[ifAt] = step.lines[ifAt].replace(SHARD_TAIL, ' }}') }
    }
  }
  const matrix = header.map(line => line.match(/^        shard: \[([0-9, ]+)\]\s*$/)).find(Boolean)
  const shards = matrix ? matrix[1].split(',').map(part => Number(part.trim())) : []
  return { header, steps, shards }
}

/** Every problem with the job's parts (an empty list: every step is in exactly one part, or shared by name). */
export function problems(text, job = JOB) {
  const { header, steps, shards } = readJob(text, job)
  const found = []
  if (!shards.length) return [`${job}: no \`shard: [..]\` matrix`]
  if (shards.some((shard, i) => shard !== i + 1)) found.push(`${job}: the matrix must be shard: [1, 2, …, N] (it is [${shards.join(', ')}])`)
  if (!header.includes('      fail-fast: false')) found.push(`${job}: the matrix needs fail-fast: false, so one failing part does not cancel the others`)
  const perShard = new Map(shards.map(shard => [shard, 0]))
  const seenShared = new Set()
  for (const step of steps) {
    const shared = SHARED.includes(step.label)
    if (shared) {
      if (seenShared.has(step.label)) found.push(`"${step.label}": the shared step is there twice`)
      seenShared.add(step.label)
      // The upload's name is the one place a shared step names the part (one artifact per part).
      const allowed = step.label === 'Save the compare reports' ? 1 : 0
      if (step.shard !== null || step.mentions > allowed) found.push(`"${step.label}": a step every part needs must not name a part`)
      continue
    }
    if (step.shard === null) {
      found.push(`"${step.label}": no part. End its \`if:\` with \` && matrix.shard == N\` (it would run in all ${shards.length} parts)`)
      continue
    }
    if (step.mentions !== 1) found.push(`"${step.label}": matrix.shard may appear only once, at the end of the step's \`if:\``)
    if (!perShard.has(step.shard)) { found.push(`"${step.label}": part ${step.shard} is not in the matrix [${shards.join(', ')}] (it would never run)`); continue }
    perShard.set(step.shard, perShard.get(step.shard) + 1)
  }
  for (const label of SHARED) if (!seenShared.has(label)) found.push(`"${label}": the shared step is missing`)
  for (const [shard, count] of perShard) if (!count) found.push(`part ${shard} has no step of its own`)
  const upload = steps.find(step => step.label === 'Save the compare reports')
  if (upload && !upload.lines.some(line => /^\s+name: .*\$\{\{ matrix\.shard \}\}/.test(line))) found.push('"Save the compare reports": the artifact name must carry ${{ matrix.shard }}, one artifact per part')
  const labels = steps.map(step => step.label)
  const twice = labels.filter((label, i) => labels.indexOf(label) !== i)
  for (const label of new Set(twice)) found.push(`"${label}": two steps have this name`)
  return found
}

/**
 * Against another version of the job, split or not: the same steps in the same order. Every old step must be here once with the same lines
 * (the part aside), and nothing else may be here. The upload's artifact name is the one line allowed to differ.
 */
export function differences(oldText, newText, job = JOB) {
  const strip = step => step.body.map(line => line.replace(/^(\s+name: new-reader-compare)-\$\{\{ matrix\.shard \}\}of\d+$/, '$1')).join('\n')
  const before = readJob(oldText, job).steps.map(strip)
  const after = readJob(newText, job).steps.map(strip)
  const found = []
  if (before.length !== after.length) found.push(`the other version has ${before.length} steps, this one ${after.length}`)
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    if (before[i] === after[i]) continue
    found.push(`step ${i + 1} differs:\n--- before\n${before[i] ?? '(none)'}\n--- after\n${after[i] ?? '(none)'}`)
    if (found.length > 5) break
  }
  return found
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const text = fs.readFileSync(path.join(root, WORKFLOW), 'utf8')
  const { steps, shards } = readJob(text)
  const shared = steps.filter(step => SHARED.includes(step.label))
  console.log(`${JOB}: ${steps.length} steps, ${shards.length} parts; ${shared.length} steps in every part: ${shared.map(step => step.label).join('; ')}`)
  for (const shard of shards) {
    const own = steps.filter(step => step.shard === shard)
    console.log(`\npart ${shard}/${shards.length}: ${own.length} steps of its own`)
    for (const step of own) console.log(`  ${step.label}`)
  }
  const found = problems(text)
  const at = process.argv.indexOf('--against')
  if (at >= 0) {
    const ref = process.argv[at + 1]
    if (!ref) { console.error('--against needs a git ref'); process.exit(2) }
    const oldText = execFileSync('git', ['-C', root, 'show', `${ref}:${WORKFLOW}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const diff = differences(oldText, text)
    const old = readJob(oldText).steps
    if (!diff.length) {
      const inOne = steps.filter(step => step.shard !== null).length
      console.log(`\nagainst ${ref}: its ${old.length} steps are these ${steps.length}, in the same order and unchanged but for the part: ${inOne} in exactly one part, ${steps.length - inOne} in every part.`)
    }
    found.push(...diff.map(line => `against ${ref}: ${line}`))
  }
  if (found.length) {
    for (const line of found) console.error(`PROBLEM ${line}`)
    process.exit(1)
  }
  console.log('\nevery step is in exactly one part, or in every part by name.')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
