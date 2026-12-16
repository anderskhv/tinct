/**
 * A reader's own PDF read as its original pages, in the new reader (DESIGN-RULES.md 4.4, 4.8; STATES.md F333, F334).
 * Production's original-pages viewer (PdfOriginalReaderShell) keeps the pages, selection and margin cards; with the
 * switch on it lays the new bar over them and draws one piece: on a phone held upright, the pages are not drawn, but a
 * phone on its side and one italic line (F334 changes 1-2). The way back to the Tinct text is production's own "Read as
 * Tinct book" in Aa and in the t menu's editions; the room keeps no link for it (owner ruling 10 Dec 2026).
 */
import { useReaderText } from '../../../i18n/useReaderCopy'

export function NrPdfRotate() {
  const t = useReaderText()
  return <main className="nr-pdf-rotate-room" data-testid="nr-text" data-compare="flow">
    <div className="nr-pdf-rotate" role="status">
      <span className="nr-pdf-rotate-phone" aria-hidden="true" />
      <p className="nr-pdf-rotate-line" data-testid="nr-pdf-rotate">{t('nr.pdf.rotate')}</p>
    </div>
  </main>
}

/**
 * The phone's bar names a scanned PDF without the "(scan)" its record carries (F334: "Survey 1911"); the rest of the
 * reader keeps the record's title (F331's sheet: "Survey 1911 (scan)"). Q-S7-23.
 */
export function ownPhoneTitle(title: string): string {
  const short = title.replace(/\s*\((?:scan|scanned)\)\s*$/i, '').trim()
  return short || title
}
