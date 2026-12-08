/**
 * The state page's fixtures (docs/design/reader-redesign/build/STATE-PAGE.md § 2, § 3).
 *
 * Loads the 351 frame fixtures of states/states.json and the 18 old-reader fixtures of
 * build/compare/old-reader.json, returns the fixture for an id, validates it against STATE-PAGE.md § 3,
 * and resolves what the page needs that the fixture only names: a mark set (canned_marks), a text set
 * (canned_text), a chapter given by its title, the canned files of a reader's own book and the canned AI
 * and chat answers that exist so far. The result is what serve.mjs puts in the page as
 * window.__tinctFixture. Nothing here ever reaches dist.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const APP = path.resolve(HERE, '..', '..')
export const REPO = path.resolve(APP, '..')
export const PKG = path.join(REPO, 'docs', 'design', 'reader-redesign')
export const CANNED = path.join(HERE, 'canned')
const DATA = path.join(APP, 'public', 'data')

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'))

/**
 * The app's own narration chunking (src/narration/narrationCore.ts), compiled once with esbuild, so the state page
 * answers narration requests in the sentence groups the reader plans. `await loadNarrationCore()` before
 * pageFixture(); without it a paragraph is one group.
 */
let narrationCore = null
export async function loadNarrationCore() {
  if (narrationCore) return narrationCore
  const { build } = await import('esbuild')
  const result = await build({
    entryPoints: [path.join(APP, 'src', 'narration', 'narrationCore.ts')], bundle: true, platform: 'neutral', format: 'esm', write: false,
    logLevel: 'silent', define: { 'import.meta.env': '{}' }, loader: { '.json': 'json' },
  })
  narrationCore = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`)
  return narrationCore
}

let cache = null
/** Every fixture by id, with the named sets and canned files of states.json. */
export function loadStates() {
  if (cache) return cache
  const states = readJson(path.join(PKG, 'states', 'states.json'))
  const old = readJson(path.join(PKG, 'build', 'compare', 'old-reader.json'))
  const entries = new Map()
  for (const frame of states.frames) entries.set(frame.id, { ...frame, old: false })
  for (const frame of old.frames) entries.set(frame.id, { ...frame, old: true })
  cache = {
    entries,
    frames: states.frames,
    oldFrames: old.frames,
    cannedMarks: states.canned_marks || {},
    cannedText: states.canned_text || {},
    cannedFiles: states.canned_files || {},
  }
  return cache
}

// ---- Validation (STATE-PAGE.md § 3) ----------------------------------------------------------------------------------
export const LAYOUTS = ['spread', 'margin', 'compare', 'one-pane', 'tablet-upright', 'tablet-flat', 'phone', 'phone-sideways', 'library', 'board']
export const THEMES = ['book', 'light', 'white', 'dark']
export const TOP_KEYS = ['id', 'book', 'chapter', 'edition', 'layout', 'theme', 'viewport', 'state']
export const STATE_KEYS = ['newReader', 'account', 'place', 'cloudPlace', 'freeMode', 'link', 'firstVisit', 'lastReadAt', 'prefs', 'marks',
  'finished', 'compareWith', 'ai', 'quiz', 'chat', 'allowance', 'readingTime', 'guestAiActions', 'progressMode', 'offlineBooks',
  'otherBooks', 'followRequests', 'modernWait', 'modernOffer', 'audio', 'talk', 'network', 'routes', 'now', 'reducedMotion', 'motion',
  'cloth', 'header', 'scroll', 'pagination', 'open', 'eink', 'text', 'hyphenation', 'safeAreaTop', 'steps']
const MARK_KEYS = ['id', 'kind', 'paragraph', 'from', 'to', 'toParagraph', 'anchor', 'chapter', 'edition', 'color', 'note', 'ai', 'answer', 'number']

/** Problems with one fixture, as strings; [] when it is valid. */
export function validateFixture(fx, { cannedFiles = loadStates().cannedFiles, cannedMarks = loadStates().cannedMarks, cannedText = loadStates().cannedText } = {}) {
  const problems = []
  const bad = message => problems.push(message)
  if (!fx || typeof fx !== 'object') return ['no fixture']
  for (const key of Object.keys(fx)) if (!TOP_KEYS.includes(key)) bad(`unknown fixture key ${key}`)
  if (!/^(F\d{3}|O\d{2})$/.test(String(fx.id))) bad(`id ${JSON.stringify(fx.id)} is not a frame or old-reader id`)
  if (!LAYOUTS.includes(fx.layout)) bad(`layout ${JSON.stringify(fx.layout)} is not one of ${LAYOUTS.join(', ')}`)
  if (fx.layout !== 'board' && typeof fx.book !== 'string') bad('book is required')
  if (typeof fx.book === 'string') {
    if (!/^(own:)?[a-z0-9]+(-[a-z0-9]+)*$/.test(fx.book)) bad(`book ${fx.book} is not a book id`)
    if (fx.book.startsWith('own:') && !cannedFiles[`own/${fx.book.slice(4)}.json`]) bad(`no canned file own/${fx.book.slice(4)}.json`)
  }
  if (fx.theme !== undefined && !THEMES.includes(fx.theme)) bad(`theme ${fx.theme} is not one of ${THEMES.join(', ')}`)
  if (fx.chapter !== undefined && !Number.isInteger(fx.chapter) && typeof fx.chapter !== 'string') bad('chapter is a number or a title')
  if (fx.viewport !== undefined) {
    const v = fx.viewport
    if (!v || !Number.isFinite(v.width) || !Number.isFinite(v.height) || ![1, 2, 3].includes(v.scale)) bad('viewport needs width, height and a scale of 1, 2 or 3')
  }
  const state = fx.state || {}
  for (const key of Object.keys(state)) if (!STATE_KEYS.includes(key)) bad(`unknown state key ${key}`)
  if (state.account !== undefined && !['guest', 'free', 'premium'].includes(state.account)) bad(`account ${state.account}`)
  if (state.freeMode && state.account !== 'guest') bad('freeMode needs account "guest"')
  if (state.place && state.link) bad('link is never given with place')
  if (typeof state.marks === 'string' && !cannedMarks[state.marks]) bad(`no mark set ${state.marks} in canned_marks`)
  if (typeof state.text === 'string' && !cannedText[state.text]) bad(`no text set ${state.text} in canned_text`)
  if (state.chat !== undefined && !cannedFiles[`chat/${state.chat}.json`] && !cannedFiles[state.chat]) bad(`no canned chat ${state.chat}`)
  const marks = Array.isArray(state.marks) ? state.marks : []
  const ids = new Set()
  for (const mark of marks) {
    for (const key of Object.keys(mark)) if (!MARK_KEYS.includes(key)) bad(`mark ${mark.id}: unknown key ${key}`)
    if (ids.has(mark.id)) bad(`mark id ${mark.id} twice`)
    ids.add(mark.id)
    if (!['highlight', 'note', 'ai'].includes(mark.kind)) bad(`mark ${mark.id}: kind ${mark.kind}`)
  }
  if (state.network !== undefined && !['online', 'offline'].includes(state.network)) bad(`network ${state.network}`)
  if (state.progressMode !== undefined && !['chapter', 'book'].includes(state.progressMode)) bad(`progressMode ${state.progressMode}`)
  if (state.header !== undefined && !['lit', 'quiet'].includes(state.header)) bad(`header ${state.header}`)
  return problems
}

// ---- Chapter titles ------------------------------------------------------------------------------------------------
const titleCache = new Map()
/** The chapters of an edition as [{ number, title }], from the app's data files; [] when they are not there. */
export function editionChapters(book, edition) {
  const key = `${book}-${edition}`
  if (titleCache.has(key)) return titleCache.get(key)
  let chapters = []
  const manifest = path.join(DATA, 'editions-chapters', key, 'manifest.json')
  const whole = path.join(DATA, 'editions', `${key}.json`)
  try {
    if (fs.existsSync(manifest)) {
      const m = readJson(manifest)
      chapters = (m.chapters || []).map(c => ({ number: c.number, title: c.title }))
    } else if (fs.existsSync(whole)) {
      chapters = (readJson(whole).chapters || []).map(c => ({ number: c.number, title: c.title }))
    }
  } catch { chapters = [] }
  titleCache.set(key, chapters)
  return chapters
}

/** A chapter number for a chapter given by number or by its title as the contents list it. */
export function resolveChapter(book, edition, chapter) {
  if (chapter === undefined || chapter === null) return 1
  if (Number.isInteger(chapter)) return chapter
  const wanted = String(chapter).trim().toLowerCase()
  const chapters = editionChapters(book, edition)
  const exact = chapters.find(c => String(c.title || '').trim().toLowerCase() === wanted)
  if (exact) return exact.number
  // "Psalms 23" is listed as "Psalm 23" in some editions, "Letter 4" may stand as "Letter 4 — To Mrs. Saville".
  const loose = chapters.find(c => String(c.title || '').trim().toLowerCase().split(/\s+[—–-]\s+/)[0] === wanted)
    || chapters.find(c => String(c.title || '').toLowerCase().replace(/^psalm\b/, 'psalms') === wanted.replace(/^psalm\b/, 'psalms'))
  return loose ? loose.number : null
}

const paragraphCache = new Map()
/** The paragraphs of a chapter from the app's data files (a chapter file or the whole edition), or null. */
export function chapterParagraphs(book, edition, chapter) {
  const key = `${book}-${edition}:${chapter}`
  if (paragraphCache.has(key)) return paragraphCache.get(key)
  let paragraphs = null
  const file = path.join(DATA, 'editions-chapters', `${book}-${edition}`, `ch${String(chapter).padStart(4, '0')}.json`)
  const whole = path.join(DATA, 'editions', `${book}-${edition}.json`)
  try {
    if (fs.existsSync(file)) paragraphs = readJson(file).paragraphs || null
    else if (fs.existsSync(whole)) paragraphs = ((readJson(whole).chapters || []).find(c => c.number === chapter) || {}).paragraphs || null
  } catch { paragraphs = null }
  paragraphCache.set(key, paragraphs)
  return paragraphs
}

/** The index of the word holding character `char`; words are split at white space and counted from 0. */
function wordAt(text, char) {
  let count = 0
  const re = /\S+/g
  let match
  while ((match = re.exec(text))) {
    if (char < match.index + match[0].length) return count
    count++
  }
  return Math.max(0, count - 1)
}

/** The word range of a mark given in characters (STATE-PAGE.md § 3, "Marks"); `toWord` is exclusive (labHighlights.ts). */
export function wordRange(book, edition, chapter, mark, textSet = null) {
  const paragraphs = textSet ? textSet.paragraphs : typeof book === 'string' && !book.startsWith('own:') ? chapterParagraphs(book, edition, chapter) : null
  const text = value => typeof value === 'string' ? value : value && typeof value.text === 'string' ? value.text : ''
  const start = paragraphs && paragraphs[mark.paragraph]
  const end = paragraphs && paragraphs[mark.toParagraph ?? mark.paragraph]
  if (!start || !end) return { fromWord: 0, toWord: 1 }
  return { fromWord: wordAt(text(start), mark.from), toWord: wordAt(text(end), Math.max(0, mark.to - 1)) + 1 }
}

/** The book's primary edition when the fixture gives none: the registry's first edition is not known here, so original-en. */
export function editionOf(fx) {
  if (fx.edition) return fx.edition
  if (typeof fx.book === 'string' && fx.book.startsWith('own:')) return undefined
  return 'original-en'
}

function cannedFile(rel) {
  const file = path.join(CANNED, rel)
  if (!fs.existsSync(file)) return undefined
  return rel.endsWith('.json') ? readJson(file) : true
}

/**
 * The fixture for an id with everything it names put in place, ready for the page, or null for an unknown id.
 * `problems` lists what is wrong with it (STATE-PAGE.md § 3 rule 4: the harness turns them into data-state-error).
 */
export function pageFixture(id) {
  const { entries, cannedMarks, cannedText } = loadStates()
  const entry = entries.get(id)
  if (!entry) return null
  const fx = JSON.parse(JSON.stringify(entry.fixture))
  const problems = validateFixture(fx)
  const state = fx.state || (fx.state = {})
  const edition = editionOf(fx)
  const resolved = { edition, old: entry.old, compare: entry.compare || 'pixel' }
  if (fx.layout !== 'board' && fx.layout !== 'library' && typeof fx.book === 'string' && !fx.book.startsWith('own:')) {
    const number = resolveChapter(fx.book, edition, fx.chapter)
    if (number === null) problems.push(`chapter "${fx.chapter}" is not in ${fx.book} ${edition}`)
    resolved.chapter = number ?? 1
  } else {
    resolved.chapter = Number.isInteger(fx.chapter) ? fx.chapter : 1
  }
  if (state.cloudPlace && state.cloudPlace.chapter !== undefined && !Number.isInteger(state.cloudPlace.chapter)) {
    resolved.cloudChapter = resolveChapter(fx.book, edition, state.cloudPlace.chapter) ?? resolved.chapter
  }
  if (Array.isArray(state.otherBooks)) {
    resolved.otherBooks = state.otherBooks.map(other => ({
      ...other,
      chapterNumber: other.book.startsWith('own:') ? (Number.isInteger(other.chapter) ? other.chapter : 1)
        : (resolveChapter(other.book, 'original-en', other.chapter) ?? 1),
    }))
  }
  const markList = typeof state.marks === 'string' ? cannedMarks[state.marks].marks : Array.isArray(state.marks) ? state.marks : null
  if (markList) {
    const textSet = typeof state.text === 'string' ? cannedText[state.text] : null
    resolved.marks = markList.map(mark => ({ ...mark, words: wordRange(fx.book, mark.edition || edition, mark.chapter ?? resolved.chapter, mark, textSet) }))
  }
  if (typeof state.text === 'string') resolved.text = cannedText[state.text]
  const ownNames = new Set()
  if (typeof fx.book === 'string' && fx.book.startsWith('own:')) ownNames.add(fx.book.slice(4))
  for (const other of state.otherBooks || []) if (other.book.startsWith('own:')) ownNames.add(other.book.slice(4))
  if (ownNames.size) {
    resolved.own = {}
    for (const name of ownNames) resolved.own[name] = cannedFile(`own/${name}.json`) ?? null
  }
  if (state.modernWait || state.modernOffer) resolved.added = addedCopy(fx.book, state)
  if (state.audio && typeof fx.book === 'string') {
    // Word timings (STATE-PAGE.md § 4): the harness times the chapter's words; it needs them, split at white space.
    const audioChapter = state.audio.at && Number.isInteger(state.audio.at.chapter) ? state.audio.at.chapter : resolved.chapter
    const textSet = typeof state.text === 'string' ? cannedText[state.text] : null
    const paragraphs = textSet ? textSet.paragraphs : fx.book.startsWith('own:') ? null : chapterParagraphs(fx.book, edition, audioChapter)
    const title = fx.book.startsWith('own:') ? '' : (editionChapters(fx.book, edition).find(c => c.number === audioChapter) || {}).title || ''
    const plain = text => String(typeof text === 'string' ? text : text && text.text || '')
    const words = text => narrationCore ? narrationCore.narrationTokens(plain(text)) : plain(text).split(/\s+/).filter(Boolean)
    const groups = text => narrationCore ? narrationCore.chunkNarrationText(plain(text)).map(chunk => [chunk.wordFrom, chunk.wordTo]) : [[0, words(text).length]]
    resolved.audioWords = { chapter: audioChapter, title: words(title), paragraphs: (paragraphs || []).map(words), groups: (paragraphs || []).map(groups) }
  }
  if (state.ai) {
    const kind = state.ai.kind
    resolved.ai = cannedFile(`ai/${state.ai.text || `default-${kind}`}.json`) ?? null
  }
  if (state.chat) resolved.chat = cannedFile(`chat/${state.chat}.json`) ?? null
  const helpers = { chapterParagraphs, editionChapters, resolveChapter, cannedFile, loadStates }
  for (const addon of fixtureAddons) if (typeof addon.resolve === 'function') addon.resolve(fx, resolved, helpers)
  return { ...fx, resolved, problems }
}

const ADDED_BOOKS = {
  'moby-dick': { title: 'Moby-Dick', author: 'Herman Melville', year: 1851 },
  'great-expectations': { title: 'Great Expectations', author: 'Charles Dickens', year: 1861 },
}

/**
 * A book whose Modern English is sold (STATE-PAGE.md § 3): the library book opened as an added copy,
 * `pd-nr-<book>`, with the record of § 3 and the library entry production's Worker sends beside it
 * (worker/routes/publicBooks.ts publicRecords), so the reader registers it as it does an added book.
 */
export function addedCopy(book, state) {
  const meta = ADDED_BOOKS[book]
  if (!meta) return null
  const id = `pd-nr-${book}`
  const chapters = editionChapters(book, 'original-en')
  const counts = chapters.map(c => ({ number: c.number, title: c.title, paragraphCount: (chapterParagraphs(book, 'original-en', c.number) || []).length }))
  const readingStructure = { totalParagraphs: counts.reduce((sum, c) => sum + c.paragraphCount, 0), chapters: counts }
  const editions = [{ key: 'original-en', language: 'en', style: 'original', label: `Original (${meta.year})`, year: meta.year, aligned: !state.modernOffer, hasAudio: false }]
  if (state.modernWait) editions.push({ key: 'modern-en', language: 'en', style: 'modern', label: 'Modern English', aligned: true, hasAudio: false })
  const record = { id, title: meta.title, author: meta.author, year: meta.year, editions }
  const summary = 'Public-domain text from Project Gutenberg.'
  const entry = {
    id, title: meta.title, author: meta.author, summary, blurb: summary, displayYear: String(meta.year), wordCount: null,
    cover: { kind: 'generated', background: '#3b3329', accent: '#e9dfc4' }, art: null, paper: true, shelfIds: [], houseIds: [], placement: [], topics: [],
    year: meta.year,
    editions: editions.map(edition => ({ key: edition.key, language: 'en', style: edition.style, label: edition.label, translator: null, year: edition.year ?? null,
      aligned: edition.aligned, group: edition.style === 'modern' ? 'modern' : 'human', provenance: 'published-edition', provenanceLabel: 'Published public-domain edition',
      availability: { chapterText: true, audio: false, compare: false }, discoveryAvailable: true, wordCount: null, readingStructure })),
    defaultEditionKey: 'original-en', defaultCompareEditionKey: null,
    availability: { cover: true, chapterText: true, audio: false, compare: false, optionalPreface: false },
    readingStructure, discoveryAvailable: true, catalogueIndex: 100000,
    public: { workId: id, source: 'gutenberg', sourceName: 'Project Gutenberg', sourceUrl: null, licence: 'Public domain', addedAt: '2026-12-01T00:00:00Z' },
  }
  return { id, record, entry }
}

// ---- Slice add-ons: harness.d/*.js and fixtures.d/*.mjs, one file per slice, in name order ------------------------
let fixtureAddons = []
/** Load fixtures.d/*.mjs once (serve.mjs, the dev server and the tests await this with loadNarrationCore). */
export async function loadFixtureAddons() {
  const dir = path.join(HERE, 'fixtures.d')
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter(name => name.endsWith('.mjs')).sort() : []
  fixtureAddons = []
  for (const name of names) fixtureAddons.push(await import(pathToFileURL(path.join(dir, name)).href))
  return fixtureAddons.length
}

/** Everything the state page needs before pageFixture(): the narration chunking and the slice add-ons. */
export async function prepareStatePage() {
  await loadNarrationCore()
  await loadFixtureAddons()
}

/** The harness as the page gets it: harness.js, then every harness.d/*.js in name order. */
export function harnessSource() {
  const dir = path.join(HERE, 'harness.d')
  const addons = fs.existsSync(dir) ? fs.readdirSync(dir).filter(name => name.endsWith('.js')).sort() : []
  return [fs.readFileSync(path.join(HERE, 'harness.js'), 'utf8'), ...addons.map(name => `\n;/* harness.d/${name} */\n` + fs.readFileSync(path.join(dir, name), 'utf8'))].join('\n')
}

/** Every frame id and old-reader id the state page serves. */
export function allIds() {
  return [...loadStates().entries.keys()]
}
