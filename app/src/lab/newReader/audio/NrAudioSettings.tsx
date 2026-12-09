/**
 * Audio settings (NEW-BEHAVIOUR.md N-22; DESIGN-RULES.md 9.2–9.5, 13.2; tokens/measurements.md "Book, Main version,
 * Audio and AI settings"; frames F168–F170, F250, F251).
 *
 * Desktop: inside the one desktop panel shell (core/NrPanelShell: the join on its left, one colour with the bar), hung
 * from the right end of the bar, 400 px wide. Phone: a tool sheet from the screen's foot. Rows: Audiobook version, the
 * voices as rows (production's option list, its handlers unchanged), the one speed list (rule 13.2) and the foot line.
 * Signed out, Orion and Eve are greyed, read "with an account" and open production's account prompt.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { NrPanelFrame } from '../panels/NrPanelFrame'
import { speedLabel, speedSteps } from './time'

export type NrVoiceKey = 'm' | 'f' | 'orion' | 'eve'

export interface NrAudioSettingsProps {
  phone: boolean
  windowWidth: number
  /** The voice the reader narrates with, or null when the book has no narration choice. */
  voice: NrVoiceKey | null
  /** Production's labels (narration.ts:190-193): Helios male, Ara female, Orion male, Eve female, in this order. */
  voices: Array<{ key: NrVoiceKey; label: string; persona: 'male' | 'female' }>
  /** Signed out: Orion and Eve need an account (LabV2Sheet onAccountVoice). */
  locked: boolean
  onVoice: (key: NrVoiceKey) => void
  /** "Follow main version", or the audiobook edition's name; null where the book has no edition rows. */
  audiobookVersion: string | null
  onAudiobookVersion: () => void
  speed: number
  onSpeed: (speed: number) => void
  /** Back to the t menu, when Audio settings was chosen there; null when it was opened directly (the ribbon's settings
   * button). The head shows ← or ×, never both (owner ruling 9 Dec 2026, owner round 1, item 7). */
  onBack: (() => void) | null
  onClose: () => void
}

export const NR_AUDIO_VOICES: NrAudioSettingsProps['voices'] = [
  { key: 'm', label: 'Helios', persona: 'male' },
  { key: 'f', label: 'Ara', persona: 'female' },
  { key: 'orion', label: 'Orion', persona: 'male' },
  { key: 'eve', label: 'Eve', persona: 'female' },
]

/** The speed list of Audio settings: the tray's rows in the panel's own frame (rule 13.2, F168). */
export function NrSpeedList({ speed, onSpeed }: { speed: number; onSpeed: (speed: number) => void }) {
  const t = useReaderText()
  return <div className="nr-speed-list" role="listbox" aria-label={t('sheet.speed')}>
    {speedSteps().map(value => {
      const on = Math.abs(value - speed) < 0.001
      return <button key={value} type="button" role="option" className={`nr-speed-option${on ? ' is-on' : ''}`} data-testid="nr-speed-option"
        data-speed={String(value)} aria-checked={on} aria-selected={on} onClick={() => onSpeed(value)}>
        <em aria-hidden="true" />{speedLabel(value)}
      </button>
    })}
  </div>
}

export function NrAudioSettings(props: NrAudioSettingsProps) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement>(null)
  // The phone card: focus comes into it and Escape closes it (R-069, R-071, R-175). On desktop S2's panel frame does
  // both, and writes the open panel to the root, which turns the bar to the panel's paper (rules 9.2a, 9.2c).
  useEffect(() => {
    if (!props.phone) return
    const first = ref.current?.querySelector<HTMLElement>('[data-testid="nr-panel-close"], .nr-audio-back')
    first?.focus({ preventScroll: true })
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); props.onClose() } }
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening, or when the window crosses to the phone
  }, [props.phone])
  const body: ReactNode = <div ref={ref} className="nr-audio-settings">
    <div className="nr-audio-head">
      {props.onBack && <button type="button" className="nr-audio-back" data-testid="nr-panel-back" aria-label={t('top.backTo', { place: t('menu.name') })} onClick={props.onBack}>←</button>}
      <h2 className="nr-audio-title" data-testid="nr-panel-title">{t('menu.audioSettings')}</h2>
      {!props.onBack && <button type="button" className="nr-audio-close" data-testid="nr-panel-close" aria-label={t('sheet.close')} onClick={props.onClose}>×</button>}
    </div>
    <div className="nr-audio-body">
      {props.audiobookVersion != null && <button type="button" className="nr-audio-row is-link" data-testid="nr-settings-row" data-row="audiobook-version" onClick={props.onAudiobookVersion}>
        <span className="nr-audio-row-text">
          <span className="nr-audio-row-label" data-testid="nr-settings-row-label">{t('sheet.audiobookVersion')}</span>
          <small className="nr-audio-row-value" data-testid="nr-settings-row-value">{props.audiobookVersion}</small>
        </span>
        <span className="nr-audio-chevron" aria-hidden="true">›</span>
      </button>}
      {props.voice != null && <>
        <div className="nr-audio-section" data-testid="nr-panel-section" data-section="voice">{t('sheet.voice')}</div>
        <div role="radiogroup" aria-label={t('sheet.voice')}>
          {props.voices.map(voice => {
            const locked = props.locked && (voice.key === 'orion' || voice.key === 'eve')
            const on = voice.key === props.voice
            return <button key={voice.key} type="button" role="radio" className={`nr-audio-row nr-voice-row${locked ? ' is-locked' : ''}`}
              data-testid="nr-voice-row" data-voice={voice.key} aria-checked={on} aria-disabled={locked || undefined}
              onClick={() => props.onVoice(voice.key)}>
              <span className="nr-voice-name" data-testid="nr-voice-name">{voice.label}</span>
              <span className="nr-voice-persona" data-testid="nr-voice-persona">{locked ? t('nr.audio.withAccount') : t(voice.persona === 'male' ? 'sheet.male' : 'sheet.female')}</span>
              <span className="nr-voice-tick" data-testid="nr-voice-tick" aria-hidden="true">{on ? '✓' : ''}</span>
            </button>
          })}
        </div>
      </>}
      <div className="nr-audio-section" data-testid="nr-panel-section" data-section="speed">{t('sheet.speed')}</div>
      <NrSpeedList speed={props.speed} onSpeed={props.onSpeed} />
      <div className="nr-audio-note" data-testid="nr-panel-note">{t('nr.audio.everyVoiceAi')}</div>
    </div>
  </div>
  if (props.phone) return <>
    <div className="nr-scrim is-sheet is-audio" data-testid="nr-scrim" aria-hidden="true" onClick={props.onClose} />
    <div className="nr-panel is-phone-sheet" data-testid="nr-panel" data-panel="audio-settings" role="dialog" aria-label={t('menu.audioSettings')}>
      <div className="nr-sheet-grab" aria-hidden="true"><span /></div>
      {body}
    </div>
  </>
  return <NrPanelFrame panel="audio-settings" place={{ kind: 'desktop', x: props.windowWidth - 400, width: 400 }} scrim="menu"
    label={t('menu.audioSettings')} onClose={props.onClose} focus={props.onBack ? '.nr-audio-back' : '[data-testid="nr-panel-close"]'} from="icons">
    {body}
  </NrPanelFrame>
}
