/**
 * The chooser on the spread (DESIGN-RULES.md 5.5a; INTERACTION.md R-113; frame F082): several notes start on one line
 * and share one place in the margin (the stack); a click on the stack opens one card that lists them, "2 notes on this
 * line", each row its number, its kind and its first line. A row opens that note's own card. The text never moves.
 *
 * Where: as a note card (NrNoteCard), 440px wide, under the line (above it when it would pass the page's foot), its
 * left edge 8px left of the text column on a left-hand page, its right edge 8px past the column on a right-hand page.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'
import { consumeDismissGesture } from '../../../utils/consumeDismissGesture'

export interface NrChoice {
  id: string
  number: number
  kind: 'note' | 'ai'
  /** "your note", "explain", "ask" … as the margin names it. */
  label: string
  text: string
  paragraphIndex: number
  fromWord: number
  chapterNumber: number
}

export interface NrChooserProps {
  choices: readonly NrChoice[]
  onPick: (id: string) => void
  onClose: () => void
}

const CARD_W = 440
const GAP = 12

export function NrChooser({ choices, onPick, onClose }: NrChooserProps) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement | null>(null)
  const [place, setPlace] = useState<{ left: number; top: number; above: boolean; arrow: number } | null>(null)
  const first = choices[0]

  useLayoutEffect(() => {
    const at = () => {
      const card = ref.current
      if (!card || !first) return
      const word = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nr-text"] [data-testid="lab-word"]'))
        .find(item => Number(item.dataset.paragraphIndex) === first.paragraphIndex && Number(item.dataset.wordIndex) === first.fromWord && item.getClientRects().length)
      if (!word) { setPlace(null); return }
      const line = word.getClientRects()[0]
      const columnEl = word.closest<HTMLElement>('[data-testid="nr-text"]')
      if (!columnEl) { setPlace(null); return }
      const column = columnEl.getBoundingClientRect()
      const middle = column.left + column.width / 2
      const leftPage = middle < window.innerWidth / 2
      const page = Array.from(document.querySelectorAll('[data-testid="nr-page-left"], [data-testid="nr-page-right"]'))
        .map(leaf => leaf.getBoundingClientRect()).find(leaf => leaf.width && middle >= leaf.left && middle <= leaf.right)
      const foot = page ? page.bottom : column.bottom
      const height = card.offsetHeight
      const below = line.bottom + GAP
      const above = below + height > foot
      const top = above ? line.top - GAP - height : below
      const left = leftPage ? column.left - 8 : column.right + 8 - CARD_W
      const arrow = Math.max(24, Math.min(CARD_W - 24, (leftPage ? column.left - 26 : column.right + 22) - left))
      setPlace({ left, top, above, arrow })
    }
    at()
    let frame = 0
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; at() }) }
    window.addEventListener('resize', schedule)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', schedule) }
  }, [first?.id, first?.paragraphIndex, first?.fromWord, choices.length])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    const outside = (event: PointerEvent) => {
      if (event.button > 0) return
      const target = event.target instanceof Element ? event.target : null
      if (!target || ref.current?.contains(target)) return
      if (!target.closest('[data-testid="nr-header"]')) consumeDismissGesture(event)
      onClose()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', outside, true)
    }
  }, [onClose])

  if (!first) return null
  return (
    <div ref={ref} className={`nr-card nr-chooser${place?.above ? ' is-above' : ' is-below'}`} data-testid="nr-card" data-kind="chooser"
      data-compare="anchored" data-anchor={first.id} data-anchor-line="last" role="dialog"
      aria-label={t('nr.chooser.label' as ReaderCopyKey, { n: choices.length })}
      style={{ left: place?.left ?? 0, top: place?.top ?? -9999, width: CARD_W, visibility: place ? undefined : 'hidden', ['--nr-arrow-x' as string]: `${place?.arrow ?? 40}px` }}>
      <i className="nr-card-arrow" aria-hidden="true" />
      <div className="nr-card-head">
        <span className="nr-card-label" data-testid="nr-card-label">{t('nr.chooser.label' as ReaderCopyKey, { n: choices.length })}</span>
        <span className="nr-card-tools">
          <button type="button" className="nr-card-icon nr-card-x" data-testid="nr-card-close" aria-label={t('card.close')} onClick={onClose}>×</button>
        </span>
      </div>
      <div className="nr-chooser-rows">
        {choices.map(choice => (
          <button type="button" key={choice.id} className={`nr-chooser-row is-${choice.kind}`} data-testid="nr-card-choice" data-anchor-id={choice.id} onClick={() => onPick(choice.id)}>
            <b className="nr-chooser-number">{choice.number}</b>{' '}
            <span className="nr-chooser-kind">{choice.label}</span>{' '}
            <span className="nr-chooser-text">{choice.text}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
