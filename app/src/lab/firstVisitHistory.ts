import { getBook } from '../data/bookRegistry'
import { isBookTemporarilyHeld } from '../data/editionAvailability'
import { sharedReaderEnabled } from './sharedReader/sharedReaderFlag'
import { newReaderEnabled } from './newReader/newReaderFlag'
import { libraryHost } from './readerFrame'
import type { ReaderHandoffIntent } from '../preReader/catalogue'

/**
 * `begun`: the book had a place when it was tapped. `since`: when this device had last saved one in it, 0 for never.
 * `here`: the place it opened at was that one, not only the account's.
 */
export interface OpeningEntry { bookId: string; primaryEditionKey: string; entered?: true; begun?: true; since?: number; here?: boolean }

/**
 * The book this page was opened with. In the library's frame it is kept on the library's side as well: WebKit gives a
 * frame loaded again while it opens no history state, and the reader then opened the Bible (28 Dec 2026).
 */
export function openingEntryNow(): Partial<OpeningEntry> | undefined {
  return window.history.state?.tinctOpening ?? libraryHost()?.opening
}

export function keepOpeningEntry(opening: OpeningEntry, intent?: ReaderHandoffIntent): void {
  const host = libraryHost()
  if (host) host.opening = { ...opening, intent }
  history.replaceState({ ...history.state, tinctOpening: opening }, '')
}

export function forgetOpeningEntry(): void {
  const host = libraryHost()
  if (host) host.opening = undefined
  if (!history.state?.tinctOpening) return
  const rest = { ...history.state }
  delete rest.tinctOpening
  history.replaceState(rest, '')
}

// Checked by main before a private book can take over a bare Continue URL.
// The one-shot handoff remains unread until LabApp consumes it.
export function hasOpeningEntry(): boolean {
  try {
    const opening = openingEntryNow()
    return sharedReaderEnabled(window.location.search) && newReaderEnabled(window.localStorage)
      && typeof opening?.bookId === 'string' && typeof opening.primaryEditionKey === 'string'
      && !isBookTemporarilyHeld(opening.bookId) && !!getBook(opening.bookId)
  } catch { return false }
}

// Once the reader turns past the title, a reload should show the text even
// before the first normal save. This changes presentation only.
export function markOpeningEntered(bookId: string): void {
  try {
    const opening = openingEntryNow()
    if (opening && opening.bookId !== bookId) { forgetOpeningEntry(); return }
    if (opening?.bookId === bookId && !opening.entered) {
      keepOpeningEntry({ ...opening, entered: true } as OpeningEntry)
    }
  } catch { /* History is optional. */ }
}
