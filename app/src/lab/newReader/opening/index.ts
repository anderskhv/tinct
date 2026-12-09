/**
 * Slice S6 (docs/design/reader-redesign/SLICES.md): the title page and introduction, the quiet lines of returning and
 * of the way back, and The End. Reached through the core module (`../core/index.ts` re-exports this as `opening`),
 * so it arrives with the new reader's lazy chunk and never with the switch off.
 */
// The title page and introduction load on their own (./lazyFront.tsx, ./front.ts): only a book opened at its front
// draws them, so a book opened inside does not wait for them (V3).
export { NrFrontMatter, loadFrontMatter, loadFrontData } from './lazyFront'
export type { NrFrontEdition, NrFrontMatterProps } from './NrFrontMatter'
export { NrQuietLine, NrCased, type NrNotice } from './NrQuietLine'
export { NrEndPage, useEndFigures, type NrEndSource } from './NrEndPage'
export { displaySubtitle } from '../displayTitles'
export { difficultyFilled, difficultyDots, openingLine, romanFolio, pickNotice, endFigures, endDate, type EndFigures, type NrNoticeKind } from './frontMatter'
