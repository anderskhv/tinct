/**
 * A reader's own PDF: its note numbers open their notes where they stand, in the box Tinct's own footnotes open
 * (LabFootnote), in a converted text and in one read from the page images. The number is part of the text already ("value.¹⁷") and the note is gathered at the chapter's end, or in
 * the book's list of notes; nothing of the text, its words or its places changes.
 */
import type { PlacedFootnote } from '../labFootnotes'
import { isPower } from './noteMarks'
import type { UserBookChapter } from './userEdition'

type NotedChapter = Pick<UserBookChapter, 'number' | 'paragraphs' | 'pages' | 'pageBreaks' | 'notes'>
interface Note { number: number; page: number; text: string }

const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹'
/** A word that ends in one raised number: after a mark of print, or on a word of two letters or more ("m²" is a power). */
const MARKED = /(?:\p{L}{2}|\d{4}|[.,;:!?…)\]”’"'»])([⁰¹²³⁴⁵⁶⁷⁸⁹]{1,3})[.,;:!?…)\]”’"'»—]*$/u
/** "50 cm²", "AREA 30 KM²", "E = mc²", "(x + y)²", and any plain figure to the second or third ("1000²"): no note. */
const power = (word: string, raised: string): boolean => {
  const base = word.slice(0, word.lastIndexOf(raised))
  return isPower(base, raised) || isPower(base.toLowerCase(), raised) || (/^[²³]$/.test(raised) && /\d$/.test(base))
}
/** "12. Locke", "12) Locke", "12 Locke", "12Locke", and "12, Locke" where the point was misread; not "1958 was", "1.5 m" or "10-fold". */
const NOTE = /^(\d{1,3})(?!\d)(?:[.)](?!\d)\s*|,\s+(?=\D)|\s+|(?=[\p{Lu}“‘"'(\[]))(?=\S)/u
/** A note whose number was read as letters: "V7. Strauss". */
const UNREAD = /^\S{1,3}[.,]\s+(?=\S)/
const HEADING = /^(?:end|foot)?notes\W*$/i

/** The page a paragraph ends on. */
const endPage = (chapter: NotedChapter, paragraph: number): number | undefined =>
  (chapter.pageBreaks ?? []).reduce((page, [at, , next]) => at === paragraph ? next : page, chapter.pages?.[paragraph])
/** The notes begin on a page the text runs on past: gathered from the pages' feet (a text read from page images, ocrEdition.ts), not a list printed at the end. */
const turnsBack = (chapter: NotedChapter, at: number): boolean => {
  const first = chapter.pages?.[at + 1], last = endPage(chapter, at - 1)
  return first !== undefined && last !== undefined && first < last
}
/** Where a chapter's notes begin: as the conversion recorded, or under the heading of a list. Its length: none. */
function notesFrom(chapter: NotedChapter): number {
  if (chapter.notes !== undefined) return chapter.notes
  const at = chapter.paragraphs.map(text => HEADING.test(text.trim())).lastIndexOf(true)
  return at >= 0 && chapter.paragraphs.slice(at + 1).filter(text => NOTE.test(text)).length >= (turnsBack(chapter, at) ? 1 : 3) ? at : chapter.paragraphs.length
}
const fromFeet = (chapter: NotedChapter): boolean => chapter.notes === undefined && turnsBack(chapter, notesFrom(chapter))
/** A text read from page images before its notes' beginning was recorded: notes that begin on the text's last page may be that page's own or a list. */
const unsure = (chapter: NotedChapter): boolean => {
  const at = notesFrom(chapter)
  return chapter.notes === undefined && at < chapter.paragraphs.length && !turnsBack(chapter, at) && chapter.pages?.[at + 1] === endPage(chapter, at - 1)
}

function notesOf(chapter: NotedChapter): Note[] {
  const from = notesFrom(chapter)
  const listed = chapter.paragraphs.flatMap((text, i) => {
    if (i < from) return []
    const number = NOTE.exec(text), start = number ?? UNREAD.exec(text)
    return start ? [{ number: number ? Number(number[1]) : 0, page: chapter.pages?.[i] ?? 0, text: text.slice(start[0].length) }] : []
  })
  // Read as something else in a list that counts on around it ("54, 55, 50, 57, 58"; "76, V7, 78"), it is the one between
  // its neighbours. Notes gathered from the pages' feet may count from 1 on each page: there nothing is inferred.
  const counts = (i: number) => listed[i - 1]?.number > 0 && listed[i + 1]?.number === listed[i - 1].number + 2
    && [-3, -2, 2, 3].some(step => listed[i + step] !== undefined && listed[i + step].number === listed[i - 1].number + 1 + step)
  const misread = (i: number) => listed[i].number !== 1 && listed[i].number !== listed[i - 1].number && listed[i].number !== listed[i + 1].number
  return (chapter.notes !== undefined || fromFeet(chapter) ? listed : listed.map((note, i) => counts(i) && misread(i) ? { ...note, number: listed[i - 1].number + 1 } : note))
    .filter(note => note.number > 0)
}

/** The page a word of a chapter was printed on. */
function pageOf(chapter: NotedChapter, paragraph: number, word: number): number {
  let page = chapter.pages?.[paragraph] ?? 0
  for (const [at, from, next] of chapter.pageBreaks ?? []) if (at === paragraph && from <= word) page = next
  return page
}

/** The raised numbers of a chapter's text, each on its word. */
function marksOf(chapter: NotedChapter): Array<{ number: number; paragraphIndex: number; wordIndex: number }> {
  return chapter.paragraphs.slice(0, notesFrom(chapter)).flatMap((text, paragraphIndex) => !/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(text) ? [] :
    text.split(/\s+/).filter(Boolean).flatMap((word, wordIndex) => {
      const mark = MARKED.exec(word)
      return mark && !power(word, mark[1]) ? [{ number: Number(mark[1].replace(/./g, digit => String(RAISED.indexOf(digit)))), paragraphIndex, wordIndex }] : []
    }))
}

/**
 * The notes a chapter's numbers open. A footnote (`notes`: gathered from the pages' feet) is the one with its number on the
 * number's own page; a printed list's is the one with its number in the list that closes this part of the book. The number
 * must stand once in the text and once in the notes, or it opens nothing: a wrong note is worse than none.
 * `pageRead`: the text was read from page images.
 */
export function placeOwnFootnotes(chapters: readonly NotedChapter[], chapterNumber: number, pageRead = false): PlacedFootnote[] {
  const at = chapters.findIndex(chapter => chapter.number === chapterNumber), chapter = chapters[at]
  if (!chapter) return []
  const marks = marksOf(chapter)
  if (!marks.length) return []
  const only = <T,>(found: T[]): T | null => found.length === 1 ? found[0] : null
  let find: (mark: (typeof marks)[number]) => Note | null
  if (chapter.notes !== undefined || fromFeet(chapter)) {
    const notes = notesOf(chapter), page = (mark: (typeof marks)[number]) => pageOf(chapter, mark.paragraphIndex, mark.wordIndex)
    find = mark => only(marks.filter(other => other.number === mark.number && page(other) === page(mark))) && only(notes.filter(note => note.number === mark.number && note.page === page(mark)))
  } else {
    const listed = (item: NotedChapter) => item.notes === undefined && notesFrom(item) < item.paragraphs.length && !fromFeet(item)
    const close = chapters.findIndex((item, i) => i >= at && listed(item))
    if (close < 0 || (pageRead && unsure(chapters[close]))) return []
    let open = at
    while (open > 0 && !listed(chapters[open - 1])) open--
    const notes = notesOf(chapters[close]), all = chapters.slice(open, close + 1).flatMap(marksOf)
    find = mark => only(all.filter(other => other.number === mark.number)) && only(notes.filter(note => note.number === mark.number))
  }
  return marks.flatMap(mark => {
    const note = find(mark)
    return note ? [{ id: `own-${chapterNumber}-${mark.paragraphIndex}-${mark.wordIndex}`, ...mark, text: note.text, inText: true as const }] : []
  })
}
