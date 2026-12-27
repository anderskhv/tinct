import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { JOB, SHARED, WORKFLOW, differences, problems, readJob } from './ci-shards.mjs'

const text = fs.readFileSync(new URL(`../${WORKFLOW}`, import.meta.url), 'utf8')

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
  const found = problems(withStep("      - name: A new check\n        if: ${{ !cancelled() && steps.prepare.outcome == 'success' && matrix.shard == 9 }}\n        run: node scripts/check-new.mjs\n"))
  assert.equal(found.length, 1)
  assert.match(found[0], /part 9 is not in the matrix/)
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
