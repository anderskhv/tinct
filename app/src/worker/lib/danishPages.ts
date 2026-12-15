/**
 * The Danish book, chapter and scene pages the build wrote (src/seo/danishPages.ts, scripts/seo/build-chapter-pages.mjs;
 * manifest committed beside the book data), in the chapter pages' packs (lib/chapterPages.ts). The Worker serves
 * /nudansk/{slug} and /nudansk/{slug}/{kapitel-N | akt-A-scene-S | prolog | akt-A-prolog} only for a page in this list.
 */
import manifest from '../../data/danishPages.generated.json'

type DanishEntry = {
  slug: string
  kind: 'chapters' | 'scenes'
  english: 'chapters' | 'scenes' | 'book'
  chapters: number
  /** Where its packs are: its English chapter packs (after the English pages), or packs of its own. */
  pack: 'chapter-packs' | 'da-packs'
  packs: number[]
  indexable: boolean
  units?: Record<string, number>
}
const BOOKS = (manifest as { books: Record<string, DanishEntry> }).books

/**
 * Where the Danish packs of a book without English chapter pages are served from inside the Worker (never to a
 * visitor: the route answers 404 there). Every other book's Danish pages ride in its English chapter packs.
 */
export const DANISH_PACK_PREFIX = '/seo/da-packs/'

/** The book's Danish page address (`/nudansk/{slug}`), or null when the build wrote none. */
export function danishBookPagePath(bookId: string): string | null {
  return Object.prototype.hasOwnProperty.call(BOOKS, bookId) ? `/nudansk/${BOOKS[bookId].slug}` : null
}

/**
 * The pack and page of a Danish page: `unit` '' is the book page (page 0), else a chapter (`kapitel-N`) or a scene.
 * Null when the book has no Danish pages or no such page. `first`: the unit is the book's first chapter or scene.
 */
export function danishPageEntry(bookId: string, unit: string): { pack: string; chapter: number; indexable: boolean; first: boolean } | null {
  const book = Object.prototype.hasOwnProperty.call(BOOKS, bookId) ? BOOKS[bookId] : null
  if (!book) return null
  let chapter = 0
  if (unit) {
    if (book.kind === 'scenes') chapter = book.units && Object.prototype.hasOwnProperty.call(book.units, unit) ? book.units[unit] : 0
    else chapter = Number(unit.match(/^kapitel-(\d{1,5})$/)?.[1] ?? 0)
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return null
  }
  let pack = 0
  for (let index = 0; index < book.packs.length; index += 1) if (book.packs[index] <= chapter) pack = index
  // The first chapter or scene: the book page (page 0) shows it and is its canonical, so its own address redirects there.
  const firstChapter = book.kind === 'scenes' && book.units ? Math.min(...Object.values(book.units)) : 1
  return { pack: `/seo/${book.pack}/${bookId}/${pack}.txt`, chapter, indexable: chapter === 0 || book.indexable, first: chapter === firstChapter }
}
