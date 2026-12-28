/**
 * More (DESIGN-RULES.md 11.2; INTERACTION.md R-091, R-092, R-097; frames F064, F066–F068): one fixed list in every
 * layout, for new and saved passages: Fact check, Counterpoint, Quiz me (each with a teal ⁂; Quiz me: Anders, 28 Dec 2026), a divider, Copy, Share as image,
 * Define, Show page. A row that does not apply is greyed and does nothing, except two that are left out: Show page, which
 * only an own PDF has (owner ruling 10 Dec 2026, F064), and Define when more than one word is selected (owner ruling
 * 11 Dec 2026: "hide Define when unavailable"). "Fact check" was "Evaluate" (owner ruling 11 Dec 2026). On desktop the list
 * drops from the ··· (production's deskMorePlace); on the phone it is a bottom card over a scrim, with its grab, "more",
 * × and the quoted passage cut to two lines.
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { DeskBox } from '../../../components/reader/deskBarPlace'
import { useReaderText } from '../../../i18n/useReaderCopy'
import { selectionAnchor } from './nrSelection'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'

export type NrMoreRowId = 'evaluate' | 'counterpoint' | 'quiz' | 'copy' | 'share-image' | 'define' | 'show-page' | 'listen'

interface Row { id: NrMoreRowId; label: ReaderCopyKey; hint: ReaderCopyKey; ai?: boolean }
const AI_ROWS: Row[] = [
  { id: 'evaluate', label: 'nr.more.factcheck' as ReaderCopyKey, hint: 'more.factcheckHint', ai: true },
  { id: 'counterpoint', label: 'more.counterpoint', hint: 'more.counterpointHint', ai: true },
  { id: 'quiz', label: 'more.quiz', hint: 'more.quizHint', ai: true },
]
const PASSAGE_ROWS: Row[] = [
  { id: 'listen', label: 'bar.listen', hint: 'nr.more.listenHint' as ReaderCopyKey },
  { id: 'copy', label: 'more.copy', hint: 'more.copyHint' },
  { id: 'share-image', label: 'more.share', hint: 'nr.more.shareHint' as ReaderCopyKey },
  { id: 'define', label: 'more.define', hint: 'more.defineHint' },
  { id: 'show-page', label: 'more.page', hint: 'nr.more.pageHint' as ReaderCopyKey },
]

export interface NrMoreListProps {
  variant: 'drop' | 'sheet'
  bar: RefObject<HTMLDivElement | null>
  barBelow: boolean
  quote: string
  oneWord: boolean
  shareable: boolean
  showPage: boolean
  /** The book is the reader's own PDF: only then is Show page in the list (owner ruling 10 Dec 2026; DESIGN-RULES 11.2). */
  pageRow: boolean
  /** The passage can be read aloud from here (an own PDF's original pages): only then is the row in the list. */
  listen?: boolean
  onRow: (row: NrMoreRowId) => void
  onClose: () => void
  place: (bar: DeskBox & { below: boolean }, dots: DeskBox, frame: DeskBox, width: number, height: number) => { left: number; top: number }
  frame: () => DeskBox
}

export function NrMoreList(props: NrMoreListProps) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement | null>(null)
  const [at, setAt] = useState<{ left: number; top: number; max?: number } | null>(null)
  const sheet = props.variant === 'sheet'
  useLayoutEffect(() => {
    if (sheet) return
    const bar = props.bar.current, list = ref.current
    const dots = bar?.querySelector('[data-testid="nr-selection-more"]')
    if (!bar || !list || !dots) return
    const box = bar.getBoundingClientRect()
    // A phone held sideways is shorter than the list: it takes the height there is and scrolls.
    const frame = props.frame(), room = frame.bottom - frame.top - 32, height = Math.min(list.offsetHeight, room)
    const placed = props.place({ left: box.left, top: box.top, right: box.right, bottom: box.bottom, below: props.barBelow }, dots.getBoundingClientRect(), frame, list.offsetWidth, height)
    // The list is drawn inside the bar (it shares its dismissal): its place is relative to the bar.
    // Too short for the list to clear the bar: it stands as far right as it can, off the bar's words.
    const over = placed.top < box.bottom && placed.top + height > box.top
    setAt({ left: (over ? Math.max(placed.left, frame.right - list.offsetWidth - 8) : placed.left) - box.left, top: placed.top - box.top, max: height < list.offsetHeight ? height : undefined })
  }, [sheet, props.barBelow])
  useLayoutEffect(() => {
    // The card itself takes focus (no ring drawn on a control nobody chose); Tab reaches × and the rows.
    if (sheet) ref.current?.focus({ preventScroll: true })
    else ref.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled])')?.focus({ preventScroll: true })
  }, [sheet])

  const enabled = (row: Row) => row.id === 'define' ? props.oneWord : row.id === 'show-page' ? props.showPage : row.id === 'share-image' ? props.shareable : true
  const hint = (row: Row) => row.id === 'define' && !props.oneWord ? t('nr.more.defineOneWord' as ReaderCopyKey) : t(row.hint)
  const rowButton = (row: Row) => {
    const live = enabled(row)
    return (
      <button key={row.id} type="button" role="menuitem" className={`nr-more-row${live ? '' : ' is-off'}`} data-testid="nr-more-row" data-row={row.id}
        aria-disabled={live ? undefined : 'true'}
        onClick={() => { if (live) props.onRow(row.id) }}>
        <span className="nr-more-ast" {...(row.ai ? { 'data-testid': 'nr-more-ast' } : {})} aria-hidden="true">{row.ai ? '⁂' : ''}</span>
        <span className="nr-more-label" data-testid="nr-more-label">{t(row.label)}</span>
        <span className="nr-more-hint" data-testid="nr-more-hint">{hint(row)}</span>
      </button>
    )
  }
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); props.onClose(); props.bar.current?.querySelector<HTMLElement>('[data-testid="nr-selection-more"]')?.focus(); return }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([aria-disabled])'))
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
  const groups = <>
    <div className="nr-more-group" role="group">{AI_ROWS.map(rowButton)}</div>
    {/* Define is in the list only for one word (owner ruling 11 Dec 2026: "hide Define when unavailable"), Show page only
        for an own PDF (10 Dec 2026, F064). Any other row that does not apply is greyed. */}
    <div className="nr-more-group" role="group">{PASSAGE_ROWS.filter(row => (row.id !== 'show-page' || props.pageRow) && (row.id !== 'define' || props.oneWord) && (row.id !== 'listen' || props.listen)).map(rowButton)}</div>
  </>
  if (!sheet) {
    return (
      <div ref={ref} className={`nr-more is-drop${at ? '' : ' is-measuring'}`} data-testid="nr-more" data-compare="anchored" data-anchor={selectionAnchor()}
        role="menu" aria-label={t('bar.more')} style={{ left: at?.left ?? 0, top: at?.top ?? 0, ...(at?.max ? { maxHeight: at.max, overflowY: 'auto', overscrollBehavior: 'contain' } : {}) }} onKeyDown={onKeyDown}>
        {groups}
      </div>
    )
  }
  const host = props.bar.current?.closest('.lab') ?? document.body
  const quote = props.quote.replace(/\s+/g, ' ').trim()
  return createPortal(
    <>
      <div className="nr-scrim is-sheet is-more" data-testid="nr-scrim" aria-hidden="true" onPointerDown={event => { event.preventDefault(); props.onClose() }} />
      <div ref={ref} className="nr-more is-sheet" data-testid="nr-more" role="dialog" aria-modal="false" aria-label={t('bar.more')} tabIndex={-1} onKeyDown={onKeyDown}
        onPointerDown={event => event.stopPropagation()}>
        <div className="nr-mark-grab" aria-hidden="true" />
        <div className="nr-more-head">
          <span className="nr-more-title" data-testid="nr-more-title">{t('bar.more')}</span>
          <button type="button" className="nr-close" data-testid="nr-close" aria-label={t('sheet.close')} onClick={props.onClose}>×</button>
        </div>
        {/* Two lines, then "…" (F068): the clamp is designed (COMPARE.md § 9, data-audit). */}
        <div className="nr-more-quote" data-testid="nr-more-quote" data-audit="clip-ok">“{quote.replace(/^[“"]+|[”"]+$/g, '')}”</div>
        <div role="menu" aria-label={t('bar.more')}>{groups}</div>
      </div>
    </>,
    host,
  )
}
