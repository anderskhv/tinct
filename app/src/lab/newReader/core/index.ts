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
import { loadInitials } from './initials'

export { NrHeader, type NrHeaderProps } from './NrHeader'
export { NrSpreadBook, type NrLeaf } from './NrSpreadBook'
export { NrLeafTurn, type NrTurn } from './NrLeafTurn'
export { NrPanelShell, nrPanelJoins, NR_PANEL_JOIN, type NrPanelShellProps } from './NrPanelShell'
export { NrFoot } from './NrFoot'
export { NrChapterHead } from './NrChapterHead'
export { NrChapterEnd } from './NrChapterEnd'
export { NrLoadingLeaf } from './NrLoadingLeaf'
export { NrFullScreenHint } from './NrFullScreenHint'
export { clothFor, DEFAULT_CLOTH } from './cloth'
export { initialLetter, initialMotif, printedChapterNumber } from './initials'
export { nrEditionName, chapterParts, headerChapterLabel, runningHeadName, chapterHeadLines, phonePillLabel, footUnit, type NrFootNumbers } from './text'
export { displayTitle, displayShortTitle } from '../displayTitles'
export { nrDisplayPin } from '../nrDisplayPin'
export type { NrSeam, NrLayout, NrChapterRef } from './seam'
// Slice S5 (audio): its own folder. Its components load when they first show or once the first page is up
// (../audio/lazy.tsx); the chapter time and the phone's page slide come with the core.
export * from '../audio/lazy'

/** Everything the core needs before the reader first paints with it: the drawn initials (one request, V9). */
export async function prepareNewReaderCore(): Promise<void> {
  await loadInitials()
}
