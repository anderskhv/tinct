/**
 * The new reader's audio (slice S5, docs/design/reader-redesign/SLICES.md): the cloth ribbon, the speed tray, Audio
 * settings and the chapter time. Loaded with the core (core/index.ts re-exports it); LabApp keeps every engine
 * (useLabListen) and draws these at its audio branch points.
 */
export { NrRibbon, type NrRibbonProps, type NrRibbonMessage, type NrRibbonActionKind } from './NrRibbon'
export { NrSpeedTray } from './NrSpeedTray'
export { NrSpeedControl } from './NrSpeedControl'
export { nrEditionPlainName } from './editionPlainName'
export { NrAudioSettings, NR_AUDIO_VOICES } from './audioSettingsEntry'
export type { NrAudioSettingsProps, NrVoiceKey } from './NrAudioSettings'
export { formatChapterTime, chapterTimeText, chapterShare, estimatedChapterClock, speedSteps, speedLabel } from './time'
// The phone's page slide (MOTION.md M-07): the narration turns the phone's pages with it (F243), as every other source does.
export { NrPaperBleed } from '../realism/NrPaperBleed'
export { NrPageSlide, type NrNeighbour, type NrSlideTurn } from './NrPageSlide'
