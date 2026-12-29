/**
 * A reader's own book in the new reader (DESIGN-RULES.md 4.8; NEW-BEHAVIOUR.md N-63; STATES.md F330–F337): the head of
 * a section that has a name only ("CHAPTER 1." over "The Gathering."), and the source line of a PDF's Tinct text
 * ("from your pdf · Plato, Symposium") in the primer line's place. Pure; interface words through `t`.
 */
import type { ReaderText } from '../../../i18n/readerCopy'
import { repeatsNumber } from '../core/text'

/** A section named "The Gathering" heads as "Chapter 1." with its name under it; a "Chapter 3 — …" title as any book's. */
export function ownHeadLines(title: string, chapterNumber: number, bookTitle: string, t: ReaderText): { book: string; unit: string; name: string | null } | null {
  const name = title.trim()
  if (!name || /^(chapter|kapitel|part|book|act|letter)\s+[\dIVXLC]+\b/i.test(name) || repeatsNumber(name, chapterNumber)) return null
  // A page range supplied by the PDF converter is not a chapter title.
  if (/^Pages \d+–\d+$/.test(name)) return { book: bookTitle, unit: name, name: null }
  void t
  return { book: bookTitle, unit: `Chapter ${chapterNumber}.`, name: /[.!?…:;]$/.test(name) ? name : `${name}.` }
}

/** "from your pdf · Plato, Symposium" (stored so; small caps by CSS). The title alone when the PDF names no author. */
export function ownPdfSource(edition: { title?: string; author?: string } | null | undefined, t: ReaderText): string | null {
  const title = edition?.title?.trim()
  if (!title) return null
  const author = edition?.author?.trim()
  return `${t('nr.pdf.source')} · ${author ? `${author}, ${title}` : title}`
}
