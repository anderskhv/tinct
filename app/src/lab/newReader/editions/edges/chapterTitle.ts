/**
 * The name of the chapter a reader is in when its edition's text could not be read (F273): the bar still names it
 * ("Chapter 4 — The Counterpane"). The edition's chapter list is a file of its own, read here once more; it is
 * production's own list (data/editionLoader.ts), so no new request kind is made.
 */
import { loadEditionChapterList } from '../../../../data/editionLoader'

export async function nrChapterTitle(bookId: string, editionKey: string, chapterNumber: number): Promise<string | null> {
  try {
    const chapters = await loadEditionChapterList(bookId, editionKey as Parameters<typeof loadEditionChapterList>[1])
    return chapters.find(chapter => chapter.number === chapterNumber)?.title ?? null
  } catch {
    return null
  }
}
