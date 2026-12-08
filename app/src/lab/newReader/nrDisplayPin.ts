/**
 * The display pin (docs/design/reader-redesign/build/STATE-PAGE.md § 2): on the state page only, the numbers a frame
 * prints (folios, the foot line, contents page numbers, "p. 2", percentages) are pinned so that a frame never fails
 * because the build paginates a page differently from the picture. Nothing sets it in production: only the state
 * page's harness does, and the harness is never in `dist`. This is the only file that reads the global.
 *
 * Display only: the pin never changes which text is on the page, how many pages can be turned, the saved place or
 * anything stored or sent.
 */
export interface NrDisplayPin {
  pages?: number
  page?: number
  folio?: number
  chapterPercent?: number
  bookPercent?: number
  chapterPages?: Record<string, number>
  frontPages?: { title?: number; introduction?: number }
  markPages?: Record<string, number>
}

export function nrDisplayPin(): NrDisplayPin | null {
  if (typeof window === 'undefined') return null
  const pin = (window as unknown as { __nrDisplayPin?: unknown }).__nrDisplayPin
  return pin && typeof pin === 'object' ? pin as NrDisplayPin : null
}
