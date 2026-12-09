/**
 * The edition panel (DESIGN-RULES.md 9.1, 15.6, 15.6a, 15.9; NEW-BEHAVIOUR.md N-55; STATES.md F295): the header's
 * edition part "· original · 1851 ∨" opens a paper strip under it, in the one desktop panel shell, with one row per
 * edition of the book (its name in spaced small caps, "difficulty" and five dots, a check on the current one) and the
 * promise "You stay on this paragraph." Choosing a row is production's Main version choice (labPrefsForMainEdition),
 * so the place is kept by paragraph as production keeps it. The phone has no edition part (t › Book settings).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReaderLanguage, useReaderText } from '../../../i18n/useReaderCopy'
import { NrPanelShell } from '../core/NrPanelShell'
import { nrEditionName, type NrEditionLike } from '../core/text'
import { BIBLE_SHORT_NAMES } from './bible'

export type NrDifficulty = 'Easy' | 'Medium' | 'Hard' | undefined

/** Production's three levels as dots (DESIGN-RULES.md 15.3: Easy ●●○○○, Medium ●●●○○, Hard ●●●●○). */
export function difficultyDots(level: NrDifficulty): string | null {
  const filled = level === 'Easy' ? 2 : level === 'Medium' ? 3 : level === 'Hard' ? 4 : 0
  return filled ? '●'.repeat(filled) + '○'.repeat(5 - filled) : null
}

const PANEL_WIDTH = 300

export function NrEditionPanel({ bookId, editions, current, difficulty, onChoose, onClose }: {
  bookId: string
  editions: readonly NrEditionLike[]
  current: string
  difficulty: (edition: NrEditionLike) => NrDifficulty
  onChoose: (key: string) => void
  onClose: () => void
}) {
  const t = useReaderText()
  const lang = useReaderLanguage()
  // A Danish edition is offered to a reader whose interface is Danish; with Sprog = English nothing Danish appears
  // (owner ruling, QUESTIONS.md Q-001; Q-S7-06).
  const shown = editions.filter(edition => lang === 'da' || !(edition.language === 'da' || /-da$/.test(edition.key)))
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
  const name = (edition: NrEditionLike) => (bookId === 'bible' ? BIBLE_SHORT_NAMES[edition.key] : undefined) ?? nrEditionName(edition, t)
  if (x == null) return null
  return <>
    <div className="nr-scrim is-panel" data-testid="nr-scrim" aria-hidden="true" onPointerDown={event => { event.preventDefault(); onClose() }} />
    <NrPanelShell panel="edition" x={x} width={PANEL_WIDTH} windowWidth={width} label={t('top.edition')}>
      <div className="nr-edition-panel" ref={panelRef}>
        {shown.map(edition => {
          const dots = difficultyDots(difficulty(edition))
          const chosen = edition.key === current
          return <button type="button" key={edition.key} className="nr-edition-row" data-testid="nr-edition-row" data-edition={edition.key}
            aria-current={chosen ? 'true' : undefined}
            onClick={() => { if (!chosen) onChoose(edition.key); onClose() }}>
            <span className="nr-edition-text">
              <span className="nr-edition-label" data-testid="nr-edition-label">{name(edition)}</span>
              {dots && <span className="nr-difficulty" data-testid="nr-difficulty">{t('nr.edition.difficulty')} {dots}</span>}
            </span>
            <span className="nr-edition-tick" aria-hidden="true">{chosen ? '✓' : ''}</span>
          </button>
        })}
        <p className="nr-edition-note" data-testid="nr-edition-note">{t('nr.edition.stay')}</p>
      </div>
    </NrPanelShell>
  </>
}
