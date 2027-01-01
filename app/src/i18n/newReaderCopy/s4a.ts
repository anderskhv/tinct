import type { ReaderCopyRow } from '../readerCopy'

/**
 * The new reader's words for slice S4, part a (the cards: Explain, Evaluate, Counterpoint, Define, Ask, Primer,
 * Summary): rows of READER_COPY, keys starting `nr.ai.`, English and the Danish written in the style of readerCopy.ts
 * (owner ruling, 8 Dec 2026). Joined into NR_COPY_S4 (s4.ts). Every Danish string here is new and listed for the owner
 * in progress/S4.md. The cards' labels, close, follow-up field and failures reuse production's rows (card.*, bar.*,
 * more.*).
 */
export const NR_COPY_S4A = {
  // The define card's field (R-118; F091–F093) and the mark on the sense that fits the passage.
  'nr.ai.defineAsk': { en: 'Ask about this word', da: 'Spørg om ordet' },
  // While the microphone records, its button is a stop (owner ruling 11 Dec 2026).
  'nr.ai.stopDictation': { en: 'Stop dictating', da: 'Stop diktering' },
  'nr.ai.defineHere': { en: 'here', da: 'her' },
  // An Evaluate answer's source line (F095; QUESTIONS.md Q-S4-8): "source · {title}" in the text, so Danish reads "kilde · ".
  'nr.ai.source': { en: 'Source', da: 'Kilde' },
  // The polite announcements of a card's wait on the phone and on a page (owner ruling, Anders, 18 Dec 2026: no card
  // stands until its answer is whole).
  'nr.ai.preparing': { en: 'Preparing the answer', da: 'Svaret er på vej' },
  'nr.ai.ready': { en: 'The answer is ready', da: 'Svaret er klar' },
  // Chat's web search (1 Jan 2027): the line under a searched answer, its site names linked (webSources.ts), and the
  // plain line when the search failed or did not run, with a retry. System UI font, sentence case.
  'nr.ai.webSources': { en: 'Sources', da: 'Kilder' },
  'nr.ai.webSearchFailed': { en: 'The web search failed.', da: 'Søgningen på nettet mislykkedes.' },
  'nr.ai.webSearchLimited': { en: 'The web search did not run: too many searches in a minute.', da: 'Der blev ikke søgt på nettet: for mange søgninger på et minut.' },
  'nr.ai.webSearchAgain': { en: 'Search again', da: 'Søg igen' },
  'nr.ai.webSearchAskAgain': { en: 'Ask again to retry.', da: 'Spørg igen for at prøve en gang til.' },
} as const satisfies Record<string, ReaderCopyRow>
