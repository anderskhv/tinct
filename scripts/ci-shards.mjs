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
//   node scripts/ci-shards.mjs --pack <N>         packs the steps into N parts by their measured minutes and writes
//                                                 the parts into verify.yml (steps keep their place in the file)
//
// The parts are packed by time (TIMES: each step's median minutes in CI; a step not listed counts defaultMinutes).
// No part may carry more than BUDGET minutes of checks, so a part ends in about BUDGET + 3 min (checkout, build,
// browsers). A new step goes in the part with the fewest minutes; when no part has room, `--pack` with one part more.
//
// No dependencies (the app job runs the test from the repository root's scripts/): the workflow is read as text.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const JOB = 'new-reader'
export const WORKFLOW = '.github/workflows/verify.yml'
export const TIMES = 'scripts/ci-shard-times.json'
/**
 * The most minutes of checks one part may carry: with 3 min of setup a part then ends within about 23 min (31 Dec
 * 2026: packed at about 18, so every part still takes one new step of the default 2 min before a repack).
 */
export const BUDGET = 20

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

/** A step's minutes: its measured median, or the default for a step not measured yet. */
export function minutesOf(label, times) {
  return times.minutes[label] ?? times.defaultMinutes
}

/** The estimated minutes of checks in each part (shared steps are the setup every part has, and are not counted). */
export function load(text, times, job = JOB) {
  const { steps, shards } = readJob(text, job)
  const total = new Map(shards.map(shard => [shard, 0]))
  for (const step of steps) if (step.shard !== null && total.has(step.shard)) total.set(step.shard, total.get(step.shard) + minutesOf(step.label, times))
  return total
}

/** Every part over BUDGET (an empty list: the parts are balanced enough). */
export function overBudget(text, times, job = JOB, budget = BUDGET) {
  const found = []
  const total = load(text, times, job)
  const lightest = [...total].reduce((low, part) => (part[1] < low[1] ? part : low))
  for (const [shard, minutes] of total) {
    if (minutes > budget) found.push(`part ${shard} carries ${minutes.toFixed(1)} min of checks, over the ${budget} min budget: ${lightest[1] < budget ? `move a step to part ${lightest[0]} (${lightest[1].toFixed(1)} min), or ` : ''}run \`node scripts/ci-shards.mjs --pack ${total.size}\` (${total.size + 1} if a part is still over)`)
  }
  return found
}

/**
 * The steps packed into `parts` parts by time: longest first, each onto the part with the fewest minutes so far
 * (ties: the earlier step, the lower part). Returns label -> part for every step that is not shared.
 */
export function pack(text, times, parts, job = JOB) {
  const own = readJob(text, job).steps.map((step, at) => ({ step, at })).filter(({ step }) => !SHARED.includes(step.label))
  const order = own.map(({ step, at }) => ({ label: step.label, at, minutes: minutesOf(step.label, times) })).sort((a, b) => b.minutes - a.minutes || a.at - b.at)
  const totals = Array.from({ length: parts }, () => 0)
  const assignment = new Map()
  for (const item of order) {
    let best = 0
    for (let i = 1; i < parts; i++) if (totals[i] < totals[best]) best = i
    totals[best] += item.minutes
    assignment.set(item.label, best + 1)
  }
  return assignment
}

/** The workflow with the job's parts as `assignment` says, its matrix 1..parts, and the names that count the parts. */
export function rewrite(text, assignment, parts, job = JOB) {
  const lines = text.split('\n')
  const start = lines.indexOf(`  ${job}:`)
  let end = lines.findIndex((line, i) => i > start && /^  [A-Za-z0-9_-]+:\s*$/.test(line))
  if (end < 0) end = lines.length
  let label = null
  for (let i = start; i < end; i++) {
    const line = lines[i]
    const first = line.match(/^      - (name|uses): (.*)$/)
    if (first) { label = first[2].replace(/^'(.*)'$/, '$1'); continue }
    if (/^        shard: \[[0-9, ]+\]\s*$/.test(line)) lines[i] = `        shard: [${Array.from({ length: parts }, (_, k) => k + 1).join(', ')}]`
    else if (/^    name: .*\(\$\{\{ matrix\.shard \}\}\/\d+\)$/.test(line)) lines[i] = line.replace(/\/\d+\)$/, `/${parts})`)
    else if (/^\s+name: .*\$\{\{ matrix\.shard \}\}of\d+$/.test(line)) lines[i] = line.replace(/of\d+$/, `of${parts}`)
    else if (/^        if: .*matrix\.shard == \d+ \}\}$/.test(line) && assignment.has(label)) lines[i] = line.replace(/matrix\.shard == \d+ \}\}$/, `matrix.shard == ${assignment.get(label)} }}`)
  }
  return lines.join('\n')
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const times = JSON.parse(fs.readFileSync(path.join(root, TIMES), 'utf8'))
  let text = fs.readFileSync(path.join(root, WORKFLOW), 'utf8')
  const packAt = process.argv.indexOf('--pack')
  if (packAt >= 0) {
    const parts = Number(process.argv[packAt + 1])
    if (!(Number.isInteger(parts) && parts >= 1)) { console.error('--pack needs a number of parts'); process.exit(2) }
    text = rewrite(text, pack(text, times, parts), parts)
    fs.writeFileSync(path.join(root, WORKFLOW), text)
    console.log(`wrote ${parts} parts into ${WORKFLOW}\n`)
  }
  const { steps, shards } = readJob(text)
  const minutes = load(text, times)
  const shared = steps.filter(step => SHARED.includes(step.label))
  console.log(`${JOB}: ${steps.length} steps, ${shards.length} parts; ${shared.length} steps in every part: ${shared.map(step => step.label).join('; ')}`)
  for (const shard of shards) {
    const own = steps.filter(step => step.shard === shard)
    console.log(`\npart ${shard}/${shards.length}: ${own.length} steps of its own, about ${minutes.get(shard).toFixed(1)} min of checks`)
    for (const step of own) console.log(`  ${minutesOf(step.label, times).toFixed(1).padStart(4)}  ${step.label}`)
  }
  const found = [...problems(text), ...overBudget(text, times)]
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
  console.log(`\nevery step is in exactly one part, or in every part by name; no part over ${BUDGET} min of checks.`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
