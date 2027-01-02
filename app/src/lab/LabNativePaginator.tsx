import { transcriptTurns } from './labTranscript'
import { poetryLineKind, proseJoins, proseRuns } from './labPoetry'
import { measureRowsState, paintRows } from './labMeasureRows'
import { LabChapterHeading } from './LabChapterHeading'
import { LabChapterEnd } from './LabChapterEnd'
import { cleanPageStarts, fitChapterEnd } from './labChapterEndPaging'
import { labBareWords, labMeasureJoinInto, labMeasureParagraphInto, labWordSpacing, measuredLineStarts, measuredTailGapEm } from './labMeasureParagraph'
import { Fragment, memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { hyphenLangForEdition, hyphenatorReady, loadHyphenator, pageEdgeBreaks } from './labHyphenate'
import {
  LAB_ORPHAN_PAGE_WORDS,
  chapterPagesCover,
  chapterPageSegments,
  chapterPageTail,
  cutPageTailTo,
  applyPaintShrink,
  isLabVerseMarker,
  labVerseMarkerDisplay,
  sameChapterPages,
  snapShrinkEndToSentence,
  segmentWordTexts,
  tokenizeHearingWords,
  type ChapterHearingPage,
  type ChapterPageSegment,
} from './labHearing'
import { labPageFitsPaint, labPageMapFitsShell, nextPaintShrinkTo } from './labChrome'
import { layoutTrace, layoutTraceOn } from './labLayoutTrace'
import { measuredDesktopPages, measuredDesktopPageSteps, type LabPaginationStart } from './LabDesktopPaginator'
import { loadedFontFaces, measuredChrome, rememberChapterMap, sharedChapterMap } from './labChapterMapCache'
import { paragraphKindClass, paragraphSetRagged, wordLink } from './labParagraphStyle'
import { planHyphenationSteps } from './labHyphenPlan'
import { figureFor, setFigureLayout } from './labFigures'
import { LabFigureView } from './LabFigure'
import { presentationLineRanges, isVerseSet, verseSpeakerEnd, isInternalVerseBreak } from './labVerseLines'
import { verseWordText } from './labVerseWord'

/**
 * Diagnostic timing for the long layout passes, read by
 * scripts/check-shakespeare-layout.mjs through a PerformanceObserver. It
 * records one user-timing entry and clears it from the buffer at once, so a
 * long session never accumulates entries; it changes no layout or scheduling.
 */
function traceLayout(name: string, start: number) {
  try {
    performance.measure(`tinct:paginator:${name}`, { start, end: performance.now() })
    performance.clearMeasures(`tinct:paginator:${name}`)
  } catch {
    // User timing is optional.
  }
}

export interface LabNativeWordPlacement {
  pageIndex: number
  paragraphIndex: number
  wordIndex: number
}

export interface LabNativePaintMeasurement {
  lastBottom: number
  chromeTop: number
  lineHeight: number
  lastLineWords: number
  scrollOverflow?: boolean
}

/**
 * The column flow is a preflight. This final correction uses the real painted
 * page, so Safari font rounding can never leave a partial line under chrome.
 */
export function shrinkNativePageAfterPaint(
  paragraphs: string[],
  pages: ChapterHearingPage[],
  pageIndex: number,
  painted: LabNativePaintMeasurement,
): ChapterHearingPage[] {
  if (labPageFitsPaint(painted)) return pages
  const page = pages[pageIndex]
  const tail = chapterPageTail(page)
  if (!page || !tail) return pages
  const segments = chapterPageSegments(page)
  // A browser-laid-out page can end with only a verse unit or one word from
  // the next paragraph. That tiny final segment may be exactly what crosses
  // the chrome boundary. Move it forward as a unit, then let the next painted
  // pass decide whether the preceding segment also needs trimming.
  if (tail.to <= tail.from + 1) {
    if (segments.length <= 1 || tail.to <= tail.from) return pages
    const next = cutPageTailTo(pages, pageIndex, tail.from)
    return sameChapterPages(next, pages) ? pages : next
  }
  const overflowPx = Math.max(0, painted.lastBottom - painted.chromeTop)
  let nextTo = nextPaintShrinkTo(tail.from, tail.to, painted.lastLineWords, overflowPx, painted.lineHeight)
  nextTo = snapShrinkEndToSentence(
    tokenizeHearingWords(paragraphs[tail.paragraphIndex] || ''),
    tail.from,
    tail.to,
    nextTo,
    Math.max(6, painted.lastLineWords || 0),
  )
  if (nextTo >= tail.to) return pages
  const next = segments.length > 1
    ? cutPageTailTo(pages, pageIndex, nextTo)
    : applyPaintShrink(pages, pageIndex, nextTo, {
        lastLineWords: painted.lastLineWords,
        overflowing: true,
      })
  return sameChapterPages(next, pages) ? pages : next
}

/**
 * Safari can leave only a word or two in the final column after a fullscreen
 * resize. Pulling words from the preceding page is always height-safe: the
 * sparse final page gains text while the full preceding page only shrinks.
 */
export function balanceNativeChapterTail(pages: ChapterHearingPage[]): ChapterHearingPage[] {
  if (pages.length < 2) return pages
  const lastIndex = pages.length - 1
  const previous = pages[lastIndex - 1]
  const last = pages[lastIndex]
  const previousSegments = chapterPageSegments(previous)
  const lastSegments = chapterPageSegments(last)
  const previousTail = previousSegments[previousSegments.length - 1]
  const lastHead = lastSegments[0]
  if (
    !previousTail
    || !lastHead
    || previousTail.paragraphIndex !== lastHead.paragraphIndex
    || previousTail.to !== lastHead.from
  ) return pages
  const lastWords = lastSegments.reduce((sum, segment) => sum + Math.max(0, segment.to - segment.from), 0)
  const previousTailWords = previousTail.to - previousTail.from
  if (lastWords <= 0 || lastWords >= LAB_ORPHAN_PAGE_WORDS) return pages
  const move = Math.min(LAB_ORPHAN_PAGE_WORDS - lastWords, Math.max(0, previousTailWords - LAB_ORPHAN_PAGE_WORDS))
  if (move <= 0) return pages

  const next = pages.slice()
  const nextPreviousSegments = previousSegments.map((segment, index) => (
    index === previousSegments.length - 1 ? { ...segment, to: segment.to - move } : segment
  ))
  const nextLastSegments = lastSegments.map((segment, index) => (
    index === 0 ? { ...segment, from: segment.from - move } : segment
  ))
  next[lastIndex - 1] = {
    ...nextPreviousSegments[0],
    segments: nextPreviousSegments.length > 1 ? nextPreviousSegments : undefined,
  }
  next[lastIndex] = {
    ...nextLastSegments[0],
    segments: nextLastSegments.length > 1 ? nextLastSegments : undefined,
  }
  return next
}

/**
 * Where the page after `page` begins: the word after its last one, carrying
 * any hyphenated opening the page already showed of that word. Null when the
 * page ends the chapter.
 */
export function labResumeAfterPage(
  page: ChapterHearingPage | undefined,
  lengths: number[],
): LabPaginationStart | null {
  const tail = chapterPageTail(page)
  if (!tail) return null
  if (tail.to < (lengths[tail.paragraphIndex] ?? 0)) {
    return {
      paragraphIndex: tail.paragraphIndex,
      wordIndex: tail.to,
      ...(tail.tailFragment != null ? { headBreak: tail.tailFragment } : {}),
    }
  }
  for (let paragraphIndex = tail.paragraphIndex + 1; paragraphIndex < lengths.length; paragraphIndex += 1) {
    if (lengths[paragraphIndex] > 0) return { paragraphIndex, wordIndex: 0 }
  }
  return null
}

/**
 * The page map after the reserved foot changes height under an open page
 * (the audio transport opening or closing). The pages up to and including
 * the one on screen are kept exactly — no word the reader is looking at
 * moves; with the transport up it simply covers that page's last line — and
 * only the rest of the chapter is laid out again, from the word after the
 * kept page, at the new height. `paginateFrom` lays out a remainder;
 * `fitEnd` reserves the chapter actions on the final leaf.
 */
export function labPagesKeepingPrefix(
  kept: ChapterHearingPage[],
  lengths: number[],
  paginateFrom: (start: LabPaginationStart) => ChapterHearingPage[],
  fitEnd?: (pages: ChapterHearingPage[]) => ChapterHearingPage[],
): ChapterHearingPage[] {
  if (kept.length === 0) return kept
  const start = labResumeAfterPage(kept[kept.length - 1], lengths)
  if (!start) return kept
  const rest = paginateFrom(start)
  if (rest.length === 0) return kept
  const pages = [...kept, ...rest]
  return fitEnd ? fitEnd(pages) : pages
}

/** Convert browser-laid-out word columns into the existing reader page contract. */
export function nativePagesFromPlacements(
  placements: LabNativeWordPlacement[],
): ChapterHearingPage[] {
  if (placements.length === 0) return []
  const lastPage = placements.reduce((max, placement) => Math.max(max, placement.pageIndex), 0)
  const pageSegments = Array.from({ length: lastPage + 1 }, () => [] as ChapterPageSegment[])

  placements.forEach((placement) => {
    const segments = pageSegments[placement.pageIndex]
    const tail = segments[segments.length - 1]
    if (tail && tail.paragraphIndex === placement.paragraphIndex && tail.to === placement.wordIndex) {
      tail.to += 1
      return
    }
    segments.push({
      paragraphIndex: placement.paragraphIndex,
      from: placement.wordIndex,
      to: placement.wordIndex + 1,
    })
  })

  const pages = pageSegments.filter(segments => segments.length > 0).map((segments) => {
    const first = segments[0]
    return {
      ...first,
      segments: segments.length > 1 ? segments : undefined,
    }
  })
  return balanceNativeChapterTail(pages)
}

function NativeWord({
  text,
  paragraphIndex,
  wordIndex,
  spacing,
  paragraph,
  bare = false,
}: {
  text: string
  paragraphIndex: number
  wordIndex: number
  spacing: string
  paragraph?: string
  /** A verse number with no text (labBareWords): its span is laid out empty, as it is painted. */
  bare?: boolean
}) {
  // A link is laid out as painted: its label, not the raw address.
  const link = wordLink(paragraph, wordIndex, text)
  const figure = figureFor(text)
  return (
    <>
      {spacing}
      <span
        className={figure ? 'lab-hearing-word lab-figure-word' : 'lab-hearing-word'}
        data-native-word="true"
        data-bare-verse={bare ? 'true' : undefined}
        data-paragraph-index={paragraphIndex}
        data-word-index={wordIndex}
      >
        {bare ? null : figure ? <LabFigureView figure={figure} /> : link ? <>{link.lead}<a className={`lab-link${link.end ? ' is-link-end' : ''}`}>{link.label}</a>{link.trail}</> : isLabVerseMarker(text) ? (
          <span className="lab-verse-mark">{labVerseMarkerDisplay(text)}</span>
        ) : verseWordText(text, paragraph)}
      </span>
    </>
  )
}

function nativeParagraphWords(text: string, paragraphIndex: number): ReactNode[] {
  const words = tokenizeHearingWords(text)
  const bare = labBareWords({ text, from: 0 })
  const rendered: Array<{ at: number; node: ReactNode }> = []
  for (let wordIndex = 0; wordIndex < words.length; wordIndex += 1) {
    const word = words[wordIndex]
    const node = (
      <NativeWord
        key={wordIndex}
        text={word.text}
        paragraphIndex={paragraphIndex}
        wordIndex={wordIndex}
        spacing={labWordSpacing(word, wordIndex, words[wordIndex - 1], bare)}
        paragraph={text}
        bare={bare?.(wordIndex)}
      />
    )
    if (isLabVerseMarker(word.text) && !bare?.(wordIndex) && words[wordIndex + 1]) {
      const nextIndex = wordIndex + 1
      rendered.push({ at: wordIndex, node: (
        <Fragment key={`verse-${wordIndex}`}>
          {labWordSpacing(word, wordIndex, words[wordIndex - 1], bare)}
          <span className="lab-verse-unit">
            <NativeWord
              text={word.text}
              paragraphIndex={paragraphIndex}
              wordIndex={wordIndex}
              spacing=""
            />
            <NativeWord
              text={words[nextIndex].text}
              paragraphIndex={paragraphIndex}
              wordIndex={nextIndex}
              spacing={labWordSpacing(words[nextIndex], nextIndex, word, bare)}
            />
          </span>
        </Fragment>
      ) })
      wordIndex = nextIndex
    } else {
      rendered.push({ at: wordIndex, node })
    }
  }
  return nativeVerseLines(text, rendered)
}

/**
 * One painted visual paragraph: a source paragraph, plus any BSB poetry lines
 * joined to it (labPoetry), each in a `lab-prose-join` span after a space --
 * the same markup the reading page paints, so the column flow places words
 * where the reader will.
 */
function NativeParagraph({ paragraphs, run }: { paragraphs: string[]; run: number[] }) {
  return <p className={`lab-hearing-line${paragraphKindClass(paragraphs[run[0]])}`} data-nr-poetry={poetryLineKind(paragraphs, run[0]) ?? undefined}>{run.map((paragraphIndex, position) => position === 0
    ? <Fragment key={paragraphIndex}>{nativeParagraphWords(paragraphs[paragraphIndex], paragraphIndex)}</Fragment>
    : <Fragment key={paragraphIndex}>{' '}<span className="lab-prose-join">{nativeParagraphWords(paragraphs[paragraphIndex], paragraphIndex)}</span></Fragment>)}</p>
}

/** Whole source paragraphs grouped into the visual paragraphs they paint as. */
function nativeRuns(paragraphs: string[]): number[][] {
  const joins = proseJoins(paragraphs)
  const runs: number[][] = []
  paragraphs.forEach((_, index) => {
    if (index > 0 && joins[index]) runs[runs.length - 1].push(index)
    else runs.push([index])
  })
  return runs
}

/**
 * Group a whole painted paragraph into one block per verse line, or leave it
 * exactly as it was for prose. The phone paints whole paragraphs, so the slice
 * always starts at word 0.
 */
function nativeVerseLines(text: string, rendered: Array<{ at: number; node: ReactNode }>): ReactNode[] {
  const ranges = presentationLineRanges(text, 0, rendered.length ? rendered[rendered.length - 1].at + 1 : 0)
  if (!ranges) return rendered.map(item => item.node)
  return ranges.map(([start, end], index) => {
    const speakerEnd = verseSpeakerEnd(text, start)
    return <span className={isVerseSet(text) ? "lab-verse-line" : "lab-speech-run"} key={`verse-line-${index}`}>
    {start < speakerEnd && <span className="lab-verse-speaker">{rendered.filter(item => item.at >= start && item.at < Math.min(end, speakerEnd)).map(item => item.node)}</span>}
    <span className="lab-verse-dialogue">{rendered.filter(item => item.at >= Math.max(start, speakerEnd) && item.at < end).map(item => item.node)}</span>
    {isInternalVerseBreak(text, end) && <span className="lab-verse-break" aria-hidden="true" />}
  </span>
  })
}

/** WebKit can report the same ready faces again while a long map is being
 * measured. A new face, including another subset of the same family, still
 * invalidates that map. Keep duplicates so a second matching face counts. */
export function loadedPageFaces(fonts: Pick<FontFaceSet, 'forEach'> | undefined): string | null {
  if (!fonts?.forEach) return null
  const loaded: string[] = []
  fonts.forEach(face => {
    if (face.status === 'loaded') loaded.push(JSON.stringify([
      face.family, face.style, face.weight, face.stretch, face.unicodeRange, face.featureSettings,
    ]))
  })
  return JSON.stringify(loaded.sort())
}

/** How often a layout that stands still (`resting`) asks whether it may go on. */
const PAGINATION_REST_MS = 120

/** Advance a layout without changing its generator or source boundaries. */
export function nativePaginationSlice<T>(steps: Generator<unknown, T>, now = () => performance.now()): IteratorResult<unknown, T> {
  const until = now() + 50
  let step = steps.next()
  while (!step.done && now() < until) step = steps.next()
  return step
}

/**
 * The column flow's pages for the words from `start` on, as stand-ins: a
 * head-first map (`headFirst` below) has its opening page exactly laid out and
 * these after it only until the rest of the chapter is, a moment later. They
 * are never shown: the reader does not turn onto a page of a head-first map.
 */
export function provisionalPagesAfter(preflight: ChapterHearingPage[], start: LabPaginationStart): ChapterHearingPage[] {
  const pages: ChapterHearingPage[] = []
  for (const page of preflight) {
    const kept: ChapterPageSegment[] = []
    for (const segment of chapterPageSegments(page)) {
      if (segment.paragraphIndex < start.paragraphIndex) continue
      if (segment.paragraphIndex === start.paragraphIndex && segment.to <= start.wordIndex) continue
      const from = segment.paragraphIndex === start.paragraphIndex ? Math.max(segment.from, start.wordIndex) : segment.from
      kept.push({
        paragraphIndex: segment.paragraphIndex,
        from,
        to: segment.to,
        ...(segment.paragraphIndex === start.paragraphIndex && from === start.wordIndex && start.headBreak != null ? { headBreak: start.headBreak } : {}),
      })
    }
    if (kept.length) pages.push({ ...kept[0], segments: kept })
  }
  return pages
}

/**
 * A head-first map's rest, read while it is still being laid out: the pages closed so far, exact, then the column
 * flow's stand-ins for the rest. `exact` counts the leading pages that are final (the full map starts with the same
 * pages). Null once the rest is published or given up.
 */
export interface LabNativeMapProgress {
  pages: ChapterHearingPage[]
  paragraphs: string[]
  exact: number
  shellHeight: number
}
export type LabNativeMapProgressReader = () => LabNativeMapProgress | null

/** A head-first map needs at least this many pages: the chapter's end fitting (fitChapterEnd) only ever changes its last page. */
const HEAD_FIRST_MIN_PAGES = 3

/** Layouts whose chapter map a paginator keeps, per paragraph list. */
const MEASURED_LAYOUTS = 4

export const LabNativePaginator = memo(function LabNativePaginator({
  chapterTitle,
  paragraphs,
  layoutKey,
  fillPages = false,
  chapterActions = false,
  hasNextChapter = false,
  editionKey,
  language,
  keepPages,
  keepShellHeight,
  headFirst = false,
  resting,
  progressRef,
  onPages,
}: {
  chapterTitle: string
  paragraphs: string[]
  layoutKey: string
  fillPages?: boolean
  chapterActions?: boolean
  hasNextChapter?: boolean
  /** Reading edition, for the hyphenation patterns a page-edge break needs. */
  editionKey?: string
  /** The book's language when the edition key does not name it (a reader's own book). */
  language?: string
  /**
   * Pages to keep verbatim at the head of the map (the reader's current page
   * and those before it) when the foot changes height under them. Only the
   * remainder is laid out at the new height. Ignored if the width changes.
   */
  keepPages?: ChapterHearingPage[]
  /**
   * How tall the reader's shell was when `keepPages` were laid out (0 or
   * absent: not known). In a shell of another height they are not kept and
   * the whole chapter is laid out: pages taken while a keyboard had the
   * window short stayed half height once it was tall again (iPhone, 26 and
   * 27 Nov 2026). Back at their own height they are kept again.
   */
  keepShellHeight?: number
  /**
   * The reader opens at this chapter's first page (a new reader, a chapter
   * start). The first map is then published as soon as its opening page is
   * laid out (`partial`), and the rest of the chapter is laid out right after
   * that page has painted, with the same layout, and published in full. The
   * opening page is the same in both: it is the first page of one layout.
   * Read when the chapter is measured, not one of its triggers.
   */
  headFirst?: boolean
  /**
   * While the rest of a head-first map is laid out, a reader of the pages it has closed so far (null otherwise). A
   * page turn reads it instead of waiting for the whole chapter or turning onto a stand-in page (owner, 11 Dec 2026, on
   * a real iPhone: "a line appears then disappears; the bottom of the page has too little text"). Reading it changes
   * nothing: it publishes no map and does not pause the layout.
   */
  progressRef?: { current: LabNativeMapProgressReader | null }
  /**
   * For a chapter nobody is reading yet (the next, or the one before): true while the reader waits for something else on
   * this page. Its layout then stands still between two slices and goes on afterwards from where it was. Never given to
   * the chapter on screen, whose map a saved place may be waiting for.
   */
  resting?: () => boolean
  /** `shellHeight`: how tall the reader's shell was when these pages were laid out (0: not measured). */
  onPages: (pages: ChapterHearingPage[], paragraphs?: string[], partial?: boolean, shellHeight?: number) => void
}) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const generationRef = useRef(0)
  // Chapter maps this paginator has measured, per paragraph list and layout.
  // Going back to a layout (Compare off, the other edition back on standby)
  // takes its map instead of laying the whole chapter out again.
  const measuredRef = useRef(new WeakMap<string[], Map<string, ChapterHearingPage[]>>())
  const headFirstRef = useRef(headFirst)
  headFirstRef.current = headFirst
  const restingRef = useRef(resting)
  restingRef.current = resting
  const hyphenLang = hyphenLangForEdition(editionKey, language)
  // Patterns arrive after the first layout. Re-measuring once they do is the
  // whole point: the first pass breaks between words, the second fills the
  // last lines. Both are correct pages, so the reader sees no error state.
  const [hyphensReady, setHyphensReady] = useState(() => (hyphenLang ? hyphenatorReady(hyphenLang) : false))
  useEffect(() => {
    if (!hyphenLang || hyphenatorReady(hyphenLang)) { setHyphensReady(!!hyphenLang && hyphenatorReady(hyphenLang)); return }
    let live = true
    void loadHyphenator(hyphenLang).then(() => { if (live) setHyphensReady(hyphenatorReady(hyphenLang)) })
    return () => { live = false }
  }, [hyphenLang])

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    let cancelled = false
    let firstFrame = 0
    let secondFrame = 0
    let publishedPages: ChapterHearingPage[] | null = null
    // The published map is a head-first one: its full map is always published, even if equal.
    let publishedPartial = false
    // The kept pages were laid out at this width; a different width (a
    // rotation) invalidates them and the whole chapter is laid out again.
    let keepWidth: number | null = null
    // The rest of a head-first map, waiting for its opening page to paint.
    let rest: { frame: number; timer: number } | null = null
    const cancelRest = () => {
      if (!rest) return
      cancelAnimationFrame(rest.frame)
      window.clearTimeout(rest.timer)
      rest = null
    }

    let measurement: Generator<unknown, void> | null = null
    let measureTimer = 0
    // The stage is laid out only while it is measured (lab.css, the new reader only): between measurements its
    // thousands of words are skipped by every restyle (a theme, the text size), and the page map is the same.
    let suspendedFlow: HTMLElement | null = null
    const stageMeasuring = (on: boolean) => {
      // Restore even on a restart while is-measuring is already set.
      if (suspendedFlow) {
        suspendedFlow.style.removeProperty('display')
        suspendedFlow = null
      }
      if (on === host.classList.contains('is-measuring')) return
      host.classList.toggle('is-measuring', on)
      // Lay the stage out now, so a font only its words use starts loading before `document.fonts.ready` is read.
      if (on) void host.querySelector('[data-native-page-flow]')?.getBoundingClientRect()
    }
    const cancelMeasurement = () => {
      window.clearTimeout(measureTimer)
      measurement?.return()
      measurement = null
    }
    const measure = function* (): Generator<unknown, void> {
      if (cancelled) return
      const columnAt = performance.now()
      const flow = host.querySelector('[data-native-page-flow]') as HTMLElement | null
      if (!flow) return
      const pageWidth = flow.getBoundingClientRect().width
      if (pageWidth <= 1) return
      const flowLeft = flow.getBoundingClientRect().left
      // The shell this map is laid out in: pages kept from a shell of another height do not belong in it.
      const shellHeight = host.closest('.lab')?.getBoundingClientRect().height ?? 0
      const keepFits = labPageMapFitsShell(keepShellHeight, shellHeight)
      // The layout trace (labLayoutTrace.ts): the box this map was laid out in.
      let tracePageHeight: number | null = null
      const traceMap = layoutTraceOn()
        ? (how: string, list: ChapterHearingPage[], partial = false) => {
            const box = host.getBoundingClientRect()
            layoutTrace('native-map', { how, partial, n: list.length, pw: Math.round(pageWidth), ph: tracePageHeight, hostTop: Math.round(box.top), hostH: Math.round(box.height), hostBottom: Math.round(box.bottom), key: layoutKey.split(':')[0],
              shell: Math.round(shellHeight), ...(keepPages?.length ? { keep: keepPages.length, keepShell: Math.round(keepShellHeight ?? 0), keepFits } : {}) })
          }
        : null
      const wordNodes = flow.querySelectorAll<HTMLElement>('[data-native-word="true"]')
      const placements: LabNativeWordPlacement[] = []
      wordNodes.forEach((node) => {
        const paragraphIndex = Number(node.dataset.paragraphIndex)
        const wordIndex = Number(node.dataset.wordIndex)
        const rect = [...node.getClientRects()].find(item => item.width > 0 && item.height > 0)
        if (!Number.isInteger(paragraphIndex) || !Number.isInteger(wordIndex)) return
        // A verse number with no text has no ink to place: it goes with the word before it.
        if (!rect && node.dataset.bareVerse) {
          placements.push({ pageIndex: placements.length ? placements[placements.length - 1].pageIndex : 0, paragraphIndex, wordIndex })
          return
        }
        if (!rect) return
        placements.push({
          pageIndex: Math.max(0, Math.floor((rect.left - flowLeft + 0.5) / pageWidth)),
          paragraphIndex,
          wordIndex,
        })
      })
      traceLayout('column-map', columnAt)
      let pages = nativePagesFromPlacements(placements)
      let traceHow = fillPages ? 'full' : 'columns'
      if (fillPages) {
        // All column rectangles have been read. The separate fragment surface
        // does the rest. Leaving thousands of offscreen words in layout makes
        // WebKit reflow the chapter on every single paragraph trial.
        if (host.closest('[data-new-reader="1"]')) {
          suspendedFlow = flow
          flow.style.display = 'none'
        }
        // The column flow keeps whole words together. The visible leaf allows
        // hyphenation, so that conservative map can leave several lines empty.
        // Fit actual leaf fragments offscreen, once per layout, before exposing
        // the map. Navigation then only selects a page; it never grows it live.
        const surface = host.querySelector<HTMLElement>('[data-native-fragment-surface]')!
        const header = surface.querySelector<HTMLElement>('.lab-passage-header')!
        const stage = surface.querySelector<HTMLElement>('.lab-hearing-stage')!
        const sourceWords = paragraphs.map(tokenizeHearingWords)
        // The book's own dashes break at a page edge from the first pass, as
        // the browser breaks them inside a page; dictionary breaks join once
        // the patterns land.
        const breakLang = hyphenLang && hyphensReady ? hyphenLang : null
        // A heading, label or index line is never hyphenated: at a page edge only its own dashes break.
        const wordBreaks = (paragraphIndex: number, wordIndex: number) => pageEdgeBreaks(
          sourceWords[paragraphIndex]?.[wordIndex]?.text ?? '', paragraphSetRagged(paragraphs[paragraphIndex]) ? null : breakLang, true,
        )
        const end = surface.querySelector<HTMLElement>('.lab-chapter-end')
        // The block holding the last segment's words in the latest trial.
        let tailBlock = null as Element | null
        // The trial on the stage: asking about the same page again (its line
        // starts, its last line's spacing, right after fitting it) reads that
        // layout instead of building it again.
        let onStage = ''
        // The furthest paragraph any trial has laid out.
        let reached = 0
        const stageRows = measureRowsState()
        const paint = (segments: ChapterPageSegment[], first: boolean, withEnd: boolean) => {
          for (const segment of segments) reached = Math.max(reached, segment.paragraphIndex)
          const trial = JSON.stringify([segments, first, withEnd])
          if (trial === onStage && stage.isConnected) return
          onStage = trial
          if (end) end.hidden = !withEnd
          header.hidden = !first
          // Rows this trial shares with the one on the stage stay painted (labMeasureRows).
          const runs = proseRuns(paragraphs, segments)
          const blocks = paintRows(stage, stageRows, runs.map(run => ({ key: JSON.stringify(run.map(index => segments[index])), build: () => {
            const p = document.createElement('p')
            p.className = 'lab-hearing-line'
            // LabPassage draws a continued paragraph flush left in the new reader.
            // Only the first segment determines the indent of a joined prose run.
            if (segments[run[0]].from > 0) p.dataset.nrResumed = 'true'
            run.forEach((index, position) => {
              const segment = segments[index]
              const words = segmentWordTexts(sourceWords[segment.paragraphIndex], segment)
              const lineation = { text: paragraphs[segment.paragraphIndex], from: segment.from }
              const turn = transcriptTurns(paragraphs)?.get(segment.paragraphIndex)
              if (position === 0) labMeasureParagraphInto(p, words, lineation, { plans: true, turn })
              else labMeasureJoinInto(p, words, lineation, { plans: true, turn })
            })
            return p
          } })))
          const last = blocks[blocks.length - 1]
          tailBlock = last ? (runs[runs.length - 1].length > 1 ? last.lastElementChild : last) : null
        }
        const lineStarts = (segments: ChapterPageSegment[], first: boolean) => {
          const tail = segments[segments.length - 1]
          if (!tail) return null
          paint(segments, first, false)
          return tailBlock ? measuredLineStarts(tailBlock, tail.from) : null
        }
        const tailGap = (segments: ChapterPageSegment[], first: boolean) => {
          if (!segments.length) return null
          paint(segments, first, false)
          const block = tailBlock?.closest('.lab-hearing-line') ?? null
          return block ? measuredTailGapEm(block) : null
        }
        const fits = (segments: ChapterPageSegment[], first: boolean, withEnd = false) => {
          paint(segments, first, withEnd)
          // The last word with ink: a verse number with no text paints nothing, so it ends no page.
          const painted = [...stage.querySelectorAll('.lab-hearing-word:not([data-bare-verse]), .lab-word-fragment')]
          const last = painted[painted.length - 1]
          const onlyBare = !last && !!stage.querySelector('[data-bare-verse]')
          const lastBottom = last ? Math.max(...[...last.getClientRects()].map(rect => rect.bottom)) : onlyBare ? -Infinity : Infinity
          const bottom = withEnd && end ? Math.max(lastBottom, end.getBoundingClientRect().bottom) : lastBottom
          return labPageFitsPaint({ lastBottom: bottom, chromeTop: host.getBoundingClientRect().bottom })
        }
        // Figures are sized from this page (labFigures); the page paints with the same.
        header.hidden = true
        stage.replaceChildren()
        onStage = ''
        const probe = document.createElement('p')
        probe.className = 'lab-hearing-line'
        stage.append(probe)
        const columnWidth = probe.getBoundingClientRect().width
        const pageHeight = host.getBoundingClientRect().bottom - probe.getBoundingClientRect().top
        tracePageHeight = Math.round(pageHeight)
        const face = getComputedStyle(probe)
        const faceKey = [face.font, face.lineHeight, face.letterSpacing, face.wordSpacing, face.textAlign, face.textIndent, face.marginBottom, face.hyphens].join('|')
        setFigureLayout({ columnWidth, pageHeight })
        probe.remove()
        // Hyphens where a line needs one, chosen in this column (labHyphenPlan).
        const planAt = performance.now()
        // Painted as the page paints it, a transcript turn's time and speaker
        // included: the speaker's heavier weight moves the line ends.
        const planTo = (count: number) => planHyphenationSteps(stage, count < paragraphs.length ? paragraphs.slice(0, count) : paragraphs, breakLang, (p, words, text, plan, paragraphIndex) => {
          labMeasureParagraphInto(p, words, { text, from: 0 }, { plan, turn: transcriptTurns(paragraphs)?.get(paragraphIndex) })
        }, header.matches('.nr-chapter-head.has-initial') ? header : undefined)
        // An opening page shown before the rest (`headFirst`) waits only for the plans it can use: those of the column
        // flow's first three pages. The others are made before any later page is laid out (`planRest`), so every page
        // is measured and painted with the plans it always had. Planning a long chapter whole held its first page back
        // 0.8 s on a slow phone (25 Dec 2026).
        const headPlans = headFirstRef.current && !publishedPages && !keepPages?.length && pages.length >= HEAD_FIRST_MIN_PAGES
          ? Math.min(paragraphs.length, pages[HEAD_FIRST_MIN_PAGES - 1].paragraphIndex + 1) : paragraphs.length
        let planned = headPlans
        const planKey = yield* planTo(headPlans)
        const planRest = function* (): Generator<void, string> {
          if (planned >= paragraphs.length) return planKey
          planned = paragraphs.length
          // The planner lays its paragraph out alone on the stage, as before the first trial.
          header.hidden = true
          stage.replaceChildren()
          onStage = ''
          const key = yield* planTo(paragraphs.length)
          onStage = ''
          return key
        }
        traceLayout('hyphen-plan', planAt)
        onStage = ''
        const lengths = sourceWords.map(words => words.length)
        const keepSpeakers = !!host.closest('.lab[data-new-reader="1"][data-shakespeare]')
        const fitEnd = chapterActions
          ? (list: ChapterHearingPage[]) => fitChapterEnd(list, (segments, first) => fits(segments, first, true), cleanPageStarts(sourceWords), lineStarts, keepSpeakers ? paragraphs : undefined)
          : undefined
        if (keepPages?.length && keepWidth == null) keepWidth = pageWidth
        const keptAt = performance.now()
        const kept = keepPages?.length && keepWidth === pageWidth && keepFits
          ? labPagesKeepingPrefix(keepPages, lengths, start => measuredDesktopPages(lengths, fits, wordBreaks, Infinity, paragraphs, start, lineStarts, tailGap, keepSpeakers), fitEnd)
          : null
        if (kept) traceLayout('kept-prefix', keptAt)
        if (kept && chapterPagesCover(paragraphs, kept)) { pages = kept; traceHow = 'kept-prefix' }
        else {
          // Everything the map depends on: the column, the page, the face and
          // every loaded font file, the breaks and the hyphen plans.
          const layout = JSON.stringify([layoutKey, keepSpeakers, chapterTitle, chapterActions, hasNextChapter, breakLang, pageWidth, columnWidth, pageHeight, faceKey, planKey, loadedFontFaces(), measuredChrome(header, end)])
          let measured = measuredRef.current.get(paragraphs)
          if (!measured) measuredRef.current.set(paragraphs, measured = new Map())
          const known = measured.get(layout) ?? sharedChapterMap(layout, paragraphs)
          if (known) {
            yield* planRest()
            pages = known
            traceHow = 'cached'
            measured.delete(layout)
          } else {
            const preflight = pages
            const opening: { page: ChapterHearingPage | null; closed: readonly ChapterHearingPage[] } = { page: null, closed: [] }
            const layOut = () => measuredDesktopPageSteps(lengths, fits, wordBreaks, Infinity, paragraphs, undefined, lineStarts, tailGap, closed => {
              if (!opening.page && closed.length) opening.page = closed[0]
              opening.closed = closed
            }, keepSpeakers)
            let steps = layOut()
            const headOnly = headFirstRef.current && !publishedPages && preflight.length >= HEAD_FIRST_MIN_PAGES
            if (!headOnly) yield* planRest()
            const layoutAt = performance.now()
            let step = headOnly ? steps.next() : nativePaginationSlice(steps)
            while (!step.done && headOnly && !opening.page) step = steps.next()
            if (planned < paragraphs.length && (step.done || reached >= planned)) {
              // The opening page looked past the planned paragraphs: plan them all and lay it out again.
              yield* planRest()
              opening.page = null
              opening.closed = []
              steps = layOut()
              step = steps.next()
              while (!step.done && !opening.page) step = steps.next()
            }
            const start = !step.done && opening.page ? labResumeAfterPage(opening.page, lengths) : null
            const head = headOnly && start && opening.page ? [opening.page, ...provisionalPagesAfter(preflight, start)] : null
            if (!step.done) {
              if (head && placements.length === wordNodes.length && chapterPagesCover(paragraphs, head)) {
                publishedPages = head
                publishedPartial = true
                onPages(head, paragraphs, true, shellHeight)
                traceMap?.('head', head, true)
                traceLayout('head', layoutAt)
                // The pages closed so far are final (the layout only adds pages after them): a turn can take them.
                if (progressRef) {
                  const reader: LabNativeMapProgressReader = () => {
                    if (cancelled || !rest || publishedPages !== head) return null
                    const exact = opening.closed.slice()
                    const resume = labResumeAfterPage(exact[exact.length - 1], lengths)
                    if (!exact.length || !resume) return null
                    const pages = [...exact, ...provisionalPagesAfter(preflight, resume)]
                    return chapterPagesCover(paragraphs, pages) ? { pages, paragraphs, exact: exact.length, shellHeight } : null
                  }
                  progressRef.current = reader
                }
              }
              const layoutMap = measured
              const laidOut = steps
              const remaining = (function* (): Generator<unknown, ChapterHearingPage[] | null> {
                // Plans made with another set of loaded fonts belong to another layout: measure afresh.
                const key = yield* planRest()
                if (key !== planKey) return null
                return yield* laidOut
              })()
              // The same layout carries on from the page it closed, on the
              // same stage, once that page has painted (two frames, then a task).
              const pending = { frame: 0, timer: 0 }
              const afterPaint = () => {
                pending.frame = requestAnimationFrame(() => {
                  pending.frame = requestAnimationFrame(() => { pending.timer = window.setTimeout(finish, 0) })
                })
                rest = pending
              }
              const finish = () => {
                rest = null
                if (cancelled) return
                if (restingRef.current?.()) { rest = pending; pending.timer = window.setTimeout(finish, PAGINATION_REST_MS); return }
                // Only the exact first page is needed for a fresh phone opening.
                // Keep the remaining trials off the animation frames. A restored
                // position that still needs its page map must never wait here.
                if (publishedPartial && document.documentElement.dataset.nrBookOpening === 'page'
                  && host.closest('.lab[data-new-reader="1"][data-reader-ready="true"]')) {
                  afterPaint()
                  return
                }
                const drainAt = performance.now()
                const next = nativePaginationSlice(remaining)
                if (!next.done) { rest = pending; pending.timer = window.setTimeout(finish, 0); return }
                if (!next.value) { schedule(); return }
                let full = next.value
                const fitAt = performance.now()
                traceLayout('finish-drain', drainAt)
                if (fitEnd) full = fitEnd(full)
                if (fitEnd) traceLayout('finish-fit-end', fitAt)
                layoutMap.set(layout, full)
                rememberChapterMap(layout, paragraphs, full)
                while (layoutMap.size > MEASURED_LAYOUTS) layoutMap.delete(layoutMap.keys().next().value!)
                if (end) end.hidden = true
                stage.replaceChildren()
                // Only now: it lays the whole column flow back in, which the end's trials above would each wait for.
                stageMeasuring(false)
                if (placements.length === wordNodes.length && chapterPagesCover(paragraphs, full) && (!publishedPages || publishedPartial || !sameChapterPages(publishedPages, full))) {
                  publishedPages = full
                  publishedPartial = false
                  const publishAt = performance.now()
                  onPages(full, paragraphs, false, shellHeight)
                  traceMap?.('rest', full)
                  traceLayout('finish-publish', publishAt)
                }
              }
              afterPaint()
              return
            }
            pages = step.value
            if (fitEnd) pages = fitEnd(pages)
            traceLayout('full-layout', layoutAt)
          }
          measured.set(layout, pages)
          rememberChapterMap(layout, paragraphs, pages)
          while (measured.size > MEASURED_LAYOUTS) measured.delete(measured.keys().next().value!)
        }
        if (end) end.hidden = true
        stage.replaceChildren()
      }
      if (placements.length === wordNodes.length && chapterPagesCover(paragraphs, pages)
        && (!publishedPages || publishedPartial || !sameChapterPages(publishedPages, pages))) {
        // loadingdone also fires for toolbar fonts. Re-publishing an unchanged
        // preflight map would erase the visible-page rounding corrections and
        // move the reader backwards. A changed reading font/layout still emits
        // its genuinely different map, and a new effect always publishes once.
        publishedPages = pages
        publishedPartial = false
        onPages(pages, paragraphs, false, shellHeight)
        traceMap?.(traceHow, pages)
      } else traceMap?.(`${traceHow}-unpublished`, pages)
    }

    let measuringFaces: string | null = null
    const schedule = () => {
      // A newer measurement replaces the rest still to come.
      cancelRest()
      cancelMeasurement()
      const generation = ++generationRef.current
      if (firstFrame) cancelAnimationFrame(firstFrame)
      if (secondFrame) cancelAnimationFrame(secondFrame)
      stageMeasuring(true)
      void Promise.resolve(document.fonts?.ready).then(() => {
        if (cancelled || generation !== generationRef.current) return
        firstFrame = requestAnimationFrame(() => {
          const flow = host.querySelector('[data-native-page-flow]') as HTMLElement | null
          const pageWidth = flow?.getBoundingClientRect().width ?? 0
          if (flow && pageWidth > 1) flow.style.columnWidth = `${pageWidth}px`
          secondFrame = requestAnimationFrame(() => {
            if (cancelled || generation !== generationRef.current) return
            measuringFaces = loadedPageFaces(document.fonts)
            const steps = measure()
            measurement = steps
            const run = () => {
              measureTimer = 0
              if (cancelled || generation !== generationRef.current) { steps.return(); return }
              if (restingRef.current?.()) { measureTimer = window.setTimeout(run, PAGINATION_REST_MS); return }
              const next = nativePaginationSlice(steps)
              if (!next.done) measureTimer = window.setTimeout(run, 0)
              else {
                measurement = null
                // A head-first map lays its rest out after the opening page has painted (`rest`): still measuring.
                if (!rest) stageMeasuring(false)
              }
            }
            run()
          })
        })
      })
    }

    // With the layout trace on, every measurement says what asked for it and the box at that moment.
    const scheduleFor = (cause: string) => layoutTraceOn()
      ? () => {
          const box = host.getBoundingClientRect()
          layoutTrace('paginator-schedule', { cause, hostH: Math.round(box.height), hostW: Math.round(box.width) })
          schedule()
        }
      : schedule
    const onResize = scheduleFor('resize')
    const scheduleFonts = scheduleFor('fonts')
    const onFonts = () => {
      // Cancelling the suspended generator here can strand a saved place
      // behind a provisional first page. Resize and effect changes still restart.
      if ((measurement || rest) && measuringFaces !== null && loadedPageFaces(document.fonts) === measuringFaces) return
      scheduleFonts()
    }
    scheduleFor('effect')()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null
    observer?.observe(host)
    document.fonts?.addEventListener?.('loadingdone', onFonts)
    return () => {
      cancelled = true
      cancelRest()
      cancelMeasurement()
      generationRef.current += 1
      if (firstFrame) cancelAnimationFrame(firstFrame)
      if (secondFrame) cancelAnimationFrame(secondFrame)
      observer?.disconnect()
      stageMeasuring(false)
      document.fonts?.removeEventListener?.('loadingdone', onFonts)
    }
  }, [chapterTitle, paragraphs, layoutKey, fillPages, chapterActions, hasNextChapter, onPages, hyphenLang, hyphensReady, keepPages, keepShellHeight, progressRef])

  return (
    <div ref={hostRef} className="lab-page-measure lab-native-page-measure" aria-hidden="true" data-testid="lab-native-page-measure">
      <article className="lab-passage lab-book is-reading lab-native-page-surface">
        <div className="lab-native-page-flow" data-native-page-flow>
          <LabChapterHeading title={chapterTitle} preview={chapterActions} measuring />
          <div className="lab-book-columns">
            <div className="lab-book-col">
              <div className="lab-hearing-stage">
                {nativeRuns(paragraphs).map(run => (
                  <NativeParagraph key={run[0]} paragraphs={paragraphs} run={run} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </article>
      {fillPages && <article className="lab-passage lab-book is-reading lab-native-fragment-surface" data-native-fragment-surface>
        <LabChapterHeading title={chapterTitle} preview={chapterActions} measuring />
        <div className="lab-book-columns"><div className="lab-book-col"><div className="lab-hearing-stage" />{chapterActions && <LabChapterEnd chapterTitle={chapterTitle} hasNext={hasNextChapter} measuring />}</div></div>
      </article>}
    </div>
  )
})
