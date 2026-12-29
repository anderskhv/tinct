import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { AFTER_RELEASE, BEFORE_MERGE, WORKFLOW, applies, fill, partsOf, problems, readGroups, readSteps, stepsOf } from './release-checks.mjs'

const text = fs.readFileSync(new URL(`../${WORKFLOW}`, import.meta.url), 'utf8')
const verify = fs.readFileSync(new URL('../.github/workflows/verify.yml', import.meta.url), 'utf8')
const facts = { bundle: '/assets/index-a.js', sha: 'abc' }

test('every check script the release runs is run before the merge, or is named as one that waits', () => {
  assert.deepEqual(problems(text), [])
  const job = text.slice(text.indexOf('\n  checks:'), text.indexOf('\n  promote:'))
  const scripts = new Set(job.split('\n').filter(line => !/^\s*#/.test(line)).join('\n').match(/scripts\/[\w/-]+\.(?:mjs|cjs|sh)/g))
  const groups = readGroups(text)
  const run = groups.flatMap(group => stepsOf(text, group)).map(step => step.run).join('\n')
  const waits = readSteps(text).filter(step => AFTER_RELEASE[step.name]).map(step => step.run).join('\n')
  assert(scripts.size > 20)
  for (const script of scripts) assert((run + waits).includes(script), script)
})

test('every group is in exactly one part, a new one in a part of its own', () => {
  const groups = readGroups(text)
  assert.deepEqual(partsOf(groups).flatMap(part => part.split(',')).sort(), [...groups].sort())
  assert(partsOf([...groups, 'tomorrow']).includes('tomorrow'))
})

test('commands and settings are filled in as the release has them', () => {
  for (const group of readGroups(text)) {
    for (const step of stepsOf(text, group)) {
      assert(step.run.trim(), step.name)
      for (const value of [step.run, ...Object.values(step.env)]) assert(!fill(value, { group, ...facts }).includes('${{'), step.name)
    }
  }
  const omarchy = stepsOf(text, 'publication').find(step => step.run.includes('check-omarchy.mjs'))
  assert.equal(omarchy.env.TINCT_DESKTOP_LIVE, '1')
})

test('a step this script cannot read, or could mistake for another, is a problem', () => {
  const [one] = stepsOf(text, 'library')
  const adding = lines => problems(text.replace('      - name: ' + one.name + '\n', lines.join('\n') + '\n      - name: ' + one.name + '\n')).join('; ')
  assert.match(adding(['      - name: Someone else', '        uses: someone/check@v1']), /"Someone else" uses an action/)
  assert.match(adding(['      - name: ' + one.name, "        if: ${{ matrix.group == 'nowhere' }}", '        run: ' + one.run.trim()]), /runs in no group.*Two steps are named/)
  assert.match(adding(['      - run: node scripts/check-stray.mjs']), /has no name/)
  assert.match(adding(['      - name: One line', '        env: { A: b }', '        run: "true"']), /settings on one line/)
})

test('only the line Cloudflare itself answers is left out of the smoke test', () => {
  const smoke = readGroups(text).flatMap(group => stepsOf(text, group)).filter(step => step.run.includes('smoke-test.sh'))
  assert.equal(smoke.length, 2)
  for (const step of smoke) assert.deepEqual(BEFORE_MERGE[step.name]?.env, { SMOKE_BEFORE_MERGE: '1' })
  assert(!text.includes('SMOKE_BEFORE_MERGE'))
})

test('a condition or setting this script does not know stops it', () => {
  assert.throws(() => applies("matrix.group == 'library' && github.actor == 'someone'", { group: 'library' }), /github\.actor/)
  assert.throws(() => fill('${{ secrets.TOKEN }}', facts), /secrets\.TOKEN/)
})

test('a check in no group, and an exception for a step that is gone, are problems', () => {
  const stray = text.replace('      # -- audio-smoke\n', "      - name: Stray\n        if: ${{ matrix.group == 'nowhere' }}\n        run: node scripts/check-stray.mjs\n")
  assert.deepEqual(problems(stray), ['"Stray" runs in no group'])
  const [name] = Object.keys(AFTER_RELEASE)
  assert(problems(text.replaceAll(name, 'Renamed')).some(problem => problem.includes(name)))
})

test('verify.yml runs them on the build the release makes, and waits for them', () => {
  const job = verify.slice(verify.indexOf('\n  release-checks:'), verify.indexOf('\n  phone-webkit:'))
  assert(job.includes("VITE_SHARED_READER_DEFAULT: '1'"))
  assert(job.includes('node scripts/release-checks.mjs --group'))
  assert(/^    needs: \[.*\brelease-checks\b.*\]$/m.test(verify.slice(verify.indexOf('\n  ci-summary:'))))
  assert(verify.includes("'release-checks': released"))
  assert(verify.includes("!['true', 'false'].includes(s.release)"))
})
