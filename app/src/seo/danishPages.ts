/**
 * Crawlable Danish book pages (Anders, 1 Dec 2026: "google and bing need access to danish books too", "that
 * includes danish interface"): the Danish counterpart of the English `/read/{bookId}` book pages and their chapter
 * and scene pages, for every book Tinct offers in modern Danish (the books /nudansk lists, nudanskBooks()).
 *
 *   /nudansk/{slug}                    the book page: its first chapter (or scene) under the book's head, the list below
 *   /nudansk/{slug}/kapitel-{n}        a chapter (n: the chapter's number, as in /read/{bookId}/chapter-{n})
 *   /nudansk/{slug}/akt-{a}-scene-{s}  a scene of the five plays with English scene pages (and prolog, akt-{a}-prolog)
 *
 * {slug} is the book's /nudansk link (nudanskLinks.ts: its Danish title, as /nudansk shows it). The page is the
 * English page's design, built from the same pieces (scenePages.tsx, chapterPages.tsx) with the modern Danish text
 * (the book's modern-da edition) beside the same original, and every interface word in Danish (pageCopy.ts). Titles
 * come from danishTitles.ts (else the English title), authors from DANISH_AUTHOR_NAMES; chapter labels are the
 * English pages' labels with the unit named in Danish ("Letter 1" → "Brev 1"), else "Kapitel N".
 *
 * Indexing mirrors the English side: every Danish book page is indexable; its chapter pages are indexable only for a
 * book whose English chapter pages are (seoIndexAllowlist.ts, chapterPagePlans), and `noindex, follow` otherwise; the
 * plays' scene pages are indexable as the English ones are. Pages that may both be indexed name each other (hreflang).
 *
 * Every hand-over opens the reader at edition=modern-da: the margin's introduction, the ask field and, as on the
 * English pages, a selection in the Danish text (the page script's selection bar, in Danish; the margin's hint says
 * so), which the reader opens in modern Danish at the passage with the selection ready (LabApp's scene hand-over).
 *
 * The text switch names the other text by its language, in Danish (Anders, 2 Dec 2026: "make the switch between
 * nudansk and 'english' and then its implied that its orig-english"): "Nudansk | Engelsk" beside an English original
 * or English translation, "Dansk", "Tysk", "Italiensk", "Russisk" … beside an original in that language.
 *
 * Pure: no file system. scripts/seo/build-chapter-pages.mjs bundles this module and writes the files.
 */
import { BOOKS } from '../data/bookRegistry'
import { danishTitlesFor } from '../data/danishTitles'
import { FIGURE_MARK } from '../lab/labFigures'
import { stripUnderscoreEmphasis } from '../lab/emphasisText'
import { registerShakespeareSpeakers, registerVerseLines, resetVerseLines, type VerseLineSidecar } from '../lab/labVerseLines'
import type { Book } from '../types'
import { chapterPositions, curlyQuotes, fitTitle, structureFacts, type StructureWords } from './bookStructure'
import { CHAPTER_CSS_PLACEHOLDER, chapterLabels, chapterName, renderChapterMinimap, restingHeader } from './chapterPages'
import { hreflangLinks, type DanishCounterpart } from './hreflang'
import { danishAuthor, hasLiveModernDanish, NUDANSK_PATH } from './modernEnglishPage'
import { danishChapterPath, danishSceneSlug, nudanskBookPath } from './nudanskLinks'
import { DA_PAGE_COPY, DA_WORDS, danishLanguageName, type ReadingPageCopy, type UnitCopy } from './pageCopy'
import {
  READER_CSS_PLACEHOLDER, READER_ROOT_STYLE, SCENE_PAGE_BOOKS, SCENE_PAGE_ORIGIN, act, askField, escapeHtml, headerHtml,
  bookHeadHtml, pageFooterHtml, positionHtml, renderMinimap, renderParagraph, sceneAssetPlaceholder, sceneHandoffHref,
  sceneSlug, splitSceneTitle, viewSwitchHtml, type Edition, type EditionChapter, type TextView,
} from './scenePages'
import type { SceneHandoffAction } from '../lab/labSceneHandoff'
import { pageEndBarHtml } from './pageEndBar'

/** The edition the Danish pages show, and so the edition the reader opens for a hand-over. */
export const DANISH_PAGE_EDITION = 'modern-da'
const ORIGIN = SCENE_PAGE_ORIGIN
const copy = DA_PAGE_COPY

export type DanishPageKind = 'chapters' | 'scenes'

export interface DanishPagePlan {
  book: Book
  /** /nudansk/{slug}. */
  slug: string
  kind: DanishPageKind
  /** Its English pages: chapter pages (/read/{id}/chapter-N), scene pages, or only the book page (the library page). */
  english: 'chapters' | 'scenes' | 'book'
  /** Search engines may index its chapter (or scene) pages; the book page is always indexable. */
  indexable: boolean
}

/**
 * The books that get Danish pages: offered in modern Danish and live (hasLiveModernDanish, the /nudansk list), with
 * modern-da and modern-en edition files a reader may open (`available`). `englishChapters` is the English chapter
 * pages' plan per book (chapterPagePlans): a book whose English chapter pages are indexable has indexable Danish
 * chapter pages too.
 */
export function danishPagePlans(input: {
  available: (bookId: string, key: string) => boolean
  englishChapters: ReadonlyMap<string, { indexable: boolean }>
}): DanishPagePlan[] {
  const plans: DanishPagePlan[] = []
  for (const book of BOOKS) {
    if (!hasLiveModernDanish(book) || !input.available(book.id, 'modern-da') || !input.available(book.id, 'modern-en')) continue
    const path = nudanskBookPath(book.id)
    if (!path) continue
    const scenes = (SCENE_PAGE_BOOKS as readonly string[]).includes(book.id)
    const english = input.englishChapters.get(book.id)
    plans.push({
      book, slug: path.slice('/nudansk/'.length), kind: scenes ? 'scenes' : 'chapters',
      english: scenes ? 'scenes' : english ? 'chapters' : 'book',
      indexable: scenes || !!english?.indexable,
    })
  }
  return plans
}

/** The Danish counterpart an English page names (hreflang), for a book with Danish pages. */
export function danishCounterpart(bookId: string): DanishCounterpart | null {
  const book = nudanskBookPath(bookId)
  if (!book) return null
  return { book, chapter: number => danishChapterPath(bookId, number)!, scene: slug => `${book}/${danishSceneSlug(slug)}` }
}

// ===== Words =====

/** The unit names the English labels use (chapterPages.tsx UNIT), in Danish. */
const DANISH_UNITS: Readonly<Record<string, string>> = {
  Chapter: 'Kapitel', Letter: 'Brev', Book: 'Bog', Part: 'Del', Section: 'Afsnit', Canto: 'Sang', Episode: 'Episode',
  Tablet: 'Tavle', Meditation: 'Meditation', Volume: 'Bind', 'No.': 'Nr.', Act: 'Akt', Scene: 'Scene',
}
const DANISH_NAMED_UNITS: Readonly<Record<string, string>> = {
  Prologue: 'Prolog', Epilogue: 'Epilog', 'First Epilogue': 'Første epilog', 'Second Epilogue': 'Anden epilog',
  Prelude: 'Forspil', Finale: 'Finale', Preface: 'Forord', Introduction: 'Indledning', Conclusion: 'Afslutning',
  Appendix: 'Appendiks', Inferno: 'Inferno', Purgatorio: 'Purgatorio', Paradiso: 'Paradiso',
}
const WORD_NUMBERS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen']
const DANISH_PLURALS: Readonly<Record<string, string>> = {
  kapitel: 'kapitler', brev: 'breve', bog: 'bøger', del: 'dele', afsnit: 'afsnit', sang: 'sange', episode: 'episoder',
  tavle: 'tavler', meditation: 'meditationer', bind: 'bind', 'nr.': 'numre', akt: 'akter', scene: 'scener',
  prolog: 'prologer', epilog: 'epiloger',
}
export const DANISH_STRUCTURE_WORDS: StructureWords = {
  plural: (word, count) => {
    const lower = word.toLowerCase()
    return count === 1 ? lower : DANISH_PLURALS[lower] ?? `${lower}er`
  },
  and: 'og',
}

/** One English label unit in Danish ("Book One (1805)" → "Bog 1 (1805)"), or null when it is not a plain unit. */
function danishUnit(unit: string): string | null {
  if (DANISH_NAMED_UNITS[unit]) return DANISH_NAMED_UNITS[unit]
  const match = unit.match(/^([A-Za-z]+\.?) (\d{1,4}|[IVXLC]{1,8}|[A-Z][a-z]+)( \(\d{4}\))?$/)
  if (!match || !DANISH_UNITS[match[1]]) return null
  const word = WORD_NUMBERS.indexOf(match[2])
  const number = /^(?:\d+|[IVXLC]+)$/.test(match[2]) ? match[2] : word >= 0 ? String(word + 1) : null
  return number ? `${DANISH_UNITS[match[1]]} ${number}${match[3] ?? ''}` : null
}

/** An English label in Danish: "Part 1, Chapter 3" → "Del 1, kapitel 3"; null when a unit has no Danish name here. */
export function danishLabel(label: string): string | null {
  const units = label.split(', ').map(danishUnit)
  if (units.some(unit => !unit)) return null
  return units.map((unit, index) => index ? unit!.charAt(0).toLowerCase() + unit!.slice(1) : unit!).join(', ')
}

const SCENE_LABEL = /^(?:Act \d{1,2}, (?:Scene \d{1,2}|Prologue)|Prologue|Epilogue)$/

/**
 * Each chapter's Danish label, from the English edition's chapters (the same numbers): the English pages' labels
 * (chapterLabels; a play's "Act 3, Scene 1") in Danish, or "Kapitel N" for every chapter when one has no Danish name.
 */
export function danishLabels(englishChapters: readonly Pick<EditionChapter, 'number' | 'title'>[]): Map<number, string> {
  const scenes = englishChapters.map(chapter => splitSceneTitle(chapter.title).scene)
  const english = scenes.every(scene => SCENE_LABEL.test(scene)) && new Set(scenes).size === scenes.length
    ? new Map(englishChapters.map((chapter, index) => [chapter.number, scenes[index]]))
    : chapterLabels(englishChapters)
  const danish = [...english].map(([number, label]) => [number, danishLabel(label)] as const)
  if (danish.every(([, label]) => label) && new Set(danish.map(([, label]) => label)).size === danish.length) return new Map(danish as Array<[number, string]>)
  return new Map(englishChapters.map(chapter => [chapter.number, `Kapitel ${chapter.number}`]))
}

/**
 * The line under a Danish chapter's heading: its own name, where the English page shows one. A title that is only a
 * name ("Sara") is shown whole; "Kapitel 1 — Anelser" shows "Anelser"; a title that is only its place shows nothing.
 */
export function danishChapterName(danishTitle: string, englishTitle: string, englishLabel: string): string | null {
  const english = chapterName(englishTitle, englishLabel)
  if (!english) return null
  const plain = stripUnderscoreEmphasis(danishTitle).text.trim()
  if (english === stripUnderscoreEmphasis(englishTitle).text.trim()) return plain
  const dash = plain.indexOf(' — ')
  if (dash >= 0) return plain.slice(dash + 3)
  const stop = plain.match(/^[^.]{1,40}\. (.+)$/)
  return stop ? stop[1] : plain
}

/** "Frankenstein på nudansk, gratis | Tinct", in the longest form that fits. */
export function danishBookPageTitle(title: string): string {
  return fitTitle([`${title} på nudansk, gratis | Tinct`, `${title} på nudansk | Tinct`, `${title} | Tinct`], { head: title, tail: ' | Tinct' })
}

/** "Frankenstein, Kapitel 5 af 24 på nudansk | Tinct", then shorter forms. */
export function danishUnitPageTitle(title: string, label: string, of: number | null, number: number, scene: boolean): string {
  const at = `${title}, ${label}${of ? ` ${copy.of} ${of}` : ''}`
  const tail = scene ? `, ${label} | Tinct` : ` — ${DA_WORDS.chapterShort} ${number} | Tinct`
  return fitTitle([`${at} på nudansk | Tinct`, `${at} | Tinct`, `${title}${tail}`], { head: title, tail })
}

/** /nudansk's own description, for one book: "Frankenstein af Mary Shelley: 4 breve og 24 kapitler på nudansk, …". */
export function danishBookPageDescription(title: string, author: string, units: string, original: boolean): string {
  return `${title} af ${author}${units ? `: ${units}` : ''} ${DA_WORDS.free}${original ? `, ${DA_WORDS.withOriginal}` : ''}.`
}

export function danishUnitPageDescription(title: string, label: string, original: boolean): string {
  return `${label} af ${title} ${DA_WORDS.free}${original ? `, ${DA_WORDS.withOriginal}` : ''}.`
}

/** The edition note: /nudansk's own note (the Danish is made from Tinct's modern English), under the English pages' lead. */
export function danishNoteHtml(original: boolean): string {
  return `<strong>${escapeHtml(DA_WORDS.noteLead)}</strong> ${escapeHtml(DA_WORDS.note)}${original ? ` ${escapeHtml(DA_WORDS.noteOriginal)}` : ''}`
}

// ===== The pages =====

export interface DanishPage {
  bookId: string
  /** 0: the book page; else the chapter's number (also for a scene). */
  chapterNumber: number
  /** The page's address under /nudansk/{slug}/ ('' for the book page). */
  unit: string
  title: string
  indexable: boolean
  html: string
}

const isFigure = (text: string) => text.startsWith(FIGURE_MARK)

/**
 * Every Danish page of a book: the book page first (chapterNumber 0), then each chapter or scene in edition order.
 * `modern` is the modern-da edition, `english` the modern-en (its chapter titles give the labels and the scene
 * addresses; the numbers must match), `original` the original the English page shows beside it.
 */
export function renderDanishPages(input: {
  plan: DanishPagePlan
  modern: Edition
  english: Edition
  original: Edition | null
  /** The original's edition key ("original-en", "original-da"): its language names it in the switch. */
  originalKey?: string | null
  /** `{bookId}-lines.json` when it lineates original-en (Hamlet, Macbeth). */
  originalLines?: VerseLineSidecar | null
}): DanishPage[] {
  const { plan, modern, english } = input
  const { book } = plan
  if (modern.chapters.length !== english.chapters.length || modern.chapters.some((chapter, index) => chapter.number !== english.chapters[index].number)) {
    throw new Error(`[danish pages] ${book.id}: the modern-da chapters do not match the modern-en chapters`)
  }
  const scenes = plan.kind === 'scenes'
  const title = danishTitlesFor(book.id)[0] ?? book.title
  const author = danishAuthor(book.author)
  const bookPath = `/nudansk/${plan.slug}`
  const englishSlugs = new Map(english.chapters.map(chapter => [chapter.number, scenes ? sceneSlug(chapter.title) : '']))
  const unitOf = (number: number) => scenes ? danishSceneSlug(englishSlugs.get(number)!) : `kapitel-${number}`
  const first = modern.chapters[0]
  const pathOf = (number: number) => number === first.number ? bookPath : `${bookPath}/${unitOf(number)}`
  const englishPathOf = (number: number): string | null => number === first.number ? `/read/${book.id}`
    : plan.english === 'chapters' ? `/read/${book.id}/chapter-${number}`
      : plan.english === 'scenes' ? `/read/${book.id}/${englishSlugs.get(number)}` : null
  const labels = danishLabels(english.chapters)
  const englishLabels = scenes ? new Map(english.chapters.map(chapter => [chapter.number, splitSceneTitle(chapter.title).scene])) : chapterLabels(english.chapters)
  const positions = chapterPositions(labels)
  const structure = structureFacts(labels.values(), DANISH_STRUCTURE_WORDS)
  const originals = new Map((input.original?.chapters ?? []).map(chapter => [chapter.number, chapter]))
  const unitCopy: UnitCopy = scenes ? copy.scene : copy.chapter
  const originalLang = input.originalKey?.split('-').pop() || 'en'
  const otherName = danishLanguageName(originalLang)
  const switchCopy: ReadingPageCopy = { ...copy, viewDesk: { ...copy.viewDesk, original: otherName }, viewPhone: { ...copy.viewPhone, original: otherName } }
  const view: TextView = scenes ? 'both' : 'modern'
  const fullLabel = (number: number) => {
    const at = positions.get(number)!
    return `${at.label}${at.of ? ` ${copy.of} ${at.of}` : ''}`
  }

  const render = (chapter: EditionChapter, bookPage: boolean): DanishPage => {
    const index = modern.chapters.indexOf(chapter)
    const original = originals.get(chapter.number) ?? null
    const englishChapter = english.chapters[index]
    resetVerseLines()
    const modernParagraphs = chapter.paragraphs.map(curlyQuotes)
    if (scenes) {
      registerShakespeareSpeakers(modernParagraphs)
      if (original) {
        if (input.originalLines?.edition === 'original-en') registerVerseLines(original.paragraphs, input.originalLines.chapters[String(chapter.number)])
        registerShakespeareSpeakers(original.paragraphs)
      }
    }
    const label = labels.get(chapter.number)!
    const position = positions.get(chapter.number)!
    const path = bookPage ? bookPath : `${bookPath}/${unitOf(chapter.number)}`
    const canonical = `${ORIGIN}${pathOf(chapter.number)}`
    const indexable = bookPage || plan.indexable
    const englishPath = indexable ? (bookPage ? `/read/${book.id}` : englishPathOf(chapter.number)) : null
    const pageTitle = bookPage ? danishBookPageTitle(title) : danishUnitPageTitle(title, position.label, position.of, chapter.number, scenes)
    const description = bookPage ? danishBookPageDescription(title, author, structure.units, !!input.original) : danishUnitPageDescription(title, position.label, !!input.original)
    const name = scenes ? (splitSceneTitle(chapter.title).place || null) : danishChapterName(chapter.title, englishChapter.title, englishLabels.get(chapter.number)!)
    const reader = (action: SceneHandoffAction, at?: number) => sceneHandoffHref(book.id, chapter.number, action, at, DANISH_PAGE_EDITION)
    const previous = modern.chapters[index - 1]
    const next = modern.chapters[index + 1]
    const turn = (target: EditionChapter | undefined, rel: 'prev' | 'next') => target
      ? `<a href="${pathOf(target.number)}" rel="${rel}" data-scene-keep>${rel === 'prev' ? '← ' : ''}${escapeHtml(labels.get(target.number)!)}${rel === 'next' ? ' →' : ''}</a>`
      : '<span></span>'
    const paragraph = (text: string, at: number, prefix: string, figureClass: string) => isFigure(text)
      ? `<p class="lab-hearing-line chapter-figure ${figureClass}" aria-hidden="true"></p>`
      : prefix === 'lab-p-' ? renderParagraph(text, at) : renderParagraph(text, at, prefix).replace(` data-p="${at}"`, '')
    const bookLd = { '@type': 'Book', '@id': `${ORIGIN}${bookPath}#book`, name: title, author: { '@type': 'Person', name: author }, url: `${ORIGIN}${bookPath}`, inLanguage: 'da' }
    const crumbs = [
      { '@type': 'ListItem', position: 1, name: DA_WORDS.hub, item: `${ORIGIN}${NUDANSK_PATH}` },
      { '@type': 'ListItem', position: 2, name: title, item: `${ORIGIN}${bookPath}` },
      ...(bookPage ? [] : [{ '@type': 'ListItem', position: 3, name: position.label, item: `${ORIGIN}${path}` }]),
    ]
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        bookPage
          ? { ...bookLd, isAccessibleForFree: true, description }
          : { '@type': 'WebPage', '@id': `${canonical}#page`, url: canonical, name: pageTitle.replace(/ \| Tinct$/, ''), description, inLanguage: 'da', isPartOf: bookLd, isAccessibleForFree: true },
        { '@type': 'BreadcrumbList', itemListElement: crumbs },
      ],
    }
    const switchDesk = original ? viewSwitchHtml('desk', view, switchCopy) : ''
    const switchPhone = original ? viewSwitchHtml('phone', view, switchCopy) : ''
    // The English page is named by hreflang (and the reader's Sprog choice), not by a link above the text.
    const bookHead = bookHeadHtml({
      title, author, unit: fullLabel(chapter.number), bookPage, name, switchHtml: switchPhone,
      extra: bookPage ? `\n<a class="book-resume" href="${bookPath}" data-place-resume hidden></a>` : '',
    })
    const list = bookPage ? `<section class="book-chapters" id="chapters" aria-labelledby="chapters-title">
<h2 id="chapters-title">${escapeHtml(unitCopy.listHeading)}</h2>
<ol>
${modern.chapters.map(item => `<li><a href="${pathOf(item.number)}" data-scene-keep>${escapeHtml(stripUnderscoreEmphasis(item.title).text)}</a></li>`).join('\n')}
</ol>
</section>` : ''
    const header = headerHtml({ id: book.id, title, author }, chapter, {
      labelHtml: positionHtml(position.label, position.of, copy), switchHtml: switchDesk, copy,
      backHref: NUDANSK_PATH, bookHref: bookPath, edition: DANISH_PAGE_EDITION,
    })
    const html = `<!doctype html>
<html lang="da" class="tinct-scene${scenes ? '' : ' tinct-chapter'}" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <!--tinct:seo-->
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${indexable ? '' : '<meta name="robots" content="noindex, follow">\n  '}<link rel="canonical" href="${escapeHtml(canonical)}">
  ${englishPath ? `${hreflangLinks(`${ORIGIN}${englishPath}`, canonical)}\n  ` : ''}<meta property="og:title" content="${escapeHtml(pageTitle.replace(/ \| Tinct$/, ''))}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:type" content="${bookPage ? 'book' : 'article'}">
  <meta property="og:site_name" content="Tinct">
  <meta property="og:locale" content="${copy.ogLocale}">
  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>
  <!--/tinct:seo-->
  <link rel="stylesheet" href="/fonts/tinct-fonts.css">
  ${READER_CSS_PLACEHOLDER}
  <link rel="stylesheet" href="${CHAPTER_CSS_PLACEHOLDER}">
  <script type="module" src="${sceneAssetPlaceholder('scene-page.js')}"></script>
</head>
<body>
<div id="root">
<div class="lab is-desktop" lang="da" data-scene-page="true"${scenes ? '' : ' data-chapter-page="true"'}${bookPage ? ' data-book-page="true"' : ''} data-shared-reader="true" data-continuous-reader="true"${scenes ? ' data-shakespeare="true" data-shakespeare-layout="verse"' : ''} data-theme="light" data-lab-layout="desktop" data-reader-controls="desktop" data-chrome-version="v2" data-book-id="${book.id}" data-chapter="${chapter.number}" data-chapter-label="${escapeHtml(fullLabel(chapter.number))}" data-view="${view}" data-default-view="${view}" data-reader-edition="${DANISH_PAGE_EDITION}" data-scene-title="${escapeHtml(chapter.title)}" data-scene-paragraphs="${chapter.paragraphs.length}" style="${READER_ROOT_STYLE}">
<script src="${sceneAssetPlaceholder('scene-layout.js')}"></script>
${scenes ? header : restingHeader(header)}
<div class="lab-body"><div class="lab-page-wrap">
${scenes ? renderMinimap(modern.chapters, chapter.number) : renderChapterMinimap(modern.chapters, chapter.number)}
<div class="continuous-reader">
<div class="continuous-reader-paper"><div class="continuous-reader-window">
<article class="lab-passage lab-book is-reading${scenes ? '' : ' is-compare is-aligned-compare'}" data-scene-text="true">
${bookHead}
<div class="lab-hearing-stage chapter-pairs" data-scene-modern="true">
<div class="chapter-col chapter-col-modern">
<p class="chapter-col-head">${escapeHtml(copy.modernHead)}</p>
${modernParagraphs.map((text, at) => paragraph(text, at, 'lab-p-', 'is-modern')).join('\n')}
</div>
${original ? `<div class="chapter-col chapter-col-original" lang="${originalLang}">
<p class="chapter-col-head" lang="da">${escapeHtml(otherName)}</p>
${original.paragraphs.map((text, at) => paragraph(text, at, 'orig-p-', 'is-original')).join('\n')}
</div>` : ''}
</div>
${next ? `<div class="chapter-continue"><a class="chapter-continue-link" href="${pathOf(next.number)}" rel="next" data-scene-keep>${escapeHtml(copy.continueReading)}: ${escapeHtml(fullLabel(next.number))} <span aria-hidden="true">→</span></a><p class="chapter-saved" data-place-note hidden>${escapeHtml(copy.placeSaved)}</p></div>` : ''}
<section class="lab-chapter-end" aria-label="${escapeHtml(unitCopy.endAria)}"><div class="lab-chapter-end-actions">${act(escapeHtml(copy.recap), reader('recap', Math.max(0, chapter.paragraphs.length - 1)), 'recap', 'lab-chapter-recap')}${act(escapeHtml(copy.quiz), reader('quiz'), 'quiz', 'lab-chapter-recap')}</div></section>
${pageEndBarHtml({ copy, readerHref: sceneHandoffHref(book.id, chapter.number, null, Math.max(0, chapter.paragraphs.length - 1), DANISH_PAGE_EDITION) })}
<nav class="scene-turns" aria-label="${escapeHtml(unitCopy.turnsAria)}">${turn(previous, 'prev')}<a class="scene-contents" href="${bookPath}#chapters" data-scene-keep>${escapeHtml(copy.contents)}</a>${turn(next, 'next')}</nav>
<p class="chapter-note">${danishNoteHtml(!!input.original)}</p>
${list}
</article>
</div></div>
<aside class="scene-margin" aria-label="${escapeHtml(copy.margin)}"><section class="source-margin-item is-open is-actions is-hint"><div class="source-margin-content">
<div class="lab-first-hint" data-testid="margin-first-hint">
<p class="lab-first-hint-text">${escapeHtml(copy.hint)}</p>
<div class="lab-start-acts">${act(escapeHtml(copy.primerFor(label)), reader('primer'), 'primer')}</div>
</div>
${askField(unitCopy.orAsk, '', unitCopy.ask, copy)}
</div></section></aside>
</div>
</div></div>
${pageFooterHtml(copy)}
${askField(unitCopy.ask, 'scene-dock', unitCopy.ask, copy)}
</div>
</div>
</body>
</html>
`
    return { bookId: book.id, chapterNumber: bookPage ? 0 : chapter.number, unit: bookPage ? '' : unitOf(chapter.number), title: pageTitle, indexable, html }
  }

  const pages = modern.chapters.map(chapter => render(chapter, false))
  if (new Set(pages.map(page => page.unit)).size !== pages.length) throw new Error(`[danish pages] ${book.id}: two pages share an address`)
  if (modern.chapters.length) pages.unshift(render(first, true))
  resetVerseLines()
  return pages
}
