/**
 * The cloth ribbon: the one audio player of the new reader (DESIGN-RULES.md 13.1–13.9; NEW-BEHAVIOUR.md N-41–N-47;
 * INTERACTION.md R-134–R-145, R-181; MOTION.md M-21–M-25; tokens/measurements.md "Audio ribbon and speed tray").
 *
 * Left to right: skip back, the play / pause disc, skip forward; "AI narration · {chapter}", the scrubber, the chapter
 * time; the speed chip with its tray; the audio-settings icon. Skips are equal: 30 s on the desktop, 15 s on the phone.
 * One line takes the place of label, scrubber and time when there is something to say: "back to the voice", the end of
 * the book, the guest's five minutes, a narration failure, no audio, offline (N-44, N-46, N-47). Every control calls the
 * handler production's dock and phone bar call; the ribbon holds no playback state of its own.
 *
 * Talk is this ribbon too (owner ruling, Anders, 11 Dec 2026, option A refined: Talk looks and sits exactly like the
 * narration ribbon, in every layout; DESIGN-RULES.md 12.5a). With `talk` the same frame, place and motion hold Talk's
 * row (ai/talk/NrTalkRibbon.tsx) instead of narration's. The last control is the toggle between the two: Talk's mark
 * in narration's ribbon, ▶ in Talk's; LabApp's handlers keep production's hand-over (narration pauses while Talk runs
 * and resumes after).
 */
import { book3dOn } from '../../book3dSeam'
import { useEffect, useRef, type ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { NrLayout } from '../core/seam'
import { prepareAudioSettings } from './audioSettingsEntry'
import { NrSpeedTray } from './NrSpeedTray'
import { speedLabel } from './time'

export type NrRibbonActionKind = 'replay' | 'library' | 'account' | 'reload' | 'retry' | 'original' | 'downloads'

/** One line in the ribbon's place of label, scrubber and time (N-46, N-47). */
export interface NrRibbonMessage {
  /** "the-end", "trial", "error", "unavailable", "offline". */
  kind: string
  /** The statement, stored in sentence case (the ribbon draws small caps). */
  text: string
  /** The line's accessible name when it differs from its words (the daily limit: production's full sentence). */
  name?: string
  /** At most one link that does something (rule 13.9); the end of the book has two (N-46). */
  actions?: Array<{ kind: NrRibbonActionKind; label: string; onPress: () => void }>
}

export interface NrRibbonProps {
  layout: NrLayout
  /** The disc shows pause while the voice plays. */
  playing: boolean
  /** The narration is being prepared: a ring on the disc, "cancel" beside the transport (F219, F221, F223). */
  loading: boolean
  /** The voice has gone silent between two sentences for over a second: a ring turns round the pause sign. The disc still pauses. */
  waiting?: boolean
  /** "AI narration" and the chapter's name as the running head prints it. */
  narration: string
  chapter: string
  /** "2:28 / 14:12", or null before there is a total (DATA.md § 4 rule 6). */
  time: string | null
  /** The share heard, 0–1. */
  share: number
  slider: { min: number; max: number; now: number; text: string; onSeek: (fraction: number) => void; onKey: (key: string) => void }
  speed: number
  trayOpen: boolean
  onSpeed: () => void
  onChooseSpeed: (speed: number) => void
  onCloseTray: () => void
  onPlay: () => void
  onCancel: () => void
  onBack: () => void
  onForward: () => void
  onSettings: () => void
  /** "back to the voice ↓/↑" (N-44): the arrow points to where the voice is. */
  voiceAway?: { direction: 'up' | 'down'; onPress: () => void } | null
  message?: NrRibbonMessage | null
  /** The spread: where the book stands, so the ribbon lies along its foot, in the foot line's room (measurements:
   *  x 64, y 849, w 1312 at 1440 x 900; the board reaches 41 px under the pages to hold it). */
  bookBox?: { left: number; width: number; bottom: number } | null
  /** The margin reader: the sheet's left edge and width (the ribbon is 6 px wider on the left). */
  sheetBox?: { left: number; width: number } | null
  /** Talk's row (rule 12.5a): while Talk runs the ribbon holds it in place of narration's. */
  talk?: ReactNode
  /** The toggle between narration and Talk, the row's last control: where it goes and what it does. */
  toggle?: { to: 'talk' | 'narration'; onPress: () => void } | null
  /** The 3D book's player has a way out of its own: the top bar's button only pauses there. */
  onClose?: () => void
}

/** Talk's mark for the toggle: a small ring of dots, the dotted orb drawn still. */
function TalkMarkIcon({ size }: { size: number }) {
  const dots = Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * Math.PI * 2
    return <circle key={i} cx={12 + Math.cos(angle) * 7.5} cy={12 + Math.sin(angle) * 7.5} r={1.25} />
  })
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    {dots}<circle cx="12" cy="12" r="2.6" />
  </svg>
}

/** Talk's mark as the cards, the menu and chat draw it. */
const WaveIcon = () => <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false"><path d="M7 9v6M12 6v12M17 9v6" /></svg>

const SKIP_DESKTOP = 30
const SKIP_PHONE = 15

function SkipIcon({ direction, seconds, size }: { direction: 'back' | 'forward'; seconds: number; size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true" focusable="false">
    {direction === 'back'
      ? <><path d="M5.2 12a6.8 6.8 0 1 0 2-4.8" /><path d="M7 3.6v3.8h3.8" /></>
      : <><path d="M18.8 12a6.8 6.8 0 1 1-2-4.8" /><path d="M17 3.6v3.8h-3.8" /></>}
    <text x={direction === 'back' ? 12.2 : 11.8} y="15" fontSize="6.6" textAnchor="middle" fill="currentColor" stroke="none" fontFamily="system-ui,sans-serif">{seconds}</text>
  </svg>
}

function DiscIcon({ playing, loading, size }: { playing: boolean; loading: boolean; size: number }) {
  if (loading) return <span className="nr-ribbon-spin" aria-hidden="true">
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" focusable="false"><path d="M12 4a8 8 0 1 1-7.4 5" /></svg>
  </span>
  return playing
    ? <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><rect x="6.5" y="5" width="3.6" height="14" rx="1" /><rect x="13.9" y="5" width="3.6" height="14" rx="1" /></svg>
    : <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z" /></svg>
}

function SettingsIcon({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" />
  </svg>
}

function ReplayIcon() {
  return <svg className="nr-ribbon-replay-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" focusable="false">
    <path d="M5 12a7 7 0 1 0 2.1-5" /><path d="M6.5 3.2v4.3h4.3" />
  </svg>
}

/** The arrow after "back to the voice" (R-139): an icon pointing to the voice, not text. */
function ArrowIcon({ up }: { up: boolean }) {
  return <svg className="nr-ribbon-arrow" width="9" height="11" viewBox="0 0 9 11" fill="none" stroke="currentColor" strokeWidth="1.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" style={up ? { transform: 'rotate(180deg)' } : undefined}>
    <path d="M4.5 1v9M1 6.5l3.5 3.5L8 6.5" />
  </svg>
}

/** With the 3D book the row's parts are pieces of glass of their own; without it the row is as it was. */
const part = (kind: 'keys' | 'line' | 'set', children: ReactNode) => book3dOn() ? <span className={`nr-ribbon-group is-${kind}`}>{children}</span> : children

export function NrRibbon(props: NrRibbonProps) {
  const t = useReaderText()
  // Only a listener needs the panel on the first click. A failed warmup
  // is retried by the normal lazy import if the reader opens settings.
  useEffect(() => { void prepareAudioSettings().catch(() => undefined) }, [])
  const phone = props.layout === 'phone'
  const skip = phone ? SKIP_PHONE : SKIP_DESKTOP
  const ref = useRef<HTMLDivElement>(null)
  const message = props.voiceAway ? null : props.message ?? null
  const hasLine = Boolean(message || props.voiceAway)
  const end = message?.kind === 'the-end'

  // The ribbon's height is the page's foot room: the reader's own layout keeps its text above it.
  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>('[data-testid="lab-root"]')
    if (!root) return
    root.dataset.nrRibbon = props.layout
    return () => { delete root.dataset.nrRibbon }
  }, [props.layout])
  // ▶ in the bar became ■ and the one pause is on the ribbon (R-134, R-135): focus that pressed ▶ moves to the disc,
  // so the bar is free to go quiet (M-09) and the keyboard reader lands on the control that now plays and pauses.
  useEffect(() => {
    const active = document.activeElement
    if (active instanceof HTMLElement && active.dataset.testid === 'nr-header-play') {
      ref.current?.querySelector<HTMLElement>('[data-testid="nr-ribbon-play"]')?.focus({ preventScroll: true })
    }
  }, [])

  const place: Record<string, string | number> = {}
  // 17 Dec 2026 (Anders, round 2): the ribbon is the foot of the cloth itself: its ends are the painted leather's edges (0.5 px in
  // from the pages' left, 1.41 % of the width past their right; the photographed leather slides 17.9 px left over a whole book, measured on the plate), and it starts 8 px above the pages' foot so it covers the dark fold at the gutter.
  if (props.layout === 'spread' && props.bookBox) { place.left = props.bookBox.left - 17.9 * (parseFloat(getComputedStyle(document.querySelector('[data-testid="nr-book"]') ?? document.body).getPropertyValue('--nr-book-progress')) || 0); place.width = props.bookBox.width * 1.0141; place.top = props.bookBox.bottom - 8 }
  if ((props.layout === 'margin' || props.layout === 'sideways') && props.sheetBox) { place.left = props.sheetBox.left; place.width = props.sheetBox.width } // 17 Dec 2026 (Anders): aligned to the paper, no 6 px out on the left

  // A chapter name too long for the phone's ribbon ends in "…" (its CSS): designed clipping (COMPARE.md § 9, data-audit).
  const label = <span className="nr-ribbon-label" data-testid="nr-ribbon-label" data-audit="clip-ok">
    <span className="nr-ribbon-kind">{props.narration}<span className="nr-ribbon-gap"> </span><i className="nr-ribbon-dot">·</i></span><span className="nr-ribbon-gap"> </span><span className="nr-ribbon-chapter">{props.chapter}</span>
  </span>
  const track = <span className="nr-ribbon-track" role="slider" tabIndex={0}
    aria-label={t('foot.chapterPosition')} aria-valuemin={props.slider.min} aria-valuemax={props.slider.max} aria-valuenow={props.slider.now}
    aria-valuetext={props.slider.text}
    onPointerDown={event => {
      const rect = event.currentTarget.getBoundingClientRect()
      props.slider.onSeek((event.clientX - rect.left) / Math.max(1, rect.width))
    }}
    onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); props.slider.onKey(event.key) } }}>
    <i className="nr-ribbon-fill" style={{ width: `${props.share * 100}%` }} />
    <b className="nr-ribbon-knob" style={{ left: `${props.share * 100}%` }} />
  </span>
  const time = props.time ? <span className="nr-ribbon-time" data-testid="nr-ribbon-time">{props.time}</span> : null
  const line: ReactNode = props.voiceAway
    ? <span className="nr-ribbon-line">
      <button type="button" className="nr-ribbon-link" data-testid="nr-ribbon-return" onClick={props.voiceAway.onPress}>
        {t('nr.ribbon.backToVoice')}<ArrowIcon up={props.voiceAway.direction === 'up'} />
      </button>
    </span>
    : message ? <span className={`nr-ribbon-line${end ? ' is-end' : ''}`} role="status">
      <span className="nr-ribbon-message" data-testid="nr-ribbon-message" aria-label={message.name}>{message.text}</span>
      {(message.actions ?? []).map(action => <span key={action.kind} className="nr-ribbon-action-wrap">
        <i className="nr-ribbon-line-dot" aria-hidden="true"> · </i>
        <button type="button" className="nr-ribbon-link" data-testid="nr-ribbon-action" data-action={action.kind} onClick={action.onPress}>
          {action.kind === 'replay' && <ReplayIcon />}{action.label}
        </button>
      </span>)}
    </span> : null

  const toggle = props.toggle ? <button type="button" className={`nr-ribbon-toggle is-to-${props.toggle.to}`} data-testid="nr-ribbon-toggle"
    data-to={props.toggle.to} aria-label={props.toggle.to === 'talk' ? t('menu.talk') : t('nr.ribbon.aiNarration')}
    title={props.toggle.to === 'talk' ? (phone ? t('menu.talk') : `${t('menu.talk')}  T`) : t('nr.ribbon.aiNarration')}
    aria-keyshortcuts={props.toggle.to === 'talk' && !phone ? 'T' : undefined} onClick={props.toggle.onPress}>
    {props.toggle.to === 'talk' ? book3dOn() && !phone ? <WaveIcon /> : <TalkMarkIcon size={phone ? 22 : 20} /> : <DiscIcon playing={false} loading={false} size={phone ? 16 : 14} />}
  </button> : null

  if (props.talk) {
    return <div ref={ref} className={`nr-ribbon is-${props.layout} is-talk`} data-testid="nr-ribbon" data-mode="talk" role="region"
      aria-label={t('menu.talk')} style={place}>
      <div className="nr-ribbon-row">
        {props.talk}
        {toggle}
      </div>
    </div>
  }

  const chip = <span className={`nr-ribbon-chipwrap${props.trayOpen ? ' is-open' : ''}`}>
    {props.trayOpen && <NrSpeedTray speed={props.speed} phone={phone} onChoose={props.onChooseSpeed} onClose={props.onCloseTray} />}
    <button type="button" className="nr-ribbon-speed" data-testid="nr-ribbon-speed" aria-expanded={props.trayOpen} aria-haspopup="dialog"
      aria-label={`${t('sheet.speed')} ${speedLabel(props.speed)}`} onClick={props.onSpeed}>{speedLabel(props.speed)}</button>
  </span>

  const keys = <>
      {/* The phone's end of the book has no skips (F247): the line needs the room. */}
      {!(phone && end) && <button type="button" className="nr-ribbon-skip" data-testid="nr-ribbon-back" aria-label={t('nr.ribbon.skipBack')} onClick={props.onBack}>
        <SkipIcon direction="back" seconds={skip} size={phone ? 26 : 24} />
      </button>}
      <button type="button" className={`nr-ribbon-play${props.loading ? ' is-loading' : props.waiting ? ' is-waiting' : ''}`} data-testid="nr-ribbon-play"
        aria-label={props.loading ? t('top.cancelAudio') : props.playing ? t('top.pause') : t('top.play')}
        aria-pressed={props.playing && !props.loading} aria-busy={props.loading || props.waiting || undefined} onClick={props.onPlay}>
        <DiscIcon playing={props.playing} loading={props.loading} size={phone ? 16 : 14} />
      </button>
      {!(phone && end) && <button type="button" className="nr-ribbon-skip" data-testid="nr-ribbon-forward" aria-label={t('nr.ribbon.skipForward')} onClick={props.onForward}>
        <SkipIcon direction="forward" seconds={skip} size={phone ? 26 : 24} />
      </button>}
  </>
  const settings = <button type="button" className="nr-ribbon-settings" data-testid="nr-ribbon-settings" aria-label={t('menu.audioSettings')} onClick={props.onSettings}>
        <SettingsIcon size={phone ? 22 : 20} />
      </button>

  return <div ref={ref} className={`nr-ribbon is-${props.layout}${hasLine ? ' has-line' : ''}${end ? ' is-end' : ''}${props.loading ? ' is-loading' : ''}`}
    data-testid="nr-ribbon" role="region" aria-label={t('nr.ribbon.aiNarration')} style={place}>
    <div className="nr-ribbon-row">
      {phone ? <>
        {keys}
        <span className="nr-ribbon-mid">
          {props.loading && !hasLine
            ? <button type="button" className="nr-ribbon-cancel" data-testid="nr-ribbon-cancel" aria-label={t('top.cancelAudio')} onClick={props.onCancel}>{t('nr.ribbon.cancel')}</button>
            : hasLine ? line : <>{label}{track}{time}</>}
        </span>
        {chip}
        {settings}
      </> : <>
        {part('keys', <>
        {keys}
        {props.loading && !hasLine && <button type="button" className="nr-ribbon-cancel" data-testid="nr-ribbon-cancel" aria-label={t('top.cancelAudio')} onClick={props.onCancel}>{t('nr.ribbon.cancel')}</button>}
        </>)}
        <span className="nr-ribbon-sep" aria-hidden="true" />
        {part('line', hasLine ? line : <>{label}{track}{time}</>)}
        <span className="nr-ribbon-sep" aria-hidden="true" />
        {part('set', <>{chip}{settings}</>)}
      </>}
      {toggle}
      {!phone && props.onClose && <button type="button" className="nr-ribbon-toggle is-close" data-testid="nr-ribbon-close" aria-label={t('nr.ribbon.stop')} title={t('nr.ribbon.stop')} onClick={props.onClose}>
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>
      </button>}
    </div>
  </div>
}
