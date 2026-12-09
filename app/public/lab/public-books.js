// Public-domain books readers add to Tinct from the Add-a-book catalogue ("Add to Tinct").
// Shared by the library (library_2), the reading engine and Add bundles (src/libraryAdd.ts,
// src/libraryTwoReading.ts), the reader (src/utils/publicBooks.ts) and the Worker
// (src/worker/routes/publicBooks.ts), like internal-traffic.js. No browser APIs at import time.
import { isInternal } from './internal-traffic.js'

/** Whether the cookie that marks a signed-in browser is set (src/utils/authCookie.ts). Read only when asked. */
export function signedInCookie(cookie) {
  try {
    const value = cookie ?? (typeof document !== 'undefined' ? document.cookie : '')
    return String(value || '').split(';').some(part => part.trim() === 'tinct_auth=1')
  } catch {
    return false
  }
}

/**
 * Whether this reader sees "Not yet in Tinct", Add and the My shelf additions:
 * every signed-in account (free, trial and Premium) and devices with the internal
 * flag (`?internal=1`). Signed-out visitors see the library as before: no Add, no
 * "Not yet in Tinct" and no prompt to sign in for it (Anders, 2026-10-07).
 * `signedIn` is the page's own account state; without it, the signed-in cookie.
 * The Worker still requires an account for every import step.
 */
export function addToTinctEnabled(storage, signedIn) {
  return (signedIn ?? signedInCookie()) === true || isInternal(storage)
}

/**
 * The switch for paid Modern English editions of added books: on for everyone
 * (Anders, 2026-10-08). Set false to show the offer, the edition and its chapter
 * states only on devices with the internal flag again. The Worker has its own
 * kill switch (PUBLIC_BOOK_MODERN_EDITIONS).
 */
export const MODERN_EDITIONS_FOR_EVERYONE = true

/** Whether this device sees Modern English editions of added books. */
export function modernEditionsEnabled(storage) {
  return MODERN_EDITIONS_FOR_EVERYONE || isInternal(storage)
}

/** Every public book id starts with this; registry ids never do. */
export const PUBLIC_BOOK_PREFIX = 'pd-'
export const PUBLIC_BOOK_ID = /^pd-[a-z]{2,4}-[a-z0-9-]{1,60}$/
export function isPublicBookId(id) {
  return typeof id === 'string' && PUBLIC_BOOK_ID.test(id)
}

/** Catalogue work ids: `<library prefix>:<the library's own id>` (addbooks/scripts/catalog_sources). */
export const WORK_ID = /^[a-z]{2,4}:[A-Za-z0-9_.:/'()-]{1,200}$/

/**
 * The libraries Add may download from, with the exact hosts their EPUB links use in the
 * catalogue. Anything else is refused, on the Worker and before a request is made.
 */
export const IMPORT_SOURCES = {
  // gutenberg.pglaf.org: PGLAF's official mirror of the same files, tried only when www.gutenberg.org
  // is down or throttling (gutenbergMirrorUrl; 503 "Temporarily Down for Maintenance", 2026-11-26).
  'Gutenberg': { name: 'Project Gutenberg', hosts: ['www.gutenberg.org', 'gutenberg.pglaf.org'] },
  'Standard Ebooks': { name: 'Standard Ebooks', hosts: ['standardebooks.org'] },
  // Wikisource text comes from the wiki's own API (worker/lib/wikisourceEpub.ts), never from
  // ws-export.wmcloud.org: its robots.txt disallows all automated fetches and it answers the
  // Worker with an Anubis bot challenge (QA 2026-10-08). The catalogue's ws-export link only names the page.
  'Wikisource': { name: 'Wikisource', hosts: ['en.wikisource.org'] },
  'TextGrid': { name: 'TextGrid', hosts: ['textgridlab.org'] },
  'Wolne Lektury': { name: 'Wolne Lektury', hosts: ['wolnelektury.pl'] },
  'Bibebook': { name: 'Bibebook', hosts: ['www.bibebook.com'] },
  'Litteraturbanken': { name: 'Litteraturbanken', hosts: ['litteraturbanken.se'] },
}

/**
 * Libraries whose imports failed the catalogue-wide import check (below ~90%,
 * app/scripts/check-public-book-imports.mjs). Their works are left out of
 * "Not yet in Tinct" and refused by the Worker until the cause is fixed.
 * Run 2026-10-06, 30 works per library: Standard Ebooks 10/10, Wolne Lektury 30/30,
 * Bibebook 29/30, Gutenberg 30/30 (rerun; 25/30 in the all-libraries run, five
 * transient download failures that succeed on retry), Wikisource 28/30,
 * Litteraturbanken 27/30, TextGrid 0/30: its EPUB link is the whole collected
 * volume ("Dramen", "1926"), not the work, so the book would be the wrong text.
 */
export const EXCLUDED_SOURCES = ['TextGrid']

/**
 * Languages offered for import. English is the current delivery strategy
 * (STRATEGY.md#language-scope); widening this list is a product decision.
 */
export const IMPORT_LANGUAGES = ['en']

export function sourceName(source) {
  return IMPORT_SOURCES[source]?.name || source || ''
}

/** True when `url` is an https link on one of the source's allowlisted hosts. */
export function allowedSourceUrl(source, url) {
  const entry = IMPORT_SOURCES[source]
  if (!entry || EXCLUDED_SOURCES.includes(source)) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && entry.hosts.includes(parsed.hostname)
  } catch {
    return false
  }
}

/**
 * The Wikisource page an edition names: its wiki's language and the page title, from the
 * catalogue's ws-export link (`?lang=en&page=…`), its wiki page (`https://en.wikisource.org/wiki/…`),
 * or a `ws:<lang>:` work id. Null for anything else.
 */
export function wikisourcePage(edition, workId = '') {
  if (edition?.source !== 'Wikisource') return null
  let lang = '', page = ''
  try {
    const url = new URL(edition.epubUrl || '')
    lang = url.searchParams.get('lang') || ''
    page = url.searchParams.get('page') || ''
  } catch { /* the wiki page below */ }
  try {
    const url = new URL(edition.sourceUrl || '')
    const host = url.hostname.match(/^([a-z]{2,3})\.wikisource\.org$/)
    if (host && url.pathname.startsWith('/wiki/')) {
      if (!lang) lang = host[1]
      if (!page) page = decodeURIComponent(url.pathname.slice('/wiki/'.length))
    }
  } catch { /* none */ }
  if (!lang) lang = String(workId).match(/^ws:([a-z]{2,3}):/)?.[1] || ''
  page = page.replace(/_/g, ' ').trim()
  return /^[a-z]{2,3}$/.test(lang) && page && page.length <= 255 ? { lang, page } : null
}

/** The Wikisource API a page is read from (worker/lib/wikisourceEpub.ts). */
export const wikisourceApi = lang => `https://${lang}.wikisource.org/w/api.php`

const GUTENBERG_WORK = /^pg:(\d{1,7})$/
const GUTENBERG_EPUB = /^https:\/\/www\.gutenberg\.org\/ebooks\/(\d{1,7})\.epub3?\.(images|noimages)$/

/** Gutenberg's file names in its EPUB cache (and on the PGLAF mirror), by the `/ebooks/<n>.<format>` link's format. */
const GUTENBERG_CACHE_FILE = { 'epub3.images': '-images-3.epub', 'epub.images': '-images.epub', 'epub.noimages': '.epub' }

/**
 * The same Gutenberg EPUB on PGLAF's official mirror (gutenberg.pglaf.org), for a download from
 * www.gutenberg.org that failed because the site is down or throttling. Null when the link has
 * no known mirror file. Checked 2026-11-26: pg1722-images-3.epub, pg1722.epub and pg1342.epub
 * answer 200 there while www.gutenberg.org answered every request with 503.
 */
export function gutenbergMirrorUrl(url) {
  let parsed
  try { parsed = new URL(url) } catch { return null }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.gutenberg.org' || parsed.search || parsed.username || parsed.password) return null
  const link = parsed.pathname.match(/^\/ebooks\/(\d{1,7})\.(epub3?\.(?:images|noimages))$/)
  if (link) {
    const file = GUTENBERG_CACHE_FILE[link[2]]
    return file ? `https://gutenberg.pglaf.org/cache/epub/${link[1]}/pg${link[1]}${file}` : null
  }
  const cached = parsed.pathname.match(/^\/cache\/epub\/(\d{1,7})\/pg\1(?:-images(?:-3)?)?\.epub$/)
  return cached ? `https://gutenberg.pglaf.org${parsed.pathname}` : null
}

/**
 * What Add downloads for a work, most preferred first: Project Gutenberg's EPUB whenever the
 * work is a Gutenberg ebook (`pg:<n>`), even when the catalogue's chosen edition is another
 * library's (6,556 English works were Wikisource-first, QA 2026-10-08); then the catalogue's
 * edition. A Gutenberg EPUB lists its no-images file after it, for a book whose pictures
 * make the file too large. A Wikisource edition is its wiki page, read only from a wiki in
 * the work's own language (228 "English" works linked a French or German page).
 * Each: { source, sourceUrl, licence, epubUrls } or, for Wikisource, { …, wikisource: { lang, page } }.
 */
export function importEditions(work) {
  if (!work || !WORK_ID.test(work.id || '')) return []
  const out = []
  const gutenberg = (number, epubUrl) => {
    const images = epubUrl || `https://www.gutenberg.org/ebooks/${number}.epub3.images`
    const urls = [images]
    if (/\.epub3?\.images$/.test(images)) urls.push(`https://www.gutenberg.org/ebooks/${number}.epub.noimages`)
    return { source: 'Gutenberg', sourceUrl: `https://www.gutenberg.org/ebooks/${number}`, licence: 'PD', epubUrls: urls }
  }
  const pg = String(work.id).match(GUTENBERG_WORK)?.[1]
  const languages = (work.language || []).filter(language => language && language !== 'und')
  for (const edition of work.editions || []) {
    if (!edition || EXCLUDED_SOURCES.includes(edition.source)) continue
    if (edition.source === 'Gutenberg') {
      if (!edition.epubUrl || !allowedSourceUrl('Gutenberg', edition.epubUrl)) continue
      const number = String(edition.epubUrl).match(GUTENBERG_EPUB)?.[1]
      out.push(number ? gutenberg(number, edition.epubUrl) : { source: 'Gutenberg', sourceUrl: edition.sourceUrl ?? null, licence: edition.licence || 'PD', epubUrls: [edition.epubUrl] })
      continue
    }
    if (edition.source === 'Wikisource') {
      const target = wikisourcePage(edition, work.id)
      if (!target || !languages.includes(target.lang) || !allowedSourceUrl('Wikisource', wikisourceApi(target.lang))) continue
      out.push({ source: 'Wikisource', sourceUrl: edition.sourceUrl || `https://${target.lang}.wikisource.org/wiki/${encodeURIComponent(target.page.replace(/ /g, '_'))}`, licence: edition.licence || 'CC BY-SA 4.0', epubUrls: [], wikisource: target })
      continue
    }
    if (edition.epubUrl && allowedSourceUrl(edition.source, edition.epubUrl)) out.push({ source: edition.source, sourceUrl: edition.sourceUrl ?? null, licence: edition.licence || 'PD', epubUrls: [edition.epubUrl] })
  }
  // The catalogue's own Gutenberg record without an EPUB means Gutenberg has none (a text-only record).
  if (pg && !(work.editions || []).some(edition => edition?.source === 'Gutenberg')) out.unshift(gutenberg(pg, null))
  out.sort((a, b) => (b.source === 'Gutenberg') - (a.source === 'Gutenberg'))
  return out
}

/** A work Add can import: a download from an allowlisted library (importEditions), in an offered language. */
export function importableWork(work) {
  if (!work || !WORK_ID.test(work.id || '')) return false
  const languages = (work.language || []).filter(language => language && language !== 'und')
  if (!languages.length || !languages.every(language => IMPORT_LANGUAGES.includes(language))) return false
  return importEditions(work).length > 0
}

// FNV-1a: a short, stable suffix that keeps lossy slugs unique.
function fnv1a(text) {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}

/** The stable Tinct id of a catalogue work: `pd-<library>-<id>` (gb 1342 → `pd-pg-1342`). */
export function publicBookId(workId) {
  if (!WORK_ID.test(workId || '')) return null
  const at = workId.indexOf(':')
  const prefix = workId.slice(0, at)
  const rest = workId.slice(at + 1)
  let slug = rest.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const lossless = slug === rest && slug.length <= 48
  slug = slug.slice(0, 48).replace(/-+$/g, '')
  return `${PUBLIC_BOOK_PREFIX}${prefix}-${lossless ? slug : `${slug ? slug + '-' : ''}${fnv1a(workId)}`}`
}

/** Letters and digits only, for matching titles and authors across spellings. */
export function normalizeText(value) {
  return String(value ?? '').toLowerCase().replace(/&/g, ' and ').normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[øæœß]/g, c => ({ 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss' })[c])
    .replace(/^(the|a|an) /, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^(the|a|an) /, '')
}
/** Surname-ish key of an author: the last word ("Jane Austen" → "austen"). */
function authorKey(value) {
  const words = normalizeText(String(value ?? '').split(/[,;&]| and /)[0]).split(' ').filter(Boolean)
  return words[words.length - 1] || ''
}
const PART_NUMBERS = { one: '1', two: '2', three: '3', four: '4', five: '5', six: '6' }
/** "pride and prejudice|austen": the key a catalogue work and a Tinct book share ("Part One" = "Part 1"). */
export function titleAuthorKey(title, author) {
  const key = normalizeText(title).replace(/\bpart (one|two|three|four|five|six)\b/g, (_, n) => `part ${PART_NUMBERS[n]}`)
  return `${key}|${authorKey(author)}`
}

const PART = /\b(?:part|vol\.?|volume|book|tome)\s+(\d+|[ivx]+|one|two|three|four|five|six)\b/i
const ROMAN = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' }
/**
 * A title as a copy of a book: `base` without its subtitle or a "The Tragedy of" opening, and
 * the `part` or volume it names before any subtitle. "Moby-Dick; or, The Whale" → moby dick,
 * "The Strange Case of Dr. Jekyll and Mr. Hyde" → dr jekyll and mr hyde, "Hamlet, Prince of
 * Denmark" → hamlet, "The Divine Comedy, Volume 1, Hell" → divine comedy, part 1, "Henry IV,
 * Part Two" → henry iv, part 2. "Faust: a Tragedy [part 1]" is faust with no part: a subtitle's
 * part is not read.
 */
export function looseTitle(title) {
  const text = String(title ?? '')
  const subtitle = text.search(/[;:(\[—–]|\s+or,?\s+/i)
  const [head, ...rest] = (subtitle > 0 ? text.slice(0, subtitle) : text).split(',')
  const named = [head, ...rest].map(segment => segment.match(PART)).find(Boolean)
  const number = named?.[1]?.toLowerCase()
  const base = normalizeText(head.replace(PART, ' '))
    .replace(/^(the )?((most|excellent|lamentable|tragical|famous|true|strange|tragic|comical|pleasant) )*(tragedy|tragedie|comedy|history|historie|life|case|chronicle history)( and death)? of (the )?/, '')
  return { base, part: number ? (PART_NUMBERS[number] || ROMAN[number] || number) : null }
}
/**
 * Is `work` a copy of the Tinct `book`: the same loose title, under its title or one of its other
 * titles (`altTitles`: "Thoughts of Marcus Aurelius" is also Meditations), by an author of the same
 * surname, and the same part when the book is one. A title naming the author ("The Confessions of
 * St. Augustine", "The Republic of Plato") is the same title.
 */
function sameCopy(work, book) {
  const surname = authorKey(book.author)
  // The surname, or a word of the name ("of Hippo, Saint Augustine" is Augustine).
  const byAuthor = person => sameSurname(authorKey(person.name), surname) || (!!surname && normalizeText(person.name).split(' ').includes(surname))
  if (!(work.authors?.length ? work.authors : [{ name: '' }]).some(byAuthor)) return false
  const name = nameWords(book.author)
  // The book's own title or one of its other titles ("Groundwork of the Metaphysics of Morals" is
  // also "Fundamental Principles of the Metaphysic of Morals").
  const own = [book.title, ...(book.altTitles || [])].map(title => looseTitle(title)).map(b => ({ ...b, base: bareTitle(b.base, name, surname) })).filter(b => b.base)
  // A work printed whole, the book being one part of it in the same translation ("Goethe's Faust",
  // Bayard Taylor, for Faust, Part One in his translation).
  const translators = new Set((book.editions || []).map(edition => edition?.translator).filter(Boolean).map(authorKey))
  const sameTranslation = translators.size > 0 && (work.translators || []).some(person => translators.has(authorKey(person.name)))
  return [work.title, ...(work.altTitles || [])].some(title => {
    const a = looseTitle(title)
    const base = a.base && bareTitle(a.base, name, surname)
    return !!base && own.some(b => base === b.base && (b.part === null || a.part === b.part || (a.part === null && sameTranslation)))
  })
}
/** "confessions of saint augustine" → "confessions", "divine comedy by dante" → "divine comedy" for the surname "augustine". */
function withoutAuthor(base, surname, name = new Set(surname ? [surname] : [])) {
  const by = base.lastIndexOf(' by ')
  if (by > 0 && base.slice(by + 4).split(' ').every(word => name.has(word))) return base.slice(0, by)
  const at = base.lastIndexOf(' of ')
  if (at <= 0) return base
  const tail = base.slice(at + 4).split(' ')
  return (surname && tail.includes(surname)) || (name.size > 1 && tail.every(word => name.has(word))) ? base.slice(0, at) : base
}
/** The words of a person's name, for bareTitle. */
const nameWords = author => new Set(normalizeText(author).split(' ').filter(Boolean))
/**
 * A title without the author's name around it and a leading "On": "Goethe's Faust" is faust,
 * "L. Annaeus Seneca on Benefits" and "On Benefits" are benefits, "On the Genealogy of Morals" is
 * genealogy of morals, "The Essays of Adam Smith" essays (search audit, 2026-10-08).
 */
function bareTitle(base, name, surname) {
  let words = withoutAuthor(base, surname, name).split(' ')
  // "Goethe's Faust" (normalized "goethe s faust", or "goethes faust").
  if (words.length > 2 && name.has(words[0]) && words[0].length >= 3 && words[1] === 's') words = words.slice(2)
  else if (words.length > 1 && [...name].some(word => word.length >= 3 && words[0] === word + 's')) words = words.slice(1)
  else {
    // Leading name words or their initials, through the surname.
    let i = 0
    while (i < words.length - 1 && (name.has(words[i]) || (words[i].length === 1 && [...name].some(word => word[0] === words[i])))) i++
    if (i && words.slice(0, i).includes(surname)) words = words.slice(i)
  }
  if (words.length > 1 && words[0] === 'on') words = words.slice(1)
  if (words.length > 1 && words[0] === 'the') words = words.slice(1)
  return words.join(' ')
}
/** The same surname, or a respelling of a long one ("Dostoyevsky" for Dostoevsky): at most two edits, same first letter. */
function sameSurname(a, b) {
  if (a === b) return true
  if (a.length < 6 || b.length < 6 || a[0] !== b[0] || Math.abs(a.length - b.length) > 2) return false
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(row[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = row
  }
  return prev[b.length] <= 2
}
/** The key two catalogue copies of one book share (loose title, part, first author's surname). */
export function looseTitleAuthorKey(title, author) {
  const { base, part } = looseTitle(title)
  const surname = authorKey(author)
  return `${bareTitle(base, nameWords(author), surname)}|${part ?? ''}|${surname}`
}
/**
 * The key the volumes and parts of one work share: its loose title without the part, each word cut
 * to six letters ("Theologico-Political Treatise — Part 1" and "A Theological-Political Treatise
 * [Part IV]"), and the first author's surname.
 */
function volumesKey(title, author) {
  const surname = authorKey(author)
  const base = bareTitle(looseTitle(title).base, nameWords(author), surname)
  return base ? `vol:${base.split(' ').map(word => word.slice(0, 6)).join(' ')}|${surname}` : null
}
/** A title naming a volume or part ("Volume 1 (of 3)", "Hell, Volume 01", "[Part IV]", "— Part 1"). */
const NAMES_PART = /\b(?:part|vol\.?|volume|book|tome)\s+(?:\d+|[ivxlc]+|one|two|three|four|five|six)\b|\(of \d+\)/i

/** Gutenberg ebook numbers the registry names for its sources (bookRegistry.ts comments). */
export const REGISTRY_GUTENBERG_IDS = { 'pg:44024': 'the-art-of-war', 'pg:15877': 'meditations', 'pg:14591': 'faust-part-1', 'pg:2591': 'grimms-fairy-tales', 'pg:128': 'arabian-nights' }

/**
 * Catalogue works that are already in Tinct: the catalogue's own match (`onTinct`),
 * the same title and author as a library book, the same title once subtitles and a
 * "The Tragedy of" opening are set aside (looseTitle) by an author of the same surname
 * (a volume of a book Tinct has whole counts; a part Tinct has only by itself),
 * a Gutenberg number the registry names, or a public book already added (same work id).
 */
export function inTinct(work, tinctBooks) {
  if (work.onTinct || work.tinctIds?.length) return true
  if (REGISTRY_GUTENBERG_IDS[work.id]) return true
  const id = publicBookId(work.id)
  const author = work.authors?.[0]?.name || ''
  const key = titleAuthorKey(work.title, author)
  for (const book of tinctBooks) {
    if (book.id === id || book.public?.workId === work.id) return true
    if (titleAuthorKey(book.title, book.author) === key) return true
    if (sameCopy(work, book)) return true
  }
  return false
}

/** Gutenberg's quotation and picture selections from an author's works: not books to add (search audit, 2026-10-08). */
const SELECTION = /^(quotes and images from|widger'?s quotations from)\b/i
/**
 * The two search groups: "Available in Tinct" (the library's own matches, unchanged)
 * and "Not yet in Tinct" (importable catalogue works not already in Tinct, each book once:
 * a second copy with the same loose title and author is left out, and so is another edition
 * of the same Wikidata work, `wikidata` from the catalogue's work priors: the best-ranked edition
 * stands for the work, so searching another edition's own title still finds that edition first).
 */
export function groupSearchResults({ tinct, free, tinctBooks, limit = 8 }) {
  const notYet = groupEditions(free, tinctBooks, work => importableWork(work) && !SELECTION.test(String(work.title || ''))).slice(0, limit)
  return { available: tinct, notYet }
}

/**
 * Catalogue works in their order, one per book (data-level grouping, not yet shown in the UI):
 * a later work with the same id, loose title and first author, Wikidata work, title and translator,
 * or a volume or part of the same work as an earlier one
 * joins it as one of its `alternates` (each returned work is a copy carrying them). Works in Tinct,
 * and works `accept` refuses (e.g. not importable), are skipped without claiming their book, so
 * another translation of a Tinct book stays listed.
 */
export function groupEditions(free, tinctBooks = [], accept = () => true) {
  const seen = new Map(), volumes = new Map(), parted = new Set()
  const out = []
  for (const work of free || []) {
    if (!work || !accept(work) || inTinct(work, tinctBooks)) continue
    const author = work.authors?.[0]?.name || ''
    // The same title in the same translation from another library (Gutenberg's and Wikisource's
    // "On Benefits", Aubrey Stewart) is one book, whatever form the author's name takes.
    const translator = work.translators?.[0]?.name
    const translated = translator ? `tr:${bareTitle(looseTitle(work.title).base, nameWords(author), authorKey(author))}|${looseTitle(work.title).part ?? ''}|${authorKey(translator)}` : null
    const keys = [work.id, looseTitleAuthorKey(work.title, author), work.wikidata ? 'wd:' + work.wikidata : null, translated].filter(Boolean)
    // The volumes and parts of one work are one row too ("The journal of Montaigne's travels…,
    // Volume 1 (of 3)", 2 and 3): a part joins the work's row, and the work joins its parts' row.
    const volume = volumesKey(work.title, author), part = NAMES_PART.test(work.title)
    let first = keys.map(key => seen.get(key)).find(Boolean)
    if (!first && volume && volumes.has(volume) && (part || parted.has(volumes.get(volume)))) first = volumes.get(volume)
    if (first) {
      if (first.id !== work.id && !first.alternates.some(other => other.id === work.id)) first.alternates.push(work)
      for (const key of keys) if (!seen.has(key)) seen.set(key, first)
      if (part) parted.add(first)
      continue
    }
    const group = { ...work, alternates: [] }
    for (const key of keys) seen.set(key, group)
    if (volume && !volumes.has(volume)) volumes.set(volume, group)
    if (part) parted.add(group)
    out.push(group)
  }
  return out
}

/** The library Add would download a work from (importEditions), else the catalogue edition's. */
export function importSource(work) {
  return importEditions(work)[0]?.source || work?.editions?.[0]?.source || ''
}

// ===== Catalogue metadata as Tinct shows it (QA 2026-10-08) =====

const SMALL_WORDS = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'of', 'in', 'on', 'at', 'to', 'by', 'with', 'from', 'as', 'into', 'upon', 'over', 'vs', 'via', 'per', 'off', 'out', 'up', 'de', 'la', 'le', 'du', 'des', 'von', 'van', 'der', 'den'])
const capital = word => word.replace(/^(\P{L}*)(\p{Ll})/u, (_, lead, letter) => lead + letter.toUpperCase())
/**
 * An English title in title case when the catalogue gives it in sentence case, as Gutenberg's
 * records often do ("The three musketeers" → "The Three Musketeers"). Only a title whose every
 * word after the first is lower case is changed; a title that already capitalises a word
 * ("A journey to Paris", "Clarissa Harlowe; or the history…") is the library's own and kept.
 */
export function displayTitle(title, language = ['en']) {
  const text = String(title ?? '').trim()
  if (!(Array.isArray(language) ? language : [language]).includes('en')) return text
  const words = text.split(/\s+/)
  const rest = words.slice(1).filter(word => /\p{L}/u.test(word) && !SMALL_WORDS.has(word.toLowerCase().replace(/\P{L}/gu, '')))
  if (words.length < 2 || !rest.length || rest.some(word => /\p{Lu}/u.test(word))) return text
  let after = true // the first word, and the word after a colon, semicolon or dash, is always capitalised
  return words.map(word => {
    const bare = word.toLowerCase().replace(/\P{L}/gu, '')
    const out = after || !SMALL_WORDS.has(bare) ? word.split('-').map(capital).join('-') : word
    after = /[:;—–.!?]$/.test(word) || word === '—' || word === '–'
    return out
  }).join(' ')
}

/**
 * A person's name without Gutenberg's spelled-out initials: "R. Farquharson (Robert Farquharson)
 * Sharp" → "Robert Farquharson Sharp", "C. J. (Charles James) Hogarth" → "Charles James Hogarth".
 * The parenthesis is used only when it spells out the names before it, initial for initial;
 * any other parenthesis ("Alphonse (de) Lamartine") is kept as the library wrote it.
 */
export function personName(name) {
  const text = String(name ?? '').replace(/\s+/g, ' ').trim()
  const match = text.match(/^(.*?)\s*\(([^()]+)\)\s*(.*)$/)
  if (!match) return text
  const before = match[1].split(' ').filter(Boolean)
  const full = match[2].split(' ').filter(Boolean)
  // "R. H. M." may be written "R.H.M.": split initials.
  const parts = before.flatMap(part => /^(\p{L}\.){2,}$/u.test(part) ? part.match(/\p{L}\./gu) : [part])
  if (!parts.length || parts.length !== full.length) return text
  const spelled = parts.every((part, i) => {
    const initial = part.match(/^(\p{L})\.$/u)?.[1]
    return initial ? full[i].toLowerCase().startsWith(initial.toLowerCase()) : part.toLowerCase() === full[i].toLowerCase()
  })
  return spelled ? [...full, match[3]].filter(Boolean).join(' ') : text
}

/**
 * The year a work was first published, when the catalogue's year can be that: never after its
 * author died (Gutenberg sometimes gives a translation's or a reprint's year: A Doll's House "1923",
 * Ibsen died 1906). Null otherwise; an estimate from the author's dates is never shown as a year.
 */
export function publishedYear(work) {
  const year = work?.firstPublishedYear
  if (!Number.isFinite(year)) return null
  const died = work?.authors?.[0]?.deathYear
  return Number.isFinite(died) && year > died ? null : year
}

/** One result row's text: title · author, and the source library (the one Add downloads from). */
export function freeRow(work) {
  const authors = (work.authors || []).map(person => personName(person.name)).filter(Boolean)
  return { title: displayTitle(work.title, work.language), author: authors.join(', '), source: sourceName(importSource(work)) }
}

/**
 * Merge the added public books into the library catalogue (`/lab/catalogue.json`):
 * books, and their shelves inside the existing Houses. Never replaces a registry book.
 * Returns a new object; the input is not changed.
 */
export function mergePublicBooks(catalogue, entries) {
  if (!catalogue || !Array.isArray(catalogue.books) || !entries?.length) return catalogue
  const known = new Set(catalogue.books.map(book => book.id))
  const added = entries.filter(entry => isPublicBookId(entry?.id) && !known.has(entry.id))
  if (!added.length) return catalogue
  const houses = (catalogue.houses || []).map(house => ({ ...house, shelves: house.shelves.map(shelf => ({ ...shelf, bookIds: [...shelf.bookIds] })) }))
  // A shelf (or house) the registry leaves empty is not in the built catalogue: the entry's placement brings it.
  for (const entry of added) {
    for (const place of entry.placement || []) {
      let house = houses.find(item => item.id === place.houseId)
      if (!house) { house = { id: place.houseId, title: place.houseTitle, subtitle: place.houseSubtitle, hue: place.houseHue, shelves: [] }; houses.push(house) }
      let shelf = house.shelves.find(item => item.id === place.shelfId)
      if (!shelf) { shelf = { id: place.shelfId, title: place.shelfTitle, subtitle: place.shelfSubtitle, hue: place.shelfHue, bookIds: [] }; house.shelves.push(shelf) }
      if (!shelf.bookIds.includes(entry.id)) shelf.bookIds.push(entry.id)
    }
  }
  return { ...catalogue, books: [...catalogue.books, ...added], houses }
}

/** The public books index: every book added so far, as catalogue entries. */
export const PUBLIC_BOOKS_INDEX_URL = '/api/public-books'
/**
 * How pages read the index: revalidated, never from the browser's copy. The Worker allows
 * caching it for a minute, and a book added in that minute was missing from the copy: the
 * reader then opened another book, and My shelf and the reading table left the new one out
 * (QA 2026-10-08, 6 of 10 adds).
 */
export const PUBLIC_BOOKS_INDEX_FETCH = Object.freeze({ cache: 'no-cache' })

// ---- Readable links (Anders, 9 Dec 2026) ----
// An added book's link is /read/<slug>, made once from the main title of its catalogue title when
// it is added ("Institutes of the Christian Religion" → /read/institutes-of-the-christian-religion,
// "A Christmas Carol in Prose; Being a Ghost Story of Christmas" → /read/a-christmas-carol), stored
// with its catalogue entry and never changed after. /read/<pd-id> redirects there for good.
// Added books stay out of search: no sitemap, no llms.txt, noindex (the allowlist, docs/cmo-memory.md).

/** A slug's shape: lowercase ASCII words joined by single hyphens. */
export const PUBLIC_BOOK_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
/** The longest title part of a slug, in characters and words; a volume, the author's surname and a suffix may follow it. */
export const PUBLIC_BOOK_SLUG_TITLE_CHARS = 40
export const PUBLIC_BOOK_SLUG_TITLE_WORDS = 6
/** Words a slug never is: other /read/ addresses (/read/shelf/…, the hub). */
export const RESERVED_READ_SLUGS = Object.freeze(['shelf', 'index'])
const SLUG_FOLDS = { 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'đ': 'd', 'ł': 'l', 'þ': 'th', 'ð': 'd', 'ı': 'i' }

/** Text as slug words: ASCII-folded, lowercase, apostrophes dropped, anything else a hyphen ("A Doll's House" → a-dolls-house). */
export function slugWords(text) {
  return String(text ?? '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[øæœßđłþðı]/g, c => SLUG_FOLDS[c])
    .replace(/&/g, ' and ').replace(/['’‘ʼ`]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

/**
 * Where a subtitle starts: a colon, semicolon or bracket, a spaced dash, or a joiner
 * ("…, or …", "… or the …", "…, Being …", "… Together With …", "… with Letter …", "… in Prose").
 */
const SUBTITLE = /\s*[:;([]|\s[—–-]\s|,\s*or\b|\s+or,?\s+the\s|,\s*being\s|,?\s+together\s+with\s|\s+with\s+(?:a\s+)?letters?\b|\s+in\s+prose\b/i
/** A volume the title names ("— Volume 1", "Vol. II", "Part Two"): kept in the slug. */
const VOLUME = /\b(vol\.?|volume|part)\s+(\d{1,3}|[ivxlc]{1,6}|one|two|three|four|five|six|seven|eight|nine|ten)\b/i
/** Words a shortened slug never ends on; a slug is shortened at a phrase break before one. */
const SLUG_SMALL = new Set(['a', 'an', 'the', 'of', 'and', 'or', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'into', 'upon', 'as', 'its', 'his', 'her', 'their'])

const slugFits = words => words.length <= PUBLIC_BOOK_SLUG_TITLE_WORDS && words.join('-').length <= PUBLIC_BOOK_SLUG_TITLE_CHARS
function trimSmall(words) {
  const out = words.slice()
  while (out.length > 1 && SLUG_SMALL.has(out[out.length - 1])) out.pop()
  return out
}

/**
 * The title part of an added book's slug: the main title only (no subtitle), at most about six
 * words and 40 characters, cut between words at a phrase break, with any volume kept:
 * "Clarissa Harlowe; or the history of a young lady — Volume 1" → clarissa-harlowe-volume-1,
 * "Seneca's Morals of a Happy Life, Benefits, Anger and Clemency" → senecas-morals.
 * A title that ends with its author's name ("The Complete Works of William Shakespeare") keeps the name.
 */
export function publicBookSlug(title, author = '') {
  const text = String(title ?? '').trim()
  const cut = text.search(SUBTITLE)
  const volume = text.match(VOLUME)
  const volumeWords = volume ? [/^vol/i.test(volume[1]) ? 'volume' : volume[1].toLowerCase(), slugWords(volume[2])] : []
  // The volume is written once, at the end, in one form ("Vol. III" → volume-iii).
  const main = (cut > 0 ? text.slice(0, cut) : text).replace(VOLUME, ' ')
  let words = slugWords(main).split('-').filter(Boolean)
  if (!slugFits(words)) {
    const name = slugWords(String(author ?? '').split(/[,;&]| and /)[0]).split('-').filter(Boolean)
    const endsWithName = name.length > 1 && words.slice(-name.length).join('-') === name.join('-')
    const keep = endsWithName && words.length <= PUBLIC_BOOK_SLUG_TITLE_WORDS + 2 && words.join('-').length <= PUBLIC_BOOK_SLUG_TITLE_CHARS + 10
    if (!keep) {
      // The longest start that fits and stops at a phrase break (before a small word); else the longest that fits.
      let best = 0
      for (let k = 1; k < words.length && slugFits(words.slice(0, k)); k++) {
        if (SLUG_SMALL.has(words[k]) && trimSmall(words.slice(0, k)).some(word => !SLUG_SMALL.has(word))) best = k
      }
      let k = best
      if (!k) { k = 1; while (k < words.length && slugFits(words.slice(0, k + 1))) k++ }
      words = trimSmall(words.slice(0, k))
      // One very long word: cut to the limit.
      if (words.join('-').length > PUBLIC_BOOK_SLUG_TITLE_CHARS) words = [words.join('-').slice(0, PUBLIC_BOOK_SLUG_TITLE_CHARS).replace(/-+$/g, '')]
    }
  }
  return [...words, ...(words.length ? volumeWords : [])].join('-')
}

/** The first credited author's surname as slug words ("Alexandre Dumas, Auguste Maquet" → dumas). */
export function authorSurnameSlug(author) {
  const first = String(author ?? '').split(/[,;&]| and /)[0]
  const words = slugWords(first).split('-').filter(Boolean)
  return words[words.length - 1] || ''
}

/**
 * The slugs an added book may take, in order: its title; on a collision, the title and the
 * author's surname; then that with a short suffix (-2, -3 …). A title with no ASCII letters
 * starts from the surname, and a book with neither from its id.
 */
export function publicBookSlugCandidates({ id, title, author }) {
  const base = publicBookSlug(title, author)
  const surname = authorSurnameSlug(author)
  const first = base || surname || String(id ?? '').replace(/^pd-/, '')
  const second = base && surname && base !== surname && !base.endsWith(`-${surname}`) ? `${base}-${surname}` : first
  const out = [first]
  if (second !== first) out.push(second)
  for (let n = 2; n <= 20; n++) out.push(`${second}-${n}`)
  // A title that reads like a book id ("PD PG 1342") is set apart from the ids.
  return out.map(slug => isPublicBookId(slug) ? `book-${slug}` : slug).filter(slug => PUBLIC_BOOK_SLUG.test(slug))
}

/** Whether a slug can be an added book's: the right shape, never a book id, never a reserved word. */
export function usablePublicBookSlug(slug) {
  return typeof slug === 'string' && slug.length <= 120 && PUBLIC_BOOK_SLUG.test(slug) && !isPublicBookId(slug) && !RESERVED_READ_SLUGS.includes(slug)
}

/** The first of the book's candidates that `free` accepts, or null. */
export function choosePublicBookSlug(book, free) {
  for (const slug of publicBookSlugCandidates(book)) if (usablePublicBookSlug(slug) && free(slug)) return slug
  return null
}

/**
 * Slugs for the added books in `entries` (index entries), oldest first, so the earlier book keeps
 * the plain title. A book that has a slug keeps it. `taken` maps each slug in use to the book that
 * holds it ('' for a registry book): the registry's ids and the stored slug pointers. Pure: it writes nothing.
 */
export function planPublicBookSlugs(entries, taken) {
  const holders = new Map(taken)
  const books = (entries || []).filter(entry => isPublicBookId(entry?.id)).slice().sort((a, b) =>
    (a.catalogueIndex ?? 0) - (b.catalogueIndex ?? 0) || String(a.public?.addedAt ?? '').localeCompare(String(b.public?.addedAt ?? '')) || a.id.localeCompare(b.id))
  for (const book of books) if (usablePublicBookSlug(book.slug) && !holders.has(book.slug)) holders.set(book.slug, book.id)
  return books.map(book => {
    if (usablePublicBookSlug(book.slug)) return { id: book.id, title: book.title, slug: book.slug, status: 'kept' }
    const slug = choosePublicBookSlug(book, candidate => !holders.has(candidate) || holders.get(candidate) === book.id)
    if (slug) holders.set(slug, book.id)
    return { id: book.id, title: book.title, slug, status: slug ? 'new' : 'none' }
  })
}
