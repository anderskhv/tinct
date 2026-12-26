/**
 * The new reader's panels (slice S2, docs/design/reader-redesign/SLICES.md): contents with its search and its notes &
 * highlights tab, reading now, the t menu, and the settings panels (Aa, Book settings, Main version). Loaded only with
 * the switch on, beside the core (newReaderSeam.ts); LabApp draws them at its branch points in place of production's
 * LabContentsV2, LabBookSwitcher, LabSuperMenu and LabV2Sheet, with the same data and handlers.
 */
import '../newReaderStyles'

export { NrContents, type NrContentsProps } from './NrContents'
export { NrReadingNow, type NrReadingNowProps } from './NrReadingNow'
export { NrTMenu, nrAllowanceMatters, warmNrMenuAllowance, type NrTMenuProps } from './NrTMenu'
export { NR_THEMES, nrThemeOf } from './themes'
export { NrSettings, type NrSettingsProps } from './NrSettings'
export { NrPanelFrame, NrPanelHead, useNrPanelOpen } from './NrPanelFrame'
export { nrChapterFirstPages, nrDifficultyDots, nrRoman } from './model'

export type NrPanelsModule = typeof import('./index')
