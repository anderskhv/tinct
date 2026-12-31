/**
 * A user book as a reader source: the same `LabSource` every registry book
 * loads into, built from the edition converted on this device. The reader's
 * chapter navigation goes through `loadLabBookSource`, which hands a
 * `userbook-` id to `loadUserBookSource` here; nothing about a user book is
 * ever fetched.
 */
import type { Edition } from '../../types'
import type { LabSource } from '../labSource'
import { editionSource, type UserBookEdition } from './userEdition'
import { PDF_PAGES_EDITION_KEY } from './pdfEditions'
import { EPUB_MARGIN_EDITION_KEY, PHONE_MAX_WIDTH } from './epubView'
import { isUserBookId } from './userBookId'
import { userBookLanguage } from './userBookLanguage'
import { forgetBookOpening, forgetChapterDividers, registerBookOpening, registerChapterDividers, registerChapterStructure } from '../labParagraphStyle'
import { bookFigures } from '../labFigures'
import { registerShakespeareSpeakers } from '../labVerseLines'

const editions = new Map<string, UserBookEdition>()
const editionLists = new Map<string, Edition[]>()
const chapterLists = new WeakMap<UserBookEdition, LabSource['chapters']>()

function chapterList(edition: UserBookEdition): LabSource['chapters'] {
  let list = chapterLists.get(edition)
  if (!list) {
    list = edition.chapters.map(item => ({
      number: item.number,
      title: item.title,
      wordCount: item.paragraphs.join(' ').split(/\s+/).filter(Boolean).length,
      paragraphCount: item.paragraphs.length,
      ...(item.author ? { author: item.author } : {}),
    }))
    chapterLists.set(edition, list)
  }
  return list
}

/**
 * The reader's own copy is one edition. Its key carries the language
 * (userBookLanguage: the book's tag normalised, or English text untagged),
 * which turns on hyphenation where Tinct has patterns.
 */
export function userBookEditionKey(edition: Pick<UserBookEdition, 'language' | 'chapters'>): string {
  const lang = userBookLanguage(edition)
  return lang === 'en' || lang === 'da' ? `own-${lang}` : 'own'
}

/**
 * An EPUB is one edition, and on the desktop "Margin view" too: the EPUB in
 * Add a book's margin reader (epubView.ts; choosing it leaves the reader:
 * LabApp). A PDF is two: its Tinct text, read here, and "Original pages" (on
 * the desktop "Margin view (original pages)"), the PDF itself in Add a book's
 * viewer (choosing it there leaves the reader: LabApp).
 */
export function userBookEditions(edition: UserBookEdition, { phone = typeof window !== 'undefined' && window.innerWidth < PHONE_MAX_WIDTH }: { phone?: boolean } = {}): Edition[] {
  const key = userBookEditionKey(edition)
  const pdf = editionSource(edition) !== 'epub'
  const cacheKey = `${key}/${pdf ? phone ? 'pdf' : 'pdf-desk' : phone ? 'epub' : 'epub-desk'}/${edition.title}`
  const cached = editionLists.get(cacheKey)
  if (cached) return cached
  const language = userBookLanguage(edition) ?? 'en'
  const list: Edition[] = pdf
    ? [
        { key, language, style: 'original', label: 'Tinct text', aligned: false, hasAudio: false },
        // One name everywhere (Anders, 27 Dec 2026: "we should only say Original PDF").
        { key: PDF_PAGES_EDITION_KEY, language, style: 'original', label: 'Original PDF', aligned: false, hasAudio: false },
      ]
    : [
        { key, language, style: 'original', label: 'EPUB', aligned: false, hasAudio: false },
        ...(phone ? [] : [{ key: EPUB_MARGIN_EDITION_KEY, language, style: 'original', label: 'Margin view', aligned: false, hasAudio: false } satisfies Edition]),
      ]
  editionLists.set(cacheKey, list)
  return list
}

/** Scanning-error repairs for an open book (userBookStore repairStoredInBackground), per chapter, kept for this page load. */
const repairedText = new Map<string, string[][]>()
const sameShape = (edition: UserBookEdition, chapters: string[][]) => chapters.length === edition.chapters.length
  && edition.chapters.every((chapter, i) => chapter.paragraphs.length === chapters[i].length)

/**
 * The repaired paragraphs of an open book: the chapters the reader turns to next are read repaired,
 * and a registration of the same book made after this (the reader handing its copy over) keeps them.
 */
export function registerRepairedText(bookId: string, chapters: string[][]): void {
  if (!isUserBookId(bookId)) return
  repairedText.set(bookId, chapters)
  const open = editions.get(bookId)
  if (open && sameShape(open, chapters)) registerUserBook(bookId, open)
}

export function registerUserBook(bookId: string, given: UserBookEdition): void {
  if (!isUserBookId(bookId)) return
  const repaired = repairedText.get(bookId)
  const edition = repaired && sameShape(given, repaired)
    ? { ...given, chapters: given.chapters.map((chapter, i) => ({ ...chapter, paragraphs: repaired[i] })) }
    : given
  editions.set(bookId, edition)
  // Headings, list items, labels and links are painted from what the
  // conversion recorded beside each chapter's paragraphs; the book opens under
  // its own title, above the first chapter's heading.
  for (const chapter of edition.chapters) registerChapterStructure(chapter)
  // Rules 13: a part's title page stands above the heading of the chapter it opens.
  for (const chapter of edition.chapters) registerChapterDividers(chapter.title, chapter.dividers)
  // A title none of this book's chapters opens a part under shows no other book's parts ("Chapter 1" in two books).
  const parted = new Set(edition.chapters.filter(chapter => chapter.dividers?.length).map(chapter => chapter.title))
  for (const chapter of edition.chapters) if (!parted.has(chapter.title)) forgetChapterDividers(chapter.title)
  // A play's speakers ("NORA. …") are set as labels, as in Tinct's own plays.
  if (edition.speakers) for (const chapter of edition.chapters) registerShakespeareSpeakers(chapter.paragraphs)
  const first = edition.chapters[0]
  // Another own book's opening registered under one of these titles ("Chapter 1") stands above none of them.
  for (const chapter of edition.chapters) if (chapter !== first) forgetBookOpening(chapter.title)
  if (first) registerBookOpening(first.title, { title: edition.title, subtitle: edition.subtitle, author: edition.author, ...(first.front ? { front: first.front } : {}) })
}

export function registeredUserBook(bookId: string): UserBookEdition | null {
  return editions.get(bookId) ?? null
}

export function userBookLabSource(bookId: string, edition: UserBookEdition, chapterNumber: number): LabSource {
  const chapter = edition.chapters.find(item => item.number === chapterNumber) ?? edition.chapters[0]
  const list = userBookEditions(edition)
  return {
    bookId,
    editions: list,
    bookTitle: edition.title,
    bookAuthor: edition.author,
    ...(edition.collection || edition.chapters.some(item => item.author) ? { collection: true as const } : {}),
    editionLabel: list[0].label,
    chapterLabel: chapter.title,
    chapterTitle: chapter.title,
    chapterNumber: chapter.number,
    headerBook: edition.title,
    headerChapter: chapter.title,
    paragraphs: chapter.paragraphs,
    compareParagraphs: [],
    followParagraphs: chapter.paragraphs.map((text, index) => ({ index, text })),
    chapters: chapterList(edition),
    ...(edition.chapters.some(item => item.figures?.length) ? { figures: bookFigures(edition.chapters) } : {}),
    cast: [],
  }
}

/** `loadLabBookSource` for a user book: the registered edition's chapter, or an error like a missing edition. */
export async function loadUserBookSource(input: { bookId: string; chapterNumber?: number }): Promise<LabSource> {
  const edition = registeredUserBook(input.bookId)
  if (!edition) throw new Error('This book is not open on this device')
  return userBookLabSource(input.bookId, edition, input.chapterNumber ?? 1)
}
