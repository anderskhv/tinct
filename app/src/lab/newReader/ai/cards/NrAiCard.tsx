import { scrollOrigin, scrollCardTop } from '../../core/nrScrollOrigin'
/**
 * The one card of the new reader's AI (DESIGN-RULES.md 5.6, 6.6, 7.5, 11.7–11.10; INTERACTION.md R-101–R-104;
 * measurements.md "Primer (card from the primer line)", "Card: explain", "Card: ask", "Card: define", § 3): a label
 * row ("⁂ primer", "explain"), ×, the body, the ask field. Three placements, one shell:
 *
 * - `page` (spread, Compare, one pane, tablets, phone sideways): fixed over the page, 12px under its passage or over
 *   it when it would pass the page's foot, with the 17px arrow on the edge that faces the passage (placement.ts). The
 *   rest of the page fades to .78 while it is open (M-15; styles.css).
 * - `column` (margin reader): in the notes column, its top 12px above its line, carried by the text's own scroll.
 * - `sheet` (phone): a bottom card over a scrim; the page and the bar dim under it.
 *
 * Owner rulings 11 Dec 2026 (DESIGN-RULES.md 5.6a, 6.6a, 7.5a):
 * - A card stays where it opened and never moves by itself. On a page it keeps the side it opened on; as its answer or
 *   a follow-up grows it, it grows away from its passage up to the page's edge (never over the top bar) and then
 *   scrolls inside, its ask field always in view at its foot. It never jumps to the other side.
 * - In the notes column the card lies in the text's scroll, so it moves exactly with its passage, and it stays open when
 *   its passage scrolls out of view (a summary is read in full by scrolling the book).
 * - Every card closes on a click outside it (and on Escape). A card is solid from its first frame.
 * - The phone's card is a bottom sheet sized to its answer, up to the top bar; the page under it stays exactly as it
 *   was. It is dismissed by swiping it down; it has no ×.
 *
 * The card on a page belongs to its line: when the line leaves the screen (a page turn, M-14) the card closes.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { NrPanelFrame } from '../../panels/NrPanelFrame'
import { consumeDismissGesture } from '../../../../utils/consumeDismissGesture'

/** The keys that scroll a card's answer when it has the focus. */
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ', 'Home', 'End'])

/** The cards on a page or panel now open (one, or two while one hands over). */
const OPEN_CARDS = new Set<object>()
import { NrAllowanceBlock, useNrAllowance } from '../states/NrAllowance'
import { nrAllowanceUsedUp } from '../states/allowanceModel'
import { useReaderText } from '../../../../i18n/useReaderCopy'
import type { NrCardKind, NrCardPlacement } from '../seam'
import { oppositePlace, slipWidth, onSlip } from './slip'
import { NR_ANSWER_ROOM, NR_ARROW_HALF, NR_CARD_GAP, nrNumberPlace, nrPagePlace, nrPassageTip, nrSlipWidth, type NrRect } from './placement'
import { nrCaretToEnd } from './NrAskField'
import { NrCardQuiet, nrWaitBegin, nrWaitControl } from './nrWaitMark'
import { NrStars } from '../states/NrWait'
import { useSheetFocus } from '../../core/useSheetFocus'
import { nrWritingRoom, useNrKeyboardSheet, watchWritingRoom } from '../../core/nrKeyboardSheet'

/** The room a card on a page is given when it opens, before its answer is in: the side it opens on must hold an answer. */
const PAGE_ROOM = NR_ANSWER_ROOM

/** The room a card in the notes column keeps for its answer when it opens low in the window. */
const COLUMN_ROOM = 300
/** The least a card level with its line gets on a phone held sideways: its head, three lines and its field. */
const SIDEWAYS_ROOM = 170
/** Make room for up to four more margin lines (17px × 1.45). Longer answers keep their own scroll. */
const COLUMN_FIT = 100


/** From a card's top to the middle of its label. */
const HEAD_AT = 17

/** One hairline between the passage and the label: straight, the label being level with the line (Anders, 24 Dec 2026:
 *  "mainly go for straight lines over these s curves"); a bend only where the card had to open higher than its line. */
function ColumnLeader({ line }: { line: number }) {
  const head = HEAD_AT
  if (Math.abs(line - head) < 1.5) return <svg className="nr-card-leader" aria-hidden="true" width="27" height="34"><path d={`M0 ${head + .5} H27`} /></svg>
  const bend = Math.min(5, Math.abs(line - head) / 2) * Math.sign(line - head)
  const d = `M0 ${line} H${13 - Math.abs(bend)} Q13 ${line} 13 ${line - bend} V${head + bend} Q13 ${head} ${13 + Math.abs(bend)} ${head} H27`
  return <svg className="nr-card-leader" aria-hidden="true" width="27" height="34"><path d={d} /></svg>
}

/** A card's height with nothing holding it in (its contents' height): the room it is given is decided from it. Read
 *  from the scrolling body's own overflow, never by lifting the card's max-height for a moment: that put the body's
 *  scroll back to its top on every measure, and a scroll is measured, so a card on a page could not be scrolled to the
 *  end of its answer (Anders, 16 Dec 2026: "you cant really scroll to see the bottom of a card"). */
function naturalHeight(card: HTMLElement): number {
  const body = card.querySelector<HTMLElement>(':scope > .nr-card-body')
  if (card.hasAttribute('data-follow-up')) return card.offsetHeight
  return card.offsetHeight + (body ? Math.max(0, body.scrollHeight - body.clientHeight) : 0)
}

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
  /** On the phone held sideways, a saved card opened from its margin number: that number, when it is drawn (F027). The
   *  card comes out of the number, beside its passage (nrNumberPlace). Null elsewhere: the card hangs on its passage. */
  fromNumber?: () => Element | null
  /** The card takes the place of the selection bar's Ask field that had grown into a card (Anders, 1 Jan 2027, mockup
   *  "Big ask becomes a card": "the answer arrives in the same card"): its left edge, and its top when it stood under
   *  the passage or its foot when it stood over it. On a page only; in the notes column the card goes to its line. */
  from?: () => { left: number; top: number; bottom: number; below: boolean } | null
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
  answerSheet?: boolean
  /** Define's small pop-up under its word in Scroll (the approved mockup, 1 Jan 2027): its own measure of type. */
  pop?: boolean
  /** How many questions the reader has asked in the card: a new one is brought into view in a card that scrolls (the
   *  reader's own send; an answer arriving never scrolls the card). */
  asked?: number
  /** The answer is not complete: no card stands; it is shown, whole, once its answer is in
   *  (Anders, 17 Dec 2026: no words appearing one by one, no jump-in). */
  waiting?: boolean
  /** The card's content is not complete but must stay mounted to load (catch me up's timeline, the quiz's questions).
   *  On a page the card is held back like a `waiting` one; the phone's sheet and the margin reader's card stand at once
   *  with the stars in them, and show it all when it is whole. */
  hold?: boolean
  /** Its own answer is on its way into a card that already stands (the caller draws the stars). */
  loading?: boolean
  /** The card is shown (its wait is over): the selection's bar, kept through the wait, can go. */
  onShown?: () => void
  /** In the notes column: the card's bin beside its – (a kept card is removed; as the PDF reader's margin card). */
  onRemove?: () => void
}

/** A sheet that stood through its wait grows into a longer answer softly (Anders, 28 Dec 2026: "the primer kinda jumps a
 *  bit when it finally loads"): slow at both ends, where the sheet's entrance curve took half the way in one frame. */
const GROW = { duration: 420, easing: 'cubic-bezier(.45, 0, .2, 1)' }
const stillMotion = () => typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-eink') === 'true')

type Place = { left: number; top: number; width?: number; side?: 'below' | 'above'; arrow?: number; max?: number; scroll?: boolean; line?: number; fit?: number; /** It stands where the Ask field's card stood (anchor.from). */ stood?: boolean; thread?: { side: 'left' | 'right'; y: number; reach: number } }

/** The lowest y a card on the page may rise to: under the top bar (or the window's top when the bar is hidden). */
function pageTop(): number {
  const bar = document.querySelector('.lab[data-new-reader="1"] [data-testid="nr-header"]')?.getBoundingClientRect()
  return Math.max(0, bar && bar.bottom > 0 ? bar.bottom : 0) + NR_CARD_GAP / 2
}

/** Targets a click on which is not "outside" an open card: they open or toggle a card themselves (a margin number, a
 *  saved AI passage, the primer line's links, a chapter end's links), are another card or the selection's bar, or are
 *  the margin reader's blank margin (whose own handler closes the card and starts no note). */
const NOT_OUTSIDE = '.nr-card, [data-testid="nr-selection-bar"], .nr-more, [data-testid="nr-margin-number"], [data-testid="nr-margin-note"], .nr-margin-notes,'
  + ' [data-nr-ai], .nr-primer-line, .nr-end-line, .nr-own-whole-line, [data-testid="nr-whole-book-line"], .source-margin-rail, .lab-v2-sheet-layer, [aria-modal="true"]'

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

export function NrAiCard({ answerSheet = false, kind, placement: surface, label, mark = true, bare = false, anchor, width: drawn = 400, onClose, minimise = false, children, lead, field, after, account = null, askFirst = false, asked = 0, waiting = false, hold, loading = false, onShown, onRemove, pop = false }: NrAiCardProps) {
  const centredScroll = surface === 'scroll-page'
  const placement = centredScroll ? 'page' : surface
  // The 3D book's cards (slip.ts); nowhere else, where nothing below changes.
  const slip: boolean = centredScroll || (placement !== 'page' && placement !== 'column') ? false : onSlip()
  const width = slip ? slipWidth(nrSlipWidth(drawn), kind === 'define') : placement === 'page' ? nrSlipWidth(drawn) : drawn
  const allowance = useNrAllowance({ signedIn: !!account?.signedIn, getToken: account?.getToken })
  const [folded, setFolded] = useState(false)
  const t = useReaderText()
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<Place | null>(null)
  const [columnHost] = useState<Element | null>(() => placement === 'column' && typeof document !== 'undefined'
    ? document.querySelector('.lab[data-new-reader="1"] .lab-page-wrap[data-nr-surface]') : null)
  // The notes column's card lies in the text's own scroll (owner ruling 11 Dec 2026: "move exactly with their passage"):
  // the margin reader's scrolling window, inside the surface.
  const [scrollHost] = useState<HTMLElement | null>(() => anchor?.columnFoot ? null : columnHost?.querySelector<HTMLElement>('.continuous-reader') ?? null)
  const close = useRef(onClose)
  close.current = onClose
  // Wait, then rise (owner ruling, Anders, 18 Dec 2026: "not a fan of the load icon at the bottom of cards and then the
  // cards springing up"): on the phone and on a page no card stands until its answer is whole. Until then this is an
  // unseen holder, not a card (no role, no name, nothing drawn): the wait shows on what the reader pressed
  // (nrWaitMark.ts). Once shown, the card is never held back again. In the margin reader too (owner feedback 18 Dec
  // 2026: "don't like the scroll loading horizontal bar in the margin ... the same type of loading on the explain itself
  // as we decided for mobile"): its loading bar is gone, and the card arrives in the notes column once, complete.
  // Since 25 Dec 2026 only on a page (Anders: "for mobile and scroll I don't think we should have the snakes running
  // around (but only in book) but just instantly load the card"): the phone's sheet and the notes column's card stand at once.
  const quick = placement === 'sheet' || placement === 'column' || centredScroll
  const risen = useRef(false)
  const held = (waiting || !!hold) && !risen.current && !quick
  if (!held) risen.current = true
  // What a standing card mounts to load, unseen under the stars until it is whole; once seen it is never hidden again.
  const filled = useRef(false)
  const filling = quick && !!hold && !filled.current
  if (!filling) filled.current = true
  const shownRef = useRef(onShown)
  shownRef.current = onShown
  const waitText = useRef({ preparing: t('nr.ai.preparing'), ready: t('nr.ai.ready') })
  waitText.current = { preparing: t('nr.ai.preparing'), ready: t('nr.ai.ready') }
  const anchorRef = useRef(anchor)
  anchorRef.current = anchor
  // The wait's marks, while the answer is on its way: before the card stands, and in a card that already stands when
  // its own answer is asked for (an Ask card's first question, Try again), which then stays as it is.
  const marking = held || (waiting && !quick)
  const working = marking || filling || loading || waiting
  const markingRef = useRef(marking)
  markingRef.current = marking
  useLayoutEffect(() => {
    if (!marking) return
    const standing = risen.current
    // What was pressed is read now; its marks come a moment later, so an answer that is already there shows none.
    const control = nrWaitControl(kind, () => anchorRef.current?.element() ?? null, standing)
    let end: ((outcome: 'ready' | 'off') => void) | null = null
    const timer = window.setTimeout(() => {
      // A phone word's inline box includes the font's full ascent. Literata leaves
      // about 9px above its ink at 21px. Measure once, keeping room for accents.
      const word = placement === 'sheet' && kind === 'define' ? anchorRef.current?.element() : null
      let trim = 0
      if (word) {
        const font = getComputedStyle(word)
        const ctx = document.createElement('canvas').getContext('2d')
        if (ctx) {
          ctx.font = `${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`
          const ink = ctx.measureText(word.textContent ?? '')
          const spare = ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent
          if (Number.isFinite(spare)) trim = Math.max(0, Math.min(spare - 3, parseFloat(font.fontSize) * .32))
        }
      }
      end = nrWaitBegin({
        control, ...waitText.current,
        // Pressed again before the card stands, the answer is called off; a standing card is closed as ever.
        onAgain: standing ? null : () => close.current(),
        // A word pressed in the text (Define): the stroke follows the word itself.
        // Where the passage's wash lies under the word, the stroke goes round the wash itself: the same top, foot and
        // corners (Anders, 1 Jan 2027: the ring stood taller than the highlight, the word's box being the font's).
        line: kind === 'define' && !standing ? () => {
          const lines = anchorRef.current?.lines?.()
          if (!lines || Math.abs(lines.first.top - lines.last.top) >= 4) return null
          const wash = [...anchorRef.current?.element()?.closest('.lab-hearing-line')?.querySelectorAll<HTMLElement>(':scope > .lab-card-passage-line') ?? []]
            .map(el => ({ el, r: el.getBoundingClientRect() }))
            .find(({ r }) => r.height > 2 && Math.abs(r.bottom - lines.first.bottom) < 6 && r.left < lines.last.right && r.right > lines.first.left)
          if (wash) return { left: wash.r.left, right: wash.r.right, top: wash.r.top, bottom: wash.r.bottom, radius: parseFloat(getComputedStyle(wash.el).borderTopLeftRadius) || 0 }
          return { left: lines.first.left, right: lines.last.right, top: lines.first.top + trim, bottom: lines.last.bottom }
        } : undefined,
      })
    }, 90)
    return () => { window.clearTimeout(timer); end?.(markingRef.current ? 'off' : 'ready') }
  }, [marking, kind, placement])
  // A card on a page keeps the side it first opened on; a card in the notes column keeps its place in the text.
  const opened = useRef<{ side?: 'below' | 'above'; opposite?: boolean;  anchorTop?: number; anchorBottom?: number } | null>(null)
  const placeRef = useRef<Place | null>(null)
  const following = useRef(false)
  placeRef.current = place

  const measure = useCallback(() => {
    const card = ref.current
    if (!card || placement === 'sheet' || placement === 'panel') return
    const target = anchor?.element()
    const lines = anchor?.lines ? anchor.lines() : target && target.isConnected ? lineBoxes(target) : null
    // The line has left the screen (a page turn, a jump): the card goes with it (M-14).
    // The notes column's foot: the card's bottom 38px above the window's (F060, F182: y 862 at 900).
    // Held sideways, a phone has a third of that height and no room to give away.
    const sideways = !!card.closest('[data-nr-layout="sideways"]')
    const columnBottom = window.innerHeight - (sideways ? 12 : 38), gutter = sideways ? 12 : 26
    if (!lines && placement === 'column' && anchor?.columnFoot) {
      const host = document.querySelector('.lab[data-new-reader="1"] .lab-page-wrap[data-nr-surface] .continuous-reader-paper')
      const right = host ? host.getBoundingClientRect().right : window.innerWidth - 352
      // A phone held sideways has a narrower margin than the card's own width (its × stood off the screen, 28 Dec 2026).
      const next = { left: right + gutter, top: columnBottom - card.offsetHeight, ...(sideways ? { width: Math.round(window.innerWidth - gutter * 2 - right), max: columnBottom } : {}) }
      setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 && current.width === next.width ? current : next)
      return
    }
    if (!lines) {
      // In the notes column a card that has its place stays in it while its passage is scrolled out of view (owner
      // ruling 11 Dec 2026: the summary "vanishes on scroll for good"); it is carried by the text's scroll.
      if (placement === 'column' && placeRef.current?.scroll) return
      if (target === null || (target && !target.isConnected)) close.current()
      return
    }
    if (placement === 'column') {
      // Placed once, it is carried by the scroll: nothing to do as the text moves (resize places it again).
      const current = placeRef.current
      if (current?.scroll && opened.current) {
        // The holder was empty while waiting. Now measure the complete answer at its final column
        // width. Lift the card only if the whole answer will fit, keeping its foot and passage fixed.
        // The 3D scroll's card has no such foot: it rises as far as it can before it runs past the window's.
        if (slip && current.max == null && current.fit && current.line != null && !card.classList.contains('is-submitted')) {
          const lift = Math.min(current.fit, Math.ceil(card.getBoundingClientRect().bottom - columnBottom))
          if (lift > 0) setPlace({ ...current, top: current.top - lift, line: current.line + lift, fit: current.fit - lift })
          return
        }
        if (!card.classList.contains('is-submitted') && current.max != null && current.fit && current.line != null && card.classList.contains('nr-card')) {
          const extra = Math.ceil(naturalHeight(card) - current.max)
          if (extra > 0 && extra <= current.fit) {
            setPlace({ ...current, top: current.top - extra, max: current.max + extra, line: current.line + extra, fit: current.fit - extra })
          }
        }
        return
      }
      // The notes column starts 30px right of the sheet; the card stands 4px into the room before it (measurements.md
      // "Card in the notes column", F056 x 1114).
      const sheet = target ? (target.closest('.book-scroll-chapter') ?? target.closest('.continuous-reader-paper')) : null
      const right = sheet ? sheet.getBoundingClientRect().right : lines.first.right
      // Nor does its head rise past the top of the sheet's window while its line is still in view (the line near the
      // top at the smallest type, F089): the surface would cut its label and × (COMPARE.md § 9). Where it opens near
      // the column's foot it opens higher, as far as it is tall then (it then stays there, in the text).
      const columnTop = columnHost ? columnHost.getBoundingClientRect().top : 0
      // Room for an answer: a card opened low in the window opens higher, so an answer has room under its head.
      // Held sideways that room is the whole column: a saved card, whose answer is there, keeps level with its line instead.
      // Low on that short screen it rises just enough to be read (it ran off the foot, 28 Dec 2026).
      const room = Math.min(sideways && anchor?.fromNumber ? SIDEWAYS_ROOM : COLUMN_ROOM, columnBottom - columnTop)
      const left = right + gutter, top = Math.max(columnTop, Math.min((lines.first.top + lines.first.bottom) / 2 - HEAD_AT, columnBottom - Math.max(card.offsetHeight, room)))
      // Full width to 24px from the window's right edge (owner ruling, Anders, 14 Dec 2026).
      const colWidth = sideways ? Math.round(window.innerWidth - gutter - left) : Math.round(Math.max(Math.min(240, window.innerWidth - 12 - left), window.innerWidth - 24 - left)) /* never past the window (an iPad upright) */
      // Its height is what the window had under it when it opened: past that its answer scrolls inside it, its field in
      // view at its foot (owner ruling 11 Dec 2026).
      // On the 3D scroll it is as long as its answer, and read as the text is: by scrolling the sheet.
      const max = slip ? undefined : Math.max(160, columnBottom - top)
      const line = (lines.first.top + lines.first.bottom) / 2 - top
      const fit = slip ? top - columnTop : Math.min(COLUMN_FIT, top - columnTop)
      // Its line is the passage's first (the compare anchor: F104, F105, F109).
      anchor?.onPlaced?.('above')
      opened.current = {}
      if (scrollHost) {
        // From the window's coordinates to the scrolling text's.
        const box = scrollHost.getBoundingClientRect()
        setPlace({ left: left - box.left + scrollHost.scrollLeft, top: top - scrollOrigin(scrollHost) + scrollHost.scrollTop, width: colWidth, scroll: true, max, line, fit })
        return
      }
      const next = { left, top, width: colWidth, line }
      setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 && current.width === next.width ? current : next)
      return
    }
    // A page turned under it (D18, Anders, 17 Dec 2026): a card whose passage is no longer on the book's visible pages goes with it;
    // one whose passage is still there stays anchored. The answer stays in the chat or the history.
    const bookNow = document.querySelector('.lab[data-new-reader="1"] [data-testid="nr-book"]')?.getBoundingClientRect()
    if (bookNow && bookNow.width > 0 && (lines.first.left >= bookNow.right - 1 || lines.last.right <= bookNow.left + 1)) { close.current(); return }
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
    const word = kind === 'define'
    const pointAt = linked ?? (word ? (lines.first.left + lines.first.right) / 2 : lines.first.left)
    // The page's foot is the book's paper less the card's gap: a card may stand over the folio (F268 reaches y 777.75
    // under a text block ending at 750; F103 fits below, F108 and F255 do not and open above).
    // (The book is the pages' painted paper, a sibling of the text: NrSpreadBook.)
    const bookEl = blockEl ? document.querySelector('.lab[data-new-reader="1"] [data-testid="nr-book"]') : null
    const bookBox = bookEl ? bookEl.getBoundingClientRect() : null
    const room = centredScroll ? nrWritingRoom() : null
    const foot = room ? room.bottom - NR_CARD_GAP : Math.min(window.innerHeight - NR_CARD_GAP / 2, bookBox ? bookBox.bottom - NR_CARD_GAP : block.bottom)
    const head = Math.max(pageTop(), room ? room.top + NR_CARD_GAP : bookBox?.top ?? 0)
    // Its height as it would stand: the room it is given is set below.
    const natural = card.classList.contains('is-submitted') && card.closest('[data-nr-layout="spread"]') ? PAGE_ROOM : naturalHeight(card)
    const stood = anchor?.from?.()
    // Under the passage it grows down from the field's top edge; over it, up from the field's foot. Never past the
    // window: then the answer scrolls inside it. Where that leaves no room to read an answer in, the card is placed
    // by the passage as any other (below).
    const stoodRoom = stood ? (stood.below ? window.innerHeight - NR_CARD_GAP / 2 - stood.top : stood.bottom - Math.max(pageTop(), NR_CARD_GAP)) : 0
    if (stood && stoodRoom >= NR_ANSWER_ROOM) {
      const side = stood.below ? 'below' as const : 'above' as const
      const left = Math.max(NR_CARD_GAP, Math.min(stood.left, window.innerWidth - width - NR_CARD_GAP))
      const most = stoodRoom
      const max = most
      const visible = Math.min(max, natural)
      const top = side === 'below' ? Math.min(stood.top, window.innerHeight - NR_CARD_GAP / 2 - visible) : Math.max(pageTop(), stood.bottom - visible)
      const edge = side === 'above' ? lines.first : lines.last
      const arrow = Math.min(width - 3 * NR_ARROW_HALF, Math.max(NR_ARROW_HALF, edge.left + 24 - left - NR_ARROW_HALF))
      opened.current = { ...opened.current, side }
      const next: Place = { left, top, side, arrow, max: natural > max ? max : undefined, stood: true }
      anchor?.onPlaced?.(side)
      setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 && current.side === next.side && Math.abs((current.arrow ?? 0) - (next.arrow ?? 0)) < .25 && current.max === next.max && current.stood ? current : next)
      return
    }
    // On the page opposite: an answer too long for the room by its words, seen as the card first stands.
    if (slip && bookBox && !held && kind !== 'define' && opened.current?.opposite === undefined) {
      const under = foot - lines.last.bottom - NR_CARD_GAP, over = lines.first.top - NR_CARD_GAP - head
      const opposite = natural > Math.max(under, over)
      opened.current = { ...opened.current, opposite, ...(natural > under && natural <= over ? { side: 'above' as const } : {}) }
    }
    // The reader's own next question may outgrow the room by its words: then the page opposite takes it, once.
    if (slip && bookBox && card.querySelector('.nr-card-question, .lab-pcard-you') && opened.current?.opposite === false
      && natural > (opened.current.side === 'above' ? lines.first.top - NR_CARD_GAP - head : foot - lines.last.bottom - NR_CARD_GAP)) opened.current = { ...opened.current, opposite: true }
    if (slip && opened.current?.opposite && bookBox) {
      const next: Place = oppositePlace({ book: bookBox, first: lines.first, last: linked != null ? { right: lines.last.right, bottom: lines.last.bottom } : lines.last, head, foot, width, height: natural })
      anchor?.onPlaced?.('below')
      setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 && current.max === next.max && current.thread?.y === next.thread!.y && current.thread?.reach === next.thread!.reach ? current : next)
      return
    }
    // The side is chosen once, for an answer's room (a card still waiting is measured as tall as a short answer), and
    // kept (owner ruling 11 Dec 2026: a follow-up sent the card over the top bar).
    const first = nrPagePlace({ first: lines.first, last: lines.last, pointAt, block, head, foot, width, height: natural,
      prefer: anchor?.prefer, openedSide: opened.current?.side })
    const { side, top, max } = first
    opened.current = { ...opened.current, side }
    // Aim at the ink adjacent to this edge, even when the selection wraps or the card is clamped.
    const edge = side === 'above' ? lines.first : lines.last
    const { left, arrow } = nrPassageTip(first.left, width, block, edge, linked, window.innerWidth)
    const next: Place = { left, top, side, arrow, max: natural > max ? max : undefined }
    anchor?.onPlaced?.(side)
    setPlace(current => current && Math.abs(current.left - next.left) < .25 && Math.abs(current.top - next.top) < .25 && current.side === next.side && Math.abs((current.arrow ?? 0) - (next.arrow ?? 0)) < .25 && current.max === next.max ? current : next)
  }, [anchor, placement, width, columnHost, scrollHost, centredScroll, slip, held, kind])

  useLayoutEffect(() => centredScroll ? watchWritingRoom(measure) : undefined, [centredScroll, measure])
  useLayoutEffect(() => {
    const card = ref.current
    if (held || placement !== 'panel' || !card) return
    const fit = () => {
      const { top, bottom } = nrWritingRoom()
      card.style.setProperty('--nr-panel-room', `${bottom - top}px`)
    }
    fit()
    const stop = watchWritingRoom(fit)
    return () => { stop(); card.style.removeProperty('--nr-panel-room') }
  }, [placement, held])

  // The page under a card on it or a panel card fades (M-15): a flag on the root, not a :has() over the whole reader,
  // which the browser would re-test on every change to the book's pages (S2 review).
  useLayoutEffect(() => {
    if ((placement !== 'page' && placement !== 'panel') || held) return
    OPEN_CARDS.add(close)
    document.documentElement.setAttribute('data-nr-card-open', '')
    return () => { OPEN_CARDS.delete(close); if (!OPEN_CARDS.size) document.documentElement.removeAttribute('data-nr-card-open') }
  }, [placement, held])

  // The card is shown: placed for its whole answer before its first frame, so it appears once at its final size and
  // place. The phone's sheet is as tall as what it shows, as ever; from the moment a follow-up is sent it keeps the
  // height it had (`hold`), so the answer that comes is added inside it and its body scrolls: nothing that arrives by
  // itself moves the sheet. Only the reader's own drag does.
  const wasHeld = useRef(held)
  const wasWorking = useRef(working)
  /** The sheet's height before the commit being drawn (the observer reports after layout). */
  const stood = useRef(0)
  const reserved = useRef<HTMLElement | null>(null)
  const quietCard = useMemo(() => ({
    hold: () => {
      const card = ref.current
      if (!card) return
      const question = card.querySelector('.nr-card-question:has(+ .nr-wait), .lab-pcard-you:has(+ .nr-wait)')
      if (!question) return
      following.current = true
      // The 3D book's card grows with its thread instead.
      if (card.style.height || card.dataset.slip) return
      // Keep the existing viewport. A one-line Summary needs room for at least
      // the question and one line of reply, just like a newly submitted Ask.
      card.setAttribute('data-follow-up', '')
      card.style.height = `${Math.max(PAGE_ROOM, stood.current || card.offsetHeight)}px`
    },
  }), [placement])
  useEffect(() => {
    const card = ref.current
    if (held || !card) return
    stood.current = card.getBoundingClientRect().height
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { stood.current = card.getBoundingClientRect().height })
    observer?.observe(card)
    // Another window size: the sheet is fitted to what it shows again.
    const again = () => { card.style.height = ''; card.removeAttribute('data-follow-up') }
    window.addEventListener('resize', again)
    return () => { observer?.disconnect(); window.removeEventListener('resize', again) }
  }, [placement, held])
  /** The card's own answer has come into a sheet that already stood (an Ask card's first answer, Try again): the sheet
   *  has that answer's height at once and rises into it by moving alone, once, its field staying where it was and the
   *  answer fading in. Never shorter than it stood. */
  const growing = useRef<Animation[]>([])
  const riseInto = useCallback(() => {
    const card = ref.current
    if (!card || placement !== 'sheet') return
    const kept = !!card.style.height
    // As tall as it stood before the answer was drawn into it.
    const before = kept ? card.getBoundingClientRect().height : stood.current || card.getBoundingClientRect().height
    card.style.height = ''
    const natural = card.getBoundingClientRect().height
    if (kept) card.style.height = `${Math.max(before, natural)}px`
    stood.current = Math.max(before, natural)
    const grown = natural - before
    if (grown < .5 || stillMotion() || !card.animate) return
    card.style.animation = 'none'
    growing.current = [card.animate([{ transform: `translateY(${grown}px)` }, { transform: 'none' }], GROW)]
    const field = card.querySelector('.nr-ask')
    if (field) growing.current.push(field.animate([{ transform: `translateY(${-grown}px)` }, { transform: 'none' }], GROW))
    for (const answer of card.querySelectorAll('.nr-card-answer')) growing.current.push(answer.animate([{ opacity: 0 }, { opacity: 0, offset: .25 }, { opacity: 1 }], { ...GROW, easing: 'linear' }))
  }, [placement])
  useLayoutEffect(() => {
    if (held) return
    const answered = wasWorking.current && !working
    wasWorking.current = working
    if (wasHeld.current) { wasHeld.current = false; measure(); shownRef.current?.(); return }
    if (answered) riseInto()
  })

  useLayoutEffect(() => {
    measure()
    const card = ref.current
    if (!card || placement === 'sheet' || placement === 'panel') return
    // Its contents growing (an answer, a follow-up) give it more room on its side, never another side.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure())
    const body = card.querySelector('.nr-card-body')
    if (body) observer?.observe(body)
    observer?.observe(card)
    // The card's own answer scrolling moves nothing under it: only the page's scroll places it again.
    const onMove = (event: Event) => { if (!(event.target instanceof Node && card.contains(event.target))) measure() }
    // A new window size places the card again, on the side it opened on.
    const onResize = () => { if (placement === 'column') opened.current = null; measure() }
    window.addEventListener('resize', onResize)
    // A page turn moves the text without a scroll event: the card looks again (page cards only).
    const turned = placement === 'page' ? window.setInterval(measure, 250) : 0
    // A page card follows its line (and closes when the line goes, M-14); the margin reader's card is carried by the
    // text's scroll and needs nothing (capture: scroll does not bubble).
    if (placement !== 'column' || !scrollHost) document.addEventListener('scroll', onMove, true)
    return () => { observer?.disconnect(); window.clearInterval(turned); window.removeEventListener('resize', onResize); document.removeEventListener('scroll', onMove, true) }
  }, [measure, placement, scrollHost])

  // The caret in a field that opens to be typed in (Ask), once the card is shown: it is hidden while it finds its place
  // (owner ruling 11 Dec 2026: "field focused immediately, cursor blinking").
  const placed = !!place || placement === 'sheet' || placement === 'panel'
  useLayoutEffect(() => {
    if (!placed) return
    const field = ref.current?.querySelector<HTMLTextAreaElement>('textarea[data-nr-autofocus]')
    if (field && document.activeElement !== field) nrCaretToEnd(field)
  }, [placed])

  // Keep the new question immediately under the heading even while its only
  // reply is the waiting mark. Reserve just enough space BELOW that reply for
  // the scroller to reach the question. Release the old space on the next turn.
  useLayoutEffect(() => {
    const card = ref.current
    if (!card || !following.current) return
    const question = [...card.querySelectorAll<HTMLElement>('.nr-card-question, .lab-pcard-you')].pop()
    if (!question) return
    const reply = question.nextElementSibling as HTMLElement | null
    const scroller = placement === 'sheet' ? card : bodyRef.current
    if (!scroller || !reply) return
    if (reserved.current && reserved.current !== reply) reserved.current.style.minHeight = ''
    const head = card.querySelector('.nr-card-head')
    const field = card.querySelector('.nr-ask')
    const start = (placement === 'sheet' && head ? head.getBoundingClientRect().bottom : scroller.getBoundingClientRect().top) + 8
    if (slip) {
      scroller.scrollTop += question.getBoundingClientRect().top - start
      if (!reply.matches('.nr-ask-stars, .nr-wait')) following.current = false
      return
    }
    const end = Math.min(scroller.getBoundingClientRect().bottom, field?.getBoundingClientRect().top ?? Infinity)
    const q = question.getBoundingClientRect()
    const delta = Math.max(q.top - start, q.bottom + 44 - end)
    // The first Ask can already sit just under the sheet heading. There
    // is nothing to scroll past. Reserving extra reply height in that case
    // pushes the follow-up field below its resting line while we wait.
    if (placement === 'sheet' && !question.previousElementSibling && delta <= 0) {
      following.current = false
      return
    }
    if (reply.matches('.nr-ask-stars, .nr-card-answer, .lab-pcard-answer')) {
      reserved.current = reply
      reply.style.minHeight = `${Math.max(0, end - start - q.height)}px`
    }
    scroller.scrollTop += delta
    if (!reply.matches('.nr-ask-stars')) following.current = false
  })

  // Any click outside the card closes it and consumes the gesture so the first click away never opens a new card
  // (e.g. Define; owner ruling, Anders, 14 Dec 2026). Header controls keep working.
  useEffect(() => {
    // A held card on the phone has no scrim yet: a press elsewhere calls its answer off.
    if (placement !== 'page' && placement !== 'column' && !(held && placement !== 'panel')) return
    const outside = (event: PointerEvent) => {
      if (event.button > 0) return
      const target = event.target instanceof Element ? event.target : null
      if (!target || ref.current?.contains(target) || target.closest(NOT_OUTSIDE)) return
      // The scroll bar of the margin reader's window is not outside the card.
      if (target === scrollHost && event.clientX > scrollHost.getBoundingClientRect().left + scrollHost.clientWidth) return
      if (!target.closest('[data-testid="nr-header"]')) consumeDismissGesture(event, '[data-testid="nr-text"]')
      close.current()
    }
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    return () => window.removeEventListener('pointerdown', outside, true)
  }, [placement, scrollHost, held])

  // Subtle bottom fade inside scrolling cards (no scrollbar; owner ruling, Anders, 14 Dec 2026).
  const bodyRef = useRef<HTMLDivElement>(null)
  const syncOverflow = useCallback(() => {
    const el = bodyRef.current
    if (!el) return
    const more = el.scrollHeight - el.scrollTop - el.clientHeight > 4
    if (more) el.setAttribute('data-overflow-bottom', '1')
    else el.removeAttribute('data-overflow-bottom')
    // Scrolled: the answer's top is cut a gap under the label row, not flush against it (cards.css).
    if (el.scrollTop > 0) el.setAttribute('data-overflow-top', '1')
    else el.removeAttribute('data-overflow-top')
  }, [])
  useLayoutEffect(() => {
    if (placement !== 'page' && placement !== 'column') return
    const el = bodyRef.current
    if (!el) return
    syncOverflow()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(syncOverflow)
    observer?.observe(el)
    el.addEventListener('scroll', syncOverflow, { passive: true })
    return () => { observer?.disconnect(); el.removeEventListener('scroll', syncOverflow) }
  }, [placement, syncOverflow, place, children, after, folded])

  // The phone's sheet rides on the keyboard while its field has the focus (rule 17.5; core/nrKeyboardSheet.ts): the field
  // stays in view above it and the page behind is not laid out again (owner, 19 Dec 2026).
  useNrKeyboardSheet(ref, placement === 'sheet')
  useSheetFocus(ref, placement === 'sheet' && !held)

  // The phone's sheet: sized to its answer up to the top bar, over the page, which stays exactly as it was (owner ruling
  // 11 Dec 2026; it was lifted above the sheet, read-through 10 Dec bug 13). Swiped down, it goes.
  useEffect(() => {
    if (placement !== 'sheet') return
    const card = ref.current
    if (!card) return
    let drag: { y: number; dy: number; at: number; live: boolean } | null = null
    let last: number | null = null
    /** A finger in the sheet scrolls what it is on, and nothing else: the document never. In Safari on an iPhone the
     *  document can scroll (realism/NrPaperBleed.tsx), and a swipe the answer could not take there, at its top or foot or
     *  in an answer too short to scroll, went on to it: Safari's bars folded away and back, the window changed height
     *  and the page and the sheet jumped with it (Anders's recording, 30 Dec 2026: "it goes a bit erratic at the top or
     *  bottom"). Safari does not keep it in with overscroll-behavior alone; a move that nothing in the sheet can take
     *  is cancelled before it scrolls (a scroll already under way is not, and does not chain). */
    const keepInCard = (event: TouchEvent, step: number) => {
      if (!event.cancelable || event.touches.length !== 1 || !step) return
      for (let node = event.target instanceof Element ? event.target : null; node; node = node.parentElement) {
        if (node === card || node instanceof HTMLTextAreaElement || /(auto|scroll)/.test(getComputedStyle(node).overflowY)) {
          // A finger moving down shows what is above: room above is scrollTop; below, what is left under the view.
          const room = step > 0 ? node.scrollTop : node.scrollHeight - node.clientHeight - node.scrollTop
          if (room > .5) return
        }
        if (node === card) break
      }
      event.preventDefault()
    }
    const start = (event: TouchEvent) => {
      for (const animation of growing.current.splice(0)) animation.cancel()
      last = event.touches.length === 1 ? event.touches[0].clientY : null
      if (event.touches.length !== 1) { drag = null; return }
      const target = event.target as Element | null
      // From the top of its scroll, or from its grab and head: otherwise the finger scrolls the answer. A field keeps
      // its own touches.
      if (target?.closest?.('textarea, input')) { drag = null; return }
      const fromHead = !!target?.closest?.('.nr-card-grab, .nr-card-head')
      drag = { y: event.touches[0].clientY, dy: 0, at: performance.now(), live: fromHead || card.scrollTop <= 0 }
    }
    const move = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY
      const step = y == null || last == null ? 0 : y - last
      if (y != null) last = y
      if (!drag?.live) { keepInCard(event, step); return }
      const dy = event.touches[0].clientY - drag.y
      // Up first: the answer scrolls, this is no swipe.
      if (dy < 0 && drag.dy === 0) { drag.live = false; keepInCard(event, step); return }
      if (event.cancelable) event.preventDefault()
      drag.dy = Math.max(0, dy)
      card.style.transition = 'none'
      card.style.transform = drag.dy ? `translateY(${drag.dy}px)` : ''
    }
    const end = () => {
      const held = drag
      drag = null
      if (!held?.live || !held.dy) return
      const fast = held.dy > 24 && held.dy / Math.max(1, performance.now() - held.at) > .5
      if (held.dy > Math.min(120, card.offsetHeight * .25) || fast) {
        card.style.transition = 'transform 180ms ease-in'
        card.style.transform = 'translateY(100%)'
        window.setTimeout(() => close.current(), 170)
        return
      }
      card.style.transition = 'transform 200ms cubic-bezier(.2, .8, .2, 1)'
      card.style.transform = ''
    }
    card.addEventListener('touchstart', start, { passive: true })
    card.addEventListener('touchmove', move, { passive: false })
    card.addEventListener('touchend', end)
    card.addEventListener('touchcancel', end)
    return () => {
      card.removeEventListener('touchstart', start); card.removeEventListener('touchmove', move)
      card.removeEventListener('touchend', end); card.removeEventListener('touchcancel', end)
    }
  }, [placement])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      close.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const style = held ? { position: 'fixed' as const, left: 0, top: 0, width: placement === 'page' ? width : placement === 'column' ? 'var(--nr-notes-card-w)' : '100%', visibility: 'hidden' as const, pointerEvents: 'none' as const }
    : placement === 'sheet' || placement === 'panel' ? undefined : {
    width: placement === 'page' ? width : place?.width,
    left: place?.left ?? 0,
    top: place?.scroll ? scrollCardTop(place.top) : place?.top ?? 0,
    visibility: place ? undefined : 'hidden' as const,
    ...(place?.scroll ? { position: 'absolute' as const } : {}),
    ...(place?.max != null ? { maxHeight: place.max } : {}),
    ...(place?.line != null ? { '--nr-line-y': `${place.line}px` } : {}),
    ...(place?.arrow != null ? { '--nr-arrow-x': `${place.arrow}px` } : {}),
  }
  const scrolls = placement === 'page' || placement === 'column'
  const anchored = scrolls && anchor?.id
  const separateField = placement === 'page' || (placement === 'column' && kind === 'ask' && asked > 0)
  const cardBox = <div
    ref={ref}
    {...(held ? { className: 'nr-card-holder', 'data-testid': 'nr-card-holder', 'aria-hidden': true } : {
      className: `nr-card is-${placement}${kind === 'ask' && asked && (placement === 'page' || placement === 'column') ? ' is-submitted' : ''}${folded ? ' is-folded' : ''}${pop ? ' is-pop' : ''}`,
      'data-testid': 'nr-card', 'data-kind': kind, 'data-answer-sheet': answerSheet ? kind === 'define' ? 'short' : 'tall' : undefined, 'data-side': place?.side, 'data-stood': place?.stood ? '' : undefined, 'data-slip': slip ? '' : undefined, role: 'dialog', 'aria-label': label,
      ...(anchored ? { 'data-compare': 'anchored', 'data-anchor': anchor!.id, ...(place?.side === 'below' ? { 'data-anchor-line': 'last' } : {}) } : {}),
    })}
    style={style}
    onPointerDown={event => event.stopPropagation()}
    onPointerUp={event => event.stopPropagation()}
    onClick={event => event.stopPropagation()}
  >
    {!held && placement === 'column' && place?.line != null && <ColumnLeader line={place.line} />}
    {!held && placement === 'page' && place?.side && <i className="nr-card-arrow" aria-hidden="true" />}
    {!held && place?.thread && <i className="nr-card-thread" aria-hidden="true" style={{ top: place.thread.y, width: place.thread.reach, [place.thread.side]: -place.thread.reach }} />}
    {!held && placement === 'sheet' && <div className="nr-card-grab" data-testid="nr-card-grab" aria-hidden="true" />}
    {held && waiting ? null : <>
    <div className={`nr-card-head${bare ? ' is-bare' : ''}`}>
      {!bare && <span className="nr-card-label" data-testid="nr-card-label">
        {mark && <span className="nr-card-label-mark" data-testid="nr-card-label-mark" aria-hidden="true">⁂</span>}
        {mark && <span className="nr-card-label-space"> </span>}
        {label}
      </span>}
      {minimise && <button type="button" className="nr-card-minimise" data-testid="nr-card-minimise" aria-label={t('rail.minimise')} aria-expanded={!folded} onClick={() => setFolded(value => !value)}>–</button>}
      {/* The phone's sheet has no ×: it is swiped down, or closed by its scrim and Escape (owner ruling 11 Dec 2026). */}
      {/* In the notes column the card is the PDF reader's margin card (owner, 18 Dec 2026): a – that puts it away, a bin. */}
      {placement !== 'sheet' && <button type="button" className="nr-card-close" data-testid="nr-card-close" aria-label={t('card.close')} onClick={() => close.current()}>{placement === 'column' ? '–' : '×'}</button>}
      {(placement === 'column' || centredScroll) && onRemove && <button type="button" className="nr-card-remove" data-testid="nr-card-remove" aria-label={t('nr.sel.remove' as never)} title={t('nr.sel.remove' as never)} onClick={onRemove}>
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 5h11M7.2 5V3.4h3.6V5M5 5l.8 9.6h6.4L13 5" /></svg>
      </button>}
    </div>
    {/* A click in the answer lets the keys scroll it (arrows, Page Up/Down, Space, Home, End), not turn the page under
        it (Anders, 16 Dec 2026: the end of an answer could not be reached). */}
    {!folded && <div ref={bodyRef} className="nr-card-body" tabIndex={scrolls ? -1 : undefined}
      onKeyDown={scrolls ? event => { if (event.target === event.currentTarget && SCROLL_KEYS.has(event.key)) event.stopPropagation() } : undefined}>
      {lead}
      {filling && <div className="nr-wait nr-ask-stars" role="status" aria-label={t('nr.ai.preparing')}><NrStars /></div>}
      {hold === undefined ? children : <div className={filling ? 'nr-card-filling' : 'nr-card-filled'} aria-hidden={filling || undefined}>{children}</div>}
      {!askFirst && <NrAllowanceBlock allowance={allowance} getToken={account?.getToken} />}
      {/* Used up: no field; the line and the top-ups stand in its place (F285). */}
      {separateField || filling || (nrAllowanceUsedUp(allowance) && !askFirst) ? null : field}
      {after}
    </div>}
    {!folded && separateField && (!nrAllowanceUsedUp(allowance) || askFirst) && field}
    </>}
  </div>
  const card = <NrCardQuiet.Provider value={held ? null : quietCard}>{cardBox}</NrCardQuiet.Provider>
  // The notes column belongs to the margin reader's surface: the card is drawn inside it, so the surface's fades at
  // the window's top and foot (core styles.css, the page wrap's mask) fade the card too, as they fade the text. Inside
  // the window's own scroll, so it moves with the text (a card that stands at the column's foot stays in the surface).
  if (placement === 'column' && scrollHost && !anchor?.columnFoot) return createPortal(card, scrollHost)
  if (placement === 'column' && columnHost) return createPortal(card, columnHost)
  // A desktop panel from the t (catch me up on the spread, R-104): S2's frame in S1's one panel shell, joins and all.
  if (placement === 'panel') {
    // Held back, it is no panel yet: nothing hangs from the bar.
    if (held) return card
    const windowWidth = typeof window === 'undefined' ? 1440 : window.innerWidth
    return <NrPanelFrame panel={kind} place={{ kind: 'desktop', x: windowWidth - width, width }} scrim={null} from="icons" label={label} onClose={() => close.current()}>
      {card}
    </NrPanelFrame>
  }
  if (placement !== 'sheet') return card
  return <>
    {!held && <div className="nr-card-scrim" data-testid="nr-card-scrim" aria-hidden="true" onClick={() => {
      const node = ref.current
      if (!node || !node.animate || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.eink === 'true') { close.current(); return }
      const slide = node.animate([{ transform: getComputedStyle(node).transform }, { transform: 'translateY(105%)' }],
        { duration: 175, easing: 'cubic-bezier(.45,0,.8,.42)', fill: 'forwards' })
      slide.onfinish = () => { if (node === ref.current && node.isConnected) close.current() }
    }} />}
    {card}
  </>
}
