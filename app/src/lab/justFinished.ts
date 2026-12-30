/**
 * "Just finished X": the reader's note to the library, written as the reader leaves a finished book's
 * closing pages for the library (NrEndPage: Finis's "Back to the library", The End's link). The library
 * (public/lab/library_2/shelf-landing.js) reads it once, opens My shelf and shows the book land among
 * Finished, if the account's own records list it there; the note itself never makes a book finished.
 *
 * Kept in this tab's sessionStorage: a reload, another tab or a later visit never sees it again once
 * the library has read it, and a note the library never read lapses (JUST_FINISHED_MAX_AGE_MS).
 */
export const JUST_FINISHED_KEY = 'tinct:just-finished'

export function noteJustFinished(bookId: string, now: number = Date.now(), store?: Storage | null): void {
  if (!bookId) return
  try {
    const target = store === undefined ? window.sessionStorage : store
    target?.setItem(JUST_FINISHED_KEY, JSON.stringify({ v: 1, bookId, at: now }))
  } catch { /* storage blocked: the library opens as it always does */ }
}

export function forgetJustFinished(store?: Storage | null): void {
  try {
    const target = store === undefined ? window.sessionStorage : store
    target?.removeItem(JUST_FINISHED_KEY)
  } catch { /* storage blocked: nothing was kept */ }
}

/**
 * Leaving a finished book's closing pages: the note only when the way out really is the library. Free mode leaves for
 * its own home page (FREE_MODE_HOME), never the library, so no note goes with it, and any older note is cleared: a later
 * library visit in this tab must not play a landing nobody asked for.
 */
export function leaveFinishedBook(bookId: string, toLibrary: boolean, leave: () => void, now: number = Date.now(), store?: Storage | null): void {
  if (toLibrary) noteJustFinished(bookId, now, store)
  else forgetJustFinished(store)
  leave()
}
