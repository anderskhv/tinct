/**
 * A page that failed to load (DESIGN-RULES.md 12.2; NEW-BEHAVIOUR.md N-64; F273, F274): set on the page itself, where
 * the text would stand: ⁂, one sentence in ink, one italic grey line, and text links in teal small caps.
 *
 * - The edition failed: "This edition is temporarily unavailable." / "Your place and your notes are kept." /
 *   "choose another edition · return to the library". The first link opens the edition control (N-55).
 * - A chapter failed: production's one sentence split at its full stop, "That chapter is temporarily unavailable." /
 *   "Your current reading place has been preserved.", then "try again · back to chapter {n}". "try again" asks for the
 *   chapter again; "back to chapter {n}" returns to the place, which was never overwritten (R-048).
 *
 * The edition failure keeps production's test id `lab-reader-load-error`; the chapter failure is `nr-chapter-error`
 * (QUESTIONS.md Q-S7-10).
 */
import { useReaderText } from '../../../../i18n/useReaderCopy'

export type NrLoadErrorKind = 'edition' | 'chapter'

export interface NrLoadErrorProps {
  kind: NrLoadErrorKind
  /** The chapter the reader's place is in (chapter failures). */
  backChapter?: number
  /** A reader's own book goes back to its shelf instead of the library. */
  ownBook?: boolean
  libraryHref: string
  onChooseEdition?: () => void
  onRetry?: () => void
  onBack?: () => void
}

export function NrLoadError({ kind, backChapter, ownBook = false, libraryHref, onChooseEdition, onRetry, onBack }: NrLoadErrorProps) {
  const t = useReaderText()
  const edition = kind === 'edition'
  return <div className={`nr-load-error is-${kind}`} role="alert" data-testid={edition ? 'lab-reader-load-error' : 'nr-chapter-error'}>
    <div className="nr-load-error-sign" aria-hidden="true">⁂</div>
    <p className="nr-load-error-title" data-testid="nr-error-title">{t(edition ? 'nr.error.edition' : 'nr.error.chapter')}</p>
    <p className="nr-load-error-line" data-testid="nr-error-line">{t(edition ? 'nr.error.editionKept' : 'nr.error.chapterKept')}</p>
    <div className="nr-load-error-actions">
      {edition ? <>
        {onChooseEdition && <><button type="button" className="nr-load-error-action" data-testid="nr-error-action" data-action="choose-edition"
          onClick={onChooseEdition}>{t('nr.error.chooseEdition')}</button><span className="nr-load-error-sep" aria-hidden="true">·</span></>}
        <a className="nr-load-error-action" data-testid="nr-error-action" data-action="library" href={libraryHref}>
          {t(ownBook ? 'nr.pdf.backToBooks' : 'nr.error.library')}</a>
      </> : <>
        <button type="button" className="nr-load-error-action" data-testid="nr-error-action" data-action="retry" onClick={onRetry}>{t('card.tryAgain')}</button>
        <span className="nr-load-error-sep" aria-hidden="true">·</span>
        <button type="button" className="nr-load-error-action" data-testid="nr-error-action" data-action="back" onClick={onBack}>
          {t('nr.error.backToChapter', { n: backChapter ?? '' })}</button>
      </>}
    </div>
  </div>
}
