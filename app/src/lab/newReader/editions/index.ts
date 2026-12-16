/**
 * The new reader's slice S7 (docs/design/reader-redesign/SLICES.md): the Bible, Compare, changing edition, Modern
 * English being written, uploaded PDFs and their quiz. Re-exported by the core (`../core/index.ts`), so it arrives
 * with the new reader's lazy chunk and never with the switch off.
 */
import { setPoetryAsLines } from '../../labPoetry'

// Poetry is set as poetry in the new reader (DESIGN-RULES.md 16.2). This module loads only with the switch on.
setPoetryAsLines(true)

export { BIBLE_SHORT_NAMES, bibleChapterLabel, bibleHeadLines, bibleTitleParts } from './bible'
export { NrChapterArgument, isArgument } from './NrChapterArgument'
export { NrModernWait, NrModernReady } from './NrModernWait'
// The edition panel and the Bible's panels load after the first page: ./later.ts.
export { ownHeadLines, ownPdfSource } from './own'
export { NrOwnWholeBook } from './NrOwnWholeBook'
export { NrHeadTwin } from './NrHeadTwin'
export { NrPdfStatus } from './NrPdfStatus'
export { NrHalfTitle, NrHalfTitlePage } from './NrHalfTitle'
export { narrowByClause, refineCrossEditionRange } from './crossClause'
export { bibleBookOf, bibleFullTitle, opensBibleBook, type NrBibleBook } from './halfTitle'
export { NrPdfRotate, ownPhoneTitle } from './NrPdfPages'
export { NrCompareRegions } from './NrCompareRegions'
export { nrBookHasComparePair, nrComparePartners, nrEditionTitle, type NrCompareEdition, type NrBibleChapterCheck } from './comparePartners'
export { NrQuizCard, type NrQuizCardParts } from './NrQuizCard'
