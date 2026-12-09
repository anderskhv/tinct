/**
 * The speed tray (DESIGN-RULES.md 13.2 as amended by the owner ruling of 9 Dec 2026, owner round 1; NEW-BEHAVIOUR.md
 * N-42; INTERACTION.md R-137; MOTION.md M-24): a tab of the ribbon's cloth that rises from the ribbon's top edge over
 * the speed chip and holds the one speed control (`NrSpeedControl`, the same row as Audio settings). Each step applies
 * at once and the tray stays, so the reader can step again; Escape, a press outside or the chip closes it.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { NrSpeedControl } from './NrSpeedControl'

/** The tray's right side stands this many px inside the ribbon's right end. */
const NR_TRAY_INSET = 14

export function NrSpeedTray({ speed, phone, onChoose, onClose }: { speed: number; phone: boolean; onChoose: (speed: number) => void; onClose: () => void }) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement>(null)
  // The tray's foot stands on the ribbon's top edge, whatever the ribbon's height (spread, margin reader, phone), and its
  // right side 14 px inside the ribbon's right end, so it clears the folio on the spread.
  const [place, setPlace] = useState<{ bottom: number; right: number } | null>(null)
  useLayoutEffect(() => {
    const wrap = ref.current?.parentElement
    const ribbon = wrap?.closest('[data-testid="nr-ribbon"]')
    if (!wrap || !ribbon) return
    const at = wrap.getBoundingClientRect()
    const cloth = ribbon.getBoundingClientRect()
    setPlace({ bottom: at.bottom - cloth.top, right: at.right - (cloth.right - NR_TRAY_INSET) })
  }, [phone])
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      ref.current?.parentElement?.querySelector<HTMLElement>('[data-testid="nr-ribbon-speed"]')?.focus({ preventScroll: true })
      onClose()
    }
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
  return <div ref={ref} className={`nr-speed-tray${phone ? ' is-phone' : ''}`} data-testid="nr-speed-tray" role="dialog" aria-label={t('sheet.speed')}
    style={place == null ? { visibility: 'hidden' } : { bottom: place.bottom, right: place.right }}>
    <NrSpeedControl speed={speed} onSpeed={onChoose} tone="cloth" autoFocus />
  </div>
}
