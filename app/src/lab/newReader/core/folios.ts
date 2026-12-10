/**
 * The spread's folios and its pairing of pages (DESIGN-RULES.md 5.1, 5.3; NEW-BEHAVIOUR.md N-04; the production
 * read-through of 10 Dec 2026, bugs 6 and 7).
 *
 * A printed book numbers its pages one by one, a left-hand page even and a right-hand page odd (chapter 1 opens on
 * the right-hand page 1). The reader cannot lay out every chapter to know the true numbers, so a chapter's first page
 * is estimated from the words before it (`labBookPageEstimate`). Estimated chapter by chapter, the numbers skipped,
 * repeated and ran backwards at every chapter change, and sat odd on the left. Here:
 *
 * - a chapter's first page takes the side it stands on: even on a left-hand page, odd on a right-hand page;
 * - reading on from the end of a chapter, the next chapter goes on from the last number shown, so the numbers run on
 *   by one; turning back from a chapter's start, the chapter before ends one below it;
 * - a number once given to a chapter's first page is kept for the visit (the same page has the same number every
 *   time), as long as the type and the window stay the same (the chain's key).
 *
 * Pure: LabApp holds the chain in a ref and asks it on every render of the spread.
 */

export interface NrFolioChain {
  key: string
  /** The folio of each chapter's first page (index 0 of its page map), once given. */
  starts: Map<number, number>
  /** The folio of each chapter's last page, once its pages were measured. */
  lasts: Map<number, number>
  /** The chapter last seen settled on the spread, and whether its first or last page was in view. */
  view: { chapter: number; atStart: boolean; atEnd: boolean } | null
}

export function nrFolioChain(): NrFolioChain {
  return { key: '', starts: new Map(), lasts: new Map(), view: null }
}

/** `n` moved to the side's parity (a right-hand page odd, a left-hand page even), up or down by one. */
export function nrFolioOnSide(n: number, onRight: boolean, direction: 1 | -1 = 1): number {
  const value = Math.round(n)
  const odd = Math.abs(value) % 2 === 1
  const fitted = odd === onRight ? value : value + direction
  return Math.max(onRight ? 1 : 2, fitted)
}

export interface NrChapterFolioInput {
  /** The type, the window, words per page and the book: a new key starts a new chain. */
  key: string
  chapter: number
  /** The chapters before and after this one in reading order (null at the book's ends). */
  previous: number | null
  next: number | null
  /** The estimated folio of the chapter's first page (production's arithmetic, `labBookPageEstimate`). */
  estimate: number
  /** The chapter's first page stands on a right-hand page (chapter 1, a carried or a facing opening). */
  firstOnRight: boolean
  /** The chapter's measured page count, or null while its pages are not measured. */
  pageCount: number | null
  /** Folio of page index i is start + i + offset (a facing opening's chapter continues on its second page). */
  offset?: number
}

/** The folio of the chapter's first page. Reads the chain; `nrNoteFolioView` records. */
export function nrChapterStartFolio(chain: NrFolioChain, input: NrChapterFolioInput): number {
  if (chain.key !== input.key) {
    chain.key = input.key
    chain.starts.clear()
    chain.lasts.clear()
    chain.view = null
  }
  const view = chain.view
  // Read on from the last page of the chapter before: the next number.
  if (input.previous != null && view?.chapter === input.previous && view.atEnd && view.chapter !== input.chapter) {
    const last = chain.lasts.get(input.previous)
    if (last != null) return nrFolioOnSide(last + 1, input.firstOnRight)
  }
  const kept = chain.starts.get(input.chapter)
  if (kept != null) return kept
  // Turned back from the first page of the chapter after: this chapter ends one below it.
  if (input.next != null && view?.chapter === input.next && view.atStart && input.pageCount != null) {
    const following = chain.starts.get(input.next)
    if (following != null) {
      const lastIndex = Math.max(0, input.pageCount - 1) + (input.offset ?? 0)
      return nrFolioOnSide(following - 1 - lastIndex, input.firstOnRight, -1)
    }
  }
  return nrFolioOnSide(input.estimate, input.firstOnRight)
}

/** Records the chapter settled on the spread: its first page's folio, its last page's, and where the reader is in it. */
export function nrNoteFolioView(chain: NrFolioChain, input: {
  key: string; chapter: number; start: number; pageCount: number; offset?: number; atStart: boolean; atEnd: boolean
}): void {
  if (chain.key !== input.key) return
  chain.starts.set(input.chapter, input.start)
  chain.lasts.set(input.chapter, input.start + Math.max(0, input.pageCount - 1) + (input.offset ?? 0))
  chain.view = { chapter: input.chapter, atStart: input.atStart, atEnd: input.atEnd }
}

/**
 * The page index the spread shows on its left-hand page, kept to the chapter's pairing (bug 7: a layout round trip
 * turned a right-hand page into a left-hand page). `firstLeft` is the first page index that stands on a left-hand
 * page: 0 when the chapter's first page is a left-hand page, 1 when it stands alone on the right, and for a chapter
 * read on into from a facing opening the page holding the word after the opening's last. An index before it is left
 * as it is. LabApp takes the pairing from the chapter's first settled spread of the visit.
 */
export function nrSpreadLeftIndex(index: number, pageCount: number, firstLeft: number): number {
  if (pageCount <= 0) return index
  const at = Math.max(0, Math.min(Math.trunc(index) || 0, pageCount - 1))
  if (at < firstLeft) return at
  return firstLeft + 2 * Math.floor((at - firstLeft) / 2)
}
