/**
 * The one speed control (DESIGN-RULES.md 13.2, owner ruling 9 Dec 2026, owner round 1, "S5"): one row, "Speed" at the
 * left and the chosen speed in a soft pill with its neighbours peeking either side, 0.75× [1×] 1.25×. Tapping a
 * neighbour steps to it; swiping scrubs through production's eleven speeds (0.5× to 3×); the arrow keys step, Home and
 * End go to the ends. Screen readers meet one slider with its value as text ("1.25 times").
 *
 * The same control is Audio settings' speed row and the whole of the ribbon's speed tray (`tone="cloth"`), so there is
 * one speed control everywhere. Each step applies at once through `onSpeed` (production's `listen.setSpeed`).
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { speedLabel, speedSteps } from './time'

/** Production's eleven speeds, slowest at the left. */
const STEPS = speedSteps().slice().reverse()
/** The width of one figure's slot, CSS px (the mock's 56). */
export const NR_SPEED_SLOT = 56
/** A press that moves less than this is a tap, not a swipe. */
const TAP_SLOP = 6

function nearest(speed: number): number {
  let best = 0
  for (let i = 1; i < STEPS.length; i++) if (Math.abs(STEPS[i] - speed) < Math.abs(STEPS[best] - speed)) best = i
  return best
}
const clampIndex = (index: number) => Math.max(0, Math.min(STEPS.length - 1, index))

export function NrSpeedControl({ speed, onSpeed, tone = 'panel', autoFocus = false }: {
  speed: number
  onSpeed: (speed: number) => void
  /** `cloth`: in the ribbon's tray, on the book cloth. */
  tone?: 'panel' | 'cloth'
  autoFocus?: boolean
}) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  const at = nearest(speed)
  // While a finger or the mouse drags: where the press began and how far it has moved.
  const drag = useRef<{ id: number; x: number; dx: number; moved: boolean } | null>(null)
  const [dx, setDx] = useState<number | null>(null)
  const ref = useRef<HTMLSpanElement | null>(null)

  const go = (index: number) => {
    const next = clampIndex(index)
    if (next !== at) onSpeed(STEPS[next])
  }
  // Dragging the figures left brings the faster ones under the pill, as a picker wheel does.
  const span = (STEPS.length - 1) * NR_SPEED_SLOT
  const dragged = dx == null ? null : Math.max(-(span - at * NR_SPEED_SLOT), Math.min(at * NR_SPEED_SLOT, dx))
  const shown = dragged == null ? at : clampIndex(at - Math.round(dragged / NR_SPEED_SLOT))
  const offset = at * NR_SPEED_SLOT + NR_SPEED_SLOT / 2 - (dragged ?? 0)

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0
    if (step) { event.preventDefault(); go(at + step); return }
    if (event.key === 'Home') { event.preventDefault(); go(0) }
    else if (event.key === 'End') { event.preventDefault(); go(STEPS.length - 1) }
  }
  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0) return
    drag.current = { id: event.pointerId, x: event.clientX, dx: 0, moved: false }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* a synthetic pointer has none */ }
  }
  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    const press = drag.current
    if (!press || press.id !== event.pointerId) return
    press.dx = event.clientX - press.x
    if (!press.moved && Math.abs(press.dx) < TAP_SLOP) return
    press.moved = true
    setDx(press.dx)
  }
  const onPointerUp = (event: PointerEvent<HTMLSpanElement>) => {
    const press = drag.current
    drag.current = null
    if (!press || press.id !== event.pointerId) return
    if (press.moved) { setDx(null); go(shown); return }
    // A tap: a figure left of the pill is slower, right of it faster, as many steps as slots away.
    const box = event.currentTarget.getBoundingClientRect()
    const fromCentre = event.clientX - (box.left + box.width / 2)
    if (Math.abs(fromCentre) <= NR_SPEED_SLOT / 2) return
    go(at + Math.sign(fromCentre) * Math.round(Math.abs(fromCentre) / NR_SPEED_SLOT))
  }
  const onPointerCancel = () => { drag.current = null; setDx(null) }

  const figure = (value: number) => lang === 'da' ? String(value).replace('.', ',') : String(value)
  return <div className={`nr-speed-row is-${tone}`} data-testid="nr-speed-row">
    <span className="nr-speed-row-label" data-testid="nr-speed-row-label" aria-hidden="true">{t('sheet.speed')}</span>
    <span ref={node => { ref.current = node; if (node && autoFocus && document.activeElement !== node) node.focus({ preventScroll: true }) }}
      // A window on the track: the steps beyond the neighbours are clipped by design (COMPARE.md § 9, data-audit).
      className={`nr-speed-peek${dx != null ? ' is-dragging' : ''}`} data-testid="nr-speed-control" data-speed={String(STEPS[shown])} data-audit="clip-ok"
      role="slider" tabIndex={0} aria-label={t('sheet.speed')} aria-orientation="horizontal"
      aria-valuemin={STEPS[0]} aria-valuemax={STEPS[STEPS.length - 1]} aria-valuenow={STEPS[shown]}
      aria-valuetext={t('nr.speed.valueText', { speed: figure(STEPS[shown]) })}
      onKeyDown={onKeyDown} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
      <span className="nr-speed-pill" aria-hidden="true" />
      <span className="nr-speed-track" aria-hidden="true" style={{ transform: `translateX(${-offset}px)` }}>
        {STEPS.map((value, index) => <span key={value} className={`nr-speed-step${index === shown ? ' is-on' : ''}`}
          data-testid="nr-speed-step" data-speed={String(value)}>{speedLabel(value)}</span>)}
      </span>
    </span>
  </div>
}
