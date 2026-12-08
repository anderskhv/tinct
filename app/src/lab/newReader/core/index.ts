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

/** The book face in the cuts the reading page sets (text, italic, head). */
const BOOK_FACES = ['400 19px "EB Garamond"', 'italic 400 19px "EB Garamond"', '500 19px "EB Garamond"', '600 19px "EB Garamond"']
const FACE_WAIT_MS = 1500

/**
 * Everything the core needs before the reader first paints with it: the drawn initials (one request, V9) and the book
 * face. The paginators lay the chapter out again when a face arrives, keeping the first word of the page on screen;
 * a page laid out first in the fallback face would then open on the page before the reader's place. Waiting for the
 * face (at most 1.5 s) lays it out once, in the face it is read in.
 */
export async function prepareNewReaderCore(): Promise<void> {
  const faces = typeof document !== 'undefined' && document.fonts?.load
    ? Promise.race([
      Promise.all(BOOK_FACES.map(face => document.fonts.load(face).catch(() => []))),
      new Promise(resolve => window.setTimeout(resolve, FACE_WAIT_MS)),
    ])
    : null
  await Promise.all([loadInitials(), faces])
}
