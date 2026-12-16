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
import { useEffect, useRef } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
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

/**
 * The phone: a biblical book's title page on a page of its own before its chapter 1 (Anders, 16 Dec 2026: the title
 * block and chapter 1's drop cap never share a page, so a chapter opening is never cut mid-page). It lies over the
 * reader like the book's title page (NrFrontMatter's welcome page) and is not a place: forward (swipe, tap on the right,
 * → space PageDown) shows chapter 1's first page under it; back goes on to the chapter before.
 */
export function NrHalfTitlePage({ book, onForward, onBack, onPrimer, onSummary }: {
  book: NrBibleBook
  onForward: () => void
  onBack: () => void
  /** The whole book's card, as on the spread and the margin reader (scope `book:<name>`). */
  onPrimer: (chapterNumber: number, bookName: string) => void
  onSummary: (chapterNumber: number, bookName: string) => void
}) {
  const touch = useRef<{ x: number; y: number } | null>(null)
  const turns = useRef({ onForward, onBack }); turns.current = { onForward, onBack }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.target as HTMLElement | null)?.closest('input, textarea, [contenteditable="true"]')) return
      const forward = event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' '
      const back = event.key === 'ArrowLeft' || event.key === 'PageUp'
      if (!forward && !back) return
      event.preventDefault(); event.stopImmediatePropagation()
      if (forward) turns.current.onForward(); else turns.current.onBack()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  return <div className="nr-front is-page nr-half-page" data-testid="nr-half-page"
    onClick={event => { if ((event.target as HTMLElement).closest('button')) return; if (event.clientX >= window.innerWidth / 2) onForward(); else onBack() }}
    onTouchStart={event => { const p = event.touches[0]; touch.current = p ? { x: p.clientX, y: p.clientY } : null }}
    onTouchEnd={event => {
      const start = touch.current, p = event.changedTouches[0]; touch.current = null
      if (!start || !p) return
      const dx = p.clientX - start.x
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(p.clientY - start.y)) return
      if (dx < 0) onForward(); else onBack()
    }}>
    <NrHalfTitle book={book} side="page" onPrimer={onPrimer} onSummary={onSummary} />
  </div>
}
