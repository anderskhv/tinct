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
  // ── Chat, dictation and Talk (slice S4 part b): production's words in LabAskPane.tsx, LabApp.tsx, useLabDictation.ts
  // DICTATION_COPY, voice/microphoneRequest.ts MICROPHONE_MESSAGES, labVoiceCall.ts LAB_CALL_COPY, labCopy.ts ──
  'ai.chatAskAbout': { en: 'Ask about {chapter}…', da: 'Spørg om {chapter} …' },
  'ai.chatMinimize': { en: 'Minimize chat', da: 'Minimer chatten' },
  'ai.chatDictate': { en: 'Dictate a question', da: 'Indtal et spørgsmål' },
  'ai.chatTalkAbout': { en: 'Talk about this book', da: 'Tal om denne bog' },
  'ai.dictStarting': { en: 'Starting microphone…', da: 'Starter mikrofonen …' },
  'ai.dictUnavailable': { en: 'Dictation is unavailable in this browser. Use your keyboard microphone or type your question.', da: 'Diktering virker ikke i denne browser. Brug tastaturets mikrofon, eller skriv dit spørgsmål.' },
  'ai.dictDenied': { en: 'Microphone access was denied. Allow it in your browser to dictate.', da: 'Adgang til mikrofonen blev afvist. Tillad den i din browser for at diktere.' },
  'ai.dictNoSpeech': { en: 'No speech heard. Tap the microphone to try again.', da: 'Ingen tale hørt. Tryk på mikrofonen for at prøve igen.' },
  'ai.dictStopped': { en: 'Dictation stopped. Tap the microphone to try again.', da: 'Dikteringen stoppede. Tryk på mikrofonen for at prøve igen.' },
  'ai.dictNoStart': { en: 'The microphone could not start. Please try again.', da: 'Mikrofonen kunne ikke starte. Prøv igen.' },
  'ai.dictFailed': { en: 'Dictation could not be turned into text. Tap the microphone to try again.', da: 'Dikteringen kunne ikke blive til tekst. Tryk på mikrofonen for at prøve igen.' },
  'ai.talkUnmute': { en: 'Unmute', da: 'Slå til' },
  'ai.talkMicBlocked': { en: 'Microphone access is blocked. Allow the microphone for this site in your browser settings, then tap Talk again.', da: 'Adgang til mikrofonen er blokeret. Tillad mikrofonen for dette websted i browserens indstillinger, og tryk så på Tal igen.' },
  // ── The plan notes (lab/PlanNoteView.tsx; approved by Anders, 24 Dec 2026) ──
  'ai.planWelcome': { en: 'Premium is free until {date}', da: 'Premium er gratis til {date}' },
  'ai.planWelcomeBody': { en: 'Listen to audiobooks, ask about any page, use Talk, and add your own books. After that you carry on with Free, unless you choose Premium.', da: 'Hør lydbøger, spørg om alle sider, brug Tal, og tilføj dine egne bøger. Derefter fortsætter du gratis, medmindre du vælger Premium.' },
  'ai.planGotIt': { en: 'Got it', da: 'Forstået' },
  'ai.planEnding': { en: 'Free Premium ends on {date}', da: 'Gratis Premium slutter {date}' },
  'ai.planEndingBody': { en: 'Books and your notes stay free. Audiobooks, Ask, Talk and your own books are $5\u00a0a\u00a0month.', da: 'Bøger og dine noter er fortsat gratis. Lydbøger, Spørg, Tal og dine egne bøger koster $5\u00a0om\u00a0måneden.' },
  'ai.planStayFree': { en: 'Continue on Free', da: 'Fortsæt gratis' },
  'ai.planKeepPremium': { en: 'Keep Premium', da: 'Behold Premium' },
  'ai.planEnded': { en: 'You are now on Free', da: 'Du er nu på Gratis' },
  'ai.planEndedBody': { en: 'Your books, place and notes are all here.', da: 'Dine bøger, din plads og dine noter er her alle sammen.' },
  'ai.planSeePremium': { en: 'See Premium', da: 'Se Premium' },
  'ai.planKeepReading': { en: 'Keep reading', da: 'Læs videre' },
  'ai.planLimitAsk': { en: 'Asking is part of Premium', da: 'At spørge er en del af Premium' },
  'ai.planLimitTalk': { en: 'Talk is part of Premium', da: 'Tal er en del af Premium' },
  'ai.planLimitListen': { en: 'Audiobooks are part of Premium', da: 'Lydbøger er en del af Premium' },
  'ai.planLimitListenBody': { en: 'Every library book is free to read.', da: 'Alle bibliotekets bøger er gratis at læse.' },
  'ai.planLimitOther': { en: 'This is part of Premium', da: 'Dette er en del af Premium' },
  'ai.planLimitBody': { en: 'Explain and Simplify are free.', da: 'Forklar og Forenkl er gratis.' },
  'ai.planNotNow': { en: 'Not now', da: 'Ikke nu' },
  'ai.planGetPremium': { en: 'Get Premium', da: 'Få Premium' },
  'ai.talkKeepTalking': { en: 'Create a free account to keep talking', da: 'Opret en gratis konto for at blive ved med at tale' },
} as const satisfies Record<string, ReaderCopyRow>

/**
 * A line production hands the new reader as English text (a dictation notice, an answer's failure) in the reader's
 * language: the row whose English it is, or the text itself when no row holds it (production's words stand).
 */
const READER_COPY_AI_BY_EN = new Map<string, keyof typeof READER_COPY_AI>(
  (Object.entries(READER_COPY_AI) as [keyof typeof READER_COPY_AI, ReaderCopyRow][])
    .filter(([, row]) => !/\{\w+\}/.test(row.en))
    .map(([key, row]) => [row.en, key]),
)
export function readerCopyAiKeyFor(text: string): keyof typeof READER_COPY_AI | null {
  return READER_COPY_AI_BY_EN.get(text) ?? null
}
