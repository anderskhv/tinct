/**
 * A reader's own PDF read as its original pages, in the new reader (DESIGN-RULES.md 4.4, 4.8; STATES.md F333, F334).
 * Production's original-pages viewer (PdfOriginalReaderShell) keeps the pages, selection and margin cards; with the
 * switch on it lays the new bar over them and draws these two pieces:
 *
 * - "← back to the tinct book" at the top left of the room, for a PDF that has a Tinct text: production's own
 *   "Read as Tinct book" action, which opens the text at the same place (F333 change 2);
 * - on a phone held upright, the pages are not drawn: a phone on its side and one italic line (F334 changes 1-2).
 */
import { useReaderText } from '../../../i18n/useReaderCopy'

export function NrPdfBackToText({ onPress }: { onPress: () => void }) {
  const t = useReaderText()
  return <p className="nr-pdf-back">
    <button type="button" className="nr-pdf-action nr-pdf-back-link" data-testid="nr-pdf-action" data-action="tinct" onClick={onPress}>{t('nr.pdf.backToText')}</button>
  </p>
}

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
