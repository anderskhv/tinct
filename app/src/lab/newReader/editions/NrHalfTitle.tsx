/**
 * A biblical book's half-title page on the spread (NEW-BEHAVIOUR.md N-58; STATES.md F290): the testament in spaced
 * capitals (first book of a testament only), the book's name at title size, a 60 px hairline, its full title in
 * italic, "{n} chapters" in small caps, and the ordinary line "⁂ primer · summary", whose two links open the whole
 * book's primer and summary (scope `book:<name>`; Anders, 16 Dec 2026, superseding rule 8.2's "chapter 1" and erratum
 * F290: "pressing Primer on the title page of Colossians opened chapter 1's Primer"). Not a place: it lies over a leaf that has no
 * text, the right-hand page when the book before ends on a left-hand page, else the left-hand page facing chapter 1.
 * On the phone and in the margin reader (`side` "top") it is the top of the book's first page or sheet, above chapter
 * 1's head (N-58), drawn in measuring copies too so the pages are laid out with it.
 */
import { useReaderText } from '../../../i18n/useReaderCopy'
import { NrFrontispiece } from '../opening/NrFrontispiece'
import { bibleFullTitle, type NrBibleBook } from './halfTitle'

export function NrHalfTitle({ book, side, measuring = false, onPrimer, onSummary }: {
  book: NrBibleBook
  side: 'left' | 'right' | 'top' | 'page'
  /** A hidden measuring copy: the same markup, without the test ids. */
  measuring?: boolean
  /** The book's first chapter and its name: the whole book's card. */
  onPrimer: (chapterNumber: number, bookName: string) => void
  onSummary: (chapterNumber: number, bookName: string) => void
}) {
  const t = useReaderText()
  const full = bibleFullTitle(book.name)
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation()
  const id = (name: string) => measuring ? undefined : name
  return <section className={`nr-half-title is-${side}`} data-testid={id('nr-half-title')} aria-label={book.name}>
    {book.testament && <div className="nr-half-title-testament">{book.testament.toLocaleUpperCase('en-US')}</div>}
    <h2 className="nr-half-title-name" data-testid={id('nr-half-title-name')}>{book.name}</h2>
    <div className="nr-half-title-rule" aria-hidden="true" />
    {full && <div className="nr-half-title-full" data-testid={id('nr-half-title-full')}>{full}</div>}
    <div className="nr-half-title-count" data-testid={id('nr-half-title-count')}>{t('nr.halfTitle.chapters', { n: book.chapters })}</div>
    {!measuring && <div className="nr-biblical-cut" aria-hidden="true"><NrFrontispiece bookId={'bible:' + book.name} /></div>}
    <div className="nr-primer-line nr-half-title-primer" data-testid={id('nr-primer-line')}>
      <span className="nr-ast" aria-hidden="true">⁂</span>{' '}
      <button type="button" className="nr-head-link" data-testid={id('nr-primer-line-primer')}
        aria-label={t('start.primerFor', { title: book.name })}
        onPointerDown={stop} onPointerUp={stop}
        onClick={event => { event.stopPropagation(); onPrimer(book.first, book.name) }}>{t('card.primer')}</button>
      <span className="nr-sep" aria-hidden="true"> · </span>
      <button type="button" className="nr-head-link" data-testid={id('nr-primer-line-summary')}
        aria-label={t('start.summaryOf', { title: book.name })}
        onPointerDown={stop} onPointerUp={stop}
        onClick={event => { event.stopPropagation(); onSummary(book.first, book.name) }}>{t('card.summary')}</button>
    </div>
  </section>
}
