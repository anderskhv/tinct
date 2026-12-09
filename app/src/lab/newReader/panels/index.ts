/**
 * The new reader's panels (slice S2, docs/design/reader-redesign/SLICES.md): contents with its search and its notes &
 * highlights tab, reading now, the t menu, and the settings panels (Aa, Book settings, Main version). Loaded only with
 * the switch on, once the first page is up or when a panel is asked for (newReaderSeam.ts `loadNewReaderPanels`), with
 * their styles (../laterStyles.ts); LabApp draws them at its branch points in place of production's LabContentsV2,
 * LabBookSwitcher, LabSuperMenu and LabV2Sheet, with the same data and handlers.
 */
import '../newReaderStyles'
import '../laterStyles'

export { NrContents, type NrContentsProps } from './NrContents'
export { NrReadingNow, type NrReadingNowProps } from './NrReadingNow'
export { NrTMenu, nrAllowanceMatters, type NrTMenuProps } from './NrTMenu'
export { NrSettings, type NrSettingsProps } from './NrSettings'
export { NrPanelFrame, NrPanelHead } from './NrPanelFrame'
export { nrChapterFirstPages, nrDifficultyDots, nrRoman } from './model'

export type NrPanelsModule = typeof import('./index')
