import { registerShakespeareSpeakers } from './labVerseLines'
// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NewReaderSeamContext } from './newReaderSeam'
import { loadNewReaderMarking } from './newReaderMarkingSeam'
import type { NrSeam } from './newReader/core/seam'
import type { LabHighlight } from './labHighlights'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  LAB_CONTINUED_TAIL_MIN_FILL,
  LAB_EDGE_HOLD_MS,
  LAB_EDGE_ZONE_PX,
  LabPassage,
  continuedTailFill,
  lineContinuesParagraph,
  markFullContinuedTails,
} from './LabPassage'
import { chapterPageSegments, isLabVerseMarker, labVerseMarkerDisplay, tokenizeHearingWords, type ChapterHearingPage, type ChapterPageSegment } from './labHearing'
import { labMeasureParagraphInto } from './labMeasureParagraph'
import { bibleFallbackSource } from './labSource'
import { followFromPlayback, mergeSidecarWords, type TimedWord } from './labFollow'

afterEach(cleanup)

/** Word-addressed page map of `size` words per page, cutting paragraphs mid-way like the phone paginator does. */
function fixedWordPages(paragraphs: string[], size: number): ChapterHearingPage[] {
  const pages: ChapterHearingPage[] = []
  let current: ChapterPageSegment[] = []
  let room = size
  paragraphs.forEach((text, paragraphIndex) => {
    const total = tokenizeHearingWords(text).length
    let from = 0
    while (from < total) {
      const to = Math.min(total, from + room)
      current.push({ paragraphIndex, from, to })
      room -= to - from
      from = to
      if (room === 0) {
        pages.push({ ...current[0], segments: current.length > 1 ? current : undefined })
        current = []
        room = size
      }
    }
  })
  if (current.length > 0) pages.push({ ...current[0], segments: current.length > 1 ? current : undefined })
  return pages
}

function passageProps(paragraphs: string[], readingPage: ChapterHearingPage) {
  return {
    chapterTitle: 'Genesis 1',
    paragraphs,
    compareParagraphs: [],
    compare: false,
    mode: 'reading' as const,
    follow: { kind: 'none' as const },
    followParagraphs: paragraphs.map((text, index) => ({ index, text })),
    markedIndexes: new Set<number>(),
    readingPage,
  }
}

describe('word highlight boundaries', () => {
  it('keeps selection and audio backgrounds off separator spaces', () => {
    const paragraphs = ['for stubble. They will burn']
    const { container } = render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 5 })}
      inlineHearingPaint follow={{ kind: 'word', paragraphIndex: 0, wordIndex: 1 }}
      selectingRange={{ paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 2, text: 'stubble.' }} />)
    const words = [...container.querySelectorAll('[data-testid="lab-word"]')]
    expect(words.map(word => word.textContent)).toEqual(['for', 'stubble.', 'They', 'will', 'burn'])
    expect(words[1].previousSibling?.textContent).toBe(' ')
    expect(words[1].className).toContain('is-current')
    expect(words[1].className).toContain('is-selecting')
    expect(container.querySelector('.lab-hearing-line')?.textContent).toBe(paragraphs[0])
  })

  it('paints only internal spaces for a multiword live selection', () => {
    const paragraphs = ['zero one two three four']
    const { container } = render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 5 })}
      selectingRange={{ paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 4, text: 'one two three' }} />)
    const words = [...container.querySelectorAll('[data-testid="lab-word"]')]
    expect(container.querySelectorAll('.lab-highlight-gap.is-selecting')).toHaveLength(2)
    expect(words[1].previousSibling?.nodeType).toBe(Node.TEXT_NODE)
    expect(words[2].previousElementSibling?.classList.contains('is-selecting')).toBe(true)
    expect(words[3].previousElementSibling?.classList.contains('is-selecting')).toBe(true)
    expect(words[4].previousSibling?.nodeType).toBe(Node.TEXT_NODE)
    expect(container.querySelector('.lab-hearing-line')?.textContent).toBe(paragraphs[0])
  })

  it('keeps saved highlight spaces continuous without coloring either outer space', () => {
    const paragraphs = ['zero one two three']
    const { container } = render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 4 })}
      highlights={[{ id: 'saved', chapterNumber: 1, paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 3, color: 'gold' }]}
      chapterNumber={1} />)
    const words = [...container.querySelectorAll('[data-testid="lab-word"]')]
    expect(container.querySelectorAll('.lab-highlight-gap.is-hl-warm')).toHaveLength(1)
    expect(words[1].previousSibling?.nodeType).toBe(Node.TEXT_NODE)
    expect(words[2].previousElementSibling?.classList.contains('is-hl-warm')).toBe(true)
    expect(words[3].previousSibling?.nodeType).toBe(Node.TEXT_NODE)
  })

  it('uses the same internal-space rule in Compare', () => {
    const paragraphs = ['zero one two three']
    const { container } = render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 4 })}
      compare compareParagraphs={['alpha beta gamma delta']}
      selectingComparison
      selectingRange={{ paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 3, text: 'beta gamma' }} />)
    const compare = container.querySelector('.lab-book-col-compare')!
    const words = [...compare.querySelectorAll('[data-testid="lab-word"]')]
    expect(compare.querySelectorAll('.lab-highlight-gap.is-selecting')).toHaveLength(1)
    expect(words[1].previousSibling?.nodeType).toBe(Node.TEXT_NODE)
    expect(words[2].previousElementSibling?.classList.contains('is-selecting')).toBe(true)
    expect(words[3].previousSibling?.nodeType).toBe(Node.TEXT_NODE)
    expect(compare.textContent).toBe('alpha beta gamma delta')
  })

  it('measures the same word and verse spacing that the reader paints', () => {
    const paragraphs = ['it was so. ⁸ And God said']
    const { container } = render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 7 })} />)
    const painted = container.querySelector('.lab-hearing-line')!
    const measured = labMeasureParagraphInto(document.createElement('p'), tokenizeHearingWords(paragraphs[0]))
    expect(measured.textContent).toBe(painted.textContent)
    expect([...measured.querySelectorAll('.lab-hearing-word')].map(word => word.textContent))
      .toEqual([...painted.querySelectorAll('.lab-hearing-word')].map(word => word.textContent))
    expect(measured.querySelector('.lab-verse-unit')?.previousSibling?.textContent).toBe(' ')
    expect(painted.querySelector('.lab-verse-unit')?.previousSibling?.textContent).toBe(' ')
  })
})

// A press that is due is taken on the next frame, once the moves waiting their turn are heard (2 Jan 2027).
const FRAME_MS = 16

/**
 * Real paragraphs whose words open with a straight single quote. Words are a
 * whitespace split, so every word after the first had a space before it in the
 * source; the reader painted "rhyme to'lady'" and "call'my own'" (Oct 2026).
 */
const QUOTE_LED_PARAGRAPHS = [
  // Much Ado About Nothing, modern English (Benedick, 5.2)
  "I can find no rhyme to 'lady' but 'baby,' an innocent rhyme; for 'scorn,' 'horn,' a hard rhyme; for 'school,' 'fool,' a babbling rhyme; very ominous endings.",
  // The Republic, modern English
  "And they'll have a shared interest in what they each call 'my own' \u2014 and this shared interest will produce shared feelings of pleasure and pain?",
  // Poetics, modern English
  "so in the arts mentioned above, the imitation is produced by rhythm, language, or 'harmony' \u2014 either singly or in combination.",
  // Elisions and contractions keep exactly the source's spacing.
  "'Tis o'er now, and 'twas rock 'n' roll at the Joneses' house.",
  "\"If you please, 'm\u2014it's me,\" she said. To die for 't!",
]

describe('words that open with a straight quote', () => {
  it.each(QUOTE_LED_PARAGRAPHS)('paints the source text exactly: %s', (paragraph) => {
    const words = tokenizeHearingWords(paragraph)
    const { container } = render(<LabPassage {...passageProps([paragraph], { paragraphIndex: 0, from: 0, to: words.length })} />)
    expect(container.querySelector('.lab-hearing-line')?.textContent).toBe(paragraph)
    expect([...container.querySelectorAll('[data-testid="lab-word"]')].map(word => word.textContent))
      .toEqual(words.map(word => word.text))
  })

  it.each(QUOTE_LED_PARAGRAPHS)('measures the source text exactly: %s', (paragraph) => {
    const measured = labMeasureParagraphInto(document.createElement('p'), tokenizeHearingWords(paragraph))
    expect(measured.textContent).toBe(paragraph)
  })
})

describe('continued page tails', () => {
  const paragraphs = ['one two three four five', 'six seven eight']

  it('flags only slices whose paragraph goes on after the slice', () => {
    const words = (from: number, to: number) => tokenizeHearingWords(paragraphs[0]).slice(from, to).map(word => ({ text: word.text }))
    expect(lineContinuesParagraph(paragraphs, { paragraphIndex: 0, from: 0, words: words(0, 3) })).toBe(true)
    expect(lineContinuesParagraph(paragraphs, { paragraphIndex: 0, from: 3, words: words(3, 5) })).toBe(false)
    expect(lineContinuesParagraph(paragraphs, { paragraphIndex: 0, from: 0, words: words(0, 5) })).toBe(false)
    expect(lineContinuesParagraph(paragraphs, { words: words(0, 3) })).toBe(false)
    expect(lineContinuesParagraph(paragraphs, { paragraphIndex: 0, from: 0, words: [] })).toBe(false)
  })

  it('renders the continued class on the page tail only, never on a genuine paragraph end', () => {
    const page: ChapterHearingPage = {
      paragraphIndex: 0,
      from: 2,
      to: 5,
      segments: [
        { paragraphIndex: 0, from: 2, to: 5 },
        { paragraphIndex: 1, from: 0, to: 2 },
      ],
    }
    render(<LabPassage {...passageProps(paragraphs, page)} />)
    const lines = [...screen.getByTestId('lab-reading-stage').querySelectorAll('.lab-hearing-line')]
    expect(lines).toHaveLength(2)
    expect(lines[0].className).not.toContain('is-continued')
    expect(lines[1].className).toContain('is-continued')
    expect(lines[1].textContent?.trim()).toBe('six seven')
  })

  it('never changes which words a page paints while flagging every mid-paragraph tail of Genesis 1', () => {
    const genesis = bibleFallbackSource().paragraphs
    const pages = fixedWordPages(genesis, 23)
    const reference = pages.map(page => chapterPageSegments(page).map(segment =>
      tokenizeHearingWords(genesis[segment.paragraphIndex]).slice(segment.from, segment.to).map(word => isLabVerseMarker(word.text) ? labVerseMarkerDisplay(word.text) : word.text)))
    expect(pages.length).toBeGreaterThan(3)

    let continuedTails = 0
    pages.forEach((page, pageIndex) => {
      const view = render(<LabPassage {...passageProps(genesis, page)} />)
      const lines = [...screen.getByTestId('lab-reading-stage').querySelectorAll('.lab-hearing-line')]
      const painted = lines.map(line => [...line.querySelectorAll('[data-testid="lab-word"]')].map(word => word.textContent?.trim()))
      expect(painted).toEqual(reference[pageIndex])
      const segments = chapterPageSegments(page)
      segments.forEach((segment, index) => {
        const endsParagraph = segment.to === tokenizeHearingWords(genesis[segment.paragraphIndex]).length
        expect(lines[index].classList.contains('is-continued')).toBe(!endsParagraph)
        if (!endsParagraph) {
          expect(index).toBe(segments.length - 1)
          continuedTails += 1
        }
      })
      view.unmount()
    })
    expect(continuedTails).toBeGreaterThan(0)
    expect(continuedTails).toBeLessThan(pages.length)
  })

  it('measures the natural fill of the last painted line from per-fragment rects', () => {
    const line = (right: number, bottom: number) => ({ left: 10, right, bottom, height: 20 })
    expect(continuedTailFill(10, 310, [line(310, 20), line(310, 40), line(250, 60)])).toBe(0.8)
    expect(continuedTailFill(10, 310, [line(310, 20), line(70, 40)])).toBe(0.2)
    // A hyphenated word straddling the break contributes only its last-line fragment.
    expect(continuedTailFill(10, 310, [line(310, 20), { left: 10, right: 100, bottom: 40, height: 20 }])).toBe(0.3)
    expect(continuedTailFill(10, 310, [])).toBe(0)
    expect(continuedTailFill(10, 10, [line(10, 20)])).toBe(0)
    expect(continuedTailFill(10, 310, [{ left: 0, right: 0, bottom: 0, height: 0 }])).toBe(0)
  })

  it('marks a continued slice full only when its last line reaches the fill threshold, and clears stale marks', () => {
    const root = document.createElement('article')
    root.innerHTML = [
      '<p class="lab-hearing-line is-continued"><span>a</span><span>b</span></p>',
      '<p class="lab-hearing-line is-continued" data-tail-full="true"><span>c</span><span>d</span></p>',
      '<p class="lab-hearing-line"><span>e</span></p>',
    ].join('')
    document.body.appendChild(root)
    const [full, short, ending] = [...root.querySelectorAll('p')]
    const box = { x: 0, y: 0, top: 0, left: 20, right: 320, bottom: 60, width: 300, height: 60, toJSON() {} }
    for (const p of [full, short, ending]) vi.spyOn(p, 'getBoundingClientRect').mockReturnValue(box as DOMRect)
    const rects = (list: Array<[number, number, number]>) => ({
      length: list.length,
      item: (i: number) => null,
      [Symbol.iterator]: function* () {
        for (const [left, right, bottom] of list) yield { left, right, bottom, top: bottom - 20, height: 20, width: right - left } as DOMRect
      },
    }) as unknown as DOMRectList
    const fullSpans = full.querySelectorAll('span')
    vi.spyOn(fullSpans[0], 'getClientRects').mockReturnValue(rects([[20, 320, 20]]))
    // A phone tail before an unhyphenatable word: 73% of the measure, still justified.
    vi.spyOn(fullSpans[1], 'getClientRects').mockReturnValue(rects([[20, 20 + 300 * 0.73, 40]]))
    const shortSpans = short.querySelectorAll('span')
    vi.spyOn(shortSpans[0], 'getClientRects').mockReturnValue(rects([[20, 320, 20]]))
    vi.spyOn(shortSpans[1], 'getClientRects').mockReturnValue(rects([[20, 120, 40]]))
    vi.spyOn(ending.querySelector('span')!, 'getClientRects').mockReturnValue(rects([[20, 320, 20]]))

    markFullContinuedTails(root)
    expect(full.hasAttribute('data-tail-full')).toBe(true)
    expect(short.hasAttribute('data-tail-full')).toBe(false)
    expect(ending.hasAttribute('data-tail-full')).toBe(false)
    expect(ending.classList.contains('is-continued')).toBe(false)
    markFullContinuedTails(null)
    root.remove()
  })

  it('survives a layout-less document without marking anything', () => {
    const page: ChapterHearingPage = { paragraphIndex: 0, from: 0, to: 3 }
    render(<LabPassage {...passageProps(paragraphs, page)} />)
    const line = screen.getByTestId('lab-reading-stage').querySelector('.lab-hearing-line')!
    expect(line.className).toContain('is-continued')
    expect(line.hasAttribute('data-tail-full')).toBe(false)
  })
})

describe('sentence-level hearing follow', () => {
  const paragraphs = [
    'In the beginning God created the heavens and the earth.',
    'These are the generations of Noah. Noah was a righteous man; he walked with God.',
  ]
  const timed = (text: string): TimedWord[] => text.split(' ')
    .map((word, index) => ({ text: word, start: index * 0.5, end: (index + 1) * 0.5 }))
  const followParagraphs = mergeSidecarWords(
    paragraphs.map((text, index) => ({ index, text, file: `p${index}.mp3` })),
    {
      chapter: 1,
      alignment: { minimumParagraphRatio: 0.85 },
      paragraphs: [
        { paragraph: 0, file: 'p0.mp3', words: timed(paragraphs[0]), alignment: { matchRatio: 1 } },
        { paragraph: 1, file: 'p1.mp3', words: timed(paragraphs[1]), alignment: { matchRatio: 0.8 } },
      ],
    },
    1,
  )

  function hearingProps(paragraphIndex: number, currentTime: number) {
    return {
      chapterTitle: 'Genesis',
      paragraphs,
      compareParagraphs: [],
      compare: false,
      mode: 'hearing' as const,
      playing: true,
      clipIndex: paragraphIndex,
      currentTime,
      follow: followFromPlayback({ paragraphs: followParagraphs, paragraphIndex, currentTime }),
      followParagraphs,
      markedIndexes: new Set<number>(),
    }
  }

  it('marks one word current on a fully aligned paragraph', () => {
    render(<LabPassage {...hearingProps(0, 1.6)} />)
    const line = screen.getByTestId('lab-hearing-stage').querySelector('.lab-hearing-line')!
    expect(line.getAttribute('data-follow-granularity')).toBeNull()
    const current = line.querySelectorAll('.lab-hearing-word.is-current')
    expect(current).toHaveLength(1)
    expect(current[0].textContent?.trim()).toBe('God')
    expect(line.querySelectorAll('.lab-hearing-word.is-spoken')).toHaveLength(3)
  })

  it('marks the whole sentence current on a weakly aligned paragraph', () => {
    render(<LabPassage {...hearingProps(1, 3.6)} />)
    const line = screen.getByTestId('lab-hearing-stage').querySelector('.lab-hearing-line')!
    expect(line.getAttribute('data-follow-granularity')).toBe('sentence')
    const current = [...line.querySelectorAll('.lab-hearing-word.is-current')]
    expect(current.map(el => el.textContent?.trim())).toEqual(['Noah', 'was', 'a', 'righteous', 'man;'])
    expect(line.querySelectorAll('.lab-hearing-word.is-spoken')).toHaveLength(6)
    expect(line.querySelectorAll('.lab-hearing-word.is-upcoming')).toHaveLength(4)
    expect(screen.getAllByTestId('lab-hearing-current')).toHaveLength(5)
  })

  it('paints the sentence span inline on the reading page too', () => {
    const page: ChapterHearingPage = { paragraphIndex: 1, from: 0, to: 15 }
    render(<LabPassage {...hearingProps(1, 3.6)} mode="reading" inlineHearingPaint readingPage={page} />)
    const line = screen.getByTestId('lab-reading-stage').querySelector('.lab-hearing-line')!
    expect(line.getAttribute('data-follow-granularity')).toBe('sentence')
    const current = [...line.querySelectorAll('[data-testid="lab-word"].is-current')]
    expect(current.map(el => el.getAttribute('data-word-index'))).toEqual(['6', '7', '8', '9', '10'])
  })
})

describe('hearing follow paints the correct word through _..._ emphasis markup', () => {
  // Crime and Punishment, Part 1 Chapter 1: the exact reported bug sentence.
  const text = 'I want to attempt a thing _like that_ and am frightened by these trifles,'
  const timed = (source: string): TimedWord[] => source.split(' ')
    .map((word, index) => ({ text: word, start: index * 0.3, end: (index + 1) * 0.3 }))
  const followParagraphs = mergeSidecarWords(
    [{ index: 0, text, file: 'p0.mp3' }],
    {
      chapter: 1,
      alignment: { minimumParagraphRatio: 0.85 },
      paragraphs: [{ paragraph: 0, file: 'p0.mp3', words: timed(text), alignment: { matchRatio: 1 } }],
    },
    1,
  )

  it('marks "like" current at its spoken time, rendered as <em> with no literal underscore', () => {
    const currentTime = 6 * 0.3 + 0.1 // word index 6 = "like"
    const props = {
      chapterTitle: 'Crime and Punishment',
      paragraphs: [text],
      compareParagraphs: [],
      compare: false,
      mode: 'hearing' as const,
      playing: true,
      clipIndex: 0,
      currentTime,
      follow: followFromPlayback({ paragraphs: followParagraphs, paragraphIndex: 0, currentTime }),
      followParagraphs,
      markedIndexes: new Set<number>(),
    }
    render(<LabPassage {...props} />)
    const line = screen.getByTestId('lab-hearing-stage').querySelector('.lab-hearing-line')!
    const current = [...line.querySelectorAll('.lab-hearing-word.is-current')]
    expect(current).toHaveLength(1)
    expect(current[0].textContent?.trim()).toBe('like')
    expect(current[0].querySelector('em')?.textContent).toBe('like')
    expect(line.textContent).not.toContain('_')
    // Position check: the spoken-word count before "like" is unchanged by
    // the emphasis fix (still 6 words: I want to attempt a thing).
    expect(line.querySelectorAll('.lab-hearing-word.is-spoken')).toHaveLength(6)
  })
})

describe('audio follow paint is layout-neutral', () => {
  const paragraphs = [
    'In the beginning God created the heaven and the earth. And the earth was without form, and void; and darkness was upon the face of the deep.',
    'And God said, Let there be light: and there was light.',
  ]
  const timed = (text: string): TimedWord[] => text.split(' ')
    .map((word, index) => ({ text: word, start: index * 0.5, end: (index + 1) * 0.5 }))
  const followParagraphs = paragraphs.map((text, index) => ({ index, text, file: `p${index}.mp3`, words: timed(text) }))
  // A page tail: paragraph 0 continues past the slice, so the line is `is-continued`.
  const page: ChapterHearingPage = { paragraphIndex: 0, from: 0, to: 12 }
  const props = (wordIndex: number, layoutKey = 'garamond|1.3|justify') => ({
    ...passageProps(paragraphs, page),
    followParagraphs,
    playing: true,
    inlineHearingPaint: true,
    follow: { kind: 'word' as const, paragraphIndex: 0, wordIndex },
    layoutKey,
  })
  const flushObservers = () => new Promise(resolve => setTimeout(resolve, 0))
  const labCss = readFileSync(resolve(__dirname, 'lab.css'), 'utf8')

  it('every follow rule in lab.css changes only ink and decoration, never text geometry', () => {
    const rules = [...labCss.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    const followRules = rules.filter(([, selector]) => /\.is-(current|spoken|upcoming|line|paragraph-current)\b/.test(selector)
      && /lab-(passage|hearing)/.test(selector))
    expect(followRules.length).toBeGreaterThan(8)
    const paintOnly = new Set(['color', 'background', 'background-color', 'box-decoration-break', '-webkit-box-decoration-break', 'text-decoration', 'text-decoration-color', 'text-underline-offset', 'box-shadow'])
    for (const [, selector, body] of followRules) {
      for (const declaration of body.split(';')) {
        const [property, value] = declaration.split(':').map(part => part.trim())
        if (!property) continue
        // The resting word is weight 400; a follow rule may restate that, never change it.
        if (property === 'font-weight') {
          expect(value, selector.trim()).toBe('400')
          continue
        }
        expect(paintOnly.has(property), `${selector.trim()} sets ${property}`).toBe(true)
      }
    }
  })

  it('a current word keeps the resting word\'s font, spacing, padding, border and display', () => {
    const style = document.createElement('style')
    style.textContent = labCss
    document.head.appendChild(style)
    try {
      render(<div className="lab is-desktop"><LabPassage {...props(3)} /></div>)
      const spans = [...screen.getByTestId('lab-reading-stage').querySelectorAll<HTMLElement>('[data-testid="lab-word"]')]
      expect(spans[3].className).toContain('is-current')
      const box = (el: HTMLElement) => {
        const cs = getComputedStyle(el)
        return {
          display: cs.display,
          fontWeight: cs.fontWeight,
          fontSize: cs.fontSize,
          fontStyle: cs.fontStyle,
          letterSpacing: cs.letterSpacing,
          wordSpacing: cs.wordSpacing,
          padding: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(' '),
          border: [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].join(' '),
          margin: [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft].join(' '),
          verticalAlign: cs.verticalAlign,
          lineHeight: cs.lineHeight,
          boxDecorationBreak: cs.getPropertyValue('box-decoration-break'),
        }
      }
      // The sheet is applied: the rest word carries the resting rule's decoration-break.
      expect(box(spans[2]).boxDecorationBreak).toBe('clone')
      expect(box(spans[3])).toEqual(box(spans[2]))
      expect(box(spans[3])).toEqual(box(spans[11]))
    } finally {
      style.remove()
    }
  })

  it('moves the highlight by toggling a class on the same word spans', async () => {
    const { rerender } = render(<LabPassage {...props(3)} />)
    const stage = screen.getByTestId('lab-reading-stage')
    const spans = [...stage.querySelectorAll('[data-testid="lab-word"]')]
    expect(spans[3].className).toContain('is-current')
    const records: MutationRecord[] = []
    const observer = new MutationObserver(list => records.push(...list))
    observer.observe(stage, { childList: true, subtree: true, attributes: true, characterData: true })
    rerender(<LabPassage {...props(4)} />)
    await flushObservers()
    observer.disconnect()
    const after = [...stage.querySelectorAll('[data-testid="lab-word"]')]
    expect(after.length).toBe(spans.length)
    expect(after.every((el, index) => el === spans[index])).toBe(true)
    expect(spans[3].className).not.toContain('is-current')
    expect(spans[4].className).toContain('is-current')
    expect(records.filter(record => record.type !== 'attributes')).toHaveLength(0)
    expect(records.every(record => record.attributeName === 'class')).toBe(true)
    expect(new Set(records.map(record => record.target))).toEqual(new Set([spans[3], spans[4]]))
  })

  it('does not re-measure the continued tail when only the spoken word changes', async () => {
    const { rerender } = render(<LabPassage {...props(3)} />)
    const stage = screen.getByTestId('lab-reading-stage')
    const line = stage.querySelector<HTMLElement>('.lab-hearing-line.is-continued')!
    expect(line).not.toBeNull()
    // Give the line a layout: one full first line, and a last line at the fill threshold.
    const box = { x: 0, y: 0, top: 0, left: 20, right: 320, bottom: 60, width: 300, height: 60, toJSON() {} }
    vi.spyOn(line, 'getBoundingClientRect').mockReturnValue(box as DOMRect)
    const rects = (list: Array<[number, number, number]>) => ({
      length: list.length,
      item: () => null,
      [Symbol.iterator]: function* () {
        for (const [left, right, bottom] of list) yield { left, right, bottom, top: bottom - 20, height: 20, width: right - left } as DOMRect
      },
    }) as unknown as DOMRectList
    const spans = [...line.querySelectorAll<HTMLElement>(':scope > span')]
    spans.forEach((span, index) => {
      const last = index === spans.length - 1
      vi.spyOn(span, 'getClientRects').mockReturnValue(rects([last ? [20, 20 + 300 * LAB_CONTINUED_TAIL_MIN_FILL, 40] : [20, 320, 20]]))
    })
    // A typography change re-measures and marks the tail full.
    rerender(<LabPassage {...props(3, 'garamond|1.5|justify')} />)
    expect(line.hasAttribute('data-tail-full')).toBe(true)

    const records: MutationRecord[] = []
    const observer = new MutationObserver(list => records.push(...list))
    observer.observe(line, { attributes: true })
    rerender(<LabPassage {...props(4, 'garamond|1.5|justify')} />)
    rerender(<LabPassage {...props(5, 'garamond|1.5|justify')} />)
    await flushObservers()
    expect(line.hasAttribute('data-tail-full')).toBe(true)
    expect(records).toHaveLength(0)

    // Typography changes still re-measure (the class is stripped, then restored).
    rerender(<LabPassage {...props(5, 'garamond|1.7|justify')} />)
    await flushObservers()
    observer.disconnect()
    expect(records.length).toBeGreaterThan(0)
    expect(line.hasAttribute('data-tail-full')).toBe(true)
  })
})


it('keeps future words grey while browsing away from the audio page', () => {
  const paragraphs = ['One two three four five six seven eight.']
  const pages = fixedWordPages(paragraphs, 4)
  const { container } = render(<LabPassage {...passageProps(paragraphs, pages[1])}
    browseWhileListening inlineHearingPaint playing
    follow={{ kind: 'word', paragraphIndex: 0, wordIndex: 1 }} />)
  expect(container.querySelectorAll('.is-upcoming')).toHaveLength(4)
  expect(container.querySelector('.is-current')).toBeNull()
  expect(container.textContent).toContain('five')
})


it('marks the active paragraph in desktop inline audio when word timings are unavailable', () => {
  const paragraphs = ['First paragraph.', 'Second paragraph.']
  render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 2 })}
    playing inlineHearingPaint follow={{ kind: 'paragraph', paragraphIndex: 0 }} />)
  expect(screen.getByTestId('lab-book').className).toContain('has-paragraph-follow')
  expect(screen.getByTestId('lab-reading-stage').querySelector('.is-paragraph-current')?.textContent).toBe('First paragraph.')
  expect(screen.getByTestId('lab-book').querySelectorAll('.lab-hearing-word.is-current')).toHaveLength(0)
})


describe('the end-of-chapter card on the desktop spread', () => {
  const text = ['one two three four']
  const card = <div className="lab-chapter-end" data-testid="end-card">End of chapter</div>
  const props = () => passageProps(text, { paragraphIndex: 0, from: 0, to: 4 })

  it('keeps actions after the prose when the chapter ends on the first leaf', () => {
    render(<LabPassage {...props()} desktopSpread chapterEnd={card} />)
    const found = screen.getByTestId('end-card')
    const leaf = found.closest('.lab-book-col')!
    expect(found.closest('.lab-book-col-next')).toBeNull()
    expect(leaf.querySelector('.lab-hearing-line')?.textContent).toBe(text[0])
    expect(screen.getByTestId('lab-next-page-col').contains(found)).toBe(false)
    expect(leaf.querySelector('.lab-hearing-line')!.compareDocumentPosition(found) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('stays on the second leaf when that leaf carries the next page of text', () => {
    render(<LabPassage {...props()} desktopSpread chapterEnd={card}
      nextReadingPage={{ paragraphIndex: 0, from: 0, to: 4 }} />)
    expect(screen.getByTestId('end-card').closest('.lab-book-col-next')).toBeTruthy()
  })

  it('shows the next chapter’s opening on the otherwise blank right leaf, outside this chapter’s words', () => {
    const onPrimer = vi.fn()
    render(<LabPassage {...props()} desktopSpread chapterEnd={card}
      nextChapterOpening={{ title: 'Chapter 2', paragraphs: ['five six seven eight nine'], page: { paragraphIndex: 0, from: 0, to: 3 }, onPrimer }} />)
    const opening = screen.getByTestId('lab-next-chapter-opening')
    expect(opening.closest('.lab-book-col-next')).toBeTruthy()
    expect(opening.textContent).toBe('five six seven')
    // The current chapter's word identity stays separate from the opening.
    expect(screen.getAllByTestId('lab-word').map(word => word.textContent)).toEqual(text[0].split(' '))
    expect(screen.getByTestId('end-card').closest('.lab-book-col-next')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Primer for Chapter 2' }))
    expect(onPrimer).toHaveBeenCalledTimes(1)
  })

  it('leaves the opening out while the right leaf still has this chapter’s text', () => {
    render(<LabPassage {...props()} desktopSpread chapterEnd={card} nextReadingPage={{ paragraphIndex: 0, from: 0, to: 4 }}
      nextChapterOpening={{ title: 'Chapter 2', paragraphs: ['five'], page: { paragraphIndex: 0, from: 0, to: 1 } }} />)
    expect(screen.queryByTestId('lab-next-chapter-opening')).toBeNull()
  })

  it('is left in the single column on the phone', () => {
    render(<LabPassage {...props()} chapterEnd={card} />)
    const found = screen.getByTestId('end-card')
    expect(found.closest('.lab-book-col-next')).toBeNull()
    expect(found.closest('.lab-book-col')).toBeTruthy()
  })

  it.each([false, true])('keeps actions with actual prose without an actions-only page (spread=%s)', desktopSpread => {
    const { container } = render(<LabPassage {...props()} desktopSpread={desktopSpread} chapterEnd={card} />)
    const found = screen.getByTestId('end-card')
    const leaf = found.closest('.lab-book-col')!
    expect(leaf.querySelector('.lab-hearing-line')?.textContent).toBe(text[0])
    expect(container.querySelector('[data-testid="lab-chapter-end-page"]')).toBeNull()
    expect(screen.getAllByTestId('lab-word').map(word => word.textContent)).toEqual(text[0].split(' '))
    expect(screen.getAllByTestId('end-card')).toHaveLength(1)
  })
})

describe('mouse word lookup and dragging', () => {
  const text = ['one two three four']
  const props = () => passageProps(text, { paragraphIndex: 0, from: 0, to: 4 })
  it('opens a clicked word as lookup, without turning a page or toggling chrome', () => {
    const select = vi.fn(), turn = vi.fn(), toggle = vi.fn()
    render(<LabPassage {...props()} onSelectRange={select} onPageTurn={turn} onToggleControls={toggle} />)
    const word = screen.getAllByTestId('lab-word')[1]
    fireEvent.pointerDown(word, { pointerType: 'mouse', button: 0, clientX: 10, clientY: 20 })
    fireEvent.pointerUp(word, { pointerType: 'mouse', clientX: 10, clientY: 20 })
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'two' }), 10, 20, undefined, 'lookup')
    expect(turn).not.toHaveBeenCalled()
    expect(toggle).not.toHaveBeenCalled()
  })
  it('continues a drag through blank space to the nearest word', () => {
    const select = vi.fn()
    render(<LabPassage {...props()} onSelectRange={select} />)
    const words = screen.getAllByTestId('lab-word')
    words.forEach((word, i) => vi.spyOn(word, 'getBoundingClientRect').mockReturnValue({ left: i * 40, right: i * 40 + 30, top: 20, bottom: 40, width: 30, height: 20 } as DOMRect))
    fireEvent.pointerDown(words[0], { pointerType: 'mouse', button: 0, clientX: 5, clientY: 30 })
    fireEvent.pointerMove(screen.getByTestId('lab-book'), { pointerType: 'mouse', clientX: 105, clientY: 45 })
    fireEvent.pointerUp(screen.getByTestId('lab-book'), { pointerType: 'mouse', clientX: 105, clientY: 45 })
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'one two three' }), 105, 45, undefined)
  })
  /**
   * The precedence rule: a click or tap that lands in a live page-turn zone
   * turns the page and nothing else. One click can never both turn the page
   * and pop a definition card.
   */
  describe('page-turn zones take precedence over word lookup', () => {
    const surface = () => vi.spyOn(screen.getByTestId('lab-book'), 'getBoundingClientRect')
      .mockReturnValue({ left: 0, right: 800, top: 0, bottom: 600, width: 800, height: 600, x: 0, y: 0, toJSON: () => ({}) } as DOMRect)

    const ink = { id: 'ink', chapterNumber: 1, paragraphIndex: 0, fromWord: 1, endParagraphIndex: 0, toWord: 3, color: 'gold' as const }
    const note = { ...ink, id: 'note', note: 'My note' }
    async function tapPassage(layout: 'phone' | 'sideways' | 'spread' | null, marks: LabHighlight[], x: number, ai = false) {
      const turn = vi.fn(), select = vi.fn()
      if (layout) expect(await loadNewReaderMarking()).toBeTruthy()
      const seam = layout ? { layout, aiAnchors: ai ? [{ ...ink, id: 'ai', kind: 'explain' }] : [] } as NrSeam : null
      render(<NewReaderSeamContext.Provider value={seam}>
        <LabPassage {...props()} chapterNumber={1} highlights={marks} tapZones={layout === 'sideways' ? 'none' : 'all'}
          onSelectRange={select} onPageTurn={turn} />
      </NewReaderSeamContext.Provider>)
      surface()
      const word = screen.getAllByTestId('lab-word')[1]
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: x, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'touch', clientX: x, clientY: 100 })
      return { turn, select }
    }

    it.each([['explanation', true, 780, 1], ['note', false, 20, -1]] as const)(
      'turns once through a saved %s on a phone', async (_, ai, x, direction) => {
        const { turn, select } = await tapPassage('phone', ai ? [] : [note], x, ai)
        expect(turn).toHaveBeenCalledExactlyOnceWith(direction)
        expect(select).not.toHaveBeenCalled()
      })

    it.each(['phone', 'sideways'] as const)('uses ordinary word lookup away from turn zones on %s', async layout => {
      const { turn, select } = await tapPassage(layout, [note], 400, true)
      expect(turn).not.toHaveBeenCalled()
      expect(select).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ text: 'two' }), 400, 100, undefined, 'word')
    })

    it('keeps the highlight controls even under a newer note and an explanation', async () => {
      const { turn, select } = await tapPassage('phone', [ink, note], 780, true)
      expect(turn).not.toHaveBeenCalled()
      expect(select).toHaveBeenCalledExactlyOnceWith(expect.anything(), 780, 100, undefined, 'lookup', 'ink')
    })

    it.each(['spread', null] as const)('retains the saved note tap for layout %s', async layout => {
      const { turn, select } = await tapPassage(layout, [note], 780)
      expect(turn).not.toHaveBeenCalled()
      expect(select).toHaveBeenCalledExactlyOnceWith(expect.anything(), 780, 100, undefined, 'lookup', 'note')
    })

    it('turns the page and opens no definition when the zone is live for this pointer', () => {
      const select = vi.fn(), turn = vi.fn()
      render(<LabPassage {...props()} tapZones="all" onSelectRange={select} onPageTurn={turn} />)
      surface()
      const word = screen.getAllByTestId('lab-word')[1]
      fireEvent.pointerDown(word, { pointerType: 'mouse', button: 0, clientX: 20, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'mouse', clientX: 20, clientY: 100 })
      expect(turn).toHaveBeenCalledWith(-1)
      expect(select).not.toHaveBeenCalled()
    })

    it('still defines a word clicked away from the zones', () => {
      const select = vi.fn(), turn = vi.fn()
      render(<LabPassage {...props()} tapZones="all" onSelectRange={select} onPageTurn={turn} />)
      surface()
      const word = screen.getAllByTestId('lab-word')[1]
      fireEvent.pointerDown(word, { pointerType: 'mouse', button: 0, clientX: 400, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'mouse', clientX: 400, clientY: 100 })
      expect(turn).not.toHaveBeenCalled()
      expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'two' }), 400, 100, undefined, 'lookup')
    })

    it('defines at the edge when the mouse has buttons instead of zones', () => {
      const select = vi.fn(), turn = vi.fn()
      render(<LabPassage {...props()} tapZones="none" onSelectRange={select} onPageTurn={turn} />)
      surface()
      const word = screen.getAllByTestId('lab-word')[1]
      fireEvent.pointerDown(word, { pointerType: 'mouse', button: 0, clientX: 20, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'mouse', clientX: 20, clientY: 100 })
      expect(turn).not.toHaveBeenCalled()
      expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'two' }), 20, 100, undefined, 'lookup')
    })

    it('on a machine with both, the finger turns the page and the mouse defines', () => {
      const select = vi.fn(), turn = vi.fn()
      render(<LabPassage {...props()} tapZones="touch" onSelectRange={select} onPageTurn={turn} />)
      surface()
      const word = screen.getAllByTestId('lab-word')[1]
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 780, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 780, clientY: 100 })
      expect(turn).toHaveBeenCalledWith(1)
      expect(select).not.toHaveBeenCalled()

      turn.mockClear()
      fireEvent.pointerDown(word, { pointerType: 'mouse', button: 0, clientX: 780, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'mouse', clientX: 780, clientY: 100 })
      expect(turn).not.toHaveBeenCalled()
      expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'two' }), 780, 100, undefined, 'lookup')
    })
  })

  /**
   * A neighbouring chapter's text in a desktop spread (the next chapter's
   * opening on the right page, the previous chapter's ending on the left) is a
   * nested passage with tapZones 'none' so a mouse click defines its words. On
   * an iPad a finger tap on it did nothing at all; it now turns by the
   * spread's zones, measured on the whole spread (24 Nov 2026).
   */
  describe('a neighbouring chapter inside a spread', () => {
    const rect = (left: number, width: number) => ({ left, right: left + width, top: 0, bottom: 600, width, height: 600, x: left, y: 0, toJSON: () => ({}) } as DOMRect)
    const setup = () => {
      const select = vi.fn(), turn = vi.fn()
      const spread = document.createElement('article')
      vi.spyOn(spread, 'getBoundingClientRect').mockReturnValue(rect(0, 1200))
      render(<LabPassage {...props()} tapZones="none" spreadTapZones="all" spreadTapSurfaceRef={{ current: spread }} onSelectRange={select} onPageTurn={turn} />)
      // The nested passage is the right page only.
      vi.spyOn(screen.getByTestId('lab-book'), 'getBoundingClientRect').mockReturnValue(rect(600, 600))
      return { select, turn, word: screen.getAllByTestId('lab-word')[1] }
    }

    it('a finger tap near the right edge turns forward', () => {
      const { select, turn, word } = setup()
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 1100, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 1100, clientY: 100 })
      expect(turn).toHaveBeenCalledWith(1)
      expect(select).not.toHaveBeenCalled()
    })

    it('measures the zones on the spread, so the inner part of the right page stays still', () => {
      const { turn, word } = setup()
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 700, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 700, clientY: 100 })
      expect(turn).not.toHaveBeenCalled()
    })

    it('a mouse click still defines the word', () => {
      const { select, turn, word } = setup()
      fireEvent.pointerDown(word, { pointerType: 'mouse', button: 0, clientX: 1100, clientY: 100 })
      fireEvent.pointerUp(word, { pointerType: 'mouse', clientX: 1100, clientY: 100 })
      expect(turn).not.toHaveBeenCalled()
      expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'two' }), 1100, 100, undefined, 'lookup')
    })
  })

  // Phone: swipe up/down turns pages like left/right (Anders, 12 Nov 2026).
  describe('vertical swipe on the phone page', () => {
    const swipe = (target: Element, from: [number, number], to: [number, number], pointerType = 'touch') => {
      fireEvent.pointerDown(target, { pointerType, button: 0, clientX: from[0], clientY: from[1] })
      fireEvent.pointerMove(target, { pointerType, clientX: (from[0] + to[0]) / 2, clientY: (from[1] + to[1]) / 2 })
      fireEvent.pointerUp(target, { pointerType, clientX: to[0], clientY: to[1] })
    }

    it('turns forward on a swipe up and back on a swipe down, through onPageTurn', () => {
      const select = vi.fn(), turn = vi.fn(), toggle = vi.fn()
      render(<LabPassage {...props()} verticalSwipeTurns onSelectRange={select} onPageTurn={turn} onToggleControls={toggle} />)
      expect(screen.getByTestId('lab-book').classList.contains('has-vertical-swipe')).toBe(true)
      const word = screen.getAllByTestId('lab-word')[1]
      swipe(word, [200, 400], [205, 300])
      expect(turn).toHaveBeenLastCalledWith(1)
      swipe(word, [200, 300], [196, 400])
      expect(turn).toHaveBeenLastCalledWith(-1)
      // In the margin, off any word, too.
      swipe(screen.getByTestId('lab-book'), [200, 400], [200, 320])
      expect(turn).toHaveBeenLastCalledWith(1)
      expect(turn).toHaveBeenCalledTimes(3)
      expect(select).not.toHaveBeenCalled()
      expect(toggle).not.toHaveBeenCalled()
    })

    it('leaves sideways, diagonal, short and mouse drags as they were', () => {
      const turn = vi.fn(), toggle = vi.fn()
      render(<LabPassage {...props()} verticalSwipeTurns onPageTurn={turn} onToggleControls={toggle} />)
      const surface = screen.getByTestId('lab-book')
      swipe(surface, [300, 400], [200, 410])
      expect(turn).toHaveBeenLastCalledWith(1)
      turn.mockClear()
      swipe(surface, [300, 400], [240, 330])
      swipe(surface, [200, 400], [200, 375])
      swipe(surface, [200, 400], [200, 300], 'mouse')
      expect(turn).not.toHaveBeenCalled()
    })

    it('is off without the flag, inside a scroller and on a desktop spread', () => {
      const turn = vi.fn()
      const { unmount } = render(<LabPassage {...props()} onPageTurn={turn} />)
      swipe(screen.getByTestId('lab-book'), [200, 400], [200, 300])
      unmount()
      const scroller = render(<LabPassage {...props()} verticalSwipeTurns touchScroll onPageTurn={turn} />)
      expect(screen.getByTestId('lab-book').classList.contains('has-vertical-swipe')).toBe(false)
      swipe(screen.getByTestId('lab-book'), [200, 400], [200, 300])
      scroller.unmount()
      render(<LabPassage {...props()} verticalSwipeTurns desktopSpread onPageTurn={turn} />)
      swipe(screen.getByTestId('lab-book'), [200, 400], [200, 300])
      expect(turn).not.toHaveBeenCalled()
    })

    it('never turns while a long press is selecting', () => {
      vi.useFakeTimers()
      try {
        const select = vi.fn(), turn = vi.fn()
        render(<LabPassage {...props()} verticalSwipeTurns onSelectRange={select} onPageTurn={turn} />)
        const word = screen.getAllByTestId('lab-word')[1]
        fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 200, clientY: 400 })
        act(() => vi.advanceTimersByTime(200))
        expect(word.classList.contains('is-selecting')).toBe(true)
        fireEvent.pointerMove(word, { pointerType: 'touch', clientX: 200, clientY: 300 })
        fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 200, clientY: 300 })
        expect(turn).not.toHaveBeenCalled()
        expect(select).toHaveBeenCalledOnce()
      } finally { vi.useRealTimers() }
    })
  })

  it('leaves short touch taps and secondary mouse buttons out of lookup', () => {
    const select = vi.fn()
    render(<LabPassage {...props()} onSelectRange={select} />)
    const word = screen.getAllByTestId('lab-word')[1]
    fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 10, clientY: 20 })
    fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 10, clientY: 20 })
    fireEvent.pointerDown(word, { pointerType: 'mouse', button: 2, clientX: 10, clientY: 20 })
    fireEvent.pointerUp(word, { pointerType: 'mouse', button: 2, clientX: 10, clientY: 20 })
    expect(select).not.toHaveBeenCalled()
  })
})


describe('tap to move while listening', () => {
  const text = ['one two three four']
  const props = () => passageProps(text, { paragraphIndex: 0, from: 0, to: 4 })
  it('moves the audio on a mouse click and never opens a lookup', () => {
    const select = vi.fn(), seek = vi.fn(), turn = vi.fn()
    render(<LabPassage {...props()} tapZones="all" onSelectRange={select} onSeekToWord={seek} onPageTurn={turn} />)
    vi.spyOn(screen.getByTestId('lab-book'), 'getBoundingClientRect')
      .mockReturnValue({ left: 0, right: 800, top: 0, bottom: 600, width: 800, height: 600, x: 0, y: 0, toJSON: () => ({}) } as DOMRect)
    const word = screen.getAllByTestId('lab-word')[2]
    fireEvent.pointerDown(word, { pointerType: 'mouse', button: 0, clientX: 400, clientY: 100 })
    fireEvent.pointerUp(word, { pointerType: 'mouse', clientX: 400, clientY: 100 })
    fireEvent.click(word, { clientX: 400, clientY: 100 })
    expect(seek).toHaveBeenCalledOnce()
    expect(seek).toHaveBeenCalledWith(0, 2)
    expect(select).not.toHaveBeenCalled()
    expect(turn).not.toHaveBeenCalled()
  })
  it('moves the audio on a short finger tap', () => {
    const select = vi.fn(), seek = vi.fn()
    render(<LabPassage {...props()} onSelectRange={select} onSeekToWord={seek} />)
    const word = screen.getAllByTestId('lab-word')[1]
    fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 10, clientY: 20 })
    fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 10, clientY: 20 })
    expect(seek).toHaveBeenCalledWith(0, 1)
    expect(select).not.toHaveBeenCalled()
  })
  it('keeps Define one long press away: a held finger selects the word instead of moving the audio', () => {
    vi.useFakeTimers()
    try {
      const select = vi.fn(), seek = vi.fn()
      render(<LabPassage {...props()} onSelectRange={select} onSeekToWord={seek} />)
      const word = screen.getAllByTestId('lab-word')[1]
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 10, clientY: 20 })
      act(() => vi.advanceTimersByTime(200))
      fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 10, clientY: 20 })
      expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'two' }), 10, 20, undefined)
      expect(seek).not.toHaveBeenCalled()
    } finally { vi.useRealTimers() }
  })
  it('still selects a mouse drag across words', () => {
    const select = vi.fn(), seek = vi.fn()
    render(<LabPassage {...props()} onSelectRange={select} onSeekToWord={seek} />)
    const words = screen.getAllByTestId('lab-word')
    words.forEach((word, i) => vi.spyOn(word, 'getBoundingClientRect').mockReturnValue({ left: i * 40, right: i * 40 + 30, top: 20, bottom: 40, width: 30, height: 20 } as DOMRect))
    fireEvent.pointerDown(words[0], { pointerType: 'mouse', button: 0, clientX: 5, clientY: 30 })
    fireEvent.pointerMove(screen.getByTestId('lab-book'), { pointerType: 'mouse', clientX: 85, clientY: 30 })
    fireEvent.pointerUp(screen.getByTestId('lab-book'), { pointerType: 'mouse', clientX: 85, clientY: 30 })
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'one two three' }), 85, 30, undefined)
    expect(seek).not.toHaveBeenCalled()
  })
  // A cold open's Compare edition lands after the first page (labSource compareLater), possibly mid-drag (#840 release, 16 Nov 2026).
  it('keeps a drag through the main text when Compare text arrives where there was none, and ends it when Compare text is replaced', () => {
    const select = vi.fn()
    const drag = (rerenderWith: string[], rerender: (ui: React.ReactElement) => void) => {
      const words = screen.getAllByTestId('lab-word')
      words.forEach((word, i) => vi.spyOn(word, 'getBoundingClientRect').mockReturnValue({ left: i * 40, right: i * 40 + 30, top: 20, bottom: 40, width: 30, height: 20 } as DOMRect))
      fireEvent.pointerDown(words[0], { pointerType: 'mouse', button: 0, clientX: 5, clientY: 30 })
      fireEvent.pointerMove(screen.getByTestId('lab-book'), { pointerType: 'mouse', clientX: 45, clientY: 30 })
      rerender(<LabPassage {...props()} compareParagraphs={rerenderWith} onSelectRange={select} />)
      fireEvent.pointerMove(screen.getByTestId('lab-book'), { pointerType: 'mouse', clientX: 85, clientY: 30 })
      fireEvent.pointerUp(screen.getByTestId('lab-book'), { pointerType: 'mouse', clientX: 85, clientY: 30 })
    }
    const { rerender } = render(<LabPassage {...props()} onSelectRange={select} />)
    const compare = ['uno dos tres cuatro']
    drag(compare, rerender)
    expect(select).toHaveBeenCalledOnce()
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'one two three' }), 85, 30, undefined)
    drag(['A different Compare edition'], rerender)
    expect(select).toHaveBeenCalledOnce()
  })
})

describe('touch selection owns the gesture', () => {
  it('blocks native selection/panning and never turns at a page edge', () => {
    vi.useFakeTimers()
    try {
      const select = vi.fn(), turn = vi.fn()
      render(<LabPassage {...passageProps(['one two three four'], { paragraphIndex: 0, from: 0, to: 4 })}
        onSelectRange={select} onPageTurn={turn} />)
      const word = screen.getAllByTestId('lab-word')[0]
      const surface = screen.getByTestId('lab-book')
      vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 390, top: 0, bottom: 700, width: 390, height: 700 } as DOMRect)
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 100, clientY: 200 })
      expect(fireEvent.touchStart(word, { touches: [{ clientX: 100, clientY: 200 }] })).toBe(false)
      expect(fireEvent(word, new Event('selectstart', { bubbles: true, cancelable: true }))).toBe(false)
      act(() => vi.advanceTimersByTime(170 + FRAME_MS))
      expect(word.classList.contains('is-selecting')).toBe(true)
      fireEvent.pointerMove(word, { pointerType: 'touch', clientX: 388, clientY: 200 })
      expect(fireEvent.touchMove(word, { touches: [{ clientX: 388, clientY: 200 }] })).toBe(false)
      act(() => vi.advanceTimersByTime(1000))
      fireEvent.pointerMove(word, { pointerType: 'touch', clientX: 2, clientY: 200 })
      fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 100, clientY: 400 })
      expect(select).toHaveBeenCalledOnce()
      expect(turn).not.toHaveBeenCalled()
      expect(fireEvent(word, new Event('selectstart', { bubbles: true, cancelable: true }))).toBe(true)
    } finally { vi.useRealTimers() }
  })

  // The Margin reader's text is a scroller (Surface Duo / iPad, 6 Nov 2026):
  // a finger on a word scrolls the book; only a long press selects.
  it('leaves a finger on a word to the browser scroll in a touch-scroll passage', () => {
    vi.useFakeTimers()
    try {
      const select = vi.fn()
      render(<LabPassage {...passageProps(['one two three four'], { paragraphIndex: 0, from: 0, to: 4 })} onSelectRange={select} touchScroll />)
      const word = screen.getAllByTestId('lab-word')[1]
      expect(screen.getByTestId('lab-book').classList.contains('is-touch-scroll')).toBe(true)
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 100, clientY: 200 })
      expect(fireEvent.touchStart(word, { touches: [{ clientX: 100, clientY: 200 }] })).toBe(true)
      // A rest longer than the page's 160 ms press is still not a selection here.
      act(() => vi.advanceTimersByTime(250))
      expect(word.classList.contains('is-selecting')).toBe(false)
      fireEvent.pointerMove(word, { pointerType: 'touch', clientX: 100, clientY: 140 })
      expect(fireEvent.touchMove(word, { touches: [{ clientX: 100, clientY: 140 }] })).toBe(true)
      act(() => vi.advanceTimersByTime(1000))
      expect(word.classList.contains('is-selecting')).toBe(false)
      fireEvent.pointerCancel(word, { pointerType: 'touch' })
      expect(select).not.toHaveBeenCalled()
    } finally { vi.useRealTimers() }
  })

  it('selects by long press in a touch-scroll passage and then owns the drag that extends it', () => {
    vi.useFakeTimers()
    try {
      const select = vi.fn()
      render(<LabPassage {...passageProps(['one two three four'], { paragraphIndex: 0, from: 0, to: 4 })} onSelectRange={select} touchScroll />)
      const word = screen.getAllByTestId('lab-word')[1]
      fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 100, clientY: 200 })
      expect(fireEvent.touchStart(word, { touches: [{ clientX: 100, clientY: 200 }] })).toBe(true)
      act(() => vi.advanceTimersByTime(430 + FRAME_MS))
      expect(word.classList.contains('is-selecting')).toBe(true)
      expect(fireEvent.touchMove(word, { touches: [{ clientX: 104, clientY: 200 }] })).toBe(false)
      fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 100, clientY: 200 })
      expect(select).toHaveBeenCalledWith(expect.objectContaining({ text: 'two' }), 100, 200, undefined)
    } finally { vi.useRealTimers() }
  })

  it('treats a quick vertical swipe on a word as neither a selection nor a page turn', () => {
    // The vertical Compare swap was removed (Anders, 2026-11-06).
    const turn = vi.fn(), select = vi.fn()
    render(<LabPassage {...passageProps(['one two'], { paragraphIndex: 0, from: 0, to: 2 })}
      onSelectRange={select} onPageTurn={turn} />)
    const word = screen.getAllByTestId('lab-word')[0]
    fireEvent.pointerDown(word, { pointerType: 'touch', clientX: 100, clientY: 200 })
    fireEvent.pointerMove(word, { pointerType: 'touch', clientX: 100, clientY: 310 })
    fireEvent.pointerUp(word, { pointerType: 'touch', clientX: 100, clientY: 310 })
    expect(turn).not.toHaveBeenCalled()
    expect(select).not.toHaveBeenCalled()
  })
})

it('extends across a page only after a deliberate edge hold, retaining the original anchor', () => {
 vi.useFakeTimers()
 try {
   const paragraphs = ['one two three four five six']
   const select = vi.fn(), turn = vi.fn()
   const base = passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 3 })
   const { rerender } = render(<LabPassage {...base} onSelectRange={select} onPageTurn={turn} />)
   const surface = screen.getByTestId('lab-book')
   vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 390, top: 0, bottom: 700, width: 390, height: 700 } as DOMRect)
   const first = screen.getAllByTestId('lab-word')[0]
   fireEvent.pointerDown(first, { pointerType: 'touch', clientX: 100, clientY: 200 })
   act(() => vi.advanceTimersByTime(170 + FRAME_MS))
   fireEvent.pointerMove(first, { pointerType: 'touch', clientX: 100, clientY: 695 })
   act(() => vi.advanceTimersByTime(LAB_EDGE_HOLD_MS - 1))
   expect(turn).not.toHaveBeenCalled()
   act(() => vi.advanceTimersByTime(1))
   expect(turn).toHaveBeenCalledWith(1)
   rerender(<LabPassage {...base} readingPage={{ paragraphIndex: 0, from: 3, to: 6 }} onSelectRange={select} onPageTurn={turn} />)
   act(() => vi.advanceTimersByTime(200))
   fireEvent.pointerUp(surface, { pointerType: 'touch', clientX: 100, clientY: 695 })
   expect(select.mock.calls[0][0].text).toBe('one two three four')
   act(() => vi.advanceTimersByTime(1000))
   expect(turn).toHaveBeenCalledTimes(1)
 } finally { vi.useRealTimers() }
})

it('never turns back a page when a selection starts on the first line and drags along it (Esther 10, 2026-10-07)', () => {
 vi.useFakeTimers()
 try {
   const paragraphs = ['one two three four five six seven eight nine']
   const select = vi.fn(), turn = vi.fn()
   render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 3, to: 9 })} onSelectRange={select} onPageTurn={turn} />)
   const surface = screen.getByTestId('lab-book')
   vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 390, top: 0, bottom: 700, width: 390, height: 700 } as DOMRect)
   const words = screen.getAllByTestId('lab-word')
   // The page's first word sits inside the top page-turn zone.
   fireEvent.pointerDown(words[0], { pointerType: 'touch', clientX: 60, clientY: 20 })
   act(() => vi.advanceTimersByTime(170 + FRAME_MS))
   expect(words[0].classList.contains('is-selecting')).toBe(true)
   for (const x of [70, 80, 90, 100, 140]) fireEvent.pointerMove(words[1], { pointerType: 'touch', clientX: x, clientY: 21 })
   act(() => vi.advanceTimersByTime(LAB_EDGE_HOLD_MS * 4))
   expect(turn).not.toHaveBeenCalled()
   fireEvent.pointerUp(words[1], { pointerType: 'touch', clientX: 140, clientY: 21 })
   expect(turn).not.toHaveBeenCalled()
   expect(select).toHaveBeenCalledOnce()
   expect(select.mock.calls[0][0].text).toBe('four five')
   // A later selection that leaves the zone and comes back still reaches the previous page.
   fireEvent.pointerDown(words[0], { pointerType: 'touch', clientX: 60, clientY: 20 })
   act(() => vi.advanceTimersByTime(170 + FRAME_MS))
   fireEvent.pointerMove(words[1], { pointerType: 'touch', clientX: 100, clientY: 300 })
   fireEvent.pointerMove(words[1], { pointerType: 'touch', clientX: 100, clientY: 10 })
   act(() => vi.advanceTimersByTime(LAB_EDGE_HOLD_MS))
   expect(turn).toHaveBeenCalledWith(-1)
 } finally { vi.useRealTimers() }
})

it('does not swipe or edge-tap a page while a native selection is open inside the page', () => {
  const turn = vi.fn()
  render(<LabPassage {...passageProps(['one two three four'], { paragraphIndex: 0, from: 0, to: 4 })} onSelectRange={vi.fn()} onPageTurn={turn} tapZones="touch" />)
  const surface = screen.getByTestId('lab-book')
  vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 390, top: 0, bottom: 700, width: 390, height: 700 } as DOMRect)
  const range = document.createRange()
  range.selectNodeContents(screen.getAllByTestId('lab-word')[1])
  window.getSelection()!.removeAllRanges()
  window.getSelection()!.addRange(range)
  try {
    fireEvent.pointerDown(surface, { pointerType: 'touch', clientX: 300, clientY: 400 })
    fireEvent.pointerUp(surface, { pointerType: 'touch', clientX: 380, clientY: 402 })
    fireEvent.pointerDown(surface, { pointerType: 'touch', clientX: 10, clientY: 400 })
    fireEvent.pointerUp(surface, { pointerType: 'touch', clientX: 10, clientY: 400 })
    expect(turn).not.toHaveBeenCalled()
    window.getSelection()!.removeAllRanges()
    fireEvent.pointerDown(surface, { pointerType: 'touch', clientX: 300, clientY: 400 })
    fireEvent.pointerUp(surface, { pointerType: 'touch', clientX: 380, clientY: 402 })
    expect(turn).toHaveBeenCalledWith(-1)
  } finally { window.getSelection()!.removeAllRanges() }
})

it('paints the verse number\'s word under the fragment highlight so the band across a verse is one rectangle', () => {
  const css = readFileSync(resolve(__dirname, 'lab.css'), 'utf8')
  // The unit is an inline run, not its own box: each word paints on the line's box.
  expect(css).toMatch(/\.lab-verse-unit \{\s*display: inline;/)
  expect(css).not.toContain('.lab-verse-unit:has(')
  // ::highlight paints only the small raised figure; the span behind it keeps the colour.
  for (const colour of ['warm', 'rose', 'sage', 'sky', 'lavender']) {
    expect(css).toContain(`.lab-hearing-word.is-hl-${colour}:has(> .lab-verse-mark) { background: var(--highlight-`)
  }
  expect(css).toContain('.lab-hearing-word.is-selecting:has(> .lab-verse-mark)')
  // No unpainted margin before the number; the space before it carries the room.
  expect(css).toMatch(/\.lab-verse-mark \{[^}]*margin-left: 0;/)
  expect(css).not.toMatch(/\.lab-highlight-gap:has\(\+ \.lab-verse-unit\)\s*\{[^}]*letter-spacing:/)
})

it('turns one page per visit to the edge: a finger that stays put never turns a second', () => {
 vi.useFakeTimers()
 try {
   const paragraphs = ['one two three four five six seven eight nine']
   const select = vi.fn(), turn = vi.fn()
   const base = passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 3 })
   const { rerender } = render(<LabPassage {...base} onSelectRange={select} onPageTurn={turn} />)
   const surface = screen.getByTestId('lab-book')
   vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({ left: 0, right: 390, top: 0, bottom: 700, width: 390, height: 700 } as DOMRect)
   const first = screen.getAllByTestId('lab-word')[0]
   fireEvent.pointerDown(first, { pointerType: 'touch', clientX: 100, clientY: 200 })
   act(() => vi.advanceTimersByTime(170 + FRAME_MS))
   fireEvent.pointerMove(first, { pointerType: 'touch', clientX: 100, clientY: 700 - LAB_EDGE_ZONE_PX + 1 })
   act(() => vi.advanceTimersByTime(LAB_EDGE_HOLD_MS))
   expect(turn).toHaveBeenCalledTimes(1)
   rerender(<LabPassage {...base} readingPage={{ paragraphIndex: 0, from: 3, to: 6 }} onSelectRange={select} onPageTurn={turn} />)
   // Jitter inside the zone and a long rest: still one turn.
   act(() => vi.advanceTimersByTime(200))
   fireEvent.pointerMove(first, { pointerType: 'touch', clientX: 102, clientY: 696 })
   act(() => vi.advanceTimersByTime(3000))
   fireEvent.pointerMove(first, { pointerType: 'touch', clientX: 101, clientY: 698 })
   act(() => vi.advanceTimersByTime(3000))
   expect(turn).toHaveBeenCalledTimes(1)
   // Leaving the zone re-arms it; coming back turns the next page after the same hold.
   fireEvent.pointerMove(first, { pointerType: 'touch', clientX: 100, clientY: 400 })
   fireEvent.pointerMove(first, { pointerType: 'touch', clientX: 100, clientY: 695 })
   act(() => vi.advanceTimersByTime(LAB_EDGE_HOLD_MS))
   expect(turn).toHaveBeenCalledTimes(2)
 } finally { vi.useRealTimers() }
})

it('reports the range under the finger while selecting, and null when the selection ends', () => {
 vi.useFakeTimers()
 try {
   const paragraphs = ['one two three four five six']
   const selecting = vi.fn()
   render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 6 })} onSelectRange={vi.fn()} onSelectingChange={selecting} />)
   const words = screen.getAllByTestId('lab-word')
   expect(selecting).toHaveBeenLastCalledWith(null)
   fireEvent.pointerDown(words[1], { pointerType: 'touch', clientX: 100, clientY: 200 })
   act(() => vi.advanceTimersByTime(170 + FRAME_MS))
   expect(selecting.mock.calls.at(-1)?.[0]?.text).toBe('two')
   fireEvent.pointerMove(words[3], { pointerType: 'touch', clientX: 200, clientY: 200 })
   expect(selecting.mock.calls.at(-1)?.[0]?.text).toBe('two three four')
   fireEvent.pointerUp(words[3], { pointerType: 'touch', clientX: 200, clientY: 200 })
   expect(selecting).toHaveBeenLastCalledWith(null)
 } finally { vi.useRealTimers() }
})

it('keeps just the last audio word marked when paused in reading mode', () => {
 const paragraphs = ['one two three']
 const { container } = render(<LabPassage {...passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 3 })}
   playing={false} inlineHearingPaint follow={{ kind: 'word', paragraphIndex: 0, wordIndex: 1 }} />)
 expect(container.querySelector('.is-current')?.textContent).toBe('two')
 expect(container.querySelectorAll('.is-spoken,.is-upcoming')).toHaveLength(0)
})

it.each(['mouse', 'touch'])('catches a short last word beside a wrapped word with %s selection', pointerType => {
  vi.useFakeTimers()
  try {
    const select = vi.fn()
    render(<LabPassage {...passageProps(['splitword final following'], { paragraphIndex: 0, from: 0, to: 3 })} onSelectRange={select} />)
    const surface = screen.getByTestId('lab-book')
    const words = screen.getAllByTestId('lab-word')
    const rect = (left: number, top: number, width: number, height = 20) => ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue(rect(0, 0, 390, 700))
    vi.spyOn(words[0], 'getBoundingClientRect').mockReturnValue(rect(0, 100, 300, 60))
    vi.spyOn(words[0], 'getClientRects').mockReturnValue([rect(100,100,200),rect(0,140,50)] as unknown as DOMRectList)
    vi.spyOn(words[1], 'getClientRects').mockReturnValue([rect(60,140,40)] as unknown as DOMRectList)
    vi.spyOn(words[2], 'getClientRects').mockReturnValue([rect(0,180,100)] as unknown as DOMRectList)
    fireEvent.pointerDown(words[0], { pointerType, clientX: 150, clientY: 110 })
    act(() => vi.advanceTimersByTime(170 + FRAME_MS))
    fireEvent.pointerMove(surface, { pointerType, clientX: 110, clientY: 150 })
    fireEvent.pointerUp(surface, { pointerType, clientX: 110, clientY: 150 })
    expect(select.mock.calls[0][0].text).toBe('splitword final')
  } finally { vi.useRealTimers() }
})

it('paints a hyphenated tail while waiting at the page edge without duplicating word ownership', () => {
  vi.useFakeTimers()
  try {
    const select = vi.fn(), turn = vi.fn()
    const page = { paragraphIndex: 0, from: 0, to: 2, segments: [{ paragraphIndex: 0, from: 0, to: 2, tailFragment: 2 }] }
    render(<LabPassage {...passageProps(['they shall become one'], page)} onSelectRange={select} onPageTurn={turn} />)
    const surface = screen.getByTestId('lab-book')
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 390, bottom: 700, width: 390, height: 700 } as DOMRect)
    const first = screen.getAllByTestId('lab-word')[0], fragment = screen.getByTestId('lab-word-fragment')
    fireEvent.pointerDown(first, { pointerType: 'touch', clientX: 100, clientY: 200 })
    act(() => vi.advanceTimersByTime(170 + FRAME_MS))
    fireEvent.pointerMove(fragment, { pointerType: 'touch', clientX: 100, clientY: 695 })
    act(() => vi.advanceTimersByTime(LAB_EDGE_HOLD_MS - 1))
    expect(fragment.classList.contains('is-selecting')).toBe(true)
    expect(fragment.hasAttribute('data-word-index')).toBe(false)
    expect(fragment.getAttribute('aria-hidden')).toBe('true')
    expect(turn).not.toHaveBeenCalled()
    fireEvent.pointerUp(fragment, { pointerType: 'touch', clientX: 100, clientY: 695 })
    expect(select.mock.calls[0][0].text).toBe('they shall become')
  } finally { vi.useRealTimers() }
})

it('clicks the mark that paints an overlapping word or separator, preserving its identity', () => {
  const select = vi.fn()
  const marks = [
    { id:'older', chapterNumber:1, paragraphIndex:0, fromWord:0, endParagraphIndex:0, toWord:4, color:'gold' as const },
    { id:'newer', chapterNumber:1, paragraphIndex:0, fromWord:1, endParagraphIndex:0, toWord:3, color:'sky' as const },
  ]
  const {container}=render(<LabPassage chapterTitle="Test" paragraphs={['one two three four']} compareParagraphs={[]} compare={false} mode="reading" follow={{kind:'none'}} followParagraphs={[]} markedIndexes={new Set()} chapterNumber={1} highlights={marks} readingPage={{paragraphIndex:0,from:0,to:4}} onSelectRange={select} />)
  const word=screen.getAllByTestId('lab-word')[2]
  expect(word.getAttribute('data-highlight-id')).toBe('newer')
  fireEvent.pointerDown(word,{pointerId:1,pointerType:'mouse',button:0,clientX:100,clientY:100})
  fireEvent.pointerUp(word,{pointerId:1,pointerType:'mouse',clientX:100,clientY:100})
  expect(select).toHaveBeenLastCalledWith(expect.objectContaining({text:'three'}),100,100,undefined,'lookup','newer')
  const gap=container.querySelector('.lab-highlight-gap[data-highlight-id="newer"]')!
  expect(gap).toBeTruthy()
  vi.spyOn(word,'getClientRects').mockReturnValue([{left:90,right:110,top:90,bottom:110,width:20,height:20}] as unknown as DOMRectList)
  fireEvent.pointerDown(gap,{pointerId:2,pointerType:'mouse',button:0,clientX:100,clientY:100})
  fireEvent.pointerUp(gap,{pointerId:2,pointerType:'mouse',clientX:100,clientY:100})
  expect(select).toHaveBeenLastCalledWith(expect.anything(),100,100,undefined,'lookup','newer')
})

describe('selectable next-chapter opening', () => {
  it('looks up and highlights opening words without invoking the outgoing chapter selection', () => {
    const current = vi.fn(), upcoming = vi.fn()
    render(<LabPassage {...passageProps(['old text'], {paragraphIndex:0,from:0,to:2})}
      chapterNumber={7} desktopSpread onSelectRange={current}
      nextChapterOpening={{title:'Chapter 8',chapterNumber:8,paragraphs:['next opening words'],
        page:{paragraphIndex:0,from:0,to:3},onSelectRange:upcoming,
        highlights:[{id:'next',chapterNumber:8,paragraphIndex:0,endParagraphIndex:0,fromWord:1,toWord:3,color:'sage'}]}} />)
    const words=screen.getAllByTestId('lab-opening-word')
    expect(words[1].className).toContain('is-hl-sage')
    expect(screen.getAllByTestId('lab-word').every(w=>!w.className.includes('is-hl-sage'))).toBe(true)
    fireEvent.pointerDown(words[0],{pointerType:'mouse',button:0,clientX:20,clientY:20})
    fireEvent.pointerUp(words[0],{pointerType:'mouse',clientX:20,clientY:20})
    expect(upcoming).toHaveBeenCalledWith(expect.objectContaining({text:'next',fromWord:0,toWord:1}),20,20,undefined,'lookup')
    expect(current).not.toHaveBeenCalled()
  })
  it('drags only within the opening and builds its source text', () => {
    const upcoming=vi.fn(),current=vi.fn()
    render(<LabPassage {...passageProps(['old text'],{paragraphIndex:0,from:0,to:2})}
      chapterNumber={7} desktopSpread onSelectRange={current}
      nextChapterOpening={{title:'Chapter 8',chapterNumber:8,paragraphs:['next opening words'],
        page:{paragraphIndex:0,from:0,to:3},onSelectRange:upcoming}} />)
    const words=screen.getAllByTestId('lab-opening-word')
    fireEvent.pointerDown(words[0],{pointerType:'mouse',button:0,clientX:20,clientY:20})
    fireEvent.pointerMove(words[2],{pointerType:'mouse',clientX:150,clientY:20})
    fireEvent.pointerUp(words[2],{pointerType:'mouse',clientX:150,clientY:20})
    expect(upcoming).toHaveBeenCalledWith(expect.objectContaining({text:'next opening words',fromWord:0,toWord:3}),150,20,undefined)
    expect(current).not.toHaveBeenCalled()
  })
})

it('keeps the outgoing leaf left and incoming narrated opening right', () => {
  const oldParagraphs = ['The previous chapter ends here.']
  const paragraphs = ['The new chapter opens here and continues.']
  const page = { paragraphIndex: 0, from: 0, to: 5 }
  const { container, rerender } = render(<LabPassage {...passageProps(paragraphs, page)}
    chapterTitle="New chapter" chapterNumber={2} desktopSpread inlineHearingPaint playing
    follow={{kind:'word', paragraphIndex:0,wordIndex:1}}
    previousChapterEnding={{title:'Old chapter',chapterNumber:1,paragraphs:oldParagraphs,page,chapterEnd:<button>Old recap</button>}}
  />)
  const columns = container.querySelectorAll('.lab-book-columns > .lab-book-col')
  expect(columns[0].textContent).toContain('The previous chapter ends here.')
  expect(columns[0].querySelector('[data-testid="lab-word"]')).toBeNull()
  expect(columns[1].textContent).toContain('New chapter')
  expect(columns[1].querySelector('.is-current')?.textContent).toBe('new')
  expect(columns[1].textContent).not.toContain('continues')
  rerender(<LabPassage {...passageProps(paragraphs, {paragraphIndex:0,from:5,to:8})} chapterTitle="New chapter" desktopSpread />)
  expect(container.querySelector('.lab-book-col')?.textContent).toContain('and continues.')
  expect(screen.queryByText('Old recap')).toBeNull()
})

it('colours a page-edge word fragment using its source narration position', () => {
  const page = { paragraphIndex: 0, from: 0, to: 2, segments: [{paragraphIndex:0,from:0,to:2,tailFragment:2}] }
  render(<LabPassage {...passageProps(['they shall become one'], page)}
    playing inlineHearingPaint follow={{kind:'word',paragraphIndex:0,wordIndex:0}} />)
  const fragment = screen.getByTestId('lab-word-fragment')
  expect(fragment.classList.contains('is-upcoming')).toBe(true)
  expect(fragment.hasAttribute('data-word-index')).toBe(false)
})

it('keeps the first half of a word split over the page in a text drawn line by line', () => {
  // Hamlet and Moby-Dick chapter 40 lost it: the fragment stands past the last line's end (UX check, 25 Dec 2026).
  const page = { paragraphIndex: 0, from: 0, to: 4, segments: [{paragraphIndex:0,from:0,to:4,tailFragment:2}] }
  const speech = 'HAMLET. To be, or becoming the question'
  registerShakespeareSpeakers([speech])
  render(<LabPassage {...passageProps([speech], page)} />)
  expect(document.querySelector('.lab-speech-run, .lab-verse-line')).toBeTruthy()
  expect(screen.getByTestId('lab-word-fragment').textContent).toContain('be')
})

it('uses the outside desktop edges for extending selection, not the gutter or last line', () => {
 vi.useFakeTimers()
 try {
  const paragraphs = ['one two three four five six seven eight nine']
  const select = vi.fn(), turn = vi.fn()
  const base = passageProps(paragraphs, { paragraphIndex: 0, from: 0, to: 3 })
  render(<LabPassage {...base} desktopSpread nextReadingPage={{ paragraphIndex: 0, from: 3, to: 6 }} onSelectRange={select} onPageTurn={turn}/>)
  const surface = screen.getByTestId('lab-book')
  vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue({left:0,right:1200,top:0,bottom:700,width:1200,height:700} as DOMRect)
  const first = screen.getAllByTestId('lab-word')[0]
  fireEvent.pointerDown(first,{pointerType:'mouse',clientX:200,clientY:300})
  fireEvent.pointerMove(first,{pointerType:'mouse',clientX:590,clientY:695})
  act(()=>vi.advanceTimersByTime(LAB_EDGE_HOLD_MS+1))
  expect(turn).not.toHaveBeenCalled()
  fireEvent.pointerMove(first,{pointerType:'mouse',clientX:1195,clientY:350})
  act(()=>vi.advanceTimersByTime(LAB_EDGE_HOLD_MS))
  expect(turn).toHaveBeenCalledWith(1)
 } finally {vi.useRealTimers()}
})

it('recognizes committed colours in Compare and a next chapter opening, retaining selection source markers', () => {
  const range = { paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 2, text: 'One two' }
  const highlight = { ...range, id: 'applied', chapterNumber: 1, color: 'rose' as const }
  const common = passageProps(['One two three'], { paragraphIndex: 0, from: 0, to: 3 })
  const { container, rerender } = render(<LabPassage {...common} chapterNumber={1} compare compareParagraphs={['One two three']} compareHighlights={[highlight]} selectingRange={range} selectingComparison />)
  expect(container.querySelector('.lab-passage.has-applied-selection')).toBeTruthy()
  expect(container.querySelector('.lab-book-col-compare .is-selecting.is-hl-rose')).toBeTruthy()
  rerender(<LabPassage {...common} openingOnly chapterNumber={1} highlights={[highlight]} selectingRange={range} />)
  expect(container.querySelector('.lab-opening-passage.has-applied-selection')).toBeTruthy()
  expect(container.querySelector('.lab-opening-passage .is-selecting.is-hl-rose')).toBeTruthy()
})

describe('book scroll: a chapter changing role keeps its page (stableWords)', () => {
  const text = ['First paragraph of the chapter here.', 'A second paragraph follows it.', 'And a third one to close.']
  const page = (): ChapterHearingPage => ({ paragraphIndex: 0, from: 0, to: 6, segments: text.map((paragraph, paragraphIndex) => ({ paragraphIndex, from: 0, to: tokenizeHearingWords(paragraph).length })) })
  const readingPage = page()
  const base = { ...passageProps(text, readingPage), chapterNumber: 4, stableWords: true }
  const words = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-word-index]')]

  it('keeps every word node when the chapter becomes the reader\'s own, and only its words\' test ids change', () => {
    const { container, rerender } = render(<LabPassage {...base} inertWords chapterEnd={<p>end</p>} />)
    const before = words(container)
    expect(before.every(word => word.dataset.testid === 'lab-opening-word')).toBe(true)
    expect(container.querySelector('[data-testid="lab-book"]')).toBeNull()
    expect(container.querySelector('#lab-p-0')).toBeNull()
    rerender(<LabPassage {...base} chapterEnd={<p>end</p>} onSelectRange={() => {}} />)
    const after = words(container)
    expect(after).toHaveLength(before.length)
    expect(after.every((word, index) => word === before[index])).toBe(true)
    expect(after.every(word => word.dataset.testid === 'lab-word')).toBe(true)
    expect(container.querySelector('[data-testid="lab-book"]')).not.toBeNull()
    expect(container.querySelector('#lab-p-1')).not.toBeNull()
    // And back: a neighbour again, the same nodes, inert.
    rerender(<LabPassage {...base} inertWords chapterEnd={<p>end</p>} />)
    expect(words(container).every((word, index) => word === before[index] && word.dataset.testid === 'lab-opening-word')).toBe(true)
  })

  it('paints a mark, the selection and footnotes on the lines they touch, as without stable words', () => {
    const mark = { id: 'm1', chapterNumber: 4, paragraphIndex: 1, fromWord: 1, endParagraphIndex: 1, toWord: 3, color: 'rose' as const }
    const footnotes = [{ id: 'f1', number: 1, paragraphIndex: 2, wordIndex: 1, text: 'A note.' }]
    const both = (props: Record<string, unknown>) => {
      const stable = render(<LabPassage {...base} {...props} />)
      const html = stable.container.innerHTML
      stable.unmount()
      const plain = render(<LabPassage {...base} stableWords={false} {...props} />)
      const expected = plain.container.innerHTML
      plain.unmount()
      return [html, expected]
    }
    for (const props of [
      { highlights: [mark] },
      { selectingRange: { paragraphIndex: 0, fromWord: 1, endParagraphIndex: 1, toWord: 2, text: 'x' } },
      { footnotes, onFootnote: () => {} },
      { inertWords: true, footnotes, highlights: [mark] },
    ]) {
      const [html, expected] = both(props)
      expect(html).toBe(expected)
    }
    // A mark added to a chapter already painted reaches its words.
    const { container, rerender } = render(<LabPassage {...base} />)
    const nodes = words(container)
    rerender(<LabPassage {...base} highlights={[mark]} />)
    expect(words(container).filter(word => word.className.includes('is-hl-rose')).map(word => `${word.dataset.paragraphIndex}:${word.dataset.wordIndex}`)).toEqual(['1:1', '1:2'])
    expect(words(container).every((word, index) => word === nodes[index])).toBe(true)
    rerender(<LabPassage {...base} highlights={[]} footnotes={footnotes} />)
    expect(container.querySelectorAll('.is-hl-rose')).toHaveLength(0)
    expect(container.querySelectorAll('[data-testid="lab-footnote-mark"]')).toHaveLength(1)
  })
})
