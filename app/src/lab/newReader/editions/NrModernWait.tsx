/**
 * Modern English being written (NEW-BEHAVIOUR.md N-53; STATES.md F298–F300): production's wait page and ready notice
 * (LabModernWait.tsx), drawn as the new reader draws them. The wait stands where the page stands (on the spread, the
 * right-hand page; the left page is blank); the ready line takes the progress line's place under the book. Production
 * decides when each shows and what each button does; only the look and the words' case are new.
 */
import { useReaderText } from '../../../i18n/useReaderCopy'
import { MODERN_WAIT_COPY, type LabModernWaitView } from '../../LabModernWait'

export function NrModernWait({ wait, bookTitle, chapterTitle, phone, onReadOriginal }: {
  wait: LabModernWaitView
  bookTitle: string
  chapterTitle: string
  phone: boolean
  onReadOriginal: () => void
}) {
  const t = useReaderText()
  const total = wait.total && wait.total > 0 ? wait.total : null
  const share = total ? Math.min(1, wait.done / total) : 0
  // Production's words; "Writing this page. About 2 minutes." in the reader's language where the estimate is in
  // minutes (the frames' case). The two lines no frame shows stay production's (QUESTIONS.md Q-S7-12).
  const minutes = /^About (\d+) minutes?$/.exec(wait.estimate ?? '')?.[1]
  const line = wait.kind === 'purchase' ? MODERN_WAIT_COPY.purchase
    : wait.kind === 'unavailable' ? MODERN_WAIT_COPY.unavailable
    : minutes ? t('nr.modern.writing', { n: Number(minutes) })
    : wait.estimate ? `${MODERN_WAIT_COPY.writing} ${wait.estimate}.` : MODERN_WAIT_COPY.writing
  return <div className={`nr-modern-wait is-${phone ? 'phone' : 'page'}`} data-testid="nr-modern-wait" data-kind={wait.kind}>
    <div className="nr-modern-wait-inner">
      <p className="nr-modern-wait-label" data-testid="nr-modern-wait-label">{t('nr.editionModern')}</p>
      <h2 className="nr-modern-wait-book">{bookTitle}</h2>
      {chapterTitle && wait.kind !== 'purchase' && <p className="nr-modern-wait-chapter">{chapterTitle}</p>}
      <p className="nr-modern-wait-title" data-testid="nr-modern-wait-title" role="status" aria-live="polite">{line}</p>
      {wait.kind === 'writing' && <>
        <div className="nr-modern-wait-bar" role="progressbar" aria-label={t('nr.modern.progress', { done: wait.done, total: total ?? wait.done })}
          aria-valuemin={0} aria-valuemax={total ?? undefined} aria-valuenow={total ? wait.done : undefined}>
          <span style={{ width: `${Math.round(share * 1000) / 10}%` }} />
        </div>
        {total && <p className="nr-modern-wait-count" data-testid="nr-modern-wait-count">{t('nr.modern.progress', { done: wait.done, total })}</p>}
      </>}
      {wait.offerOriginal && <>
        <button type="button" className="nr-modern-original" data-testid="nr-modern-original" onClick={onReadOriginal}>
          {wait.kind === 'unavailable' ? t('nr.modern.readOriginalNow') : t('nr.modern.readOriginal')}
        </button>
        <p className="nr-modern-wait-note" data-testid="nr-modern-wait-note">{t('nr.modern.notice')}</p>
      </>}
    </div>
  </div>
}

/** "modern english is ready · switch", in the progress line's place (F300). */
export function NrModernReady({ onSwitch }: { onSwitch: () => void }) {
  const t = useReaderText()
  return <span className="nr-modern-ready" data-testid="nr-modern-ready" role="status" aria-live="polite">
    {t('nr.modern.ready')}<span className="nr-sep" aria-hidden="true"> · </span>
    <button type="button" className="nr-modern-switch" data-testid="nr-modern-switch" onClick={onSwitch}>{t('nr.modern.switch')}</button>
  </span>
}
