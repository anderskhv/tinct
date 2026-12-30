/**
 * A book taken off My shelf ("Remove from shelf", not Read later) since it was last read opens as a new book, from
 * every way in (Anders, 30 Dec 2026: "if you remove it from your shelf, you have removed it everywhere ... so it should
 * open anew"). The same rule as the shelf's own (readingNow.ts removedSince): reading the book again ends it, and
 * putting it back on the shelf ends it too. Nothing is deleted: the saved place, finished chapters, highlights and
 * notes stay, so Contents and the Notebook still show what was read.
 *
 * The viewer is the account the device's records belong to; a signed-in reader whose local position record has no owner
 * yet reads the guest shelf and resumes as before (the safe side).
 *
 * The membership is the one this device holds (libraryTwoSaved.ts; the library syncs it with the account, so a
 * removal made on another device counts once the library has run here).
 */
import { readShelfMembership } from '../libraryTwoSaved'
import { removedSince, type ShelfMembership } from './readingNow'

export function takenOffShelfSinceRead(
  bookId: string,
  readAt: number | null | undefined,
  viewer: string | null,
  membership?: ShelfMembership | null,
  now: number = Date.now(),
): boolean {
  // Never the Bible: its places are kept per biblical book, and it has no title page to start from.
  if (bookId === 'bible') return false
  let held = membership
  if (held === undefined) {
    try { held = readShelfMembership(viewer) } catch { held = null }
  }
  if (!held?.removed.includes(bookId)) return false
  const removedAt = held.removedAt?.[bookId] ?? 0
  // Only a removal with a known time, not dated ahead of this clock: an undated removal (or one dated after a place
  // stamped ahead) could never be ended by reading again, and every opening would then start over.
  if (!(removedAt > 0) || removedAt > now) return false
  return removedSince(held.removedAt, held.removed, bookId, readAt ?? 0)
}
