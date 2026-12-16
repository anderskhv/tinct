import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S5 (audio): rows of READER_COPY, keys starting `nr.`, English and the Danish
 * production would show (owner ruling, 8 Dec 2026; docs/design/reader-redesign/QUESTIONS.md Q-001). Only slice S5
 * edits this file, so slices built side by side never touch the same lines.
 *
 * Stored in sentence case; the ribbon's small caps are CSS (TESTS.md § 5). Rows S5 reuses from production instead of
 * adding: menu.audioSettings, sheet.voice, sheet.speed, sheet.male, sheet.female, sheet.close, top.play, top.pause,
 * top.cancelAudio, card.retry, edition.original, top.edition.
 */
export const NR_COPY_S5 = {
  // The ribbon's label (DESIGN-RULES.md 13.1; N-41): production's "AI narration" (labCopy.ts aiNarration), then the chapter.
  'nr.ribbon.aiNarration': { en: 'AI narration', da: 'AI-oplæsning' },
  // "cancel" right of the transport while the narration loads (N-41; F219, F221).
  'nr.ribbon.cancel': { en: 'Cancel', da: 'Annullér' },
  // The skips' accessible names (DESIGN-RULES.md 13.1, 17.2): 30 s on the desktop, 15 s on the phone.
  'nr.ribbon.skipBack': { en: 'Skip back', da: 'Spring tilbage' },
  'nr.ribbon.skipForward': { en: 'Skip forward', da: 'Spring frem' },
  // In place of label, scrubber and time while the view is off the voice (N-44; F233).
  'nr.ribbon.backToVoice': { en: 'Back to the voice', da: 'Tilbage til stemmen' },
  // The end of the book (DESIGN-RULES.md 13.4a; N-46; F237, F242, F247).
  'nr.ribbon.theEnd': { en: 'The end', da: 'Slut' },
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
  // The one speed control's value for screen readers (DESIGN-RULES.md 13.2, owner ruling 9 Dec 2026, owner round 1):
  // the figure is written as the reader's language writes it ("1.25 times", "1,25 gange").
  'nr.speed.valueText': { en: '{speed} times', da: '{speed} gange' },
  // The header's ■ while the ribbon is up (DESIGN-RULES.md 13.4; N-43).
  'nr.ribbon.stop': { en: 'Stop', da: 'Stop' },
  // Audio settings (N-22; F168–F170, F250, F251).
  'nr.audio.withAccount': { en: 'With an account', da: 'Med en konto' },
  // Owner ruling 9 Dec 2026 (owner round 1): "Audiobook · Original" in place of "Audiobook version / Follow main
  // version"; the edition is named plainly ("Original", "Modern English"), and the picker's follow choice says what it does.
  'nr.audio.audiobook': { en: 'Audiobook', da: 'Lydbog' },
  'nr.audio.modernEnglish': { en: 'Modern English', da: 'Moderne engelsk' },
  'nr.audio.sameAsText': { en: 'Same as the text', da: 'Samme som teksten' },
} as const satisfies Record<string, ReaderCopyRow>
