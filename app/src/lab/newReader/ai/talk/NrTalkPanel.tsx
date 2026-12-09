/**
 * Talk in the new reader (slice S4 part b; NEW-BEHAVIOUR.md N-38, N-39; DESIGN-RULES.md 9.2–9.2c, 12.1, 12.2;
 * frames F180, F185, F190, F198–F208, F258–F261, F279, F280).
 *
 * A new face on production's call (FLAG.md § 5): the view is production's `LabCallView` (labVoiceCall.ts), the orb is
 * production's `VoiceOrb` with its own motion (MOTION.md: "Keep production's Talk mark"), and every control calls the
 * reader-owned session through the handlers production's `LabVoiceDesktopPanel` and `LabVoiceCall` take.
 *
 * Desktop: a paper panel hanging from the t, 360 px wide, in the one desktop panel shell (join on its left, flush with
 * the window on its right, one colour with the bar); "⁂ talk" with –; no scrim and no close on a press outside (the
 * call goes on while the reader selects text). Minimised: a tab 230 px wide joined to the bar, "⁂ talk · {status}",
 * ▾ opens it again, × ends the call. Phone: a bottom card with ×; minimised, a 40 px strip under the top bar.
 *
 * States: connecting adds "you are talking with an AI voice" for the first 4 s (designer default; production's
 * "Connecting to AI…" stays the status word, so the disclosure is never removed); a lost call shows production's
 * "Disconnected" with its reason, Reconnect and End; a blocked microphone, "Microphone access is blocked", production's
 * instruction and Close; a guest's ended trial, "That was today’s two minutes of Talk" with "create one · sign in". A
 * move Talk made shows the last words heard and said and "moved to chapter {n} · undo" (N-39).
 */
import { useEffect, useState, type ReactNode } from 'react'
import type { LabCallView } from '../../../labVoiceCall'
import type { LabAskTurn } from '../../../labAsk'
import { VoiceOrb } from '../../../VoiceOrb'
import { MICROPHONE_MESSAGES } from '../../../../voice/microphoneRequest'
import { TALK_SPEED_STEPS, clampTalkSpeed } from '../../../labTalkSpeed'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../../i18n/readerCopy'
import { NrPanelShell } from '../../core/NrPanelShell'
import { useNrPanelOpen } from '../../panels/NrPanelFrame'

export const NR_TALK_WIDTH = 360
export const NR_TALK_TAB_WIDTH = 230
/** How long the AI disclosure line stands under "Connecting to AI…" (N-38, designer default). */
export const NR_TALK_DISCLOSURE_MS = 4000
const ORB_PX = 150
/** Production's one sentence for a refused microphone, as the design splits it: the heading, then what to do. */
const micBlocked = (text: string) => { const at = text.indexOf('. '); return at > 0 ? [text.slice(0, at), text.slice(at + 2)] : [text, ''] }
/** The guest's line after the two minutes (production labCopy.ts accountTitleTalk, a row in readerCopyAi.ts), lower-cased as drawn. */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)
const ORB_WITH_WORDS_PX = 110

export interface NrTalkPanelProps {
  view: LabCallView
  getAssistantLevel?: () => number | null
  reducedMotion?: boolean
  /** Production's notice for the call (a failure the reader must act on). */
  notice?: string | null
  onMuteToggle: () => void
  onEnd: () => void
  onReconnect: () => void
  talkSpeed?: number
  onTalkSpeedChange?: (speed: number) => void
  /** Desktop or phone surface. */
  phone: boolean
  minimized: boolean
  onMinimize: () => void
  onExpand: () => void
  /** The conversation's turns: the last words heard and said in this call show under the status when Talk moved. */
  turns?: readonly LabAskTurn[]
  /** Talk moved the book (N-39): the chapter it went to, and the way back. */
  moved?: { chapter: number; onUndo: () => void } | null
  /** A guest's two minutes for today are used (N-38). */
  trialEnded?: { createHref: string; signInHref: string; onFollow?: () => void } | null
}

type Shape = 'call' | 'lost' | 'blocked' | 'trial'

const STATUS_KEY: Record<LabCallView['status'], ReaderCopyKey> = {
  live: 'nr.talk.live',
  connecting: 'nr.talk.connecting',
  listening: 'nr.talk.listening',
  thinking: 'nr.talk.thinking',
  speaking: 'nr.talk.speaking',
  muted: 'nr.talk.micOff',
  disconnected: 'nr.talk.disconnected',
}

const svg = (children: ReactNode, width: number) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
const MIC = svg(<><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></>, 1.6)
const END = svg(<path d="M6 6l12 12M18 6L6 18" />, 1.5)

function Disc({ testId, word, label, className, onClick, children, pill }: {
  testId: string; word?: string; label: string; className?: string; onClick: () => void; children?: ReactNode; pill?: boolean
}) {
  return <button type="button" className={`nr-talk-control${pill ? ' is-pill' : ''}`} data-testid={testId} aria-label={label} onClick={onClick}>
    <span className={`nr-talk-disc${className ? ' ' + className : ''}`} aria-hidden={pill ? undefined : true}>{children}</span>
    {word && <span className="nr-talk-word">{word}</span>}
  </button>
}

/** Talk's speed disc: the figure, and a tap steps through production's four speeds (labTalkSpeed.ts). */
function SpeedDisc({ speed, onChange, word }: { speed: number; onChange?: (speed: number) => void; word: string }) {
  const current = clampTalkSpeed(speed)
  const next = () => {
    if (!onChange) return
    const at = TALK_SPEED_STEPS.findIndex(step => step >= current - 0.001)
    onChange(TALK_SPEED_STEPS[(at + 1) % TALK_SPEED_STEPS.length])
  }
  return <Disc testId="nr-talk-speed" word={word} label={`${word} ${current}×`} onClick={next}>{`${current}×`}</Disc>
}

export function NrTalkPanel(props: NrTalkPanelProps) {
  const { view, notice, phone, minimized, moved, trialEnded } = props
  const t = useReaderText()
  const [windowWidth, setWindowWidth] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  useEffect(() => {
    const resize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  // The disclosure stands for the first 4 s of connecting (N-38).
  const [disclose, setDisclose] = useState(view.status === 'connecting')
  useEffect(() => {
    if (view.status !== 'connecting') { setDisclose(false); return }
    setDisclose(true)
    const timer = window.setTimeout(() => setDisclose(false), NR_TALK_DISCLOSURE_MS)
    return () => window.clearTimeout(timer)
  }, [view.status])

  const blocked = notice === MICROPHONE_MESSAGES.denied
  // Production's sentences in the reader's language (readerCopyAi.ts: their English is production's, letter for letter).
  const MIC_BLOCKED = micBlocked(t('ai.talkMicBlocked'))
  const KEEP_TALKING = lowerFirst(t('ai.talkKeepTalking'))
  const shape: Shape = trialEnded ? 'trial' : blocked ? 'blocked' : view.showReconnect ? 'lost' : 'call'
  const statusText = shape === 'trial' ? t('nr.talk.trialEnded') : shape === 'blocked' ? MIC_BLOCKED[0] : t(STATUS_KEY[view.status])
  const dim = view.status === 'connecting' || view.status === 'disconnected'

  // The last words of this call, heard and said, while a move Talk made stands (F203).
  const voice = (props.turns ?? []).filter(turn => turn.source === 'voice')
  const heard = moved ? [...voice].reverse().find(turn => turn.role === 'user')?.content : undefined
  const said = moved ? [...voice].reverse().find(turn => turn.role === 'assistant')?.content : undefined
  const words = !!(heard || said)

  const label = <span className="nr-chat-label-text" data-testid="nr-talk-label"><span className="nr-chat-label-mark" aria-hidden="true">⁂</span><span className="nr-chat-label-gap"> </span>{t('menu.talk')}</span>

  // Open on a desktop layout, its tab included (F202 hangs the minimised tab from a bar in the panel's colour, rule
  // 9.2c), the bar takes its open look as for any panel from the t.
  useNrPanelOpen(!phone ? 'desktop icons' : null)
  if (minimized) {
    const status = t(STATUS_KEY[view.status]).toLowerCase()
    if (phone) {
      return <div className="nr-talk is-phone is-minimised" data-testid="nr-talk" role="group" aria-label={t('menu.talk')}>
        <span className="nr-talk-tab-label" data-testid="nr-talk-label"><span className="nr-chat-label-mark" aria-hidden="true">⁂</span><span className="nr-chat-label-gap"> </span>{t('menu.talk').toLowerCase()} · {status}</span>
        <span className="nr-talk-strip-links">
          <button type="button" className="nr-talk-link" data-testid="nr-talk-open" onClick={props.onExpand}>{t('rail.open').toLowerCase()}</button>
          <span aria-hidden="true"> · </span>
          <button type="button" className="nr-talk-link" data-testid="nr-talk-close" onClick={props.onEnd}>{t('nr.talk.end.short')}</button>
        </span>
      </div>
    }
    const x = Math.max(0, windowWidth - NR_TALK_TAB_WIDTH)
    return <div className="nr-panel-layer" data-nr-from="line"><NrPanelShell panel="talk" x={x} width={windowWidth - x} windowWidth={windowWidth} label={t('menu.talk')}>
      <div className="nr-talk is-desktop is-minimised" data-testid="nr-talk" role="group" aria-label={t('menu.talk')}>
        <div className="nr-talk-head is-tab">
          <span className="nr-talk-tab-label" data-testid="nr-talk-label"><span className="nr-chat-label-mark" aria-hidden="true">⁂</span><span className="nr-chat-label-gap"> </span>{t('menu.talk').toLowerCase()} · {status}</span>
          <span className="nr-talk-tools">
            <button type="button" className="nr-talk-tool" data-testid="nr-talk-minimise" aria-label="Open the conversation" onClick={props.onExpand}>▾</button>
            <button type="button" className="nr-talk-tool" data-testid="nr-talk-close" aria-label="End conversation" onClick={props.onEnd}>×</button>
          </span>
        </div>
      </div>
    </NrPanelShell></div>
  }

  const line = shape === 'trial'
    ? <p className="nr-chat-quiet is-talk" data-testid="nr-notice" data-notice="guest-limit">
      <i>{KEEP_TALKING}</i> · <a className="nr-chat-quiet-link" href={trialEnded!.createHref} onClick={trialEnded!.onFollow}>{t('nr.talk.createOne')}</a> · <a className="nr-chat-quiet-link" href={trialEnded!.signInHref} onClick={trialEnded!.onFollow}>{t('nr.talk.signIn')}</a>
    </p>
    : shape === 'blocked'
      ? <p className="nr-chat-quiet is-talk" data-testid="nr-notice" data-notice="mic-denied"><i>{MIC_BLOCKED[1]}</i></p>
      : shape === 'lost'
        ? (notice ? <p className="nr-chat-quiet is-talk" data-testid="nr-notice" data-notice="mic-denied"><i>{notice}</i></p> : null)
        : moved
          ? <p className="nr-chat-quiet is-talk" data-testid="nr-notice" data-notice="talk-moved"><i>{t('nr.talk.moved', { n: moved.chapter })}</i> · <button type="button" className="nr-chat-quiet-link" onClick={moved.onUndo}>{t('nr.talk.undo')}</button></p>
          : disclose && view.status === 'connecting'
            ? <p className="nr-chat-quiet is-talk" data-testid="nr-notice" data-notice="ai-voice"><i>{t('nr.talk.aiVoice')}</i></p>
            : notice ? <p className="nr-chat-quiet is-talk" data-testid="nr-notice" data-notice="ai-error"><i>{notice}</i></p> : null

  const controls = shape === 'trial' || shape === 'blocked'
    ? <Disc testId="nr-talk-close" word={t('sheet.close')} label={t('sheet.close')} className="is-end" onClick={props.onEnd}>{END}</Disc>
    : <>
      {shape === 'lost'
        ? <Disc testId="nr-talk-reconnect" label={t('nr.talk.reconnect')} className="is-on is-wide" pill onClick={props.onReconnect}>{t('nr.talk.reconnect')}</Disc>
        : <Disc testId="nr-talk-mute" word={view.micOff ? t('ai.talkUnmute') : t('nr.talk.mute')} label={view.micOff ? t('ai.talkUnmute') : t('nr.talk.mute')}
          className={view.micOff ? 'is-on' : undefined} onClick={props.onMuteToggle}>{MIC}</Disc>}
      {shape === 'call' && <SpeedDisc speed={props.talkSpeed ?? 1} onChange={props.onTalkSpeedChange} word={t('sheet.speed')} />}
      <Disc testId="nr-talk-end" word={t('nr.talk.end')} label={t('nr.talk.end')} className="is-end" onClick={props.onEnd}>{END}</Disc>
    </>

  const orb = shape === 'call' || shape === 'lost'
  const body = <section className={`nr-talk${phone ? ' is-phone' : ' is-desktop'} is-${shape}`} data-testid="nr-talk" data-status={view.status}
    aria-label={t('menu.talk')}>
    {phone && <button type="button" className="nr-chat-grab is-button" data-testid="nr-talk-minimise" aria-label="Minimize the conversation" onClick={props.onMinimize}><span /></button>}
    <div className="nr-talk-head">
      {label}
      <span className="nr-talk-tools">
        {phone
          ? <button type="button" className="nr-talk-tool" data-testid="nr-talk-close" aria-label={t('sheet.close')} onClick={props.onEnd}>×</button>
          : <button type="button" className="nr-talk-tool" data-testid="nr-talk-minimise" aria-label="Minimize the conversation" onClick={props.onMinimize}>–</button>}
      </span>
    </div>
    <div className="nr-talk-body">
      {orb && <div className={`nr-talk-orb${dim ? ' is-faint' : ''}`} data-compare="ignore" style={{ width: words ? ORB_WITH_WORDS_PX : phone ? 176 : ORB_PX, height: words ? ORB_WITH_WORDS_PX : phone ? 176 : ORB_PX }}>
        <VoiceOrb status={view.status} motion={props.reducedMotion ? 'still' : view.motion} broken={view.broken}
          getAssistantLevel={props.getAssistantLevel} reducedMotion={props.reducedMotion}
          size={words ? ORB_WITH_WORDS_PX : phone ? 176 : ORB_PX} testId="nr-talk-orb" />
      </div>}
      <p className={`nr-talk-status${dim && shape !== 'trial' && shape !== 'blocked' ? ' is-dim' : ''}`} data-testid="nr-talk-status" aria-live="polite">{statusText}</p>
      {words && <p className="nr-talk-words">
        {heard && <i data-testid="nr-talk-heard">“{heard}”</i>}{heard && said && <br />}
        {said && <span data-testid="nr-talk-caption">{said}</span>}
      </p>}
      {line}
      <div className="nr-talk-controls">{controls}</div>
    </div>
  </section>

  if (phone) {
    return <div className="nr-talk-layer is-phone">
      <div className="nr-chat-scrim" aria-hidden="true" />
      {body}
    </div>
  }
  const x = Math.max(0, windowWidth - NR_TALK_WIDTH)
  return <div className="nr-panel-layer" data-nr-from="line"><NrPanelShell panel="talk" x={x} width={windowWidth - x} windowWidth={windowWidth} label={t('menu.talk')}>
    {body}
  </NrPanelShell></div>
}
