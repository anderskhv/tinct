/**
 * What the new reader's core needs from the open book, handed down by LabApp through `NewReaderSeamContext`
 * (`../../newReaderSeam.ts`). Every engine, handler and store stays in LabApp (build/FLAG.md § 5): this is only the
 * read-out of its state and the handlers it already has, for the new components to call.
 *
 * Later slices extend the reader by adding optional fields here and reading them in their own folders; S1's fields
 * keep their meaning.
 */
import type { ReactNode } from 'react'

/** The reading surface the new reader is drawing (DESIGN-RULES.md § 4). */
export type NrLayout = 'spread' | 'compare' | 'margin' | 'sideways' | 'phone'

export interface NrChapterRef { number: number; title: string }

export interface NrSeam {
  layout: NrLayout
  bookId: string
  /** The display title (displayTitles.ts): "Moby-Dick". */
  bookTitle: string
  /** The edition's chapter list, in reading order. */
  chapters: readonly NrChapterRef[]
  /** The chapter the reader is in. */
  liveChapter: number
  /** First-visit hints (production's `firstVisit`, LabApp `selectionActions === 'new'`). */
  firstVisit: boolean
  /** The quiet account line under a chapter end: a signed-out reader of a library book outside free mode (rule 8.3). */
  accountLine: boolean
  /** Spread: the next chapter's head stands on the page facing this chapter's end (rule 8.4). */
  nextFacing: boolean
  /** Free mode (DESIGN-RULES.md 16.2a): no primer line. */
  freeMode: boolean
  /** The first paragraph of a chapter whose text is in memory, for the drawn initial's letter (build/DATA.md § 1). */
  firstParagraph: (chapterNumber: number) => string | undefined
  /** The chapter opens with no initial (DATA.md § 1): a play, or a first line set apart (verse lines, an address). */
  plainOpening?: (chapterNumber: number) => boolean
  /** Production's handlers: the chapter's primer and summary (LabApp `openChapterNotes`). */
  onPrimer: (chapterNumber: number) => void
  onSummary: (chapterNumber: number) => void
  /** S7b: one page instead of the spread (a narrow window, a tablet upright), or the flat tablet's spread
   * (editions/edges/pane.ts). */
  pane?: 'one' | 'tall' | 'flat' | null
  /** S7b: how many lines deep the engraved initial is (rule 17.4; measurements.md "Two-line initial"). Absent: 3. */
  initialLines?: 2 | 3
  /** S7b: how the book title fits the head: a size down (`long`) or two balanced lines (`long2`) (F338, F341, F342). */
  titleFit?: 'long' | 'long2' | null
  /** Later slices: anything drawn under a chapter head (S6's quiet lines, for example). */
  headExtra?: (chapterNumber: number) => ReactNode
  /** S7: a book that sets its head's lines its own way (the Bible: "JOHN" over the rule, then "CHAPTER 3."). `book`
   * stands where the book's title stands. Null or absent: the head is built from the title as for every book. */
  headLines?: (title: string, chapterNumber: number) => { book: string; unit: string; name: string | null } | null
  /** S7: a reader's own PDF names its source in the primer line's place: "from your pdf · Plato, Symposium" (N-63). */
  headSource?: string | null
  /** S7: Quiz me at the chapter end, for a reader's own PDF only (DESIGN-RULES.md 8.5; N-63): "quiz me · summary". */
  quizAtEnd?: boolean
  /** S7: a block drawn before the chapter head (a part's title, a biblical book's half-title). */
  headBefore?: (chapterNumber: number, measuring: boolean) => ReactNode
  /** S4: the primer or summary card open from a chapter head or a chapter end, so its link shows it is open. */
  chapterCard?: { kind: 'primer' | 'summary'; chapterNumber: number; at: 'head' | 'end' } | null
  /** S3: the saved mark whose card is open (its passage is drawn "on"), or null. */
  openMarkId?: string | null
  /** S3: the passages of the saved AI cards in this edition (named on the page as `nr-mark`, numbered in the margin). */
  aiAnchors?: ReadonlyArray<NrAiAnchor>
}

/** A saved AI card's passage (its card id names the mark). */
export interface NrAiAnchor { id: string; kind: string; chapterNumber: number; paragraphIndex: number; fromWord: number; endParagraphIndex: number; toWord: number }

/** The props production's chapter heading takes (LabChapterHeading.tsx); the new head takes the same. */
export interface NrChapterHeadProps {
  title: string
  preview?: boolean
  busy?: boolean
  measuring?: boolean
  onPreview?: () => void
}

/** The props production's chapter end takes (LabChapterEnd.tsx); the new end takes the same. */
export interface NrChapterEndProps {
  chapterTitle?: string
  chapterNumber?: number
  hasNext: boolean
  busy?: boolean
  measuring?: boolean
  docked?: boolean
  recap?: boolean
  onContinue?: () => void
  onDiscuss?: () => void
}

export type NrCoreModule = typeof import('./index')
