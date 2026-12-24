// The treatment gate's rules (check-book-treatment.mjs), on small editions shaped like the books the audit found
// (16 Dec 2026): Doctor Faustus as Add to Tinct stored it, A Doll's House with its speakers set apart, Hamlet as Tinct
// sets it. Run: node --test books/tools/check-book-treatment.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkClassification, checkEdition, checkPackageFrontMatter, checkRepairCopies, changedTargets } from './check-book-treatment.mjs'

const errors = findings => findings.filter(finding => finding.level === 'error').map(finding => finding.rule)
const chapter = (number, title, paragraphs) => ({ number, title, paragraphs })
const speeches = (n, names = ['HAMLET', 'HORATIO', 'MARCELLUS']) => Array.from({ length: n }, (_, i) => `${names[i % names.length]}. A line of the speech, number ${i}, set as Tinct sets a play.`)

test('Hamlet as Tinct sets it passes', () => {
  const edition = { chapters: [chapter(1, 'Act 1, Scene 1 — Elsinore', ['[Enter Francisco and Barnardo, two sentinels]', ...speeches(30), 'CORDELIA.', '[_Aside._] What shall Cordelia speak? Love, and be silent.'])] }
  assert.deepEqual(errors(checkEdition(edition, { form: 'drama' })), [])
})

test('Doctor Faustus as Add to Tinct stored it fails: contents, a play in one paragraph, footnotes and producer notes', () => {
  const play = Array.from({ length: 40 }, (_, i) => `${['FAUSTUS', 'WAGNER', 'MEPHIST', 'CHORUS'][i % 4]}. Line ${i} of the play.`).join(' ')
  const edition = { chapters: [
    chapter(1, 'The Tragical History of Doctor Faustus', ['By Christopher Marlowe', 'DRAMATIS PERSONAE.', 'THE TRAGICAL HISTORY OF DOCTOR FAUSTUS', 'Footnotes', 'THE TRAGICALL HISTORY OF D. FAUSTUS.']),
    chapter(2, 'Dramatis Personae', ['THE POPE. CARDINAL OF LORRAIN. FAUSTUS.']),
    chapter(3, 'The Tragical History of Doctor Faustus', [play]),
    chapter(4, 'Footnotes', ['[ mate— i.e. confound, defeat.]', 'Original Comments on the preparation of the E-Text:', 'Transcriber’s Notes', 'New original cover art included with this eBook is granted to the public domain.']),
  ] }
  const rules = new Set(errors(checkEdition(edition, { form: 'drama' })))
  for (const rule of ['printed-contents', 'flattened-play', 'boilerplate']) assert.ok(rules.has(rule), rule)
  // The book's own notes as a chapter are a warning, not an error.
  assert.ok(checkEdition(edition).some(finding => finding.rule === 'apparatus-chapter' && finding.level === 'warning'))
})

test('a play with its speakers set apart from their speeches fails', () => {
  const paragraphs = []
  for (let i = 0; i < 30; i++) paragraphs.push(['NORA.', 'HELMER.', 'RANK.'][i % 3], `A speech of more than three words, number ${i}.`)
  assert.ok(errors(checkEdition({ chapters: [chapter(1, 'Act 1', paragraphs)] })).includes('split-speaker'))
})

test('a long prose paragraph is a warning, a long play paragraph an error; markup, page numbers and pictures fail', () => {
  const long = 'word '.repeat(2800)
  assert.deepEqual(errors(checkEdition({ chapters: [chapter(1, 'Penelope', [long])] })), [])
  assert.ok(errors(checkEdition({ chapters: [chapter(1, 'Act 1', [long])] }, { form: 'drama' })).includes('giant-paragraph'))
  const dirty = { chapters: [chapter(1, 'Chapter 1', ['He said &rsquo;no&rsquo;.', 'Text [Pg 12] more.', '[Illustration: The Cold Lairs]', ''])] }
  assert.deepEqual(new Set(errors(checkEdition(dirty))), new Set(['markup', 'page-marker', 'illustration-tag', 'empty']))
})

test('apparatus chapters and a single-chapter long book fail', () => {
  assert.ok(errors(checkEdition({ chapters: [chapter(1, 'Contents', ['One', 'Two']), chapter(2, 'One', ['Text of the chapter.'])] })).includes('apparatus-chapter'))
  assert.ok(errors(checkEdition({ chapters: [chapter(1, 'Section 1', Array.from({ length: 400 }, () => 'word '.repeat(80)))] })).includes('unsplit-book'))
})

test('classification: a form outside its House, a placeholder description and missing fields fail', () => {
  const ok = { form: 'drama', era: 'early-modern', year: 1604, houseIds: ['drama'], shelfIds: ['modern-drama'], description: 'A Wittenberg scholar sells his soul.' }
  assert.deepEqual(errors(checkClassification(ok)), [])
  assert.ok(errors(checkClassification({ ...ok, form: 'philosophy', houseIds: ['novel'], shelfIds: ['english-novels'] })).includes('classification'))
  assert.ok(errors(checkClassification({ ...ok, description: 'Public-domain text from Project Gutenberg.' })).includes('description'))
  assert.ok(errors(checkClassification({ ...ok, era: null })).includes('classification'))
})

test('a content package needs its introduction page and taxonomy; a public-book repair needs records', () => {
  const dir = mkdtempSync(join(tmpdir(), 'treatment-'))
  try {
    mkdirSync(join(dir, 'editions'))
    writeFileSync(join(dir, 'editions', 'x-original-en.json'), JSON.stringify({ chapters: [chapter(1, 'One', ['Text.'])] }))
    assert.ok(errors(checkPackageFrontMatter(dir)).includes('front-matter'))
    for (const [path, body] of [['book-copy.json', '{"books":[{"id":"x","opening":"…"}]}'], ['intro-data/x.json', '{}'], ['primer/x.en.json', '{}'], ['author-image.json', '{}'], ['taxonomy.md', 'House: Fiction']]) {
      mkdirSync(join(dir, path, '..'), { recursive: true })
      writeFileSync(join(dir, path), body)
    }
    assert.deepEqual(errors(checkPackageFrontMatter(dir)), [])

    const repair = mkdtempSync(join(tmpdir(), 'repair-'))
    mkdirSync(join(repair, 'editions'))
    writeFileSync(join(repair, 'treatment.json'), JSON.stringify({ kind: 'public-book-repair' }))
    writeFileSync(join(repair, 'editions', 'pd-pg-1-original-en.json'), JSON.stringify({ chapters: [chapter(1, 'One', ['Text.'])] }))
    writeFileSync(join(repair, 'metadata.json'), JSON.stringify({ books: [{ id: 'pd-pg-1', form: 'novel', era: 'modern', year: 1850, houseIds: ['novel'], shelfIds: ['english-novels'], description: 'Public-domain text from Project Gutenberg.' }] }))
    assert.deepEqual(errors(checkPackageFrontMatter(repair)), ['description'])
    rmSync(repair, { recursive: true, force: true })
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('a change is read for edition files and packages only', () => {
  const { editions, packages } = changedTargets(['app/src/lab/LabApp.tsx', 'docs/x.md', 'app/public/data/editions/no-such-book-original-en.json'])
  assert.equal(editions.size, 0)
  assert.equal(packages.length, 0)
})

test('a public-book repair fails when its r2/ copies disagree with metadata.json on title or author', () => {
  const dir = mkdtempSync(join(tmpdir(), 'repair-r2-'))
  try {
    mkdirSync(join(dir, 'r2'))
    const book = { id: 'pd-pg-1257', title: 'The Three Musketeers', author: 'Alexandre Dumas' }
    const stale = { id: 'pd-pg-1257', title: 'The three musketeers', author: 'Alexandre Dumas' }
    writeFileSync(join(dir, 'r2', 'pd-pg-1257.meta-book-entry.json'), JSON.stringify({ book: stale, entry: stale }))
    writeFileSync(join(dir, 'r2', 'index-entries.json'), JSON.stringify({ entries: [stale] }))
    const found = checkRepairCopies(dir, [book])
    assert.equal(found.length, 3)
    assert.ok(found.every(f => f.rule === 'r2-agreement' && f.level === 'error'))
    writeFileSync(join(dir, 'r2', 'pd-pg-1257.meta-book-entry.json'), JSON.stringify({ book, entry: book }))
    writeFileSync(join(dir, 'r2', 'index-entries.json'), JSON.stringify({ entries: [book] }))
    assert.deepEqual(checkRepairCopies(dir, [book]), [])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
