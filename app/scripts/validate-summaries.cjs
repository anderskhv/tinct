#!/usr/bin/env node
/**
 * Checks pre-made summaries files (src/premadeSummaries.ts) against their editions. No AI call, no network.
 *
 *   node scripts/validate-summaries.cjs                          # every file in public/data/summaries/
 *   node scripts/validate-summaries.cjs public/data/summaries/bible-kjv-en.json
 *   node scripts/validate-summaries.cjs --plan bible kjv-en      # the whole book's Summary unit ids to write
 *
 * Errors (exit 1): a file that is not for a library book and edition, a language that does not match its name, a
 * prompt version that is not production's, a chapter the edition does not have, beats that production would not
 * return as written (parseChapterNotesBeats), and the Standard-length rules of chapterNotesSystem: "in brief" 2–4
 * beats (3 asked), texts at most two sentences and 28 words; Primer exactly three beats titled "In …",
 * "How it's built", "Watch for", texts at most 35, 42 and 25 words, the last one sentence; every title two to five
 * words without quotation marks. Summary entries: a unit of the edition that does not cross a part, at most one
 * sentence of 25 words for a chapter or two of 45 for a group. `bookSummary` (the title page's whole-book Summary,
 * written by hand): "whole" or a book of the Bible, one to four paragraphs of at most 700 characters. Warnings: not three "in brief" beats, a verb the
 * prompts forbid, "we"/"us", a Summary unit the whole-book plan never asks for.
 */
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { buildSync } = require('esbuild')

const APP = path.resolve(__dirname, '..')
const DIR = path.join(APP, 'public/data/summaries')

function loadModules() {
  const entry = `
    export { BOOKS } from './src/data/bookRegistry'
    export { catchUpUnits, catchUpPlan, catchUpFindUnit, catchUpCrossesParts, CATCH_UP_CHAPTER_LIMIT, CATCH_UP_BLOCK_LIMIT, CATCH_UP_PROMPT_VERSION } from './src/catchUp'
    export { CHAPTER_NOTES_PROMPT_VERSIONS, parseChapterNotesBeats } from './src/chapterNotes'
    export { PREMADE_SUMMARIES_FORMAT, PREMADE_SUMMARIES_LENGTH, premadeBookSummary } from './src/premadeSummaries'
    export { isUsableRecapSummary } from './src/recapSummary'
    export { entryFits, entrySentences, entryWordCount } from './src/worker/lib/entryLength'
    export { editionLanguage } from './src/i18n/languages'
  `
  const out = buildSync({ stdin: { contents: entry, resolveDir: APP, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent', loader: { '.wasm': 'empty' } })
  const file = path.join(os.tmpdir(), `validate-summaries-${process.pid}.cjs`)
  fs.writeFileSync(file, out.outputFiles[0].text)
  try { return require(file) } finally { fs.rmSync(file, { force: true }) }
}

const readJson = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) } catch { return null } }

/** The edition's chapters as the reader plans its Summary with them (labSource.ts), and its sections. */
function loadEdition(bookId, editionKey) {
  const id = `${bookId}-${editionKey}`
  const manifest = readJson(path.join(APP, 'public/data/editions-chapters', id, 'manifest.json'))
  if (manifest && Array.isArray(manifest.chapters) && manifest.chapters.length) {
    return { chapters: manifest.chapters.map(c => ({ number: c.number, title: c.title, ...(c.wordCount ? { wordCount: c.wordCount } : {}), ...(c.paragraphCount ? { paragraphCount: c.paragraphCount } : {}) })), sections: manifest.sections }
  }
  const whole = readJson(path.join(APP, 'public/data/editions', `${id}.json`))
  if (!whole || !Array.isArray(whole.chapters)) return null
  return {
    chapters: whole.chapters.map((c, i) => {
      const paragraphs = Array.isArray(c.paragraphs) ? c.paragraphs.map(p => (typeof p === 'string' ? p : p?.text ?? '')) : []
      return { number: typeof c.number === 'number' ? c.number : i + 1, title: c.title || `Chapter ${i + 1}`, wordCount: paragraphs.join(' ').trim().split(/\s+/).filter(Boolean).length, paragraphCount: paragraphs.length }
    }),
    sections: whole.sections,
  }
}

function summaryPlan(m, book, editionKey, edition) {
  const units = m.catchUpUnits({ title: book.title, chapters: edition.chapters, sections: edition.sections, bible: book.id === 'bible' })
  const last = edition.chapters[edition.chapters.length - 1]
  return { units, plan: m.catchUpPlan({ bookId: book.id, editionKey, bookTitle: book.title, units, chapters: edition.chapters, chapterNumber: last.number, wholeBook: true }) }
}

const QUOTES = /["“”„«»]/
const words = text => text.trim().split(/\s+/).filter(Boolean).length
const FORBIDDEN = { end: ['list', 'record', 'document', 'establish', 'detail'], primer: ['list', 'record', 'document', 'establish', 'detail', 'reveal', 'examine'] }
const forbidden = (kind, text) => FORBIDDEN[kind].filter(verb => new RegExp(`\\b${verb}(s|es|ed|d|ing)?\\b`, 'i').test(text))

function validate(m, file) {
  const errors = [], warnings = []
  const name = path.basename(file)
  const data = readJson(file)
  if (!data) return { errors: [`${name}: not JSON`], warnings }
  const book = m.BOOKS.find(b => b.id === data.bookId)
  const edition = book?.editions?.find(e => e.key === data.editionKey)
  if (!book || !edition) return { errors: [`${name}: ${data.bookId}/${data.editionKey} is not a library book and edition`], warnings }
  const own = m.editionLanguage(book.id, edition.key)
  const expected = `${book.id}-${edition.key}${data.language === own ? '' : `-${data.language}`}.json`
  if (name !== expected) errors.push(`${name}: should be named ${expected} (language ${data.language}, edition language ${own})`)
  if (data.format !== m.PREMADE_SUMMARIES_FORMAT) errors.push(`${name}: format must be ${m.PREMADE_SUMMARIES_FORMAT}`)
  if (data.length !== m.PREMADE_SUMMARIES_LENGTH) errors.push(`${name}: length must be ${m.PREMADE_SUMMARIES_LENGTH}`)
  const versions = data.promptVersions || {}
  const current = { end: m.CHAPTER_NOTES_PROMPT_VERSIONS.end, primer: m.CHAPTER_NOTES_PROMPT_VERSIONS.primer, summary: m.CATCH_UP_PROMPT_VERSION }
  const editionData = loadEdition(book.id, edition.key)
  if (!editionData) return { errors: [...errors, `${name}: no edition data for ${book.id}-${edition.key}`], warnings }
  const numbers = new Set(editionData.chapters.map(c => c.number))
  const known = Object.keys(data).filter(key => !['format', 'bookId', 'editionKey', 'language', 'length', 'promptVersions', 'chapters', 'summary', 'bookSummary'].includes(key))
  if (known.length) errors.push(`${name}: unknown fields ${known.join(', ')}`)

  for (const [chapter, cards] of Object.entries(data.chapters || {})) {
    const where = `${name} chapter ${chapter}`
    if (!/^\d+$/.test(chapter) || !numbers.has(Number(chapter))) { errors.push(`${where}: the edition has no such chapter`); continue }
    for (const [kind, card] of Object.entries(cards || {})) {
      if (kind !== 'end' && kind !== 'primer') { errors.push(`${where}: unknown kind ${kind}`); continue }
      if (versions[kind] !== current[kind]) { errors.push(`${where} ${kind}: promptVersions.${kind} is ${versions[kind] ?? 'missing'}, production is ${current[kind]}`); continue }
      const beats = card?.beats
      const parsed = m.parseChapterNotesBeats(card, 4)
      if (!Array.isArray(beats) || !parsed || JSON.stringify(parsed) !== JSON.stringify(beats.map(b => ({ title: b?.title, text: b?.text }))) || beats.some(b => Object.keys(b || {}).some(k => k !== 'title' && k !== 'text'))) {
        errors.push(`${where} ${kind}: beats are not exactly what production returns (1–4 beats of {title, text}, trimmed single-spaced text, titles ≤ 60 and texts ≤ 700 characters)`)
        continue
      }
      beats.forEach((beat, i) => {
        const at = `${where} ${kind} beat ${i + 1}`
        if (words(beat.title) < 2 || words(beat.title) > 5) errors.push(`${at}: title "${beat.title}" must be two to five words`)
        if (QUOTES.test(beat.title)) errors.push(`${at}: no quotation marks in titles`)
        const bad = forbidden(kind, beat.text)
        if (bad.length) warnings.push(`${at}: avoid ${bad.join(', ')}`)
        if (/\b(we|us)\b/i.test(beat.text)) warnings.push(`${at}: no "we" or "us"`)
      })
      if (kind === 'end') {
        if (beats.length < 2 || beats.length > 4) errors.push(`${where} end: 2–4 beats, has ${beats.length}`)
        else if (beats.length !== 3) warnings.push(`${where} end: Standard asks for three beats, has ${beats.length}`)
        beats.forEach((beat, i) => {
          if (m.entryWordCount(beat.text) > 28) errors.push(`${where} end beat ${i + 1}: at most 28 words, has ${m.entryWordCount(beat.text)}`)
          if (m.entrySentences(beat.text).length > 2) errors.push(`${where} end beat ${i + 1}: one or two sentences`)
        })
      } else {
        if (beats.length !== 3) { errors.push(`${where} primer: exactly three beats, has ${beats.length}`); continue }
        if (!/^In \S/.test(beats[0].title)) errors.push(`${where} primer: the first title is "In <book>", has "${beats[0].title}"`)
        if (beats[1].title !== "How it's built") errors.push(`${where} primer: the second title is "How it's built", has "${beats[1].title}"`)
        if (beats[2].title !== 'Watch for') errors.push(`${where} primer: the third title is "Watch for", has "${beats[2].title}"`)
        const limits = [35, 42, 25]
        beats.forEach((beat, i) => { if (m.entryWordCount(beat.text) > limits[i]) errors.push(`${where} primer beat ${i + 1}: at most ${limits[i]} words, has ${m.entryWordCount(beat.text)}`) })
        if (m.entrySentences(beats[2].text).length > 1) errors.push(`${where} primer beat 3: one sentence`)
      }
    }
  }

  if (data.summary && Object.keys(data.summary).length) {
    if (versions.summary !== current.summary) errors.push(`${name} summary: promptVersions.summary is ${versions.summary ?? 'missing'}, production is ${current.summary}`)
    const { units, plan } = summaryPlan(m, book, edition.key, editionData)
    const planned = new Set(plan.map(entry => entry.request.unitId))
    for (const [unitId, text] of Object.entries(data.summary)) {
      const where = `${name} summary ${unitId}`
      const unit = m.catchUpFindUnit(units, editionData.chapters, unitId)
      if (!unit) { errors.push(`${where}: no such unit in the edition`); continue }
      if (unit.kind === 'range' && m.catchUpCrossesParts(units, unit.chapters)) { errors.push(`${where}: a group never crosses a part or book`); continue }
      if (!m.isUsableRecapSummary(text)) { errors.push(`${where}: not a summary`); continue }
      const limit = unit.chapters.length > 1 ? m.CATCH_UP_BLOCK_LIMIT : m.CATCH_UP_CHAPTER_LIMIT
      if (!m.entryFits(text, limit)) errors.push(`${where}: at most ${limit.sentences} sentence(s) and ${limit.words} words, has ${m.entrySentences(text).length} and ${m.entryWordCount(text)}`)
      if (!planned.has(unitId)) warnings.push(`${where}: the whole book's Summary never asks for this unit (see --plan)`)
    }
  }
  // The title page's whole-book Summary, written by hand (worker/lib/bookSummary.ts): tied to no prompt version.
  for (const [slug, paragraphs] of Object.entries(data.bookSummary || {})) {
    const where = `${name} bookSummary ${slug}`
    if (slug !== 'whole' && !/^book-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { errors.push(`${where}: the key is "whole" or "book-<name>" (bookScopeSlug)`); continue }
    if (slug !== 'whole' && book.id !== 'bible') { errors.push(`${where}: only the Bible has books of its own`); continue }
    const beats = m.premadeBookSummary(data, slug, book.title)
    if (!beats) { errors.push(`${where}: one to four non-empty paragraphs`); continue }
    if (beats.some((beat, i) => beat.text !== String(paragraphs[i]).replace(/\s+/g, ' ').trim())) errors.push(`${where}: a paragraph is longer than a card holds (700 characters)`)
    const words = beats.reduce((sum, beat) => sum + m.entryWordCount(beat.text), 0)
    if (words < 100 || words > 260) warnings.push(`${where}: ${words} words; a summary is about 150 to 220`)
  }
  return { errors, warnings }
}

function main() {
  const args = process.argv.slice(2)
  const m = loadModules()
  if (args[0] === '--plan') {
    const [bookId, editionKey] = args.slice(1)
    const book = m.BOOKS.find(b => b.id === bookId)
    const edition = book && loadEdition(bookId, editionKey)
    if (!book || !edition) { console.error(`No library edition ${bookId}-${editionKey}`); process.exit(1) }
    const { plan } = summaryPlan(m, book, editionKey, edition)
    for (const entry of plan) {
      const limit = entry.chapters.length > 1 ? m.CATCH_UP_BLOCK_LIMIT : m.CATCH_UP_CHAPTER_LIMIT
      console.log(JSON.stringify({ unitId: entry.request.unitId, title: entry.title, chapters: [entry.chapters[0], entry.chapters[entry.chapters.length - 1]], sentences: limit.sentences, words: limit.words }))
    }
    console.error(`${plan.length} entries (catch-up prompt ${m.CATCH_UP_PROMPT_VERSION})`)
    return
  }
  const files = args.length ? args.map(file => path.resolve(file)) : (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(name => name.endsWith('.json')).map(name => path.join(DIR, name)) : [])
  let failed = false
  for (const file of files) {
    const { errors, warnings } = validate(m, file)
    for (const line of errors) console.log(`error   ${line}`)
    for (const line of warnings) console.log(`warning ${line}`)
    console.log(`${errors.length ? 'FAIL' : 'ok  '}    ${path.relative(APP, file)}: ${errors.length} error(s), ${warnings.length} warning(s)`)
    if (errors.length) failed = true
  }
  if (!files.length) console.log('No summaries files.')
  process.exit(failed ? 1 : 0)
}

main()
