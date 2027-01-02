import { book3dOn, book3dUp, onFlatPage } from './book3dSeam'
import {buildChapterSelection,type SelectionChapter,type ChapterSelectionPart} from './labChapterSelection'
import { transcriptTurns, transcriptWordClass } from './labTranscript'
import { lineSlice, poetryLineKind, proseRuns, sliceJoinsPrevious, sliceRunContinues } from './labPoetry'
import { LAB_CONTINUED_TAIL_MAX_GAP_EM, continuedTailJustifiedGap, labBareWords, labFragmentClass, labWordSpacing, measuredTailGapEm, type LabTailRect } from './labMeasureParagraph'
import { paragraphKindClass, wordLink } from './labParagraphStyle'
import { hyphenPlanClass, plannedBreak } from './labHyphenPlan'
import { figureFor, figureLabel, isFigureToken, type LabFigure } from './labFigures'
import { LabFigureView } from './LabFigure'
import { LabChapterHeading } from './LabChapterHeading'
import { useNewReaderSeam } from './newReaderSeam'
import { newReaderMarking } from './newReaderMarkingSeam'
import { isNoteMark, markSignature, wordAttributes } from './newReaderInks'
import { paintsTextRanges, useTextRangeHighlights } from './useTextRangeHighlights'
import { comparisonSegment } from './LabDesktopPaginator'
import { buildVerseAlignment, needsVerseAlignment, verseGroups } from './labVerseAlignment'
import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { LAB_COPY } from './labCopy'
import { swallowClick } from './swallowClick'
import type { PlacedFootnote } from './labFootnotes'
import {
  buildHighlightRange,
  highlightAt,
  highlightColorAt,
  labHighlightGapCssClass,
  labHighlightCssClass,
  wordInHighlightRange,
  type LabHighlight,
  type LabHighlightRange,
  type LabWordPlace,
} from './labHighlights'
import { hearingFollowPaintActive, hearingReadingPageLines, hearingStageLines, isChapterFirstHearingPage, isChapterFirstReadingPage, isBareVerseMarker, isLabVerseMarker, labBareVerseMarkers, labVerseMarkerDisplay, readingPageLines, tokenizeHearingWords } from './labHearing'
import type { ChapterHearingPage } from './labHearing'
import { followGranularity, followWordRole, type FollowParagraph, type FollowTarget } from './labFollow'
import { presentationLineRanges, isVerseSet, verseLineStarts, verseSpeakerEnd, isInternalVerseBreak } from './labVerseLines'
import { verseWordText } from './labVerseWord'
import { labLongPressCancelledByMove, labLongPressMs, labPressFramesToWait, labNativeSelectionBlocksTurn, labPassageBlocksNativeTouch, labSelectionEdgeArmedAt, labSelectionEdgeDirection, labSwipeTurnDirection, labTapPageDirection, labTapTurnAllowed, labTextEntryFocused, type LabPageTurnDirection, type LabTapTurnZones } from './labChrome'

/** How long a clicked word waits for a second click in the 3D book before it is looked up. */
const WORD_WAIT_MS = 50
/** How long a press that is due waits for frames that do not come (the browser holding them back). */
const LAB_PRESS_FRAME_WAIT_MS = 50

/** Drag-to-select page turns: the strip at the top and bottom of the page
 *  that turns it, and how long the finger rests there first. 24px / 700ms
 *  was hard to reach on a full-width line (2026-09-19 phone QA). */
export const LAB_EDGE_ZONE_PX = 32
export const LAB_EDGE_HOLD_MS = 450

export type LabPassageMode = 'reading' | 'hearing'

interface LabPassageProps {
  /** Selection surface embedded in the next chapter's right-hand opening. */
  selectionChapters?: SelectionChapter[]
  onCrossChapterSelect?: (parts: ChapterSelectionPart[], x: number, y: number) => void
  onCrossChapterSelecting?: (parts: ChapterSelectionPart[] | null) => void
  openingOnly?: boolean
  /**
   * Book scroll: a chapter painted beside the reader's own. The page is the reader's own page in every node (so the
   * chapter keeps its DOM when it becomes the reader's, BookScrollReader), but its words are inert
   * "lab-opening-word"s, its heading and stage carry no test ids, its paragraphs no ids, and it shows no footnotes.
   */
  inertWords?: boolean
  /** An inert page drawn for its picture (the phone's fold): its heading is the painted one, not a measuring copy. */
  pictured?: boolean
  /**
   * Book scroll: each line's words re-render only when something they show changes (a mark, the selection, the
   * spoken word, a footnote), and a change of role (`inertWords`) only rewrites the words' test ids. A whole long
   * chapter otherwise re-renders on every reader render, and twice at each chapter line.
   */
  stableWords?: boolean
  pendingLayout?: boolean
  chapterEnd?: ReactNode
  onPreviewChapter?: () => void
  chapterActionsBusy?: boolean
  desktopSpread?: boolean
  nextReadingPage?: ChapterHearingPage
  /**
   * Desktop spread whose chapter ends on the left leaf: the next chapter's
   * first leaf, shown on the right instead of a blank page. Its independent
   * selection surface keeps word coordinates scoped to the next chapter.
   */
  nextChapterOpening?: { title: string; chapterNumber?: number; paragraphs: string[]; page: ChapterHearingPage; onPrimer?: () => void; highlights?: LabHighlight[]; selectingRange?: LabHighlightRange | null; onSelectRange?: LabPassageProps['onSelectRange'] }
  /** Outgoing left leaf retained while narration enters the already visible right opening. */
  previousChapterEnding?: NonNullable<LabPassageProps['nextChapterOpening']> & { chapterEnd?: ReactNode }
  alignCompare?: boolean
  chapterTitle: string
  paragraphs: string[]
  compareParagraphs: string[]
  compare: boolean
  mode: LabPassageMode
  follow: FollowTarget
  followParagraphs: FollowParagraph[]
  clips?: Array<{ duration?: number }>
  playing?: boolean
  clipIndex?: number
  currentTime?: number
  speed?: number
  onTogglePlay?: () => void
  onSeek?: (deltaSeconds: number) => void
  onCycleSpeed?: () => void
  hideTransport?: boolean
  markedIndexes: Set<number>
  onMark?: (index: number) => void
  focusParagraph?: number | null
  /** The paragraph a voice conversation is about: tinted on the page. */
  discussedParagraph?: number | null
  dimmed?: boolean
  peek?: boolean
  readingPage?: ChapterHearingPage
  chapterPages?: ChapterHearingPage[]
  keyboardSelection?: boolean
  /** The passage sits in a native scroller (the Margin reader): a finger drag
   *  scrolls the text and a long press selects, as the paginated phone page does. */
  touchScroll?: boolean
  /** Whether a chapter-end card running past the page is tracked. Off where the text is one long scroll (book
   *  scroll): there nothing clips the end, and the flip re-rendered every word of the chapter after it mounted. */
  measureEndOverflow?: boolean
  compareHighlights?: LabHighlight[]
  selectingComparison?: boolean
  highlights?: LabHighlight[]
  chapterNumber?: number
  selectingRange?: LabHighlightRange | null
  onSelectRange?: (range: LabHighlightRange, clientX: number, clientY: number, side?: 'compare', intent?: 'lookup' | 'word', highlightId?: string) => void
  browseWhileListening?: boolean
  inlineHearingPaint?: boolean
  onSeekToWord?: (paragraphIndex: number, wordIndex: number) => void
  pageTurn?: { direction: 'next' | 'previous'; nonce: number } | null
  onPageTurn?: (direction: LabPageTurnDirection) => void
  onSelectionPageTurn?: (direction: LabPageTurnDirection) => void
  /**
   * Desktop spread: turns the spread for a selection that is being carried on to the next or previous spread, also
   * while its bar is open (a held drag at the edge, Shift+Arrow past the spread's last or first word). Anders, 16 Dec
   * 2026: "I can't highlight across a page in two page spread".
   */
  onSelectionExtendTurn?: (direction: LabPageTurnDirection) => void
  /** The range under the finger while a selection is being made, null when it ends. */
  onSelectingChange?: (range: LabHighlightRange | null) => void
  /**
   * Which pointers may turn the page by tapping the outer thirds. Set by the
   * pointer, never by the window width: 'none' where a mouse has visible
   * previous/next buttons instead, 'touch' on a machine that has both.
   */
  tapZones?: LabTapTurnZones
  /**
   * A neighbouring chapter's text drawn inside a desktop spread (the next
   * chapter's opening, or the previous chapter's ending) has `tapZones` 'none',
   * so a mouse click on its words defines them. A finger tap there still turns
   * the page by the spread's zones: these are the spread's zones and surface.
   * Without them a tap on that text did nothing on an iPad (24 Nov 2026).
   */
  spreadTapZones?: LabTapTurnZones
  spreadTapSurfaceRef?: { readonly current: HTMLElement | null }
  /**
   * The paginated phone page also turns on a vertical swipe: up is the next
   * page, down the previous one, through the same `onPageTurn` as a sideways
   * swipe. Never on a passage inside a scroller (`touchScroll`).
   */
  verticalSwipeTurns?: boolean
  onToggleControls?: () => void
  /**
   * Identity of the reader typography (font, size, alignment, spacing,
   * margins). Those arrive as root CSS variables rather than props; the
   * continued-tail measurement re-runs when this key changes.
   */
  layoutKey?: string
  /**
   * The chapter's author footnotes on these paragraphs. Each paints a marker
   * after its word: zero-width and outside every word span, so pagination,
   * word indexes, selection and narration are exactly as without it.
   */
  footnotes?: PlacedFootnote[]
  onFootnote?: (note: PlacedFootnote, marker: HTMLElement) => void
  /** A figure on the page was tapped: open its card. */
  onOpenFigure?: (figure: LabFigure) => void
  /**
   * The page was laid out with planned hyphens (labHyphenPlan: the phone's
   * paginator) and must paint them, on every paint of it. Desktop leaves keep
   * the browser's dictionary hyphenation.
   */
  plannedHyphens?: boolean
}

/**
 * A verse number in the line. With the new reader's switch on (newReaderSeam.ts) it is named for the new reader's
 * checks and verse 1 is not printed after the initial (NEW-BEHAVIOUR.md N-57); with it off, today's mark unchanged.
 */
function LabVerseMark({ text }: { text: string }) {
  const newReader = useNewReaderSeam()
  const shown = labVerseMarkerDisplay(text)
  if (!newReader) return <span className="lab-verse-mark">{shown}</span>
  return <span className={`lab-verse-mark${shown === '1' ? ' nr-verse-first' : ''}`}
    data-testid={shown === '1' ? undefined : 'nr-verse-number'} data-verse={shown}>{shown}</span>
}

/**
 * The new reader: the chapter's first word after verse 1's number (the Bible), whose first letter the drawn initial
 * stands for. Its leading quotation marks and the letter are wrapped (`nr-first-letter`) for CSS to hide: behind the
 * hidden verse number the paragraph's ::first-letter finds no letter, so "A" + "A Psalm of David." was drawn
 * (read-through bug 5). Kept in the text for selection, narration and marks.
 */
function nrVerseOneInitialWord(paragraph: string | undefined, paragraphIndex: number, wordIndex: number): boolean {
  if (paragraphIndex !== 0 || wordIndex !== 1 || !paragraph) return false
  const first = paragraph.trimStart().split(/\s/, 1)[0] ?? ''
  return isLabVerseMarker(first) && labVerseMarkerDisplay(first) === '1'
}

/**
 * The new reader draws a word without the World English Bible's superscription brackets ("<<A Psalm by David.>>"),
 * which the edition's text keeps as plain characters (read-through bug 10). Display only: the word, its index and the
 * text narrated and quoted are unchanged.
 */
export function nrPlainWord(text: string): string {
  if (!text.includes('<<') && !text.includes('>>')) return text
  const plain = text.replace(/^([“‘"'(]*)<<+/, '$1').replace(/>>+([”’"')\].,;:!?]*)$/, '$1')
  return plain || text
}

function renderWordText(text: string, emphasis = false, paragraph?: string, wordIndex = -1, hyphenAt?: number, onOpenFigure?: (figure: LabFigure) => void, nrWord?: { initial: boolean }) {
  const figure = figureFor(text)
  if (figure) return <LabFigureView figure={figure} onOpen={onOpenFigure} />
  const link = wordIndex >= 0 ? wordLink(paragraph, wordIndex, text) : null
  if (nrWord && !link) text = nrPlainWord(text)
  const lead = nrWord?.initial && !link && hyphenAt == null ? /^[“‘"'([]*[A-Za-z]/.exec(text)?.[0] : undefined
  if (lead) {
    const drawn = <><span className="nr-first-letter">{lead}</span>{text.slice(lead.length)}</>
    return emphasis ? <em>{drawn}</em> : drawn
  }
  const content = link ? (
    <>{link.lead}<a className={`lab-link${link.end ? ' is-link-end' : ''}`} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>{link.trail}</>
  ) : isLabVerseMarker(text) ? (
    // A verse number with no text after it is not drawn (labBareVerseMarkers); its word span stays, empty.
    isBareVerseMarker(paragraph, wordIndex) ? null : <LabVerseMark text={text} />
  ) : hyphenAt != null && hyphenAt > 0 && hyphenAt < text.length ? (
    // A planned hyphen (labHyphenPlan): drawn by CSS after the head, never in the text.
    <><span className="lab-syl">{text.slice(0, hyphenAt)}</span>{text.slice(hyphenAt)}</>
  ) : verseWordText(text, paragraph)
  return emphasis ? <em>{content}</em> : content
}

/**
 * Where a paragraph is lineated verse, `lineation` gives the paragraph's text
 * and the paragraph-local index of this slice's first word, and the words are
 * wrapped in one block per verse line. Passing nothing -- or a paragraph with
 * no recovered lineation, which is every paragraph of every other book --
 * returns exactly the markup this has always produced.
 */
export function renderWordGroups<T extends { text: string }>(
  words: T[],
  renderWord: (word: T, wordIndex: number, spacing: string) => ReactNode,
  lineation?: { text?: string; from: number },
  renderSpacing?: (spacing: string, wordIndex: number) => ReactNode,
  /** The new reader only (newReaderSeam.ts): the chapter's number of the verse line starting at this word. */
  verseLineNumber?: (start: number) => number | null,
): ReactNode[] {
  const rendered: Array<{ at: number; node: ReactNode }> = []
  // Verse numbers with no text: no separator, no unit with the next word (as labMeasureParagraphInto).
  const bare = labBareWords(lineation)
  for (let wordIndex = 0; wordIndex < words.length; wordIndex += 1) {
    const word = words[wordIndex]
    if (isLabVerseMarker(word.text) && !bare?.(wordIndex) && words[wordIndex + 1]) {
      const spacing = labWordSpacing(word, wordIndex, words[wordIndex - 1], bare)
      rendered.push({
        at: wordIndex,
        node: (
          <Fragment key={`verse-${wordIndex}`}>
            {renderSpacing ? renderSpacing(spacing, wordIndex) : spacing}
            <span className="lab-verse-unit">
              {renderWord(word, wordIndex, "")}
              {renderWord(words[wordIndex + 1], wordIndex + 1, labWordSpacing(words[wordIndex + 1], wordIndex + 1, word, bare))}
            </span>
          </Fragment>
        ),
      })
      wordIndex += 1
    } else {
      const spacing = labWordSpacing(word, wordIndex, words[wordIndex - 1], bare)
      rendered.push({
        at: wordIndex,
        node: (
          <Fragment key={`word-${wordIndex}`}>
            {renderSpacing ? renderSpacing(spacing, wordIndex) : spacing}
            {renderWord(word, wordIndex, "")}
          </Fragment>
        ),
      })
    }
  }
  // As in labMeasureParagraph: a trailing display fragment is not a word, so
  // it must not extend the verse-line ranges by one.
  const ownedCount = words.filter(word => !(word as { fragment?: boolean }).fragment).length
  const ranges = lineation
    ? presentationLineRanges(lineation.text, lineation.from, lineation.from + ownedCount)
    : null
  if (!ranges) return rendered.map(item => item.node)
  const base = lineation!.from
  return ranges.map(([start, end], index) => {
    // As in labMeasureParagraph: the last line takes the page-edge fragment, or the split word's first half is lost.
    const items = rendered.filter(item => base + item.at >= start && (base + item.at < end || index === ranges.length - 1))
    const speakerEnd = verseSpeakerEnd(lineation?.text, start)
    const verse = verseLineStarts(lineation?.text)
    // The new reader names each verse line and prints every tenth line's number in the margin (STATES.md F343); the
    // number stands outside the text's flow, so lines and pages are laid out as without it.
    const number = verse && verseLineNumber ? verseLineNumber(start) : null
    return <span className={isVerseSet(lineation?.text) ? "lab-verse-line" : "lab-speech-run"} key={`verse-line-${index}`}
      {...(number != null ? { 'data-testid': 'nr-verse-line', 'data-line': number } : {})}>
      {number != null && number % 10 === 0 && <span className="nr-line-number" data-testid="nr-line-number" aria-hidden="true">{number}</span>}
      {start < speakerEnd && <span className="lab-verse-speaker">{items.filter(item => base + item.at < speakerEnd).map(item => item.node)}</span>}
      <span className="lab-verse-dialogue">{items.filter(item => base + item.at >= speakerEnd).map(item => item.node)}</span>
      {isInternalVerseBreak(lineation?.text, end) && <span className="lab-verse-break" aria-hidden="true" />}
    </span>
  })
}

/**
 * Wrap an already-rendered, one-node-per-word run in one block per verse line.
 *
 * The Compare column paints its own word spans -- deliberately, since cloning
 * the reading column's verse-unit markup would change Bible line breaks -- so
 * it groups the finished nodes rather than routing through renderWordGroups.
 * Returns the nodes untouched for prose.
 */
function asVerseLines(text: string | undefined, from: number, nodes: ReactNode[]): ReactNode[] {
  const ranges = presentationLineRanges(text, from, from + nodes.length)
  if (!ranges) return nodes
  return ranges.map(([start, end], index) => {
    const speakerEnd = verseSpeakerEnd(text, start)
    return <span className={isVerseSet(text) ? "lab-verse-line" : "lab-speech-run"} key={`verse-line-${index}`}>
    {start < speakerEnd && <span className="lab-verse-speaker">{nodes.slice(start - from, Math.min(end, speakerEnd) - from)}</span>}
    <span className="lab-verse-dialogue">{nodes.slice(Math.max(start, speakerEnd) - from, end - from)}</span>
    {isInternalVerseBreak(text, end) && <span className="lab-verse-break" aria-hidden="true" />}
  </span>
  })
}

/**
 * A page-tail slice is painted as its own block, so its bottom line reads as a
 * paragraph end. Flag slices whose paragraph continues on the next page so the
 * renderer can justify that last line like any interior line.
 */
export function lineContinuesParagraph(
  paragraphs: string[],
  line: { paragraphIndex?: number; from?: number; words: Array<{ text: string }> },
): boolean {
  if (line.paragraphIndex == null || line.from == null || line.words.length === 0) return false
  const total = tokenizeHearingWords(paragraphs[line.paragraphIndex] || '').length
  return line.from + line.words.length < total
}

/**
 * Only a reasonably full last line may be stretched to the margin. Below this
 * fill a justified tail reads as rivers, so it stays start-aligned instead.
 * On a phone one word can be a fifth of the measure: a tail that stops short
 * because the next word ("story", "cleansed") cannot be hyphenated measures
 * 0.7-0.8 and must still be set like the interior lines above it.
 */
export const LAB_CONTINUED_TAIL_MIN_FILL = 0.6

type TailRect = LabTailRect
export { LAB_CONTINUED_TAIL_MAX_GAP_EM, continuedTailJustifiedGap }

/** Natural fill (0..1) of the last painted line, from per-fragment word rects. */
export function continuedTailFill(
  contentLeft: number,
  contentRight: number,
  fragments: TailRect[],
): number {
  const width = contentRight - contentLeft
  const painted = fragments.filter(rect => rect.height > 0 && rect.right > rect.left)
  if (!(width > 0) || painted.length === 0) return 0
  const lastBottom = Math.max(...painted.map(rect => rect.bottom))
  const lastRight = Math.max(...painted
    .filter(rect => Math.abs(rect.bottom - lastBottom) < Math.max(8, rect.height / 2))
    .map(rect => rect.right))
  return Math.max(0, Math.min(1, (lastRight - contentLeft) / width))
}

/**
 * Measure each continued slice with its tail start-aligned, then mark the ones
 * whose last line is full enough to justify. Runs before paint, so the reader
 * never sees the intermediate state. Line breaks are untouched either way.
 */
export function markFullContinuedTails(root: HTMLElement | null): void {
  if (root) onFlatPage(() => markFlatTails(root))
}
function markFlatTails(root: HTMLElement): void {
  const lines = root.querySelectorAll<HTMLElement>('.lab-hearing-line.is-continued')
  lines.forEach(line => line.removeAttribute('data-tail-full'))
  lines.forEach((line) => {
    try {
      const box = line.getBoundingClientRect()
      const style = root.ownerDocument.defaultView?.getComputedStyle(line)
      const padLeft = parseFloat(style?.paddingLeft || '0') || 0
      const padRight = parseFloat(style?.paddingRight || '0') || 0
      const fragments: TailRect[] = []
      line.querySelectorAll<HTMLElement>(
        ':scope > span:not(.lab-verse-line), :scope > .lab-verse-unit > span, :scope > .lab-verse-line > span:not(.lab-verse-speaker):not(.lab-verse-break), :scope > .lab-verse-line > .lab-verse-speaker > span',
      ).forEach((word) => {
        for (const rect of word.getClientRects()) fragments.push(rect)
      })
      const fill = continuedTailFill(box.left + padLeft, box.right - padRight, fragments)
      if (fill < LAB_CONTINUED_TAIL_MIN_FILL) return
      // Never stretched beyond ordinary loose spacing (the paginator ends such
      // a page a line earlier; this guards a paint that differs from its measure).
      if ((measuredTailGapEm(line) ?? 0) > LAB_CONTINUED_TAIL_MAX_GAP_EM) return
      line.setAttribute('data-tail-full', 'true')
    } catch { /* jsdom has no layout */ }
  })
}

/**
 * BSB poetry lines join the visual paragraph of the line before them (see
 * labPoetry). A joined line keeps its own words, indexes and handlers; only the
 * block it is painted in changes. The first line of a run paints directly in
 * the block, each further one inside a `lab-prose-join` span after a space.
 */
function joinedLines(run: number[], body: (lineIndex: number) => ReactNode, member?: (lineIndex: number) => Record<string, unknown>): ReactNode[] {
  return run.map((lineIndex, position) => position === 0
    ? <Fragment key={lineIndex}>{body(lineIndex)}</Fragment>
    : <Fragment key={lineIndex}>{' '}<span className="lab-prose-join" {...member?.(lineIndex)}>{body(lineIndex)}</span></Fragment>)
}

/**
 * The visual paragraph goes on to the next page: justify its last line like
 * any interior one. A following poetry line continues it only where joined
 * lines are painted inline (`joins`); verse-paired Compare paints each source
 * line as its own row, so there a paragraph that ends is set ragged like any
 * other paragraph end, never stretched to the margin.
 */
export function runContinuesParagraph(paragraphs: string[], lines: Array<{ paragraphIndex?: number; from?: number; words: Array<{ text: string; fragment?: boolean }> }>, run: number[], joins = true): boolean {
  const last = lines[run[run.length - 1]]
  return lineContinuesParagraph(paragraphs, last) || (joins && sliceRunContinues(paragraphs, lineSlice(last)))
}

/**
 * ` is-unprinted` for a painted paragraph whose every word is a verse number with no text (labBareVerseMarkers;
 * the WEB's Romans 16 ends on "26 27"): it draws nothing. Its word spans stay, so every word is still found at its
 * index, and lab.css takes its room away, with the paragraph gap that would otherwise follow the chapter's last text.
 */
export function unprintedClass(paragraphs: string[], lines: Array<{ paragraphIndex?: number; from?: number; words: Array<{ text: string; fragment?: boolean }> }>, run: number[], fallbackParagraph = 0): string {
  return run.every((lineIndex) => {
    const line = lines[lineIndex]
    const bare = labBareWords({ text: paragraphs[line.paragraphIndex ?? fallbackParagraph], from: line.from ?? 0 })
    return !!bare && line.words.length > 0 && line.words.every((word, wordIndex) => !word.fragment && bare(wordIndex))
  }) ? ' is-unprinted' : ''
}

function renderPlainWords(lines: ReturnType<typeof readingPageLines>, paragraphs: string[], usePlans = false) {
  return proseRuns(paragraphs, lines.map(lineSlice)).map(run => (
    <p key={run[0]} className={`lab-hearing-line${paragraphKindClass(paragraphs[lines[run[0]].paragraphIndex ?? 0], lines[run[0]].from)}${hyphenPlanClass(paragraphs[lines[run[0]].paragraphIndex ?? 0], usePlans)}${runContinuesParagraph(paragraphs, lines, run) ? ' is-continued' : ''}${unprintedClass(paragraphs, lines, run)}`}>
      {joinedLines(run, (lineIndex) => {
        const line = lines[lineIndex]
        return renderWordGroups(line.words, (word, wordIndex, spacing) => word.fragment
        // The page-edge fragment: its hyphen is drawn by CSS, as on the reading page.
        ? <span key={`${lineIndex}-${wordIndex}`} className={labFragmentClass(word.text)} aria-hidden="true">{spacing}{word.text}</span>
        : (
        <span key={`${lineIndex}-${wordIndex}`} className="lab-hearing-word">
          {spacing}
          {renderWordText(word.text, word.emphasis, paragraphs[line.paragraphIndex ?? 0], (line.from ?? 0) + wordIndex, usePlans ? plannedBreak(paragraphs[line.paragraphIndex ?? 0], (line.from ?? 0) + wordIndex, word.text) : undefined)}
        </span>
      ), lineationFor(paragraphs, line))
      })}
    </p>
  ))
}

/** The lineation of the paragraph a painted slice came from, if it has one. */
function lineationFor(
  paragraphs: string[],
  line: { paragraphIndex?: number; from?: number },
  fallbackParagraph = 0,
  fallbackFrom = 0,
): { text?: string; from: number } {
  return {
    text: paragraphs[line.paragraphIndex ?? fallbackParagraph],
    from: line.from ?? fallbackFrom,
  }
}

/** `data-follow-granularity` marks paragraphs whose weak sidecar alignment follows by sentence. */
function followGranularityAttr(followParagraphs: FollowParagraph[], paragraphIndex: number): 'sentence' | undefined {
  const paragraph = followParagraphs.find(item => item.index === paragraphIndex) || followParagraphs[paragraphIndex]
  return followGranularity(paragraph) === 'sentence' ? 'sentence' : undefined
}

function renderHearingWords(
  paragraph: FollowParagraph | undefined,
  follow: FollowTarget,
  paragraphs: string[],
  followParagraphs: FollowParagraph[],
  readingPage?: ChapterHearingPage,
  chapterPages?: ChapterHearingPage[],
  onSeekToWord?: (paragraphIndex: number, wordIndex: number) => void,
  usePlans = false,
  /** The new reader names the spoken word `nr-audio-word` (STATE-PAGE.md § 6); false with the switch off. */
  nrWord = false,
) {
  const fallbackParagraphIndex = paragraph?.index ?? 0
  const lines = readingPage
    ? hearingReadingPageLines(paragraphs, readingPage, follow)
    : hearingStageLines(paragraph, follow, chapterPages)
  const lineParagraph = (lineIndex: number) => lines[lineIndex].paragraphIndex ?? fallbackParagraphIndex
  const paragraphCurrent = (lineIndex: number) => follow.kind === 'paragraph' && lineParagraph(lineIndex) === follow.paragraphIndex
  return proseRuns(paragraphs, lines.map(lineSlice)).map((run) => {
    const paragraphIndex = lineParagraph(run[0])
    return (
      <p
        key={run[0]}
        className={`lab-hearing-line${paragraphKindClass(paragraphs[paragraphIndex], lines[run[0]].from)}${hyphenPlanClass(paragraphs[paragraphIndex], usePlans)}${run.some(paragraphCurrent) ? ' is-paragraph-current' : ''}${runContinuesParagraph(paragraphs, lines, run) ? ' is-continued' : ''}${readingPage ? unprintedClass(paragraphs, lines, run, fallbackParagraphIndex) : ''}`}
        data-follow-granularity={followGranularityAttr(followParagraphs, paragraphIndex)}
      >
        {joinedLines(run, (lineIndex) => {
          const line = lines[lineIndex]
          const paragraphIndex = lineParagraph(lineIndex)
          return renderWordGroups(line.words, (word, wordIndex, spacing) => {
          // A sentence-level follow widens "current" to the whole span; word-level is unchanged.
          const role = word.wordIndex != null ? followWordRole(follow, paragraphIndex, word.wordIndex) ?? word.role : word.role
          return (
            <span
              key={`${lineIndex}-${wordIndex}`}
              className={`lab-hearing-word is-${role}`}
              data-testid={role === 'current' ? (nrWord ? 'nr-audio-word' : 'lab-hearing-current') : undefined}
              data-anchor-id={nrWord && role === 'current' ? 'audio' : undefined}
              data-paragraph-index={word.wordIndex != null ? paragraphIndex : undefined}
              data-word-index={word.wordIndex}
              onClick={word.wordIndex != null && onSeekToWord
                ? () => onSeekToWord(paragraphIndex, word.wordIndex!)
                : undefined}
            >
              {spacing}
              {renderWordText(word.text, word.emphasis, paragraphs[paragraphIndex], word.wordIndex ?? -1, usePlans && word.wordIndex != null ? plannedBreak(paragraphs[paragraphIndex], word.wordIndex, word.text) : undefined)}
            </span>
          )
        }, lineationFor(paragraphs, line, fallbackParagraphIndex))
        }, lineIndex => ({ 'data-follow-granularity': followGranularityAttr(followParagraphs, lineParagraph(lineIndex)) }))}
      </p>
    )
  })
}

function wordPlaceFromTarget(target: EventTarget | null): LabWordPlace | null {
  const el = target instanceof Element ? target.closest('[data-testid="lab-word"],[data-testid="lab-opening-word"],[data-fragment-word]') : null
  if (el?.hasAttribute('data-fragment-word')) {
    const paragraphIndex = Number(el.getAttribute('data-fragment-paragraph')), wordIndex = Number(el.getAttribute('data-fragment-word'))
    return Number.isInteger(paragraphIndex) && Number.isInteger(wordIndex) ? { paragraphIndex, wordIndex } : null
  }
  if (!el && target instanceof Element) {
    // Allow starting or extending a highlight across the drop-cap initial letter (owner ruling, Anders, 14 Dec 2026).
    const initial = target.closest('.nr-initial')
    const head = initial?.closest('.nr-chapter-head')
    const container = head?.parentElement
    if (container) {
      const firstLine = container.querySelector('.lab-hearing-stage > .lab-hearing-line:first-child, .lab-book-columns > .lab-book-col:first-child > .lab-hearing-stage > .lab-hearing-line:first-child')
      const words = firstLine ? Array.from(firstLine.querySelectorAll<HTMLElement>('[data-testid="lab-word"]')) : []
      const firstReal = words.find(word => !word.querySelector('.lab-verse-mark')) ?? words[0]
      if (firstReal) {
        const paragraphIndex = Number(firstReal.getAttribute('data-paragraph-index'))
        const wordIndex = Number(firstReal.getAttribute('data-word-index'))
        if (Number.isInteger(paragraphIndex) && Number.isInteger(wordIndex)) return { paragraphIndex, wordIndex }
      }
    }
    return null
  }
  if (!el) return null
  const paragraphIndex = Number(el.getAttribute('data-paragraph-index'))
  const wordIndex = Number(el.getAttribute('data-word-index'))
  if (!Number.isInteger(paragraphIndex) || !Number.isInteger(wordIndex)) return null
  return { paragraphIndex, wordIndex }
}

/**
 * The word of `line` nearest to a point, for touches that land between words
 * rather than on one. Vertical distance is weighted far above horizontal, so a
 * point past the ragged end of a short line resolves to that line's last word
 * rather than to whatever sits underneath on the line below — the same metric
 * the drag path uses, kept identical on purpose.
 */
function nearestWordPlaceIn(line: Element, clientX: number, clientY: number): LabWordPlace | null {
  let nearest: Element | null = null
  let best = Infinity
  for (const word of line.querySelectorAll('[data-testid="lab-word"],[data-testid="lab-opening-word"],[data-fragment-word]')) {
    const fragments = Array.from(word.getClientRects())
    for (const box of fragments.length ? fragments : [word.getBoundingClientRect()]) {
      if (!box.width || !box.height) continue
      const dx = Math.max(box.left - clientX, 0, clientX - box.right)
      const dy = Math.max(box.top - clientY, 0, clientY - box.bottom)
      const distance = dy * dy * 10000 + dx * dx
      if (distance < best) { best = distance; nearest = word }
    }
  }
  return wordPlaceFromTarget(nearest)
}

const EMPTY_COMPARE_PARAGRAPHS: string[] = []

// Passages put back at the top by their own layout effect in the commit now running (cleared by the microtask after
// it): LabApp's own reset of the same passage, later in that commit, is then a second forced layout for nothing.
const scrolledToTopThisCommit = new WeakSet<Element>()
/** True while the commit now running has already put this passage back at its top (LabPassage's layout effect). */
export function labPassageScrolledToTopThisCommit(passage: Element): boolean {
  return scrolledToTopThisCommit.has(passage)
}

/** One line's words, rendered again only when its `signature` (everything the words show) changes. */
const StableLine = memo(function StableLine({ render }: { signature: string; render: () => ReactNode }) {
  return <>{render()}</>
}, (before, after) => before.signature === after.signature)
let stableLinesEpoch = 0
const highlightsKey = (marks: readonly LabHighlight[]) => marks.map(mark =>
  `${mark.id}:${mark.chapterNumber}:${mark.paragraphIndex}:${mark.fromWord}:${mark.endParagraphIndex}:${mark.toWord}:${mark.color}`).join('|')

export function LabPassage({
  openingOnly = false,
  inertWords = false,
  pictured = false,
  stableWords = false,
  pendingLayout = false,
  chapterEnd,
  onPreviewChapter,
  chapterActionsBusy = false,
  desktopSpread = false,
  selectionChapters,
  onCrossChapterSelect,
  onCrossChapterSelecting,
  nextReadingPage,
  nextChapterOpening,
  previousChapterEnding,
  alignCompare = false,
  chapterTitle,
  paragraphs,
  compareParagraphs,
  compare,
  mode,
  follow,
  followParagraphs,
  clips,
  playing = false,
  clipIndex = 0,
  currentTime = 0,
  speed = 1,
  onTogglePlay,
  onSeek,
  onCycleSpeed,
  hideTransport = false,
  markedIndexes,
  footnotes,
  onFootnote,
  focusParagraph,
  discussedParagraph = null,
  dimmed,
  peek,
  readingPage,
  chapterPages,
  keyboardSelection = false,
  touchScroll = false,
  measureEndOverflow = true,
  compareHighlights = [],
  selectingComparison = false,
  highlights = [],
  chapterNumber = 0,
  selectingRange = null,
  onSelectRange,
  browseWhileListening = false,
  inlineHearingPaint = false,
  onSeekToWord,
  pageTurn,
  onPageTurn,
  onSelectionPageTurn,
  onSelectionExtendTurn,
  onSelectingChange,
  tapZones = 'all',
  spreadTapZones,
  spreadTapSurfaceRef,
  verticalSwipeTurns = false,
  onToggleControls,
  layoutKey = '',
  onOpenFigure,
  plannedHyphens = false,
}: LabPassageProps) {
  const hearing = mode === 'hearing'
  const followActive = hearingFollowPaintActive(mode, playing, follow) && !browseWhileListening
  const paintedFollow = readingPage
    ? { kind: 'word' as const, paragraphIndex: readingPage.paragraphIndex, wordIndex: readingPage.from }
    : null
  const spuriousStart = followActive && follow.kind === 'word'
    && follow.paragraphIndex === 0 && follow.wordIndex === 0
    && !!paintedFollow
    && (paintedFollow.paragraphIndex > 0 || paintedFollow.wordIndex > 0)
  const linesFollow = spuriousStart && paintedFollow ? paintedFollow : follow
  const paragraph = linesFollow.kind === 'none'
    ? followParagraphs[clipIndex] || followParagraphs[0]
    : followParagraphs.find(item => item.index === linesFollow.paragraphIndex) || followParagraphs[clipIndex]
  const readingLines = useMemo(() => readingPageLines(paragraphs, readingPage), [paragraphs, readingPage])
  const showHeadline = followActive && linesFollow.kind === 'word'
    ? (readingPage
        ? isChapterFirstReadingPage(readingPage)
        : isChapterFirstHearingPage(paragraph, linesFollow, chapterPages))
    : isChapterFirstReadingPage(readingPage)

  const dragRef = useRef<{
    start: LabWordPlace | null
    end: LabWordPlace | null
    endChapter?: number
    startX: number
    startY: number
    startedAt: number
    selecting: boolean
    touch: boolean
    comparison: boolean
    pointerType: string
    highlightId?: string
    /** The picture the press began on: a swipe from it turns the page, a tap may open it. */
    figure?: Element
    /** Listening: the word a short tap moves the audio to (never a lookup). */
    seek?: LabWordPlace
    /** Held still long enough: the word is selected. */
    press?: () => void
  } | null>(null)
  const edgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const edgeDirectionRef = useRef<-1 | 1 | null>(null)
  /** One page per visit to the edge: after a turn the finger has to leave the
   *  zone before it can turn another. A timer alone re-fired under a finger
   *  that simply stayed put (2026-09-19 phone QA: the surprise second flip). */
  const edgeArmedRef = useRef(true)
  const pageTurnRef = useRef(onSelectionPageTurn ?? onPageTurn ?? onSelectionExtendTurn)
  pageTurnRef.current = onSelectionPageTurn ?? onPageTurn ?? onSelectionExtendTurn
  /** Where the page's lines run, for the selection's turn zones (labSelectionEdgeDirection): on the desktop spread below
   *  the right page's text and above the left page's, on a single page above its first line and below its last.
   *  Measured when a drag starts and after each turn, never on every move. */
  const spreadTextRef = useRef<{ top: number; bottom: number } | null>(null)
  /** The end a selection was started from, so Shift+click and Shift+Arrow move its other end. */
  const selectionAnchorRef = useRef<LabWordPlace | null>(null)
  /** A Shift+click that extended the selection: the browser's own Shift+click selection it leaves is not the reader's. */
  const shiftExtendedRef = useRef(false)
  const cancelEdge = () => {
    if (edgeTimerRef.current) clearTimeout(edgeTimerRef.current)
    edgeTimerRef.current = null
    edgeDirectionRef.current = null
  }
  /** The primary's words on screen now, in reading order (not Compare's, not a neighbouring chapter's opening). */
  const shownWords = () => Array.from(articleRef.current?.querySelectorAll<HTMLElement>('[data-testid="lab-word"]') ?? [])
    .filter(word => {
      if (word.closest('.lab-book-col-compare') || word.closest('.lab-opening-passage')) return false
      const box = word.getBoundingClientRect()
      return box.width > 0 && box.right > 0 && box.left < window.innerWidth
    })
  const measureSpreadText = () => {
    const article = articleRef.current
    if (compare || !article) { spreadTextRef.current = null; return }
    if (!desktopSpread) {
      // A single page (the phone's): its first and last lines. The head of a page lies inside the turn-back zone, so a
      // selection carried over from the page before and let go on its first line turned the page back under the finger
      // and cut the selection to the earlier page's part (owner, 30 Dec 2026, iPhone, Revelation 19: "When you do an
      // explain across page the pop up takes you back to the previous page"). Only the paper above and below the text turns.
      const bounds = article.getBoundingClientRect()
      let top = Infinity, bottom = -Infinity
      for (const word of shownWords()) {
        const box = word.getBoundingClientRect()
        if (!box.height || box.bottom < bounds.top || box.top > bounds.bottom) continue
        top = Math.min(top, box.top)
        bottom = Math.max(bottom, box.bottom)
      }
      spreadTextRef.current = Number.isFinite(top) ? { top, bottom } : null
      return
    }
    const bounds = article.getBoundingClientRect()
    const middle = (bounds.left + bounds.right) / 2
    let top = Infinity, bottom = -Infinity
    for (const word of article.querySelectorAll<HTMLElement>('[data-testid="lab-word"],[data-testid="lab-opening-word"]')) {
      if (word.closest('.lab-book-col-compare')) continue
      const box = word.getBoundingClientRect()
      if (!box.width || box.right < 0 || box.left > window.innerWidth) continue
      if (box.left + box.width / 2 < middle) top = Math.min(top, box.top)
      else bottom = Math.max(bottom, box.bottom)
    }
    spreadTextRef.current = Number.isFinite(top) || Number.isFinite(bottom)
      ? { top: Number.isFinite(top) ? top : bounds.top, bottom: Number.isFinite(bottom) ? bottom : bounds.bottom }
      : null
  }
  /** A selection's fixed end and its moving one: the end it was started from, or its start. */
  const selectionEnds = (range: LabHighlightRange) => {
    const start = { paragraphIndex: range.paragraphIndex, wordIndex: range.fromWord }
    const end = { paragraphIndex: range.endParagraphIndex, wordIndex: Math.max(range.fromWord, range.toWord - 1) }
    const anchor = selectionAnchorRef.current
    const fromEnd = !!anchor && anchor.paragraphIndex === end.paragraphIndex && anchor.wordIndex === end.wordIndex
      && !(start.paragraphIndex === end.paragraphIndex && start.wordIndex === end.wordIndex)
    return fromEnd ? { anchor: end, focus: start } : { anchor: start, focus: end }
  }
  /** The open selection on the spread, which Shift+click and Shift+Arrow carry on (null where there is none to carry). */
  const extendableSelection = () => desktopSpread && !openingOnly && !inertWords && !hearing && !compare && onSelectRange
    && selectingRange && !selectingComparison && articleRef.current?.isConnected ? selectingRange : null
  const extendSelectionTo = (place: LabWordPlace, clientX: number, clientY: number) => {
    const range = extendableSelection()
    if (!range || !onSelectRange) return false
    const { anchor } = selectionEnds(range)
    const extended = buildHighlightRange(paragraphs, anchor, place)
    if (!extended) return false
    selectionAnchorRef.current = anchor
    onSelectRange(extended, clientX, clientY)
    return true
  }
  const extendKeyRef = useRef<(event: KeyboardEvent) => void>(() => {})
  extendKeyRef.current = event => {
    if (event.defaultPrevented || event.isComposing || !event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    const range = direction ? extendableSelection() : null
    if (!range || labTextEntryFocused(document.activeElement)) return
    const { focus } = selectionEnds(range)
    // The next word on: across paragraphs, never past the chapter.
    let next: LabWordPlace | null = null
    for (let p = focus.paragraphIndex, w = focus.wordIndex + direction; p >= 0 && p < paragraphs.length;) {
      const count = tokenizeHearingWords(paragraphs[p] || '').length
      if (w >= 0 && w < count) { next = { paragraphIndex: p, wordIndex: w }; break }
      p += direction
      w = direction > 0 ? 0 : tokenizeHearingWords(paragraphs[p] || '').length - 1
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!next) return
    const target = next
    const order = (place: LabWordPlace) => place.paragraphIndex * 1e6 + place.wordIndex
    // The word drawn at the new end, or the last one drawn before it (a verse number is no word of its own).
    const drawnAt = (words: HTMLElement[]) => {
      let found: HTMLElement | null = null
      for (const word of words) {
        const place = wordPlaceFromTarget(word)
        if (place && order(place) <= order(target)) found = word
      }
      return found
    }
    const finish = (words: HTMLElement[]) => {
      const word = drawnAt(words) ?? words[0]
      const box = word?.getBoundingClientRect()
      extendSelectionTo(target, box ? box.right : 0, box ? box.bottom : 0)
    }
    const words = shownWords()
    const first = wordPlaceFromTarget(words[0]), last = wordPlaceFromTarget(words[words.length - 1])
    const off = first && last ? (order(target) > order(last) ? 1 : order(target) < order(first) ? -1 : 0) : 0
    const turn = onSelectionExtendTurn
    if (!off || !turn) { if (!off) finish(words); return }
    // Past the spread: turn it and carry the selection on once the next spread is drawn.
    turn(off as LabPageTurnDirection)
    let tries = 0
    const settle = () => {
      const now = shownWords()
      const head = wordPlaceFromTarget(now[0])
      if (head && first && order(head) !== order(first)) { finish(now); return }
      if (++tries < 60) setTimeout(settle, 50)
    }
    setTimeout(settle, 50)
  }
  useEffect(() => {
    if (!desktopSpread || openingOnly || inertWords) return
    const onKey = (event: KeyboardEvent) => extendKeyRef.current(event)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [desktopSpread, openingOnly, inertWords])
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Editions paragraphed differently (BSB beside KJV) pair verse by verse; the
  // paginator measures the same cells (LabDesktopPaginator).
  const verseAlignment = useMemo(
    () => (alignCompare && needsVerseAlignment(paragraphs, compareParagraphs) ? buildVerseAlignment(paragraphs, compareParagraphs) : null),
    [alignCompare, paragraphs, compareParagraphs],
  )
  const verseGroupAt = verseAlignment
    ? new Map(verseGroups(readingLines.map(line => {
      const from = line.from ?? readingPage?.from ?? 0
      return { paragraphIndex: line.paragraphIndex ?? readingPage?.paragraphIndex ?? 0, from, to: from + line.words.length }
    }), verseAlignment).map(group => [group.start, group]))
    : null
  const pageStageRef = useRef<HTMLDivElement>(null)
  const articleRef = useRef<HTMLElement>(null)
  // The new reader (newReaderSeam.ts) names the book's text for its checks and later slices: a column of running
  // text, one paragraph. Null with the switch off: nothing is added.
  const newReader = useNewReaderSeam()
  // The new reader numbers a poem's lines through the chapter (STATES.md F343): verse lines counted paragraph by
  // paragraph, as production lays them out (presentationLineRanges). Null for prose and with the switch off.
  const nrVerseStarts = useMemo(() => {
    if (!newReader) return null
    const starts: Array<number[] | null> = []
    const before: number[] = []
    let count = 0
    for (const text of paragraphs) {
      const ranges = verseLineStarts(text) ? presentationLineRanges(text, 0, tokenizeHearingWords(text).length) : null
      before.push(count)
      starts.push(ranges ? ranges.map(([start]) => start) : null)
      count += ranges?.length ?? 0
    }
    return count ? { starts, before } : null
  }, [newReader, paragraphs])
  const nrVerseLines = nrVerseStarts ? (paragraphIndex: number, start: number): number | null => {
    const starts = nrVerseStarts.starts[paragraphIndex]
    if (!starts) return null
    const index = starts.findIndex((at, k) => at <= start && (k === starts.length - 1 || starts[k + 1] > start))
    return index < 0 ? null : nrVerseStarts.before[paragraphIndex] + index + 1
  } : null
  // A poem's column says so (`data-nr-line-numbers`), so its rule needs no :has() over every word of the column.
  const nrText = newReader ? { 'data-testid': 'nr-text', 'data-compare': 'flow', ...(nrVerseStarts ? { 'data-nr-line-numbers': 'true' } : {}) } : null
  // On the phone the head stands inside the page's column, as on the spread: the column is the text block
  // (measurements.md "Phone upright", 338 × 627). The hidden measuring copies keep it above the column; neither the
  // column nor its stage starts a formatting context there (newReader/core/styles.css), so both lay out alike.
  // One tall page on a tablet upright (S7b) sets its head in the column as the spread does.
  const headInColumn = desktopSpread || newReader?.layout === 'phone' || newReader?.pane === 'tall'
  // The new reader's marks (newReader/marking, slice S3): a saved mark's first word on a page names the mark
  // (`nr-mark`), a note's words are drawn with its underline, and a browser selection opens the bar. Null when off.
  const nrMarking = newReader ? newReaderMarking() : null
  const nrOpenMark = newReader?.openMarkId ?? null
  const nrAiAt = useMemo(() => {
    const at = new Map<string, string>()
    for (const anchor of newReader?.aiAnchors ?? []) if (anchor.chapterNumber === chapterNumber) at.set(`${anchor.paragraphIndex}:${anchor.fromWord}`, anchor.id)
    return at
  }, [newReader?.aiAnchors, chapterNumber])
  // The words of a saved AI card's passage carry its thin underline (rule 5.5; F018, F021): the first word's mark
  // draws it under its text, every later word under its space and text, so the line runs on between the words.
  const nrAiRanges = useMemo(() => (newReader?.aiAnchors ?? []).filter(anchor => anchor.chapterNumber === chapterNumber), [newReader?.aiAnchors, chapterNumber])
  const nrInAi = (paragraph: number, word: number) => nrAiRanges.some(range => (paragraph > range.paragraphIndex || (paragraph === range.paragraphIndex && word > range.fromWord))
    && (paragraph < range.endParagraphIndex || (paragraph === range.endParagraphIndex && word < range.toWord)))
  const nrAiIn = useMemo(() => {
    const by = new Map<number, string>()
    for (const anchor of newReader?.aiAnchors ?? []) if (anchor.chapterNumber === chapterNumber) by.set(anchor.paragraphIndex, `${by.get(anchor.paragraphIndex) ?? ''}${anchor.id}:${anchor.fromWord};`)
    return by
  }, [newReader?.aiAnchors, chapterNumber])
  // The saved AI card opened again: its words drawn open (a wash of the accent and the accent's underline; F027, F088,
  // F089), first word included, and the spaces between them, so the wash runs on as an open note's does.
  const nrOpenAi = newReader?.openAiId ? nrAiRanges.find(range => range.id === newReader.openAiId) : undefined
  const nrInOpenAi = (paragraph: number, word: number) => !!nrOpenAi
    && (paragraph > nrOpenAi.paragraphIndex || (paragraph === nrOpenAi.paragraphIndex && word >= nrOpenAi.fromWord))
    && (paragraph < nrOpenAi.endParagraphIndex || (paragraph === nrOpenAi.endParagraphIndex && word < nrOpenAi.toWord))
  // The paragraphs of the mark whose card is open: they stay at full strength while the rest of the spread dims (rule 5.6).
  const nrOnMark = newReader?.openMarkId ? highlights.find(mark => mark.id === newReader.openMarkId && mark.chapterNumber === chapterNumber) : undefined
  const nrAddressCount = newReader?.addressLines?.(chapterNumber) ?? 0
  const nrCredits = newReader?.creditLines?.(chapterNumber) ?? 0
  const nrParagraph = (paragraphIndex: number, resumed: boolean) => newReader
    ? { 'data-testid': 'nr-paragraph', 'data-paragraph': paragraphIndex, 'data-chapter': chapterNumber, 'data-anchor-id': `${chapterNumber}:${paragraphIndex}`,
      'data-nr-address-lines': nrAddressCount && paragraphIndex <= nrAddressCount ? nrAddressCount : undefined,
      'data-nr-credit': paragraphIndex < nrCredits ? '' : undefined,
      'data-nr-resumed': resumed ? 'true' : undefined, 'data-nr-poetry': poetryLineKind(paragraphs, paragraphIndex) ?? undefined,
      'data-nr-on': (nrOnMark && paragraphIndex >= nrOnMark.paragraphIndex && paragraphIndex <= nrOnMark.endParagraphIndex)
        || (newReader.openAiPassage ?? []).some(part => part.chapterNumber === chapterNumber && paragraphIndex >= part.paragraphIndex && paragraphIndex <= part.endParagraphIndex) ? '' : undefined }
    : null
  const [endOverflow, setEndOverflow] = useState(false)
  // Up/down turns only on a paginated single page that turns at all.
  const verticalPageSwipe = verticalSwipeTurns && !touchScroll && !desktopSpread && !!onPageTurn
  const [localSelecting, setLocalSelecting] = useState<LabHighlightRange | null>(null)
  const activeSelecting = localSelecting || selectingRange
  const appliedSelection = !localSelecting && !!selectingRange && (selectingComparison ? compareHighlights ?? [] : highlights ?? []).some(mark => mark.chapterNumber === chapterNumber
    && mark.paragraphIndex === selectingRange.paragraphIndex && mark.fromWord === selectingRange.fromWord
    && mark.endParagraphIndex === selectingRange.endParagraphIndex && mark.toWord === selectingRange.toWord)
  const selectionPaintKey = activeSelecting
    ? `${activeSelecting.paragraphIndex}:${activeSelecting.fromWord}:${activeSelecting.endParagraphIndex}:${activeSelecting.toWord}:${activeSelecting.lookupWord ?? ''}`
    : ''
  // The marks as text, not as arrays: the same marks in a new array (a parent's render, a book-scroll chapter changing
  // role) paint the same ranges, so the passage's words are not scanned again.
  const marksKey = useMemo(() => highlightsKey(highlights), [highlights])
  const compareMarksKey = useMemo(() => highlightsKey(compareHighlights), [compareHighlights])
  // New reader: which marks are notes (drawn with an underline, not the marker) also decides the paint. A note added
  // to a mark (the pencil) changes it, with the same ranges; the marking module arriving after the first page (it draws
  // a note's underline) paints again too (!!nrMarking).
  const nrNotesKey = newReader ? highlights.map(mark => markSignature(mark, nrOpenMark)).join(',') : ''
  const repaintMarks = useTextRangeHighlights(articleRef, layoutKey, [paragraphs, compareParagraphs, readingPage, marksKey, compareMarksKey, selectionPaintKey, appliedSelection, nrOpenMark, !!nrMarking, nrNotesKey], appliedSelection)
  // New reader: a selection the system made (a touch screen's own handles, assistive technology) opens the same bar
  // as the reader's own drag (INTERACTION.md R-088). Production's drag is still in hand when this runs (dragRef).
  const nativeSelectRef = useRef<(() => void) | null>(null)
  nativeSelectRef.current = nrMarking && onSelectRange && !hearing ? () => {
    const article = articleRef.current
    if (!article || dragRef.current) return
    if (shiftExtendedRef.current) { shiftExtendedRef.current = false; window.getSelection()?.removeAllRanges(); return }
    const words = nrMarking.nativeSelectionWords(article)
    if (!words) return
    const focus = window.getSelection()?.focusNode
    const focusElement = focus instanceof Element ? focus : focus?.parentElement
    const comparison = !!focusElement?.closest('.lab-book-col-compare')
    const range = buildHighlightRange(comparison ? compareParagraphs : paragraphs, words.start, words.end)
    if (!range) return
    const rect = focusElement?.getBoundingClientRect()
    onSelectRange(range, rect?.left ?? 0, rect?.bottom ?? 0, comparison ? 'compare' : undefined)
  } : null
  useEffect(() => {
    const article = articleRef.current
    if (!article || !nrMarking) return
    const onUp = () => nativeSelectRef.current?.()
    article.addEventListener('pointerup', onUp)
    return () => article.removeEventListener('pointerup', onUp)
  }, [!!nrMarking])
  // A tint never moves a word. Wrapping the space between two marked words in
  // its own span (to carry the mark's background) makes Chromium rebreak and
  // rehyphenate a justified `hyphens: auto` paragraph: selecting, asking about
  // or opening the card of a passage rewrapped it (Anders, 4 Nov 2026, own
  // EPUB in Margin; check-tint-no-reflow.mjs). Where marks are painted as text
  // ranges the range already covers the bare space, so the separator stays a
  // bare space and a mark changes only the words' classes. Only a browser
  // without the Highlight API still gets the separator span.
  const markedGaps = !paintsTextRanges()
  const selectingChangeRef = useRef(onSelectingChange)
  selectingChangeRef.current = onSelectingChange
  useEffect(() => { selectingChangeRef.current?.(localSelecting) }, [localSelecting])

  useEffect(() => () => {
    if (longPressRef.current) clearTimeout(longPressRef.current)
    longPressRef.current = null
    cancelEdge()
  }, [])

  const endSelectionGesture = () => {
    dragRef.current = null
    setLocalSelecting(null)
    if (longPressRef.current) clearTimeout(longPressRef.current)
    longPressRef.current = null
    cancelEdge()
  }
  // New text ends a selection in progress.
  useEffect(endSelectionGesture, [chapterNumber, paragraphs])
  // So does new Compare text, except Compare text arriving where there was none (a cold open's Compare edition,
  // fetched after the first page): it replaces nothing a finger could be on, so a drag through the main text goes on.
  const shownCompareRef = useRef(compareParagraphs)
  useEffect(() => {
    const before = shownCompareRef.current
    shownCompareRef.current = compareParagraphs
    if (before !== compareParagraphs && before.length > 0) endSelectionGesture()
  }, [compareParagraphs])

  // Pointer cancellation alone does not cancel Safari's native long-press
  // selection. React touch listeners are passive, so own these native events
  // explicitly on the paginated passage (never on popup controls).
  useEffect(() => {
    const article = articleRef.current
    if (!article || hearing || !onSelectRange) return
    const preventNativeTouch = (event: TouchEvent) => {
      if (event.touches.length > 1) return
      const target = event.target as Element | null
      if (target?.closest('button, a, input, textarea, select')) return
      if (labPassageBlocksNativeTouch({
        type: event.type === 'touchmove' ? 'touchmove' : 'touchstart',
        touchScroll,
        dragging: !!dragRef.current,
        selecting: !!dragRef.current?.selecting,
        selectionShown: !!selectingRange,
        onWord: !!wordPlaceFromTarget(target),
      })) {
        event.preventDefault()
      }
    }
    const preventNativeSelection = (event: Event) => {
      if (dragRef.current) event.preventDefault()
    }
    article.addEventListener('touchstart', preventNativeTouch, { passive: false })
    article.addEventListener('touchmove', preventNativeTouch, { passive: false })
    article.addEventListener('selectstart', preventNativeSelection)
    return () => {
      article.removeEventListener('touchstart', preventNativeTouch)
      article.removeEventListener('touchmove', preventNativeTouch)
      article.removeEventListener('selectstart', preventNativeSelection)
    }
  }, [hearing, onSelectRange, onSeekToWord, selectingRange, touchScroll])

  // The tail measurement strips `is-tail-full`, forces a layout with the tail
  // start-aligned, then puts the class back. Doing that after every commit
  // meant two forced relayouts per animation frame while audio follow moved
  // the highlight — the highlight itself never changes a word's box. So only
  // re-measure when what fills a line can change: the painted lines, the
  // stage branch, columns, the typography key, and (below) the width.
  const paintedLinesKey = readingLines
    .map(line => `${line.paragraphIndex}:${line.from}:${line.words.length}`)
    .join('|')
  const paintedBranch = hearing && followActive ? 'hearing' : hearing && !browseWhileListening ? 'plain' : 'reading'
  useLayoutEffect(() => {
    const article = articleRef.current
    if (!article) return
    article.scrollTop = 0
    scrolledToTopThisCommit.add(article)
    queueMicrotask(() => scrolledToTopThisCommit.delete(article))
    if (!measureEndOverflow) return
    const check = () => {
      const card = article.querySelector<HTMLElement>('.lab-chapter-end')
      const overflow = Boolean(card && card.getBoundingClientRect().bottom > article.getBoundingClientRect().bottom - 8)
      setEndOverflow(overflow)
    }
    check()
    if (typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(check)
    observer.observe(article)
    return () => observer.disconnect()
  }, [paintedLinesKey, nextReadingPage, compare, Boolean(chapterEnd), layoutKey])
  useLayoutEffect(() => {
    markFullContinuedTails(articleRef.current)
    // A picture of the page is copied before its next frame, when the live page's marks follow the lines moved here.
    if (pictured && desktopSpread) repaintMarks()
  }, [paintedLinesKey, nextReadingPage, paintedBranch, compare, showHeadline, layoutKey, paragraphs])
  // `stableWords`: a line whose words did not change keeps its nodes when the chapter changes role, test ids included.
  // They are set here, so every word says what it is now; a line rendered again writes the same value.
  const wordTestId = openingOnly || inertWords ? 'lab-opening-word' : 'lab-word'
  useLayoutEffect(() => {
    const stage = pageStageRef.current
    if (!stableWords || !stage) return
    const other = wordTestId === 'lab-word' ? 'lab-opening-word' : 'lab-word'
    for (const word of stage.querySelectorAll(`[data-testid="${other}"]`)) word.setAttribute('data-testid', wordTestId)
  }, [stableWords, wordTestId])

  useEffect(() => {
    const article = articleRef.current
    if (!article || typeof ResizeObserver !== 'function') return
    let lastWidth: number | null = null
    const observer = new ResizeObserver((entries) => {
      const width = entries[entries.length - 1]?.contentRect.width ?? article.clientWidth
      if (lastWidth != null && Math.abs(width - lastWidth) < 0.5) return
      lastWidth = width
      markFullContinuedTails(article)
    })
    observer.observe(article)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const stage = pageStageRef.current
    if (!stage || !pageTurn) return
    // Restart the same-direction transition without remounting the text. A
    // remount would sever an in-progress cross-page selection gesture.
    stage.style.animation = 'none'
    void stage.offsetWidth
    stage.style.animation = ''
  }, [pageTurn])

  const finishPointerSelection = (event: React.PointerEvent) => {
    cancelEdge()
    const drag = dragRef.current
    dragRef.current = null
    setLocalSelecting(null)
    onCrossChapterSelecting?.(null)
    if (!drag?.start || !drag.end || !onSelectRange) return
    if (drag.endChapter != null && drag.endChapter !== chapterNumber && selectionChapters && onCrossChapterSelect) {
      const parts=buildChapterSelection(selectionChapters,{...drag.start,chapterNumber},{...drag.end,chapterNumber:drag.endChapter})
      if(parts.length>1)onCrossChapterSelect(parts,event.clientX,event.clientY)
      return
    }
    const range = buildHighlightRange(drag.comparison ? compareParagraphs : paragraphs, drag.start, drag.end)
    if (!range?.text.trim()) return
    selectionAnchorRef.current = drag.comparison ? null : drag.start
    // A stationary finger press is a lookup. Sweeping back to one word still selects.
    const lookup = newReader && drag.touch && !selectingRange && Math.abs(event.clientX - drag.startX) <= 10
      && Math.abs(event.clientY - drag.startY) <= 10 && drag.start.paragraphIndex === drag.end.paragraphIndex && drag.start.wordIndex === drag.end.wordIndex
    if (lookup) onSelectRange(range, event.clientX, event.clientY, drag.comparison ? 'compare' : undefined, 'lookup')
    else onSelectRange(range, event.clientX, event.clientY, drag.comparison ? 'compare' : undefined)
  }

  const onPointerDown = (event: React.PointerEvent) => {
    if (dragRef.current) return
    if (event.button != null && event.button !== 0) return
    // A picture opens when tapped, but a finger that swipes from one turns the page, as anywhere on it.
    const onFigure = event.pointerType !== 'mouse' && !!onPageTurn && !!(event.target as HTMLElement).closest('.lab-figure')
    if (!onFigure && (event.target as HTMLElement).closest('.lab-mark-btn, button, a, input, textarea, select')) return
    // Hearing still owns the same page surface. It must accept edge taps and
    // swipes even though text selection is intentionally reading-only.
    let place = hearing || onFigure ? null : wordPlaceFromTarget(event.target)
    // A one- or two-character word ("I", "a") is a few pixels wide, so a finger
    // aimed at it usually lands on the separator beside it or on the paragraph
    // itself — `place` came back null and the long-press timer below was never
    // armed, which is why short words could not start a selection while longer
    // ones could. Resolve to the nearest word of the line actually touched.
    // Scoped to a line element, so taps in the page margins stay null and the
    // edge tap zones keep turning pages.
    // Blank paper well clear of the words is a note's (newReader/marking/NrPaperNotes), or a turn's.
    if (!place && !hearing && !onFigure && !(event.nativeEvent as { nrPaper?: boolean }).nrPaper) {
      const line = (event.target as Element)?.closest?.('.lab-hearing-line')
      if (line) place = nearestWordPlaceIn(line, event.clientX, event.clientY)
    }
    // Shift+click carries an open selection on the spread to this word, on this spread or the next (Anders, 16 Dec
    // 2026: a selection could not be carried past the right-hand page).
    if (place && event.shiftKey && event.pointerType === 'mouse' && !(event.target as Element).closest('.lab-book-col-compare')
      && extendSelectionTo(place, event.clientX, event.clientY)) {
      shiftExtendedRef.current = true
      event.preventDefault()
      event.stopPropagation()
      return
    }
    // Listening: a short tap on a word moves the audio there (decided on
    // release); a long press or a drag still selects, so Define stays one
    // long press away. Compare-side words belong to another edition.
    const seekTarget = event.target instanceof Element ? event.target.closest('[data-testid="lab-word"]') : null
    const seek = onSeekToWord && place && seekTarget && !seekTarget.closest('.lab-book-col-compare') ? place : undefined
    if (place && onSeekToWord && !seek) return
    if (!place && !onPageTurn) return
    // A word at the left/right edge can still be long-pressed. A short release
    // remains an edge page turn, while the long-press timer wins for selection.
    const selectionPlace = place
    if (selectionPlace && onSelectRange) event.preventDefault()
    // Captured, a picture's press would click the page and not the picture.
    if (!onFigure) try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* jsdom */ }
    const touchSelection = event.pointerType === 'touch' && !!selectionPlace && !!onSelectRange
    const drag: NonNullable<(typeof dragRef)['current']> = {
      start: selectionPlace,
      end: selectionPlace,
      startX: event.clientX,
      startY: event.clientY,
      startedAt: event.timeStamp,
      selecting: false,
      touch: touchSelection,
      comparison: !!(event.target as Element).closest('.lab-book-col-compare'),
      pointerType: event.pointerType,
      figure: onFigure ? (event.target as Element).closest('.lab-figure')! : undefined,
      highlightId: (event.target as Element).closest('[data-highlight-id]')?.getAttribute('data-highlight-id') || undefined,
      seek,
    }
    dragRef.current = drag
    // A selection that starts inside a page-turn zone (the first line of a
    // phone page) must leave the zone before holding there can turn a page.
    measureSpreadText()
    edgeArmedRef.current = labSelectionEdgeArmedAt(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect(), !!desktopSpread, LAB_EDGE_ZONE_PX, spreadTextRef.current)
    if (touchSelection && selectionPlace) {
      const press = drag.press = () => {
        if (dragRef.current !== drag) return
        drag.selecting = true
        const native = window.getSelection()
        if (native?.anchorNode && articleRef.current?.contains(native.anchorNode)) native.removeAllRanges()
        setLocalSelecting(buildHighlightRange(drag.comparison ? compareParagraphs : paragraphs, selectionPlace, selectionPlace))
      }
      // The timer says only that the press is due. A move the finger made in time may still be waiting its turn: the
      // browser hands moves over once a frame, and after a long task in no fixed order with the timer and the frame (2 Jan
      // 2027: the word lit up under a swipe whose move, made at 134 ms, was heard after the timer). So the press is taken
      // on the next frame, or the one after when the timer itself came late, and a move heard before then decides by its
      // own clock in onPointerMove. The short timer stands in where no frame comes.
      const pressMs = labLongPressMs(touchScroll), armed = performance.now()
      longPressRef.current = setTimeout(() => {
        let frames = labPressFramesToWait(performance.now() - armed - pressMs)
        const take = () => { if (longPressRef.current !== wait) return; longPressRef.current = null; press() }
        const frame = () => { if (longPressRef.current !== wait) return; if (--frames > 0) requestAnimationFrame(frame); else take() }
        const wait = longPressRef.current = setTimeout(take, LAB_PRESS_FRAME_WAIT_MS)
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(frame)
      }, pressMs)
    }
  }

  const onPointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current
    if (!drag) return
    // The finger's own clock decides, not the page's: on a busy page a move made before the press was due is heard after
    // the timer, and one move can stand for many.
    if (drag.touch && drag.start && !(drag.selecting && touchScroll)) {
      const heard = event.nativeEvent.getCoalescedEvents?.() ?? []
      if ((heard.length ? heard : [event]).some(move => labLongPressCancelledByMove({
        touchScroll, elapsedMs: move.timeStamp - drag.startedAt,
        distance: Math.max(Math.abs(move.clientX - drag.startX), Math.abs(move.clientY - drag.startY)),
      }))) {
        if (longPressRef.current) clearTimeout(longPressRef.current)
        longPressRef.current = null
        if (drag.selecting) { drag.selecting = false; setLocalSelecting(null) }
        drag.start = null
        drag.end = null
        return
      }
    }
    if (!drag.selecting) {
      const distance = Math.max(Math.abs(event.clientX - drag.startX), Math.abs(event.clientY - drag.startY))
      // First moved after the press was due, before the timer had its turn: the word is taken here, and drawn on.
      if (drag.press && drag.start && !touchScroll && distance > 10 && event.timeStamp - drag.startedAt >= labLongPressMs(touchScroll)) {
        if (longPressRef.current) clearTimeout(longPressRef.current)
        longPressRef.current = null
        drag.press()
      }
    }
    if (!drag.selecting) {
      const distance = Math.max(Math.abs(event.clientX - drag.startX), Math.abs(event.clientY - drag.startY))
      if (drag.touch || distance < 3 || !drag.start || !onSelectRange) return
      drag.selecting = true
      setLocalSelecting(buildHighlightRange(drag.comparison ? compareParagraphs : paragraphs, drag.start, drag.start))
    }
    event.preventDefault()
    // The opening on the other leaf owns a different chapter's coordinates.
    // Resolve it explicitly instead of clamping the drag at the gutter.
    if(selectionChapters && onCrossChapterSelect && !drag.comparison && drag.start){
      const target=document.elementFromPoint?.(event.clientX,event.clientY)
      const word=wordPlaceFromTarget(target)
      const targetChapter=Number(target?.closest('[data-selection-chapter]')?.getAttribute('data-selection-chapter'))
      if(word && Number.isFinite(targetChapter) && targetChapter!==chapterNumber && !target?.closest('.lab-book-col-compare')){
        const parts=buildChapterSelection(selectionChapters,{...drag.start,chapterNumber},{...word,chapterNumber:targetChapter})
        if(parts.length>1){
          cancelEdge();drag.end=word;drag.endChapter=targetChapter
          setLocalSelecting(parts.find(p=>p.chapterNumber===chapterNumber)?.range??null)
          onCrossChapterSelecting?.(parts)
          return
        }
      }
      if(drag.endChapter!=null){drag.endChapter=undefined;onCrossChapterSelecting?.(null)}
    }
    const bounds = event.currentTarget.getBoundingClientRect()
    // Desktop turns at the outer horizontal edges. Crossing the gutter from
    // the bottom of the left leaf to the top of the right must not turn.
    const direction = labSelectionEdgeDirection(event.clientX, event.clientY, bounds, !!desktopSpread, LAB_EDGE_ZONE_PX, spreadTextRef.current)
    if (!direction) edgeArmedRef.current = true
    if (direction !== edgeDirectionRef.current) cancelEdge()
    if (direction && edgeArmedRef.current && !edgeTimerRef.current && pageTurnRef.current && !drag.comparison) {
      edgeDirectionRef.current = direction
      const advance = () => {
        if (dragRef.current !== drag || !drag.selecting) { cancelEdge(); return }
        const visible = Array.from(articleRef.current?.querySelectorAll<HTMLElement>('[data-testid="lab-word"],[data-testid="lab-opening-word"],[data-fragment-word]') || [])
          .filter(word => !word.closest('.lab-book-col-compare') && (openingOnly || !word.closest('.lab-opening-passage')))
        const edge = wordPlaceFromTarget(direction === 1 ? visible[visible.length - 1] : visible[0])
        const lastP = paragraphs.length - 1
        const atEnd = edge && (direction === 1
          ? edge.paragraphIndex === lastP && edge.wordIndex >= tokenizeHearingWords(paragraphs[lastP] || '').length - 1
          : edge.paragraphIndex === 0 && edge.wordIndex === 0)
        if (!edge || atEnd) { cancelEdge(); return }
        edgeArmedRef.current = false
        pageTurnRef.current?.(direction)
        edgeTimerRef.current = setTimeout(() => {
          if (dragRef.current !== drag) return
          const after = Array.from(articleRef.current?.querySelectorAll<HTMLElement>('[data-testid="lab-word"],[data-testid="lab-opening-word"],[data-fragment-word]') || [])
            .filter(word => !word.closest('.lab-book-col-compare') && (openingOnly || !word.closest('.lab-opening-passage')))
          const next = wordPlaceFromTarget(direction === 1 ? after[0] : after[after.length - 1])
          if (next && drag.start) {
            drag.end = next
            setLocalSelecting(buildHighlightRange(paragraphs, drag.start, next))
          }
          measureSpreadText()
          // No further turn from here: the finger must leave the zone first.
          edgeTimerRef.current = null
        }, 200)
      }
      edgeTimerRef.current = setTimeout(advance, LAB_EDGE_HOLD_MS)
    }
    const pointTarget = typeof document.elementFromPoint === 'function'
      ? document.elementFromPoint(event.clientX, event.clientY)
      : null
    const target = pointTarget || event.target as Element
    let place = wordPlaceFromTarget(target)
    const sameSide = !!(target as Element)?.closest('.lab-book-col-compare') === drag.comparison
      && (openingOnly || !(target as Element)?.closest('.lab-opening-passage'))
    // Selection follows the nearest line through whitespace, including short touch lines.
    // Keep Compare isolated; the second Read leaf still belongs to the primary.
    if (!place && sameSide) {
      // Prefer the line the finger is actually inside. Dragging to the ragged
      // end of a short last line means leaving the words behind — an
      // article-wide search can then answer with a word on the line below,
      // which is why a short trailing line was hard to capture. `sameSide`
      // has already established the column, so this line is the right one.
      const line = (target as Element)?.closest?.('.lab-hearing-line')
      if (line) place = nearestWordPlaceIn(line, event.clientX, event.clientY)
    }
    if (!place && sameSide) {
      let nearest: Element | null = null
      let best = Infinity
      for (const word of event.currentTarget.querySelectorAll('[data-testid="lab-word"],[data-testid="lab-opening-word"],[data-fragment-word]')) {
        if (!!word.closest('.lab-book-col-compare') !== drag.comparison || (!openingOnly && word.closest('.lab-opening-passage'))) continue
        const fragments = Array.from(word.getClientRects())
        for (const box of fragments.length ? fragments : [word.getBoundingClientRect()]) {
          if (!box.width || !box.height) continue
          const dx = Math.max(box.left - event.clientX, 0, event.clientX - box.right)
          const dy = Math.max(box.top - event.clientY, 0, event.clientY - box.bottom)
          const distance = dy * dy * 10000 + dx * dx
          if (distance < best) { best = distance; nearest = word }
        }
      }
      place = wordPlaceFromTarget(nearest)
    }
    const changed = place && sameSide && (place.paragraphIndex !== drag.end?.paragraphIndex || place.wordIndex !== drag.end?.wordIndex)
    if (place && sameSide) drag.end = place
    if (changed && drag.start && drag.end && onSelectRange) {
      setLocalSelecting(buildHighlightRange(drag.comparison ? compareParagraphs : paragraphs, drag.start, drag.end))
    }
  }

  const onPointerEnd = (event: React.PointerEvent) => {
    cancelEdge()
    const drag = dragRef.current
    if (!drag) return
    if (longPressRef.current) {
      clearTimeout(longPressRef.current)
      longPressRef.current = null
    }
    const deltaX = event.clientX - drag.startX
    const deltaY = event.clientY - drag.startY
    const duration = Math.max(0, event.timeStamp - drag.startedAt)
    // Held still long enough, though the page was too busy for the timer: a press all the same.
    if (drag.press && drag.start && !drag.selecting && duration >= labLongPressMs(touchScroll) && Math.abs(deltaX) <= 10 && Math.abs(deltaY) <= 10) drag.press()
    // A touch on a neighbouring chapter's text inside a spread turns by the
    // spread's zones, measured on the whole spread; a mouse keeps this
    // passage's own zones ('none': its words define).
    const spreadSurface = drag.pointerType !== 'mouse' && spreadTapZones ? spreadTapSurfaceRef?.current ?? null : null
    const turnZones = spreadSurface && spreadTapZones ? spreadTapZones : tapZones
    const surfaceRect = (spreadSurface ?? event.currentTarget).getBoundingClientRect()
    // Listening: a tap on a word moves the audio to it. It is never a lookup
    // and never a page turn; a long press (touch) or a drag (mouse) became a
    // selection above and is handled as one below.
    if (drag.seek && onSeekToWord && !drag.selecting && !selectingRange
      && Math.abs(deltaX) <= 10 && Math.abs(deltaY) <= 10
      && (drag.pointerType === 'mouse' || duration <= 500)) {
      dragRef.current = null
      setLocalSelecting(null)
      onSeekToWord(drag.seek.paragraphIndex, drag.seek.wordIndex)
      return
    }
    // A native selection inside the page (iOS can start one under a long
    // press) is a selection too: lifting the finger from it never turns.
    const nativeSelecting = drag.pointerType !== 'mouse'
      && labNativeSelectionBlocksTurn(typeof window.getSelection === 'function' ? window.getSelection() : null, articleRef.current)
    const visibleHighlights = drag.comparison ? compareHighlights : highlights
    // On the phone a saved passage takes the same tap as unmarked text. Only marker ink
    // intercepts the tap, even if a newer note or explanation covers the same words.
    const phone = newReader?.layout === 'phone' || newReader?.layout === 'sideways'
    const painted = visibleHighlights.find(mark => mark.id === drag.highlightId && mark.chapterNumber === chapterNumber)
      ?? (drag.start ? highlightAt(visibleHighlights, chapterNumber, drag.start.paragraphIndex, drag.start.wordIndex) : undefined)
    const savedHighlight = phone && isNoteMark(painted)
      ? drag.start && highlightAt(visibleHighlights.filter(mark => !isNoteMark(mark)), chapterNumber, drag.start.paragraphIndex, drag.start.wordIndex)
      : painted
    const savedAiPassage = !phone && !!nrMarking && !drag.comparison && !!drag.start
      && (nrAiAt.has(`${drag.start.paragraphIndex}:${drag.start.wordIndex}`) || nrInAi(drag.start.paragraphIndex, drag.start.wordIndex))
    // Precedence, decided once and used by everything below: a click or tap
    // that lands in a live page-turn zone turns the page and does nothing
    // else. It must never also open a word definition — one click cannot both
    // turn the page and pop a card. Where the pointer has visible
    // previous/next buttons the zones are off (`tapZones` is 'none'), so a
    // mouse click on a word anywhere on the page still defines it.
    // A picture fills the phone's column: its outer thirds turn, its middle opens it. On a wider page a tap opens it.
    const tap = onPageTurn
      && (!drag.figure || newReader?.layout === 'phone' && drag.figure.matches('.is-inline'))
      && !savedHighlight
      && !savedAiPassage
      && labTapTurnAllowed(turnZones, drag.pointerType)
      && !selectingRange
      && !drag.selecting
      && !nativeSelecting
      && Math.abs(deltaX) <= 10
      && Math.abs(deltaY) <= 10
      && duration <= 500
      // A word may stand a little past the text's edge: a tap on it there is a tap at the page's edge.
      ? labTapPageDirection(phone ? Math.max(surfaceRect.left, Math.min(surfaceRect.right, event.clientX)) : event.clientX, surfaceRect.left, surfaceRect.width)
      : null
    const wordTap = newReader && drag.touch && !selectingRange && !nativeSelecting && duration <= 500
    if (tap == null && (wordTap || drag.pointerType === 'mouse' || savedHighlight || savedAiPassage) && !drag.selecting && drag.start && onSelectRange
      && Math.abs(deltaX) < (wordTap ? 10 : 3) && Math.abs(deltaY) < (wordTap ? 10 : 3)) {
      const range = buildHighlightRange(drag.comparison ? compareParagraphs : paragraphs, drag.start, drag.start)
      dragRef.current = null
      setLocalSelecting(null)
      if (range?.text.trim()) {
        if (savedHighlight) onSelectRange(range, event.clientX, event.clientY, drag.comparison ? 'compare' : undefined, 'lookup', savedHighlight.id)
        else {
          const { clientX, clientY } = event
          const look = () => onSelectRange(range, clientX, clientY, drag.comparison ? 'compare' : undefined, phone ? 'word' : 'lookup')
          // With the 3D book a word waits a moment for a second click, so that taking the paragraph asks for no definition:
          // 50 ms (Anders, 1 Jan 2027: 260 ms made every word feel slow). A second click after that takes the paragraph in
          // place of the word (widerRef).
          if (drag.pointerType === 'mouse' && book3dUp()) { if (!nrMarking?.nrTakeDismissClick()) lookRef.current = window.setTimeout(look, WORD_WAIT_MS) }
          else look()
        }
      }
      return
    }
    const swipe = onPageTurn && !selectingRange && !drag.selecting && !nativeSelecting
      ? labSwipeTurnDirection({ deltaX, deltaY, durationMs: duration, vertical: verticalPageSwipe, pointerType: drag.pointerType })
      : null
    const direction = swipe ?? tap
    if (direction != null) {
      dragRef.current = null
      setLocalSelecting(null)
      if (drag.figure) swallowClick()
      onPageTurn?.(direction)
      return
    }
    if (!drag.selecting) {
      dragRef.current = null
      setLocalSelecting(null)
      const centeredTap = !selectingRange
        && !drag.figure
        && !!onToggleControls
        && Math.abs(deltaX) <= 10
        && Math.abs(deltaY) <= 10
        && duration <= 500
        && tap == null
      if (centeredTap) onToggleControls()
      return
    }
    finishPointerSelection(event)
  }

  // With the 3D book: a second click takes the paragraph, one more the chapter (Anders, 30 Dec 2026). The first click's
  // own word menu may close on the second press, so this hears the click before any surface can keep it.
  const widerRef = useRef<((event: MouseEvent) => void) | null>(null)
  const lookRef = useRef(0)
  widerRef.current = event => {
    // The page holds the pointer while pressed, so the click names the page: the word is what lies under it.
    const target = document.elementFromPoint?.(event.clientX, event.clientY) ?? event.target as Element
    if (!onSelectRange || hearing || inertWords || target.closest?.('.lab-passage') !== articleRef.current || target.closest('button, a, [data-nr-b3-lift]')) return
    const comparison = !!target.closest('.lab-book-col-compare')
    const source = comparison ? compareParagraphs : paragraphs
    const line = target.closest('.lab-hearing-line')
    const place = wordPlaceFromTarget(target) ?? (line && nearestWordPlaceIn(line, event.clientX, event.clientY))
    if (!place || !source?.length) return
    const whole = event.detail > 2, last = whole ? source.length - 1 : place.paragraphIndex
    const range = buildHighlightRange(source, { paragraphIndex: whole ? 0 : last, wordIndex: 0 }, { paragraphIndex: last, wordIndex: Math.max(0, tokenizeHearingWords(source[last]).length - 1) })
    if (range) onSelectRange(range, event.clientX, event.clientY, comparison ? 'compare' : undefined)
  }
  useEffect(() => {
    if (!book3dOn()) return
    const press = () => window.clearTimeout(lookRef.current)
    const wider = (event: MouseEvent) => {
      if (event.detail < 2 || event.button !== 0 || !book3dUp()) return
      press()
      queueMicrotask(() => widerRef.current?.(event))
    }
    // A press, a key or a swipe may turn the page: the word asked about is no longer there.
    for (const type of ['pointerdown', 'keydown', 'wheel'] as const) window.addEventListener(type, press, { capture: true, passive: true })
    window.addEventListener('click', wider, true)
    return () => { press(); for (const type of ['pointerdown', 'keydown', 'wheel'] as const) window.removeEventListener(type, press, true); window.removeEventListener('click', wider, true) }
  }, [])

  const onPointerCancel = () => {
    onCrossChapterSelecting?.(null)
    cancelEdge()
    if (longPressRef.current) clearTimeout(longPressRef.current)
    longPressRef.current = null
    dragRef.current = null
    setLocalSelecting(null)
  }

  // A transcript's turns: the time muted and the speaker bold (display only).
  const transcript = useMemo(() => transcriptTurns(paragraphs), [paragraphs])
  const footnotesAt = useMemo(() => {
    const at = new Map<string, PlacedFootnote[]>()
    for (const note of footnotes ?? []) at.set(`${note.paragraphIndex}:${note.wordIndex}`, [...(at.get(`${note.paragraphIndex}:${note.wordIndex}`) ?? []), note])
    return at
  }, [footnotes])
  const onFootnoteRef = useRef(onFootnote)
  onFootnoteRef.current = onFootnote
  // `stableWords`: what every line's words take from the passage besides its marks, selection, spoken word and footnotes.
  // A new key re-renders every line.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableLinesKey = useMemo(() => ++stableLinesEpoch, [paragraphs, readingPage, chapterNumber, plannedHyphens, compare, alignCompare, onOpenFigure, transcript])
  const footnotesInParagraph = useMemo(() => {
    const at = new Map<number, string>()
    for (const note of footnotes ?? []) at.set(note.paragraphIndex, `${at.get(note.paragraphIndex) ?? ''}${note.id}:${note.wordIndex}:${note.number};`)
    return at
  }, [footnotes])
  const renderReadingLines = (pageLines: ReturnType<typeof readingPageLines>, secondary = false, ownChapter = true, stable = false) => {
    // Verse-paired Compare lays each primary line in its own grid row, so
    // lines are never joined there; a joined BSB line only sits tight.
    const gridRows = alignCompare && compare
    // Single-edition pages paint the hyphenation the paginator measured them with.
    // Only a page the phone's paginator laid out with its hyphen plan paints it.
    const usePlans = plannedHyphens && !compare
    const lineParagraph = (lineIndex: number) => pageLines[lineIndex].paragraphIndex ?? readingPage?.paragraphIndex ?? 0
    const slices = pageLines.map(lineSlice)
    const lineBody = (lineIndex: number) => {
                const line = pageLines[lineIndex]
                const paragraphIndex = lineParagraph(lineIndex)
                const wordBase = line.from ?? readingPage?.from ?? 0
                return renderWordGroups(line.words, (word, wordIndex, spacing) => {
                      const absoluteWord = wordBase + wordIndex
                      const mark = highlightAt(highlights, chapterNumber, paragraphIndex, absoluteWord)
                      const color = mark?.color ?? null
                      const selecting = !((localSelecting && dragRef.current?.comparison) || (!localSelecting && selectingComparison)) && activeSelecting
                        && wordInHighlightRange(activeSelecting, paragraphIndex, absoluteWord)
                      const inlineRole = inlineHearingPaint
                        ? followWordRole(follow, paragraphIndex, absoluteWord)
                          ?? (follow.kind === 'paragraph' ? (paragraphIndex < follow.paragraphIndex ? 'spoken' : paragraphIndex > follow.paragraphIndex ? 'upcoming' : null) : null)
                        : null
                      // The page-edge fragment is decoration, not a word: no
                      // index, no test id, no selection, hidden from assistive
                      // technology, and its hyphen is drawn by CSS. Nothing
                      // that reads words or offsets can see it.
                      if (word.fragment) {
                        return (
                          <span
                            key={`${lineIndex}-${wordIndex}`}
                            className={`${labFragmentClass(word.text)} ${labHighlightCssClass(color, selecting)}${inlineRole && (playing || inlineRole === 'current') ? ` is-${inlineRole}` : ''}`}
                            data-testid="lab-word-fragment"
                            data-fragment-paragraph={paragraphIndex}
                            data-fragment-word={absoluteWord}
                            data-highlight-id={mark?.id}
                            aria-hidden="true"
                          >
                            {spacing}
                            {word.text}
                          </span>
                        )
                      }
                      return (
                        <Fragment key={`${lineIndex}-${wordIndex}`}>
                        <span
                          className={`${labHighlightCssClass(color, selecting)}${inlineRole && (playing || inlineRole === 'current') ? ` is-${inlineRole}` : ''}${isFigureToken(word.text) ? ' lab-figure-word' : ''}${transcriptWordClass(transcript, paragraphIndex, absoluteWord)}`}
                          data-testid={wordTestId}
                          data-paragraph-index={paragraphIndex}
                          data-word-index={absoluteWord}
                          data-highlight-id={mark?.id}
                          data-selection-word={selecting ? activeSelecting?.lookupWord : undefined}
                          {...(newReader && mark ? wordAttributes(mark, nrOpenMark) : null)}
                          {...(nrMarking && !nrMarking.isNoteMark(mark) && nrAiRanges.length && nrInAi(paragraphIndex, absoluteWord) ? { 'data-nr-ai': '' } : null)}
                          {...(nrMarking && !nrMarking.isNoteMark(mark) && nrInOpenAi(paragraphIndex, absoluteWord) ? { 'data-nr-ai-open': '' } : null)}
                        >
                          {spacing}
                          {newReader && inlineRole === 'current'
                            // The new reader names the spoken word for its checks and draws the wash on it (STATE-PAGE.md § 6; rule 13.5).
                            ? <span className="nr-audio-word" data-testid="nr-audio-word" data-anchor-id="audio">{renderWordText(word.text, word.emphasis, paragraphs[paragraphIndex], absoluteWord, usePlans ? plannedBreak(paragraphs[paragraphIndex], absoluteWord, word.text) : undefined, onOpenFigure, newReader ? { initial: nrVerseOneInitialWord(paragraphs[paragraphIndex], paragraphIndex, absoluteWord) } : undefined)}</span>
                            : nrMarking && mark && paragraphIndex === mark.paragraphIndex && absoluteWord === mark.fromWord && nrAiAt.has(`${paragraphIndex}:${absoluteWord}`) && !nrMarking.isNoteMark(mark)
                            // A highlight over a saved AI card's first word: both marks name it, the AI's inside the highlight's, so its underline stays.
                            ? <span {...nrMarking.markAttributes(mark)}><span data-testid="nr-mark" data-anchor-id={nrAiAt.get(`${paragraphIndex}:${absoluteWord}`)} data-kind="ai" className="nr-ai-first">{renderWordText(word.text, word.emphasis, paragraphs[paragraphIndex], absoluteWord, usePlans ? plannedBreak(paragraphs[paragraphIndex], absoluteWord, word.text) : undefined, onOpenFigure, newReader ? { initial: nrVerseOneInitialWord(paragraphs[paragraphIndex], paragraphIndex, absoluteWord) } : undefined)}</span></span>
                            : nrMarking && mark && paragraphIndex === mark.paragraphIndex && absoluteWord === mark.fromWord
                            ? <span {...nrMarking.markAttributes(mark)}>{renderWordText(word.text, word.emphasis, paragraphs[paragraphIndex], absoluteWord, usePlans ? plannedBreak(paragraphs[paragraphIndex], absoluteWord, word.text) : undefined, onOpenFigure, newReader ? { initial: nrVerseOneInitialWord(paragraphs[paragraphIndex], paragraphIndex, absoluteWord) } : undefined)}</span>
                            : nrMarking && nrAiAt.has(`${paragraphIndex}:${absoluteWord}`)
                            ? <span data-testid="nr-mark" data-anchor-id={nrAiAt.get(`${paragraphIndex}:${absoluteWord}`)} data-kind="ai" className="nr-ai-first">{renderWordText(word.text, word.emphasis, paragraphs[paragraphIndex], absoluteWord, usePlans ? plannedBreak(paragraphs[paragraphIndex], absoluteWord, word.text) : undefined, onOpenFigure, newReader ? { initial: nrVerseOneInitialWord(paragraphs[paragraphIndex], paragraphIndex, absoluteWord) } : undefined)}</span>
                            : renderWordText(word.text, word.emphasis, paragraphs[paragraphIndex], absoluteWord, usePlans ? plannedBreak(paragraphs[paragraphIndex], absoluteWord, word.text) : undefined, onOpenFigure, newReader ? { initial: nrVerseOneInitialWord(paragraphs[paragraphIndex], paragraphIndex, absoluteWord) } : undefined)}
                        </span>
                        {ownChapter && footnotesAt.get(`${paragraphIndex}:${absoluteWord}`)?.map(note => (
                          <span key={note.id} className="lab-footnote-anchor">
                            <button type="button" className="lab-footnote-mark" data-testid="lab-footnote-mark" data-footnote-id={note.id} onClick={event => onFootnoteRef.current?.(note, event.currentTarget)}>{note.number}</button>
                          </span>
                        ))}
                        </Fragment>
                      )
                    }, { text: paragraphs[paragraphIndex], from: wordBase }, (spacing, wordIndex) => {
                      if (!spacing || wordIndex <= 0) return spacing
                      // The new reader: the space before a later word of a saved AI card's passage carries its underline
                      // (and its wash while the card is open), so the line runs on between the words (F026, F088).
                      // A highlight over the passage keeps it (owner, 16 Dec 2026); a note's own underline replaces it.
                      const aiGap = !!nrMarking && !!nrAiRanges.length && nrInAi(paragraphIndex, wordBase + wordIndex) && !nrMarking.isNoteMark(highlightAt(highlights, chapterNumber, paragraphIndex, wordBase + wordIndex))
                      const aiAttributes = aiGap ? { 'data-nr-ai': '', ...(nrInOpenAi(paragraphIndex, wordBase + wordIndex) ? { 'data-nr-ai-open': '' } : null) } : null
                      if (!markedGaps) return aiAttributes ? <span {...aiAttributes}>{spacing}</span> : spacing
                      const absoluteWord = wordBase + wordIndex
                      const previousWord = absoluteWord - 1
                      const mark = highlightAt(highlights, chapterNumber, paragraphIndex, absoluteWord)
                      const color = mark?.color ?? null
                      const previousColor = highlightColorAt(highlights, chapterNumber, paragraphIndex, previousWord)
                      const onPrimary = !((localSelecting && dragRef.current?.comparison) || (!localSelecting && selectingComparison))
                      const selecting = !!activeSelecting && onPrimary && wordInHighlightRange(activeSelecting, paragraphIndex, absoluteWord)
                      const previousSelecting = !!activeSelecting && onPrimary && wordInHighlightRange(activeSelecting, paragraphIndex, previousWord)
                      const className = labHighlightGapCssClass(color, selecting, previousColor, previousSelecting)
                      return className || aiAttributes ? <span className={className || undefined} data-highlight-id={mark?.id} {...aiAttributes}>{spacing}</span> : spacing
                    }, nrVerseLines ? start => nrVerseLines(paragraphIndex, start) : undefined)
    }
    // A stable line is painted again only when its signature changes: the marks on its paragraph (in order: the topmost
    // owns a word), the selection over it, the spoken word while narration paints the text, and its footnotes.
    let body: (lineIndex: number) => ReactNode = lineBody
    if (stable) {
      const marksIn = new Map<number, string>()
      for (const mark of highlights) {
        if (mark.chapterNumber !== chapterNumber) continue
        for (let index = mark.paragraphIndex; index <= mark.endParagraphIndex; index++) {
          marksIn.set(index, `${marksIn.get(index) ?? ''}${mark.id}:${mark.color}:${mark.paragraphIndex}:${mark.fromWord}:${mark.endParagraphIndex}:${mark.toWord}${newReader ? `:${markSignature(mark, nrOpenMark)}${nrMarking ? ':m' : ''}` : ''};`)
        }
      }
      const onPrimary = !((localSelecting && dragRef.current?.comparison) || (!localSelecting && selectingComparison))
      const selected = activeSelecting && onPrimary ? activeSelecting : null
      const selectedKey = selected ? `${selected.paragraphIndex}:${selected.fromWord}:${selected.endParagraphIndex}:${selected.toWord}:${selected.lookupWord ?? ''}` : ''
      const spoken = inlineHearingPaint ? `${JSON.stringify(follow)}:${playing}` : ''
      body = (lineIndex: number) => {
        const paragraphIndex = lineParagraph(lineIndex)
        const inSelection = selected && paragraphIndex >= selected.paragraphIndex && paragraphIndex <= selected.endParagraphIndex
        const signature = `${stableLinesKey}|${lineIndex}|${paragraphIndex}|${marksIn.get(paragraphIndex) ?? ''}${nrMarking ? `${nrAiIn.get(paragraphIndex) ?? ''}${nrOpenAi && paragraphIndex >= nrOpenAi.paragraphIndex && paragraphIndex <= nrOpenAi.endParagraphIndex ? `open:${nrOpenAi.id}` : ''}` : ''}|${inSelection ? selectedKey : ''}|${spoken}|${ownChapter ? footnotesInParagraph.get(paragraphIndex) ?? '' : ''}`
        return <StableLine signature={signature} render={() => lineBody(lineIndex)} />
      }
    }
    return proseRuns(paragraphs, slices, !gridRows).map((run) => {
                const lineIndex = run[0]
                const paragraphIndex = lineParagraph(lineIndex)
                const anyParagraph = (test: (index: number) => boolean) => run.some(index => test(lineParagraph(index)))
                return (
                  <p
                    key={lineIndex}
                    id={secondary ? undefined : `lab-p-${paragraphIndex}`}
                    className={[
                      'lab-hearing-line' + paragraphKindClass(paragraphs[paragraphIndex], pageLines[lineIndex].from ?? readingPage?.from) + hyphenPlanClass(paragraphs[paragraphIndex], usePlans),
                      gridRows && sliceJoinsPrevious(paragraphs, slices[lineIndex - 1], slices[lineIndex]) ? 'is-joined-row' : '',
                      inlineHearingPaint && follow.kind === 'paragraph' && anyParagraph(index => follow.paragraphIndex === index) ? 'is-paragraph-current' : '',
                      runContinuesParagraph(paragraphs, pageLines, run, !gridRows) ? 'is-continued' : '',
                      unprintedClass(paragraphs, pageLines, run, readingPage?.paragraphIndex ?? 0).trim(),
                      anyParagraph(index => markedIndexes.has(index)) ? 'is-marked' : '',
                      anyParagraph(index => focusParagraph === index) ? 'is-focus' : '',
                      anyParagraph(index => discussedParagraph === index) ? 'is-discussed' : '',
                    ].filter(Boolean).join(' ')}
                    style={gridRows ? { gridColumn: 1, gridRow: lineIndex + 1 } : undefined}
                    data-follow-granularity={inlineHearingPaint ? followGranularityAttr(followParagraphs, paragraphIndex) : undefined}
                    {...(nrParagraph(paragraphIndex, (pageLines[lineIndex].from ?? readingPage?.from ?? 0) > 0) ?? {})}
                  >
                    {nrMarking && (pageLines[lineIndex].from ?? readingPage?.from ?? 0) > 0
                      ? nrMarking.paragraphPrefix(paragraphs[paragraphIndex] ?? '', pageLines[lineIndex].from ?? readingPage?.from ?? 0)
                      : null}
                    {joinedLines(run, body, index => ({
                      id: secondary ? undefined : `lab-p-${lineParagraph(index)}`,
                      'data-follow-granularity': inlineHearingPaint ? followGranularityAttr(followParagraphs, lineParagraph(index)) : undefined,
                    }))}
                  </p>
                )
              })
  }

  if (openingOnly) return <div
    ref={articleRef as React.RefObject<HTMLDivElement>}
    className={`lab-opening-passage owns-text-selection${appliedSelection ? ' has-applied-selection' : ''}`}
    data-chapter-number={chapterNumber}
    data-selection-chapter={selectionChapters ? chapterNumber : undefined}
    tabIndex={keyboardSelection && onSelectRange ? 0 : undefined}
      onKeyDown={event => {
        if (!keyboardSelection || !onSelectRange || hearing || !(event.key === 'F10' && event.shiftKey)) return
        event.stopPropagation()
        const selection = window.getSelection()
        const anchor = selection?.anchorNode?.nodeType === Node.TEXT_NODE ? selection.anchorNode.parentElement : selection?.anchorNode as Element | null
        const focus = selection?.focusNode?.nodeType === Node.TEXT_NODE ? selection.focusNode.parentElement : selection?.focusNode as Element | null
        if (!anchor || !focus || !event.currentTarget.contains(anchor) || !event.currentTarget.contains(focus)) return
        const start = wordPlaceFromTarget(anchor), end = wordPlaceFromTarget(focus)
        const comparison = !!anchor.closest('.lab-book-col-compare')
        if (!start || !end || comparison !== !!focus.closest('.lab-book-col-compare')) return
        const range = buildHighlightRange(comparison ? compareParagraphs : paragraphs, start, end)
        if (!range) return
        event.preventDefault(); event.stopPropagation()
        const rect = focus.getBoundingClientRect()
        onSelectRange(range, rect.left, rect.bottom, comparison ? 'compare' : undefined)
      }}
    onPointerDown={event => { event.stopPropagation(); onPointerDown(event) }}
    onPointerMove={event => { event.stopPropagation(); onPointerMove(event) }}
    onPointerUp={event => { event.stopPropagation(); onPointerEnd(event) }}
    onPointerCancel={event => { event.stopPropagation(); onPointerCancel() }}
    onContextMenu={event => { event.stopPropagation(); if (onSelectRange) event.preventDefault() }}
  >{renderReadingLines(readingLines, true, false)}</div>

  return (
    <article
      ref={articleRef}
      style={pendingLayout ? { visibility: 'hidden' } : undefined}
      className={[
        'lab-passage',
        'lab-book',
        'is-reading',
        appliedSelection ? 'has-applied-selection' : '',
        // An inert chapter keeps the class it has as the reader's own: its words are not restyled when it changes role.
        !hearing && (onSelectRange || inertWords) ? 'owns-text-selection' : '',
        touchScroll ? 'is-touch-scroll' : '',
        verticalPageSwipe ? 'has-vertical-swipe' : '',
        hearing && !browseWhileListening ? 'is-hearing' : '',
        (followActive || inlineHearingPaint) && linesFollow.kind === 'paragraph' ? 'has-paragraph-follow' : '',
        inlineHearingPaint ? 'is-inline-hearing' : '',
        browseWhileListening ? 'is-browse-listen' : '',
        dimmed ? 'is-dimmed' : '',
        compare ? 'is-compare' : '',
        desktopSpread ? 'is-spread' : '',
        chapterEnd ? 'has-chapter-end' : '',
        endOverflow ? 'has-overflowing-end' : '',
        alignCompare && compare ? 'is-aligned-compare' : '',
        peek ? 'is-peek' : '',
      ].filter(Boolean).join(' ')}
      data-testid={inertWords ? undefined : 'lab-book'}
      data-chapter-number={inertWords ? chapterNumber : undefined}
      data-selection-chapter={selectionChapters ? chapterNumber : undefined}
      data-selection-extends={extendableSelection() ? '' : undefined}
      data-passage-mode={mode}
      tabIndex={keyboardSelection && onSelectRange ? 0 : undefined}
      aria-keyshortcuts={keyboardSelection && onSelectRange ? 'Shift+F10' : undefined}
      onKeyDown={event => {
        if (!keyboardSelection || !onSelectRange || hearing || !(event.key === 'F10' && event.shiftKey)) return
        const selection = window.getSelection()
        const anchor = selection?.anchorNode?.nodeType === Node.TEXT_NODE ? selection.anchorNode.parentElement : selection?.anchorNode as Element | null
        const focus = selection?.focusNode?.nodeType === Node.TEXT_NODE ? selection.focusNode.parentElement : selection?.focusNode as Element | null
        if (!anchor || !focus || !event.currentTarget.contains(anchor) || !event.currentTarget.contains(focus)) return
        const start = wordPlaceFromTarget(anchor), end = wordPlaceFromTarget(focus)
        const comparison = !!anchor.closest('.lab-book-col-compare')
        if (!start || !end || comparison !== !!focus.closest('.lab-book-col-compare')) return
        const range = buildHighlightRange(comparison ? compareParagraphs : paragraphs, start, end)
        if (!range) return
        event.preventDefault(); event.stopPropagation()
        const rect = focus.getBoundingClientRect()
        onSelectRange(range, rect.left, rect.bottom, comparison ? 'compare' : undefined)
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerCancel}
      onContextMenu={(event) => {
        if (!hearing && onSelectRange) event.preventDefault()
      }}
    >
            {showHeadline && !headInColumn && (
        <LabChapterHeading title={chapterTitle} preview={!!onPreviewChapter} busy={chapterActionsBusy} onPreview={onPreviewChapter} measuring={inertWords && !pictured} />
      )}
      <div className="lab-book-columns">
        <div className="lab-book-col" {...(nrText ?? {})}>
          {previousChapterEnding ? <>
            {isChapterFirstReadingPage(previousChapterEnding.page) && <LabChapterHeading title={previousChapterEnding.title} preview={Boolean(previousChapterEnding.onPrimer)} onPreview={previousChapterEnding.onPrimer} />}
            <LabPassage plannedHyphens={plannedHyphens} selectionChapters={selectionChapters} onCrossChapterSelect={onCrossChapterSelect} onCrossChapterSelecting={onCrossChapterSelecting} openingOnly chapterTitle={previousChapterEnding.title} chapterNumber={previousChapterEnding.chapterNumber}
              paragraphs={previousChapterEnding.paragraphs} readingPage={previousChapterEnding.page}
              compareParagraphs={EMPTY_COMPARE_PARAGRAPHS} compare={false} mode="reading" follow={{kind:'none'}} followParagraphs={[]}
              markedIndexes={new Set()} keyboardSelection={keyboardSelection} highlights={previousChapterEnding.highlights}
              selectingRange={previousChapterEnding.selectingRange} onSelectRange={previousChapterEnding.onSelectRange}
              onPageTurn={onPageTurn} tapZones="none" spreadTapZones={tapZones} spreadTapSurfaceRef={articleRef} />
            {previousChapterEnding.chapterEnd}
          </> : <>
          {headInColumn && showHeadline && <LabChapterHeading title={chapterTitle} preview={!!onPreviewChapter} busy={chapterActionsBusy} onPreview={onPreviewChapter} measuring={desktopSpread ? undefined : inertWords && !pictured} />}
          {hearing && followActive ? (
            <div className="lab-hearing" data-testid="lab-hearing">
              <div className="lab-hearing-stage" data-testid="lab-hearing-stage">
                {renderHearingWords(paragraph, linesFollow, paragraphs, followParagraphs, readingPage, chapterPages, onSeekToWord, plannedHyphens && !compare, !!newReader)}
              </div>
            </div>
          ) : hearing && !browseWhileListening ? (
            <div className="lab-hearing" data-testid="lab-hearing">
              <div className="lab-hearing-stage" data-testid="lab-hearing-stage">
                {renderPlainWords(readingLines, paragraphs, plannedHyphens && !compare)}
              </div>
            </div>
          ) : (
            <div
              className="lab-hearing-stage"
              data-testid={inertWords ? undefined : 'lab-reading-stage'}
              data-page-turn={pageTurn?.direction}
              data-page-turn-nonce={pageTurn?.nonce}
              ref={pageStageRef}
            >
              {renderReadingLines(readingLines, inertWords, !inertWords || (pictured && desktopSpread), stableWords)}
            </div>
          )}
          {!compare && (!desktopSpread || !nextReadingPage) && chapterEnd}
          </>}
        </div>
        {desktopSpread && <div className="lab-book-col lab-book-col-next" data-testid="lab-next-page-col" {...(nrText ?? {})}>
          {previousChapterEnding && showHeadline && <LabChapterHeading title={chapterTitle} preview={!!onPreviewChapter} busy={chapterActionsBusy} onPreview={onPreviewChapter} />}
          {!previousChapterEnding && !nextReadingPage && nextChapterOpening && (
            <LabChapterHeading title={nextChapterOpening.title} preview={Boolean(nextChapterOpening.onPrimer)} onPreview={nextChapterOpening.onPrimer} measuring />
          )}
          <div className="lab-hearing-stage" data-testid="lab-next-reading-stage">
            {previousChapterEnding && renderReadingLines(readingLines, true, false)}
            {!previousChapterEnding && nextReadingPage && renderReadingLines(readingPageLines(paragraphs, nextReadingPage), true)}
            {!previousChapterEnding && !nextReadingPage && nextChapterOpening && (
              <div className="lab-next-chapter-opening" data-testid="lab-next-chapter-opening">
                <LabPassage plannedHyphens={plannedHyphens} selectionChapters={selectionChapters} onCrossChapterSelect={onCrossChapterSelect} onCrossChapterSelecting={onCrossChapterSelecting} openingOnly
                  chapterTitle={nextChapterOpening.title} chapterNumber={nextChapterOpening.chapterNumber ?? chapterNumber + 1}
                  paragraphs={nextChapterOpening.paragraphs} readingPage={nextChapterOpening.page}
                  compareParagraphs={EMPTY_COMPARE_PARAGRAPHS} compare={false} mode="reading" follow={{ kind: 'none' }}
                  followParagraphs={[]} markedIndexes={new Set()} keyboardSelection={keyboardSelection}
                  highlights={nextChapterOpening.highlights ?? []} selectingRange={nextChapterOpening.selectingRange}
                  onSelectRange={nextChapterOpening.onSelectRange} onPageTurn={onPageTurn} tapZones="none"
                  spreadTapZones={tapZones} spreadTapSurfaceRef={articleRef}
                />
              </div>
            )}
          </div>
          {(previousChapterEnding || nextReadingPage) && chapterEnd}
        </div>}
        {compare && (
          <div className="lab-book-col lab-book-col-compare" data-testid="lab-compare-col">
            {readingLines.map((line, lineIndex) => {
              const source = compareParagraphs.length > 0 ? compareParagraphs : paragraphs
              const primaryIndex = line.paragraphIndex ?? readingPage?.paragraphIndex ?? 0
              const from = line.from ?? readingPage?.from ?? 0
              const compareSelecting = !!activeSelecting && !!(localSelecting ? dragRef.current?.comparison : selectingComparison)
              const pieceWords = (paragraphIndex: number, segment: { from: number; to: number }) => {
              const words = tokenizeHearingWords(source[paragraphIndex] || '')
              // A verse number with no text after it is not drawn here either, nor the space before it.
              const bare = labBareVerseMarkers(source[paragraphIndex])
              return asVerseLines(source[paragraphIndex], segment.from, words.slice(segment.from, segment.to).map((word, index) => {
                const absoluteWord = segment.from + index
                const mark = highlightAt(compareHighlights, chapterNumber, paragraphIndex, absoluteWord)
                const color = mark?.color ?? null
                const selecting = compareSelecting && wordInHighlightRange(activeSelecting!, paragraphIndex, absoluteWord)
                const previousColor = index > 0 ? highlightColorAt(compareHighlights, chapterNumber, paragraphIndex, absoluteWord - 1) : null
                const previousSelecting = index > 0 && compareSelecting && wordInHighlightRange(activeSelecting!, paragraphIndex, absoluteWord - 1)
                const gapClass = index > 0 && markedGaps ? labHighlightGapCssClass(color, selecting, previousColor, previousSelecting) : ''
                // A figure in the Compare column is named, not drawn (it is drawn beside it).
                const unprinted = bare.has(absoluteWord)
                // The new reader: verse 1's number is not printed (the initial opens the chapter; N-57), and the word after
                // it loses the letter the initial draws, as on the reading page (read-through bugs 5, 10).
                const nrText = newReader ? nrPlainWord(word.text) : word.text
                const nrHidden = !!newReader && paragraphIndex === 0 && absoluteWord === 0 && isLabVerseMarker(word.text) && labVerseMarkerDisplay(word.text) === '1'
                const nrLead = newReader && nrVerseOneInitialWord(source[paragraphIndex], paragraphIndex, absoluteWord) ? /^[“‘"'([]*[A-Za-z]/.exec(nrText)?.[0] : undefined
                const nrShown = nrLead ? <><span className="nr-first-letter">{nrLead}</span>{nrText.slice(nrLead.length)}</> : verseWordText(nrText, source[paragraphIndex])
                const shown = unprinted || nrHidden ? null : isFigureToken(word.text) ? <span className="lab-figure-ref">{figureLabel(figureFor(word.text) ?? { number: 0 })}</span> : word.emphasis ? <em>{nrShown}</em> : nrShown
                return <Fragment key={index}>{index > 0 && !unprinted && !(newReader && (nrVerseOneInitialWord(source[paragraphIndex], paragraphIndex, absoluteWord)
                  // A first word that is the initial's letter alone ("A Psalm by David"): the space after it goes with it.
                  || (nrVerseOneInitialWord(source[paragraphIndex], paragraphIndex, absoluteWord - 1) && /^[“‘"'([]*[A-Za-z]$/.test(nrPlainWord(words[absoluteWord - 1]?.text ?? ''))))) ? (gapClass ? <span className={gapClass} data-highlight-id={mark?.id}> </span> : ' ') : ''}<span className={labHighlightCssClass(color, selecting)} data-testid="lab-word" data-paragraph-index={paragraphIndex} data-word-index={absoluteWord} data-highlight-id={mark?.id} data-selection-word={selecting ? activeSelecting?.lookupWord : undefined}>{shown}</span></Fragment>
              }))
              }
              const pieceData = (paragraphIndex: number, segment: { from: number; to: number }) => ({
                'data-nr-address-lines': nrAddressCount && paragraphIndex <= nrAddressCount ? nrAddressCount : undefined,
                'data-compare-paragraph': paragraphIndex, 'data-compare-from': segment.from, 'data-compare-to': segment.to,
              })
              const renderPiece = (paragraphIndex: number, segment: { from: number; to: number }, key: number | string, style?: CSSProperties) => (
                <p key={key} className="lab-hearing-line" style={style} {...pieceData(paragraphIndex, segment)}>{pieceWords(paragraphIndex, segment)}</p>
              )
              const gridCell = alignCompare ? { gridColumn: 2, gridRow: lineIndex + 1 } : undefined
              if (verseGroupAt) {
                // Verse-paired: the compare verses this line opens, possibly
                // across several compare paragraphs, each in its own
                // coordinates, spanning the primary lines of those verses.
                const group = verseGroupAt.get(lineIndex)
                if (!group) return null
                // A BSB compare cell sets its verses as prose, as the reading column does.
                const pieces = group.pieces
                return <div key={lineIndex} className="lab-compare-cell" style={{ gridColumn: 2, gridRow: `${lineIndex + 1} / span ${group.segments.length}` }}>{proseRuns(source, pieces).map(run => run.length === 1
                  ? renderPiece(pieces[run[0]].paragraphIndex, pieces[run[0]], run[0])
                  : <p key={run[0]} className="lab-hearing-line" {...pieceData(pieces[run[0]].paragraphIndex, pieces[run[0]])}>
                    {joinedLines(run, index => pieceWords(pieces[index].paragraphIndex, pieces[index]), index => pieceData(pieces[index].paragraphIndex, pieces[index]))}
                  </p>)}</div>
              }
              const segment = alignCompare ? comparisonSegment({ paragraphIndex: primaryIndex, from, to: from + line.words.length }, paragraphs, source) : { from, to: from + line.words.length }
              if (!alignCompare && segment.to <= segment.from) return null
              return renderPiece(primaryIndex, segment, lineIndex, gridCell)
            })}
          </div>
        )}
      </div>
      {compare && chapterEnd}
      {hearing && !hideTransport && onTogglePlay && onSeek && onCycleSpeed && (
        <div className="lab-hearing-transport" data-testid="lab-hearing-transport">
          <button type="button" className="lab-text-btn" onClick={onTogglePlay} data-testid="lab-hearing-pause">
            {playing ? LAB_COPY.pause : LAB_COPY.play}
          </button>
          <button type="button" className="lab-text-btn" onClick={() => onSeek(-15)} data-testid="lab-hearing-back">
            {LAB_COPY.back15}
          </button>
          <button type="button" className="lab-text-btn" onClick={() => onSeek(15)} data-testid="lab-hearing-forward">
            {LAB_COPY.forward15}
          </button>
          <button type="button" className="lab-text-btn" onClick={onCycleSpeed} data-testid="lab-hearing-speed">
            {speed}×
          </button>
        </div>
      )}
    </article>
  )
}

/** Offscreen paint of one page so settle can measure every page without flipping. */
export function LabPageMeasurePaint(input: {
  chapterTitle: string
  chapterActions?: boolean
  paragraphs: string[]
  page: ChapterHearingPage
  hearingPaint?: boolean
}) {
  const lines = readingPageLines(input.paragraphs, input.page)
  return (
    <article className={`lab-passage lab-book is-reading${input.hearingPaint ? ' is-hearing' : ''}`}>
      {isChapterFirstReadingPage(input.page) && (
        <LabChapterHeading title={input.chapterTitle} preview={input.chapterActions} measuring />
      )}
      <div className="lab-book-columns">
        <div className="lab-book-col">
          <div className="lab-hearing-stage">
            {proseRuns(input.paragraphs, lines.map(lineSlice)).map(run => (
              <p key={run[0]} className={`lab-hearing-line${paragraphKindClass(input.paragraphs[lines[run[0]].paragraphIndex ?? input.page.paragraphIndex], lines[run[0]].from ?? input.page.from)}`}>
                {joinedLines(run, (lineIndex) => {
                  const line = lines[lineIndex]
                  return renderWordGroups(line.words, (word, wordIndex, spacing) => (
                  <span
                    key={`${lineIndex}-${wordIndex}`}
                    className={input.hearingPaint
                      ? `lab-hearing-word ${wordIndex === 0 ? 'is-current' : wordIndex < line.words.length / 2 ? 'is-spoken' : 'is-upcoming'}`
                      : 'lab-hearing-word'}
                  >
                    {spacing}
                    {renderWordText(word.text, word.emphasis, input.paragraphs[line.paragraphIndex ?? input.page.paragraphIndex], (line.from ?? input.page.from) + wordIndex)}
                  </span>
                ), lineationFor(input.paragraphs, line, input.page.paragraphIndex, input.page.from))
                })}
              </p>
            ))}
          </div>
        </div>
      </div>
    </article>
  )
}
