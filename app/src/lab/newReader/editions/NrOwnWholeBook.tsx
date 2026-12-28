/**
 * A reader's own book's line for the whole book: "⁂ the whole book · primer · summary" (Anders, 10 Dec 2026:
 * "book-level primers are missing from your own books"). A library book has this line on its title page (rule 8.2,
 * NrFrontMatter); an own book has no title page, so the line stands in its first chapter's head, under the title and
 * the author lines that belong to it, in every layout, with the same words, links and test ids. Only a book of two or more chapters has
 * it (as the margin reader's own-EPUB "Before you start" for the whole book, reader.js `primer.book`): a one-chapter
 * book's whole is its chapter, whose head already offers its primer.
 *
 * Drawn in measuring copies too (without test ids), so the pages are laid out with it.
 */
import { useReaderText } from '../../../i18n/useReaderCopy'

export function NrOwnWholeBook({ measuring = false, open = null, onPrimer, onSummary }: {
  measuring?: boolean
  /** The whole book's card open from this line (its link shows it, as the head's line does: S4, F055). */
  open?: 'primer' | 'summary' | null
  onPrimer: () => void
  onSummary: () => void
}) {
  const t = useReaderText()
  const id = (name: string) => measuring ? undefined : name
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation()
  return <div className={`nr-primer-line nr-own-whole${open ? ' is-on' : ''}`} data-testid={id('nr-whole-book-line')}>
    <span className="nr-own-whole-run"><span className="nr-ast" aria-hidden="true">⁂</span>{' '}
      <span className="nr-own-whole-label">{t('start.wholeBook')}</span>
      <span className="nr-sep" aria-hidden="true"> · </span>
      <button type="button" className="nr-head-link" data-testid={id('nr-primer-line-primer')} tabIndex={measuring ? -1 : 0}
        aria-label={`${t('card.primer')} · ${t('start.wholeBook')}`} aria-expanded={open ? open === 'primer' : undefined}
        onPointerDown={stop} onPointerUp={stop}
        onClick={event => { event.stopPropagation(); if (!measuring) onPrimer() }}>{t('card.primer')}</button>
      <span className="nr-sep" aria-hidden="true"> · </span>
      <button type="button" className="nr-head-link" data-testid={id('nr-primer-line-summary')} tabIndex={measuring ? -1 : 0}
        aria-label={`${t('card.summary')} · ${t('start.wholeBook')}`} aria-expanded={open ? open === 'summary' : undefined}
        onPointerDown={stop} onPointerUp={stop}
        onClick={event => { event.stopPropagation(); if (!measuring) onSummary() }}>{t('card.summary')}</button></span>
  </div>
}
