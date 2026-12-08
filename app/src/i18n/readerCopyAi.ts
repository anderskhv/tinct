import type { ReaderCopyRow } from './readerCopy'

/**
 * Words of the reader's AI surfaces that production keeps outside READER_COPY and shows in English to every reader
 * today: AI settings (lab/LabAiSettings.tsx AI_SETTINGS_COPY), the allowance (lab/labAiAllowance.ts AI_USAGE_COPY),
 * the answer errors (lab/labCompanion.ts LabChatError, lab/labCopy.ts) and the wait line. The new reader shows them in
 * the reader's interface language (owner ruling on Danish, 8 Dec 2026: "with Sprog = Danish the new reader shows ALL
 * its interface text in Danish, including … AI allowance, AI settings, wait lines"), so they are rows here, with
 * production's English letter for letter (readerCopyAi.test.ts holds them to production's constants) and new Danish
 * listed for the owner (docs/design/reader-redesign/progress/S4c.md).
 *
 * Also here: the two place lines of catch me up, which the frames draw (F181, F182, F186, F187, F191, F192) but the
 * package's copy list leaves out, so they cannot be `nr.` rows (readerCopy.newReader.test.ts).
 *
 * The old reader reads none of these rows: it keeps its own constants, so nothing changes with the switch off.
 */
export const READER_COPY_AI = {
  // ── AI settings (LabAiSettings.tsx AI_SETTINGS_COPY) ──
  'ai.settingsGeneral': { en: 'General', da: 'Generelt' },
  'ai.settingsThisBook': { en: 'This book', da: 'Denne bog' },
  'ai.length': { en: 'Length', da: 'Længde' },
  'ai.lengthBrief': { en: 'Brief', da: 'Kort' },
  'ai.lengthStandard': { en: 'Standard', da: 'Standard' },
  'ai.lengthDetailed': { en: 'Detailed', da: 'Uddybende' },
  'ai.settingsReset': { en: 'Reset to defaults', da: 'Nulstil til standard' },
  'ai.settingsBookScope': { en: 'Anything set here applies to this book only.', da: 'Alt, du indstiller her, gælder kun denne bog.' },
  'ai.settingsInstructions': { en: 'Your instructions', da: 'Dine instruktioner' },
  'ai.settingsUpload': { en: 'Upload .md', da: 'Upload .md' },
  'ai.settingsUploadCut': { en: 'The file was longer than {max} characters: its first {max} are kept.', da: 'Filen var længere end {max} tegn: de første {max} er gemt.' },
  'ai.settingsUploadFailed': { en: 'That file could not be read. Choose a .md or .txt file.', da: 'Filen kunne ikke læses. Vælg en .md- eller .txt-fil.' },
  'ai.readingAngleHint': { en: 'Why you are reading this book, or what you want to get out of it. Every Explain, Ask, Primer and Summary in this book is written with it in mind.', da: 'Hvorfor du læser bogen, eller hvad du vil have ud af den. Hver forklaring, hvert svar, hver introduktion og hvert resumé i bogen skrives med det for øje.' },
  'ai.readingAnglePlaceholder': { en: 'For example: I’m preparing a seminar on this book. Or: I want to follow how the main character changes.', da: 'For eksempel: Jeg forbereder et seminar om bogen. Eller: Jeg vil følge, hvordan hovedpersonen forandrer sig.' },
  'ai.dictateAngle': { en: 'Dictate your reading angle', da: 'Indtal din læsevinkel' },
  'ai.stopDictation': { en: 'Stop dictation', da: 'Stop diktering' },
  'ai.back': { en: 'Back', da: 'Tilbage' },
  // ── The allowance (labAiAllowance.ts AI_USAGE_COPY) ──
  'ai.use': { en: 'AI use', da: 'AI-forbrug' },
  'ai.useResets': { en: 'Resets {date}', da: 'Nulstilles {date}' },
  'ai.useLow': { en: 'Running low.', da: 'Ved at være brugt op.' },
  'ai.useIncludesTopUp': { en: 'Includes your top-up.', da: 'Medregner din opfyldning.' },
  'ai.usePaused': { en: 'AI features are paused. Reading and listening carry on.', da: 'AI-funktionerne er sat på pause. Du kan stadig læse og lytte.' },
  'ai.usePausedUntil': { en: 'AI features are paused until {date}. Reading and listening carry on.', da: 'AI-funktionerne er sat på pause indtil {date}. Du kan stadig læse og lytte.' },
  'ai.topUpSmall': { en: 'Buy a $5 top-up', da: 'Køb en opfyldning til $5' },
  'ai.topUpLarge': { en: 'Buy a $10 top-up', da: 'Køb en opfyldning til $10' },
  'ai.topUpFailed': { en: 'Could not open checkout. Try again.', da: 'Betalingen kunne ikke åbnes. Prøv igen.' },
  // ── Answer errors (labCompanion.ts LabChatError, labCopy.ts) ──
  'ai.busyService': { en: 'The answer service is busy. Please try again shortly.', da: 'Svartjenesten har travlt. Prøv igen om lidt.' },
  'ai.busyChat': { en: 'Chat is busy. Please try again in a minute.', da: 'Chatten har travlt. Prøv igen om et minut.' },
  'ai.interrupted': { en: 'The answer was interrupted. Please try again.', da: 'Svaret blev afbrudt. Prøv igen.' },
  'ai.unavailable': { en: 'The answer service is unavailable. Please try again later.', da: 'Svartjenesten er ikke tilgængelig. Prøv igen senere.' },
  'ai.resting': { en: 'AI is resting — try again later.', da: 'AI hviler — prøv igen senere.' },
  'ai.signIn': { en: 'Sign in', da: 'Log ind' },
  // Offline, for an action without its own line (NEW-BEHAVIOUR.md N-37: "the action's name changes").
  'ai.offlineAction': { en: '{action} needs a connection. You can keep reading.', da: '{action} kræver forbindelse. Du kan læse videre.' },
  // ── Waiting (labCompanion.ts LAB_STILL_LOOKING_LINE; MOTION.md M-28) ──
  'ai.stillLooking': { en: 'Still looking, back in a moment.', da: 'Leder stadig, tilbage om et øjeblik.' },
  // ── Catch me up: the "you are here" place line (NEW-BEHAVIOUR.md N-33; ERRATA F186, F192) ──
  'ai.catchUpPlace': { en: '{chapter}, {percent}% in', da: '{chapter}, {percent} % inde' },
  'ai.catchUpStart': { en: '{chapter}, at the start', da: '{chapter}, ved begyndelsen' },
} as const satisfies Record<string, ReaderCopyRow>
