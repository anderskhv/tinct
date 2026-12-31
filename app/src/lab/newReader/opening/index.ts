/**
 * Slice S6 (docs/design/reader-redesign/SLICES.md): the title page and introduction, the quiet lines of returning and
 * of the way back, and The End. Reached through the core module (`../core/index.ts` re-exports this as `opening`),
 * so it arrives with the new reader's lazy chunk and never with the switch off.
 */
export { NrFrontMatter, loadFrontData, type NrFrontEdition, type NrFrontMatterProps } from './NrFrontMatter'
export { NrQuietLine, NrCased, type NrNotice } from './NrQuietLine'
export { NrEndLeaf } from './NrEndLeaf'
export { NrEndPage, useEndFigures, type NrEndSource } from './NrEndPage'
export { displaySubtitle } from '../displayTitles'
export { openingReady, openingAbort, openingRunning } from './openingBridge'
export { difficultyFilled, difficultyDots, romanFolio, pickNotice, endFigures, endDate, type EndFigures, type NrNoticeKind } from './frontMatter'
export { fly, flyForward, flyBack, flyPull, flyPulls } from './flyTrigger'
export { watchSheetSwipe } from './sheetSwipe'
