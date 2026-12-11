/**
 * The one card of the new reader's AI (DESIGN-RULES.md 5.6, 6.6, 7.5, 11.7–11.10; INTERACTION.md R-101–R-104;
 * measurements.md "Primer (card from the primer line)", "Card: explain", "Card: ask", "Card: define", § 3): a label
 * row ("⁂ primer", "explain"), ×, the body, the ask field. Three placements, one shell:
 *
 * - `page` (spread, Compare, one pane, tablets, phone sideways): fixed over the page, 12px under its passage or over
 *   it when it would pass the page's foot, with the 17px arrow on the edge that faces the passage (placement.ts). The
 *   rest of the page fades to .78 while it is open (M-15; styles.css).
 * - `column` (margin reader): in the notes column, its top 12px above its line, moving with the text as it scrolls.
 * - `sheet` (phone): a bottom card over a scrim; the page and the bar dim under it.
 *
 * The card belongs to its line: when the line leaves the screen (a page turn, M-14) the card closes.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NrPanelFrame } from '../../panels/NrPanelFrame'

/** The cards on a page or panel now open (one, or two while one hands over). */
const OPEN_CARDS = new Set<object>()
import { NrAllowanceBlock, useNrAllowance } from '../states/NrAllowance'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { NrCardKind, NrCardPlacement } from '../seam'
import { NR_ARROW_AHEAD, NR_CARD_GAP, nrNumberPlace, nrPagePlace, type NrRect } from './placement'

export interface NrCardAnchor {
  /** The element the card hangs on: a passage's mark, a word, a link. Read afresh at each placement. */
  element: () => Element | null
  /** Instead of `element`'s boxes: the passage's own first and last line boxes (words over several elements). */
  lines?: () => { first: NrRect; last: NrRect } | null
  /** Told the side the card took, after each placement (a passage marks the word its card's compare anchor names). */
  onPlaced?: (side: 'below' | 'above') => void
  /** The compare anchor id (`data-anchor-id` of the passage, STATE-PAGE.md § 6), when the anchor has one. */
  id?: string
  /** The x the arrow points at: by default the passage's start; a primer or summary card points at its link's centre. */
  pointAt?: () => number | null
  /** A chapter end's summary opens over its link (R-103). */
  prefer?: 'below' | 'above'
  /** In the notes column: how far the card's top stands above the anchor's line (12px; a chapter end's line 13.4px: F060 draws 14.75, F282 12). */
  columnLead?: number
  /** On the phone held sideways, a saved card opened from its margin number: that number, when it is drawn (F027). The
   *  card comes out of the number, beside its passage (nrNumberPlace). Null elsewhere: the card hangs on its passage. */
  fromNumber?: () => Element | null
  /** In the notes column, when the line is not on screen: the card stands at the column's foot instead of closing
   *  (catch me up at a place scrolled past its chapter's head, F182). */
  columnFoot?: boolean
}

export interface NrAiCardProps {
  kind: NrCardKind
  placement: NrCardPlacement
  /** The label as production stores it ("Primer", "Explain"); drawn lower case in small caps. */
  label: string
  /** "⁂" before the label: every AI card except explain (rule 11.7) and the define card, which has no label (11.8). */
  mark?: boolean
  /** No label row at all, only × (define and people cards, rule 11.8). */
  bare?: boolean
  anchor?: NrCardAnchor
  /** The card's width on a page, from the frames (measurements.md § 2). */
  width?: number
  onClose: () => void
  /** A desktop panel's – (catch me up, F187): the card folds to its head. */
  minimise?: boolean
  /** The answer's body. */
  children?: ReactNode
  /** Above the answer: the reader's question, the quoted passage. */
  lead?: ReactNode
  /** The ask field (NrAskField). */
  field?: ReactNode
  /** Anything after the field: a quiet line, the follow-up thread. */
  after?: ReactNode
  busy?: boolean
  /** The reader's account, for the AI allowance above the field (N-35; F281–F286): signed in only. */
  account?: { signedIn: boolean; getToken?: () => Promise<string | null | undefined> } | null
  /** An Ask card before its question: the field stands even with the allowance used up; the allowance shows once
   * the question is asked (F283: the question, then the used-up block, no field). */
  askFirst?: boolean
}

type Place = { left: number; top: number; side?: 'below' | 'above'; arrow?: number }

function lineBoxes(element: Element): { first: NrRect; last: NrRect } | null {
  // An inline anchor (a passage's mark, the primer line's run) gives one box per line; a block gives its contents'.
  let rects = [...element.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0)
  if (rects.length === 1 && getComputedStyle(element).display !== 'inline') {
    const range = document.createRange()
    range.selectNodeContents(element)
    rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0)
  }
  if (!rects.length) {
    const box = element.getBoundingClientRect()
    if (box.width <= 0 && box.height <= 0) return null
    return { first: box, last: box }
  }
  // Rects on one line come in several pieces (one per inline box): the first line is the topmost row, the last the
  // bottommost; each spans its pieces.
  const top = Math.min(...rects.map(r => r.top)), bottom = Math.max(...rects.map(r => r.bottom))
  const row = (y: number, pick: 'top' | 'bottom') => {
    const on = rects.filter(r => Math.abs((pick === 'top' ? r.top : r.bottom) - y) < 4)
    return { left: Math.min(...on.map(r => r.left)), right: Math.max(...on.map(r => r.right)), top: Math.min(...on.map(r => r.top)), bottom: Math.max(...on.map(r => r.bottom)) }
  }
  return { first: row(top, 'top'), last: row(bottom, 'bottom') }
}

export function NrAiCard({ kind, placement, label, mark = true, bare = false, anchor, width = 400, onClose, minimise = false, children, lead, field, after, busy = false, account = null, askFirst = false }: NrAiCardProps) {
  const allowance = useNrAllowance({ signedIn: !!account?.signedIn, getToken: account?.getToken })
  const [folded, setFolded] = useState(false)
  const t = useReaderText()
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [columnHost] = useState<Element | null>(() => placement === 'column' && typeof document !== 'undefined'
    ? document.querySelector('.lab[data-new-reader="1"] .lab-page-wrap[data-nr-surface]') : null)
  const close = useRef(onClose)
  close.current = onClose

  const measure = useCallback(() => {
    const card = ref.current
    if (!card || placement === 'sheet' || placement === 'panel') return
    const target = anchor?.element()
    const lines = anchor?.lines ? anchor.lines() : target && target.isConnected ? lineBoxes(target) : null
    // The line has left the screen (a page turn, a jump): the card goes with it (M-14).
    // The notes column's foot: the card's bottom 38px above the window's (F060, F182: y 862 at 900).
    const columnBottom = window.innerHeight - 38
    if (!lines && placement === 'column' && anchor?.columnFoot) {
      const host = document.querySelector('.lab[data-new-reader="1"] .lab-page-wrap[data-nr-surface] .continuous-reader-paper')
      const right = host ? host.getBoundingClientRect().right : window.innerWidth - 352
      const next = { left: right + 26, top: columnBottom - card.offsetHeight }
      setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 ? current : next)
      return
    }
    if (!lines) { if (target === null || (target && !target.isConnected)) close.current(); return }
    if (placement === 'column') {
      // The notes column starts 30px right of the sheet; the card stands 4px into the room before it (measurements.md
      // "Card in the notes column", F056 x 1114).
      const sheet = target!.closest('.book-scroll-chapter') ?? target!.closest('.continuous-reader-paper')
      const right = sheet ? sheet.getBoundingClientRect().right : lines.first.right
      // Nor does its head rise past the top of the sheet's window while its line is still in view (the line near the
      // top at the smallest type, F089): the surface would cut its label and × (COMPARE.md § 9). It stays there until
      // the line leaves the screen, as it stays at the column's foot.
      const columnTop = columnHost ? columnHost.getBoundingClientRect().top : 0
      const next = { left: right + 26, top: Math.max(columnTop, Math.min(lines.first.top - (anchor?.columnLead ?? 12), columnBottom - card.offsetHeight)) }
      // Its line is the passage's first (the compare anchor: F104, F105, F109).
      anchor?.onPlaced?.('above')
      setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 ? current : next)
      return
    }
    const number = anchor?.fromNumber?.()
    const numberBox = number && number.isConnected ? number.getBoundingClientRect() : null
    if (numberBox && numberBox.width > 0) {
      const next = nrNumberPlace({ first: lines.first, last: lines.last, number: numberBox, foot: window.innerHeight - NR_CARD_GAP, width, height: card.offsetHeight })
      anchor?.onPlaced?.(next.side)
      setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 && current.side === next.side && Math.abs((current.arrow ?? 0) - next.arrow) < .25 ? current : next)
      return
    }
    const blockEl = (target ?? document.elementFromPoint(lines.first.left + 1, lines.first.top + 1))?.closest('[data-testid="nr-text"]') ?? null
    const block = blockEl ? blockEl.getBoundingClientRect() : lines.first
    const linked = anchor?.pointAt?.()
    const pointAt = linked ?? lines.first.left
    // The page's foot is the book's paper less the card's gap: a card may stand over the folio (F268 reaches y 777.75
    // under a text block ending at 750; F103 fits below, F108 and F255 do not and open above).
    // (The book is the pages' painted paper, a sibling of the text: NrSpreadBook.)
    const bookEl = blockEl ? document.querySelector('.lab[data-new-reader="1"] [data-testid="nr-book"]') : null
    const foot = bookEl ? bookEl.getBoundingClientRect().bottom - NR_CARD_GAP : block.bottom
    const next = nrPagePlace({ first: lines.first, last: lines.last, pointAt, block, foot, width, height: card.offsetHeight, prefer: anchor?.prefer, ahead: linked == null ? NR_ARROW_AHEAD : 0 })
    anchor?.onPlaced?.(next.side)
    setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 && current.side === next.side && Math.abs((current.arrow ?? 0) - next.arrow) < .25 ? current : next)
  }, [anchor, placement, width])

  // The page under a card on it or a panel card fades (M-15): a flag on the root, not a :has() over the whole reader,
  // which the browser would re-test on every change to the book's pages (S2 review).
  useLayoutEffect(() => {
    if (placement !== 'page' && placement !== 'panel') return
    OPEN_CARDS.add(close)
    document.documentElement.setAttribute('data-nr-card-open', '')
    return () => { OPEN_CARDS.delete(close); if (!OPEN_CARDS.size) document.documentElement.removeAttribute('data-nr-card-open') }
  }, [placement])

  useLayoutEffect(() => {
    measure()
    const card = ref.current
    if (!card || placement === 'sheet' || placement === 'panel') return
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure())
    observer?.observe(card)
    const onMove = () => measure()
    window.addEventListener('resize', onMove)
    // The margin reader's text scrolls inside its own box: follow it (capture: scroll does not bubble).
    document.addEventListener('scroll', onMove, true)
    return () => { observer?.disconnect(); window.removeEventListener('resize', onMove); document.removeEventListener('scroll', onMove, true) }
  }, [measure, placement])

  // The phone's sheet never covers the passage it answers (read-through 10 Dec 2026, bug 13: "tripod of bones" lay
  // under the Explain sheet). The sheet stops 12px under the passage, its answer scrolling inside it, while it keeps
  // 45% of the window; a passage lower than that is lifted above it with the page, which moves on screen only (the
  // place, the page and the pagination stay as they are) and comes back when the sheet closes.
  useLayoutEffect(() => {
    // A passage's card only: a chapter's Primer, Summary or catch me up answers no passage on the page (F062).
    if (placement !== 'sheet' || !anchor || !['ask', 'explain', 'simplify', 'evaluate', 'counterpoint', 'define'].includes(kind)) return
    const root = document.documentElement
    let lift = 0
    let frame = 0
    const setLift = (next: number) => {
      if (Math.abs(next - lift) < 1) return
      lift = next
      if (next > 0) { root.style.setProperty('--nr-sheet-lift', `${Math.round(next)}px`); root.setAttribute('data-nr-sheet-lift', '') }
      else { root.style.removeProperty('--nr-sheet-lift'); root.removeAttribute('data-nr-sheet-lift') }
    }
    const fit = () => {
      frame = 0
      const card = ref.current
      const target = anchor.element()
      const lines = anchor.lines ? anchor.lines() : target && target.isConnected ? lineBoxes(target) : null
      if (!card || !lines) return
      const height = window.innerHeight
      const bar = document.querySelector('.lab[data-new-reader="1"] [data-testid="nr-header"]')?.getBoundingClientRect().bottom ?? 56
      // Where the passage stands with the page unlifted.
      const top = lines.first.top + lift, bottom = lines.last.bottom + lift
      const previous = card.style.maxHeight
      card.style.maxHeight = ''
      const natural = card.offsetHeight
      card.style.maxHeight = previous
      const least = Math.min(natural, Math.round(height * 0.45))
      const room = height - (bottom + NR_CARD_GAP)
      if (natural <= room) { card.style.maxHeight = ''; setLift(0); return }
      if (room >= least) { card.style.maxHeight = `${Math.floor(room)}px`; setLift(0); return }
      card.style.maxHeight = `${least}px`
      setLift(Math.max(0, Math.min(bottom + NR_CARD_GAP - (height - least), top - bar - 8)))
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(fit) }
    fit()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
    if (ref.current?.firstElementChild) for (const child of ref.current.children) observer?.observe(child)
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener('resize', schedule)
      setLift(0)
    }
  }, [anchor, placement, kind])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      close.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const style = placement === 'sheet' || placement === 'panel' ? undefined : {
    width: placement === 'page' ? width : undefined,
    left: place?.left ?? 0,
    top: place?.top ?? 0,
    visibility: place ? undefined : 'hidden' as const,
    ...(place?.arrow != null ? { '--nr-arrow-x': `${place.arrow}px` } : {}),
  }
  const anchored = (placement === 'page' || placement === 'column') && anchor?.id
  const card = <div
    ref={ref}
    className={`nr-card is-${placement}${folded ? ' is-folded' : ''}`}
    data-testid="nr-card"
    data-kind={kind}
    data-side={place?.side}
    {...(anchored ? { 'data-compare': 'anchored', 'data-anchor': anchor!.id, ...(place?.side === 'below' ? { 'data-anchor-line': 'last' } : {}) } : {})}
    role="dialog"
    aria-label={label}
    aria-busy={busy || undefined}
    style={style}
    onPointerDown={event => event.stopPropagation()}
    onPointerUp={event => event.stopPropagation()}
    onClick={event => event.stopPropagation()}
  >
    {placement === 'page' && place?.side && <i className="nr-card-arrow" aria-hidden="true" />}
    {placement === 'sheet' && <div className="nr-card-grab" aria-hidden="true" />}
    <div className={`nr-card-head${bare ? ' is-bare' : ''}`}>
      {!bare && <span className="nr-card-label" data-testid="nr-card-label">
        {mark && <span className="nr-card-label-mark" data-testid="nr-card-label-mark" aria-hidden="true">⁂</span>}
        {mark && <span className="nr-card-label-space"> </span>}
        {label}
      </span>}
      {minimise && <button type="button" className="nr-card-minimise" data-testid="nr-card-minimise" aria-label={t('rail.minimise')} aria-expanded={!folded} onClick={() => setFolded(value => !value)}>–</button>}
      <button type="button" className="nr-card-close" data-testid="nr-card-close" aria-label={t('card.close')} onClick={() => close.current()}>×</button>
    </div>
    {!folded && <>
      {lead}
      {children}
      {!askFirst && <NrAllowanceBlock allowance={allowance} getToken={account?.getToken} />}
      {/* Used up: no field; the line and the top-ups stand in its place (F285). */}
      {allowance?.state === 'used_up' && !askFirst ? null : field}
      {after}
    </>}
  </div>
  // The notes column belongs to the margin reader's surface: the card is drawn inside it, so the surface's fades at
  // the window's top and foot (core styles.css, the page wrap's mask) fade the card too, as they fade the text.
  if (placement === 'column' && columnHost) return createPortal(card, columnHost)
  // A desktop panel from the t (catch me up on the spread, R-104): S2's frame in S1's one panel shell, joins and all.
  if (placement === 'panel') {
    const windowWidth = typeof window === 'undefined' ? 1440 : window.innerWidth
    return <NrPanelFrame panel={kind} place={{ kind: 'desktop', x: windowWidth - width, width }} scrim={null} from="icons" label={label} onClose={() => close.current()}>
      {card}
    </NrPanelFrame>
  }
  if (placement !== 'sheet') return card
  return <>
    <div className="nr-card-scrim" data-testid="nr-card-scrim" aria-hidden="true" onClick={() => close.current()} />
    {card}
  </>
}
