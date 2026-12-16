/**
 * Each book's cloth colour (DESIGN-RULES.md 2.7; build/DATA.md § 2), taken from its cover by `scripts/cloth/cloth.py`
 * into `../cloth.json`. A book with no entry (a reader's own book, a book added without a cover) has the default cloth.
 * Dark and e-ink draw their own fixed board (tokens.css); the table applies in Book, Light and White.
 */
import table from '../cloth.json'

export interface NrCloth { top: string; bottom: string }

const BOOKS = (table as { books: Record<string, NrCloth> }).books
export const DEFAULT_CLOTH: NrCloth = (table as { default: NrCloth }).default

export function clothFor(bookId: string | null | undefined): NrCloth {
  const entry = bookId ? BOOKS[bookId] : undefined
  return entry ? { top: entry.top, bottom: entry.bottom } : { ...DEFAULT_CLOTH }
}
