/**
 * The chapter title read aloud before a chapter's first paragraph (owner, 9 Dec 2026:
 * "yes chapters should be read aloud"; docs/design/reader-redesign/states/NEW-BEHAVIOUR.md N-45).
 *
 * Spoken navigation, like the biblical book cue (bookTransition.ts): its own short
 * recording, never part of paragraph 0's text, so the chapter's paragraph indexes,
 * word indexes, text hashes and cached recordings stay exactly as they are. The
 * reader paints no words while it plays; the spoken-word trail starts at the text.
 *
 * The words are the chapter's title as the reader shows it (house style,
 * public/lab/chapter-title.js): "Chapter 3 — The Spouter-Inn" is spoken
 * "Chapter 3. The Spouter-Inn." The Worker derives them from its own copy of the
 * edition; the reader derives the same words from the title it shows, and a
 * mismatch only means the title is not read this time.
 */
import { normalizeChapterTitle, normalizeChapterTitles } from '../../public/lab/chapter-title.js'

/** Longer than any real title: something else is in the title field, and it is not read. */
export const CHAPTER_TITLE_MAX_CHARS = 300

/** House style's separators between a title's parts (" — ", and " · " in part-and-number titles). */
const PART_SEPARATOR = /\s+[—–·]\s+/u
/** Marks that may follow a sentence's final punctuation: quotes and brackets. */
const CLOSING = /[\s"'”’»«)\]]+$/u

function asSentence(part: string): string {
  const core = part.replace(CLOSING, '')
  if (/[.!?…]$/u.test(core)) return part
  // A part ending in a colon or semicolon is still a sentence of its own when spoken.
  if (/[:;,]$/u.test(part)) return `${part.slice(0, -1)}.`
  return `${part}.`
}

/** The words the narrator says for a chapter title as shown, or null when there is nothing to read. */
export function spokenChapterTitle(title: unknown): string | null {
  if (typeof title !== 'string') return null
  const text = title.replace(/\s+/g, ' ').trim()
  if (!text || text.length > CHAPTER_TITLE_MAX_CHARS || !/[\p{L}\p{N}]/u.test(text)) return null
  const parts = text.split(PART_SEPARATOR).map(part => part.trim()).filter(part => /[\p{L}\p{N}]/u.test(part))
  if (parts.length === 0) return null
  return parts.map(asSentence).join(' ')
}

interface TitledChapter { number?: number; title?: unknown }

/**
 * The Worker's spoken title for `chapter` of an edition, from the edition's own chapter list
 * in the house style the reader shows (read together, as labChapterTitles.ts does). The Bible
 * keeps its own titles, as the reader does.
 */
export function editionChapterTitleCue(bookId: string, chapters: TitledChapter[], chapter: number, language?: string | null): string | null {
  if (!Array.isArray(chapters)) return null
  const at = chapters.findIndex(item => item?.number === chapter)
  const index = at >= 0 ? at : chapter - 1
  const entry = chapters[index]
  if (!entry || typeof entry.title !== 'string') return null
  if (bookId === 'bible') return spokenChapterTitle(entry.title)
  const shown = normalizeChapterTitles(chapters.map(item => ({ title: typeof item?.title === 'string' ? item.title : '' })), { language })
  return spokenChapterTitle(shown[index]?.title ?? normalizeChapterTitle(entry.title, { language }))
}
