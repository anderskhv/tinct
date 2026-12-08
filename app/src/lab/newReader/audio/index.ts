/**
 * The new reader's audio (slice S5, docs/design/reader-redesign/SLICES.md): the cloth ribbon, the speed tray, Audio
 * settings and the chapter time. Loaded with the core (core/index.ts re-exports it); LabApp keeps every engine
 * (useLabListen) and draws these at its audio branch points.
 */
export { NrRibbon, type NrRibbonProps, type NrRibbonMessage, type NrRibbonActionKind } from './NrRibbon'
export { NrSpeedTray } from './NrSpeedTray'
export { NrAudioSettings, NrSpeedList, NR_AUDIO_VOICES, type NrAudioSettingsProps, type NrVoiceKey } from './NrAudioSettings'
export { formatChapterTime, chapterTimeText, chapterShare, speedSteps, speedLabel } from './time'
