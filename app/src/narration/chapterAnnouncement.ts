/**
 * The spoken chapter announcement ("Chapter 1. Loomings."): a short recording
 * played before a chapter's first sentence. Spoken navigation, like the
 * Bible's book transition (bookTransition.ts): never a paragraph of the book,
 * never highlighted, never part of the chapter's progress or length.
 *
 * The words come only from the book's own chapter list, in the house style the
 * page shows (public/lab/chapter-title.js: "Chapter 42", never "CHAPTER XLII"),
 * so page and voice agree and Roman numerals are read as numbers. The Worker
 * builds them; a request names a chapter, never words.
 */
import { normalizeTitleList, romanValue } from '../../public/lab/chapter-title.js'
import { bibleBookTransition } from './bookTransition'

export interface AnnouncedChapter { number?: number; title?: string }

export interface ChapterAnnouncementInput {
  bookId: string
  chapters: AnnouncedChapter[]
  chapter: number
  /** The edition's spoken language: 'en' (default) or 'da'. */
  language?: string | null
  /** The chapter's first paragraph: where it already begins with the title, only the number is said. */
  firstParagraph?: string | null
  /**
   * The Bible's between-books line ("You have completed Genesis. Next book: Exodus.") has just been said: the new
   * book's first chapter is then only "Chapter 1.". Honoured only where such a line leads into this chapter.
   */
  afterBookTransition?: boolean
  /** The list's titles in house style (houseStyleTitles), when the caller keeps them: reading a long list again costs. */
  houseTitles?: Array<string | null>
}

/** A book's chapter titles in house style, read together as the page reads them (a heading's shared boilerplate left out). */
export function houseStyleTitles(chapters: AnnouncedChapter[], language?: string | null): Array<string | null> {
  return normalizeTitleList(chapters.map(item => (typeof item.title === 'string' ? item.title : null)), { language: languageOf(language) })
}

/** Longest announcement: one sentence group (NARRATION_CHUNK_MAX_CHARS is 300). A longer one says only its number. */
export const CHAPTER_ANNOUNCEMENT_MAX_CHARS = 240

const BARE_LABEL: Record<string, string> = { en: 'Chapter', da: 'Kapitel' }
/** "No. 10" is read "no ten"; the word is said instead. */
const NUMBER_ABBREVIATIONS: Array<[RegExp, Record<string, string>]> = [
  [/^No\.\s*(?=\d)/u, { en: 'Number ', da: 'Nummer ' }],
  [/^Nr\.\s*(?=\d)/u, { en: 'Number ', da: 'Nummer ' }],
]

const languageOf = (language?: string | null) => (String(language || 'en').toLowerCase().split(/[-_]/)[0] === 'da' ? 'da' : 'en')

/** Letters and digits only, lower case, Roman numerals as numbers: how a title and a text are compared. */
function comparable(text: string): string {
  const words = text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ')
  // "I" is a numeral only after a label ("CHAPTER I"); longer numerals ("XIV") anywhere.
  return words.map((word, at) => (/^[ivxlc]+$/.test(word) && (word.length > 1 || LABEL_WORDS.has(words[at - 1] ?? ''))
    ? String(romanValue(word) ?? word) : word)).join(' ')
}
const LABEL_WORDS = new Set(['chapter', 'book', 'part', 'act', 'scene', 'section', 'canto', 'letter', 'kapitel', 'bog', 'del', 'akt', 'afsnit'])

/** True when `text` begins with `title` (whole words). */
function beginsWith(text: string, title: string): boolean {
  const head = comparable(title)
  if (!head) return false
  const body = comparable(text.slice(0, Math.max(400, title.length * 3)))
  return body === head || body.startsWith(`${head} `)
}

/** One spoken sentence: its own ? or ! kept, otherwise a full stop. */
function sentence(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim().replace(/[\s.,:;—–-]+$/u, '')
  if (!trimmed) return ''
  return /[?!…]$/u.test(trimmed) || /[?!][”"’)»«]$/u.test(trimmed) ? trimmed : `${trimmed}.`
}

/**
 * The words said before `chapter`, or null when there is nothing to say (no such chapter, no title, or a text
 * that already begins with its whole heading).
 */
export function chapterAnnouncementText(input: ChapterAnnouncementInput): string | null {
  const language = languageOf(input.language)
  const index = input.chapters.findIndex(item => item.number === input.chapter)
  if (index < 0) return null
  const raw = input.chapters[index].title
  if (typeof raw !== 'string' || !raw.trim() || raw.length > 400) return null
  // The Bible says the chapter's own title ("Exodus 1.", "Psalms 23."); right after "Next book: Exodus." only
  // "Chapter 1." follows (Anders, 29 Dec 2026).
  if (input.bookId === 'bible') {
    const previous = input.chapters[index - 1]
    const transition = input.afterBookTransition && typeof previous?.number === 'number'
      ? bibleBookTransition(input.bookId, input.chapters, previous.number) : null
    if (transition?.nextChapter === input.chapter) return `${BARE_LABEL[language]} 1.`
    return sentence(raw)
  }

  // The house style reads the whole list (a heading's boilerplate shared across the book is left out), as the page does.
  const listed = input.houseTitles?.length === input.chapters.length ? input.houseTitles : houseStyleTitles(input.chapters, language)
  const title = (listed[index] || raw).replace(/\s+/g, ' ').trim()

  const split = title.indexOf(' — ')
  let head = split >= 0 ? title.slice(0, split).trim() : title
  let name = split >= 0 ? title.slice(split + 3).trim() : ''
  // A bare number ("14 — The Old Man", from "XIV. THE OLD MAN") is a chapter's number.
  if (/^\d+$/.test(head)) head = `${BARE_LABEL[language]} ${head}`
  for (const [pattern, words] of NUMBER_ABBREVIATIONS) head = head.replace(pattern, words[language])
  const numbered = /\d/.test(head)
  // A heading with no number at all ("Prologue", "Dedication") is the chapter's name.
  if (!numbered && !name) { name = head; head = '' }

  // The Manual says only the number ("Section 4."), whatever its title.
  if (input.bookId === 'the-manual') name = ''
  // The text says the heading itself: only the number is said, or nothing when there is none.
  const opening = input.firstParagraph || ''
  if (name && opening && (beginsWith(opening, name) || beginsWith(opening, title) || beginsWith(opening, raw))) name = ''
  if (!name && !head) return null
  if (!name && !numbered && opening && beginsWith(opening, head)) return null

  const spoken = [sentence(head), sentence(name)].filter(Boolean).join(' ')
  if (spoken.length <= CHAPTER_ANNOUNCEMENT_MAX_CHARS) return spoken
  return head ? sentence(head) : null
}
