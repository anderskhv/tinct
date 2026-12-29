/**
 * A reader's own PDF that is not a Tinct book yet (DESIGN-RULES.md 4.8, 12.1; NEW-BEHAVIOUR.md N-63; STATES.md F330,
 * F331): one sheet in the margin reader's place, under a bar that names the PDF and its state with no ∨
 * ("Field notes, 2026 · Preparing", "Survey 1911 (scan) · Original pages"). While it converts: production's stage
 * lines as a list, a dot each (done, current, to come), a bar, and the line that the reader may leave. A scan that
 * cannot become a Tinct book: production's sentence and two links, "open its pages" and "back to your books".
 *
 * Production decides every state (UserBookReader's conversion, `textBusy`, `textProgress`, `textError`); this only
 * draws it. Mounted by UserBookReader with the switch on, in the place of the original-pages viewer's own bar.
 */
import { useReaderText } from '../../../i18n/useReaderCopy'

export type NrPdfStage = 'loading' | 'scanning' | 'images' | 'saving' | 'text'

/** Production's stage lines (PdfOriginalReaderShell.tsx), in order; "Preparing illustrations…" only for a PDF with pictures. */
const STAGES: Array<{ stage: NrPdfStage; line: string }> = [
  { stage: 'loading', line: 'Opening the PDF…' },
  { stage: 'scanning', line: 'Checking the text and chapters…' },
  { stage: 'saving', line: 'Saving the Tinct typeset…' },
]

export function NrPdfStatus({ title, pages, stage, error, theme, onOpenPages, booksHref }: {
  title: string
  pages: number | null
  /** Converting: the stage production reports. */
  stage: NrPdfStage | null
  /** Production's error sentence, when the PDF could not become a Tinct book. */
  error: string | null
  theme: string
  onOpenPages: () => void
  booksHref: string
}) {
  const t = useReaderText()
  const converting = !!stage && !error
  const at = converting ? Math.max(0, STAGES.findIndex(item => item.stage === stage || (stage === 'images' && item.stage === 'saving'))) : -1
  // The bar stands part way through the current stage (F330: 46 % while the text and chapters are checked).
  const share = converting ? Math.min(1, (at + .4) / STAGES.length) : 0
  return <div className="lab nr-pdf-status-root" data-new-reader="1" data-nr-layout="margin" data-theme={theme} data-testid="lab-root" data-reader-ready="true">
    <header className="nr-header is-desktop nr-pdf-bar" data-testid="nr-header">
      <div className="nr-header-line">
        <span className="nr-header-title" data-testid="nr-header-title">{title}</span>
        <span className="nr-header-dot" aria-hidden="true">·</span>
        <span className="nr-header-chapter" data-testid="nr-header-chapter">{converting ? t('nr.pdf.preparing') : t('nr.pdf.originalPages')}</span>
      </div>
    </header>
    <main className="nr-pdf-sheet" data-testid="nr-sheet">
      <div className="nr-pdf-status">
        <h1 className="nr-pdf-title">{title}</h1>
        {pages != null && <p className="nr-pdf-status-head" data-testid="nr-pdf-status-head">{t('nr.pdf.head', { n: pages })}</p>}
        {converting && <>
          <ol className="nr-pdf-stages" role="status" aria-live="polite">
            {STAGES.map((item, index) => <li key={item.stage} className={`nr-pdf-stage${index < at ? ' is-done' : index === at ? ' is-now' : ''}`}
              data-testid="nr-pdf-stage" data-stage={item.stage} data-state={index < at ? 'done' : index === at ? 'now' : 'next'}
              aria-current={index === at ? 'step' : undefined}>{item.line}</li>)}
          </ol>
          <div className="nr-pdf-bar-track" aria-hidden="true"><i style={{ width: `${Math.round(share * 1000) / 10}%` }} /></div>
          <p className="nr-pdf-status-note" data-testid="nr-pdf-status-note">{t('nr.pdf.leave')}</p>
        </>}
        {error && <>
          <p className="nr-pdf-status-line" data-testid="nr-pdf-status-line" role="alert">{error}</p>
          <p className="nr-pdf-actions">
            <button type="button" className="nr-pdf-action" data-testid="nr-pdf-action" data-action="pages" onClick={onOpenPages}>{t('nr.pdf.openPages')}</button>
            <span className="nr-sep" aria-hidden="true"> · </span>
            <a className="nr-pdf-action" data-testid="nr-pdf-action" data-action="library" href={booksHref}>{t('nr.pdf.backToBooks')}</a>
          </p>
        </>}
      </div>
    </main>
  </div>
}
