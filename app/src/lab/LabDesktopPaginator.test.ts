import { afterEach, describe, expect, it } from 'vitest'
import { comparisonSegment, measuredDesktopPages, measuredDesktopPageSteps } from './LabDesktopPaginator'
import { registerNewlineVerseLines, registerShakespeareSpeakers, resetVerseLines } from './labVerseLines'
import { chapterPageSegments } from './labHearing'

describe('measured desktop leaves', () => {
  it('fills leaves without gaps or repeated words, including long paragraph splits', () => {
    const pages = measuredDesktopPages([13, 70, 4, 16], (segments, first) => segments.reduce((n, s) => n + s.to - s.from, 0) <= (first ? 20 : 30))
    const actual = pages.flatMap(p => chapterPageSegments(p).flatMap(s => Array.from({ length: s.to - s.from }, (_, i) => `${s.paragraphIndex}:${s.from + i}`)))
    expect(actual).toEqual([13, 70, 4, 16].flatMap((n, p) => Array.from({ length: n }, (_, w) => `${p}:${w}`)))
    expect(pages.map(p => chapterPageSegments(p).reduce((n, s) => n + s.to - s.from, 0))).toEqual([20, 30, 30, 23])
  })
  it('preserves every comparison word when the translation is much longer', () => {
    const primary = ['a b c d e'], target = ['one two three four five six seven eight nine ten eleven twelve']
    const segments = [{ paragraphIndex: 0, from: 0, to: 2 }, { paragraphIndex: 0, from: 2, to: 4 }, { paragraphIndex: 0, from: 4, to: 5 }]
    expect(segments.map(s => comparisonSegment(s, primary, target))).toEqual([
      { paragraphIndex: 0, from: 0, to: 4 }, { paragraphIndex: 0, from: 4, to: 9 }, { paragraphIndex: 0, from: 9, to: 12 },
    ])
  })
})

describe('stray last lines', () => {
  it('never opens a page with only the last word or two of a paragraph', () => {
    const text = Array.from({ length: 30 }, (_, i) => `w${i}`).join(' ')
    const fits = (segments: { from: number; to: number }[]) => segments.reduce((n, s) => n + s.to - s.from, 0) <= 28
    const pages = measuredDesktopPages([30], fits, undefined, Infinity, [text])
    expect(pages.map(p => chapterPageSegments(p).map(s => [s.from, s.to]))).toEqual([[[0, 26]], [[26, 30]]])
  })
})

describe('stray last lines carry their sentence', () => {
  it('moves the break back to the start of the closing sentence when it is near', () => {
    // "... him. And Tobiah sent letters to intimidate me." — 30 words, the last sentence 7.
    const words = Array.from({ length: 23 }, (_, i) => `w${i}`)
    words[22] = 'him.'
    const text = [...words, 'And', 'Tobiah', 'sent', 'letters', 'to', 'intimidate', 'me.'].join(' ')
    const fits = (segments: { from: number; to: number }[]) => segments.reduce((n, s) => n + s.to - s.from, 0) <= 27
    const pages = measuredDesktopPages([30], fits, undefined, Infinity, [text])
    expect(pages.map(p => chapterPageSegments(p).map(s => [s.from, s.to]))).toEqual([[[0, 23]], [[23, 30]]])
  })
})

describe('measuring a chapter a page at a time', () => {
  const lengths = [13, 70, 4, 16]
  const fits = (segments: { from: number; to: number }[], first: boolean) => segments.reduce((n, s) => n + s.to - s.from, 0) <= (first ? 20 : 30)

  it('pauses after each page it closes and returns the same map as measuring in one go', () => {
    const steps = measuredDesktopPageSteps(lengths, fits)
    const closed: number[] = []
    let step = steps.next()
    while (!step.done) { closed.push(step.value); step = steps.next() }
    expect(step.value).toEqual(measuredDesktopPages(lengths, fits))
    // One pause per closed page, in order: a caller can stop between any two.
    expect(closed).toEqual([1, 2, 3])
    expect(step.value).toHaveLength(4)
  })

  it('keeps the page limit and a mid-chapter start', () => {
    const drain = (generator: ReturnType<typeof measuredDesktopPageSteps>) => {
      let step = generator.next()
      while (!step.done) step = generator.next()
      return step.value
    }
    expect(drain(measuredDesktopPageSteps(lengths, fits, undefined, 2))).toEqual(measuredDesktopPages(lengths, fits, undefined, 2))
    const start = { paragraphIndex: 1, wordIndex: 40 }
    expect(drain(measuredDesktopPageSteps(lengths, fits, undefined, Infinity, undefined, start)))
      .toEqual(measuredDesktopPages(lengths, fits, undefined, Infinity, undefined, start))
  })
})

describe('speaker labels on measured leaves', () => {
  afterEach(resetVerseLines)
  const paginate = (text: string[], capacity: number, keep = true) => {
    registerShakespeareSpeakers(text)
    const lengths = text.map(p => p.split(' ').length)
    const pages = measuredDesktopPages(lengths,
      segments => segments.reduce((n, s) => n + s.to - s.from, 0) <= capacity,
      undefined, Infinity, text, undefined, undefined, undefined, keep)
    const rows = pages.map(p => chapterPageSegments(p).flatMap(s => text[s.paragraphIndex].split(' ').slice(s.from, s.to)))
    expect(rows.flat().join(' ')).toBe(text.join(' '))
    return rows.map(row => row.join(' '))
  }
  it('moves a speaker to the next leaf and leaves the default map alone', () => {
    const text = ['A line before the speech.', 'BRUTUS. Go now and stand by the cross.']
    expect(paginate(text, 6)[0]).toBe(text[0])
    expect(paginate(text, 6, false)[0]).toBe(text[0] + ' BRUTUS.')
  })
  it('moves an internal two-word name whole even when the natural break bisects it', () => {
    const text = ['A line before the speech. FIRST CITIZEN. Go now and stand by the cross.']
    expect(paginate(text, 6)[0]).toBe('A line before the speech.')
    expect(paginate(text, 7)[0]).toBe('A line before the speech.')
  })
  it('advances even if the leaf has only enough room for the label itself', () => {
    expect(paginate(['BRUTUS. Go now.'], 1)).toEqual(['BRUTUS.', 'Go', 'now.'])
  })
})

describe('the last line of a page of verse', () => {
  afterEach(resetVerseLines)
  const text = 'One two three four\nfive six seven eight\nnine ten eleven twelve'
  // Room for `capacity` words, and for the opening of the next one.
  const tails = (capacity: number) => measuredDesktopPages([12],
    segments => segments.reduce((n, s) => n + s.to - s.from, 0) <= capacity,
    () => [2], Infinity, [text]).map(page => { const [segment] = chapterPageSegments(page); return [segment.to, segment.tailFragment] })
  it('is never filled with the opening of the next verse line', () => {
    expect(tails(4)[0]).toEqual([4, 2])
    registerNewlineVerseLines([text])
    expect(tails(4)).toEqual([[4, undefined], [8, undefined], [12, undefined]])
  })
  it('is kept however short it is: a whole verse line is never too loose', () => {
    const ends = () => measuredDesktopPages([12], segments => segments.reduce((n, s) => n + s.to - s.from, 0) <= 8,
      undefined, Infinity, [text], undefined, () => [4], () => 9).map(page => page.to)
    expect(ends()[0]).toBe(4)
    registerNewlineVerseLines([text])
    expect(ends()).toEqual([8, 12])
  })
  it('still takes the opening of a word of its own line', () => {
    registerNewlineVerseLines([text])
    expect(tails(6)[0]).toEqual([6, 2])
  })
})
