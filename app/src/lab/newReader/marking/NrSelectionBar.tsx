/**
 * The new reader's selection bar (slice S3; DESIGN-RULES.md 7.10, 11.1–11.5; INTERACTION.md R-087–R-099; frames
 * F063–F072). A paper card: ⁂ Ask · Explain · Simplify · ··· · the highlighter · the note pencil. A saved highlight's
 * bar shows the five colour dots (the current one ringed) and the word "Remove". On the phone a new selection's bar is
 * that one row too (owner ruling 11 Dec 2026: "the normal pop-up only", not a second row of colours and the pencil);
 * on phones, the palette replaces the actions in place.
 *
 * Where the bar stands is production's rule, unchanged (R-088): deskBarPlace on desktop, the phone bar's rule
 * (LabPhoneBar) on the phone, measured on the painted words. Every action calls the handler production's bar calls.
 */
import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { HighlightColor } from '../../../types'
import { NR_ANSWER_ROOM, NR_ASK_WIDTH, NR_CARD_GAP, nrPagePlace } from '../ai/cards/placement'
import { nrWritingRoom, watchWritingRoom } from '../core/nrKeyboardSheet'
import { deskBarPlace, deskMorePlace, firstAndLastLine, leafAt, type DeskBox } from '../../../components/reader/deskBarPlace'
import { deskBarShortcut, deskBarShortcutLabel, type DeskBarShortcut } from '../../../components/reader/deskBarShortcuts'
import { consumeDismissGesture } from '../../../utils/consumeDismissGesture'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'
import { useReaderSelectionCopy } from '../../../components/reader/useReaderSelectionCopy'
import { NR_COLORS } from './inks'
import { ensureHighlightOverride } from './highlightOverride'
import { holdPaintedSelection, ownPaintedSelection, paintedSelectionWords, readerOwnsSelection, releaseHeldSelection, selectionAnchor } from './nrSelection'
import { NrMoreList, type NrMoreRowId } from './NrMoreList'

export type NrBarVariant = 'desk' | 'phone'

/** The slim Ask field's box on screen: the Ask card a sent question opens takes its place when it had become a card. */
export interface NrSlimAskBox { left: number; top: number; bottom: number; width: number; below: boolean; card: boolean; word: { left: number; top: number } | null }

export interface NrSelectionBarProps {
  variant: NrBarVariant
  /** A saved highlight was clicked: the dots and "Remove" (R-098). */
  saved: boolean
  /** The saved highlight's colour, or the colour the highlighter uses (the last used; the first time soft ochre). */
  color: HighlightColor
  /** The passage is highlighted (a dot is ringed). */
  marked: boolean
  noted: boolean
  /** The selected text: copied, quoted on the phone's More card, and how Define knows it is one word. */
  text: string
  /** Where the press ended, used only when no selected word is painted. */
  fallback: { x: number; y: number }
  /** An own PDF's original pages have no painted words: the passage's line boxes in the window, read as it scrolls. */
  lines?: () => DeskBox[]
  /** An own PDF: read aloud from the passage (a row in More). */
  onListen?: () => void
  /** Desktop: where the pointer let go (production's deskBarPlace takes the bar to that side). */
  cursor?: { x: number; y: number }
  /** Ask; `seed` is the first character typed over the selection (type-to-ask), which goes into the Ask field. */
  onAsk: (seed?: string) => void
  onExplain: () => void
  onSimplify: () => void
  onEvaluate: () => void
  onCounterpoint: () => void
  onQuiz: () => void
  onCopy: () => void
  onShare?: () => void
  onDefine: () => void
  /** Absent where the book has no printed-page data for the passage: the row is greyed (R-092). */
  onShowPage?: () => void
  /** The book is the reader's own PDF. Show page is in More only then; a library book has no such row (owner ruling
   * 10 Dec 2026, F064: an exception to rule 11.2's "greyed, never removed"). */
  ownPdf?: boolean
  /** Desktop, a new selection: the highlighter saves in `color` (R-093). */
  onHighlight: () => void
  /** A dot: a new selection is highlighted in it, a saved one recoloured (R-093, R-099). */
  onSwatch: (color: HighlightColor) => void
  onNote: () => void
  onRemove: () => void
  /** The phone bar closes itself on an outside press and Escape (production's LabPhoneBar does the same). */
  onDismiss?: () => void
  /** Type-to-ask's slim field (owner ruling, Anders, 16 Dec 2026: "it shouldn't sort of quote the full paragraph. It
   * should just open a slim text field where the pop-up was"). Typing over the selection replaces the bar, in place, by
   * the Ask field alone: `start` takes the typed letter into the field's draft, `field` draws it (NrAskField; its send
   * opens the Ask card with the question asked). The Ask button still opens the full Ask card (`onAsk`). */
  slimAsk?: {
    start: (seed: string) => void
    /** `box`: where the field stands as it is sent, and whether it had grown into the card (below). */
    field: (box: () => NrSlimAskBox | null) => ReactNode
    /** The Ask card's width here: the field takes it once it is a card (Anders, 1 Jan 2027, mockup "Big ask becomes a
     *  card": a question past one line turns the slim field into an Ask card in place, the same field, caret kept). */
    cardWidth?: () => number
  }
  /** Typing over the selection starts a question (the shared reader's type-to-ask): Ask opens with what was typed in its
   * field (owner ruling 11 Dec 2026, as production). */
  typeToAsk?: boolean
  /** Container props owned by SelectionPopup (keyboard trap, dismissal guards). */
  containerProps?: Record<string, unknown>
}

/** Define applies to one word only (R-092). */
export function isOneWord(text: string): boolean {
  return text.trim().split(/\s+/).filter(Boolean).length === 1
}

function Icon({ name }: { name: 'highlight' | 'note' }) {
  return name === 'note'
    ? <svg viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path d="M11.6 3.4l2.9 2.9-7.6 7.6-3.6.8.8-3.6z" /><path d="M10.1 4.9l2.9 2.9" /></svg>
    : <svg viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path d="M11.8 2.9l3.2 3.2-6.4 6.4-3.2-3.2z" /><path d="M5.4 9.3l-1.5 4.7 4.7-1.5" /></svg>
}

const boxOf = (rect: DOMRect | DeskBox): DeskBox => ({ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom })

/** The window's part below the top bar, where the desktop bar may stand (production: below `.lab-header`). A bar that has
 * slid out of the window (a phone held sideways) keeps no room: words at the top of the window had no menu. */
function deskFrame(): DeskBox {
  const header = document.querySelector('[data-testid="nr-header"]')?.getBoundingClientRect()
  return { left: 0, right: window.innerWidth, top: header ? Math.max(8, header.bottom) : 60, bottom: window.innerHeight }
}

export const NrSelectionBar = forwardRef<HTMLDivElement, NrSelectionBarProps>(function NrSelectionBar(props, forwarded) {
  const { variant, color, marked, fallback } = props
  const phone = variant === 'phone'
  // A selection is on the page: production's highlight rules are in place by now (highlightOverride.ts).
  useEffect(() => { ensureHighlightOverride() }, [])
  // A saved highlight's bar stays that bar through a recolour; a fresh selection highlighted from its bar keeps its
  // own (production's SelectionPopup openedOnMark, LabPhoneBar paletteOpen).
  const openedOn = useRef<{ key: string; saved: boolean } | null>(null)
  const openKey = `${fallback.x}:${fallback.y}:${props.text}`
  if (openedOn.current?.key !== openKey) openedOn.current = { key: openKey, saved: props.saved }
  const saved = openedOn.current.saved
  const t = useReaderText()
  const ref = useRef<HTMLDivElement | null>(null)
  // One ref callback for the bar's life: a new one on every render would detach the bar while More measures it.
  const forwardedRef = useRef(forwarded)
  forwardedRef.current = forwarded
  const setRef = useCallback((node: HTMLDivElement | null) => {
    ref.current = node
    const target = forwardedRef.current
    if (typeof target === 'function') target(node)
    else if (target) target.current = node
  }, [])
  const [place, setPlace] = useState<{ left: number; top: number; below: boolean } | null>(null)
  const [phoneRow, setPhoneRow] = useState<{ key: string; palette: boolean } | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [askOpen, setAskOpen] = useState(false)
  const [tip, setTip] = useState<{ text: string; x: number } | null>(null)
  if (phone) {
    // The phone copies the selection for the system's own Copy (LabPhoneBar does the same).
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useReaderSelectionCopy(props.text)
  }
  // The passage stays the document's selection while the bar is up (nrSelection.ts); on a touch screen the document
  // keeps none, as in production, so iOS has no selection to draw in its blue (owner, 18 Dec 2026).
  useLayoutEffect(() => {
    if (readerOwnsSelection()) return ownPaintedSelection(paintedSelectionWords())
    const held = holdPaintedSelection(paintedSelectionWords())
    return () => releaseHeldSelection(held)
  }, [props.text, fallback.x, fallback.y])

  // ── Where the bar stands: production's rules (R-088) ──────────────────────────────────────────────────────────
  const linesRef = useRef(props.lines)
  linesRef.current = props.lines
  const cursorSide = useRef<{ key: string; end: boolean; dx: number } | null>(null)
  useLayoutEffect(() => {
    const at = () => {
      const el = ref.current
      if (!el) return
      const words = paintedSelectionWords()
      const slim = slimFrom.current
      if (askOpen && slim) {
        // The slim field stands exactly where the bar stood: kept beside the passage's first word as the text scrolls,
        // its edge that faces the passage held still as it grows with a longer question.
        const word = words[0]?.getBoundingClientRect()
        const dx = word ? word.left - slim.word.left : 0, dy = word ? word.top - slim.word.top : 0
        const height = el.offsetHeight
        const top = (slim.below ? slim.top : slim.top + slim.height - height) + dy
        const room = el.closest('[data-margin-room="tablet-portrait"]') ? nrWritingRoom() : null
        // Past one line the field is a card (it stays one): as wide as the Ask card, kept inside the window.
        const field = el.querySelector<HTMLTextAreaElement>('textarea')
        const isCard = cardRef.current || (!!field && field.offsetHeight > slim.height + 6)
        if (isCard && !cardRef.current) { cardRef.current = true; setAskCard(true) }
        const width = isCard ? Math.min(props.slimAsk?.cardWidth?.() ?? slim.width, window.innerWidth - 24) : slim.width
        const left = isCard ? Math.max(12, Math.min(slim.left + dx, window.innerWidth - width - 12)) : slim.left + dx
        if (isCard) {
          // The point stands on the passage's line that faces the card: its first word there.
          const line = slim.below ? words.filter(item => Math.abs(item.getBoundingClientRect().bottom - words[words.length - 1].getBoundingClientRect().bottom) < 6)[0] : words[0]
          const at = line ? line.getBoundingClientRect().left + 24 - left : 40
          el.style.setProperty('--nr-arrow-x', `${Math.round(Math.max(18, Math.min(width - 30, at)))}px`)
        }
        setPlace({ left, top: room ? Math.max(room.top + 12, Math.min(top, room.bottom - height - 12)) : top, below: slim.below })
        return
      }
      if (phone) {
        // LabPhoneBar: 12px below the selection's last line, above its first line when there is no room; across the
        // screen 12px from each edge (rule 7.10).
        const boxes = (words.length ? words.flatMap(node => Array.from(node.getClientRects(), boxOf)) : linesRef.current?.() ?? [])
          .filter(box => box.right > box.left && box.bottom > box.top && box.bottom > 0 && box.top < window.innerHeight)
        const header = document.querySelector('[data-testid="nr-header"]')?.getBoundingClientRect().bottom ?? 60
        const height = el.offsetHeight || 100
        const top = boxes.length ? Math.min(...boxes.map(box => box.top)) : fallback.y
        const bottom = boxes.length ? Math.max(...boxes.map(box => box.bottom)) : fallback.y
        const low = window.innerHeight - 16
        const below = bottom + 12 + height <= low || top - 12 - height < header + 8
        setPlace({ top: Math.round(below ? Math.min(low - height, bottom + 12) : Math.max(header + 8, top - 12 - height)), left: 12, below })
        return
      }
      const bounds = deskFrame()
      const leafOf = (node: Element) => node.closest('.lab-book-col')
      const leaves = Array.from(new Set(words.map(leafOf)))
      const leaf = leaves.length > 1 && leaves.every(Boolean)
        ? leaves[leafAt(leaves.map(item => boxOf(item!.getBoundingClientRect())), props.cursor?.x)] : null
      const nodes = leaf ? words.filter(node => leafOf(node) === leaf) : words
      const host = nodes[0]?.closest('.continuous-reader')?.getBoundingClientRect()
      if (host) { bounds.top = Math.max(bounds.top, host.top); bounds.bottom = Math.min(bounds.bottom, host.bottom) }
      const boxes = (nodes.length ? nodes.flatMap(node => Array.from(node.getClientRects(), boxOf)) : linesRef.current?.() ?? [])
        .filter(box => box.right > box.left && box.bottom > box.top && box.bottom > bounds.top && box.top < bounds.bottom)
      if ((words.length || linesRef.current) && !boxes.length) { setPlace(null); return }
      const point = { left: fallback.x, right: fallback.x, top: fallback.y, bottom: fallback.y }
      const lines = firstAndLastLine(boxes) ?? { first: point, last: point }
      const mid = (box: DeskBox) => (box.top + box.bottom) / 2
      const pointer = props.cursor
      if (!pointer) cursorSide.current = null
      else if (boxes.length && cursorSide.current?.key !== `${pointer.x},${pointer.y}`) {
        const end = lines.last.top > lines.first.top && Math.abs(pointer.y - mid(lines.last)) < Math.abs(pointer.y - mid(lines.first))
        cursorSide.current = { key: `${pointer.x},${pointer.y}`, end, dx: pointer.x - (end ? lines.last : lines.first).left }
      }
      const side = cursorSide.current
      const cursor = side && boxes.length ? { x: (side.end ? lines.last : lines.first).left + side.dx, y: mid(side.end ? lines.last : lines.first) } : null
      // On a single leaf, keep the same passage-facing edge from selection through Enter.
      const block = nodes[0]?.closest('[data-nr-layout="spread"] [data-testid="nr-text"]')?.getBoundingClientRect()
      const paper = block && document.querySelector('[data-testid="nr-book"]')?.getBoundingClientRect()
      if (block && paper && leaves.length === 1 && el.offsetWidth <= block.width + 16) {
        const card = nrPagePlace({ ...lines, block, pointAt: lines.first.left, head: Math.max(bounds.top + NR_CARD_GAP / 2, paper.top), foot: Math.min(window.innerHeight - NR_CARD_GAP / 2, paper.bottom - NR_CARD_GAP),
          width: NR_ASK_WIDTH, height: NR_ANSWER_ROOM })
        const below = card.side === 'below'
        const top = below ? lines.last.bottom + NR_CARD_GAP : lines.first.top - NR_CARD_GAP - el.offsetHeight
        if (top >= bounds.top && top + el.offsetHeight <= bounds.bottom) {
          setPlace({ left: Math.min(card.left, block.right + 8 - el.offsetWidth), top, below })
          return
        }
      }
      const placed = deskBarPlace(lines.first, lines.last, bounds, el.offsetWidth, el.offsetHeight, cursor)
      setPlace({ left: placed.left, top: placed.top, below: placed.below })
    }
    let frame = 0
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; at() }) }
    at()
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)
    // The slim field grows with a longer question: its edge facing the passage stays put.
    const grows = askOpen && slimFrom.current && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => at()) : null
    if (grows && ref.current) grows.observe(ref.current)
    const unwatch = askOpen ? watchWritingRoom(schedule) : null
    return () => { unwatch?.(); cancelAnimationFrame(frame); grows?.disconnect(); window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true) }
  }, [phone, saved, marked, askOpen, fallback.x, fallback.y, props.cursor?.x, props.cursor?.y])

  // A new state (saved, coloured) closes More and the tooltip.
  useLayoutEffect(() => { setMoreOpen(false); setTip(null) }, [saved, marked])

  // ── The phone bar closes on an outside press and Escape (production's LabPhoneBar) ──────────────────────────────
  const dismissRef = useRef(props.onDismiss)
  dismissRef.current = props.onDismiss
  useEffect(() => {
    if (!phone) return
    const outside = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (target && (ref.current?.contains(target) || target.closest?.('[data-testid="nr-more"], [data-testid="nr-scrim"]'))) return
      if (target?.closest?.('.lab-v2-sheet-layer, [aria-modal="true"]')) { dismissRef.current?.(); return }
      consumeDismissGesture(event)
      dismissRef.current?.()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault(); event.stopImmediatePropagation()
      if (moreOpenRef.current) { setMoreOpen(false); return }
      dismissRef.current?.()
    }
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    window.addEventListener('keydown', onKey, true)
    return () => { window.removeEventListener('pointerdown', outside, true); window.removeEventListener('keydown', onKey, true) }
  }, [phone])
  const moreOpenRef = useRef(moreOpen)
  moreOpenRef.current = moreOpen

  // ── The desktop bar's keys (production's deskBarShortcuts): the same handlers as its buttons ───────────────────
  const shortcutRef = useRef<(action: DeskBarShortcut) => boolean>(() => false)
  shortcutRef.current = action => {
    if (action === 'note') { props.onNote(); return true }
    if (action === 'highlight') { if (saved || marked) return false; props.onHighlight(); return true }
    if (action === 'explain') props.onExplain()
    else openAsk()
    return true
  }
  const typeToAsk = !phone && !!props.typeToAsk
  useEffect(() => {
    if (phone || askOpen || moreOpen || !place) return
    const available = (target: EventTarget | null) => {
      const element = target instanceof Element ? target : null
      if (element?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]')) return false
      if (element?.closest('[role="dialog"],dialog') && !ref.current?.contains(element)) return false
      return true
    }
    const type = (event: KeyboardEvent) => {
      const shortcut = deskBarShortcut(event, typeToAsk)
      if (shortcut && available(event.target) && shortcutRef.current(shortcut)) { event.preventDefault(); event.stopPropagation(); return }
      if (!typeToAsk) return
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey
        || Array.from(event.key).length !== 1 || !event.key.trim() || !available(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      seedRef.current = event.key
      openAsk(event.key)
    }
    // IME keydowns are Process/229; only the committed composition is text (production's SelectionDeskBar).
    const compose = (event: CompositionEvent) => {
      if (!typeToAsk || !event.data || !available(event.target)) return
      event.preventDefault()
      event.stopPropagation()
      seedRef.current = event.data
      openAsk(event.data)
    }
    window.addEventListener('keydown', type, true)
    window.addEventListener('compositionend', compose, true)
    return () => { window.removeEventListener('keydown', type, true); window.removeEventListener('compositionend', compose, true) }
  }, [phone, typeToAsk, askOpen, moreOpen, place])
  const seedRef = useRef('')
  // Where the bar stood when typing began (the slim field takes that box) and the passage's first word then.
  const slimFrom = useRef<{ left: number; top: number; width: number; height: number; below: boolean; word: DOMRect } | null>(null)
  // The field has grown into the card. A ref too: the placement reads it between renders.
  const [askCard, setAskCard] = useState(false)
  const cardRef = useRef(false)
  const slimBox = useCallback((): NrSlimAskBox | null => {
    const el = ref.current
    if (!el || !slimFrom.current) return null
    const box = el.getBoundingClientRect(), word = paintedSelectionWords()[0]?.getBoundingClientRect()
    return { left: box.left, top: box.top, bottom: box.bottom, width: box.width, below: slimFrom.current.below, card: cardRef.current, word: word ? { left: word.left, top: word.top } : null }
  }, [])

  function openAsk(seed?: string) {
    // The Ask button, and a bar without the slim field (the phone, no AI): the full Ask card, as before.
    const el = ref.current
    const word = paintedSelectionWords()[0]?.getBoundingClientRect()
    if (phone || !seed || !props.slimAsk || !el || !place || !word) { props.onAsk(seed); return }
    slimFrom.current = { left: place.left, top: place.top, width: el.offsetWidth, height: el.offsetHeight, below: place.below, word }
    props.slimAsk.start(seed)
    setMoreOpen(false)
    setTip(null)
    setAskOpen(true)
  }
  const closeAsk = useCallback(() => {
    slimFrom.current = null
    seedRef.current = ''
    cardRef.current = false
    setAskCard(false)
    setAskOpen(false)
    // Back to the selection: the bar takes the keys again (its own type-to-ask among them).
    requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }))
  }, [])
  // Escape, or a press outside while the field is empty, closes the slim field and returns to the selection and its
  // bar. A press outside with a question typed closes the bar and the selection, as any outside press does.
  useEffect(() => {
    if (!askOpen) return
    const empty = () => !ref.current?.querySelector<HTMLTextAreaElement>('textarea')?.value.trim()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault(); event.stopImmediatePropagation()
      closeAsk()
    }
    const outside = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (target && ref.current?.contains(target)) return
      consumeDismissGesture(event)
      if (empty()) closeAsk()
      else dismissRef.current?.()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', outside, true) }
  }, [askOpen, closeAsk])

  const keyHint = (action: DeskBarShortcut, label: string) => {
    if (phone) return {}
    const key = deskBarShortcutLabel(action, typeToAsk)
    return { title: t('bar.keyHint', { label, key: key.hint }), 'aria-keyshortcuts': key.aria }
  }
  const showTip = (text: string) => (event: React.PointerEvent<HTMLElement> | React.FocusEvent<HTMLElement>) => {
    if (phone) return
    const bar = ref.current?.getBoundingClientRect()
    const own = event.currentTarget.getBoundingClientRect()
    if (bar) setTip({ text, x: own.left + own.width / 2 - bar.left })
  }
  const hideTip = () => setTip(null)
  const colorName = (key: HighlightColor) => t(key === 'gold' ? 'nr.color.gold' as ReaderCopyKey : `color.${key}` as ReaderCopyKey)
  const noteLabel = t(props.noted ? 'bar.editNote' : 'bar.addNote')
  const highlightLabel = t('bar.highlightIn', { color: colorName(color) })
  const keep = (event: React.PointerEvent | React.MouseEvent) => { if (!(event.target instanceof Element) || !event.target.closest('input,textarea')) event.preventDefault() }

  const sep = <span className="nr-sel-sep" aria-hidden="true" />
  const ask = <>
    <span className="nr-sel-ast" data-testid="nr-selection-mark" aria-hidden="true">⁂</span>
    <button type="button" className="nr-sel-button is-ask" data-testid="nr-selection-ask" {...keyHint('ask', t('bar.ask'))} onClick={() => openAsk()}>{t('bar.ask')}</button>
  </>
  const actions = <>
    {ask}
    <button type="button" className="nr-sel-button" data-testid="nr-selection-explain" {...keyHint('explain', t('bar.explain'))} onClick={props.onExplain}>{t('bar.explain')}</button>
    <button type="button" className="nr-sel-button" data-testid="nr-selection-simplify" onClick={props.onSimplify}>{t('bar.simplify')}</button>
    <button type="button" className={`nr-sel-button is-more${moreOpen ? ' is-on' : ''}`} data-testid="nr-selection-more" aria-label={t('bar.more')}
      aria-haspopup={phone ? 'dialog' : 'menu'} aria-expanded={moreOpen} onClick={() => { setTip(null); setMoreOpen(open => !open) }}>
      <span className="nr-sel-dots" aria-hidden="true">···</span>
    </button>
  </>
  const dots = NR_COLORS.map(key => (
    <button key={key} type="button" className={`nr-sel-swatch is-${key}`} data-testid={`nr-selection-color-${key}`} aria-label={colorName(key)}
      aria-pressed={marked && key === color} onClick={() => props.onSwatch(key)}
      onPointerEnter={showTip(colorName(key))} onPointerLeave={hideTip} onFocus={showTip(colorName(key))} onBlur={hideTip} />
  ))
  const note = (
    <button type="button" className="nr-sel-button is-icon" data-testid="nr-selection-note" aria-label={noteLabel} {...keyHint('note', noteLabel)} onClick={props.onNote}>
      <Icon name="note" />
    </button>
  )
  const remove = (
    <button type="button" className="nr-sel-button is-remove" data-testid="nr-selection-remove" aria-label={t('nr.sel.remove' as ReaderCopyKey)} onClick={props.onRemove}
      onPointerEnter={showTip(t('bar.removeHighlight'))} onPointerLeave={hideTip} onFocus={showTip(t('bar.removeHighlight'))} onBlur={hideTip}>
      {/* A bin, not the word (owner feedback 18 Dec 2026: "remove should just be a trash icon"); its name stays "Remove". */}
      <svg className="nr-sel-icon" viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 5h11M7.2 5V3.4h3.6V5M5 5l.8 9.6h6.4L13 5" /></svg>
    </button>
  )
  const highlighter = (
    <button type="button" className="nr-sel-button is-icon is-highlighter" data-testid="nr-selection-highlight" aria-label={highlightLabel} {...keyHint('highlight', highlightLabel)} onClick={props.onHighlight}>
      <Icon name="highlight" /><span className={`nr-sel-hl-dot is-${color}`} aria-hidden="true" />
    </button>
  )
  const showDots = saved || marked
  // A saved note can match a fresh text selection. Keep the actions at
  // hand in that case, with colour and removal available on the other face.
  const palette = showDots && (phoneRow?.key === openKey ? phoneRow.palette : !props.noted)
  const body = phone
    ? <div className="nr-sel-row">
      {palette ? <>
        <button type="button" className="nr-sel-button" data-testid="nr-selection-actions"
          aria-label={t('bar.more')} onClick={() => setPhoneRow({ key: openKey, palette: false })}>⁂</button>
        {dots}{note}{saved && remove}
      </> : <>
        {actions}{sep}
        {showDots ? <button type="button" className="nr-sel-button is-icon is-highlighter"
          data-testid="nr-selection-palette" aria-label={highlightLabel} onClick={() => setPhoneRow({ key: openKey, palette: true })}>
          <Icon name="highlight" /><span className={`nr-sel-hl-dot is-${color}`} aria-hidden="true" />
        </button> : highlighter}
        {note}
      </>}
    </div>
    : <>
      {actions}
      {sep}
      {showDots ? <>{dots}{sep}</> : highlighter}
      {note}
      {saved && remove}
    </>

  const more = moreOpen && (
    <NrMoreList
      variant={phone ? 'sheet' : 'drop'}
      bar={ref}
      barBelow={place?.below ?? false}
      quote={props.text}
      oneWord={isOneWord(props.text)}
      onClose={() => setMoreOpen(false)}
      onRow={(row: NrMoreRowId) => {
        setMoreOpen(false)
        if (row === 'evaluate') props.onEvaluate()
        else if (row === 'counterpoint') props.onCounterpoint()
        else if (row === 'quiz') props.onQuiz()
        else if (row === 'copy') props.onCopy()
        else if (row === 'share-image') props.onShare?.()
        else if (row === 'define') props.onDefine()
        else if (row === 'show-page') props.onShowPage?.()
        else if (row === 'listen') props.onListen?.()
      }}
      shareable={!!props.onShare}
      showPage={!!props.onShowPage}
      pageRow={!!props.ownPdf}
      listen={!!props.onListen}
      place={deskMorePlace}
      frame={deskFrame}
    />
  )

  return (
    <div
      {...props.containerProps}
      ref={setRef}
      className={`nr-selection-bar is-${variant}${place?.below ? ' is-below' : ''}${saved ? ' is-saved' : ''}${askOpen ? ' is-asking' : ''}${askOpen && askCard ? ' is-card' : ''}${moreOpen ? ' is-more-open' : ''}`}
      data-slim-ask={askOpen ? '' : undefined}
      data-testid="nr-selection-bar"
      // Anchored to the selection (COMPARE.md § 5, difference 3), except while the phone's More card stands in its
      // place and the bar is hidden under the scrim.
      data-compare={phone && moreOpen ? undefined : 'anchored'}
      data-anchor={phone && moreOpen ? undefined : selectionAnchor()}
      data-bar-state={saved ? 'existing' : marked ? 'colors' : 'menu'}
      role="toolbar"
      aria-label={askOpen ? t('bar.askLabel') : t('bar.selection')}
      style={{ top: place?.top ?? -999, left: place?.left ?? 16, visibility: place ? undefined : 'hidden', ...(askOpen && slimFrom.current ? { width: askCard ? Math.min(props.slimAsk?.cardWidth?.() ?? slimFrom.current.width, window.innerWidth - 24) : slimFrom.current.width } : {}) }}
      onPointerDown={keep}
      onMouseDown={keep}
    >
      {askOpen && props.slimAsk ? <>
        {/* The card's own parts stand by from the start, shown once the field is a card: nothing is mounted at the
            switch, so no keystroke is lost and the caret stays where it was. */}
        <i className="nr-sel-ask-arrow" aria-hidden="true" />
        <div className="nr-sel-ask" data-testid="nr-slim-ask" data-card={askCard ? '' : undefined}>{props.slimAsk.field(slimBox)}</div>
        <span className="nr-sel-ask-label" data-testid="nr-big-ask-label" aria-hidden={!askCard}>{t('bar.ask')}</span>
        <button type="button" className="nr-sel-ask-x" data-testid="nr-big-ask-close" aria-label={t('card.close')} title={t('card.close')} tabIndex={askCard ? 0 : -1}
          onClick={() => dismissRef.current?.()}>×</button>
      </> : body}
      {tip && <span className="nr-tooltip" data-testid="nr-tooltip" role="tooltip" style={{ left: tip.x }}>{tip.text}</span>}
      {more}
    </div>
  )
})

/** The seed character of a type-to-ask (read once by the field). */
export type { NrMoreRowId }
