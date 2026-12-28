import { describe, expect, it } from 'vitest'
import type { ChapterHearingPage } from '../../labHearing'
import { spreadBeside, type SpreadBook, type SpreadNow } from './spreadBeside'

/** Chapters of so many pages, ten words a page, one paragraph each. */
function library(lengths: number[], over: Partial<SpreadBook> & { loading?: number[] } = {}): SpreadBook {
  const { loading = [], ...rest } = over
  const pagesOf = (chapter: number): ChapterHearingPage[] => Array.from({ length: lengths[chapter - 1] }, (_, i) => ({ paragraphIndex: 0, from: i * 10, to: i * 10 + 10 }))
  const known = (chapter: number) => chapter >= 1 && chapter <= lengths.length && !loading.includes(chapter)
  return {
    before: chapter => chapter > 1 ? chapter - 1 : null,
    after: chapter => chapter < lengths.length ? chapter + 1 : null,
    pages: chapter => known(chapter) ? { title: `Chapter ${chapter}`, paragraphs: ['words'], pages: pagesOf(chapter) } : null,
    opening: chapter => known(chapter) ? { next: lengths[chapter - 1] > 1 ? { paragraphIndex: 0, wordIndex: 10 } : null } : null,
    opensAlone: chapter => chapter === 1,
    opensHalfTitle: () => false,
    firstOnRight: () => undefined,
    ...rest,
  }
}
const at = (chapter: number, index: number, over: Partial<SpreadNow> = {}): SpreadNow => ({ chapter, index, alone: false, first: 0, carried: null, facing: null, ...over })
const spread = (result: ReturnType<typeof spreadBeside>) => { if (result.kind !== 'spread') throw new Error(JSON.stringify(result)); return result.spread }

describe('the spread beside this one', () => {
  it('goes on and back two pages within a chapter', () => {
    const book = library([9, 10, 9])
    expect(spread(spreadBeside(1, at(2, 2), book))).toMatchObject({ chapter: 2, index: 4, right: 5, alone: false, facing: null })
    expect(spread(spreadBeside(-1, at(2, 4), book))).toMatchObject({ chapter: 2, index: 2, right: 3 })
  })

  it('leaves chapter 1 opening alone on the right, and turns back onto it', () => {
    const book = library([9, 10])
    expect(spread(spreadBeside(1, at(1, 0, { alone: true }), book))).toMatchObject({ chapter: 1, index: 1, right: 2 })
    expect(spread(spreadBeside(-1, at(1, 1), book))).toMatchObject({ chapter: 1, index: 0, right: null, alone: true })
    expect(spreadBeside(-1, at(1, 0, { alone: true }), book)).toEqual({ kind: 'none' })
  })

  it('shows the next chapter opening beside a last page on the left', () => {
    const book = library([9, 5, 9])
    expect(spread(spreadBeside(1, at(2, 2), book))).toMatchObject({ chapter: 2, index: 4, right: null, facing: { kind: 'opening', chapter: 3 } })
  })

  it('crosses a chapter end to its first two pages, or past the opening already read', () => {
    expect(spread(spreadBeside(1, at(2, 2), library([9, 4, 9])))).toMatchObject({ chapter: 3, index: 0, right: 1, first: null })
    const read = at(2, 4, { facing: { kind: 'opening', next: { paragraphIndex: 0, wordIndex: 10 } } })
    expect(spread(spreadBeside(1, read, library([9, 5, 9])))).toMatchObject({ chapter: 3, index: 1, right: 2, first: 1 })
  })

  it('waits while the page facing the end is still empty', () => {
    expect(spreadBeside(1, at(2, 4), library([9, 5, 9]))).toEqual({ kind: 'wait', chapter: 3 })
  })

  it('goes past a one-page chapter that stood whole on the right', () => {
    const psalms = library([1, 1, 1, 1, 1])
    expect(spread(spreadBeside(1, at(2, 0, { facing: { kind: 'opening', next: null } }), psalms))).toMatchObject({ chapter: 4, index: 0, right: null, facing: null })
    expect(spread(spreadBeside(1, at(1, 0, { facing: { kind: 'opening', next: null } }), library([1, 1, 1, 1, 1, 1])))).toMatchObject({ chapter: 3, index: 0, facing: { kind: 'opening', chapter: 4 } })
  })

  it('turns back to a biblical book’s first page as it stood when its half-title had faced the end before', () => {
    const bible = library([9, 9], { opensAlone: chapter => chapter < 3, opensHalfTitle: chapter => chapter === 2 })
    expect(spread(spreadBeside(-1, at(2, 2, { faced: true }), bible))).toMatchObject({ index: 0, right: 1, alone: false })
    expect(spread(spreadBeside(-1, at(2, 1), bible))).toMatchObject({ index: 0, right: null, alone: true })
  })

  it('turns back over a chapter start to the two pages before', () => {
    expect(spread(spreadBeside(-1, at(3, 0), library([9, 6, 9])))).toMatchObject({ chapter: 2, index: 4, right: 5, facing: null })
    expect(spread(spreadBeside(-1, at(3, 1), library([9, 6, 9])))).toMatchObject({ chapter: 2, index: 5, right: null, facing: { kind: 'opening', chapter: 3 } })
    expect(spread(spreadBeside(-1, at(2, 0), library([4, 9])))).toMatchObject({ chapter: 1, index: 3, facing: { kind: 'opening', chapter: 2 } })
  })

  it('turns back over a crossing to the spread it was made from', () => {
    const crossing = { layout: '', from: 2, left: { paragraphIndex: 0, wordIndex: 30 }, to: null, consumed: { paragraphIndex: 0, wordIndex: 10 }, titleFaced: false }
    expect(spread(spreadBeside(-1, at(4, 0, { crossing }), library([9, 5, 1, 9])))).toMatchObject({ chapter: 2, index: 3, right: 4, first: 1 })
    expect(spreadBeside(-1, at(4, 0, { crossing }), library([9, 5, 1, 9], { loading: [2] }))).toEqual({ kind: 'wait', chapter: 2 })
  })

  it('goes on past a one-page chapter that faced the one before it', () => {
    expect(spread(spreadBeside(-1, at(4, 0), library([9, 5, 1, 9])))).toMatchObject({ chapter: 2, index: 4, right: null, facing: { kind: 'opening', chapter: 3 } })
    // The chapter before is one page alone on the right: the page passed over is shown after all.
    expect(spread(spreadBeside(-1, at(3, 0), library([1, 1, 9])))).toMatchObject({ chapter: 2, index: 0, facing: { kind: 'opening', chapter: 3 } })
    expect(spreadBeside(-1, at(4, 0), library([9, 5, 1, 9], { loading: [2] }))).toEqual({ kind: 'wait', chapter: 2 })
  })

  it('turns back from the third page of a chapter that opens alone to its second', () => {
    expect(spread(spreadBeside(-1, at(1, 2), library([9, 9])))).toMatchObject({ chapter: 1, index: 1, right: 2 })
  })

  it('does not turn back over an opening read on the spread before', () => {
    const book = library([9, 5, 9], { firstOnRight: () => false })
    expect(spread(spreadBeside(-1, at(3, 3, { first: 1 }), book))).toMatchObject({ chapter: 3, index: 1, right: 2, first: 1 })
    expect(spread(spreadBeside(-1, at(3, 1, { first: 1 }), book))).toMatchObject({ chapter: 2, index: 4, facing: { kind: 'opening', chapter: 3 } })
  })

  it('keeps an ending the voice carried onto the left-hand page', () => {
    const carried = { chapter: 2, from: { paragraphIndex: 0, wordIndex: 20 } }
    const book = library([9, 5, 9])
    expect(spread(spreadBeside(-1, at(3, 1, { carried }), book))).toMatchObject({ chapter: 3, index: 0, alone: true, carried: true })
    expect(spread(spreadBeside(-1, at(3, 0, { alone: true, carried }), book))).toMatchObject({ chapter: 2, index: 2, right: 3 })
    expect(spread(spreadBeside(-1, at(3, 0, { alone: true, carried: { chapter: 2, from: null } }), book))).toMatchObject({ chapter: 1, index: 8 })
  })

  it('stands a biblical book beside its half-title once, before it or facing it', () => {
    const book = library([4, 5, 6], { opensAlone: chapter => chapter === 1 || chapter === 3, opensHalfTitle: chapter => chapter === 3 })
    expect(spread(spreadBeside(1, at(2, 2), book))).toMatchObject({ chapter: 2, index: 4, facing: { kind: 'half-title', chapter: 3 } })
    expect(spread(spreadBeside(1, at(2, 4, { facing: { kind: 'half-title' } }), book))).toMatchObject({ chapter: 3, index: 0, alone: false, right: 1 })
    expect(spread(spreadBeside(1, at(2, 3), book))).toMatchObject({ chapter: 3, index: 0, alone: true, right: null })
  })

  it('names the chapter still to be laid out, and says nothing of the one after the last', () => {
    expect(spreadBeside(1, at(2, 3), library([9, 5, 9], { loading: [3] }))).toEqual({ kind: 'wait', chapter: 3 })
    expect(spreadBeside(1, at(2, 2), library([9, 5, 9], { loading: [3] }))).toEqual({ kind: 'wait', chapter: 3 })
    expect(spreadBeside(-1, at(2, 0), library([9, 5, 9], { loading: [1] }))).toEqual({ kind: 'wait', chapter: 1 })
    expect(spreadBeside(1, at(3, 8), library([9, 5, 9]))).toEqual({ kind: 'none' })
    expect(spreadBeside(1, at(2, 2), library([9, 5, 9], { loading: [1] })).kind).toBe('spread')
  })
})
