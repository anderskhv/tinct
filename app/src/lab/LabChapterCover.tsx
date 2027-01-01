import { useLayoutEffect, useRef } from 'react'
import { labSwipeTurnDirection, labTapPageDirection, type LabPageTurnDirection } from './labChrome'

interface LabChapterCoverProps {
  title: string
  series: string
  editionLabel: string
  ground?: string
  accent?: string
  onPageTurn: (direction: LabPageTurnDirection) => void
  onToggleControls: () => void
  /** The phone page: a vertical swipe turns too (see LabPassage). */
  verticalSwipeTurns?: boolean
  /**
   * Only the page's turns and taps, no title block: the new reader's desktop Compare draws the book's half-title on
   * each page itself (NrHalfTitle), so nothing here is centred across the spine.
   */
  bare?: boolean
}

export function labCoverTone(title: string): number {
  let hash = 0
  for (const character of title) hash = ((hash * 31) + character.charCodeAt(0)) >>> 0
  return hash % 5
}

/** The Bible's book-opening page (Genesis, Exodus, ...) between two books. */
export function LabChapterCover({ title, series, editionLabel, ground, accent, onPageTurn, onToggleControls, verticalSwipeTurns = false, bare = false }: LabChapterCoverProps) {
  const coverRef = useRef<HTMLElement>(null)
  const pointerRef = useRef<{ x: number; y: number; at: number; pointerType: string } | null>(null)

  useLayoutEffect(() => {
    coverRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <article
      ref={coverRef}
      className={`lab-chapter-cover is-book-opening is-tone-${labCoverTone(title)}${verticalSwipeTurns ? ' has-vertical-swipe' : ''}${bare ? ' is-bare' : ''}`}
      style={{
        ...(ground ? { ['--lab-cover-ground' as string]: ground } : {}),
        ...(ground ? { ['--lab-cover-shade' as string]: `color-mix(in srgb, ${ground} 72%, black)` } : {}),
        ...(accent ? { ['--lab-cover-accent' as string]: accent } : {}),
      }}
      data-testid="lab-chapter-cover"
      aria-label={`${title} cover page`}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          onPageTurn(-1)
        }
        if (event.key === 'ArrowRight' || event.key === ' ') {
          event.preventDefault()
          onPageTurn(1)
        }
      }}
      onPointerDown={(event) => {
        pointerRef.current = { x: event.clientX, y: event.clientY, at: event.timeStamp, pointerType: event.pointerType }
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* jsdom */ }
      }}
      onPointerUp={(event) => {
        const start = pointerRef.current
        pointerRef.current = null
        if (!start) return
        const deltaX = event.clientX - start.x
        const deltaY = event.clientY - start.y
        const swipe = labSwipeTurnDirection({ deltaX, deltaY, durationMs: event.timeStamp - start.at, vertical: verticalSwipeTurns, pointerType: start.pointerType })
        const rect = event.currentTarget.getBoundingClientRect()
        const tap = Math.abs(deltaX) <= 10
          && Math.abs(deltaY) <= 10
          && event.timeStamp - start.at <= 500
          ? labTapPageDirection(event.clientX, rect.left, rect.width)
          : null
        const direction = swipe ?? tap
        if (direction != null) onPageTurn(direction)
        else if (tap == null && Math.abs(deltaX) <= 10 && Math.abs(deltaY) <= 10) onToggleControls()
      }}
    >
      {!bare && <div className="lab-chapter-cover-book">
        <span className="lab-chapter-cover-series">{series}</span>
        <span className="lab-chapter-cover-mark" aria-hidden="true">{title.slice(0, 1)}</span>
        <h2>{title}</h2>
        <span className="lab-chapter-cover-rule" aria-hidden="true" />
        <small>{editionLabel}</small>
      </div>}
    </article>
  )
}
