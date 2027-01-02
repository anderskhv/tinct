/**
 * The half-title of a biblical book (DESIGN-RULES.md 16.2; NEW-BEHAVIOUR.md N-58; STATES.md F290): which book a chapter
 * opens, its testament (printed on the first book of a testament only), its chapter count, and its full title. The
 * book, testament and chapters come from the edition's own sections tree (Testament → group → book → chapters), as
 * production's contents read it; the full titles are not in the edition data (STATES.md F290 "Data"), so they are
 * here, in the traditional English form of each book's heading (designer default, Q-S7-25), kept only where they add
 * to the name (Anders, 1 Jan 2027).
 */
import type { Section } from '../../../types'

export interface NrBibleBook {
  /** "Matthew", as the sections tree names it. */
  name: string
  /** "The New Testament" on the first book of a testament; null on every other book. */
  testament: string | null
  /** The book's chapter count. */
  chapters: number
  /** The chapter number of the book's chapter 1. */
  first: number
}

/** The biblical book holding the chapter, from the sections tree; null outside the Bible's tree. */
export function bibleBookOf(sections: readonly Section[] | undefined, chapterNumber: number): NrBibleBook | null {
  if (!sections?.length) return null
  for (const testament of sections) {
    const books: Section[] = []
    const walk = (list: readonly Section[] | undefined) => {
      for (const section of list ?? []) {
        if (section.chapters?.length) books.push(section)
        else walk(section.sections)
      }
    }
    walk(testament.sections)
    const index = books.findIndex(book => book.chapters?.includes(chapterNumber))
    if (index < 0) continue
    const book = books[index]
    const chapters = book.chapters ?? []
    return {
      name: book.title,
      testament: index === 0 ? `The ${testament.title}` : null,
      chapters: chapters.length,
      first: Math.min(...chapters),
    }
  }
  return null
}

/** The book opens here: the chapter is its chapter 1. */
export function opensBibleBook(book: NrBibleBook | null, chapterNumber: number): boolean {
  return !!book && book.first === chapterNumber
}

/**
 * The italic line under a book's name, only where it adds something the name does not give (Anders, 1 Jan 2027, "1 yes"):
 * the books of Moses by their place among them, and the books whose line names an author or a kind (the Gospels, the
 * letters, Acts, Revelation, Lamentations; of the deuterocanon, Wisdom and Sirach), each cut to its core. Every other
 * book has no line: "The Book of Ruth" under "Ruth", "The First Book of Samuel" under "1 Samuel" only repeat the name.
 */
const FULL_TITLES: Readonly<Record<string, string>> = {
  'Genesis': 'The First Book of Moses',
  'Exodus': 'The Second Book of Moses',
  'Leviticus': 'The Third Book of Moses',
  'Numbers': 'The Fourth Book of Moses',
  'Deuteronomy': 'The Fifth Book of Moses',
  'Lamentations': 'The Lamentations of Jeremiah',
  'Matthew': 'The Gospel according to Matthew',
  'Mark': 'The Gospel according to Mark',
  'Luke': 'The Gospel according to Luke',
  'John': 'The Gospel according to John',
  'Acts': 'The Acts of the Apostles',
  'Romans': 'The Epistle of Paul to the Romans',
  '1 Corinthians': 'The First Epistle of Paul to the Corinthians',
  '2 Corinthians': 'The Second Epistle of Paul to the Corinthians',
  'Galatians': 'The Epistle of Paul to the Galatians',
  'Ephesians': 'The Epistle of Paul to the Ephesians',
  'Philippians': 'The Epistle of Paul to the Philippians',
  'Colossians': 'The Epistle of Paul to the Colossians',
  '1 Thessalonians': 'The First Epistle of Paul to the Thessalonians',
  '2 Thessalonians': 'The Second Epistle of Paul to the Thessalonians',
  '1 Timothy': 'The First Epistle of Paul to Timothy',
  '2 Timothy': 'The Second Epistle of Paul to Timothy',
  'Titus': 'The Epistle of Paul to Titus',
  'Philemon': 'The Epistle of Paul to Philemon',
  'Hebrews': 'The Epistle to the Hebrews',
  'James': 'The General Epistle of James',
  '1 Peter': 'The First Epistle of Peter',
  '2 Peter': 'The Second Epistle of Peter',
  '1 John': 'The First Epistle of John',
  '2 John': 'The Second Epistle of John',
  '3 John': 'The Third Epistle of John',
  'Jude': 'The General Epistle of Jude',
  'Revelation': 'The Revelation of John',
  'Wisdom': 'The Wisdom of Solomon',
  'Sirach': 'The Wisdom of Jesus, Son of Sirach',
}

/** "The Gospel according to Matthew"; a book whose line would only repeat its name has none. */
export function bibleFullTitle(name: string): string | null {
  return FULL_TITLES[name] ?? null
}
