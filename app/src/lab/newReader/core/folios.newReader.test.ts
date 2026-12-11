// The spread's folios and pairing (newReader/core/folios.ts): the production read-through of 10 Dec 2026, bugs 6 and 7.
import { describe, expect, it } from 'vitest'
import { nrChapterPageEstimate, nrChapterStartFolio, nrFolioBases, nrFolioChain, nrFolioChainFor, nrFolioOnSide, nrNoteFolioView, nrSpreadLeftIndex, nrStoredFolioSpans, nrStoreFolioSpans } from './folios'

const KEY = 'moby-dick|type|1440x900|310'

/** Reads a chapter the way the spread does: asks its first page's folio, then records the view at its start and end. */
function read(chain: ReturnType<typeof nrFolioChain>, chapter: number, estimate: number, pages: number, firstOnRight: boolean, offset = 0) {
  const input = { key: KEY, chapter, previous: chapter - 1, next: chapter + 1, estimate, firstOnRight, pageCount: pages, offset }
  const start = nrChapterStartFolio(chain, input)
  nrNoteFolioView(chain, { key: KEY, chapter, start, pageCount: pages, offset, atStart: true, atEnd: false })
  nrNoteFolioView(chain, { key: KEY, chapter, start, pageCount: pages, offset, atStart: false, atEnd: true })
  return start
}

describe('folios on the spread', () => {
  it('puts a page on its side: even on the left, odd on the right', () => {
    expect(nrFolioOnSide(273, false)).toBe(274)
    expect(nrFolioOnSide(274, false)).toBe(274)
    expect(nrFolioOnSide(270, true)).toBe(271)
    expect(nrFolioOnSide(1, true)).toBe(1)
    expect(nrFolioOnSide(0, false)).toBe(2)
    expect(nrFolioOnSide(305, false, -1)).toBe(304)
  })

  it('runs on by one through chapters read in order, whatever the estimates say (260 → 266, 274 → 270, 295 → 304)', () => {
    const chain = nrFolioChain()
    // Chapter 37 opens on a left-hand page at its estimate and ends on a left-hand page (three pages: 258, 259, 260).
    expect(read(chain, 37, 258, 3, false)).toBe(258)
    // Chapter 38 opens facing it on the right (261) though its estimate is 265; its spreads start on its second page.
    expect(read(chain, 38, 265, 5, true)).toBe(261)
    // Chapter 39 follows from 265 (the last of 38, a right-hand page) whatever its estimate (271).
    expect(read(chain, 39, 271, 5, false)).toBe(266)
    // An estimate that runs backwards (269) is never used once the chapter before was read to its end.
    expect(read(chain, 40, 269, 9, true)).toBe(271)
    expect(chain.lasts.get(40)).toBe(279)
    expect(read(chain, 41, 278, 18, false)).toBe(280)
    expect(read(chain, 42, 304, 20, false)).toBe(298)
  })

  it('gives a chapter the same first folio on every visit, and counts back from the chapter after', () => {
    const chain = nrFolioChain()
    expect(read(chain, 42, 304, 20, false)).toBe(304)
    nrNoteFolioView(chain, { key: KEY, chapter: 42, start: 304, pageCount: 20, atStart: true, atEnd: false })
    // Turned back from 42's first page into 41 (18 pages, ending on the right-hand page 303).
    const back = nrChapterStartFolio(chain, { key: KEY, chapter: 41, previous: 40, next: 42, estimate: 290, firstOnRight: false, pageCount: 18 })
    expect(back).toBe(286)
    expect(back + 17).toBe(303)
    nrNoteFolioView(chain, { key: KEY, chapter: 41, start: back, pageCount: 18, atStart: false, atEnd: true })
    // Forward again into 42: 304, as before.
    expect(nrChapterStartFolio(chain, { key: KEY, chapter: 42, previous: 41, next: 43, estimate: 999, firstOnRight: false, pageCount: 20 })).toBe(304)
  })

  it('starts afresh for another type, window or book', () => {
    const chain = nrFolioChain()
    read(chain, 42, 304, 20, false)
    expect(nrChapterStartFolio(chain, { key: 'other', chapter: 42, previous: 41, next: 43, estimate: 410, firstOnRight: false, pageCount: null })).toBe(410)
  })

  it('opens chapter 1 on the right-hand page 1', () => {
    const chain = nrFolioChain()
    expect(nrChapterStartFolio(chain, { key: KEY, chapter: 1, previous: null, next: 2, estimate: 1, firstOnRight: true, pageCount: 8 })).toBe(1)
  })
})

describe('the spread keeps its pairing', () => {
  it('shows a right-hand page on the right after a new map (306 stays the right page, not the left of 306/307)', () => {
    // A chapter opened on a left-hand page: spreads are [0,1], [2,3], …
    expect(nrSpreadLeftIndex(5, 20, 0)).toBe(4)
    expect(nrSpreadLeftIndex(4, 20, 0)).toBe(4)
    expect(nrSpreadLeftIndex(19, 20, 0)).toBe(18)
    // Its first page alone on the right: [0], [1,2], [3,4], …
    expect(nrSpreadLeftIndex(0, 20, 1)).toBe(0)
    expect(nrSpreadLeftIndex(2, 20, 1)).toBe(1)
    expect(nrSpreadLeftIndex(3, 20, 1)).toBe(3)
    // Read on from a facing opening whose words ran to page 2: [2,3], [4,5], …
    expect(nrSpreadLeftIndex(5, 20, 2)).toBe(4)
    expect(nrSpreadLeftIndex(1, 20, 2)).toBe(1)
    // Out of range is clamped.
    expect(nrSpreadLeftIndex(40, 20, 0)).toBe(18)
  })
})

describe('folios the same by every route (read-through 2, bug 6)', () => {
  const measure = { wordsPerLine: 11, linesPerLeaf: 20 }
  const chapters = Array.from({ length: 50 }, (_, index) => ({ number: index + 1, wordCount: 1500 + (index % 7) * 400, paragraphCount: 10 + (index % 5) * 9 }))

  it('estimates a chapter from its words and paragraphs, in whole pages', () => {
    // 1100 words → 100 lines, 10 paragraphs → 5, the head 7: 112 lines on 20-line leaves is 6 pages.
    expect(nrChapterPageEstimate({ number: 1, wordCount: 1100, paragraphCount: 10 }, measure)).toBe(6)
    expect(nrChapterPageEstimate({ number: 1, wordCount: 0 }, measure)).toBe(1)
  })

  it('numbers a chapter from the chapters before it, not from the chapter open', () => {
    const bases = nrFolioBases(chapters, measure, new Map())
    expect(bases.get(1)).toBe(1)
    expect(bases.get(2)).toBe(1 + nrChapterPageEstimate(chapters[0], measure))
    // The same whatever chapter asks.
    expect(nrFolioBases(chapters, measure, new Map()).get(42)).toBe(bases.get(42))
  })

  it('gives a chapter opened directly the folio reading on from the chapter before gave it', () => {
    const chain = nrFolioChainFor(nrFolioChain(), KEY, () => null)
    const open = (chapter: number, pages: number) => {
      const base = nrFolioBases(chapters, measure, chain.spans).get(chapter)!
      const start = nrChapterStartFolio(chain, { key: KEY, chapter, previous: chapter - 1, next: chapter + 1, estimate: base, firstOnRight: false, pageCount: pages })
      nrNoteFolioView(chain, { key: KEY, chapter, start, pageCount: pages, atStart: true, atEnd: false, base })
      nrNoteFolioView(chain, { key: KEY, chapter, start, pageCount: pages, atStart: false, atEnd: true, base })
      return start
    }
    // Read on from 37 through 41 into 42: each chapter's measured pages differ from its estimate.
    open(37, 3)
    open(38, 9)
    open(39, 2)
    open(40, 15)
    open(41, 4)
    const turned = open(42, 12)
    expect(turned).toBe(chain.lasts.get(41)! + 1 + ((chain.lasts.get(41)! + 1) % 2))
    // Another visit on this device, in the same layout and type: 42 opened directly.
    const stored = new Map(chain.spans)
    const again = nrFolioChainFor(nrFolioChain(), KEY, () => stored)
    const base = nrFolioBases(chapters, measure, again.spans).get(42)!
    expect(nrChapterStartFolio(again, { key: KEY, chapter: 42, previous: 41, next: 43, estimate: base, firstOnRight: false, pageCount: 12 })).toBe(turned)
  })

  it('keeps the spans per layout and type on this device, and reads nothing it cannot use', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value) } }
    const chain = nrFolioChainFor(nrFolioChain(), KEY, () => null)
    chain.spans.set(37, 3).set(38, -1)
    nrStoreFolioSpans(chain, storage, 1)
    expect([...nrStoredFolioSpans(KEY, storage)!]).toEqual([[37, 3], [38, -1]])
    expect(nrStoredFolioSpans('other', storage)).toBeNull()
    store.set('tinct-nr-folio-spans', '{not json')
    expect(nrStoredFolioSpans(KEY, storage)).toBeNull()
    // Only the eight most recent layouts are kept.
    for (let index = 0; index < 10; index++) { chain.key = `k${index}`; nrStoreFolioSpans(chain, storage, 10 + index) }
    expect(Object.keys(JSON.parse(store.get('tinct-nr-folio-spans')!))).toHaveLength(8)
    expect(nrStoredFolioSpans('k0', storage)).toBeNull()
    expect(nrStoredFolioSpans('k9', storage)).not.toBeNull()
  })
})
