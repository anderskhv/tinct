/**
 * Where every panel of the new reader is drawn (slice S2): on desktop in the one panel shell of S1 (NrPanelShell, the
 * paper strip with its curved joins: DESIGN-RULES.md 9.2, 9.2b, 9.2c), on the phone as the full-page drop under the
 * top bar (contents, the t menu: rule 7.6) or as a bottom card (rule 7.5). One frame for all of them, so each panel
 * gets the same scrim (rule 9.3), focus handling and ways to close (rule 9.4; INTERACTION.md R-069–R-072, R-082,
 * R-175) without repeating them.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NrPanelShell } from '../core/NrPanelShell'
import { useSheetSwipe } from './useSheetSwipe'
import { useNrKeyboardSheet } from '../core/nrKeyboardSheet'

export type NrPanelPlace =
  /** Desktop: hangs from the bar at `x`, `width` wide (NrPanelShell). */
  | { kind: 'desktop'; x: number; width: number; height?: number }
  /** Phone: drops from the top bar, full width; `full` reaches the screen bottom (contents), else its own height. */
  | { kind: 'drop'; full: boolean }
  /** Phone: a bottom card. */
  | { kind: 'sheet' }

export type NrScrim = 'panel' | 'menu' | 'sheet' | null

export interface NrPanelFrameProps {
  /** `data-panel` (STATE-PAGE.md § 6). */
  panel: string
  place: NrPanelPlace
  /** Which scrim lies behind it (rule 9.3; R-072, R-073, R-081). */
  scrim: NrScrim
  label: string
  onClose: () => void
  /** Where focus goes when the panel opens (R-071): a selector inside the panel; else its first control. */
  focus?: string
  /** Which header control opened it: the bar dims its other parts by this (measurements.md "Desktop header"). */
  from?: 'line' | 'icons'
  className?: string
  children: ReactNode
}

/** The panels open now (one, or two for a moment while one hands over to the next), written to the root. */
const OPEN = new Set<{ key: string }>()
function writeOpen() {
  if (typeof document === 'undefined') return
  const words = new Set([...OPEN].flatMap(token => token.key.split(' ')))
  if (words.size) document.documentElement.setAttribute('data-nr-open', [...words].join(' '))
  else document.documentElement.removeAttribute('data-nr-open')
}

/**
 * Marks a panel as open on the root for as long as it is drawn (`data-nr-open`), for panels drawn in S1's shell
 * outside this frame (S4's chat and Talk): the bar then takes its open look (--nr-sh-header-open, the dimmed line).
 * `null` while the panel is not open (a phone card, a minimised tab).
 */
export function useNrPanelOpen(openKey: string | null) {
  useLayoutEffect(() => {
    if (!openKey) return
    const token = { key: openKey }
    OPEN.add(token)
    writeOpen()
    return () => { OPEN.delete(token); writeOpen() }
  }, [openKey])
}

const FOCUSABLE ='button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'

export function NrPanelFrame({ panel, place, scrim, label, onClose, focus, from = 'icons', className, children }: NrPanelFrameProps) {
  const inner = useRef<HTMLDivElement>(null)
  // A bottom card with a text field (AI settings) rides on the keyboard (rule 17.5; core/nrKeyboardSheet.ts).
  const sheetRef = useRef<HTMLDivElement>(null)
  useNrKeyboardSheet(sheetRef, place.kind === 'sheet')
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [windowWidth, setWindowWidth] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  useEffect(() => {
    const resize = () => setWindowWidth(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  // The system Back closes a phone card or drop (R-082): LabApp's useBackCloses for each panel's state, as today.

  // The bar's open state (rule 9.2; measurements "Desktop header") reads which panel is open from the root
  // (`data-nr-open`: desktop | drop | sheet, line | icons, full), not from a :has() over the whole reader, which the
  // browser would re-test on every change to the book's pages.
  const openKey = [place.kind, from, place.kind === 'drop' && place.full ? 'full' : ''].filter(Boolean).join(' ')
  useNrPanelOpen(openKey)

  // Focus moves in on open (R-071, R-175) and returns to the opener on keyboard close (R-070).
  // When opened/closed by mouse pointer, avoid programmatically focusing the trigger (which leaves a visible
  // focus ring box around Aa / t in Chromium and Safari; owner report, Anders, 14 Dec 2026).
  const opener = useRef<HTMLElement | null>(null)
  const openerKeyboard = useRef(false)
  const closedByKey = useRef(false)
  useLayoutEffect(() => {
    const active = document.activeElement as HTMLElement | null
    opener.current = active
    try { openerKeyboard.current = !!active && active !== document.body && active.matches(':focus-visible') } catch { openerKeyboard.current = false }
    const root = inner.current?.closest<HTMLElement>('[data-testid="nr-panel"]') ?? inner.current
    const target = (focus && root?.querySelector<HTMLElement>(focus)) || root?.querySelector<HTMLElement>(FOCUSABLE)
    // A text field the panel names (contents search) takes the caret however the panel was opened: a mouse click on
    // the magnifier left focus on the panel itself and typing did nothing (UX audit, 16 Dec 2026).
    const isField = !!target && target.matches('input, textarea, [contenteditable="true"]')
    if (openerKeyboard.current || isField) {
      target?.focus({ preventScroll: true })
    } else if (root) {
      if (!root.hasAttribute('tabindex')) root.tabIndex = -1
      root.focus({ preventScroll: true })
    }
    return () => {
      const back = opener.current
      if (back && back.isConnected && back !== document.body && (closedByKey.current || openerKeyboard.current)) {
        back.focus({ preventScroll: true })
      }
    }
  }, [])

  // Escape closes everything (R-074); Tab stays inside (R-070).
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const root = inner.current?.closest<HTMLElement>('[data-testid="nr-panel"]')
      if (!root) return
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation()
        closedByKey.current = true; closeRef.current(); return
      }
      if (event.key !== 'Tab') return
      const controls = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(node => node.getClientRects().length)
      if (!controls.length) return
      const first = controls[0], last = controls[controls.length - 1]
      const inside = root.contains(document.activeElement)
      if (event.shiftKey && (!inside || document.activeElement === first)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (!inside || document.activeElement === last)) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  }, [])

  const body = <div ref={inner} className={`nr-panel-inner${className ? ' ' + className : ''}`}>{children}</div>
  // A click outside closes the panel and does nothing else (R-069, R-072, R-073): on the scrim when there is one,
  // else on a clear layer over the page (never over the bar, whose controls keep working).
  const swipe = useSheetSwipe(() => { closedByKey.current = false; openerKeyboard.current = false; closeRef.current() }, NR_SHEET_SWIPE_HANDLE)
  const pointerClose = () => { closedByKey.current = false; openerKeyboard.current = false; closeRef.current() }
  const catcher = scrim
    ? <div className={`nr-scrim is-${scrim} is-${place.kind}`} data-testid="nr-scrim" aria-hidden="true" onClick={pointerClose} />
    : <div className={`nr-catcher is-${place.kind}`} aria-hidden="true" onClick={pointerClose} />

  if (place.kind === 'desktop') {
    return <div className="nr-panel-layer" data-nr-from={from}>
      {catcher}
      <NrPanelShell panel={panel} x={place.x} width={place.width} height={place.height} windowWidth={windowWidth} label={label}>
        {body}
      </NrPanelShell>
    </div>
  }
  return <div className="nr-panel-layer" data-nr-from={from}>
    {catcher}
    <div ref={sheetRef} className={`nr-panel is-phone is-${place.kind}${place.kind === 'drop' && place.full ? ' is-full' : ''}`}
      data-testid="nr-panel" data-panel={panel} role="dialog" aria-modal="true" aria-label={label} {...(place.kind === 'sheet' ? swipe : {})}>
      {place.kind === 'sheet' && <SheetGrab />}
      {/* The t menu hangs from the bar flush right, with one curved join on its left (W1; owner ruling 9 Dec 2026). */}
      {place.kind === 'drop' && !place.full && <span className="nr-panel-join is-left" data-testid="nr-panel-join" aria-hidden="true" />}
      {body}
    </div>
  </div>
}

/**
 * The grab handle of a bottom card (measurements.md § 3): a downward drag past 80 px, or a quick downward flick,
 * closes the card (R-082; M-11).
 */
function SheetGrab() {
  return <div className="nr-sheet-grab" aria-hidden="true"><span /></div>
}

/** Where a swipe down may start on a bottom card: its grab and its head (rule 7.5a). */
export const NR_SHEET_SWIPE_HANDLE = '.nr-sheet-grab, .nr-panel-head, .nr-audio-head'

/**
 * The head of a panel or card (R-074; measurements.md "Panel head row"): exactly one control, which says where it goes
 * (owner ruling 9 Dec 2026, owner round 1, item 7). A panel reached from the t menu, or from another panel, shows ←
 * only; a panel opened directly (Aa, the edition part, the ribbon's settings button) shows × only. Either way it also
 * closes by a click outside, Escape, its trigger, or a downward drag of a phone card.
 */
export function NrPanelHead({ title, onBack, backLabel, onClose, closeLabel }: {
  title: ReactNode
  onBack?: (() => void) | null
  backLabel: string
  onClose: () => void
  closeLabel: string
}) {
  return <div className="nr-panel-head">
    {onBack && <button type="button" className="nr-panel-back" aria-label={backLabel} onClick={onBack}><span data-testid="nr-panel-back">←</span></button>}
    <h2 className="nr-panel-title"><span data-testid="nr-panel-title">{title}</span></h2>
    {!onBack && <button type="button" className="nr-panel-close" data-testid="nr-panel-close" aria-label={closeLabel} onClick={onClose}>×</button>}
  </div>
}
