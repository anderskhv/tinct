import { describe, expect, it } from 'vitest'
import { measuredChrome, rememberChapterMap, sharedChapterEntry, sharedChapterMap } from './labChapterMapCache'
import type { ChapterHearingPage } from './labHearing'

const page = (from: number): ChapterHearingPage => ({ paragraphIndex: 0, from, to: from + 10 } as ChapterHearingPage)

describe('the chapter maps shared between paginators (speed pass, 10 Dec 2026)', () => {
  it('hands a map back only for the same layout and the same text, whatever array holds it', () => {
    rememberChapterMap('layout-a', ['One.', 'Two.'], [page(0)])
    expect(sharedChapterMap('layout-a', ['One.', 'Two.'])).toEqual([page(0)])
    expect(sharedChapterMap('layout-a', ['One.', 'Two!'])).toBeNull()
    expect(sharedChapterMap('layout-a', ['One.'])).toBeNull()
    expect(sharedChapterMap('layout-b', ['One.', 'Two.'])).toBeNull()
  })
  it('keeps what the delivery needs beside the pages', () => {
    rememberChapterMap('layout-c', ['Text.'], [page(0)], { endInFooter: true })
    expect(sharedChapterEntry('layout-c', ['Text.'])?.extra).toEqual({ endInFooter: true })
  })
  it('keeps only the last few layouts', () => {
    for (let i = 0; i < 10; i++) rememberChapterMap(`many-${i}`, [`P${i}`], [page(i)])
    expect(sharedChapterMap('many-0', ['P0'])).toBeNull()
    expect(sharedChapterMap('many-9', ['P9'])).toEqual([page(9)])
  })
  it('reads the drawn heading without its hidden state or per-instance drawing ids', () => {
    const a = { outerHTML: '<header hidden=""><svg><clipPath id="nr-initial-r4"></clipPath><g clip-path="url(#nr-initial-r4)"></g></svg></header>' } as Element
    const b = { outerHTML: '<header><svg><clipPath id="nr-initial-r1"></clipPath><g clip-path="url(#nr-initial-r1)"></g></svg></header>' } as Element
    const c = { outerHTML: '<header class="has-word-initial"><svg></svg></header>' } as Element
    expect(measuredChrome(a, null)).toBe(measuredChrome(b, null))
    expect(measuredChrome(a, null)).not.toBe(measuredChrome(c, null))
  })
})
