import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ARTIFACT, fullPass } from './ci-full-pass.mjs'

const tree = 'a'.repeat(40)
const repo = 'anderskhv/tinct'
const good = { status: 'completed', conclusion: 'success', path: '.github/workflows/verify.yml', head_repository: { full_name: repo }, html_url: 'https://run/1' }
const api = (run, artifact = {}) => async route => route.startsWith('/actions/artifacts')
  ? { artifacts: run ? [{ name: ARTIFACT + tree, expired: false, workflow_run: { id: 1 }, ...artifact }] : [] } : run

test('a run that passed everything on this tree is found', async () => {
  assert.equal(await fullPass(api(good), repo, tree), 'https://run/1')
})

test('nothing else counts', async () => {
  assert.equal(await fullPass(api(null), repo, tree), '')
  for (const change of [{ conclusion: 'failure' }, { conclusion: 'cancelled' }, { status: 'in_progress', conclusion: null },
    { path: '.github/workflows/deploy.yml' }, { head_repository: { full_name: 'someone/tinct' } }])
    assert.equal(await fullPass(api({ ...good, ...change }), repo, tree), '', JSON.stringify(change))
  assert.equal(await fullPass(api(good, { expired: true }), repo, tree), '')
  assert.equal(await fullPass(api(good, { name: `verified-tree-${tree}` }), repo, tree), '')
  await assert.rejects(fullPass(api(good), repo, ''), /not a tree/)
})

const text = fs.readFileSync(new URL('../.github/workflows/verify.yml', import.meta.url), 'utf8')

test('only a push to main may skip: the nightly run, a manual run and a pull request always run', () => {
  assert.match(text, /id: passed\n        if: \$\{\{ github\.event_name == 'push' && github\.ref == 'refs\/heads\/main' \}\}\n/)
  assert.equal(text.match(/ci-full-pass\.mjs "/g).length, 1)
})

/** Runs ci-summary's own judgement on made-up results. */
function judge(outputs, results = {}) {
  const code = text.match(/ {10}node - <<'EOF'\n([\s\S]*?)\n {10}EOF/)[1]
  const jobs = text.match(/^  ci-summary:\n.*\n    needs: \[(.*)\]$/m)[1].split(', ')
  const needs = Object.fromEntries(jobs.map(job => [job, { result: results[job] ?? results.rest ?? 'success', outputs: {} }]))
  needs.changes = { result: 'success', outputs }
  if (results.config) needs.app.outputs.config = results.config
  let exit = 0
  const wrote = {}
  const stop = {}
  const fakeProcess = { env: { NEEDS: JSON.stringify(needs), GITHUB_OUTPUT: 'out' }, exit: code => { exit = code; throw stop } }
  try {
    new Function('process', 'console', 'require', code)(fakeProcess, { log() {} }, () => ({ appendFileSync: (_, line) => { const [k, v] = line.trim().split('='); wrote[k] = v } }))
  } catch (error) { if (error !== stop) throw error }
  return { exit, ...wrote }
}
const SUITES = ['signin', 'panels', 'library', 'featured', 'audio', 'shakespeare', 'typeset', 'margin', 'newreader']
const chosen = (value, names = SUITES) => Object.fromEntries(SUITES.map(name => [name, String(names.includes(name) ? value : !value)]))

test('ci-summary: every suite chosen and passed records a full pass', () => {
  assert.deepEqual(judge(chosen(true), { config: 'success' }), { exit: 0, full: 'true' })
})

test('ci-summary: fewer suites, or the advisory configuration check failing, is a pass but not a full one', () => {
  assert.deepEqual(judge({ ...chosen(true), audio: 'false' }, { config: 'success' }), { exit: 0, full: 'false' })
  assert.deepEqual(judge(chosen(true), { config: 'failure' }), { exit: 0, full: 'false' })
})

test('ci-summary: a failed, cancelled or wrongly skipped job still fails', () => {
  for (const result of ['failure', 'cancelled', 'skipped'])
    for (const job of ['app', 'publication', 'new-reader', 'margin-layout', 'phone-webkit'])
      assert.equal(judge(chosen(true), { [job]: result, config: 'success' }).exit, 1, `${job} ${result}`)
})

test('ci-summary: on a tree that already passed, skipped jobs are right and nothing new is recorded', () => {
  const passed = { ...chosen(false), full_pass: 'https://run/1' }
  assert.deepEqual(judge(passed, { rest: 'skipped' }), { exit: 0, full: 'false' })
  assert.equal(judge(passed, { rest: 'skipped', app: 'failure' }).exit, 1)
  assert.match(text, /- name: Record the verified tree\n        if: \$\{\{ needs\.changes\.outputs\.full_pass == '' \}\}/)
})
