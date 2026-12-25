/**
 * An answer on its way (MOTION.md M-28, M-29; DESIGN-RULES.md 12.1): the three breathing dots where the answer's first
 * line will be, one status line under them ("Still looking, back in a moment."), and, while the answer streams, the
 * caret after its last word. Shared by cards (S4 part a), chat (part b) and Talk.
 *
 * The dots appear the moment the question is sent and go when the first text arrives (the caller stops rendering
 * them). One status line at a time; a new one replaces the old in 0 ms. Reduced motion and e-ink: still dots (CSS).
 */
import { useEffect, useState } from 'react'
import { LAB_STILL_LOOKING_MS } from '../../../labCompanion'
import { useReaderText } from '../../../../i18n/useReaderCopy'

export interface NrWaitProps {
  /** A status line of production's (a `tinct_status` lookup line, "Writing questions…"); replaces the timed one. */
  line?: string | null
  /** Show production's "Still looking, back in a moment." once the answer has been pending this long (M-28). */
  stillLookingAfterMs?: number | null
  /** Where it stands (sizes differ a little between a card and chat). */
  place?: 'card' | 'chat'
}

export function NrWait({ line = null, stillLookingAfterMs = LAB_STILL_LOOKING_MS, place = 'card' }: NrWaitProps) {
  const t = useReaderText()
  const stillLooking = useElapsed(stillLookingAfterMs)
  const shown = line ?? (stillLooking ? t('ai.stillLooking') : null)
  return <div className={`nr-wait is-${place}`} role="status" aria-label={t('card.loading')}>
    <NrWaitDots />
    {shown && <p className="nr-wait-line" data-testid="nr-wait-line">{shown}</p>}
  </div>
}

export function NrWaitDots() {
  return <span className="nr-wait-dots" data-testid="nr-wait-dots" aria-hidden="true"><i /><i /><i /></span>
}

/** The ⁂ of an answer on its way: its three stars go round, each to the next one's place (Anders, 25 Dec 2026: "make the
 *  three stars dance a bit more"). Still with reduced motion and on e-ink (CSS). */
export function NrStars() {
  return <span className="nr-stars" data-testid="nr-stars" aria-hidden="true"><i /><i /><i /></span>
}

/** The streaming caret (M-29): a 1px × 1em ink bar after the last word, blinking; gone when the answer ends. */
export function NrStreamCaret() {
  return <span className="nr-stream-caret" data-testid="nr-stream-caret" aria-hidden="true" />
}

function useElapsed(ms: number | null | undefined): boolean {
  const [done, setDone] = useState(ms === 0)
  useEffect(() => {
    if (ms == null || ms <= 0) { setDone(ms === 0); return }
    setDone(false)
    const timer = window.setTimeout(() => setDone(true), ms)
    return () => window.clearTimeout(timer)
  }, [ms])
  return done
}
