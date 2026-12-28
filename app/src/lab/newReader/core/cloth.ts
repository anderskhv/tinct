/**
 * Each book's cloth colour (DESIGN-RULES.md 2.7; build/DATA.md § 2), taken from its cover by `scripts/cloth/cloth.py`
 * into `../cloth.json`. A book with no entry (a reader's own book, a book added without a cover) has the default cloth.
 * Dark and e-ink draw their own fixed board (tokens.css); the table applies in Book, Light and White.
 */
import table from '../cloth.json'
import leathers from '../realism/covers.json'
import bound from '../realism/cover-map.json'

export interface NrCloth { top: string; bottom: string }

const BOOKS = (table as { books: Record<string, NrCloth> }).books
export const DEFAULT_CLOTH: NrCloth = (table as { default: NrCloth }).default

export function clothFor(bookId: string | null | undefined): NrCloth {
  const entry = bookId ? BOOKS[bookId] : undefined
  return entry ? { top: entry.top, bottom: entry.bottom } : { ...DEFAULT_CLOTH }
}

const LEATHERS = new Map((leathers as { covers: Array<NrCloth & { id: string }> }).covers.map(leather => [leather.id, leather]))

/**
 * The leather the book is bound in, known before its photograph is there (`realism/covers.ts` gives the same one): the
 * first cover is drawn in it, so the photograph changes no colour (Anders, 28 Dec 2026, "the book changes design in the
 * first few secs"). A book in no table is bound in the green the shelf gives it.
 */
export function leatherFor(bookId: string | null | undefined): NrCloth {
  const { top, bottom } = LEATHERS.get((bound as { books: Record<string, string> }).books[bookId ?? '']) ?? LEATHERS.get('forest')!
  return { top, bottom }
}
