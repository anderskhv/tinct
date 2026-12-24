/**
 * A Bible place that does not exist in the edition read, read at its verse (production read-through, 10 Dec 2026,
 * bug 4: "psalms 23:9:3" synced with the King James chosen, whose Psalm 23 has two paragraphs, opened at verse 1).
 * Such a place was written before an edition change carried places by verse; it is in the numbering of another
 * edition. It is read in the first of the book's other editions of that chapter that has it, and carried by verse
 * (labVersePlace.ts). Nothing is written here: the reader's next save writes the place it shows.
 */
import { bibleEditionHasChapter } from '../data/bibleEditionChapters'
import { getBook } from '../data/bookRegistry'
import { loadChapterText } from '../readingMemory/chapterText'
import { chapterEditionKey } from './labEditionSwitch'
import { placeInText, repairPlaceByVerse, type VersePlace } from './labVersePlace'

export interface BibleRestoreRepair<T extends VersePlace> {
  /** The restore target this answers (the reader applies it only while that is still the target). */
  target: T
  place: VersePlace
}

/** The repair of `target` in the loaded chapter, or null when it needs none. Never rejects. */
export async function bibleRestoreRepair<T extends VersePlace>(
  loaded: { bookId: string; chapterNumber: number; paragraphs: string[] },
  target: T | null,
  load: typeof loadChapterText = loadChapterText,
): Promise<BibleRestoreRepair<T> | null> {
  if (!target || (loaded.bookId || 'bible') !== 'bible' || !loaded.paragraphs.length || placeInText(loaded.paragraphs, target)) return null
  const shown = chapterEditionKey(loaded.paragraphs)
  const keys = (getBook('bible')?.editions ?? []).map(edition => edition.key)
    .filter(key => key !== shown && bibleEditionHasChapter(key, loaded.chapterNumber))
  const others = await Promise.all(keys.map(editionKey => load({ bookId: 'bible', editionKey, chapterNumber: loaded.chapterNumber })
    .then(chapter => chapter?.paragraphs ?? null, () => null)))
  return { target, place: repairPlaceByVerse(loaded.paragraphs, target, others.filter((text): text is string[] => !!text?.length)) }
}
