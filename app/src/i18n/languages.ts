/**
 * Tinct's languages, one package each (Danish step 1, Anders 1 Dec 2026; docs/localization/CONCEPT.md). A language
 * is one entry here plus its content: its code, the edition key its books are read in, the search slug of its door,
 * its own name, what the AI is told to answer in it, and the one line a reader sees the first time an edition in it
 * opens. Adding Swedish or German later means one more entry (and the editions, on their own allowlist), with no
 * new code paths.
 *
 * Shared by the reader and the Worker. Pure: no browser or Worker APIs.
 *
 * Step 1 uses the language for the companion's answers only. The interface stays English (step 2), apart from the
 * few fixed Danish strings below.
 */
import { isOfferedDanishEdition } from '../data/editionAvailability'

export type LanguageCode = 'en' | 'da'

export interface LanguagePackage {
  code: LanguageCode
  /** The language's own name: its choice in the menu's Sprog. */
  name: string
  /** Its name in English, as the prompts name it. */
  englishName: string
  /** The edition key its books are read in (`modern-da`); null for English, the default every other edition is. */
  editionKey: string | null
  /** The search slug of its door (`/nudansk`); null for English. */
  slug: string | null
  /**
   * Whether this book's edition is offered in this language, on Tinct's own allowlist: the Worker decides a
   * request's language from this, never from a language a client sends (as narration does, narrationCore.ts).
   */
  offers: (bookId: string, editionKey: string) => boolean
  /** What the AI is told: `reply` for typed answers and cards, `talk` for Talk's spoken answers. */
  ai: { reply: string; talk: string }
  /** The one-time line under the chapter heading the first time an edition in this language opens; null for English. */
  notice: string | null
}

const KEEP_FORMAT = 'Keep structured response keys, JSON field names and any required output format unchanged.'

export const ENGLISH: LanguagePackage = {
  code: 'en',
  name: 'English',
  englishName: 'English',
  editionKey: null,
  slug: null,
  // English is what every edition without a language of its own is read in.
  offers: () => true,
  ai: {
    reply: `Reply language: English. Write every answer in English, whatever the language of the book, the passage or the question, unless the reader explicitly asks for another language in this conversation. ${KEEP_FORMAT}`,
    talk: 'Reply language: English. Speak English with the reader: every answer is in English, unless the reader asks for another language.',
  },
  notice: null,
}

export const DANISH: LanguagePackage = {
  code: 'da',
  name: 'Dansk',
  englishName: 'Danish',
  editionKey: 'modern-da',
  slug: 'nudansk',
  offers: (bookId, editionKey) => isOfferedDanishEdition(bookId, editionKey),
  ai: {
    reply: `Reply language: Danish. Write every answer in Danish, whatever the language of the book, the passage or the question, unless the reader explicitly asks for another language in this conversation. Simplify gives plain, everyday Danish. ${KEEP_FORMAT}`,
    talk: 'Reply language: Danish. Speak Danish with the reader: every answer is in Danish, unless the reader asks for another language.',
  },
  notice: 'Tinct taler nu dansk her. Skift under menuen → Sprog.',
}

/** Every package, English first. */
export const LANGUAGES: readonly LanguagePackage[] = [ENGLISH, DANISH]
/** The languages an edition can be in besides English, in menu order. */
export const OTHER_LANGUAGES: readonly LanguagePackage[] = LANGUAGES.filter(language => language.code !== 'en')
export const LANGUAGE_CODES: readonly LanguageCode[] = LANGUAGES.map(language => language.code)

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && (LANGUAGE_CODES as readonly string[]).includes(value)
}

export function languagePackage(code: LanguageCode): LanguagePackage {
  return LANGUAGES.find(language => language.code === code) ?? ENGLISH
}

/**
 * The language a book's edition is in, from the allowlist: the package whose edition this is, else English. An
 * edition that is not offered (a withdrawn Danish file) is English here, as narration treats it.
 */
export function editionLanguage(bookId: string | null | undefined, editionKey: string | null | undefined): LanguageCode {
  if (!bookId || !editionKey) return 'en'
  return OTHER_LANGUAGES.find(language => language.offers(bookId, editionKey))?.code ?? 'en'
}

/** The menu's Sprog (fixed Danish strings, checked by Anders). The choices are "Følg bogen" and each language's own name. */
export const REPLY_LANGUAGE_MENU = {
  label: 'Sprog',
  followBook: 'Følg bogen',
  note: 'Sproget, Tinct svarer på.',
} as const
