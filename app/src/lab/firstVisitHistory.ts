import { getBook } from '../data/bookRegistry'
import { isBookTemporarilyHeld } from '../data/editionAvailability'
import { sharedReaderEnabled } from './sharedReader/sharedReaderFlag'
import { newReaderEnabled } from './newReader/newReaderFlag'

export function forgetOpeningEntry(): void {
  if (!history.state?.tinctOpening) return
  const rest = { ...history.state }
  delete rest.tinctOpening
  history.replaceState(rest, '')
}

// Checked by main before a private book can take over a bare Continue URL.
// The one-shot handoff remains unread until LabApp consumes it.
export function hasOpeningEntry(): boolean {
  try {
    const opening = window.history.state?.tinctOpening
    return sharedReaderEnabled(window.location.search) && newReaderEnabled(window.localStorage)
      && typeof opening?.bookId === 'string' && typeof opening.primaryEditionKey === 'string'
      && !isBookTemporarilyHeld(opening.bookId) && !!getBook(opening.bookId)
  } catch { return false }
}

// Once the reader turns past the title, a reload should show the text even
// before the first normal save. This changes presentation only.
export function markOpeningEntered(bookId: string): void {
  try {
    const { history } = window
    const opening = history.state?.tinctOpening
    if (opening && opening.bookId !== bookId) { forgetOpeningEntry(); return }
    if (opening?.bookId === bookId && !opening.entered) {
      history.replaceState({ ...history.state, tinctOpening: { ...opening, entered: true } }, '')
    }
  } catch { /* History is optional. */ }
}
