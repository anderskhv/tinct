/**
 * Crawlable chapter pages (`/read/{bookId}/chapter-N`) for every book with an unheld Modern English edition,
 * except the Shakespeare plays, which have scene pages (Anders, 16 Nov 2026,
 * docs/seo-chapter-pages-brief-2026-11-16.md).
 *
 * A chapter page is the scene page's design (scenePages.tsx: the reader's own class names, stylesheets, header,
 * margin and ask field, the same page script and hand-over to the reader) with the whole chapter in Modern English
 * and its original public-domain edition side by side, paragraph by paragraph, as the reader's Compare sets them.
 * It hydrates nothing and never reads or writes a reading position.
 *
 * Only books in seoIndexAllowlist.ts with a known edition source are indexable; every other chapter page is
 * `noindex, follow`. No new prose: titles, labels, the note and the description come from the registry, the
 * edition files and the brief's exact wording.
 *
 * Pure: no file system. scripts/seo/build-chapter-pages.mjs bundles this module and writes the files.
 */
import { BOOKS } from '../data/bookRegistry'
import { SEO_INDEX_ALLOWLIST } from '../data/seoIndexAllowlist'
import { editionNoteHtml, editionSource, type EditionSource } from '../data/editionSources'
import { LIBRARY_BOOK_META, LIBRARY_HOUSES, LIBRARY_SHELVES } from '../data/libraryTaxonomy'
import { bookHasCountryRestriction } from '../data/regionRestrictions'
import { FIGURE_MARK } from '../lab/labFigures'
import { stripUnderscoreEmphasis } from '../lab/emphasisText'
import { resetVerseLines } from '../lab/labVerseLines'
import { SCENE_HANDOFF_EDITION, type SceneHandoffAction } from '../lab/labSceneHandoff'
import type { Book } from '../types'
import {
  READER_CSS_PLACEHOLDER, READER_ROOT_STYLE, SCENE_PAGE_ORIGIN, act, askField, escapeHtml, headerHtml,
  positionHtml, renderParagraph, sceneAssetPlaceholder, sceneHandoffHref, viewSwitchHtml, bookShelvesHtml, bookHeadHtml, pageFooterHtml, type Edition, type EditionChapter,
  type ShelfLink, withPassageSentence, relatedBooksHtml, type RelatedBookLink,
} from './scenePages'
import { pagePassage, passageLine, passageTitleNames, type FamousPassage } from './famousPassages'
export { bookShelfLinks, SCENE_PAGE_BOOKS } from './scenePages'
import { bookPageDescription, bookPageTitle, chapterPositions, curlyQuotes, fitTitle, headingCase, readingPageTitle, structureFacts, textDescription, type StructureFacts } from './bookStructure'
import { hreflangLinks, type DanishCounterpart } from './hreflang'
export { besidePhrase, bookPageDescription, bookPageTitle } from './bookStructure'

export { editionNoteHtml, editionSource, SEO_INDEX_ALLOWLIST, sceneAssetPlaceholder }

/** The edition source of a registry book by id (null for an unknown id or source). */
export function editionSourceFor(bookId: string): EditionSource | null {
  const book = BOOKS.find(entry => entry.id === bookId)
  return book ? editionSource(book) : null
}
export const CHAPTER_PAGE_ORIGIN = SCENE_PAGE_ORIGIN
/** Where a pack of chapter pages starts (the Worker serves one chapter out of its pack; see build-chapter-pages.mjs). */
export const chapterPageMarker = (chapter: number) => `<!--tinct:chapter-page ${chapter}-->`

export interface ChapterPageBook { id: string; title: string; author: string }
export interface ChapterPagePlan {
  book: Book
  source: EditionSource | null
  /** Search engines may index its chapter pages: allowlisted and its source known. */
  indexable: boolean
  /** The original edition beside the Modern English: original-en, else the book's own-language original. */
  originalKey: string | null
}

const isShakespeare = (book: Pick<Book, 'author'>) => book.author === 'William Shakespeare'
const editionLabel = (book: Book, key: string) => book.editions.find(edition => edition.key === key)?.label ?? key
/** The registry's label for one of a book's editions ("Modern English", "Garnett Translation (1914)"). */
export const editionLabelOf = editionLabel

/**
 * The books that get chapter pages: public (the registry's BOOKS, not wholly held), a Modern English edition that
 * is offered and not held, and not a Shakespeare play. `available(bookId, key)` says whether an edition file
 * exists and is not held; `machineMade` lists originals that are not an original (MACHINE_MADE_ORIGINALS).
 */
export function chapterPagePlans(input: {
  available: (bookId: string, key: string) => boolean
  wholeHolds: readonly string[]
  publisherPermissions: Record<string, unknown>
  machineMade: ReadonlySet<string>
}): ChapterPagePlan[] {
  const plans: ChapterPagePlan[] = []
  for (const book of BOOKS) {
    if (input.wholeHolds.includes(book.id) || book.noModernEdition || input.publisherPermissions[book.id] || isShakespeare(book)) continue
    if (!book.editions.some(edition => edition.key === 'modern-en') || !input.available(book.id, 'modern-en')) continue
    const originals = book.editions.filter(edition => edition.style === 'original' && input.available(book.id, edition.key) && !input.machineMade.has(`${book.id}/${edition.key}`))
    const originalKey = (originals.find(edition => edition.key === 'original-en') ?? originals[0])?.key ?? null
    const source = editionSource(book)
    plans.push({ book, source, originalKey, indexable: SEO_INDEX_ALLOWLIST.includes(book.id) && !!source && originalKey === 'original-en' })
  }
  return plans
}

// ===== Titles =====

const NUMBER = '(?:\\d{1,4}|[IVXLC]{1,8}|One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve|Thirteen|Fourteen|Fifteen)(?![A-Za-z])'
const UNIT = new RegExp(`^(?:(?:Book ${NUMBER}(?: \\(\\d{4}(?: ?[-–] ?\\d{2,4})?\\))?(?:: [^,—]+)?)|(?:(?:Part|Chapter|Letter|Section|Fitt|Canto|Episode|Tablet|Meditation|Volume|Stave|No\\.) ${NUMBER})|(?:(?:First |Second )?Epilogue(?: \\(\\d{4}(?: ?[-–] ?\\d{2,4})?\\))?|Prologue|Prelude|Finale|Preface|Introduction|Conclusion|Appendix|Inferno|Purgatorio|Paradiso))`)

/**
 * The book's own label for a chapter, when its title starts with one ("Chapter 1 — Loomings" → "Chapter 1",
 * "Book One (1805) — Chapter 1" → "Book One (1805), Chapter 1", "Part 1, Chapter 1"); null when the title is a
 * name ("Sara", "I. Fyodor Pavlovitch Karamazov").
 */
export function chapterOwnLabel(title: string): string | null {
  const parts: string[] = []
  for (const segment of title.split(' — ')) {
    const pieces = segment.split(', ')
    let taken = 0
    while (taken < pieces.length) {
      const match = pieces[taken].match(UNIT)
      if (!match) break
      if (match[0] !== pieces[taken]) { parts.push(match[0]); taken = -1; break }
      parts.push(pieces[taken])
      taken += 1
    }
    if (taken !== pieces.length) break
  }
  return parts.length ? parts.join(', ') : null
}

/**
 * Each chapter's label for its page title: the book's own label where every chapter of the book has a distinct
 * one, else "Chapter N" (N, the chapter's number in the edition and its address) for every chapter.
 */
export function chapterLabels(chapters: readonly Pick<EditionChapter, 'number' | 'title'>[]): Map<number, string> {
  const own = chapters.map(chapter => chapterOwnLabel(chapter.title))
  const distinct = own.every(Boolean) && new Set(own).size === own.length
  return new Map(chapters.map((chapter, index) => [chapter.number, distinct ? own[index]! : `Chapter ${chapter.number}`]))
}

/**
 * A chapter page's title (Anders, 10 Dec 2026; bookStructure.ts readingPageTitle): "Odyssey Book 8: Banquet in the
 * house of Alcinous | Tinct" where the edition gives the chapter a heading, else "Jane Eyre, Chapter 5 in modern English
 * | Tinct". A famous passage of the chapter (famousPassages.ts; Anders, 2 Dec 2026) takes the heading's place where
 * it fits whole: "Jane Eyre Chapter 38: “Reader, I married him” | Tinct".
 */
export function chapterPageTitle(book: ChapterPageBook, unit: string | null, heading: string | null = null, passage: FamousPassage | null = null): string {
  for (const name of passage && unit ? passageTitleNames(passage) : []) {
    const title = readingPageTitle({ book, unit, heading: name, whole: true })
    if (title.endsWith(`: ${name} | Tinct`)) return title
  }
  return readingPageTitle({ book, unit, heading })
}

/** A chapter page's description: the first words of its Modern English text, as the page shows them. */
export function chapterPageDescription(paragraphs: readonly string[]): string {
  return textDescription(paragraphs.filter(text => !isFigure(text)).map(text => curlyQuotes(plain(text))))
}

export const chapterPagePath = (bookId: string, chapter: number) => `/read/${bookId}/chapter-${chapter}`
export const bookPagePath = (bookId: string) => `/read/${bookId}`

const isFigure = (text: string) => text.startsWith(FIGURE_MARK)
const plain = (text: string) => stripUnderscoreEmphasis(text).text.replace(/\s+/g, ' ').trim()

// ===== The page =====

/** The reader's book map, drawn once and small: hairlines for the book, the window over this chapter, the share before it. */
const chapterWeights = new WeakMap<readonly EditionChapter[], number[]>()
export function renderChapterMinimap(chapters: readonly EditionChapter[], chapterNumber: number): string {
  // Words per chapter, counted once per book (a book of 1,500 chapters draws 1,500 maps).
  let weights = chapterWeights.get(chapters)
  if (!weights) {
    weights = chapters.map(chapter => Math.max(1, chapter.paragraphs.reduce((sum, text) => sum + Math.max(1, (text.match(/\S+/g) || []).length), 0)))
    chapterWeights.set(chapters, weights)
  }
  let total = 0
  let offset = 0
  let current = 1
  chapters.forEach((chapter, index) => {
    if (chapter.number === chapterNumber) { offset = total; current = weights![index] }
    total += weights![index]
  })
  const mapHeight = Math.max(140, Math.min(600, Math.ceil(total / 12) * 5))
  const top = Math.min(mapHeight - 8, +(offset / total * mapHeight).toFixed(2))
  const height = Math.max(8, Math.min(mapHeight - top, +(current / total * mapHeight).toFixed(2)))
  return `<svg class="source-minimap" style="height:min(calc(100dvh - 200px), ${mapHeight}px)" viewBox="0 0 34 ${mapHeight}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><pattern id="chapter-map-lines" width="34" height="4" patternUnits="userSpaceOnUse"><line x1="6" x2="25" y1="1.5" y2="1.5" class="source-minimap-line"/></pattern></defs><rect width="34" height="${mapHeight}" fill="url(#chapter-map-lines)"/><rect x=".5" y="${top}" width="33" height="${height}" rx="5" class="source-minimap-window"/><text x="17" y="${mapHeight + 20}" class="source-minimap-progress">${Math.round(offset / total * 100)}%</text></svg>`
}

/** How many of a book's chapters lead their title with each own label ("Chapter 1": 8 in Anna Karenina, 1 in The Prince). */
export function ownLabelCounts(chapters: readonly Pick<EditionChapter, 'title'>[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const chapter of chapters) {
    const own = chapterOwnLabel(chapter.title)
    if (own) counts.set(own, (counts.get(own) ?? 0) + 1)
  }
  return counts
}

/** Replaced at build time by the versioned address of public/read/chapter-page.css (scenePages.tsx readingPageCss()). */
export const CHAPTER_CSS_PLACEHOLDER = sceneAssetPlaceholder('chapter-page.css')

/**
 * The header with the t button's hidden animation frames left out: a static page never animates it, and the
 * frames are most of the header's bytes on thousands of pages. The shown frame (0) is unchanged.
 */
export function restingHeader(header: string): string {
  return header.replace(/<g class="lab-super-frame" data-frame="(?!0")\d+" style="opacity:0"[^>]*><g [^>]*>(?:<path [^>]*><\/path>)*<\/g><\/g>/g, '')
}

export interface ChapterPage {
  bookId: string
  chapterNumber: number
  label: string
  title: string
  html: string
}

/** What the book page adds around its first chapter (Anders, 19 Nov 2026, option B). */
export interface BookPageFrame {
  structure: StructureFacts
  source: EditionSource | null
  /** The indexable shelf hubs the book is on (bookShelfLinks). */
  shelves?: readonly ShelfLink[]
  /** Related books (generate-sitemap.cjs relatedBooks), for the "Related books:" line after the text. */
  related?: readonly RelatedBookLink[]
}

/** The chapter's own name when its title says more than its position ("Chapter 1 — Loomings" → "Loomings"). */
export function chapterName(title: string, label: string): string | null {
  const plainTitle = stripUnderscoreEmphasis(title).text.trim()
  if (plainTitle.replace(/ — /g, ', ') === label) return null
  // The label's parts lead the title, joined by ", " or " — " ("Book One (1805) — Chapter 1 — Name" under the label
  // "Book One (1805), Chapter 1"); what follows the last of them is the name.
  let at = 0
  for (const part of label.split(', ')) {
    if (!plainTitle.startsWith(part, at)) return plainTitle
    at += part.length
    const joint = [' — ', ', ', '. '].find(mark => plainTitle.startsWith(mark, at))
    if (!joint) return plainTitle
    at += joint.length
  }
  return plainTitle.slice(at) || null
}

/**
 * The unit and heading a chapter's title and h1 name. Where the book's own labels place every chapter (`label` is
 * one: "Book 8", "No. 47"), the heading is what the chapter's title says after it. Where the pages number the
 * chapters themselves ("Chapter 2"), a title that leads with its own unit, one no other chapter of the book has, gives
 * that unit and the heading after it (The Prince's "Chapter 1 — How Many Kinds of Principalities There Are", the
 * book's second chapter after its dedication), and a chapter of such a book whose title has no unit has none here
 * either (that dedication; "Chapter 1" is another chapter's). Where the titles' units repeat ("Chapter 19", in each
 * part of Anna Karenina) the page's number stays the unit for every chapter; any other title is the heading
 * ("OPERATIONS OF WAR"). `ownLabels` counts the book's own labels (ownLabelCounts).
 */
export function chapterUnitAndHeading(title: string, label: string, ownLabels: ReadonlyMap<string, number>): { unit: string | null; heading: string | null } {
  const { unit, heading } = editionUnitAndHeading(title, label, ownLabels)
  // A heading set in capitals ("OPERATIONS OF WAR") is titled and headed in title case (bookStructure.ts headingCase).
  return { unit, heading: heading && headingCase(heading) }
}

function editionUnitAndHeading(title: string, label: string, ownLabels: ReadonlyMap<string, number>): { unit: string | null; heading: string | null } {
  const name = chapterName(title, label)
  if (!name) return { unit: label, heading: null }
  const plainTitle = stripUnderscoreEmphasis(title).text.trim()
  if (name !== plainTitle) return { unit: label, heading: name }
  // The titles' own units name the chapters only where none of them repeats.
  const ownUnits = ownLabels.size > 0 && [...ownLabels.values()].every(count => count === 1)
  const own = chapterOwnLabel(title)
  const rest = own ? chapterName(title, own) : plainTitle
  // A title that only opens with a unit's word ("Preface to the Reader") has no unit.
  if (!own || rest === plainTitle) return { unit: ownUnits ? null : label, heading: plainTitle }
  return ownUnits ? { unit: own, heading: rest } : { unit: label, heading: rest }
}

/**
 * Every chapter page's title for a book (chapterPageTitle). Where two would share one (two headings cut to the same
 * words), each is titled by its place in the book instead, "{Book}, Chapter 27 | Tinct", unless that names another
 * chapter by the book's own count.
 */
export function chapterPageTitles(
  book: ChapterPageBook, chapters: readonly Pick<EditionChapter, 'number' | 'title'>[],
  positions: ReadonlyMap<number, { label: string; of: number | null }>, ownLabels: ReadonlyMap<string, number> = ownLabelCounts(chapters),
): Map<number, string> {
  const first = chapters[0]?.number
  const titles = new Map<number, string>()
  const count = new Map<string, number>()
  for (const chapter of chapters) {
    const label = positions.get(chapter.number)?.label ?? `Chapter ${chapter.number}`
    const { unit, heading } = chapterUnitAndHeading(chapter.title, label, ownLabels)
    const title = chapterPageTitle(book, unit, heading, pagePassage(book.id, chapter.number, first, false))
    titles.set(chapter.number, title)
    count.set(title, (count.get(title) ?? 0) + 1)
  }
  for (const chapter of chapters) {
    const label = positions.get(chapter.number)?.label ?? `Chapter ${chapter.number}`
    if (count.get(titles.get(chapter.number)!)! > 1 && !ownLabels.has(label)) titles.set(chapter.number, readingPageTitle({ book, unit: label }))
  }
  return titles
}

/**
 * One chapter page; with `bookPage`, the book page (`/read/{book}`): the same first chapter under the book's title
 * and author (as every chapter page), the chapter list below it, its own title and canonical.
 * `chapters` are the modern edition's, in order; `original` is the same chapter of the original.
 */
export function renderChapterPage(input: {
  book: ChapterPageBook
  chapters: readonly EditionChapter[]
  labels: Map<number, string>
  chapterNumber: number
  original: EditionChapter | null
  originalLabel: string | null
  originalLang: string
  modernLabel: string
  note: string | null
  indexable: boolean
  positions?: Map<number, { label: string; of: number | null }>
  /** How many chapters of the book carry each own label (ownLabelCounts), counted once per book. */
  ownLabels?: Map<string, number>
  /** Every chapter's page title (chapterPageTitles), made once per book. */
  titles?: Map<number, string>
  bookPage?: BookPageFrame | null
  /** The book's Danish pages (danishPages.ts), for the hreflang pair; set only where both pages may be indexed. */
  danish?: DanishCounterpart | null
}): ChapterPage {
  const { book, chapters, labels, chapterNumber, original, note, indexable, bookPage } = input
  const positions = input.positions ?? chapterPositions(labels)
  const index = chapters[chapterNumber - 1]?.number === chapterNumber ? chapterNumber - 1 : chapters.findIndex(chapter => chapter.number === chapterNumber)
  const chapter = chapters[index]
  if (!chapter) throw new Error(`${book.id}: no chapter ${chapterNumber}`)
  resetVerseLines()
  const label = labels.get(chapter.number)!
  const position = positions.get(chapter.number) ?? { label, of: null }
  const first = chapters[0]
  // The first chapter's own page points search engines at the book page, which is the same chapter.
  const pathOf = (number: number) => number === first.number ? bookPagePath(book.id) : chapterPagePath(book.id, number)
  const path = bookPage ? bookPagePath(book.id) : chapterPagePath(book.id, chapter.number)
  const canonical = `${CHAPTER_PAGE_ORIGIN}${pathOf(chapter.number)}`
  const danishPath = input.danish ? (bookPage || chapter.number === first.number ? input.danish.book : input.danish.chapter(chapter.number)) : null
  const passage = pagePassage(book.id, chapter.number, first.number, !!bookPage)
  // What the title and the h1 name: the chapter's own unit and heading (chapterUnitAndHeading).
  const ownLabels = input.ownLabels ?? ownLabelCounts(chapters)
  const { unit, heading } = chapterUnitAndHeading(chapter.title, position.label, ownLabels)
  const title = bookPage ? bookPageTitle(book) : (input.titles ?? chapterPageTitles(book, chapters, positions, ownLabels)).get(chapter.number)!
  const description = bookPage ? withPassageSentence(bookPageDescription(book, bookPage.structure.units, bookPage.source), passage) : chapterPageDescription(chapter.paragraphs)
  const previous = chapters[index - 1]
  const next = chapters[index + 1]
  const lastParagraph = Math.max(0, chapter.paragraphs.length - 1)
  const reader = (action: SceneHandoffAction, at?: number) => sceneHandoffHref(book.id, chapter.number, action, at)
  const positionLabel = (target: EditionChapter) => {
    const at = positions.get(target.number)
    return at ? `${at.label}${at.of ? ` of ${at.of}` : ''}` : labels.get(target.number)!
  }
  const turn = (target: EditionChapter | undefined, rel: 'prev' | 'next') => target
    ? `<a href="${pathOf(target.number)}" rel="${rel}" data-scene-keep>${rel === 'prev' ? '← ' : ''}${escapeHtml(labels.get(target.number)!)}${rel === 'next' ? ' →' : ''}</a>`
    : '<span></span>'
  const paragraph = (text: string, at: number, prefix: string, figureClass: string) => isFigure(text)
    ? `<p class="lab-hearing-line chapter-figure ${figureClass}" aria-hidden="true"></p>`
    : prefix === 'lab-p-' ? renderParagraph(curlyQuotes(text), at) : renderParagraph(text, at, prefix).replace(` data-p="${at}"`, '')
  const name = chapterName(chapter.title, position.label)
  const view = 'modern'
  const switchDesk = original ? viewSwitchHtml('desk', view) : ''
  const switchPhone = original ? viewSwitchHtml('phone', view) : ''
  const pageJsonLd = bookPage
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Book', '@id': `${CHAPTER_PAGE_ORIGIN}/read/${book.id}#book`, name: book.title, author: { '@type': 'Person', name: book.author },
            url: canonical, inLanguage: 'en', isAccessibleForFree: true, description,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Library', item: `${CHAPTER_PAGE_ORIGIN}/read/` },
              { '@type': 'ListItem', position: 2, name: book.title, item: canonical },
            ],
          },
        ],
      }
    : {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage', '@id': `${canonical}#page`, url: canonical, name: title.replace(/ \| Tinct$/, ''), description, inLanguage: 'en',
            isPartOf: { '@type': 'Book', '@id': `${CHAPTER_PAGE_ORIGIN}/read/${book.id}#book`, name: book.title, author: { '@type': 'Person', name: book.author }, url: `${CHAPTER_PAGE_ORIGIN}/read/${book.id}` },
            isAccessibleForFree: true,
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Library', item: `${CHAPTER_PAGE_ORIGIN}/read/` },
              { '@type': 'ListItem', position: 2, name: book.title, item: `${CHAPTER_PAGE_ORIGIN}/read/${book.id}` },
              { '@type': 'ListItem', position: 3, name: position.label, item: `${CHAPTER_PAGE_ORIGIN}${chapterPagePath(book.id, chapter.number)}` },
            ],
          },
        ],
      }
  const bookHead = bookHeadHtml({
    title: book.title, author: book.author, unit: positionLabel(chapter), bookPage: !!bookPage, name, switchHtml: switchPhone,
    includes: passage ? passageLine(passage) : null, heading: bookPage ? null : { unit, name: heading },
    extra: bookPage ? `${bookShelvesHtml(bookPage.shelves)}\n<a class="book-resume" href="${path}" data-place-resume hidden></a>` : '',
  })
  const chapterList = bookPage ? `<section class="book-chapters" id="chapters" aria-labelledby="chapters-title">
<h2 id="chapters-title">Chapters</h2>
<ol>
${chapters.map(item => `<li><a href="${pathOf(item.number)}" data-scene-keep>${escapeHtml(stripUnderscoreEmphasis(item.title).text)}</a></li>`).join('\n')}
</ol>
</section>` : ''
  const html = `<!doctype html>
<html lang="en" class="tinct-scene tinct-chapter" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!--tinct:seo-->
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${indexable ? '' : '<meta name="robots" content="noindex, follow">\n  '}<link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(title.replace(/ \| Tinct$/, ''))}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  ${danishPath ? `${hreflangLinks(canonical, `${CHAPTER_PAGE_ORIGIN}${danishPath}`)}\n  ` : ''}<meta property="og:type" content="${bookPage ? 'book' : 'article'}">
  <meta property="og:site_name" content="Tinct">
  <script type="application/ld+json">${JSON.stringify(pageJsonLd).replace(/</g, '\\u003c')}</script>
  <!--/tinct:seo-->
  <link rel="stylesheet" href="/fonts/tinct-fonts.css">
  ${READER_CSS_PLACEHOLDER}
  <link rel="stylesheet" href="${CHAPTER_CSS_PLACEHOLDER}">
  <script type="module" src="${sceneAssetPlaceholder('scene-page.js')}"></script>
</head>
<body>
<div id="root">
<div class="lab is-desktop" lang="en" data-scene-page="true" data-chapter-page="true"${bookPage ? ' data-book-page="true"' : ''} data-shared-reader="true" data-continuous-reader="true" data-theme="light" data-lab-layout="desktop" data-reader-controls="desktop" data-chrome-version="v2" data-book-id="${book.id}" data-chapter="${chapter.number}" data-chapter-label="${escapeHtml(positionLabel(chapter))}" data-view="${view}" data-default-view="${view}" data-reader-edition="${SCENE_HANDOFF_EDITION}" data-scene-title="${escapeHtml(chapter.title)}" data-scene-paragraphs="${chapter.paragraphs.length}" style="${READER_ROOT_STYLE}">
<script src="${sceneAssetPlaceholder('scene-layout.js')}"></script>
${restingHeader(headerHtml(book, chapter, { labelHtml: positionHtml(position.label, position.of), switchHtml: switchDesk }))}
<div class="lab-body"><div class="lab-page-wrap">
${renderChapterMinimap(chapters, chapter.number)}
<div class="continuous-reader">
<div class="continuous-reader-paper"><div class="continuous-reader-window">
<article class="lab-passage lab-book is-reading is-compare is-aligned-compare" data-scene-text="true">
${bookHead}
<div class="lab-hearing-stage chapter-pairs" data-scene-modern="true">
<div class="chapter-col chapter-col-modern">
<p class="chapter-col-head">${escapeHtml(input.modernLabel)}</p>
${chapter.paragraphs.map((text, at) => paragraph(text, at, 'lab-p-', 'is-modern')).join('\n')}
</div>
${original ? `<div class="chapter-col chapter-col-original" lang="${input.originalLang}">
<p class="chapter-col-head" lang="en">${escapeHtml(input.originalLabel || 'Original')}</p>
${original.paragraphs.map((text, at) => paragraph(text, at, 'orig-p-', 'is-original')).join('\n')}
</div>` : ''}
</div>
${next ? `<div class="chapter-continue"><a class="chapter-continue-link" href="${pathOf(next.number)}" rel="next" data-scene-keep>Continue reading: ${escapeHtml(positionLabel(next))} <span aria-hidden="true">→</span></a><p class="chapter-saved" data-place-note hidden>Your place is saved on this device. No account needed.</p></div>` : ''}
<section class="lab-chapter-end" aria-label="End of the chapter"><div class="lab-chapter-end-actions">${act('Recap', reader('recap', lastParagraph), 'recap', 'lab-chapter-recap')}${act('Quiz me', reader('quiz'), 'quiz', 'lab-chapter-recap')}</div></section>
<nav class="scene-turns" aria-label="Chapters">${turn(previous, 'prev')}<a class="scene-contents" href="/read/${book.id}#chapters" data-scene-keep>Contents</a>${turn(next, 'next')}</nav>
${note ? `<p class="chapter-note">${note}</p>` : ''}
${chapterList}${bookPage ? relatedBooksHtml(bookPage.related) : ''}
</article>
</div></div>
<aside class="scene-margin" aria-label="Margin"><section class="source-margin-item is-open is-actions is-hint"><div class="source-margin-content">
<div class="lab-first-hint" data-testid="margin-first-hint">
<p class="lab-first-hint-text">Highlight any passage to have it explained, simplified, or to ask about it.</p>
<div class="lab-start-acts">${act(`Primer for ${escapeHtml(label)}`, reader('primer'), 'primer')}</div>
</div>
${askField('Or ask about this chapter', '', 'Ask about this chapter')}
</div></section></aside>
</div>
</div></div>
${pageFooterHtml()}
${askField('Ask about this chapter', 'scene-dock', 'Ask about this chapter')}
</div>
</div>
</body>
</html>
`
  return { bookId: book.id, chapterNumber: chapter.number, label, title, html }
}

/**
 * Every chapter page of a book, in edition order; with `bookPage`, the book page too (chapterNumber 0: the build
 * writes it ahead of chapter 1 in the book's first pack).
 */
export function renderChapterPages(input: {
  book: Book
  modern: Edition
  original: Edition | null
  originalKey: string | null
  note: string | null
  indexable: boolean
  bookPage?: boolean
  /** The indexable shelf hubs the book is on, for the book page's "Shelves:" line. */
  shelves?: readonly ShelfLink[]
  /** Related books, for the book page's "Related books:" line after the text. */
  related?: readonly RelatedBookLink[]
  /** The book's Danish pages: hreflang on the book page, and on the chapter pages when they are indexable. */
  danish?: DanishCounterpart | null
}): ChapterPage[] {
  const { book, modern } = input
  const originals = new Map((input.original?.chapters ?? []).map(chapter => [chapter.number, chapter]))
  const labels = chapterLabels(modern.chapters)
  const positions = chapterPositions(labels)
  const ownLabels = ownLabelCounts(modern.chapters)
  const titles = chapterPageTitles(book, modern.chapters, positions, ownLabels)
  const originalLang = input.originalKey?.split('-').pop() || 'en'
  const render = (chapter: EditionChapter, bookPage: BookPageFrame | null) => renderChapterPage({
    book: { id: book.id, title: book.title, author: book.author },
    chapters: modern.chapters, labels, positions, ownLabels, titles, chapterNumber: chapter.number,
    original: originals.get(chapter.number) ?? null,
    originalLabel: input.originalKey ? editionLabel(book, input.originalKey) : null,
    originalLang,
    modernLabel: editionLabel(book, 'modern-en'),
    // The book page stays indexable for every book, as /read/{bookId} always was; the allowlist decides the chapters.
    note: input.note, indexable: input.indexable || !!bookPage, bookPage,
    danish: input.danish && (bookPage || input.indexable) ? input.danish : null,
  })
  const pages = modern.chapters.map(chapter => render(chapter, null))
  if (!input.bookPage || !modern.chapters.length) return pages
  const front = render(modern.chapters[0], { structure: structureFacts(labels.values()), source: editionSource(book), shelves: input.shelves, related: input.related })
  return [{ ...front, chapterNumber: 0 }, ...pages]
}

// ===== Shelf hubs =====

export interface ShelfHub { shelfId: string; heading: string; indexable: boolean; bookIds: string[]; html: string }

export const shelfHubPath = (shelfId: string) => `/read/shelf/${shelfId}`

/** The longest meta description a search result shows whole. */
const MAX_DESCRIPTION_CHARS = 155

/**
 * A shelf hub's meta description, from the library's own words (SEO audit, 1 Dec 2026): the shelf's line, how many
 * books it holds and their titles, as many as fit. "Doubles, monsters, dark houses. 4 books to read free on Tinct in
 * modern English: Frankenstein, Dracula, …". A book some countries do not get (regionRestrictions.ts) is not named,
 * and then the count is left out, since those visitors see one book fewer.
 */
export function shelfHubDescription(sub: string, books: ReadonlyArray<{ id: string; title: string }>, modern: boolean): string {
  const titles = books.filter(book => !bookHasCountryRestriction(book.id)).map(book => book.title)
  const counted = titles.length === books.length
  const lead = `${sub.replace(/[.\s]+$/, '')}. ${counted ? `${titles.length} ${titles.length === 1 ? 'book' : 'books'}` : 'Books'} to read free on Tinct${modern ? ' in modern English' : ''}`
  const list = (shown: readonly string[], more: boolean) => shown.length === 1 && !more ? shown[0]
    : more ? `${shown.join(', ')} and more` : `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}`
  for (let count = titles.length; count >= 1; count -= 1) {
    const text = `${lead}: ${list(titles.slice(0, count), count < titles.length || !counted)}.`
    if (text.length <= MAX_DESCRIPTION_CHARS) return text
  }
  return `${lead}.`
}

/**
 * One page per library shelf (`/read/shelf/{shelf}`), built only from what the library already has: the shelf's
 * title as a one-line heading, the shelf's line under it, and each book's title, cover, author, year and one-line
 * blurb (LIBRARY_BOOK_META) with a link to its book page. "in modern English" is added to the heading only when
 * every book listed has a Modern English edition. Indexable only when it lists an indexable book.
 */
export function renderShelfHubs(input: {
  /** Books with a book page, in the registry's order. */
  books: ReadonlyArray<Pick<Book, 'id' | 'title'> & { modern: boolean; cover: string | null }>
  indexableBooks: ReadonlySet<string>
}): ShelfHub[] {
  const byId = new Map(input.books.map(book => [book.id, book]))
  const metas = LIBRARY_BOOK_META.filter(meta => byId.has(meta.id))
  const order = LIBRARY_HOUSES.flatMap(house => house.shelves)
  const shelfIds = [...order, ...Object.keys(LIBRARY_SHELVES).filter(id => !order.includes(id))]
  const hubs: ShelfHub[] = []
  for (const shelfId of shelfIds) {
    const shelf = LIBRARY_SHELVES[shelfId]
    const books = metas.filter(meta => meta.shelves.includes(shelfId)).map(meta => byId.get(meta.id)!)
    if (!shelf || !books.length) continue
    const heading = books.every(book => book.modern) ? `${shelf.title} in modern English` : shelf.title
    const indexable = books.some(book => input.indexableBooks.has(book.id))
    const canonical = `${CHAPTER_PAGE_ORIGIN}${shelfHubPath(shelfId)}`
    const metaOf = new Map(metas.map(meta => [meta.id, meta]))
    const facts = (id: string) => {
      const meta = metaOf.get(id)!
      const line = [meta.author, meta.year].filter(Boolean).join(' · ')
      return `${line ? `<span class="hub-meta">${escapeHtml(line)}</span>` : ''}${meta.blurb ? `<span class="hub-blurb">${escapeHtml(meta.blurb)}</span>` : ''}`
    }
    const items = books.map(book => `<li><a href="/read/${book.id}">${book.cover ? `<img src="${escapeHtml(book.cover)}" alt="" width="180" height="270" loading="lazy" decoding="async">` : '<span class="hub-cover-blank" aria-hidden="true"></span>'}<span class="tui-book-title">${escapeHtml(book.title)}</span>${facts(book.id)}</a></li>`).join('\n')
    const description = shelfHubDescription(shelf.sub, books, books.every(book => book.modern))
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage', '@id': `${canonical}#page`, url: canonical, name: heading, description,
          // Flat entries: the region gate (withoutRestrictedCards) removes a book's entry by its braces.
          hasPart: books.map(book => ({ '@type': 'Book', name: book.title, url: `${CHAPTER_PAGE_ORIGIN}/read/${book.id}` })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Library', item: `${CHAPTER_PAGE_ORIGIN}/read/` },
            { '@type': 'ListItem', position: 2, name: shelf.title, item: canonical },
          ],
        },
      ],
    }
    const html = `<!doctype html>
<html lang="en" data-tui-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <!--tinct:seo-->
  <title>${escapeHtml(fitTitle([`${heading} | Tinct`, `${shelf.title} | Tinct`], { head: shelf.title, tail: ' | Tinct' }))}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${indexable ? '' : '<meta name="robots" content="noindex, follow">\n  '}<link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(heading)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Tinct">
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
  <!--/tinct:seo-->
  <link rel="stylesheet" href="/fonts/tinct-fonts.css">
  <link rel="stylesheet" href="/lab/tinct-ui.css?v=20261009rel10">
  <script type="module" src="/lab/internal-traffic.js"></script>
  <script type="module" src="${sceneAssetPlaceholder('landing.js')}"></script>
  <style>
    html, body { margin: 0; background: var(--tui-paper); color: var(--tui-ink); }
    body { font-family: var(--tui-font-ui); -webkit-font-smoothing: antialiased; }
    .hub-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px max(20px, 2.5vw); }
    .hub-top a { color: var(--tui-ink); text-decoration: none; font-size: var(--tui-text-ui); }
    .hub-top .hub-logo { font-family: var(--tui-font-serif); font-size: 30px; letter-spacing: -1.5px; }
    .hub-links { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px 20px; }
    main { max-width: 1180px; margin: 0 auto; padding: 24px max(20px, 2.5vw) 80px; }
    /* Two families on the screen: the books' serif (title and book titles) and the system face for the links. */
    h1 { margin: 0 0 32px; font: 500 var(--tui-text-3xl)/1.1 var(--tui-font-serif); letter-spacing: -.01em; }
    .hub-sub { margin: -22px 0 32px; font-size: var(--tui-text-ui); color: var(--tui-ink-muted); }
    .hub-books { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 32px 24px; }
    .hub-books a { display: grid; gap: 10px; color: var(--tui-ink); text-decoration: none; }
    .hub-books img, .hub-cover-blank { display: block; width: 100%; height: auto; aspect-ratio: 2 / 3; border-radius: 2px; box-shadow: var(--tui-shadow-sm); background: var(--tui-surface-2); }
    .hub-books a { align-content: start; }
    .hub-books .tui-book-title { font-size: var(--tui-text-body); line-height: 1.25; }
    .hub-meta { margin-top: -6px; font-size: 13px; line-height: 1.35; color: var(--tui-ink-muted); }
    .hub-blurb { font-size: 14px; line-height: 1.4; color: var(--tui-ink-muted); }
    .hub-books a:hover .tui-book-title, .hub-books a:focus-visible .tui-book-title { text-decoration: underline; text-underline-offset: 3px; }
    @media (max-width: 520px) { .hub-books { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px 16px; } }
  </style>
</head>
<body>
<nav class="hub-top"><a class="hub-logo" href="/">tinct</a><span class="hub-links"><a href="/modern-english">Every classic in modern English</a><a href="/read/">Library</a></span></nav>
<main>
<h1>${escapeHtml(heading)}</h1>
${shelf.sub ? `<p class="hub-sub">${escapeHtml(shelf.sub)}</p>\n` : ''}<ul class="hub-books">
${items}
</ul>
</main>
</body>
</html>
`
    hubs.push({ shelfId, heading, indexable, bookIds: books.map(book => book.id), html })
  }
  return hubs
}
