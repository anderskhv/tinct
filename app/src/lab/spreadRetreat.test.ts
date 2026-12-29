// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { clearLocalUserData } from '../services/storage'
import type { ChapterHearingPage } from './labHearing'
import { crossingBack, keepSpreadCrossing, readSpreadCrossings, spreadRetreatLanding, SPREAD_CROSSINGS_KEY, type SpreadCrossing, type SpreadRetreat } from './spreadRetreat'

/** `count` pages of ten words in one paragraph. */
const pages = (count: number): ChapterHearingPage[] => Array.from({ length: count }, (_, i) => ({ paragraphIndex: 0, from: i * 10, to: (i + 1) * 10 }))
const word = (wordIndex: number) => ({ paragraphIndex: 0, wordIndex })
const crossing = (over: Partial<SpreadCrossing<null>> = {}): SpreadCrossing<null> => ({ layout: 'a', from: 4, left: word(0), consumed: null, to: null, titleFaced: false, opening: null, ...over })
const retreat = (over: Partial<SpreadRetreat> = {}): SpreadRetreat => ({ chapter: 4, left: null, consumed: null, titleFaced: false, lastPage: 'right', over: null, ...over })

describe('the crossing turned back over', () => {
  it('is the one that led to the spread in view, in the same type and window', () => {
    expect(crossingBack(crossing(), 'a', pages(1), 0)?.from).toBe(4)
    expect(crossingBack(crossing(), 'b', pages(1), 0)).toBeNull()
    expect(crossingBack(undefined, 'a', pages(1), 0)).toBeNull()
  })
  it('of a chapter whose first page faced the one before is found on its second page, not on its first', () => {
    expect(crossingBack(crossing({ to: word(10) }), 'a', pages(3), 1)?.from).toBe(4)
    expect(crossingBack(crossing({ to: word(10) }), 'a', pages(3), 0)).toBeNull()
  })
})

describe('where the turn back lands', () => {
  it('on the page the reader turned from, when that is known', () => {
    expect(spreadRetreatLanding(pages(5), retreat({ left: word(20) }), false)).toBe(2)
  })
  it('on the last two pages when the next chapter opened on the left', () => {
    expect(spreadRetreatLanding(pages(2), retreat(), false)).toBe(0)
    expect(spreadRetreatLanding(pages(5), retreat(), false)).toBe(3)
  })
  it('on the last page alone when the next chapter\'s first page faced it', () => {
    expect(spreadRetreatLanding(pages(5), retreat({ lastPage: 'left' }), false)).toBe(4)
    expect(spreadRetreatLanding(pages(1), retreat({ lastPage: 'left' }), false)).toBe(0)
  })
  it('in the chapter before, when a chapter of one page stood on the right-hand page', () => {
    expect(spreadRetreatLanding(pages(1), retreat(), false)).toBe('before')
  })
  it('never passes over a page of a chapter whose first page stands alone on the right', () => {
    expect(spreadRetreatLanding(pages(1), retreat(), true)).toBe(0)
    expect(spreadRetreatLanding(pages(2), retreat(), true)).toBe(1)
    expect(spreadRetreatLanding(pages(3), retreat(), true)).toBe(1)
    expect(spreadRetreatLanding(pages(4), retreat(), true)).toBe(3)
    // Its only page alone: the one-page chapter after it was not facing it, and is shown instead.
    expect(spreadRetreatLanding(pages(1), retreat({ lastPage: 'left', over: 5 }), true)).toBe('after')
  })
})

describe('the crossings kept for the tab', () => {
  beforeEach(() => sessionStorage.clear())
  it('are read back after a reload, without the facing page', () => {
    keepSpreadCrossing(new Map(), 5, crossing({ left: word(20), opening: null }))
    expect(readSpreadCrossings().get(5)).toEqual(crossing({ left: word(20) }))
  })
  it('stay few, the latest kept', () => {
    const kept = new Map()
    for (let chapter = 1; chapter <= 80; chapter++) keepSpreadCrossing(kept, chapter, crossing())
    expect([...readSpreadCrossings().keys()]).toEqual(Array.from({ length: 60 }, (_, i) => i + 21))
  })
  it('that cannot be read are none', () => {
    for (const broken of ['{', '{}', '[1]', '[[5,{"layout":1}]]']) { sessionStorage.setItem(SPREAD_CROSSINGS_KEY, broken); expect(readSpreadCrossings().size).toBe(0) }
  })
  it('are gone after sign-out', () => {
    keepSpreadCrossing(new Map(), 5, crossing())
    clearLocalUserData()
    expect(readSpreadCrossings().size).toBe(0)
  })
})
