/**
 * Slice S7, part S7b (docs/design/reader-redesign/progress/S7b.md): tablet upright and flat, the narrow window,
 * accessibility, free mode, pages that fail to load, and the edge cases (long names, parts, verse, plays, letters).
 * Re-exported by the core (../../core/index.ts), so it arrives with the new reader's lazy chunk only.
 */
export { nrPaneFor, nrIsTablet, nrSinglePane, NR_ONE_PANE_MAX_WIDTH, type NrPane } from './pane'
export { NrPaneBook } from './NrPaneBook'
export { NrLoadError, type NrLoadErrorKind, type NrLoadErrorProps } from './NrLoadError'
export { nrChapterTitle } from './chapterTitle'
export { NrTooltip } from './NrTooltip'
export { NrFreeSwitch } from './NrFreeSwitch'
export { NrEditionSource } from './NrEditionSource'
export { edgeHeadLines, edgeChapterLabel, edgeChapterParts, nrTitleFit, partLength, type NrTitleFit } from './heads'
export { letterAddressLines } from './letters'
export { NrPartTitle, partOf, opensPart, type NrPart } from './NrPartTitle'
