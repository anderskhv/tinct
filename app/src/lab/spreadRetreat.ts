/**
 * Turning back over a chapter's start on the two-page spread. Forward always moves two pages on, a page of the next
 * chapter facing the end of this one; back is its exact reverse. Two ways to know the spread before:
 *
 * - the crossing itself, kept for this browser tab when the reader turned forward (SpreadCrossing), in the same type and
 *   window: a blank page facing a chapter's end, or a part's title, is not to be seen in the page counts;
 * - without it (a resize, another edition, a chapter opened from Contents, a new tab), the page counts: the two pages
 *   before the left-hand page in view. A chapter of one page stood on the right-hand page, so the page before it is the
 *   chapter before's last one.
 */
import { pageIndexForPlace, type ChapterHearingPage, type LabPageAnchor } from './labHearing'

export interface SpreadCrossing<Opening> {
  /** The edition, type and window the pages were laid out in. */
  layout: string
  from: number
  /** The left-hand page the reader turned from. */
  left: LabPageAnchor
  /** The page of the next chapter its spreads began at there, when that chapter's first page faced the one before it. */
  consumed: LabPageAnchor | null
  /** The left-hand page the reader turned to: null for the chapter's first page. */
  to: LabPageAnchor | null
  /** `from` opened a biblical book whose title page had faced the book before: its first page stood on the left. */
  titleFaced: boolean
  /** The next chapter's first page as it faced the end of `from`, shown again at once. */
  opening: Opening | null
}

export interface SpreadRetreat {
  chapter: number
  /** The left-hand page to land on, when the crossing is known. */
  left: LabPageAnchor | null
  consumed: LabPageAnchor | null
  titleFaced: boolean
  /** Without it: the chapter's last page is the page before the left-hand one in view, or it is the left-hand page. */
  lastPage: 'left' | 'right'
  /** The one-page chapter passed over on the way here: it faces this chapter's last page. */
  over: number | null
}

/** The crossing the reader is turning back over, or null when this is not the page it led to. */
export function crossingBack<T>(crossing: SpreadCrossing<T> | undefined, layout: string, pages: readonly ChapterHearingPage[], index: number): SpreadCrossing<T> | null {
  if (!crossing || crossing.layout !== layout) return null
  const to = crossing.to ? pageIndexForPlace([...pages], crossing.to.paragraphIndex, crossing.to.wordIndex) : 0
  return to === index ? crossing : null
}

/**
 * Where a turn back lands in the chapter it goes into. `before`: a one-page chapter, which faced the chapter before it;
 * `after`: the chapter's only page stands alone on the right, so the page passed over is shown instead.
 * `opensAlone`: the chapter's first page stands alone on the right-hand page (chapter 1, a part, a biblical book).
 */
export function spreadRetreatLanding(pages: readonly ChapterHearingPage[], retreat: SpreadRetreat, opensAlone: boolean): number | 'before' | 'after' {
  const last = pages.length - 1
  if (last < 0) return 0
  if (retreat.left) return pageIndexForPlace([...pages], retreat.left.paragraphIndex, retreat.left.wordIndex)
  if (retreat.lastPage === 'left') return last === 0 && opensAlone && retreat.over != null ? 'after' : last
  if (last === 0) return opensAlone ? 0 : 'before'
  // A chapter that opens alone on the right has its odd pages on the left.
  return opensAlone && last % 2 === 1 ? last : last - 1
}

/** Cleared at sign-out (services/storage.ts clearLocalUserData). */
export const SPREAD_CROSSINGS_KEY = 'tinct:spread-crossings'
const CROSSINGS_KEPT = 60

type Tab = Pick<Storage, 'getItem' | 'setItem'>
const tabStorage = (): Tab | null => { try { return window.sessionStorage } catch { return null } }

/** The crossings this tab made before a reload; the facing pages themselves are laid out again. */
export function readSpreadCrossings<Opening>(storage = tabStorage()): Map<number, SpreadCrossing<Opening>> {
  try {
    const rows: unknown = JSON.parse(storage?.getItem(SPREAD_CROSSINGS_KEY) ?? '[]')
    return new Map(Array.isArray(rows) ? rows.filter(row => Number.isInteger(row?.[0]) && typeof row[1]?.layout === 'string' && Number.isInteger(row[1].from) && row[1].left) : [])
  } catch { return new Map() }
}

export function keepSpreadCrossing<Opening>(crossings: Map<number, SpreadCrossing<Opening>>, chapter: number, crossing: SpreadCrossing<Opening>, storage = tabStorage()): void {
  crossings.delete(chapter)
  crossings.set(chapter, crossing)
  while (crossings.size > CROSSINGS_KEPT) crossings.delete(crossings.keys().next().value!)
  try { storage?.setItem(SPREAD_CROSSINGS_KEY, JSON.stringify([...crossings].map(([number, kept]) => [number, { ...kept, opening: null }]))) } catch { /* storage full or off */ }
}
