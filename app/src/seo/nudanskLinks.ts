/**
 * A link that opens one book in Danish: `/nudansk/<its Danish title>` (Anders, 27 Nov 2026: "there should be a direct
 * link … if I want to give a person a link to a Danish book, probably just its Danish title"). `/nudansk/kriton`
 * opens Crito in modern Danish, as its card on /nudansk does. The Worker answers these with a redirect to the reader.
 *
 * The address is the title as /nudansk shows it (danishTitles.ts, else the English title), lower-cased, with æ, ø
 * and å written ae, oe and aa as Danish web addresses do. A book's other Danish titles and its id open it too, so a
 * link keeps working when a title on the page changes.
 */
import { BOOKS } from '../data/bookRegistry'
import { danishTitlesFor } from '../data/danishTitles'
import { OFFERED_DANISH_EDITIONS } from '../data/editionAvailability'

export const NUDANSK_LINK_PREFIX = '/nudansk/'

/** "Sokrates’ forsvarstale" → "sokrates-forsvarstale"; "Ødipus i Kolonos" → "oedipus-i-kolonos". */
export function danishSlug(title: string): string {
  return title.toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/['’‘]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const offeredInDanish = () => BOOKS.filter(book => OFFERED_DANISH_EDITIONS.has(`${book.id}/modern-da`))

/** The address of a book's Danish link: `/nudansk/` and the title /nudansk shows for it. */
export function nudanskBookPath(bookId: string): string | null {
  const book = offeredInDanish().find(item => item.id === bookId)
  return book ? NUDANSK_LINK_PREFIX + danishSlug(danishTitlesFor(book.id)[0] ?? book.title) : null
}

let bySlug: Map<string, string> | null = null
function slugs(): Map<string, string> {
  if (bySlug) return bySlug
  const books = offeredInDanish()
  const map = new Map<string, string>()
  // The title on the page first, for every book; then other titles and ids, never over a title already taken.
  for (const book of books) map.set(danishSlug(danishTitlesFor(book.id)[0] ?? book.title), book.id)
  for (const book of books) {
    for (const name of [...danishTitlesFor(book.id).slice(1), book.title, book.id]) {
      const slug = danishSlug(name)
      if (slug && !map.has(slug)) map.set(slug, book.id)
    }
  }
  bySlug = map
  return map
}

/** The book a `/nudansk/<name>` address opens, or null. Case and a trailing slash do not matter. */
export function nudanskBookForSlug(name: string): string | null {
  let decoded = name
  try { decoded = decodeURIComponent(name) } catch { /* a stray % is read as written */ }
  return slugs().get(danishSlug(decoded)) ?? null
}

// ===== The Danish book pages (Anders, 1 Dec 2026: crawlable Danish pages; src/seo/danishPages.ts) =====
// `/nudansk/<slug>` is the book's Danish page (its first chapter or scene under the book's head, the list below);
// `/nudansk/<slug>/kapitel-<n>` a chapter, `/nudansk/<slug>/akt-<a>-scene-<s>` (or `prolog`, `akt-<a>-prolog`) a
// scene of the five plays with English scene pages. <slug> is the address above; the other names keep answering,
// with a permanent redirect to it.

/** A chapter's Danish page. `/nudansk/frankenstein/kapitel-5`. */
export function danishChapterPath(bookId: string, chapter: number): string | null {
  const book = nudanskBookPath(bookId)
  return book ? `${book}/kapitel-${chapter}` : null
}

/** The Danish name of an English scene address: act-3-scene-1 → akt-3-scene-1, prologue → prolog, act-2-prologue → akt-2-prolog. */
export function danishSceneSlug(englishSlug: string): string {
  return englishSlug.replace(/^act-/, 'akt-').replace(/(^|-)prologue$/, '$1prolog')
}

/** The address under a Danish book page the Worker answers: a chapter or a scene. */
export const DANISH_UNIT_RE = /^(?:kapitel-\d{1,5}|akt-\d{1,2}-scene-\d{1,2}|akt-\d{1,2}-prolog|prolog)$/
