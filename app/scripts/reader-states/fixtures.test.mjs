// The state page's fixtures (docs/design/reader-redesign/build/STATE-PAGE.md § 8, item 5): every frame id has a
// fixture, every fixture validates, and every book and edition exists in the registry or in canned_files.
// Run: node --test scripts/reader-states/fixtures.test.mjs (job new-reader of .github/workflows/verify.yml).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { APP, CANNED, PKG, allIds, editionChapters, harnessSource, loadNarrationCore, loadStates, pageFixture, prepareStatePage } from './fixtures.mjs'

await prepareStatePage()

const registry = fs.readFileSync(path.join(APP, 'src', 'data', 'bookRegistry.ts'), 'utf8')
const frameIndex = JSON.parse(fs.readFileSync(path.join(PKG, 'frames.json'), 'utf8'))
const frameIds = (Array.isArray(frameIndex) ? frameIndex : frameIndex.frames).map(frame => String(frame.id))

test('every frame of frames.json has a fixture, and the 18 old-reader states are there', () => {
  const ids = new Set(allIds())
  assert.equal(frameIds.length, 351)
  for (const id of frameIds) assert.ok(ids.has(id), `${id} has no fixture`)
  for (let n = 1; n <= 18; n++) assert.ok(ids.has(`O${String(n).padStart(2, '0')}`))
})

test('every fixture validates and resolves what it names', () => {
  for (const id of allIds()) {
    const fixture = pageFixture(id)
    assert.deepEqual(fixture.problems, [], `${id}: ${fixture.problems.join('; ')}`)
    if (fixture.state.marks) assert.ok(Array.isArray(fixture.resolved.marks) && fixture.resolved.marks.length, `${id}: marks not resolved`)
    if (fixture.state.text) assert.ok(fixture.resolved.text && Array.isArray(fixture.resolved.text.paragraphs), `${id}: text set not resolved`)
  }
})

test('every book and edition exists in the registry or in canned_files', () => {
  const { cannedFiles } = loadStates()
  for (const id of allIds()) {
    const { book, layout, resolved, state } = pageFixture(id)
    if (layout === 'board') continue
    const books = [book, ...(state.otherBooks || []).map(other => other.book)]
    for (const name of books) {
      if (name.startsWith('own:')) {
        assert.ok(cannedFiles[`own/${name.slice(4)}.json`], `${id}: own/${name.slice(4)}.json is not in canned_files`)
        assert.ok(fs.existsSync(path.join(CANNED, 'own', `${name.slice(4)}.json`)), `${id}: canned/own/${name.slice(4)}.json is not written`)
        continue
      }
      assert.match(registry, new RegExp(`id:\\s*'${name}'`), `${id}: ${name} is not in bookRegistry.ts`)
    }
    if (!book.startsWith('own:')) {
      assert.ok(editionChapters(book, resolved.edition).length > 0, `${id}: ${book} has no edition ${resolved.edition}`)
      if (state.compareWith) assert.ok(editionChapters(book, state.compareWith).length > 0, `${id}: ${book} has no edition ${state.compareWith}`)
    }
  }
})

test('the canned files whose content the package gives are written', () => {
  const { cannedFiles } = loadStates()
  for (const name of Object.keys(cannedFiles).filter(file => file.startsWith('own/'))) {
    const object = JSON.parse(fs.readFileSync(path.join(CANNED, name), 'utf8'))
    const given = cannedFiles[name].what.match(/\{.*\}/)
    assert.ok(given, `${name}: the package gives no object`)
    assert.deepEqual(object, JSON.parse(given[0]), `${name} differs from canned_files`)
  }
  const wav = fs.readFileSync(path.join(CANNED, 'audio', 'silence.wav'))
  assert.equal(wav.subarray(0, 4).toString(), 'RIFF')
  assert.equal(wav.subarray(8, 12).toString(), 'WAVE')
  const rate = wav.readUInt32LE(24), bytesPerSecond = wav.readUInt32LE(28), dataBytes = wav.readUInt32LE(40)
  assert.equal(dataBytes / bytesPerSecond, 1, 'one second')
  assert.ok(rate > 0)
  assert.ok(wav.subarray(44).every(byte => byte === 0), 'silence')
})

test('an unknown id has no fixture', () => {
  assert.equal(pageFixture('F999'), null)
})

test('narration is answered in the sentence groups the reader plans (src/narration/narrationCore.ts)', async () => {
  await loadNarrationCore()
  const { audioWords } = pageFixture('O09').resolved
  assert.ok(audioWords.paragraphs[0].length > 100)
  const groups = audioWords.groups[0]
  assert.ok(groups.length > 1, 'a long paragraph has several groups')
  assert.equal(groups[0][0], 0)
  assert.equal(groups[groups.length - 1][1], audioWords.paragraphs[0].length)
})

test('the harness carries every slice add-on, in name order', () => {
  const source = harnessSource()
  const order = ['s1-core', 's2-panels', 's3-marking', 's4-ai', 's5-audio', 's6-opening', 's7-editions'].map(name => source.indexOf(`harness.d/${name}.js`))
  assert.ok(order.every(at => at > 0), 'every add-on is in the page')
  assert.deepEqual([...order].sort((a, b) => a - b), order)
  new Function(source) // the joined source parses
  // …and runs: each file is its own statement (a file ending in "})()" must not call the next one).
  const window = {}, run = new Function('window', 'location', 'document', source)
  assert.doesNotThrow(() => run(window, { href: 'http://x/reader' }, { documentElement: { setAttribute() {}, hasAttribute() { return false } } }))
})
