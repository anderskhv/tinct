/**
 * The new reader's slice S7 (docs/design/reader-redesign/SLICES.md): the Bible, Compare, changing edition, Modern
 * English being written, uploaded PDFs and their quiz. Re-exported by the core (`../core/index.ts`), so it arrives
 * with the new reader's lazy chunk and never with the switch off.
 */
// Keep the shared Bible prose layout. Berean half-lines join only on the
// page, so verse anchors, narration and saved source indexes stay unchanged.
export { BIBLE_SHORT_NAMES, bibleChapterLabel, bibleHeadLines, bibleTitleParts } from './bible'
export { NrChapterArgument, isArgument } from './NrChapterArgument'
export { NrModernWait, NrModernReady } from './NrModernWait'
// The edition panel and the Bible's panels load after the first page: ./later.ts.
export { ownHeadLines, ownHeadNumber, ownPdfSource } from './own'
export { NrOwnWholeBook } from './NrOwnWholeBook'
export { NrHeadTwin } from './NrHeadTwin'
export { NrPdfStatus } from './NrPdfStatus'
export { NrHalfTitle } from './NrHalfTitle'
export { narrowByClause, refineCrossEditionRange } from './crossClause'
export { bibleBookOf, bibleFullTitle, opensBibleBook, type NrBibleBook } from './halfTitle'
export { NrPdfRotate, ownPhoneTitle } from './NrPdfPages'
export { NrCompareRegions } from './NrCompareRegions'
export { nrBookHasComparePair, nrComparePartners, nrEditionTitle, type NrCompareEdition, type NrBibleChapterCheck } from './comparePartners'
