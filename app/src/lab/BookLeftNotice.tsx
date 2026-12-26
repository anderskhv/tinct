/** Where the reader goes from a book removed from the library, and how long its one line shows first. */
import { pageLocation } from './readerFrame'
export const BOOK_LEFT_DESTINATION = '/library'
export const BOOK_LEFT_PAUSE_MS = 2500

/** Leaves the reader for the library; replace, so Back does not return to the book. */
export function goToLibraryFromRemovedBook(): void {
  pageLocation().replace(BOOK_LEFT_DESTINATION)
}

/**
 * The reader's one quiet line for a book removed from the library (editionAvailability.ts removedBooks): no title,
 * no reason, no names. LabApp goes on to the library by itself after BOOK_LEFT_PAUSE_MS; the link goes at once.
 * Reads and writes nothing.
 */
export function BookLeftNotice({ text, link }: { text: string; link: string }) {
  return <main data-testid="book-left" role="status" style={{
    minHeight: '100dvh', boxSizing: 'border-box', display: 'grid', placeItems: 'center', alignContent: 'center', gap: 12,
    padding: '24px 16px', textAlign: 'center', fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif', lineHeight: 1.5,
  }}>
    <p style={{ margin: 0 }}>{text}</p>
    <a href={BOOK_LEFT_DESTINATION} style={{ color: 'inherit', opacity: 0.75 }}>{link}</a>
  </main>
}
