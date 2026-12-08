import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S5 (audio): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S5
 * edits this file, so slices built side by side never touch the same lines.
 *
 * Stored in sentence case; the ribbon's small caps are CSS (TESTS.md § 5). Rows S5 reuses from production instead of
 * adding: menu.audioSettings, sheet.audiobookVersion, sheet.followMain, sheet.voice, sheet.speed, sheet.male,
 * sheet.female, sheet.close, top.play, top.pause, top.cancelAudio, card.retry.
 */
export const NR_COPY_S5 = {
  // The ribbon's label (DESIGN-RULES.md 13.1; N-41): production's "AI narration" (labCopy.ts aiNarration), then the chapter.
  'nr.ribbon.aiNarration': { en: 'AI narration', da: 'AI-oplæsning' },
  // "cancel" right of the transport while the narration loads (N-41; F219, F221).
  'nr.ribbon.cancel': { en: 'Cancel', da: 'Annullér' },
  // The skips' accessible names (DESIGN-RULES.md 13.1, 17.2): 30 s on the desktop, 15 s on the phone.
  'nr.ribbon.back': { en: 'Back {seconds} seconds', da: '{seconds} sekunder tilbage' },
  'nr.ribbon.forward': { en: 'Forward {seconds} seconds', da: '{seconds} sekunder frem' },
  // The scrubber's name (production's slider: "Chapter position").
  'nr.ribbon.position': { en: 'Chapter position', da: 'Placering i kapitlet' },
  // In place of label, scrubber and time while the view is off the voice (N-44; F233).
  'nr.ribbon.backToVoice': { en: 'Back to the voice', da: 'Tilbage til stemmen' },
  // The end of the book (DESIGN-RULES.md 13.4a; N-46; F237, F242, F247).
  'nr.ribbon.theEnd': { en: 'The end · {title}', da: 'Slut · {title}' },
  'nr.ribbon.replay': { en: 'Replay', da: 'Afspil igen' },
  'nr.ribbon.backToLibrary': { en: 'Back to the library', da: 'Tilbage til biblioteket' },
  // The guest's five minutes (N-47; F248, F249).
  'nr.ribbon.trialUsed': { en: '5 free minutes used today', da: '5 gratis minutter brugt i dag' },
  'nr.ribbon.createAccount': { en: 'Create a free account', da: 'Opret en gratis konto' },
  // Narration failures (N-47; F262–F267, F270): production's visible words, one line in the ribbon.
  'nr.ribbon.dailyLimit': { en: 'Daily narration limit reached', da: 'Dagens grænse for oplæsning er nået' },
  'nr.ribbon.dailyLimitName': { en: 'The narration budget for today is used up. You can keep reading.', da: 'Dagens budget for oplæsning er brugt. Du kan læse videre.' },
  'nr.ribbon.passageChanged': { en: 'Passage changed', da: 'Tekststykket er ændret' },
  'nr.ribbon.reloadToPlay': { en: 'Reload to play', da: 'Genindlæs for at afspille' },
  'nr.ribbon.couldNotStart': { en: 'Audio couldn’t start', da: 'Lyden kunne ikke starte' },
  'nr.ribbon.stoppedLoading': { en: 'Audio stopped loading', da: 'Lyden holdt op med at indlæse' },
  'nr.ribbon.noChapterAudio': { en: 'No audio for this chapter yet', da: 'Ingen lyd til dette kapitel endnu' },
  'nr.ribbon.noEditionAudio': { en: 'No audio for this edition yet', da: 'Ingen lyd til denne udgave endnu' },
  'nr.ribbon.listenOriginal': { en: 'Listen to the original', da: 'Lyt til originalen' },
  'nr.ribbon.needsConnection': { en: 'Audio needs a connection', da: 'Lyd kræver internetforbindelse' },
  'nr.ribbon.downloadedChapters': { en: 'Downloaded chapters', da: 'Hentede kapitler' },
  // The speed chip's name, and the tray's (DESIGN-RULES.md 13.2; N-42).
  'nr.ribbon.speedName': { en: 'Playback speed {speed} times', da: 'Afspilningshastighed {speed} gange' },
  // The header's ■ while the ribbon is up (DESIGN-RULES.md 13.4; N-43).
  'nr.header.stop': { en: 'Stop narration', da: 'Stop oplæsningen' },
  // Audio settings (N-22; F168–F170, F250, F251).
  'nr.audio.withAccount': { en: 'With an account', da: 'Med en konto' },
  'nr.audio.everyVoiceAi': { en: 'Every voice is AI narration.', da: 'Alle stemmer er AI-oplæsning.' },
} as const satisfies Record<string, ReaderCopyRow>
