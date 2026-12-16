/**
 * The edition panel (DESIGN-RULES.md 9.1, 15.6, 15.6a, 15.9; NEW-BEHAVIOUR.md N-55; STATES.md F295; the owner's
 * ruling of 9 Dec 2026, owner round 1 item 10, mock C3): the header's edition part opens a paper strip under it, in
 * the one desktop panel shell. No title, no small caps, no difficulty dots: one row per edition in sentence case, the
 * edition read first with its check ("Modern English ✓", "Original · 1851"), then, when the book has a Compare
 * partner, "Read both side by side" in the book's ink and in the rows' own type, with no icon, which opens Compare's
 * chooser (the owner's ruling of 10 Dec 2026). Choosing a row is production's Main version choice
 * (labPrefsForMainEdition), so the place is kept by paragraph as production keeps it. In Compare the rows read that
 * edition alone and the last line is "Read one edition", which leaves Compare for the left page's edition at the
 * reader's place (the owner's ruling of 10 Dec 2026, item 3). The phone has no edition part (t › Book settings).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { NrPanelShell } from '../core/NrPanelShell'
import type { NrEditionLike } from '../core/text'
import { nrEditionTitle } from './comparePartners'

export type NrDifficulty = 'Easy' | 'Medium' | 'Hard' | undefined

/** Production's three levels as dots (DESIGN-RULES.md 15.3: Easy ●●○○○, Medium ●●●○○, Hard ●●●●○). */
export function difficultyDots(level: NrDifficulty): string | null {
  const filled = level === 'Easy' ? 2 : level === 'Medium' ? 3 : level === 'Hard' ? 4 : 0
  return filled ? '●'.repeat(filled) + '○'.repeat(5 - filled) : null
}

/** At the t menu's scale (owner ruling 10 Dec 2026; was 300). */
const PANEL_WIDTH = 240

export function NrEditionPanel({ bookId, editions, current, onChoose, onSideBySide, comparing = false, onClose }: {
  bookId: string
  editions: readonly NrEditionLike[]
  current: string
  onChoose: (key: string) => void
  /** "Read both side by side" ("Read two side by side" when three or more editions are offered: Anders, 16 Dec 2026): present only when the book has a Compare partner for the edition read (desktop). */
  onSideBySide?: (() => void) | null
  /** Compare is open: every row reads its edition alone, the current one included, and the last line reads one edition. */
  comparing?: boolean
  onClose: () => void
}) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  // A Danish edition is offered to a reader whose interface is Danish; with Sprog = English nothing Danish appears
  // (owner ruling, QUESTIONS.md Q-001; Q-S7-06).
  // The edition read stands first (the owner's ruling of 9 Dec: the saved reading is the main edition).
  const offered = editions.filter(edition => lang === 'da' || !(edition.language === 'da' || /-da$/.test(edition.key)))
  const shown = [...offered.filter(edition => edition.key === current), ...offered.filter(edition => edition.key !== current)]
  const [x, setX] = useState<number | null>(null)
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth))
  const panelRef = useRef<HTMLDivElement>(null)
  // The strip hangs centred under the bar's edition part (F295), inside the window.
  useLayoutEffect(() => {
    const place = () => {
      const trigger = document.querySelector<HTMLElement>('[data-testid="nr-header-edition"]')
      const rect = trigger?.getBoundingClientRect()
      const windowWidth = window.innerWidth
      setWidth(windowWidth)
      const centre = rect ? rect.left + rect.width / 2 : windowWidth / 2
      setX(Math.max(0, Math.min(windowWidth - PANEL_WIDTH, centre - PANEL_WIDTH / 2)))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [])
  // While it is open the bar takes the panel's paper, as for S2's panels (rules 9.2a, 9.2c): the same word on the
  // root that S2's panel frame writes (`data-nr-open`, a desktop panel opened from the bar's line).
  useLayoutEffect(() => {
    const root = document.documentElement
    const before = root.getAttribute('data-nr-open')
    const words = 'desktop line'
    root.setAttribute('data-nr-open', words)
    return () => {
      if (root.getAttribute('data-nr-open') !== words) return
      if (before) root.setAttribute('data-nr-open', before)
      else root.removeAttribute('data-nr-open')
    }
  }, [])
  // Escape closes, focus moves into the panel and back to the trigger when it closes (R-069, R-071).
  useEffect(() => {
    const trigger = document.querySelector<HTMLElement>('[data-testid="nr-header-edition"]')
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); trigger?.focus({ preventScroll: true }) }
  }, [onClose])
  useEffect(() => {
    if (x == null) return
    panelRef.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true })
  }, [x])
  const name = (edition: NrEditionLike) => nrEditionTitle(edition, t, bookId === 'bible')
  if (x == null) return null
  return <>
    <div className="nr-scrim is-edition" data-testid="nr-scrim" aria-hidden="true" onPointerDown={event => { event.preventDefault(); onClose() }} />
    <NrPanelShell panel="edition" x={x} width={PANEL_WIDTH} windowWidth={width} label={t('top.edition')}>
      <div className="nr-edition-panel" ref={panelRef}>
        {shown.map(edition => {
          const chosen = edition.key === current
          return <button type="button" key={edition.key} className="nr-edition-row" data-testid="nr-edition-row" data-edition={edition.key}
            aria-current={chosen ? 'true' : undefined}
            onClick={() => { if (!chosen || comparing) onChoose(edition.key); onClose() }}>
            <span className="nr-edition-label" data-testid="nr-edition-label">{name(edition)}</span>
            <span className="nr-edition-tick" aria-hidden="true">{chosen ? '✓' : ''}</span>
          </button>
        })}
        {comparing ? <button type="button" className="nr-edition-row is-both" data-testid="nr-edition-one" onClick={() => { onClose(); onChoose(current) }}>
          <span className="nr-edition-label">{t('nr.edition.readOne')}</span>
        </button> : onSideBySide && <button type="button" className="nr-edition-row is-both" data-testid="nr-edition-both" onClick={() => { onClose(); onSideBySide() }}>
          <span className="nr-edition-label">{t(shown.length > 2 ? 'nr.edition.sideBySideTwo' : 'nr.edition.sideBySide')}</span>
        </button>}
      </div>
    </NrPanelShell>
  </>
}
