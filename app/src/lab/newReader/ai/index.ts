/**
 * Slice S4 (AI) of the new reader, loaded with the switch on only, after the core (`../../newReaderSeam.ts`
 * `loadNewReaderAi`). One folder per part: `cards/` (a), `chat/` (b), `settings/` (c). Its styles are `styles.css`,
 * loaded with the others (`../newReaderStyles.ts`).
 */
export * from './cards'
export * from './chat'
export * from './states'
export * from './settings'
export { nrCardPlacement, type NrCardKind, type NrCardPlacement, type NrAskFieldProps } from './seam'
