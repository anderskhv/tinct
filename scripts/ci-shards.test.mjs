import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { BUDGET, JOB, SHARED, TIMES, WORKFLOW, differences, load, minutesOf, overBudget, pack, problems, readJob, rewrite } from './ci-shards.mjs'

const text = fs.readFileSync(new URL(`../${WORKFLOW}`, import.meta.url), 'utf8')
const times = JSON.parse(fs.readFileSync(new URL(`../${TIMES}`, import.meta.url), 'utf8'))

test('every new-reader step runs in exactly one part, or in every part by name', () => {
  assert.deepEqual(problems(text), [])
  const { steps, shards } = readJob(text)
  for (const step of steps) {
    if (SHARED.includes(step.label)) assert.equal(step.shard, null, step.label)
    else assert(shards.includes(step.shard), `${step.label}: part ${step.shard}`)
  }
})

test('PW_CHROMIUM is set in every part, where the unsplit job set it', () => {
  const { steps } = readJob(text)
  const labels = steps.map(step => step.label)
  const at = labels.indexOf('Compare with the full Chromium of the pinned Playwright')
  assert(at > 0)
  assert.equal(steps[at].shard, null)
  // The checks drawn against the design pictures come after it; the first checks (which run without it) before.
  assert(labels.indexOf('Every fixture boots') < at)
  assert(labels.indexOf('Compare S1 (core reading)') > at)
})

test('ci-summary still waits for the job, and a part that did not pass fails it', () => {
  const needs = text.match(/^  ci-summary:\n    if: \$\{\{ always\(\) \}\}\n    needs: \[(.*)\]$/m)
  assert(needs, 'ci-summary needs')
  assert(needs[1].split(', ').includes(JOB))
  // A matrix job's result is success only when every part succeeded; the judgement accepts success, or a skip
  // of a suite the change did not need, and nothing else (failure, cancelled).
  assert(text.includes("const ok = result === 'success' || (result === 'skipped' && !carries[job])"))
  assert(text.includes("'new-reader': on('newreader')"))
})

const withStep = step => text.replace('      - name: Every fixture boots\n', `${step}      - name: Every fixture boots\n`)

test('a step with no part is a problem', () => {
  const found = problems(withStep("      - name: A new check\n        if: ${{ !cancelled() && steps.prepare.outcome == 'success' }}\n        run: node scripts/check-new.mjs\n"))
  assert.equal(found.length, 1)
  assert.match(found[0], /"A new check": no part/)
})

test('a step in a part the matrix does not have is a problem', () => {
  // One past the matrix, whatever its size.
  const outside = readJob(text).shards.length + 1
  const found = problems(withStep(`      - name: A new check\n        if: \${{ !cancelled() && steps.prepare.outcome == 'success' && matrix.shard == ${outside} }}\n        run: node scripts/check-new.mjs\n`))
  assert.equal(found.length, 1)
  assert.match(found[0], new RegExp(`part ${outside} is not in the matrix`))
})

test('a step naming two parts is a problem', () => {
  const found = problems(withStep("      - name: A new check\n        if: ${{ !cancelled() && (matrix.shard == 1 || steps.prepare.outcome == 'success') && matrix.shard == 2 }}\n        run: node scripts/check-new.mjs\n"))
  assert.equal(found.length, 1)
  assert.match(found[0], /only once/)
})

test('a shared step moved into one part is a problem', () => {
  const moved = text.replace("      - name: Start the state page\n        if: ${{ !cancelled() && steps.prepare.outcome == 'success' }}", "      - name: Start the state page\n        if: ${{ !cancelled() && steps.prepare.outcome == 'success' && matrix.shard == 1 }}")
  assert.notEqual(moved, text)
  assert(problems(moved).some(line => /"Start the state page": a step every part needs must not name a part/.test(line)))
})

test('a new step in a part passes', () => {
  assert.deepEqual(problems(withStep("      - name: A new check\n        if: ${{ !cancelled() && steps.prepare.outcome == 'success' && matrix.shard == 2 }}\n        run: node scripts/check-new.mjs\n")), [])
})

test('the proof against the unsplit job sees a dropped, changed or added step', () => {
  // The split job with its parts taken out is, by construction of this test, "the unsplit job".
  const unsplit = text.replace(/ && matrix\.shard == \d+ \}\}$/gm, ' }}').replace(/^        if: \$\{\{ matrix\.shard == \d+ \}\}\n/gm, '')
    .replace(/(name: new-reader-compare)-\$\{\{ matrix\.shard \}\}of\d+/, '$1')
  assert.deepEqual(differences(unsplit, text), [])
  const dropped = text.replace(/      - name: The switch is off by default and works on and off\n.*\n.*\n/, '')
  assert.notEqual(dropped, text)
  assert(differences(unsplit, dropped).length > 0)
  const changed = text.replace('node scripts/check-new-reader-s1.mjs', 'node scripts/check-new-reader-s1.mjs --quick')
  assert(differences(unsplit, changed).length > 0)
  assert(differences(unsplit, withStep("      - name: A new check\n        if: ${{ !cancelled() && steps.prepare.outcome == 'success' && matrix.shard == 2 }}\n        run: node scripts/check-new.mjs\n")).length > 0)
})

test('the proof works against a job split another way, and still sees a dropped or changed step', () => {
  const other = text.replace(/ && matrix\.shard == \d+ \}\}$/gm, ' && matrix.shard == 1 }}').replace(/of\d+$/gm, 'of1')
  assert.notEqual(other, text)
  assert.deepEqual(differences(other, text), [])
  assert(differences(other, text.replace(/      - name: Every fixture boots\n.*\n.*\n/, '')).length > 0)
  assert(differences(other, text.replace('node scripts/check-new-reader-s1.mjs', 'true')).length > 0)
})

test('no part carries more than the budget of measured minutes', () => {
  assert.deepEqual(overBudget(text, times), [])
  for (const [shard, minutes] of load(text, times)) assert(minutes > 0 && minutes <= BUDGET, `part ${shard}: ${minutes}`)
})

test('every measured time names a step of the job (a renamed step keeps its time)', () => {
  const labels = new Set(readJob(text).steps.map(step => step.label))
  for (const label of Object.keys(times.minutes)) assert(labels.has(label), `${TIMES} names "${label}", which is no step of ${JOB}`)
  assert(times.defaultMinutes > 0)
})

test('a part pushed over the budget is a problem that names the way out', () => {
  const heavy = { ...times, minutes: { ...times.minutes, 'Every fixture boots': BUDGET + 1 } }
  const found = overBudget(text, heavy)
  assert(found.length >= 1)
  assert.match(found[0], /over the \d+ min budget/)
  assert.match(found[0], /--pack \d+/)
})

test('a new step counts the default minutes in its part', () => {
  const { shards } = readJob(text)
  const lightest = [...load(text, times)].reduce((low, part) => (part[1] < low[1] ? part : low))
  const added = withStep(`      - name: A new check\n        if: \${{ !cancelled() && steps.prepare.outcome == 'success' && matrix.shard == ${lightest[0]} }}\n        run: node scripts/check-new.mjs\n`)
  assert.equal(minutesOf('A new check', times), times.defaultMinutes)
  // Minutes are decimal: the part's sum, taken step by step in file order, may differ from this one in its last bit.
  assert(Math.abs(load(added, times).get(lightest[0]) - (lightest[1] + times.defaultMinutes)) < 1e-9)
  assert.equal(shards.length, load(added, times).size)
})

test('packing writes every step into one part, keeps every step and its place, and balances the parts', () => {
  for (const parts of [3, 14, 20]) {
    const packed = rewrite(text, pack(text, times, parts), parts)
    assert.deepEqual(problems(packed), [], `${parts} parts`)
    assert.deepEqual(differences(text, packed), [], `${parts} parts`)
    assert.deepEqual(readJob(packed).shards, Array.from({ length: parts }, (_, i) => i + 1))
    assert(packed.includes(`name: new-reader (\${{ matrix.shard }}/${parts})`))
    assert(packed.includes(`name: new-reader-compare-\${{ matrix.shard }}of${parts}`))
    const minutes = [...load(packed, times).values()]
    const longest = Math.max(...readJob(text).steps.filter(step => !SHARED.includes(step.label)).map(step => minutesOf(step.label, times)))
    // Longest first onto the lightest part: no part exceeds the even share by more than one step.
    const even = minutes.reduce((a, b) => a + b, 0) / parts
    assert(Math.max(...minutes) <= even + longest, `${parts} parts: ${Math.max(...minutes)} > ${even} + ${longest}`)
  }
  // Packing the workflow as it stands changes nothing: it is already the packed one.
  const parts = readJob(text).shards.length
  assert.equal(rewrite(text, pack(text, times, parts), parts), text)
})
