/**
 * The chapter end of the new reader (DESIGN-RULES.md 8.3, 8.4, 8.5; NEW-BEHAVIOUR.md N-08): a ⁂ tailpiece over
 * "summary · next chapter →", then, for a signed-out reader, one quiet line "keep your place on every device · create
 * a free account". No quiz in a library book. On the spread "next chapter →" is left out when the next chapter
 * already stands on the facing page.
 *
 * It stands where production's chapter end stands (LabChapterEnd), in painted pages and measuring copies alike; the
 * root keeps production's class `lab-chapter-end`, by which the paginators find it.
 */
import type { SyntheticEvent } from 'react'
import { useNewReaderSeam } from '../../newReaderSeam'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { labCurrentPath, labSignInHref } from '../../labAccountPrompt'
import type { NrChapterEndProps } from './seam'
import { useMarginPhone } from '../../marginPhone/marginPhoneContext'

/** Only its links are its own: a tap or a swipe on the paper round them turns the page, as anywhere on it (25 Dec 2026). */
const keepControls = (event: SyntheticEvent) => { if ((event.target as Element).closest?.('a, button, input, select, textarea')) event.stopPropagation() }

export function NrChapterEnd({ chapterNumber, hasNext, busy = false, measuring = false, recap = true, onContinue, onDiscuss }: NrChapterEndProps) {
  const seam = useNewReaderSeam()
  const t = useReaderText()
  // Reserve the action row before deciding which chapter faces this page.
  // Otherwise a font event can remove the row, pull the last line back a
  // page, then restore the row when that removes the facing preview.
  const facing = !measuring && !!seam?.nextFacing && (seam.layout === 'spread' || seam.layout === 'compare')
  // Quiz me stands first at the end of a reader's own PDF (S7, rule 8.5), opening production's quiz card.
  const pills = useMarginPhone()
  const quiz = !!seam?.quizAtEnd && !!pills?.onQuiz && !seam?.freeMode
  const summary = (recap || quiz) && !seam?.freeMode && !!onDiscuss
  const next = hasNext && !facing
  const account = !!seam?.accountLine
  // S4: the summary card this end opened is open.
  const open = !measuring && seam?.chapterCard?.at === 'end' && seam.chapterCard.kind === 'summary' && (chapterNumber == null || seam.chapterCard.chapterNumber === chapterNumber)
  // "keep your place on every device · create a free account": the words after the last " · " are the link.
  const accountWords = t('nr.keepPlace')
  const cut = accountWords.lastIndexOf(' · ')
  const accountLead = cut >= 0 ? accountWords.slice(0, cut) : accountWords
  const accountLink = cut >= 0 ? accountWords.slice(cut + 3) : ''
  return <section className="lab-chapter-end nr-end" data-testid={measuring ? undefined : 'nr-chapter-end-block'} aria-label={t('end.finished')}
    data-book-end={hasNext ? undefined : 'true'}
    onPointerDown={keepControls} onPointerUp={keepControls} onClick={keepControls}>
    <div className="nr-end-ast" aria-hidden="true">⁂</div>
    <div className="nr-end-line" data-testid={measuring ? undefined : 'nr-chapter-end'}>
      {quiz && <button type="button" className="nr-head-link" data-testid={measuring ? undefined : 'nr-chapter-end-quiz'} disabled={busy}
        tabIndex={measuring ? -1 : 0} onClick={event => { if (!measuring) pills?.onQuiz?.(event.currentTarget.getBoundingClientRect()) }}>{t('nr.end.quiz')}</button>}
      {quiz && (summary || next) && <span className="nr-sep" aria-hidden="true"> · </span>}
      {summary && <button type="button" className={`nr-head-link${open ? ' is-on' : ''}`} data-testid={measuring ? undefined : 'nr-chapter-end-summary'} data-anchor-id={measuring || chapterNumber == null ? undefined : `end:${chapterNumber}`} disabled={busy}
        tabIndex={measuring ? -1 : 0} aria-label={t('end.summaryAria')} aria-expanded={open || undefined} onClick={() => { if (!measuring) onDiscuss?.() }}>{t('card.summary')}</button>}
      {summary && next && <span className="nr-sep" aria-hidden="true"> · </span>}
      {next && <button type="button" className="nr-head-link is-next" data-testid={measuring ? undefined : 'nr-chapter-end-next'}
        tabIndex={measuring ? -1 : 0} onClick={() => { if (!measuring) onContinue?.() }}>{t('end.next')} <span aria-hidden="true">→</span></button>}
    </div>
    {account && <div className="nr-end-quiet">
      <div className="nr-end-rule" aria-hidden="true" />
      <p className="nr-quiet-line" data-testid={measuring ? undefined : 'nr-account-line'}>{accountLead} · <a className="nr-quiet-link" data-testid={measuring ? undefined : 'nr-account-link'}
        tabIndex={measuring ? -1 : 0}
        href={measuring ? undefined : labSignInHref('create', labCurrentPath(), 'save_place')}
        onClick={event => { if (measuring) { event.preventDefault(); return } event.currentTarget.href = labSignInHref('create', labCurrentPath(), 'save_place') }}
      >{accountLink}</a></p>
    </div>}
    {!measuring && seam?.endExtra?.(chapterNumber)}
  </section>
}
