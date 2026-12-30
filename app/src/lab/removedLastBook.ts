/**
 * The reader with no book named (`/reader`: the home page's shortcut, the app's start, a reload) resumes the book read
 * last. When the reader has since taken that book off My shelf (preReader/shelfFreshStart.ts), there is nothing to
 * continue: the library opens instead, and the book, opened from there, starts as a new book (Anders, 30 Dec 2026:
 * "if you remove it from your shelf, you have removed it everywhere"). Read only: no place is written or removed.
 */
import { getBook } from '../data/bookRegistry'
import { takenOffShelfSinceRead } from '../preReader/shelfFreshStart'
import { libraryBookIdForPlace, resumePlace, type LabPositionState } from './labPosition'
import { readLabPositionLocal } from './labPositionStore'

/**
 * When the reader last read a library book on this device: its newest place, and the time they last settled in it.
 * The Bible's places are kept per biblical book (genesis, psalms): every one of them counts for the Bible.
 */
export function libraryBookReadAt(state: LabPositionState, libraryBookId: string): number {
  const library = (placeBookId: string) => libraryBookIdForPlace(placeBookId, id => getBook(id)?.id)
  let at = 0
  for (const [key, place] of Object.entries(state.books)) {
    if (library(place?.bookId || key) === libraryBookId) at = Math.max(at, place?.updatedAt ?? 0)
  }
  if (state.lastSettledBookId && library(state.lastSettledBookId) === libraryBookId) at = Math.max(at, state.lastSettledAt ?? 0)
  return at
}

/** The library book `/reader` would resume when the reader has taken it off the shelf since reading it, else null. */
export function lastBookTakenOffShelf(state: LabPositionState | null = null): string | null {
  try {
    const held = state ?? readLabPositionLocal()
    const place = resumePlace(held)
    if (!place) return null
    // A biblical place (genesis, psalms) is the Bible's; an added book not registered yet is left to the reader.
    const bookId = libraryBookIdForPlace(place.bookId, id => getBook(id)?.id)
    if (!bookId) return null
    return takenOffShelfSinceRead(bookId, libraryBookReadAt(held, bookId), held.owner ?? null) ? bookId : null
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
