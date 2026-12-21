/**
 * Slice S4 (AI) of the new reader, loaded with the switch on only, after the core (`../../newReaderSeam.ts`
 * `loadNewReaderAi`). One folder per part: `cards/` (a), `chat/` (b), `settings/` (c). Its styles are `styles.css`,
 * loaded with the others (`../newReaderStyles.ts`).
 */
// The CSS of the cards this module alone mounts arrives with it (cards/cards.lazy.css says which rules).
// Base answer typography precedes the Catch me up paragraph spacing.
import './cards/answers.css'
import './states/responses.css'
import './cards/cards.lazy.css'
export * from './cards'
export * from './chat'
export * from './states'
export * from './settings'
export { nrCardPlacement, type NrCardKind, type NrCardPlacement, type NrAskFieldProps } from './seam'

// The PDF quiz only renders inside a loaded AI card.
export { NrQuizCard, type NrQuizCardParts } from '../editions/NrQuizCard'
