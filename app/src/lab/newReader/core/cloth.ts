/**
 * Each book's cloth colour (DESIGN-RULES.md 2.7; build/DATA.md § 2), taken from its cover by `scripts/cloth/cloth.py`
 * into `../cloth.json`; `scripts/make-bindings.mjs` puts what the first page needs of it into `bindings.json`. A book with
 * no entry (a reader's own book, a book added without a cover) has the default cloth.
 * Dark and e-ink draw their own fixed board (tokens.css); the table applies in Book, Light and White.
 */
import bindings from './bindings.json'

export interface NrCloth { top: string; bottom: string }

type Pair = [top: string, bottom: string]
const { leathers, cloth, books } = bindings as unknown as { leathers: Record<string, Pair>; cloth: Pair; books: Record<string, [string | null, string | null, string | null]> }
const colours = ([top, bottom]: Pair): NrCloth => ({ top, bottom })
export const DEFAULT_CLOTH: NrCloth = colours(cloth)

export function clothFor(bookId: string | null | undefined): NrCloth {
  const [top, bottom] = books[bookId ?? ''] ?? []
  return top && bottom ? { top, bottom } : { ...DEFAULT_CLOTH }
}

/**
 * The leather the book is bound in, known before its photograph is there (`realism/covers.ts` gives the same one): the
 * first cover is drawn in it, so the photograph changes no colour (Anders, 28 Dec 2026, "the book changes design in the
 * first few secs"). A book in no table is bound in the green the shelf gives it.
 */
export function leatherFor(bookId: string | null | undefined): NrCloth {
  return colours(leathers[books[bookId ?? '']?.[2] ?? 'forest'])
}
