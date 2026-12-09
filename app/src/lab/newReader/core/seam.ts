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
  /** Later slices: anything drawn under a chapter head (S6's quiet lines, for example). */
  headExtra?: (chapterNumber: number) => ReactNode
  /** S4: the primer or summary card open from a chapter head or a chapter end, so its link shows it is open. */
  chapterCard?: { kind: 'primer' | 'summary'; chapterNumber: number; at: 'head' | 'end' } | null
  /** S3: the saved mark whose card is open (its passage is drawn "on"), or null. */
  openMarkId?: string | null
  /** S4: the paragraphs of the open AI card's passage (a new card's or one opened again), drawn "on" as an open
   * mark's are while the rest of the spread dims (rule 5.6); null with no AI card open. */
  openAiPassage?: ReadonlyArray<{ chapterNumber: number; paragraphIndex: number; endParagraphIndex: number }> | null
  /** S4: the saved AI card opened again (from its number or its passage), by its `aiAnchors` id: its words are drawn
   * open, a light wash of the accent with the accent's underline (F027, F088, F089), as an open note's are. */
  openAiId?: string | null
  /** S3: the passages of the saved AI cards in this edition (named on the page as `nr-mark`, numbered in the margin). */
  aiAnchors?: ReadonlyArray<NrAiAnchor>
  /** Later slices: anything after a chapter end in the margin reader (S6's The End sheet after the last chapter). */
  endExtra?: (chapterNumber: number | undefined) => ReactNode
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
