/**
 * Talk's microphone messages, joined into READER_COPY (readerCopy.ts) like any other reader row, and kept in a file
 * of their own so the small microphone request (voice/microphoneRequest.ts, outside the lazily loaded Talk code) can
 * read them without the whole copy table.
 *
 * One line each: what happened, the next step, and typing as the way on (8 Dec 2026: eight Talk starts failed at the
 * microphone and none of the messages offered the typed chat). `talk.mic.denied*` names the steps for the reader's
 * browser (microphoneHelpBrowser); `talk.mic.denied` is the generic one. "Tal" is Talk's Danish name (menu.talk).
 *
 * Pure: no browser or React APIs.
 */
import type { ReaderCopyRow } from './readerCopy'

export const TALK_MICROPHONE_COPY = {
  'talk.mic.denied': {
    en: 'Microphone access is blocked. Allow it for this site in your browser settings and tap Talk again, or type your question.',
    da: 'Mikrofonen er blokeret. Tillad den for dette websted i browserens indstillinger, og tryk på Tal igen, eller skriv dit spørgsmål.',
  },
  'talk.mic.deniedChrome': {
    en: 'Microphone access is blocked. Tap the site settings icon in the address bar, then Microphone, Allow. Or type your question.',
    da: 'Mikrofonen er blokeret. Tryk på ikonet for webstedsindstillinger i adresselinjen, så Mikrofon og Tillad. Eller skriv dit spørgsmål.',
  },
  'talk.mic.deniedSafariIos': {
    en: 'Microphone access is blocked. Tap aA in the address bar, then Website Settings, Microphone, Allow. Or type your question.',
    da: 'Mikrofonen er blokeret. Tryk på aA i adresselinjen, så Indstillinger for websted, Mikrofon og Tillad. Eller skriv dit spørgsmål.',
  },
  'talk.mic.deniedSafariMac': {
    en: 'Microphone access is blocked. In Safari, open Settings, Websites, Microphone, and allow this site. Or type your question.',
    da: 'Mikrofonen er blokeret. Åbn Indstillinger i Safari, så Websteder og Mikrofon, og tillad dette websted. Eller skriv dit spørgsmål.',
  },
  'talk.mic.missing': {
    en: 'No microphone was found. Connect one and tap Talk again, or type your question.',
    da: 'Der blev ikke fundet nogen mikrofon. Tilslut en, og tryk på Tal igen, eller skriv dit spørgsmål.',
  },
  'talk.mic.busy': {
    en: 'The microphone is in use by another app or call. Close it and tap Talk again, or type your question.',
    da: 'Mikrofonen bruges af en anden app eller et opkald. Luk den, og tryk på Tal igen, eller skriv dit spørgsmål.',
  },
  // WebKit also answers OverconstrainedError ("Invalid constraint") when there is no microphone at all.
  'talk.mic.constraints': {
    en: 'No microphone could start for Talk. Check that one is connected and on, then tap Talk again, or type your question.',
    da: 'Ingen mikrofon kunne starte til Tal. Tjek, at en er tilsluttet og slået til, og tryk på Tal igen, eller skriv dit spørgsmål.',
  },
  'talk.mic.audioSession': {
    en: 'Audio is busy on this device. Stop other audio and tap Talk again, or type your question.',
    da: 'Lyden er optaget på enheden. Stop anden lyd, og tryk på Tal igen, eller skriv dit spørgsmål.',
  },
  'talk.mic.timeout': {
    en: "Microphone did not become ready. Answer the browser's microphone prompt and tap Talk again, or type your question.",
    da: 'Mikrofonen blev ikke klar. Svar på browserens spørgsmål om mikrofonen, og tryk på Tal igen, eller skriv dit spørgsmål.',
  },
  'talk.mic.unavailable': {
    en: "Couldn't start voice: this browser gives Talk no microphone. Type your question instead.",
    da: 'Tal kunne ikke starte: browseren giver ikke Tal adgang til en mikrofon. Skriv dit spørgsmål i stedet.',
  },
  'talk.mic.unknown': {
    en: 'The microphone could not start. Tap Talk again, or type your question.',
    da: 'Mikrofonen kunne ikke starte. Tryk på Tal igen, eller skriv dit spørgsmål.',
  },
  /** The action beside a microphone message: opens the chat on the same book and place. */
  'talk.typeInstead': { en: 'Type instead', da: 'Skriv i stedet' },
} as const satisfies Record<string, ReaderCopyRow>

export type TalkMicrophoneCopyKey = keyof typeof TALK_MICROPHONE_COPY
