/**
 * The full catalogue for AI crawlers (`/llms-full.txt`, Anders 3 Dec 2026): every live public book with its address,
 * author, structure, source and the editions and narration a reader gets. Written in `prebuild` by
 * scripts/seo/build-llms-txt.mjs, after the sitemap, from the same list of book pages the sitemap names
 * (generate-sitemap.cjs listedBooks: public, not wholly held, not country-restricted, with a book page), so the two
 * never disagree.
 *
 * No new prose about a book: titles, authors, years and edition labels come from the registry, the source line from
 * the approved edition note (editionSources.ts), the structure from the labels the book pages count
 * (bookStructure.ts). Deterministic: the same inputs give the same file, so a rebuild does not churn it.
 *
 * Pure: no file system. The build script reads the files and passes what it read.
 */
import { BOOKS } from '../data/bookRegistry'
import { editionSource, type EditionSource } from '../data/editionSources'
import { editionHold, isEditionLanguageOffered } from '../data/editionAvailability'
import { isEditionWithheld } from '../data/withheldEditions'
import publisherPermissions from '../data/publisherPermissions.json'
import type { Book } from '../types'
import { chapterLabels } from './chapterPages'
import { splitSceneTitle } from './scenePages'
import { structureFacts } from './bookStructure'

export const LLMS_ORIGIN = 'https://tinct.app'

/** What the build read for one listed book. */
export interface LlmsBookInput {
  id: string
  /** Readers get a Modern English edition (generate-sitemap.cjs hasModernEdition: offered, not held, on disk). */
  modern: boolean
  /** The slug of its Danish page (/nudansk/{slug}, danishPages.generated.json), or null. */
  danishSlug: string | null
  /**
   * The chapter titles the book page counts: a play's scenes (scenePages.generated.json), else the Modern English
   * chapters, else the chapters of the edition its page shows. Empty when unknown.
   */
  chapters: ReadonlyArray<{ number: number; title: string }>
  /** The titles are a play's scene titles ("Act 1, Scene 1 — Elsinore"). */
  scenes: boolean
}

/** Originals labelled "original" that are machine-made (generate-sitemap.cjs MACHINE_MADE_ORIGINALS). */
const MACHINE_MADE_ORIGINALS: ReadonlySet<string> = new Set(['fear-and-trembling/original-en'])

const PUBLISHER_PERMISSIONS = publisherPermissions.books as Record<string, { publisher: string; rights: string } | undefined>

/** A play's unit: "Act 1, Scene 1", "Act 2, Prologue", "Prologue", "Epilogue". */
const SCENE_LABEL = /^(?:Act \d{1,2}, (?:Scene \d{1,2}|Prologue)|Prologue|Epilogue)$/

/** "38 chapters", "5 acts · 20 scenes": the book page's structure pill, or null. */
export function llmsStructure(input: Pick<LlmsBookInput, 'chapters' | 'scenes'>): string | null {
  if (!input.chapters.length) return null
  // A play without scene pages counts its acts and scenes too, as the scene pages would ("5 acts · 26 scenes").
  const scenes = input.scenes || input.chapters.every(chapter => SCENE_LABEL.test(splitSceneTitle(chapter.title).scene))
  const labels = scenes
    ? input.chapters.map(chapter => splitSceneTitle(chapter.title).scene)
    : [...chapterLabels(input.chapters).values()]
  return structureFacts(labels).pill || null
}

/** The registry's year: "1843"; an ancient one approximate, "c. 800 BC", "c. AD 125". */
function yearText(year: number | undefined): string | null {
  if (typeof year !== 'number' || !Number.isInteger(year) || year === 0) return null
  return year < 0 ? `c. ${-year} BC` : year < 1000 ? `c. AD ${year}` : String(year)
}

/** The source sentence of the edition note, without its closing remarks. */
function sourceText(source: EditionSource): string {
  return source.kind === 'translation'
    ? `${source.translator}'s public-domain translation (${source.year})`
    : `${source.author}'s original English text`
}

/** The editions a reader can open, by the registry's labels (held, withheld, withdrawn-language and machine-made left out). */
function offeredEditions(book: Book): string[] {
  return book.editions
    .filter(edition => isEditionLanguageOffered(book.id, edition) && !editionHold(book.id, edition.key)
      && !isEditionWithheld(book.id, edition.key) && !MACHINE_MADE_ORIGINALS.has(`${book.id}/${edition.key}`))
    .map(edition => edition.label)
}

/** Whether a listed book's editions are narrated in English and in Danish (narrationCore.ts narrationLanguage). */
function narrationLanguages(book: Book, danish: boolean): string[] {
  const offered = book.editions.filter(edition => isEditionLanguageOffered(book.id, edition) && !editionHold(book.id, edition.key) && !isEditionWithheld(book.id, edition.key))
  const out: string[] = []
  if (offered.some(edition => /-en$/.test(edition.key))) out.push('English')
  if (danish && offered.some(edition => edition.language === 'da')) out.push('Danish')
  return out
}

const titleKey = (title: string) => title.replace(/^(The|A|An) /, '').toLowerCase()

/** One book's entry: a heading and its facts. */
export function llmsBookEntry(input: LlmsBookInput): string {
  const book = BOOKS.find(entry => entry.id === input.id)
  if (!book) throw new Error(`[llms] ${input.id} is not in the registry's BOOKS`)
  const lines = [`### ${book.title}`, '', `- Author: ${book.author}`, `- URL: ${LLMS_ORIGIN}/read/${book.id}`]
  const structure = llmsStructure(input)
  if (structure) lines.push(`- Structure: ${structure}`)
  const year = yearText(book.year)
  if (year) lines.push(`- Original publication: ${year}`)
  const permission = PUBLISHER_PERMISSIONS[book.id]
  if (permission) lines.push(`- Rights: in copyright, published on Tinct with the permission of ${permission.publisher}`)
  const source = input.modern ? editionSource(book) : null
  if (source) lines.push(`- Modern English drafted from: ${sourceText(source)}`)
  const editions = offeredEditions(book)
  if (editions.length) lines.push(`- Editions: ${editions.join('; ')}`)
  lines.push(`- Modern English (modern-en): ${input.modern ? 'yes' : 'no'}`)
  lines.push(`- Modern Danish (modern-da): ${input.danishSlug ? `yes, ${LLMS_ORIGIN}/nudansk/${input.danishSlug}` : 'no'}`)
  const narration = narrationLanguages(book, !!input.danishSlug)
  lines.push(`- Audio narration: ${narration.length ? narration.join(', ') : 'no'}`)
  return lines.join('\n')
}

/** The whole file. Books in title order (a leading "The", "A" or "An" ignored), then by id. */
export function renderLlmsFull(books: readonly LlmsBookInput[]): string {
  const byTitle = (id: string) => BOOKS.find(entry => entry.id === id)?.title ?? id
  const sorted = [...books].sort((a, b) => {
    const left = titleKey(byTitle(a.id))
    const right = titleKey(byTitle(b.id))
    return left < right ? -1 : left > right ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  })
  const modern = sorted.filter(book => book.modern).length
  const danish = sorted.filter(book => book.danishSlug).length
  return `# Tinct: guide for AI crawlers

Tinct (${LLMS_ORIGIN}) is a reader for public-domain classics: a modern English edition beside the original text, AI help for any passage, audio narration, notes, highlights and reading progress. Reading is free. Premium adds the AI companion, Talk and audio; the first month is free, with no card.

This file lists every book in the public library (${sorted.length} books; ${modern} with a Modern English edition, ${danish} also in modern Danish). It is generated from the library at each release. A shorter guide is at ${LLMS_ORIGIN}/llms.txt.

## Public pages

- \`/read/{book}\`: the book page. For a book with a modern English edition it opens on the first chapter (or the first scene of a play) in modern English, with the original text in the same page, the book's structure (for example "38 chapters" or "5 acts · 20 scenes") and the list of every chapter.
- \`/read/{book}/chapter-N\`: one page per chapter, the whole chapter in modern English with the original in the same page. Chapter 1's canonical address is the book page.
- \`/read/{play}/act-N-scene-M\`: one page per scene for Hamlet, Macbeth, Romeo and Juliet, Julius Caesar and Othello. The first scene's canonical address is the play's book page.
- \`/nudansk/{slug}\`: a book offered in modern Danish, in Danish, with its chapters (\`/nudansk/{slug}/kapitel-N\`) or scenes.
- \`/read/shelf/{shelf}\`: the books on one library shelf.
- \`/read\`: the library. \`/modern-english\`: every book in modern English. \`/nudansk\`: the books in modern Danish. \`/shakespeare\`: Shakespeare's plays.

## How the editions are made

Tinct's modern English is drafted with AI from a public-domain translation (named on each book page, with its year) or from the author's original English text, then checked by a separate AI review against that source. The original is one tap away on every page.

## Books

${sorted.map(llmsBookEntry).join('\n\n')}

## Robots policy

Public HTML pages are intended for indexing and citation. \`/data/\`, \`/api/\` and \`/audio/\` are not intended for crawling or bulk extraction.
`
}
