/**
 * The new reader's core (slice S1, docs/design/reader-redesign/SLICES.md): the reading page's furniture, the top bar,
 * the foot, the chapter head and end, the drawn initials and the cloth. Loaded only with the switch on, through
 * `newReaderSeam.ts`; LabApp keeps every engine and draws these at its branch points.
 *
 * Later slices add their own folders (panels, marking, ai, audio, opening, editions) and their own entries to the seam;
 * they draw into the extension points these components leave (`NrHeader` `extra`, `NrFoot` `extra`, the seam's
 * `headExtra`), not into these files.
 */
import '../newReaderStyles'
export { revealBook } from './revealBook'
import { loadInitials } from './initials'

export { NrHeader, type NrHeaderProps } from './NrHeader'
export { NrSpreadBook, type NrLeaf } from './NrSpreadBook'
export { NrLeafTurn, type NrTurn } from './NrLeafTurn'
export { NrPanelShell, nrPanelJoins, NR_PANEL_JOIN, type NrPanelShellProps } from './NrPanelShell'
export { NrFoot, NrScrollProgress } from './NrFoot'
export { NrChapterHead } from './NrChapterHead'
export { NrChapterEnd } from './NrChapterEnd'
export { NrLoadingLeaf } from './NrLoadingLeaf'
export { NrFullScreenHint } from './NrFullScreenHint'
export { clothFor, DEFAULT_CLOTH } from './cloth'
export { bookStackProgress, BOOK_STACK_STEPS } from './bookProgress'
export { nrFolioChain, nrFolioChainFor, nrFolioBases, nrChapterPageEstimate, nrStoredFolioSpans, nrStoreFolioSpans, nrChapterStartFolio, nrNoteFolioView, nrFolioOnSide, nrSpreadLeftIndex, type NrFolioChain, type NrFolioMeasure, type NrFolioChapter } from './folios'
export { initialLetter, initialMotif, printedChapterNumber } from './initials'
// For People and Map (../people). Taken from here, not from their own files: that would split them into a file of its
// own, one more request before the first page (check-new-reader-s1.mjs V9).
export { initialSvg, initialsLoaded, loadInitials } from './initials'
export { nrEditionName, nrEditionLabel, nrHeaderEditionName, chapterParts, localizedUnit, headerChapterLabel, runningHeadName, chapterHeadLines, phonePillLabel, footUnit, type NrFootNumbers } from './text'
export { displayTitle, displayShortTitle } from '../displayTitles'
export { nrDisplayPin } from '../nrDisplayPin'
export type { NrSeam, NrLayout, NrChapterRef } from './seam'
// S7b (tablet, narrow window, accessibility, free mode, failed pages, edge cases): ../editions/edges.
export * from '../editions/edges'
// Slice S7 (editions): its components and helpers travel in the same chunk.
export * from '../editions'
// Slice S5 (audio): its own folder, loaded with the core.
export * from '../audio'

/** Everything the core needs before the reader first paints with it: the drawn initials (one request, V9). */
export async function prepareNewReaderCore(): Promise<void> {
  await loadInitials()
}
export { installTurnTabs } from './turnTabs'
