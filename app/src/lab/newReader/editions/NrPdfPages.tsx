/**
 * A reader's own PDF read as its original pages, in the new reader (DESIGN-RULES.md 4.4, 4.8; STATES.md F333, F334).
 * Production's original-pages viewer (PdfOriginalReaderShell) keeps the pages, selection and margin cards; with the
 * switch on it lays the new bar over them and draws one piece: on a phone held upright, the pages are not drawn, but a
 * phone on its side and one italic line (F334 changes 1-2). A PDF not converted yet offers it above them (Anders, 28 Dec
 * 2026: original pages are hard to read on a phone); one that is, is chosen in Aa and in the t menu's editions.
 */
import type { ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'

/** `convert`: Convert to Tinct typeset, its progress or its failure; `resting`: nothing has been pressed yet. */
export function NrPdfRotate({ convert, resting }: { convert?: ReactNode; resting?: boolean }) {
  const t = useReaderText()
  return <main className="nr-pdf-rotate-room" data-testid="nr-text" data-compare="flow">
    {convert && <div className="nr-pdf-choice" data-testid="nr-pdf-choice">
      {convert}
      {resting && <p className="nr-pdf-choice-note">{t('nr.pdf.convertNote')}</p>}
    </div>}
    <div className="nr-pdf-rotate" role="status">
      <span className="nr-pdf-rotate-phone" aria-hidden="true" />
      <p className="nr-pdf-rotate-line" data-testid="nr-pdf-rotate">{t(convert ? 'nr.pdf.rotateOr' : 'nr.pdf.rotate')}</p>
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
