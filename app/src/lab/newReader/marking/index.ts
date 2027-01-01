/**
 * The new reader's marking (slice S3, docs/design/reader-redesign/SLICES.md): the selection bar, More, the marker in
 * its two strengths and five inks, notes and their numbers, cards, undo, define and share. Loaded only with the switch
 * on, through `../../newReaderMarkingSeam.ts`; LabApp keeps every store and handler and draws these at its branch
 * points.
 */
// The CSS of the surfaces this module alone mounts arrives with it (styles.lazy.css says which rules).
import './markingTools.css'
import './styles.lazy.css'
import './notePage.css'
import { ensureHighlightOverride } from './highlightOverride'
import { nrInstallDismissGuard } from './nrDismissGuard'

// Where highlight styles do not inherit (WebKit), the selection's wash is turned off on every word (highlightOverride.ts).
ensureHighlightOverride()
// The first click after an action only dismisses (nrDismissGuard.ts; owner ruling, Anders, 16 Dec 2026).
nrInstallDismissGuard()

export { NrSelectionBar, isOneWord, type NrSelectionBarProps, type NrBarVariant } from './NrSelectionBar'
export { NrMoreList, type NrMoreRowId } from './NrMoreList'
export { markerInk, nrColorToken, NR_COLORS } from './inks'
export { hasNote, isNoteMark, lineHasNote, noteUnderlineLayer, wordAttributes, markAttributes, markSignature } from './marks'
export { paragraphPrefix } from './paragraphPrefix'
export { nativeSelectionWords, paintedSelectionWords, holdPaintedSelection, releaseHeldSelection } from './nrSelection'
export { NrMarginNumbers, NrPrintedNumbers, numberMarks, type NrNumbered } from './NrMarginNumbers'
export { NrNoteCard, type NrNoteCardProps } from './NrNoteCard'
export { NrNotePage } from './NrNotePage'
export { noteWhere } from './noteWhere'
export { NrChooser, type NrChoice, type NrChooserProps } from './NrChooser'
export { NrMarginNotes, type NrMarginNoteItem } from './NrMarginNotes'
export { NrSpreadMarginNote, NR_SPREAD_MARGIN_MIN, type NrSpreadMarginLine } from './NrSpreadMarginNote'
export { NrPaperNotes, type NrPaperNotesProps } from './NrPaperNotes'
export { isPaperNote, printPaperNotes, type PaperSpot } from './paperNote'
export { NrUndoLine, NR_UNDO_MS } from './NrUndoLine'
export { startNoteDrag, type NoteDropLine } from './noteDrag'
export { NrShareSheet, type NrShareSheetProps } from './NrShareSheet'
export { NrNotesList, NrRemovedLine, NrOtherEditionLines, otherEditionCounts, nrEntryPage, NR_NOTES_FOLD, type NrNotesEntry, type NrOtherEditionCount } from './NrNotesList'
export { nrTakeDismissClick, nrArmDismissGuard, DISMISS_GUARD_MS } from './nrDismissGuard'
