import { useMarginPhone } from './marginPhone/marginPhoneContext'
import { FREE_MODE } from './freeMode/freeModeContext'
import { LabSavePlaceChapterEnd, LabSavePlaceRoom } from './LabSavePlaceBox'
import { useReaderText } from '../i18n/useReaderCopy'
import { newReaderCore, useNewReaderSeam } from './newReaderSeam'

type LabChapterEndProps = Parameters<typeof TodaysChapterEnd>[0]

/**
 * With the new reader's switch on (newReaderSeam.ts), the new chapter end stands here instead, in painted pages and
 * measuring copies alike; with it off this is today's chapter end, unchanged.
 */
export function LabChapterEnd(props: LabChapterEndProps) {
  const newReader = useNewReaderSeam()
  const NewEnd = newReader ? newReaderCore()?.NrChapterEnd : undefined
  return NewEnd ? <NewEnd {...props} /> : <TodaysChapterEnd {...props} />
}

function TodaysChapterEnd({ chapterTitle, chapterNumber, hasNext, busy = false, measuring = false, docked = false, recap: recapAsked = true, onContinue, onDiscuss, finishedCard: finishedCardAsked }: {
  /** The chapter's title (measuring copies pass it too). */
  chapterTitle?: string
  /** The chapter's number, for a signed-out reader's save-your-place box under the actions (LabSavePlaceBox). */
  chapterNumber?: number
  hasNext: boolean; busy?: boolean; measuring?: boolean; docked?: boolean
  /** False where no recap can be offered (a reader's own book, once its next chapter is open). */
  recap?: boolean
  /** No longer shown (Anders, 1 Dec 2026: the chapter end keeps Summary, Quiz me and Next chapter). Callers may still pass it. */
  note?: boolean
  onContinue?: () => void; onDiscuss?: () => void
  /** No longer shown, as `note`. */
  onNote?: (pill: DOMRect) => void
  /** Social ship 3: at the end of a book, the "Finished {book}" reading card to share. Absent while the switch is off. */
  finishedCard?: { label: string; busy: boolean; note: string; onShare: () => void }
}) {
  // The phone's margin mode: ✧ Summary · ✧ Quiz me, with no label above them. Summary is the chapter's own
  // (Anders, 11 Nov 2026: the same card as the chapter start's Summary pill; "Recap" was its old name here).
  const t = useReaderText()
  const marginPills = useMarginPhone()
  // Free reading mode (freeMode.ts) keeps only Next chapter: no Summary, Quiz me, angle, note or reading card.
  const margin = FREE_MODE ? null : marginPills
  const recap = recapAsked && !FREE_MODE
  const finishedCard = FREE_MODE ? undefined : finishedCardAsked
  return <section className={`lab-chapter-end${docked ? ' is-docked' : ''}`} data-testid={measuring ? undefined : "lab-chapter-end"} aria-label={t('end.finished')}
    onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
    <div className="lab-chapter-end-actions">
      {recap && <button type="button" className="lab-chapter-recap" disabled={busy} tabIndex={onDiscuss ? 0 : -1} aria-label={t('end.summaryAria')} onClick={onDiscuss}>
        <span><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{t('end.summary')}</span>
      </button>}
      {margin && recap && <button type="button" className="lab-chapter-recap" data-testid={measuring ? undefined : 'lab-unit-quiz'} tabIndex={measuring ? -1 : 0} aria-label={t('end.quizAria')} onClick={event => { if (!measuring) margin.onQuiz?.(event.currentTarget.getBoundingClientRect()) }}>
        <span><span className="lab-chapter-primer-mark" aria-hidden="true">✧</span>{t('end.quiz')}</span>
      </button>}
      {/* "Read with an angle" and the chapter Note pill were removed here (Anders, 1 Dec 2026). The angle stays in the
          menu (Reading angle); existing chapter notes stay in the Notebook. */}
      {hasNext && <button type="button" tabIndex={onContinue ? 0 : -1} onClick={onContinue}>
        {t('end.next')} <span aria-hidden="true">→</span>
      </button>}
      {!hasNext && finishedCard && <button type="button" className="lab-chapter-finished-card" data-testid="lab-finished-card" disabled={finishedCard.busy} onClick={finishedCard.onShare}>
        {finishedCard.label} <span aria-hidden="true">↗</span>
      </button>}
    </div>
    {!hasNext && finishedCard?.note && <p className="lab-chapter-finished-note" role="status">{finishedCard.note}</p>}
    {measuring ? <LabSavePlaceRoom /> : <LabSavePlaceChapterEnd chapterNumber={chapterNumber} />}
  </section>
}
