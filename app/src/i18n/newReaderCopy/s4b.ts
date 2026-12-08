import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S4, part b (chat, Talk, dictation): rows of READER_COPY, keys starting `nr.chat.`,
 * `nr.talk.` and `nr.dict.`, English and the Danish the reader shows with Sprog = Danish (owner ruling, 8 Dec 2026:
 * every interface string in Danish, also where production today shows English only). Joined into slice S4's rows by
 * index.ts. Only S4 part b edits this file, so the three S4 parts built side by side never touch the same lines.
 *
 * Rows reused from production instead of added: menu.chat (Chat/Chat), menu.talk (Talk/Tal), card.followPlaceholder
 * (Ask a follow-up/Spørg videre), card.tryAgain (Try again/Prøv igen), sheet.close (Close/Luk), rail.open (Open/Åbn).
 * Labels are stored in sentence case and drawn in small caps by CSS (TESTS.md § 5).
 */
export const NR_COPY_S4B = {
  // ── Chat (NEW-BEHAVIOUR.md N-32) ──
  // The empty chat's field (production composerPlaceholder, LabApp.tsx:7215, English only until now).
  // Production's "{n} earlier messages" (LabAskPane.tsx:633).
  'nr.chat.unanswered': { en: 'Not answered', da: 'Ikke besvaret' },
  'nr.chat.send': { en: 'Send', da: 'Send' },
  // Production's failure lines (labCompanion.ts:297-311 LabChatError), shown in Danish with Sprog = Danish.

  // ── Dictation (NEW-BEHAVIOUR.md N-40; production useLabDictation.ts DICTATION_COPY, LabAskPane.tsx:470-473) ──
  'nr.dict.listening': { en: 'Listening — tap stop to finish', da: 'Lytter — tryk stop for at afslutte' },
  'nr.dict.writing': { en: 'Writing down what you said…', da: 'Skriver det ned, du sagde…' },

  // ── Talk (NEW-BEHAVIOUR.md N-38, N-39; production labVoiceCall.ts LAB_CALL_COPY) ──
  'nr.talk.connecting': { en: 'Connecting to AI…', da: 'Forbinder til AI…' },
  'nr.talk.live': { en: 'Live', da: 'Direkte' },
  'nr.talk.listening': { en: 'Listening', da: 'Lytter' },
  'nr.talk.thinking': { en: 'Thinking', da: 'Tænker' },
  'nr.talk.speaking': { en: 'Speaking', da: 'Taler' },
  'nr.talk.micOff': { en: 'Microphone off', da: 'Mikrofonen er slået fra' },
  'nr.talk.disconnected': { en: 'Disconnected', da: 'Afbrudt' },
  'nr.talk.mute': { en: 'Mute', da: 'Slå fra' },
  'nr.talk.speed': { en: 'Speed', da: 'Fart' },
  'nr.talk.end': { en: 'End', da: 'Afslut' },
  'nr.talk.reconnect': { en: 'Reconnect', da: 'Forbind igen' },
  // The AI disclosure under "Connecting to AI…" for the first 4 s (N-38, designer default).
  'nr.talk.aiVoice': { en: 'you are talking with an AI voice', da: 'du taler med en AI-stemme' },
  // A refused microphone (production voice/microphoneRequest.ts MICROPHONE_MESSAGES.denied, split in two lines).
  // A guest's two minutes a day (N-38).
  'nr.talk.trialEnded': { en: 'That was today’s two minutes of Talk', da: 'Det var dagens to minutter med Tal' },
  'nr.talk.createOne': { en: 'create one', da: 'opret en' },
  'nr.talk.signIn': { en: 'sign in', da: 'log ind' },
  // Talk moved the book (N-39).
  'nr.talk.moved': { en: 'moved to chapter {n}', da: 'flyttet til kapitel {n}' },
  'nr.talk.undo': { en: 'undo', da: 'fortryd' },
  // The phone's minimised strip: "⁂ talk · listening   open · end".
  'nr.talk.end.short': { en: 'end', da: 'afslut' },
} as const satisfies Record<string, ReaderCopyRow>
