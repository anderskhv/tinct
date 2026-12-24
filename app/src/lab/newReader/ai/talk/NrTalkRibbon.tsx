/**
 * Talk in the new reader (slice S4 part b; NEW-BEHAVIOUR.md N-38, N-39; DESIGN-RULES.md 12.1, 12.2, 12.5, 12.5a;
 * frames F180, F185, F190, F198–F208, F258–F261, F279, F280).
 *
 * A new face on production's call (FLAG.md § 5): the view is production's `LabCallView` (labVoiceCall.ts), the orb is
 * production's `VoiceOrb` with its own motion (MOTION.md: "Keep production's Talk mark"), and every control calls the
 * reader-owned session through the handlers production's `LabVoiceDesktopPanel` and `LabVoiceCall` take.
 *
 * Talk is the narration ribbon (owner ruling, Anders, 11 Dec 2026: option A, "Yes A", refined the same day: "look and
 * sit exactly like the narration ribbon, in every interface"; DESIGN-RULES.md 12.5a). This is only what the ribbon
 * holds while Talk runs; the ribbon itself (audio/NrRibbon.tsx) gives the frame, the place, the motion and the toggle
 * between narration and Talk. In the ribbon's slots: the small Talk orb where narration's play disc sits, the state
 * word and one live caption line where narration shows its title and progress, and mute, speed and the red end where
 * narration has its own controls. No panel, no card, no minimise, in any layout. The transcript stays in chat.
 *
 * States: connecting shows "you are talking with an AI voice" for the first 4 s (designer default; production's
 * "Connecting to AI…" stays the status word, so the disclosure is never removed); a lost call shows production's
 * "Disconnected" with its reason, Reconnect and End; a blocked microphone, "Microphone access is blocked", production's
 * instruction and Close; a guest's ended trial, "That was today’s two minutes of Talk" with "create one · sign in". A
 * move Talk made shows "moved to chapter {n} · undo" (N-39). Each such line takes the caption's place.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { LabCallView } from '../../../labVoiceCall'
import type { LabAskTurn } from '../../../labAsk'
import { VoiceOrb } from '../../../VoiceOrb'
import { MICROPHONE_MESSAGES } from '../../../../voice/microphoneRequest'
import { TALK_SPEED_STEPS, clampTalkSpeed } from '../../../labTalkSpeed'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../../i18n/readerCopy'
import type { NrLayout } from '../../core/seam'

/** The caption shows the last words said, cut at a word to about this many characters, "…" before them. */
const CAPTION_CHARS = 72
/** How long the AI disclosure line stands under "Connecting to AI…" (N-38, designer default). */
export const NR_TALK_DISCLOSURE_MS = 4000
/** The orb in the play disc's slot: the disc's size in each ribbon (audio/styles.css). */
const ORB_PX: Record<NrLayout, number> = { spread: 30, compare: 30, margin: 36, sideways: 36, phone: 40 }
/** The orb is drawn at twice the slot and set at half (styles.css): production's dots keep their fineness, so the small
 *  orb reads as the dotted orb and not as a solid disc. */
const ORB_DRAW = 2
/** Production's one sentence for a refused microphone, as the design splits it: the heading, then what to do. */
const micBlocked = (text: string) => { const at = text.indexOf('. '); return at > 0 ? [text.slice(0, at), text.slice(at + 2)] : [text, ''] }
/** The guest's line after the two minutes (production labCopy.ts accountTitleTalk, a row in readerCopyAi.ts), lower-cased as drawn. */
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

export interface NrTalkRibbonProps {
  layout: NrLayout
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
  /** The conversation's turns: the newest voice turn of this call is the caption. */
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
const END = svg(<path d="M6 6l12 12M18 6L6 18" />, 1.6)

/** The tail of what is being said: the last words, cut at a word, "…" in front when cut. */
export function nrTalkCaption(text: string, max = CAPTION_CHARS): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const tail = clean.slice(clean.length - max)
  const space = tail.indexOf(' ')
  return '…' + (space > 0 && space < 24 ? tail.slice(space + 1) : tail)
}

export function NrTalkRibbon(props: NrTalkRibbonProps) {
  const { view, notice, moved, trialEnded, layout } = props
  const t = useReaderText()

  // The disclosure stands for the first 4 s of connecting (N-38).
  const [disclose, setDisclose] = useState(view.status === 'connecting')
  useEffect(() => {
    if (view.status !== 'connecting') { setDisclose(false); return }
    setDisclose(true)
    const timer = window.setTimeout(() => setDisclose(false), NR_TALK_DISCLOSURE_MS)
    return () => window.clearTimeout(timer)
  }, [view.status])

  // The caption is this call's own: the voice turns that were there when the call opened are not shown again.
  const before = useRef<Set<string> | null>(null)
  if (before.current === null) before.current = new Set((props.turns ?? []).filter(turn => turn.source === 'voice').map(turn => turn.id))

  const blocked = notice === MICROPHONE_MESSAGES.denied
  // Production's sentences in the reader's language (readerCopyAi.ts: their English is production's, letter for letter).
  const MIC_BLOCKED = micBlocked(t('ai.talkMicBlocked'))
  const shape: Shape = trialEnded ? 'trial' : blocked ? 'blocked' : view.showReconnect ? 'lost' : 'call'
  const statusText = shape === 'trial' ? t('nr.talk.trialEnded') : shape === 'blocked' ? MIC_BLOCKED[0] : t(STATUS_KEY[view.status])
  const dim = view.status === 'connecting' || view.status === 'disconnected'
  const callShape = shape === 'call' || shape === 'lost'

  const line = shape === 'trial'
    ? <span className="nr-talk-line" data-testid="nr-notice" data-notice="guest-limit">
      <i>{lowerFirst(t('ai.talkKeepTalking'))}</i> · <a className="nr-ribbon-link" href={trialEnded!.createHref} onClick={trialEnded!.onFollow}>{t('nr.talk.createOne')}</a> · <a className="nr-ribbon-link" href={trialEnded!.signInHref} onClick={trialEnded!.onFollow}>{t('nr.talk.signIn')}</a>
    </span>
    : shape === 'blocked'
      ? <span className="nr-talk-line" data-testid="nr-notice" data-notice="mic-denied"><i>{MIC_BLOCKED[1]}</i></span>
      : shape === 'lost'
        ? (notice ? <span className="nr-talk-line" data-testid="nr-notice" data-notice="mic-denied"><i>{notice}</i></span> : null)
        : moved
          ? <span className="nr-talk-line" data-testid="nr-notice" data-notice="talk-moved"><i>{t('nr.talk.moved', { n: moved.chapter })}</i> · <button type="button" className="nr-ribbon-link" onClick={moved.onUndo}>{t('nr.talk.undo')}</button></span>
          : disclose && view.status === 'connecting'
            ? <span className="nr-talk-line" data-testid="nr-notice" data-notice="ai-voice"><i>{t('nr.talk.aiVoice')}</i></span>
            : notice ? <span className="nr-talk-line" data-testid="nr-notice" data-notice="ai-error"><i>{notice}</i></span> : null

  // The live caption: the newest voice turn of this call, said or heard, its last words.
  const latest = [...(props.turns ?? [])].reverse().find(turn => turn.source === 'voice' && !before.current!.has(turn.id) && turn.content.trim())
  const caption = latest
    ? <span className={`nr-talk-caption${latest.role === 'user' ? ' is-heard' : ''}`} data-testid={latest.role === 'user' ? 'nr-talk-heard' : 'nr-talk-caption'}>“{nrTalkCaption(latest.content)}”</span>
    : null

  const disc = (children: ReactNode, testId: string, label: string, onClick: () => void, className?: string, pressed?: boolean) =>
    <button type="button" className={`nr-talk-disc${className ? ' ' + className : ''}`} data-testid={testId} aria-label={label} title={label}
      aria-pressed={pressed} onClick={onClick}>{children}</button>
  const speed = clampTalkSpeed(props.talkSpeed ?? 1)
  const nextSpeed = () => {
    if (!props.onTalkSpeedChange) return
    const at = TALK_SPEED_STEPS.findIndex(step => step >= speed - 0.001)
    props.onTalkSpeedChange(TALK_SPEED_STEPS[(at + 1) % TALK_SPEED_STEPS.length])
  }
  const size = ORB_PX[layout]

  return <span className={`nr-talk is-${shape}`} data-testid="nr-talk" data-status={view.status}>
    {/* Where narration's play disc sits. A trial or refused microphone has no call, so no orb: the disc's room stays. */}
    <span className={`nr-talk-orb${dim ? ' is-faint' : ''}`} data-compare="ignore" aria-hidden="true" style={{ width: size, height: size }}>
      {callShape && <VoiceOrb status={view.status} motion={props.reducedMotion ? 'still' : view.motion} broken={view.broken}
        getAssistantLevel={props.getAssistantLevel} reducedMotion={props.reducedMotion} size={size * ORB_DRAW} testId="nr-talk-orb" />}
    </span>
    <span className="nr-ribbon-sep" aria-hidden="true" />
    {/* Where narration shows its title and progress: the state word, then the caption or the state's one line. */}
    <span className="nr-talk-words" data-audit="clip-ok">
      <span className={`nr-talk-status${dim && callShape ? ' is-dim' : ''}`} data-testid="nr-talk-status" aria-live="polite">{statusText}</span>
      {(line ?? caption) && <><i className="nr-ribbon-dot" aria-hidden="true">·</i>{line ?? caption}</>}
    </span>
    <span className="nr-ribbon-sep" aria-hidden="true" />
    {/* Where narration has its own controls. */}
    <span className="nr-talk-controls">
      {shape === 'trial' || shape === 'blocked'
        ? disc(END, 'nr-talk-close', t('sheet.close'), props.onEnd, 'is-end')
        : <>
          {shape === 'lost'
            ? <button type="button" className="nr-talk-disc is-wide" data-testid="nr-talk-reconnect" onClick={props.onReconnect}>{t('nr.talk.reconnect')}</button>
            : disc(MIC, 'nr-talk-mute', view.micOff ? t('ai.talkUnmute') : t('nr.talk.mute'), props.onMuteToggle, view.micOff ? 'is-on' : undefined, view.micOff)}
          {shape === 'call' && disc(`${speed}×`, 'nr-talk-speed', `${t('sheet.speed')} ${speed}×`, nextSpeed, 'is-figure')}
          {disc(END, 'nr-talk-end', t('nr.talk.end'), props.onEnd, 'is-end')}
        </>}
    </span>
  </span>
}
