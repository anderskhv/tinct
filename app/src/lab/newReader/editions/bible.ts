/**
 * The Bible in the new reader (DESIGN-RULES.md 16.2; NEW-BEHAVIOUR.md N-57; STATES.md F287–F292): the chapter head
 * "JOHN" / "CHAPTER 3." ("PSALMS" / "PSALM 23."), the header's chapter label "Psalm 23", and the short name of each
 * translation for the header's edition part. Pure functions; interface words come from READER_COPY through `t`.
 * Biblical book names and translation names are book data (QUESTIONS.md Q-S7-02), not interface words.
 */
import type { ReaderText } from '../../../i18n/readerCopy'

/** The header's short name of each translation (STATES.md F287 change 3; designer default for the three not drawn). */
export const BIBLE_SHORT_NAMES: Readonly<Record<string, string>> = {
  'bsb-en': 'Berean Standard',
  'kjv-en': 'King James',
  'web-en': 'World English',
  'webc-en': 'WEB Catholic',
}

/** "John 3" → { book: "John", number: 3 }; "1 Kings 3" → { book: "1 Kings", number: 3 }; anything else → null. */
export function bibleTitleParts(title: string): { book: string; number: number } | null {
  const match = /^(.*\S)\s+(\d+)\s*$/.exec(title.trim())
  if (!match) return null
  return { book: match[1], number: Number(match[2]) }
}

function isPsalms(book: string): boolean {
  return /^psalms?$/i.test(book.trim())
}

/** The header's chapter label and the phone pill: "Psalms 23" → "Psalm 23"; every other title as the edition has it. */
export function bibleChapterLabel(title: string, _t?: ReaderText): string {
  const parts = bibleTitleParts(title)
  if (!parts || !isPsalms(parts.book)) return title
  return `Psalm ${parts.number}`
}

/**
 * The chapter head's lines for a biblical chapter (STATES.md F287 change 1): the biblical book over the rule, then
 * "Chapter 3." ("Psalm 23." in Psalms), drawn in capitals by CSS. Null for a title that is not "<book> <number>".
 */
export function bibleHeadLines(title: string, t: ReaderText): { book: string; unit: string; name: null } | null {
  const parts = bibleTitleParts(title)
  if (!parts) return null
  // The book's words in the book's language, as every head's are (a chapter title is data): English for these
  // translations, whatever the interface's language (QUESTIONS.md Q-S7-11).
  void t
  const unit = isPsalms(parts.book) ? `Psalm ${parts.number}` : `Chapter ${parts.number}`
  return { book: parts.book, unit: `${unit}.`, name: null }
}
