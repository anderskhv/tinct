/**
 * One plan note (planNotes.ts), as approved on 24 Dec 2026. In the scrolling reader it is the content of a margin
 * entry; elsewhere it is laid over the page (a sheet at a phone's foot, a small card on a desktop spread), so the page
 * is never measured again and the reader's place cannot move.
 */
import { useEffect, useRef } from 'react'
import { useReaderLanguage, useReaderText } from '../i18n/useReaderCopy'
import type { PlanNote } from './planLimit'
import './planNote.css'

/** On screen this long, the note counts as seen. */
export const PLAN_NOTE_SEEN_MS = 2000

export interface PlanNoteViewProps {
  note: PlanNote
  place: 'margin' | 'sheet' | 'card'
  onSeen: () => void
  onClose: () => void
  /** Opens the Account card, where the plans are. */
  onPlans: () => void
}

export default function PlanNoteView({ note, place, onSeen, onClose, onPlans }: PlanNoteViewProps) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  const calls = useRef({ onSeen, onClose })
  calls.current = { onSeen, onClose }
  useEffect(() => {
    const timer = setTimeout(() => calls.current.onSeen(), PLAN_NOTE_SEEN_MS)
    return () => clearTimeout(timer)
  }, [note.kind])
  useEffect(() => {
    if (place === 'margin') return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      event.stopPropagation()
      calls.current.onSeen(); calls.current.onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [place])

  // The reader's own day, as the Account card prints it.
  const date = 'date' in note ? new Date(note.date).toLocaleDateString(lang === 'da' ? 'da-DK' : 'en-GB', { day: 'numeric', month: 'long' }) : ''
  const words = note.kind === 'welcome' ? { title: t('ai.planWelcome', { date }), body: t('ai.planWelcomeBody'), quiet: t('ai.planGotIt') }
    : note.kind === 'ending' ? { title: t('ai.planEnding', { date }), body: t('ai.planEndingBody'), quiet: t('ai.planStayFree'), plans: t('ai.planKeepPremium') }
      : note.kind === 'ended' ? { title: t('ai.planEnded'), body: t('ai.planEndedBody'), quiet: t('ai.planKeepReading'), plans: t('ai.planSeePremium') }
        : { title: t(note.feature === 'ask' ? 'ai.planLimitAsk' : note.feature === 'talk' ? 'ai.planLimitTalk' : note.feature === 'listen' ? 'ai.planLimitListen' : 'ai.planLimitOther'), body: t(note.feature === 'listen' ? 'ai.planLimitListenBody' : 'ai.planLimitBody'), quiet: t('ai.planNotNow'), plans: t('ai.planGetPremium') }
  const close = () => { calls.current.onSeen(); onClose() }
  const quiet = <button type="button" className={`lab-plan-pill${note.kind === 'ended' ? ' is-primary' : ''}`} data-testid="plan-note-close" onClick={close}>{words.quiet}</button>
  const plans = words.plans && <button type="button" className={`lab-plan-pill${note.kind === 'ended' ? '' : ' is-primary'}`} data-testid="plan-note-plans"
    onClick={() => { close(); onPlans() }}>{words.plans}</button>
  return <section className={`lab-plan-note is-${place}`} data-testid="plan-note" data-kind={note.kind} aria-label={words.title}>
    {place === 'sheet' && <span className="lab-plan-grab" aria-hidden="true" />}
    {note.kind === 'limit' && note.question && <p className="lab-plan-question">{note.question}</p>}
    <div role="status">
      <h2>{words.title}</h2>
      <p>{words.body}</p>
    </div>
    <div className="lab-plan-acts">{note.kind === 'ended' ? <>{plans}{quiet}</> : <>{quiet}{plans}</>}</div>
  </section>
}
