/**
 * A reader's own book in the new reader (DESIGN-RULES.md 4.8; NEW-BEHAVIOUR.md N-63; STATES.md F330–F337): the head of
 * a section that has a name only ("CHAPTER 1." over "The Gathering."), and the source line of a PDF's Tinct text
 * ("from your pdf · Plato, Symposium") in the primer line's place. Pure; interface words through `t`.
 */
import type { ReaderText } from '../../../i18n/readerCopy'
import { repeatsNumber } from '../core/text'

const FRONT_MATTER = /^(?:dedication|epigraph|foreword|preface|prologue|epilogue|afterword|introduction|acknowledge?ments|about the (?:author|e-?book|book))\.?$/i

/** A section named "The Gathering" heads as "Chapter 1." with its name under it; a "Chapter 3 — …" title as any book's. */
export function ownHeadLines(title: string, chapterNumber: number, bookTitle: string, t: ReaderText): { book: string; unit: string; name: string | null } | null {
  const name = title.trim()
  if (!name || /^(chapter|kapitel|part|book|act|letter)\s+[\dIVXLC]+\b/i.test(name) || repeatsNumber(name, chapterNumber)) return null
  // A title that is only the unit's word (a contents read without its numbers: "Chapter") names nothing: the number
  // line stands alone, never over "Chapter." (Anders, 30 Dec 2026).
  // A book's front or back matter ("Dedication", "Preface", "Epilogue") is named alone, without a number, as in the
  // library's books.
  if (FRONT_MATTER.test(name)) return { book: bookTitle, unit: /[.!?…:;]$/.test(name) ? name : `${name}.`, name: null }
  const bare = /^(chapter|kapitel|part|book|act|letter|section)\.?$/i.exec(name)?.[1]
  if (bare) return { book: bookTitle, unit: `${bare[0].toUpperCase()}${bare.slice(1).toLowerCase()} ${chapterNumber}.`, name: null }
  // A page range supplied by the PDF converter is not a chapter title.
  if (/^Pages \d+–\d+$/.test(name)) return { book: bookTitle, unit: name, name: null }
  void t
  return { book: bookTitle, unit: `Chapter ${chapterNumber}.`, name: /[.!?…:;]$/.test(name) ? name : `${name}.` }
}

/**
 * The number a chapter of a reader's own book is headed with: its place among the chapters that are not front or back
 * matter ("Dedication", "Preface" are headed without one), so the chapter after a dedication is "Chapter 1".
 */
export function ownHeadNumber(chapters: ReadonlyArray<{ number: number; title: string }>, chapterNumber: number): number {
  return chapterNumber - chapters.filter(chapter => chapter.number < chapterNumber && FRONT_MATTER.test(chapter.title.trim())).length
}

/** "from your pdf · Plato, Symposium" (stored so; small caps by CSS). The title alone when the PDF names no author. */
export function ownPdfSource(edition: { title?: string; author?: string } | null | undefined, t: ReaderText): string | null {
  const title = edition?.title?.trim()
  if (!title) return null
  const author = edition?.author?.trim()
  return `${t('nr.pdf.source')} · ${author ? `${author}, ${title}` : title}`
}
