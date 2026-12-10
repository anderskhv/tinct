import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S4, part c (AI settings; waiting, failures and offline; guest limit, allowance and
 * top-ups; catch me up): rows of READER_COPY, keys starting `nr.ai.`, English as the package's copy list words it and
 * the Danish written in the style of readerCopy.ts (owner ruling, 8 Dec 2026). Joined into NR_COPY_S4 (s4.ts).
 * Every Danish string here is new and listed for the owner in progress/S4c.md.
 *
 * Production's own words that live outside READER_COPY today (AI settings, the allowance, the answer errors) are rows
 * of i18n/readerCopyAi.ts, not here: their English is production's, not the package's.
 */
export const NR_COPY_S4C = {
  // AI settings, General (DESIGN-RULES.md 8.5; F173, F174, F176): production's hint without "quizzes", its per-action
  // label without "Recap, Quiz me". "Per action" is set in medium weight; the rest of the line follows it.
  'nr.ai.settingsHint': { en: 'Loaded as context in every AI interaction: answers, explanations, summaries and Talk.', da: 'Indlæses som baggrund i alt, hvad AI gør: svar, forklaringer, resuméer og Tal.' },
  'nr.ai.perAction': { en: 'Per action (optional): Explain, Ask, Primer, Summary, Counterpoint', da: 'Pr. handling (valgfrit): Forklar, Spørg, Introduktion, Resumé, Modargument' },
  // "Kept on this device only" (NEW-BEHAVIOUR.md N-36; F255).
  'nr.ai.keptOnDevice': { en: 'Kept on this device only: it could not be saved to your account.', da: 'Kun gemt på denne enhed: det kunne ikke gemmes på din konto.' },
  'nr.ai.retrySaving': { en: 'retry saving', da: 'prøv at gemme igen' },
  // Offline (NEW-BEHAVIOUR.md N-37; F268, F269). Other actions use readerCopyAi.ts `ai.offlineAction`.
  'nr.ai.explainOffline': { en: 'Explain needs a connection. You can keep reading.', da: 'Forklaring kræver forbindelse. Du kan læse videre.' },
  'nr.ai.chatOffline': { en: 'Chat needs a connection. You can keep reading.', da: 'Chat kræver forbindelse. Du kan læse videre.' },
  // A guest's eleventh AI action (DESIGN-RULES.md 12.3; NEW-BEHAVIOUR.md N-34; F275–F278).
  'nr.ai.guestLimit': { en: 'Create a free account to keep using AI. Your question is kept.', da: 'Opret en gratis konto for at blive ved med at bruge AI. Dit spørgsmål er gemt.' },
  'nr.ai.createOne': { en: 'create one', da: 'opret en' },
  // The used-up allowance (NEW-BEHAVIOUR.md N-35; F282, F283, F285, F286): the word before the $5 and $10 pills.
  'nr.ai.topUp': { en: 'top up', da: 'fyld op' },
} as const satisfies Record<string, ReaderCopyRow>
