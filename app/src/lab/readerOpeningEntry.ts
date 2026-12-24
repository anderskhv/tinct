/**
 * Classic script the reader's head script loads (readerBootEntry.ts, with document.write so it runs before the first
 * paint) only when the library has handed over a book opening (newReader/opening/openingScene.ts OPENING_RECORD_KEY).
 * It reads the hand-off once, removes it, and draws the opening over the reader until the reader is ready
 * (newReader/opening/openingRun.ts). It never writes a place or a preference and never fails the page.
 */
import { OPENING_RECORD_KEY, parseOpeningRecord } from './newReader/opening/openingScene'
import { startOpening } from './newReader/opening/openingRun'
import { isLabPhoneSurface, labPhoneSurfaceInput } from './labChrome'

try {
  let raw: string | null = null
  try {
    raw = window.sessionStorage.getItem(OPENING_RECORD_KEY)
    window.sessionStorage.removeItem(OPENING_RECORD_KEY)
  } catch { /* no storage, no opening */ }
  // The window's size is checked at the first render (startOpening): a phone's head runs before its viewport is set.
  const record = parseOpeningRecord(raw, Date.now())
  let handoff: { kind?: unknown; bookId?: unknown; firstOpening?: unknown } | null = null
  try { handoff = JSON.parse(window.sessionStorage.getItem('tinct:lab-reader-handoff') || 'null') } catch { handoff = null }
  // Only the library's first opening of this very book, with the new reader on and no e-ink (MOTION.md 0.5); and Book
  // mode's leather book flown back for a return (the design's S.fromlib 'return'; library_2/leather-book.js).
  if (record && location.pathname === '/reader' && document.documentElement.getAttribute('data-new-reader') === '1'
    && handoff?.kind === 'open-reader' && (handoff.firstOpening === true || record.delight === 'return') && handoff.bookId === record.bookId) {
    startOpening(record, { reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches, phone: () => isLabPhoneSurface(labPhoneSurfaceInput()) })
  }
} catch {
  // The opening is decoration: the reader opens without it.
  try { document.getElementById('nr-opening')?.remove(); document.documentElement.removeAttribute('data-nr-book-opening') } catch { /* nothing to undo */ }
}
