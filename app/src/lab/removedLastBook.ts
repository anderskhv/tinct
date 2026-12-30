/**
 * The reader with no book named (`/reader`: the home page's shortcut, the app's start, a reload) resumes the book read
 * last. When the reader has since taken that book off My shelf (preReader/shelfFreshStart.ts), there is nothing to
 * continue: the library opens instead, and the book, opened from there, starts as a new book (Anders, 30 Dec 2026:
 * "if you remove it from your shelf, you have removed it everywhere"). Read only: no place is written or removed.
 */
import { getBook } from '../data/bookRegistry'
import { takenOffShelfSinceRead } from '../preReader/shelfFreshStart'
import { resumePlace, type LabPositionState } from './labPosition'
import { readLabPositionLocal } from './labPositionStore'

/** The book `/reader` would resume when the reader has taken it off the shelf since reading it, else null. */
export function lastBookTakenOffShelf(state: LabPositionState | null = null): string | null {
  try {
    const held = state ?? readLabPositionLocal()
    const place = resumePlace(held)
    // Biblical places (genesis, psalms) are not shelf books; an added book not registered yet is left to the reader.
    if (!place || place.bookId === 'bible' || !getBook(place.bookId)) return null
    const settled = held.lastSettledBookId === place.bookId ? held.lastSettledAt : 0
    const readAt = Math.max(place.updatedAt ?? 0, settled ?? 0)
    return takenOffShelfSinceRead(place.bookId, readAt, held.owner ?? null) ? place.bookId : null
  } catch {
    return null
  }
}

/** Whether this `/reader` address names no book: no hand-off waiting, no book, held book or Checkout return. */
export function readerNamesNoBookToOpen(search: string, session: Pick<Storage, 'getItem'> | null, handoffKey: string): boolean {
  const params = new URLSearchParams(search)
  if (['book', 'heldBook', 'modern', 'session_id', 'userBook', 'chapter', 'share'].some(key => params.has(key))) return false
  try {
    if (session?.getItem(handoffKey)) return false
  } catch {
    return false
  }
  return true
}
