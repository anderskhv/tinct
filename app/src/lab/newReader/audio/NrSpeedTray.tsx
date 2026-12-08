/**
 * The speed tray (DESIGN-RULES.md 13.2; NEW-BEHAVIOUR.md N-42; INTERACTION.md R-137; MOTION.md M-24): it rises from the
 * ribbon's speed chip, a column in the ribbon's cloth with the head "speed" and production's eleven speeds, fastest at
 * the top, a check left of the current one. Choosing applies at once and closes it; Escape or a press outside closes it.
 */
import { useEffect, useRef } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { speedLabel, speedSteps } from './time'

export function NrSpeedTray({ speed, phone, onChoose, onClose }: { speed: number; phone: boolean; onChoose: (speed: number) => void; onClose: () => void }) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }
    const press = (event: PointerEvent) => {
      const target = event.target as Node | null
      // The chip toggles the tray itself.
      if (ref.current && target && (ref.current.contains(target) || ref.current.parentElement?.contains(target))) return
      onClose()
    }
    document.addEventListener('keydown', key, true)
    document.addEventListener('pointerdown', press, true)
    return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', press, true) }
  }, [onClose])
  return <div ref={ref} className={`nr-speed-tray${phone ? ' is-phone' : ''}`} data-testid="nr-speed-tray" role="listbox" aria-label={t('sheet.speed')}>
    <span className="nr-speed-tray-label" data-testid="nr-speed-tray-label">{t('sheet.speed')}</span>
    {speedSteps().map(value => {
      const on = Math.abs(value - speed) < 0.001
      return <button key={value} type="button" role="option" className={`nr-speed-option${on ? ' is-on' : ''}`} data-testid="nr-speed-option"
        data-speed={String(value)} aria-checked={on} aria-selected={on}
        onClick={() => { onChoose(value); onClose() }}>
        <em aria-hidden="true">{on ? '✓' : ''}</em>{speedLabel(value)}
      </button>
    })}
  </div>
}
