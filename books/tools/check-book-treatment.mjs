#!/usr/bin/env node
// The full Tinct treatment gate (books/TREATMENT.md): fails a book that misses it.
//
//   node books/tools/check-book-treatment.mjs --edition <file.json> [--form drama|verse|prose]
//   node books/tools/check-book-treatment.mjs --package books/wip/<book>      a content package: its editions and front matter
//   node books/tools/check-book-treatment.mjs --registry <bookId>              a published book: editions, front matter, classification
//   node books/tools/check-book-treatment.mjs --public <dir>                   added books ("Add to Tinct"): <dir>/<id>.meta.json
//                                                                              and <dir>/<id>-original-en.json, as the live routes serve them
//   node books/tools/check-book-treatment.mjs --changed [--base <ref>]          CI: every book a change touches (git diff <base>..HEAD,
//                                                                              default HEAD^1, a pull request's merge commit)
//   add --json for machine-readable findings, --warnings to print warnings too.
//
// Exit 1 when any finding is an error. Read-only; no dependencies; nothing is fetched. Errors are things the treatment
// never allows (Gutenberg boilerplate, markup, a play run into one paragraph, a printed contents, missing front matter or
// classification); warnings are for an editor to look at. Rules and their reasons: RULES below and books/TREATMENT.md.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const APP = join(ROOT, 'app')

export const RULES = {
  boilerplate: 'Project Gutenberg / Wikisource / producer text left in the book (licence, "Transcriber’s Note", "E-Text", "Produced by", cover-art notices).',
  markup: 'Raw HTML tags or character entities in the text (&amp;, &nbsp;, &#8212;, <i>, <br>).',
  'page-marker': 'Printed page numbers or page anchors in the text ([Pg 12], {12}, [Page 12]).',
  'footnote-marker': 'Bracketed note calls or "[Footnote …]" blocks inside the reading text (warning).',
  'illustration-tag': 'Gutenberg "[Illustration …]" placeholders in the text.',
  empty: 'An empty chapter, title or paragraph.',
  'apparatus-chapter': 'A chapter that is apparatus, not the book: contents, index, transcriber’s notes, list of illustrations (a notes chapter: warning).',
  'printed-contents': 'The printed contents (three or more other chapters’ titles in a row) left inside a chapter.',
  'flattened-play': 'Several speeches run together in one paragraph ("… end. FAUSTUS. Settle … WAGNER. …").',
  'split-speaker': 'A speaker’s name set as its own paragraph above the speech ("NORA." / "Hide the Christmas Tree …").',
  'giant-paragraph': 'A paragraph longer than any page (a whole scene, poem or chapter in one paragraph).',
  'unsplit-book': 'A long book in one chapter: no chapter, act, scene or poem structure.',
  'giant-chapter': 'A chapter far longer than a reading session (warning).',
  'tiny-chapters': 'Many chapters of a few words: headings, part titles or notes cut into chapters of their own.',
  'stage-direction': 'A stage direction not set apart in brackets or italics (warning).',
  'flattened-verse': 'Verse lines run together into prose (warning).',
  typography: 'Typewriter typography: -- for a dash, straight quotes beside curly ones (warning).',
  'front-matter': 'The introduction page parts are missing: reviewed copy, intro data, primer, opening line, author portrait.',
  classification: 'House, Shelf, form or era missing, or a form placed in another House (a play outside Drama, an essay on a Fiction shelf).',
  description: 'The library description is a placeholder ("Public-domain text from Project Gutenberg.") or missing.',
}

// ---------- Edition text ----------

const BOILERPLATE = [
  /project gutenberg/i, /gutenberg(?:-tm|™)/i, /\bwww\.gutenberg\.(?:org|net)\b/i, /\*{3}\s*(?:start|end) of (?:the|this) /i,
  /\btranscriber[’']?s?\s+notes?\b/i, /\b(?:original )?comments on the preparation of the e-?text\b/i, /\bthis e-?text\b/i, /\be-?text (?:edition|version)\b/i,
  /^produced by\b/i, /\bdistributed proofread(?:ing|ers)\b/i, /\bnew original cover art included with this ebook\b/i,
  /\bthis ebook is for the use of anyone\b/i, /^(?:release date|posting date|last updated):/i, /\bexported from wikisource\b/i,
]
const MARKUP = /&(?:[a-z][a-z0-9]{1,7}|#\d{2,6}|#x[0-9a-f]{2,5});|<\/?(?:p|br|i|em|b|strong|span|div|a|sup|sub|small)\b[^>]*>/i
const PAGE_MARKER = /\[(?:Pg|Page|p\.)\s*[\divxlc]+\]|\{\d{1,4}\}/i
const FOOTNOTE_MARKER = /\[Footnote\b|\[(?:\d{1,3}|[A-Z])\](?!\S*\])/
const ILLUSTRATION = /\[Illustrations?(?:[:.\]]|\s)/i
const APPARATUS_TITLE = /^(?:transcriber[’']?s? notes?|(?:table of )?contents|index|list of (?:illustrations|plates)|illustrations)[.:]?$/i
/** The book's own notes gathered at its end: kept, but the treatment sets them as glosses or drops an editor's collation. */
const NOTES_TITLE = /^(?:(?:foot|end)\s*notes?|notes)[.:]?$/i
const SPEAKER_LABEL = /^(?:[A-Z][A-Z’'-]+(?:\s+(?:OF|THE|DE|LA|[A-Z][A-Z’'-]+)){0,3})\.$/
const INLINE_SPEAKER = /[.!?\]]\s+([A-Z][A-Z’'-]{2,}(?:\s+[A-Z][A-Z’'-]{2,}){0,2})\.\s+(?=[A-Z[_])/g
const STAGE = /^(?:enter|exit|exeunt|re-enter|manet|manent)\b/i
const PLACEHOLDER = /^(?:public-domain text from project gutenberg|text from wikisource)/i

const plain = text => String(text ?? '').replace(/(^|\s)_|_(\s|$)/g, '$1$2')
const words = text => plain(text).split(/\s+/).filter(Boolean).length
const norm = text => plain(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** A play: twenty speeches or more opening on their speaker, by three speakers or more (as lab/labVerseLines.ts isPlayText). */
function looksLikePlay(paragraphs) {
  const speakers = new Map()
  let speeches = 0
  for (const text of paragraphs) {
    const match = /^([A-Z][A-Z’'-]+(?:\s+[A-Z][A-Z’'-]+){0,2})\.\s+\S/.exec(plain(text))
    if (!match || /^(?:ACT|SCENE|CHAPTER|PART|BOOK|ENTER|EXIT|EXEUNT|[IVXLC]+)$/.test(match[1])) continue
    speeches += 1
    speakers.set(match[1], (speakers.get(match[1]) ?? 0) + 1)
  }
  return speeches >= 20 && [...speakers.values()].filter(count => count >= 3).length >= 3
}

/**
 * Findings for one edition file ({ chapters: [{ number, title, paragraphs, kinds? }] }).
 * `form`: 'drama' | 'verse' | 'prose' (default: read from the text).
 */
export function checkEdition(edition, { form, label = 'edition' } = {}) {
  const findings = []
  const add = (rule, level, where, message) => findings.push({ rule, level, where: `${label}${where ? ` ${where}` : ''}`, message })
  const chapters = Array.isArray(edition?.chapters) ? edition.chapters : null
  if (!chapters || !chapters.length) { add('empty', 'error', '', 'no chapters'); return findings }
  const all = chapters.flatMap(chapter => Array.isArray(chapter.paragraphs) ? chapter.paragraphs : [])
  // Speakers set as paragraphs of their own still make a play: three names, each above five speeches or more.
  const labels = new Map()
  for (const text of all) { const label = plain(text).trim(); if (SPEAKER_LABEL.test(label)) labels.set(label, (labels.get(label) ?? 0) + 1) }
  const labelledPlay = [...labels.values()].filter(count => count >= 5).length >= 3
  const drama = form ? form === 'drama' : looksLikePlay(all) || labelledPlay
  const verse = form ? form === 'verse' : all.filter(text => String(text).includes('\n')).length >= all.length * 0.6
  const titles = chapters.map(chapter => norm(chapter.title))
  const totalWords = all.reduce((sum, text) => sum + words(text), 0)
  let tiny = 0
  let splitSpeakers = 0
  let straight = 0
  let curly = 0

  chapters.forEach((chapter, c) => {
    const at = `ch ${chapter.number ?? c + 1}`
    const paragraphs = Array.isArray(chapter.paragraphs) ? chapter.paragraphs : []
    const title = String(chapter.title ?? '').trim()
    if (!title) add('empty', 'error', at, 'chapter without a title')
    if (!paragraphs.length) add('empty', 'error', at, `chapter “${title}” has no paragraphs`)
    if (APPARATUS_TITLE.test(plain(title))) add('apparatus-chapter', 'error', at, `“${title}” is apparatus, not a chapter of the book`)
    else if (NOTES_TITLE.test(plain(title))) add('apparatus-chapter', 'warning', at, `“${title}”: notes as a chapter (gloss them in place, or drop an editor’s collation notes)`)
    for (const pattern of BOILERPLATE) if (pattern.test(title)) add('boilerplate', 'error', at, `title “${title}”`)
    const chapterWords = paragraphs.reduce((sum, text) => sum + words(text), 0)
    if (chapterWords > 40000) add('giant-chapter', 'warning', at, `${chapterWords} words in one chapter`)
    if (chapterWords < 25 && c > 0 && c < chapters.length - 1) tiny += 1

    // The printed contents: three or more short paragraphs in a row naming other chapters.
    const others = new Set(titles.filter((_, i) => i !== c).filter(Boolean))
    let run = 0
    for (const text of paragraphs) {
      if (words(text) <= 14 && others.has(norm(text))) { run += 1; if (run === 3) add('printed-contents', 'error', at, `a printed contents (“${plain(text).slice(0, 40)}” …)`) }
      else run = 0
    }

    paragraphs.forEach((raw, p) => {
      const text = String(raw ?? '')
      const where = `${at} ¶${p}`
      if (!text.trim()) { add('empty', 'error', where, 'empty paragraph'); return }
      for (const pattern of BOILERPLATE) if (pattern.test(text)) { add('boilerplate', 'error', where, `“${text.slice(0, 80)}”`); break }
      if (MARKUP.test(text)) add('markup', 'error', where, `“${(MARKUP.exec(text) || [''])[0]}”`)
      if (PAGE_MARKER.test(text)) add('page-marker', 'error', where, `“${(PAGE_MARKER.exec(text) || [''])[0]}”`)
      if (FOOTNOTE_MARKER.test(text)) add('footnote-marker', 'warning', where, `“${(FOOTNOTE_MARKER.exec(text) || [''])[0]}”`)
      if (ILLUSTRATION.test(text)) add('illustration-tag', 'error', where, `“${text.slice(0, 60)}”`)
      // Prose may run long (Molly Bloom, a letter); a play's or a poem's paragraph never should.
      if (text.length > 20000) add('giant-paragraph', 'error', where, `${text.length} characters in one paragraph`)
      else if (text.length > 12000 && !drama && !verse) add('giant-paragraph', 'warning', where, `${text.length} characters in one paragraph`)
      else if (text.length > 6000 && (drama || verse)) add('giant-paragraph', 'error', where, `${text.length} characters in one paragraph of a ${drama ? 'play' : 'poem'}`)
      const inline = [...plain(text).matchAll(INLINE_SPEAKER)].filter(match => !/^(?:MR|MRS|DR|ST|NO|VOL|CH|CHAP|ACT|SCENE)$/.test(match[1]))
      if (inline.length >= (drama ? 3 : 10)) add('flattened-play', 'error', where, `${inline.length + 1} speeches in one paragraph (${inline.slice(0, 3).map(match => match[1]).join(', ')} …)`)
      if (drama && (labels.get(plain(text).trim()) ?? 0) >= 5 && p + 1 < paragraphs.length && !SPEAKER_LABEL.test(plain(paragraphs[p + 1]).trim()) && words(paragraphs[p + 1]) > 3 && !/^_?\[/.test(String(paragraphs[p + 1]).trim())) splitSpeakers += 1
      if (drama && STAGE.test(plain(text)) && words(text) <= 30 && !/^[_[(]/.test(text.trim())) add('stage-direction', 'warning', where, `“${text.slice(0, 50)}” is not set apart`)
      if (verse && !text.includes('\n') && text.length > 400 && (text.match(/[,;:] [A-Z]/g) || []).length >= 6) add('flattened-verse', 'warning', where, 'verse lines run together')
      if (/(?<!-)--(?!-)/.test(text)) add('typography', 'warning', where, '"--" for a dash')
      straight += (text.match(/"/g) || []).length
      curly += (text.match(/[“”]/g) || []).length
    })
  })
  if (splitSpeakers >= 10) add('split-speaker', 'error', '', `${splitSpeakers} speeches have their speaker as a paragraph of its own`)
  if (chapters.length === 1 && totalWords > 30000) add('unsplit-book', 'error', '', `${totalWords} words in a single chapter`)
  if (chapters.length >= 8 && tiny / chapters.length > 0.25) add('tiny-chapters', 'error', '', `${tiny} of ${chapters.length} chapters have under 25 words`)
  else if (tiny >= 3) add('tiny-chapters', 'warning', '', `${tiny} chapters under 25 words`)
  if (straight && curly) add('typography', 'warning', '', `${straight} straight double quotes beside ${curly} curly ones`)
  return findings
}

// ---------- Classification and description ----------

/** The Houses each form belongs in (src/data/libraryTaxonomy.ts LIBRARY_FORMS; worker/lib/publicBookClassify.ts). */
export const FORM_HOUSES = {
  drama: ['drama'], tragedy: ['drama'], comedy: ['drama'], history: ['history', 'strategy', 'politics'],
  novel: ['novel'], 'short-stories': ['novel'], stories: ['novel'], fiction: ['novel'],
  epic: ['epic'], poetry: ['epic'], verse: ['epic'],
  philosophy: ['philosophy', 'politics', 'scripture'], essay: ['philosophy', 'politics', 'history'], essays: ['philosophy', 'politics', 'history'],
  political: ['politics'], politics: ['politics'], scripture: ['scripture'], devotional: ['scripture'], strategy: ['strategy'],
  memoir: ['history'], autobiography: ['history'], science: ['history', 'philosophy'], psychology: ['philosophy'],
}

/** Findings for a book's library record: { form, era, houseIds, shelfIds, description }. */
export function checkClassification(meta, { label = 'book' } = {}) {
  const findings = []
  const add = (rule, level, message) => findings.push({ rule, level, where: label, message })
  if (!meta) { add('classification', 'error', 'no library record'); return findings }
  if (!meta.form) add('classification', 'error', 'no form')
  if (!meta.era) add('classification', 'error', 'no era')
  if (!meta.houseIds?.length) add('classification', 'error', 'no House')
  if (!meta.shelfIds?.length) add('classification', 'error', 'no Shelf')
  const houses = FORM_HOUSES[meta.form]
  if (houses && meta.houseIds?.length && !meta.houseIds.some(house => houses.includes(house))) add('classification', 'error', `form “${meta.form}” placed in ${meta.houseIds.join(', ')}`)
  if (meta.year == null || meta.year === '') add('classification', 'warning', 'no year')
  const description = String(meta.description ?? '').trim()
  if (!description || PLACEHOLDER.test(description)) add('description', 'error', `placeholder description “${description.slice(0, 50)}”`)
  return findings
}

// ---------- Front matter (the introduction page) ----------

const json = path => JSON.parse(readFileSync(path, 'utf8'))
const LIB = join(APP, 'public/lab/library_2')

/** Every reviewed copy row (featured and remaining), by id. */
function reviewedCopy() {
  const ids = new Set()
  for (const file of ['books/wip/featured-content-20260929/featured-copy.json', 'books/wip/remaining-content-20260929/book-copy.json']) {
    const path = join(ROOT, file)
    if (!existsSync(path)) continue
    const data = json(path)
    for (const row of Array.isArray(data) ? data : data.books ?? []) if (row?.id) ids.add(row.id)
  }
  return ids
}

/** Findings for a published (registry) book's introduction page and library record. */
export function checkRegistryFrontMatter(bookId) {
  const findings = []
  const add = (rule, level, message) => findings.push({ rule, level, where: bookId, message })
  if (!reviewedCopy().has(bookId)) add('front-matter', 'error', 'no reviewed introduction copy (featured-copy.json / book-copy.json)')
  if (!existsSync(join(LIB, 'intro-data', `${bookId}.json`))) add('front-matter', 'error', 'no intro-data')
  if (!existsSync(join(LIB, 'primer-data', `${bookId}.en.json`))) add('front-matter', 'error', 'no English primer')
  const openers = json(join(LIB, 'book-openers.json')).books ?? []
  if (!openers.some(row => row.workId === bookId || row.bookId === bookId)) add('front-matter', 'error', 'no opening line (book-openers.json)')
  const images = json(join(LIB, 'author-images.json')).books ?? []
  if (!images.some(row => row.bookId === bookId && row.imageIds?.length)) add('front-matter', 'error', 'no author portrait (author-images.json)')
  const taxonomy = readFileSync(join(APP, 'src/data/libraryTaxonomy.ts'), 'utf8')
  const record = new RegExp(`"id": "${bookId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}",[\\s\\S]*?"shelves": \\[([^\\]]*)\\]`).exec(taxonomy)
  if (!record) add('classification', 'error', 'not in the library taxonomy (LIBRARY_BOOK_META)')
  else {
    const block = record[0]
    if (!/"form": "[^"]+"/.test(block)) add('classification', 'error', 'no form')
    if (!/"era": "[^"]+"/.test(block)) add('classification', 'error', 'no era')
    if (!record[1].trim()) add('classification', 'error', 'no Shelf')
  }
  return findings
}

/** Findings for a content package's front matter (books/BOOK-TASK-WORKFLOW.md "Every new book gets an introduction page"). */
export function checkPackageFrontMatter(dir) {
  const findings = []
  const label = relative(ROOT, dir)
  const add = (rule, level, message) => findings.push({ rule, level, where: label, message })
  const files = listFiles(dir).map(file => relative(dir, file))
  const has = pattern => files.some(file => pattern.test(file))
  // A repair of books added through Add to Tinct (treatment.json `kind: public-book-repair`): those books have no
  // introduction page in the product, so their record is what the reader sees: every book in metadata.json is
  // checked for its House, Shelf, form, era and a real description, and every edition file must name one of them.
  const manifestPath = join(dir, 'treatment.json')
  const manifest = existsSync(manifestPath) ? json(manifestPath) : null
  if (manifest?.kind === 'public-book-repair') {
    const metaPath = join(dir, manifest.metadata ?? 'metadata.json')
    const books = existsSync(metaPath) ? json(metaPath).books ?? [] : []
    if (!books.length) add('classification', 'error', `no records in ${relative(ROOT, metaPath)}`)
    for (const book of books) findings.push(...checkClassification(book, { label: `${label} ${book.id}` }))
    const ids = new Set(books.map(book => book.id))
    for (const file of packageEditions(dir)) {
      const id = basename(file).replace(/-(original|modern)-[a-z]{2}\.json$/, '')
      if (!ids.has(id)) add('classification', 'error', `${basename(file)} has no record in metadata.json`)
    }
    findings.push(...checkRepairCopies(dir, books, label))
    return findings
  }
  if (!has(/(^|\/)(book-copy|featured-copy)\.json$/) && !has(/(^|\/)reviewed-introduction[^/]*\.(json|md)$/)) add('front-matter', 'error', 'no reviewed introduction copy (book-copy.json: author block, hook, preface)')
  if (!has(/(^|\/)intro-data\/[^/]+\.json$/)) add('front-matter', 'error', 'no intro-data/{id}.json')
  if (!has(/(^|\/)(primer|primer-data)\/[^/]+\.en\.json$/)) add('front-matter', 'error', 'no primer/{id}.en.json with suggested prerequisites')
  if (!has(/(^|\/)(opening|book-opener)[^/]*\.(json|md|txt)$/) && !copyHas(dir, files, 'opening')) add('front-matter', 'error', 'no opening line')
  if (!has(/(^|\/)(author-?(image|portrait|flap)[^/]*|portrait[^/]*)\.(json|md|jpe?g|png|webp)$/) && !copyHas(dir, files, 'portrait')) add('front-matter', 'error', 'no author portrait or its credit (or the id of the portrait to reuse)')
  if (!has(/(^|\/)taxonomy\.(md|json)$/) && !copyHas(dir, files, 'shelf')) add('classification', 'error', 'no taxonomy (House, Shelf, form, era)')
  return findings
}

/**
 * A repair package's `r2/` copies are what the release uploads, so they must say what `metadata.json` says: the title
 * and author of every book in `r2/<id>.meta-book-entry.json` (`book` and `entry`) and in `r2/index-entries.json`.
 * (16 Dec 2026: nine title and author corrections were in metadata.json but not in the copies.)
 */
export function checkRepairCopies(dir, books, label = relative(ROOT, dir)) {
  const findings = []
  const r2 = join(dir, 'r2')
  if (!existsSync(r2)) return findings
  const add = (where, message) => findings.push({ rule: 'r2-agreement', level: 'error', where, message })
  const indexPath = join(r2, 'index-entries.json')
  const index = existsSync(indexPath) ? json(indexPath) : null
  const indexById = new Map((index?.entries ?? (Array.isArray(index) ? index : [])).map(entry => [entry.id, entry]))
  for (const book of books) {
    const where = `${label} ${book.id}`
    const copyPath = join(r2, `${book.id}.meta-book-entry.json`)
    const copies = []
    if (existsSync(copyPath)) {
      const copy = json(copyPath)
      copies.push([`r2/${book.id}.meta-book-entry.json book`, copy.book], [`r2/${book.id}.meta-book-entry.json entry`, copy.entry])
    } else add(where, `no r2/${book.id}.meta-book-entry.json`)
    if (index) {
      if (indexById.has(book.id)) copies.push(['r2/index-entries.json', indexById.get(book.id)])
      else add(where, 'no entry in r2/index-entries.json')
    }
    for (const [name, record] of copies) {
      for (const field of ['title', 'author']) {
        if (book[field] === undefined) continue
        if (record?.[field] !== book[field]) add(where, `${name} ${field} "${record?.[field]}" differs from metadata.json "${book[field]}"`)
      }
    }
  }
  return findings
}

function copyHas(dir, files, key) {
  return files.filter(file => /\.(json|md)$/.test(file) && !/(^|\/)(editions|batches|review|source|raw)\//.test(file)).some(file => {
    try { return new RegExp(`"?${key}`, 'i').test(readFileSync(join(dir, file), 'utf8')) } catch { return false }
  })
}

function listFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out.push(...listFiles(path))
    else out.push(path)
  }
  return out
}

// ---------- What a change touches ----------

const EDITION_FILE = /^app\/public\/data\/editions\/(.+)-((?:original|modern|verse|translation)-[a-z]{2}(?:-[a-z0-9]+)?)\.json$/
const WIP = /^books\/wip\/([^/]+)\//

/** Readable edition files of a package (its editions, and finished edition files at its top). */
export function packageEditions(dir) {
  return listFiles(dir).filter(file => /\.json$/.test(file) && !/(^|\/)(batches|review|source|raw|onboarding|intro-data|primer|primer-data)\//.test(relative(dir, file))).filter(file => {
    if (!/-(original|modern)-[a-z]{2}\.json$/.test(basename(file))) return false
    try { const data = json(file); return Array.isArray(data?.chapters) && data.chapters.every(chapter => Array.isArray(chapter?.paragraphs)) } catch { return false }
  })
}

/** Registry book ids that are live (app/src/data/bookRegistry.ts BOOKS) with their forms (drama for plays). */
function registryBooks() {
  const source = readFileSync(join(APP, 'src/data/bookRegistry.ts'), 'utf8')
  const list = /export const BOOKS: Book\[\] = \[([^\]]+)\]/.exec(source)?.[1] ?? ''
  const constants = new Set(list.split(',').map(name => name.trim()).filter(Boolean))
  const ids = new Set()
  for (const match of source.matchAll(/export const ([A-Z0-9_]+): Book = \{\s*id: '([^']+)'/g)) if (constants.has(match[1])) ids.add(match[2])
  return ids
}

export function changedTargets(files) {
  const editions = new Map()
  const packages = new Set()
  for (const file of files) {
    const edition = EDITION_FILE.exec(file)
    if (edition && existsSync(join(ROOT, file))) editions.set(file, edition[1])
    const wip = WIP.exec(file)
    if (wip && existsSync(join(ROOT, 'books/wip', wip[1]))) packages.add(join(ROOT, 'books/wip', wip[1]))
  }
  return { editions, packages: [...packages] }
}

// ---------- Baseline: debts recorded before the gate, never new ones ----------

/** Findings already recorded in books/tools/treatment-baseline.json (rule + where) pass; any other error fails. */
function baseline() {
  const path = join(ROOT, 'books/tools/treatment-baseline.json')
  if (!existsSync(path)) return new Set()
  return new Set((json(path).known ?? []).map(row => `${row.rule}|${row.where}`))
}

// ---------- CLI ----------

function report(findings, { asJson, warnings }) {
  const known = baseline()
  for (const finding of findings) if (finding.level === 'error' && known.has(`${finding.rule}|${finding.where}`)) finding.level = 'known'
  const errors = findings.filter(finding => finding.level === 'error')
  if (asJson) console.log(JSON.stringify({ errors: errors.length, findings }, null, 2))
  else {
    const shown = findings.filter(finding => finding.level === 'error' || (warnings && finding.level !== 'error'))
    const byRule = new Map()
    for (const finding of shown) {
      const key = `${finding.level} ${finding.rule} · ${finding.where.split(' ')[0]}`
      if (!byRule.has(key)) byRule.set(key, [])
      byRule.get(key).push(finding)
    }
    for (const [key, list] of byRule) {
      console.log(`${key}: ${list.length}`)
      for (const finding of list.slice(0, 5)) console.log(`    ${finding.where}: ${finding.message}`)
      if (list.length > 5) console.log(`    … ${list.length - 5} more`)
    }
    console.log(errors.length ? `FAIL: ${errors.length} error(s). The treatment checklist: books/TREATMENT.md` : `ok (${findings.length - errors.length} warning(s)${warnings ? '' : '; --warnings to list'})`)
  }
  return errors.length ? 1 : 0
}

function formOf(edition, meta) {
  if (meta?.form && /drama|play|tragedy|comedy/.test(meta.form)) return 'drama'
  return undefined
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2)
  const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null }
  const asJson = args.includes('--json')
  const warnings = args.includes('--warnings')
  const findings = []
  if (opt('--edition')) {
    const file = resolve(opt('--edition'))
    findings.push(...checkEdition(json(file), { form: opt('--form') ?? undefined, label: basename(file) }))
  } else if (opt('--package')) {
    const dir = resolve(opt('--package'))
    for (const file of packageEditions(dir)) findings.push(...checkEdition(json(file), { label: relative(ROOT, file) }))
    findings.push(...checkPackageFrontMatter(dir))
  } else if (opt('--registry')) {
    const id = opt('--registry')
    for (const name of readdirSync(join(APP, 'public/data/editions'))) {
      const match = EDITION_FILE.exec(`app/public/data/editions/${name}`)
      if (match && match[1] === id) findings.push(...checkEdition(json(join(APP, 'public/data/editions', name)), { label: name }))
    }
    findings.push(...checkRegistryFrontMatter(id))
  } else if (opt('--public')) {
    const dir = resolve(opt('--public'))
    for (const name of readdirSync(dir).filter(name => name.endsWith('.meta.json')).sort()) {
      const meta = json(join(dir, name))
      const id = meta.book?.id ?? name.replace(/\.meta\.json$/, '')
      const entry = { ...meta.entry, description: meta.book?.description ?? meta.entry?.summary }
      findings.push(...checkClassification(entry, { label: id }))
      for (const edition of meta.book?.editions ?? []) {
        if (!edition.key.startsWith('original')) continue
        const file = join(dir, `${id}-${edition.key}.json`)
        if (existsSync(file)) findings.push(...checkEdition(json(file), { form: formOf(null, entry), label: id }))
      }
    }
  } else if (args.includes('--changed')) {
    const base = opt('--base') ?? 'HEAD^1'
    let files = []
    try { files = execFileSync('git', ['diff', '--name-only', '--diff-filter=AMR', base, 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean) } catch { files = [] }
    const { editions, packages } = changedTargets(files)
    const live = registryBooks()
    const books = new Set()
    for (const [file, id] of editions) {
      findings.push(...checkEdition(json(join(ROOT, file)), { label: basename(file) }))
      if (live.has(id)) books.add(id)
    }
    for (const id of books) findings.push(...checkRegistryFrontMatter(id))
    for (const dir of packages) {
      const editionFiles = packageEditions(dir)
      for (const file of editionFiles) findings.push(...checkEdition(json(file), { label: relative(ROOT, file) }))
      // A package with an edition is a book: it carries its introduction page and taxonomy.
      if (editionFiles.length) findings.push(...checkPackageFrontMatter(dir))
    }
    if (!asJson) console.log(`book treatment gate: ${editions.size} edition file(s), ${books.size} live book(s), ${packages.length} package(s) changed`)
  } else {
    console.error('usage: check-book-treatment.mjs --edition <file> | --package <dir> | --registry <id> | --public <dir> | --changed [--base <ref>]  [--json] [--warnings]')
    process.exit(2)
  }
  process.exit(report(findings, { asJson, warnings }))
}
