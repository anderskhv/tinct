/**
 * The spread a turn will land on, worked out from the pages in hand without turning (the page peel, leafPull.ts): which pages
 * stand on it, or which chapter must be laid out before that is known. It follows production's goNext and goPrev and the
 * spread's pairing (folios.ts, spreadRetreat.ts, LabApp nrSides), and reads nothing but what it is given, so asking never moves the reader.
 */
import { pageIndexForPlace, type ChapterHearingPage } from '../../labHearing'
import { spreadRetreatLanding, type SpreadCrossing, type SpreadRetreat } from '../../spreadRetreat'
import { nrSpreadLeftIndex } from './folios'

export interface PlaceInChapter { paragraphIndex: number; wordIndex: number }

/** A chapter laid out for this very spread. */
export interface ChapterPages { title: string; paragraphs: string[]; pages: ChapterHearingPage[]; endInFooter?: boolean }

/** The spread the reader is on. */
export interface SpreadNow {
  chapter: number
  index: number
  /** Its page stands alone on the right: a chapter opening there, or one facing a carried ending. */
  alone: boolean
  /** The first page after an opening read on the spread before; 0 without one. */
  first: number
  /** It opens a biblical book whose half-title faced the end of the one before: its first page stands on the left. */
  faced?: boolean
  /** The end of the chapter before, carried onto the left-hand page. `from`: where the spread before it began, in that chapter. */
  carried: { chapter: number; from: PlaceInChapter | null } | null
  /** What faces this chapter's end on the right: the next chapter's opening (`next`: the word after it, null when that is all of it), or a biblical book's half-title. */
  facing: { kind: 'opening'; next: PlaceInChapter | null } | { kind: 'half-title' } | null
  /** The turn that led onto this very spread from another chapter: back over the chapter's start is its reverse. */
  crossing?: Omit<SpreadCrossing<unknown>, 'opening'> | null
}

export interface SpreadBook {
  before(chapter: number): number | null
  after(chapter: number): number | null
  /** The chapter's pages, or null until they are laid out. */
  pages(chapter: number): ChapterPages | null
  /** The word after the chapter's first page (null: that is all of it), known before the rest of the chapter is; null until it is. */
  opening(chapter: number): { next: PlaceInChapter | null } | null
  /** Its first page stands alone on the right: the book's first chapter, a part's, a biblical book's. */
  opensAlone(chapter: number): boolean
  /** It opens a biblical book, whose half-title faces the end of the one before. */
  opensHalfTitle(chapter: number): boolean
  /** Which side its first page has stood on in this visit; undefined for a chapter not seen. */
  firstOnRight(chapter: number): boolean | undefined
}

export interface Spread {
  chapter: number
  /** The page on the left, or the one alone on the right. */
  index: number
  alone: boolean
  /** The page on the right, when it is this chapter's. */
  right: number | null
  carried: boolean
  facing: { kind: 'opening' | 'half-title'; chapter: number } | null
  /** This chapter was read on into from its opening on the spread before: its spreads begin here. */
  first: number | null
}

export type SpreadBeside =
  | { kind: 'spread'; spread: Spread }
  /** Not known until this chapter is laid out. */
  | { kind: 'wait'; chapter: number }
  /** No spread of text lies there: the title page, the end of the book. */
  | { kind: 'none' }

const NONE: SpreadBeside = { kind: 'none' }

export function spreadBeside(direction: 1 | -1, now: SpreadNow, book: SpreadBook): SpreadBeside {
  const here = book.pages(now.chapter)
  if (!here?.pages.length) return { kind: 'wait', chapter: now.chapter }

  const opensAlone = (chapter: number, faced: boolean) => book.opensAlone(chapter) && !(faced && book.opensHalfTitle(chapter) && !firstOf(book, chapter))
  const standing = (chapter: number, index: number, { first = null, faced = false, carried = false }: { first?: number | null; faced?: boolean; carried?: boolean } = {}): SpreadBeside => {
    const map = book.pages(chapter)
    if (!map?.pages.length) return { kind: 'wait', chapter }
    const alone = index === 0 && (carried || opensAlone(chapter, faced))
    const right = !alone && index + 1 < map.pages.length ? index + 1 : null
    const spread: Spread = { chapter, index, alone, right, carried, facing: null, first }
    const next = book.after(chapter)
    if (alone || right !== null || next === null) return { kind: 'spread', spread }
    if (book.opensHalfTitle(next)) return { kind: 'spread', spread: { ...spread, facing: { kind: 'half-title', chapter: next } } }
    const opening = book.opening(next)
    if (!opening) return { kind: 'wait', chapter: next }
    // The book's last chapter, when one page holds it, has a spread of its own.
    if (!opening.next && book.after(next) === null) return { kind: 'spread', spread }
    return { kind: 'spread', spread: { ...spread, facing: { kind: 'opening', chapter: next } } }
  }
  const ending = (chapter: number): SpreadBeside => {
    const map = book.pages(chapter)
    if (!map?.pages.length) return { kind: 'wait', chapter }
    const last = map.pages.length - 1, onRight = book.firstOnRight(chapter)
    return standing(chapter, onRight === undefined ? last : nrSpreadLeftIndex(last, map.pages.length, onRight ? 1 : 0))
  }

  if (direction > 0) {
    const on = now.index + (now.alone ? 1 : 2)
    if (on < here.pages.length) return standing(now.chapter, on, { first: now.first || null })
    const next = book.after(now.chapter)
    if (next === null) return NONE
    if (!now.facing && !now.alone && now.index === here.pages.length - 1) {
      // The page facing this chapter's end is still empty: what the turn goes past is not settled.
      const settled = standing(now.chapter, now.index)
      if (settled.kind === 'wait') return settled
      if (settled.kind === 'spread' && settled.spread.facing) return { kind: 'wait', chapter: next }
    }
    if (now.facing?.kind !== 'opening') return standing(next, 0, { faced: now.facing?.kind === 'half-title' })
    if (!now.facing.next) {
      const past = book.after(next)
      return past === null ? NONE : standing(past, 0)
    }
    const map = book.pages(next)
    if (!map?.pages.length) return { kind: 'wait', chapter: next }
    const first = pageIndexForPlace(map.pages, now.facing.next.paragraphIndex, now.facing.next.wordIndex)
    return standing(next, first, { first })
  }

  const half = book.opensHalfTitle(now.chapter), opens = opensAlone(now.chapter, !!now.faced), before = book.before(now.chapter), { crossing } = now
  // The chapter's first page faced the end of the one before: back from the page after it is that spread again.
  const openingFaced = now.index === 1 && !now.carried && (!!crossing || now.first === 1 || (!opens && !half && before !== null))
  if (now.index > 0 && !openingFaced) {
    if (now.index === 2 && opens) return half ? standing(now.chapter, 0, { faced: true }) : standing(now.chapter, 1)
    const back = Math.max(0, now.index - 2)
    return standing(now.chapter, back, { first: now.first || null, faced: now.faced, carried: back === 0 && !!now.carried })
  }
  if (now.alone && now.carried) {
    const { chapter, from } = now.carried
    if (!from) {
      const before = book.before(chapter)
      return before === null ? NONE : ending(before)
    }
    const map = book.pages(chapter)
    return map?.pages.length ? standing(chapter, pageIndexForPlace(map.pages, from.paragraphIndex, from.wordIndex)) : { kind: 'wait', chapter }
  }
  const landing = (chapter: number, retreat: Omit<SpreadRetreat, 'chapter'>): SpreadBeside => {
    const map = book.pages(chapter)
    if (!map?.pages.length) return { kind: 'wait', chapter }
    const at = spreadRetreatLanding(map.pages, { chapter, ...retreat }, opensAlone(chapter, retreat.titleFaced)), past = book.before(chapter)
    if (at === 'before' && past !== null) return landing(past, { left: null, consumed: null, titleFaced: false, lastPage: 'left', over: chapter })
    if (at === 'after') return standing(retreat.over!, 0)
    const { consumed, titleFaced } = retreat
    return standing(chapter, typeof at === 'number' ? at : 0, { first: consumed && pageIndexForPlace(map.pages, consumed.paragraphIndex, consumed.wordIndex), faced: titleFaced })
  }
  if (before === null) return NONE
  return landing(crossing?.from ?? before, {
    left: crossing?.left ?? null, consumed: crossing?.consumed ?? null, titleFaced: !!crossing?.titleFaced, over: null,
    lastPage: now.index === 1 || (half && !now.alone) ? 'left' : 'right',
  })
}

/** The book's first chapter opens alone whatever faced it: nothing stands before it. */
const firstOf = (book: SpreadBook, chapter: number) => book.before(chapter) === null
