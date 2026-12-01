/**
 * The language Tinct answers in (Danish step 1, Anders 1 Dec 2026): one helper for every prompt and cache key.
 *
 * The reader's choice (the menu's Sprog, kept in their AI settings) rides with a request as `ai.replyLanguage`:
 * "book" (Følg bogen, the default, sent as nothing), or a language's code. The edition's language is never taken
 * from the request: the Worker derives it from the book and edition on its own allowlist (i18n/languages.ts), as
 * narration does. The answer's language is the choice, or the edition's for "book".
 *
 * English stays as it was: an English edition with "book" adds no line to any prompt and no segment to any key.
 *
 * Shared by the reader and the Worker. Pure.
 */
import { editionLanguage, isLanguageCode, languagePackage, type LanguageCode } from '../i18n/languages'

/** The reader's Sprog: follow the book (the default) or one language for every answer. */
export type ReplyLanguageChoice = 'book' | LanguageCode

/** A stored or sent choice; anything else is "book". */
export function parseReplyLanguageChoice(raw: unknown): ReplyLanguageChoice {
  return isLanguageCode(raw) ? raw : 'book'
}

export interface ReplyLanguage {
  /** The language the answer is written in. */
  code: LanguageCode
  /** The edition's own language, from the allowlist. */
  edition: LanguageCode
  /** The reader chose a language (not "book"). */
  chosen: boolean
}

/** The answer's language for this book, edition and choice. */
export function resolveReplyLanguage(bookId: string | null | undefined, editionKey: string | null | undefined, choice?: unknown): ReplyLanguage {
  const edition = editionLanguage(bookId, editionKey)
  const parsed = parseReplyLanguageChoice(choice)
  return { code: parsed === 'book' ? edition : parsed, edition, chosen: parsed !== 'book' }
}

/** Nothing to say: an English answer the reader did not ask for by name, on an English edition (every prompt as before). */
function unchanged(reply: ReplyLanguage | undefined): boolean {
  return !reply || (reply.code === 'en' && reply.edition === 'en' && !reply.chosen)
}

/**
 * The one reply-language line for a prompt, or null where the prompt stays as it was. `talk` for Talk's spoken
 * prompt. A reader who picked English by name gets the English line on an English book too, so a question asked
 * in Danish is still answered in English.
 */
export function replyLanguageLine(reply: ReplyLanguage | undefined, kind: 'reply' | 'talk' = 'reply'): string | null {
  if (unchanged(reply)) return null
  return languagePackage(reply!.code).ai[kind]
}

/**
 * The cache-key segment for an answer in this language: '' for English on an English edition, so every English
 * entry cached before keeps its key; otherwise `reply-<code>`. A Danish edition's entries therefore move to new keys
 * whatever language they are answered in: those cached before were made by prompts with no language rule and are
 * never served again, in either language.
 */
export function replyLanguageKey(reply: ReplyLanguage): string {
  return reply.code === 'en' && reply.edition === 'en' ? '' : `reply-${reply.code}`
}

/** replyLanguageKey for a book, edition and choice. */
export function replyLanguageKeyFor(bookId: string | null | undefined, editionKey: string | null | undefined, choice?: unknown): string {
  return replyLanguageKey(resolveReplyLanguage(bookId, editionKey, choice))
}
