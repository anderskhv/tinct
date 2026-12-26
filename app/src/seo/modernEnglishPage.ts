/**
 * The modern-English page (`/modern-english`, docs/modern-english/BUILD-BRIEF.md): every book whose Modern English
 * edition is live, on the library's shelves, each opening the reader's free reading mode. Free and selling nothing;
 * listed since 23 Nov 2026 (indexable, in the sitemap).
 *
 * Its Danish sibling (`/nudansk`, Anders 26 Nov 2026: "release the danish page too and add it to the sitemap") is the
 * same page in Danish: only the books Tinct offers in modern Danish (OFFERED_DANISH_EDITIONS), under their Danish
 * titles where one is on file (danishTitles.ts, never invented), each opening free mode in Danish (`ref=nudansk`).
 *
 * Since 26 Dec 2026 (design audit, approved by Anders) the page opens with a book: the first lines of Moby Dick in the
 * original and in the edition the page is about, on the reader's own leather book, with the first shelf in view below
 * it. One row of pills (the shelves; the periods are gone) and one paper-and-room look shared with /shakespeare
 * (sitePage.ts, public/lab/site/site.css).
 *
 * Both are built from the registry by scripts/seo/build-modern-english.mjs into public/modern-english.html and
 * public/nudansk.html (generated, not committed); the pages' behaviour is public/lab/modern-english/modern-english.js
 * and their look modern-english.css.
 */
import { BOOKS } from '../data/bookRegistry'
import { DANISH_AUTHOR_NAMES, danishTitlesFor } from '../data/danishTitles'
import { OFFERED_DANISH_EDITIONS, editionHold, isBookTemporarilyHeld } from '../data/editionAvailability'
import { isEditionWithheld } from '../data/withheldEditions'
import { LIBRARY_BOOK_META, LIBRARY_HOUSES } from '../data/libraryTaxonomy'
import type { Book } from '../types'
import { coverArtSrc } from '../../public/lab/book-cover.js'
import { collectionJsonLd } from './structuredData'
import { openBook, siteTop } from './sitePage'
import danishPages from '../data/danishPages.generated.json'

export const MODERN_ENGLISH_PATH = '/modern-english'
export const MODERN_ENGLISH_REF = 'modern-english'
export const NUDANSK_PATH = '/nudansk'
export const NUDANSK_REF = 'nudansk'

export type ModernEnglishLocale = 'en' | 'da'

export interface ModernEnglishBook {
  id: string
  title: string
  author: string
  /** "from George Long, 1862", or "from the original" for a book written in English; '' on the Danish page (none shown). */
  source: string
  /** The shelf it is on (the library house: philosophy, drama, novel, …; on the Danish page also kids), or null. */
  house: string | null
  ySort: number
  href: string
}

/** The pills of /modern-english, after All: its shelves, under short names. */
export const CATEGORY_PILLS: ReadonlyArray<{ house: string; label: string }> = [
  { house: 'philosophy', label: 'Philosophy' },
  { house: 'politics', label: 'Politics' },
  { house: 'drama', label: 'Drama' },
  { house: 'novel', label: 'Fiction' },
  { house: 'epic', label: 'Poetry' },
  { house: 'history', label: 'History' },
]

/** The library's houses that hold only a book or two here share the history shelf. */
const ENGLISH_HOUSE_OF: Readonly<Record<string, string>> = { strategy: 'history' }

/** The Danish page's shelves, in its order: each is a pill and a shelf (the approved mockup, 26 Nov 2026). */
export const DANISH_SHELVES: ReadonlyArray<{ house: string; label: string }> = [
  { house: 'philosophy', label: 'Filosofi' },
  { house: 'drama', label: 'Drama' },
  { house: 'novel', label: 'Romaner' },
  { house: 'kids', label: 'Børn og unge' },
  { house: 'epic', label: 'Epos og historie' },
  { house: 'politics', label: 'Politik og samfund' },
]

/** The children's books and retellings, on the Danish page's own shelf. */
export const DANISH_KIDS_BOOKS: ReadonlySet<string> = new Set([
  'a-little-princess', 'jungle-book', 'grimms-fairy-tales', 'alice-in-wonderland', 'pinocchio', 'odyssey-for-boys-and-girls',
  'iliad-for-boys-and-girls', 'merry-adventures-of-robin-hood', 'wonder-book-and-tanglewood-tales',
  'beautiful-stories-from-shakespeare', 'wind-in-the-willows', 'around-the-world-80-days',
  'the-secret-garden', 'story-of-king-arthur-and-his-knights',
])

/** Library houses with no shelf of their own on the Danish page go on the nearest one. */
const DANISH_HOUSE_OF: Readonly<Record<string, string>> = { history: 'epic', strategy: 'politics', scripture: 'philosophy' }
/** The two founding charters sit with history on the Danish page, as in the approved mockup. */
const DANISH_SHELF_OF_BOOK: Readonly<Record<string, string>> = { 'magna-carta': 'epic', 'us-founding-documents': 'epic' }

/** An edition of a book is live: registered, published, not held, not withheld and not kept on one machine. */
function isEditionLive(book: Book, editionKey: string): boolean {
  if (book.localOnly) return false
  if (!book.editions.some(edition => edition.key === editionKey)) return false
  if (isBookTemporarilyHeld(book.id)) return false
  return !editionHold(book.id, editionKey) && !isEditionWithheld(book.id, editionKey)
}

/** A book's Modern English is live: registered, published, not held, not withheld and not kept on one machine. */
export function hasLiveModernEnglish(book: Book): boolean {
  return !book.noModernEdition && isEditionLive(book, 'modern-en')
}

/** A book's modern Danish is offered (OFFERED_DANISH_EDITIONS) and live. */
export function hasLiveModernDanish(book: Book): boolean {
  return OFFERED_DANISH_EDITIONS.has(`${book.id}/modern-da`) && isEditionLive(book, 'modern-da')
}

/** What the Modern English was made from, as each card says it: the original-en edition's translator and year. */
export function modernEnglishSource(book: Pick<Book, 'editions'>): string {
  const original = book.editions.find(edition => edition.key === 'original-en')
  if (!original?.translator) return 'from the original'
  return typeof original.year === 'number' && original.year > 0 ? `from ${original.translator}, ${original.year}` : `from ${original.translator}`
}

/** The author as the Danish page names them: the Danish spelling on file, else the registry's, with "and" as "og". */
export function danishAuthor(author: string): string {
  return DANISH_AUTHOR_NAMES[author.trim()]?.[0] ?? author.replace(/ and /g, ' og ')
}

/** The free reading mode at the book; the reader opens this device's saved place in it when there is one. */
export function freeReaderHref(bookId: string, ref: string = MODERN_ENGLISH_REF): string {
  return `/reader?book=${encodeURIComponent(bookId)}&mode=free&ref=${ref}`
}

function shelving() {
  const meta = new Map(LIBRARY_BOOK_META.map(entry => [entry.id, entry]))
  const houseOfShelf = new Map<string, string>()
  for (const house of LIBRARY_HOUSES) for (const shelf of house.shelves) if (!houseOfShelf.has(shelf)) houseOfShelf.set(shelf, house.id)
  return (book: Book) => {
    const entry = meta.get(book.id)
    const ySort = entry?.ySort ?? book.year ?? 0
    const house = entry?.shelves.map(shelf => houseOfShelf.get(shelf)).find(Boolean) ?? null
    return { ySort, house }
  }
}

/** Every live Modern English book, from the registry, in registry order. */
export function modernEnglishBooks(books: Book[] = BOOKS): ModernEnglishBook[] {
  const place = shelving()
  return books.filter(hasLiveModernEnglish).map(book => {
    const { ySort, house } = place(book)
    return { id: book.id, title: book.title, author: book.author, source: modernEnglishSource(book), house: house ? ENGLISH_HOUSE_OF[house] ?? house : null, ySort, href: freeReaderHref(book.id) }
  })
}

/** Every book offered in modern Danish, in registry order: its Danish title where one is on file, else the English. */
export function nudanskBooks(books: Book[] = BOOKS): ModernEnglishBook[] {
  const place = shelving()
  return books.filter(hasLiveModernDanish).map(book => {
    const { ySort, house } = place(book)
    const shelf = DANISH_KIDS_BOOKS.has(book.id) ? 'kids' : DANISH_SHELF_OF_BOOK[book.id] ?? (house ? DANISH_HOUSE_OF[house] ?? house : null)
    return {
      id: book.id, title: danishTitlesFor(book.id)[0] ?? book.title, author: danishAuthor(book.author), source: '',
      house: shelf, ySort, href: freeReaderHref(book.id, NUDANSK_REF),
    }
  })
}

const HISTORY_SHELF = 'History and war'

/** The shelves: the library's houses in its own order and names, each book by date. Empty houses are left out. */
export function modernEnglishShelves(list: ModernEnglishBook[], locale: ModernEnglishLocale = 'en'): Array<{ house: string; title: string; books: ModernEnglishBook[] }> {
  const houses = locale === 'da' ? DANISH_SHELVES.map(shelf => ({ id: shelf.house, title: shelf.label })) : LIBRARY_HOUSES.map(house => house.id === 'history' ? { id: house.id, title: HISTORY_SHELF } : house)
  return houses.map(house => ({
    house: house.id,
    title: house.title,
    books: list.filter(book => book.house === house.id).sort((a, b) => a.ySort - b.ySort),
  })).filter(shelf => shelf.books.length > 0)
}

// ---- The open book: the first lines of Moby Dick, cut from the edition files ----

interface EditionFile { chapters: Array<{ number: number; title: string; paragraphs: string[] }> }
export interface OpeningPassage {
  title: string
  chapter: string
  year: number | undefined
  original: string
  modern: string
}
export const OPENING_BOOK = 'moby-dick'
/** Where the passage ends in each edition; it begins with the chapter. Every word shown is sliced from the files. */
const OPENING_LAST: Record<string, string> = {
  'original-en': 'regulating the circulation.', 'modern-en': 'keeping my circulation in order.', 'modern-da': 'holde blodomløbet i gang.',
}

/** The passage from the original and `editionKey`; a place that can no longer be found fails the build. */
export function openingPassage(original: EditionFile, modern: EditionFile, editionKey: 'modern-en' | 'modern-da'): OpeningPassage {
  const cut = (file: EditionFile, key: string) => {
    const text = file.chapters[0]?.paragraphs[0] ?? ''
    const at = text.indexOf(OPENING_LAST[key])
    if (at < 0) throw new Error(`[modern-english] ${OPENING_BOOK}/${key}: "${OPENING_LAST[key]}" is no longer in the opening`)
    return text.slice(0, at + OPENING_LAST[key].length)
  }
  const book = BOOKS.find(entry => entry.id === OPENING_BOOK)
  if (!book) throw new Error(`[modern-english] ${OPENING_BOOK} is not in the registry`)
  const title = editionKey === 'modern-da' ? danishTitlesFor(book.id)[0] ?? book.title : book.title
  return { title, chapter: modern.chapters[0].title.replace(/^.*? — /, ''), year: book.year, original: cut(original, 'original-en'), modern: cut(modern, editionKey) }
}

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const cover = (id: string) => coverArtSrc(id)

export interface ModernEnglishPageAssets {
  /** Versioned addresses: the look and script the topic pages share, then the page's own stylesheet and script. */
  site: string
  page: string
  css: string
  js: string
}

/** Each page's words, and where it lives. */
interface PageCopy {
  lang: string
  ogLocale: string
  path: string
  title: string
  ogTitle: string
  description: (count: number) => string
  h1: string
  sub: string
  search: string
  results: string
  empty: string
  categoryLabel: string
  /** The pill that clears the choice, and a shelf's own link to all of its books. */
  all: string
  allOf: (count: number) => string
  original: string
  edition: string
  nav: { home: string; library: string; signIn: string }
  categories: ReadonlyArray<{ house: string; label: string }>
  note: string
  footer: string
  footerLinks: [string, string, string, string]
  /** Links to Tinct's sibling collection pages, ahead of the footer's own (HTML). */
  crossLinks: string
  /** A card cover's name: it opens the book in free mode. */
  readFree: (title: string) => string
}

const COPY: Record<ModernEnglishLocale, PageCopy> = {
  en: {
    lang: 'en', ogLocale: 'en_US', path: MODERN_ENGLISH_PATH,
    title: 'Classics in modern English, free | Tinct', ogTitle: 'Classics in modern English, free',
    description: count => `${count} classics in modern English, free to read, with the original or its classic translation one tap away.`,
    h1: '100+ classics in modern translation. Free.',
    sub: 'The original, or its classic human translation, is always one tap away.',
    search: 'Search by title or author', results: 'Books', empty: 'No book by that name. Try the author.',
    categoryLabel: 'Category', all: 'All', allOf: count => `All ${count}`, categories: CATEGORY_PILLS,
    original: 'Original', edition: 'Modern English', nav: { home: 'Tinct home', library: 'Library', signIn: 'Sign in or join' },
    note: 'Made with AI from the original, or from the older translation named under each book. A way in, not a scholarly translation. Free to read, in both versions.',
    footer: 'About', footerLinks: ['Privacy', 'Terms', 'Credits', 'About Tinct'],
    crossLinks: '<a href="/shakespeare">Shakespeare in modern English</a><a href="/nudansk" lang="da">Klassikere på nudansk</a>',
    readFree: title => `Read ${title} free`,
  },
  da: {
    lang: 'da', ogLocale: 'da_DK', path: NUDANSK_PATH,
    title: 'De største klassikere på nudansk, gratis | Tinct', ogTitle: 'De største klassikere på nudansk, gratis',
    description: count => `${count} klassikere på nudansk, gratis at læse, med originalen ét tryk væk.`,
    h1: 'De største klassikere på nudansk. Gratis.',
    sub: 'Originalen er altid ét tryk væk.',
    search: 'Søg på titel eller forfatter', results: 'Bøger', empty: 'Ingen bøger fundet',
    categoryLabel: 'Kategori', all: 'Alle', allOf: count => `Alle ${count}`, categories: DANISH_SHELVES,
    original: 'Original', edition: 'Nudansk', nav: { home: 'Tincts forside', library: 'Bibliotek', signIn: 'Log ind' },
    note: 'Lavet med AI ud fra Tincts moderne engelske udgave. En vej ind, ikke en videnskabelig oversættelse. Gratis at læse, i begge udgaver.',
    footer: 'Om', footerLinks: ['Privatliv', 'Vilkår', 'Kilder', 'Om Tinct'],
    crossLinks: '',
    readFree: title => `Læs ${title} gratis`,
  },
}

/** The whole page. Book data for the search rides in the page as JSON; the shelves are plain HTML. */
export function renderModernEnglishPage(assets: ModernEnglishPageAssets, list?: ModernEnglishBook[], locale: ModernEnglishLocale = 'en', passage?: OpeningPassage): string {
  const copy = COPY[locale]
  const books = list ?? (locale === 'da' ? nudanskBooks() : modernEnglishBooks())
  const shelves = modernEnglishShelves(books, locale)
  // Cards (Anders, 1 Dec 2026, "C"): the cover and the lines under the title open the book in free mode, as before;
  // the title links the book's own page, which search engines may crawl (/reader is disallowed): /read/{id} on the
  // English page, the Danish book page /nudansk/{slug} (danishPages.ts, written by the chapter-page build) on /nudansk.
  // A country-restricted book (Master and Margarita: US, RU) answers 451 where Google crawls, so its title keeps free mode.
  const danishSlugs = (danishPages as { books: Record<string, { slug: string }> }).books
  const pageHref = (id: string) => locale === 'da' ? (danishSlugs[id] ? `/nudansk/${danishSlugs[id].slug}` : null) : `/read/${id}`
  const crawlableHref = (book: ModernEnglishBook) => BOOKS.find(entry => entry.id === book.id)?.restrictedCountries?.length ? book.href : pageHref(book.id) ?? book.href
  const details = (book: ModernEnglishBook) => `<span class="me-card-author">${esc(book.author)}</span>`
    + (book.source ? `<span class="me-card-source">${esc(book.source)}</span>` : '')
  const image = (book: ModernEnglishBook) => `<img src="${cover(book.id)}" alt="" width="300" height="450" loading="lazy" decoding="async">`
  const card = (book: ModernEnglishBook) => `<li class="me-card is-split"><a class="me-card-open" href="${esc(book.href)}" aria-label="${esc(copy.readFree(book.title))}">${image(book)}</a>`
      + `<a class="me-card-title" href="${esc(crawlableHref(book))}">${esc(book.title)}</a>`
      + `<a class="me-card-details" href="${esc(book.href)}" tabindex="-1" aria-hidden="true">${details(book)}</a></li>`
  const search = books.map(book => ({ id: book.id, t: book.title, a: book.author, s: book.source, h: book.href }))
  const description = copy.description(books.length)
  const canonical = `https://tinct.app${copy.path}`
  const [privacy, terms, credits, about] = copy.footerLinks
  return `<!doctype html>
<html lang="${copy.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0e0b">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="en" href="https://tinct.app${MODERN_ENGLISH_PATH}">
<link rel="alternate" hreflang="da" href="https://tinct.app${NUDANSK_PATH}">
<link rel="alternate" hreflang="x-default" href="https://tinct.app${MODERN_ENGLISH_PATH}">
<title>${esc(copy.title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(copy.ogTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Tinct">
<meta property="og:locale" content="${copy.ogLocale}">
<script type="application/ld+json">${collectionJsonLd({ url: canonical, name: copy.ogTitle, description, inLanguage: copy.lang, breadcrumb: copy.ogTitle })}</script>
<link rel="stylesheet" href="/fonts/tinct-fonts.css">
<link rel="stylesheet" href="${esc(assets.site)}">
<link rel="stylesheet" href="${esc(assets.css)}">
<script type="module" src="/lab/internal-traffic.js"></script>
<script src="${esc(assets.page)}" defer></script>
<script src="${esc(assets.js)}" defer></script>
</head>
<body class="site me">
<!-- ${locale === 'da' ? `The Danish sibling of /modern-english: listed at ${NUDANSK_PATH} since 26 Nov 2026` : `The modern-English page (docs/modern-english/BUILD-BRIEF.md): listed at ${MODERN_ENGLISH_PATH} since 23 Nov 2026`} (indexable, in the sitemap). Generated by scripts/seo/build-modern-english.mjs. -->
${siteTop(copy.nav)}
<main>
<div class="site-hero">
  <h1>${esc(copy.h1)}</h1>
  <p class="site-sub">${esc(copy.sub)}</p>
${passage ? openBook({
    leather: 'green', view: 'modern', label: `${passage.title}: ${copy.original} / ${copy.edition}`,
    original: { title: passage.title, line: passage.year ? `${copy.original}, ${passage.year}` : copy.original, button: copy.original, html: `<p>${esc(passage.original)}</p>` },
    modern: { title: passage.chapter, line: copy.edition, button: copy.edition, html: `<p>${esc(passage.modern)}</p>` },
  }) : ''}
</div>
<div class="me-main">
  <div class="me-find">
    <div class="me-search" role="search">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <label for="me-q" class="me-sr">${esc(copy.search)}</label>
      <input id="me-q" type="search" placeholder="${esc(copy.search)}" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-controls="me-results" aria-expanded="false">
      <ul id="me-results" class="me-results" role="listbox" aria-label="${esc(copy.results)}" data-empty="${esc(copy.empty)}" hidden></ul>
    </div>
    <div class="me-pills" role="group" aria-label="${esc(copy.categoryLabel)}"><button type="button" aria-pressed="true" data-house="">${esc(copy.all)}</button>${copy.categories.map(pill => `<button type="button" aria-pressed="false" data-house="${pill.house}">${esc(pill.label)}</button>`).join('')}</div>
  </div>
  <div class="me-shelves" id="me-shelves">
${shelves.map(shelf => `    <section class="me-shelf" data-house="${shelf.house}" aria-labelledby="me-shelf-${shelf.house}"><header><h2 id="me-shelf-${shelf.house}">${esc(shelf.title)}</h2><button type="button" class="me-all" aria-describedby="me-shelf-${shelf.house}" data-house="${shelf.house}">${esc(copy.allOf(shelf.books.length))}</button></header><ul class="me-reel">${shelf.books.map(card).join('')}</ul></section>`).join('\n')}
  </div>
  <p class="me-note">${esc(copy.note)}</p>
</div>
</main>
<footer class="site-foot"><nav aria-label="${esc(copy.footer)}">${copy.crossLinks}<a href="/privacy">${esc(privacy)}</a><a href="/terms">${esc(terms)}</a><a href="/credits">${esc(credits)}</a><a href="/about">${esc(about)}</a></nav></footer>
<script type="application/json" id="me-books">${JSON.stringify(search).replace(/</g, '\\u003c')}</script>
</body>
</html>
`
}
