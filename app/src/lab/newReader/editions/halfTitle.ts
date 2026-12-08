/**
 * The half-title of a biblical book (DESIGN-RULES.md 16.2; NEW-BEHAVIOUR.md N-58; STATES.md F290): which book a chapter
 * opens, its testament (printed on the first book of a testament only), its chapter count, and its full title. The
 * book, testament and chapters come from the edition's own sections tree (Testament → group → book → chapters), as
 * production's contents read it; the full titles are not in the edition data (STATES.md F290 "Data"), so they are
 * here, in the traditional English form of each book's heading (designer default, Q-S7-25).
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

const FULL_TITLES: Readonly<Record<string, string>> = {
  'Genesis': 'The First Book of Moses, called Genesis',
  'Exodus': 'The Second Book of Moses, called Exodus',
  'Leviticus': 'The Third Book of Moses, called Leviticus',
  'Numbers': 'The Fourth Book of Moses, called Numbers',
  'Deuteronomy': 'The Fifth Book of Moses, called Deuteronomy',
  'Joshua': 'The Book of Joshua',
  'Judges': 'The Book of Judges',
  'Ruth': 'The Book of Ruth',
  '1 Samuel': 'The First Book of Samuel',
  '2 Samuel': 'The Second Book of Samuel',
  '1 Kings': 'The First Book of the Kings',
  '2 Kings': 'The Second Book of the Kings',
  '1 Chronicles': 'The First Book of the Chronicles',
  '2 Chronicles': 'The Second Book of the Chronicles',
  'Ezra': 'The Book of Ezra',
  'Nehemiah': 'The Book of Nehemiah',
  'Esther': 'The Book of Esther',
  'Job': 'The Book of Job',
  'Psalms': 'The Book of Psalms',
  'Proverbs': 'The Proverbs',
  'Ecclesiastes': 'Ecclesiastes, or the Preacher',
  'Song of Solomon': 'The Song of Solomon',
  'Isaiah': 'The Book of the Prophet Isaiah',
  'Jeremiah': 'The Book of the Prophet Jeremiah',
  'Lamentations': 'The Lamentations of Jeremiah',
  'Ezekiel': 'The Book of the Prophet Ezekiel',
  'Daniel': 'The Book of Daniel',
  'Hosea': 'The Book of Hosea',
  'Joel': 'The Book of Joel',
  'Amos': 'The Book of Amos',
  'Obadiah': 'The Book of Obadiah',
  'Jonah': 'The Book of Jonah',
  'Micah': 'The Book of Micah',
  'Nahum': 'The Book of Nahum',
  'Habakkuk': 'The Book of Habakkuk',
  'Zephaniah': 'The Book of Zephaniah',
  'Haggai': 'The Book of Haggai',
  'Zechariah': 'The Book of Zechariah',
  'Malachi': 'The Book of Malachi',
  'Matthew': 'The Gospel according to Matthew',
  'Mark': 'The Gospel according to Mark',
  'Luke': 'The Gospel according to Luke',
  'John': 'The Gospel according to John',
  'Acts': 'The Acts of the Apostles',
  'Romans': 'The Letter of Paul to the Romans',
  '1 Corinthians': 'The First Letter of Paul to the Corinthians',
  '2 Corinthians': 'The Second Letter of Paul to the Corinthians',
  'Galatians': 'The Letter of Paul to the Galatians',
  'Ephesians': 'The Letter of Paul to the Ephesians',
  'Philippians': 'The Letter of Paul to the Philippians',
  'Colossians': 'The Letter of Paul to the Colossians',
  '1 Thessalonians': 'The First Letter of Paul to the Thessalonians',
  '2 Thessalonians': 'The Second Letter of Paul to the Thessalonians',
  '1 Timothy': 'The First Letter of Paul to Timothy',
  '2 Timothy': 'The Second Letter of Paul to Timothy',
  'Titus': 'The Letter of Paul to Titus',
  'Philemon': 'The Letter of Paul to Philemon',
  'Hebrews': 'The Letter to the Hebrews',
  'James': 'The Letter of James',
  '1 Peter': 'The First Letter of Peter',
  '2 Peter': 'The Second Letter of Peter',
  '1 John': 'The First Letter of John',
  '2 John': 'The Second Letter of John',
  '3 John': 'The Third Letter of John',
  'Jude': 'The Letter of Jude',
  'Revelation': 'The Revelation to John',
  'Tobit': 'The Book of Tobit',
  'Judith': 'The Book of Judith',
  'Esther (Greek)': 'The Book of Esther, from the Greek',
  '1 Maccabees': 'The First Book of the Maccabees',
  '2 Maccabees': 'The Second Book of the Maccabees',
  'Wisdom': 'The Wisdom of Solomon',
  'Sirach': 'The Wisdom of Jesus, Son of Sirach',
  'Baruch': 'The Book of Baruch',
  'Daniel (Greek)': 'The Book of Daniel, from the Greek',
}

/** "The Gospel according to Matthew"; a book not in the table has no full-title line. */
export function bibleFullTitle(name: string): string | null {
  return FULL_TITLES[name] ?? null
}
