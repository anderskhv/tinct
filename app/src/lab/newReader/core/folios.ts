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
 *
 * Route-independent (read-through 2, bug 6: Moby-Dick 42 was 294/295 turned to from 37 and 322/323 opened directly).
 * A chapter's first folio is estimated from the chapters before it (`nrFolioBases`), not from the words per page of
 * whichever chapter was measured first: each earlier chapter counts the pages it was measured to take on this device in
 * this layout and type (its span, kept in `chain.spans` and stored), or else the pages its words and paragraphs are
 * estimated to take with the layout's fixed words per line and lines per leaf (`nrChapterPageEstimate`). A chapter read
 * to its end records its span, so the chapter after it gets the number that reading on gave it, whichever way it is
 * reached later. The estimate of a chapter not yet laid out here stays an estimate.
 */

export interface NrFolioChain {
  key: string
  /** For each chapter laid out: from its base (`nrFolioBases`) to the folio after its last page, as measured. */
  spans: Map<number, number>
  /** The folio of each chapter's first page (index 0 of its page map), once given. */
  starts: Map<number, number>
  /** The folio of each chapter's last page, once its pages were measured. */
  lasts: Map<number, number>
  /** The chapter last seen settled on the spread, and whether its first or last page was in view. */
  view: { chapter: number; atStart: boolean; atEnd: boolean } | null
}

export function nrFolioChain(): NrFolioChain {
  return { key: '', spans: new Map(), starts: new Map(), lasts: new Map(), view: null }
}

/** The chain for `key`: a new key starts afresh, with the spans measured before in that layout and type (`stored`). */
export function nrFolioChainFor(chain: NrFolioChain, key: string, stored: () => ReadonlyMap<number, number> | null): NrFolioChain {
  if (chain.key === key) return chain
  chain.key = key
  chain.spans = new Map(stored() ?? [])
  chain.starts.clear()
  chain.lasts.clear()
  chain.view = null
  return chain
}

/** A layout and type's page: its words per line (of a fixed passage, LabLeafCapacity.folioWordsPerLine) and lines. */
export interface NrFolioMeasure { wordsPerLine: number; linesPerLeaf: number }
export interface NrFolioChapter { number: number; wordCount: number; paragraphCount?: number }

/** Lines a chapter's head takes on its first page (title, rule, primer line, the space before the text). */
export const NR_FOLIO_HEAD_LINES = 7
/** Lines a paragraph loses to its last, short line, on average. */
export const NR_FOLIO_PARAGRAPH_LINES = .5

/** The pages a chapter not yet laid out is estimated to take: whole pages, the next chapter starting on a new one. */
export function nrChapterPageEstimate(chapter: NrFolioChapter, measure: NrFolioMeasure): number {
  const words = Math.max(0, chapter.wordCount)
  const lines = words / Math.max(1, measure.wordsPerLine) + Math.max(1, chapter.paragraphCount ?? 1) * NR_FOLIO_PARAGRAPH_LINES + NR_FOLIO_HEAD_LINES
  return Math.max(1, Math.ceil(lines / Math.max(1, measure.linesPerLeaf)))
}

/**
 * The base folio of every chapter, in reading order: 1 for the first, and for each later one the base of the one
 * before plus that chapter's span (as measured, `spans`) or its estimated pages. A chapter's first folio is its base
 * put on its side (`nrFolioOnSide`).
 */
export function nrFolioBases(chapters: readonly NrFolioChapter[], measure: NrFolioMeasure, spans: ReadonlyMap<number, number>): Map<number, number> {
  const bases = new Map<number, number>()
  let base = 1
  for (const chapter of chapters) {
    bases.set(chapter.number, base)
    base += spans.get(chapter.number) ?? nrChapterPageEstimate(chapter, measure)
  }
  return bases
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
  if (chain.key !== input.key) nrFolioChainFor(chain, input.key, () => null)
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
  /** The chapter's base (`nrFolioBases`) now: its span is measured from it. */
  base?: number
}): boolean {
  if (chain.key !== input.key) return false
  const last = input.start + Math.max(0, input.pageCount - 1) + (input.offset ?? 0)
  chain.starts.set(input.chapter, input.start)
  chain.lasts.set(input.chapter, last)
  chain.view = { chapter: input.chapter, atStart: input.atStart, atEnd: input.atEnd }
  if (input.base == null) return false
  // The chapter after it, opened at its base plus this span, gets the folio reading on from this one gives it.
  // A span may be below 1: the chapter's base can stand after its first page when the chapters before it were estimated long.
  const span = last + 1 - input.base
  if (chain.spans.get(input.chapter) === span) return false
  chain.spans.set(input.chapter, span)
  return true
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

// ── The spans, kept on this device per layout and type (a convenience: nothing breaks without them) ──────────────
const SPANS_KEY = 'tinct-nr-folio-spans'
/** Layouts and types kept: the most recently used. */
const SPANS_KEPT = 8

type StoredSpans = Record<string, { at: number; spans: Record<string, number> }>

function readStoredSpans(storage: Pick<Storage, 'getItem'> | null): StoredSpans {
  try {
    const parsed = JSON.parse(storage?.getItem(SPANS_KEY) ?? 'null')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as StoredSpans : {}
  } catch { return {} }
}

/** The spans stored for `key`, or null. */
export function nrStoredFolioSpans(key: string, storage: Pick<Storage, 'getItem'> | null = typeof localStorage === 'undefined' ? null : localStorage): Map<number, number> | null {
  const entry = readStoredSpans(storage)[key]
  if (!entry || typeof entry.spans !== 'object' || !entry.spans) return null
  const spans = new Map<number, number>()
  for (const [chapter, span] of Object.entries(entry.spans)) {
    const number = Number(chapter)
    if (Number.isFinite(number) && Number.isInteger(span)) spans.set(number, span)
  }
  return spans
}

/** Stores the chain's spans for its key, keeping the SPANS_KEPT most recent keys. */
export function nrStoreFolioSpans(chain: NrFolioChain, storage: Pick<Storage, 'getItem' | 'setItem'> | null = typeof localStorage === 'undefined' ? null : localStorage, now = Date.now()): void {
  if (!chain.key || !storage) return
  const all = readStoredSpans(storage)
  all[chain.key] = { at: now, spans: Object.fromEntries(chain.spans) }
  const kept = Object.entries(all).sort((a, b) => (b[1]?.at ?? 0) - (a[1]?.at ?? 0)).slice(0, SPANS_KEPT)
  try { storage.setItem(SPANS_KEY, JSON.stringify(Object.fromEntries(kept))) } catch { /* storage full or blocked: the spans stay for this visit */ }
}
