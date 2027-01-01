import { scrollOrigin, scrollCardTop } from '../core/nrScrollOrigin'
/**
 * Your note's card on the spread (DESIGN-RULES.md 5.6, 11.6; INTERACTION.md R-106, R-107, R-111, R-113; NEW-BEHAVIOUR
 * N-28; frames F077, F078, F083, F084). It opens out of its number, under the passage's last line, or above its first
 * line when it would otherwise pass the page's foot; the text never moves. One card in every layout (owner ruling
 * 10 Dec 2026, F079 and F081): its head is the label "Note" (sentence case, no number) and a × that closes it back into
 * its number; its foot holds B, I, list, delete (production's bin) and "⁂ ask". The note is production's note field
 * (notes/noteEditor.ts, Markdown), saved as the reader types. A long note does not scroll inside the card (Anders,
 * 1 Jan 2027, S1 and the approved mockup "Long note opens as a page"): past the card's height it fades at the foot, and
 * an open-as-page control appears beside ×. That control, and "⁂ Ask" on a long note, open NrNotePage.tsx.
 *
 * Where (measurements.md § 2 "Card: your note, spread"): 400px wide, its right edge 8px past the text column's right
 * edge, 12px from the passage; the 17px arrow points at the passage.
 */
import { noteMarkX } from './notePoint'
import { nrSlipWidth } from '../ai/cards/placement'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { createNoteEditor, type NoteEditorHandle, type NoteEditorState } from '../../notes/noteEditor'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'
import { consumeDismissGesture } from '../../../utils/consumeDismissGesture'
import { startNoteDrag, type NoteDropLine } from './noteDrag'
import { nrWritingRoom, useNrKeyboardSheet, watchWritingRoom } from '../core/nrKeyboardSheet'
import { nrNotePageFrom } from './NrNotePage'

export interface NrNoteCardProps {
  /** Where it opens: under its passage on the spread; in the notes column of the margin reader (full width to right
   * edge, portaled in .continuous-reader so it scrolls 1:1); as a bottom card on the phone (F081). */
  layout?: 'spread' | 'margin' | 'phone'
  centredScroll?: boolean
  markId: string
  fromNotebook?: boolean
  number: number | null
  value: string
  /** Which page's part of the passage it opens from (the number clicked: 0 the first page's, 1 the next). */
  part: number
  fromMarker?: boolean
  /** A note started by a click in the blank margin: the window's y of the click. The box opens there (margin reader:
   * its head level with the click; spread: just under the clicked line), kept inside the visible window. */
  clickY?: number
  spreadPoint?: import('../../labHighlights').SpreadPoint
  paragraphIndex: number
  fromWord: number
  endParagraphIndex: number
  toWord: number
  chapterNumber: number
  onChange: (markdown: string) => void
  onClose: () => void
  onDelete: () => void
  onAsk?: () => void
  /** Inline Ask UI rendered inside the note card itself (owner ruling, Anders, 14 Dec 2026). */
  askInline?: ReactNode
  /** The inline Ask's follow-up field: pinned at the card's foot, under the one scrolling part. */
  askField?: ReactNode
  /** S7 (rule 15.9; F296): "made in the original · 1851" when the note was written in another edition. */
  madeIn?: string | null
  /** The card dragged by its label row (a long press on the phone) and let go over another line: the note moves there. */
  onMove?: (line: NoteDropLine) => void
  /** Opens the note as a page (NrNotePage.tsx). `ask`: from "⁂ Ask" on a long note, so the caret goes to the Ask field. */
  onPage?: (ask: boolean) => void
  /** The page's first line, "Your note · Genesis 2:1–3", and the passage the note is on (NrNotePage only). */
  where?: string
  quote?: string | null
}

const CARD_W = 400
const GAP = 12
/** A note from a margin click sits closer under its line (the line stays readable). */
const POINT_GAP = 8
/** From the box's top to the middle of its head label (measured from the margin card: 2px, then half its 30px head). */
const HEAD_AT = 17
/** The note's height in the card (styles.lazy.css .nr-note-body max-height). */
const NOTE_CAP = 250

function inRange(props: NrNoteCardProps, paragraph: number, word: number): boolean {
  if (props.paragraphIndex === props.endParagraphIndex && props.fromWord === props.toWord) {
    return paragraph === props.paragraphIndex && word === props.fromWord
  }
  if (paragraph < props.paragraphIndex || paragraph > props.endParagraphIndex) return false
  if (paragraph === props.paragraphIndex && word < props.fromWord) return false
  if (paragraph === props.endParagraphIndex && word >= props.toWord) return false
  return true
}

const noteFrames = [
  { transform: 'scale(.025,.035)', opacity: 0 },
  { transform: 'scale(.49,.19)', opacity: .95, offset: .29 },
  { transform: 'scale(1)', opacity: 1 },
]

/** The card's one scrolling part, when it has an Ask thread; otherwise a box that lays nothing out (display: contents).
 *  The same element either way, so the note's field is never mounted again when Ask opens. */
function Scroll({ on, children }: { on: boolean; children: ReactNode }) {
  return <div className={on ? 'nr-note-scroll' : 'nr-note-main'} data-testid={on ? 'nr-note-scroll' : undefined}>{children}</div>
}

export function NrNoteCard(props: NrNoteCardProps) {
  const t = useReaderText()
  const ref = useRef<HTMLDivElement | null>(null)
  const field = useRef<HTMLDivElement | null>(null)
  // On the phone the note's sheet rides on the keyboard (rule 17.5; core/nrKeyboardSheet.ts).
  useNrKeyboardSheet(ref, props.layout === 'phone')
  const editor = useRef<NoteEditorHandle | null>(null)
  const change = useRef(props.onChange)
  change.current = props.onChange
  const closeRef = useRef(props.onClose)
  closeRef.current = props.onClose
  const opened = useRef<number | false>(false)
  const closing = useRef(false)
  const dismiss = () => {
    if (closing.current) return
    const card = ref.current
    if (!card || !card.classList.contains('is-spread') || !card.animate ||
        document.documentElement.matches('[data-eink="true"]') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      closeRef.current()
      return
    }
    closing.current = true
    card.inert = true
    const exit = card.animate(noteFrames, { duration: 185, direction: 'reverse', easing: 'cubic-bezier(.38,.08,.23,1)', fill: 'both' })
    exit.onfinish = exit.oncancel = () => { if (ref.current === card) closeRef.current() }
  }
  const [, setState] = useState<NoteEditorState>({ bold: false, italic: false, bullet: false })
  // Taller than the card gives it: the note fades at the foot and the open-as-page control is shown.
  const [long, setLong] = useState(false)
  const hasThread = !!props.askInline
  useLayoutEffect(() => {
    const input = field.current, body = input?.parentElement
    if (!input || !body) return
    const measure = () => {
      // In the card's one scrolling part (an Ask thread) the note stands whole: long there is past the plain card's cap.
      setLong(hasThread ? input.offsetHeight > NOTE_CAP : body.scrollHeight > body.clientHeight + 1)
      const hidden = body.scrollHeight - body.clientHeight
      body.dataset.fade = hasThread || hidden < 2 ? '' : body.scrollTop < 1 ? 'foot' : body.scrollTop > hidden - 1 ? 'head' : 'both'
    }
    measure()
    // Once more when the card has been placed and painted: it is measured before it has its place.
    const frame = requestAnimationFrame(measure)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    observer?.observe(input); observer?.observe(body)
    // The caret is followed while the reader types (the browser moves the clipped box); read again, it starts at the top.
    const rest = () => { body.scrollTop = 0; measure() }
    body.addEventListener('scroll', measure, { passive: true })
    input.addEventListener('blur', rest)
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); body.removeEventListener('scroll', measure); input.removeEventListener('blur', rest) }
  }, [hasThread])
  const openPage = (ask: boolean) => {
    if (!props.onPage) return
    nrNotePageFrom(ref.current?.getBoundingClientRect() ?? null, !ask && document.activeElement === field.current)
    props.onPage(ask)
  }
  const [place, setPlace] = useState<{ left: number; top: number; width?: number; scroll?: boolean; above: boolean; arrow: number; tip?: number; rise?: number } | null>(null)
  const placed = !!place
  useLayoutEffect(() => {
    const card = ref.current
    if (!placed || !card?.classList.contains('is-spread') || !card.animate ||
        document.documentElement.matches('[data-eink="true"]') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const entering = card.animate(noteFrames, { duration: 225, easing: 'cubic-bezier(.38,.08,.23,1)' })
    return () => entering.cancel()
  }, [placed])
  const [scrollHost] = useState<HTMLElement | null>(() => props.layout === 'margin' && typeof document !== 'undefined'
    ? document.querySelector<HTMLElement>('.lab[data-new-reader="1"] .lab-page-wrap[data-nr-surface] .continuous-reader') : null)

  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    const made = createNoteEditor(el, { value: props.value, onChange: md => change.current(md), onState: setState })
    editor.current = made
    return () => { made.destroy(); editor.current = null }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => { if (editor.current && editor.current.getValue() !== props.value) editor.current.setValue(props.value) }, [props.value])
  // Follow the latest question once, then leave the reader free to scroll back.
  // scrollIntoView would also move the page containing this note.
  const lastQuestion = useRef<Element | null>(null)
  useLayoutEffect(() => {
    const thread = ref.current?.querySelector<HTMLElement>('.nr-note-scroll')
    const question = thread?.querySelector('.nr-card-question:last-of-type')
    if (!thread || !question || lastQuestion.current === question) return
    lastQuestion.current = question
    thread.scrollTop += question.getBoundingClientRect().top - thread.getBoundingClientRect().top - 8
  }, [props.askInline])
  // A new note opens with the cursor in it (R-094); a saved one opens to be read.
  const focused = useRef(false)
  useEffect(() => {
    if (!place || focused.current) return
    focused.current = true
    if (!props.value.trim()) field.current?.focus({ preventScroll: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place])

  useLayoutEffect(() => {
    const at = () => {
      const card = ref.current
      if (!card) return
      const wide = nrSlipWidth(CARD_W)
      // A saved text note may have no paper coordinates. Its handwritten
      // mark can also change leaf during reflow. Read the actual ink position.
      const leaves = () => Array.from(document.querySelectorAll('[data-testid="nr-page-left"], [data-testid="nr-page-right"]'))
        .map(leaf => leaf.getBoundingClientRect()).filter(leaf => leaf.width)
      const pin = (page: DOMRect, x: number, y: number, gap: number) => {
        const height = card.offsetHeight
        const width = Math.min(wide, page.width - 16)
        const left = Math.max(page.left + 8, Math.min(page.right - width - 8, x - width / 2))
        const above = y + gap + height > page.bottom && y - page.top > page.bottom - y
        const top = Math.max(page.top, Math.min(page.bottom - height, above ? y - gap - height : y + gap))
        const rise = above ? y - top - height : top - y
        setPlace({ left, width, top, above, arrow: Math.max(12, Math.min(width - 12, x - left)), tip: x - left, rise })
      }
      if (props.layout === 'spread' && props.fromMarker) {
        const markers = Array.from(document.querySelectorAll<HTMLElement>('.nr-margin-number[data-kind="note"]'))
          .filter(el => el.dataset.anchor === props.markId && el.offsetWidth)
        const marker = markers.find(el => Number(el.dataset.part) === props.part) ?? markers[0]
        if (marker) {
          const box = (marker.querySelector('.nr-longhand') ?? marker).getBoundingClientRect()
          const x = box.left + box.width / 2, y = box.top + box.height / 2
          const page = leaves().find(leaf => x >= leaf.left && x <= leaf.right)
          if (page) { pin(page, x, y, 16); return }
        }
      }
      // A phone notebook selection can change chapters or editions. Its bottom sheet needs
      // no word coordinates, and the destination text may still be mounting.
      if (props.layout === 'phone' && props.fromNotebook) {
        setPlace({ left: 0, top: window.innerHeight - card.offsetHeight, above: false, arrow: 40 })
        return
      }
      // Compare's text column has no box of its own (display: contents), only its words have: it counts all the same,
      // or a note's card in Compare found no words and was never placed (2 Jan 2027).
      const columns = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nr-text"]')).filter(column => column.getBoundingClientRect().width > 0 || getComputedStyle(column).display === 'contents')
      const selector = props.centredScroll
        ? `[data-chapter="${props.chapterNumber}"] [data-paragraph-index][data-word-index]`
        : '[data-testid="lab-word"], [data-testid="lab-opening-word"]'
      const parts = columns.map(column => Array.from(column.querySelectorAll<HTMLElement>(selector))
        .filter(word => Number(word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? props.chapterNumber) === props.chapterNumber
          && inRange(props, Number(word.dataset.paragraphIndex), Number(word.dataset.wordIndex))))
        .map((words, index) => ({ words, column: columns[index] }))
        .filter(part => part.words.length)
      const part = parts[Math.min(props.part, parts.length - 1)]
      if (!part) { setPlace(null); return }
      const rects = part.words.flatMap(word => Array.from(word.getClientRects()))
      let lines = rects.filter(rect => rect.width && rect.height)
      // A note on no words held by a verse number folded into a chapter's initial: the number has no width, only its line.
      if (!lines.length && props.paragraphIndex === props.endParagraphIndex && props.fromWord === props.toWord) lines = rects.filter(rect => rect.height)
      if (!lines.length) { setPlace(null); return }
      const first = lines[0], last = lines[lines.length - 1]
      // In the margin the card's head is level with its line, so one straight line joins them (Anders, 24 Dec 2026).
      const level = (first.top + first.bottom) / 2 - HEAD_AT
      if (props.layout === 'phone') { setPlace({ left: 0, top: window.innerHeight - card.offsetHeight, above: false, arrow: 40 }); return }
      if (props.layout === 'margin') {
        const sheet = (part.words[0].closest('[data-testid="nr-sheet"]') ?? part.column).getBoundingClientRect()
        // A phone held sideways has a narrower margin: the card keeps inside it, as the answer cards do (NrAiCard.tsx).
        const sideways = !!document.querySelector('.lab[data-new-reader="1"][data-nr-layout="sideways"]')
        const viewLeft = sheet.right + (sideways ? 12 : 26)
        const colWidth = Math.round(sideways ? window.innerWidth - 12 - viewLeft : Math.max(Math.min(240, window.innerWidth - 12 - viewLeft), window.innerWidth - 24 - viewLeft))
        if (scrollHost) {
          const box = scrollHost.getBoundingClientRect()
          // The head's label stands level with the click (HEAD_AT below the box's top), clamped to the window the
          // reader sees at the moment it opens; it then rides the page's scroll with the text.
          let viewTop = props.clickY !== undefined ? props.clickY - HEAD_AT : level
          if (sideways && props.clickY === undefined && first.top < box.bottom) viewTop = Math.max(box.top, Math.min(viewTop, box.bottom - card.offsetHeight - 12))
          if (props.clickY !== undefined && !opened.current) {
            viewTop = Math.max(box.top + 8, Math.min(viewTop, box.bottom - card.offsetHeight - 8))
            opened.current = viewTop + scrollHost.scrollTop - scrollOrigin(scrollHost)
          }
          const contentTop = props.clickY !== undefined && opened.current ? opened.current : viewTop - scrollOrigin(scrollHost) + scrollHost.scrollTop
          setPlace({
            left: viewLeft - box.left + scrollHost.scrollLeft,
            top: contentTop,
            width: colWidth,
            scroll: true,
            above: false,
            arrow: 40,
          })
          return
        }
        setPlace({ left: viewLeft, top: props.clickY !== undefined ? Math.max(8, Math.min(props.clickY - HEAD_AT, window.innerHeight - card.offsetHeight - 8)) : level, width: colWidth, above: false, arrow: 40 })
        return
      }
      // Compare's column has no box: the box of the words it holds on screen (its page's text block).
      const column = part.column.getBoundingClientRect().width > 0 ? part.column.getBoundingClientRect() : (() => {
        const boxes = Array.from(part.column.querySelectorAll<HTMLElement>('[data-testid="lab-word"]')).map(word => word.getBoundingClientRect()).filter(box => box.width > 0)
        const left = Math.min(...boxes.map(box => box.left)), top = Math.min(...boxes.map(box => box.top))
        return new DOMRect(left, top, Math.max(...boxes.map(box => box.right)) - left, Math.max(...boxes.map(box => box.bottom)) - top)
      })()
      if (props.centredScroll) {
        const room = nrWritingRoom()
        const head = Math.max(room.top, card.closest('.lab')?.querySelector('[data-testid="nr-header"]')?.getBoundingClientRect().bottom ?? 0) + 12
        const foot = room.bottom - 12
        card.style.maxHeight = `${foot - head}px`
        const above = last.bottom + GAP + card.offsetHeight > foot && first.top - head > foot - last.bottom
        const edge = above ? first : last
        const top = Math.max(head, Math.min(foot - card.offsetHeight, above ? first.top - GAP - card.offsetHeight : last.bottom + GAP))
        const left = Math.max(column.left - 8, Math.min(column.right + 8 - wide, edge.left - 32))
        const arrow = Math.max(12, Math.min(wide - 24, (edge.left + edge.right) / 2 - left - 6))
        setPlace({ left, top, width: wide, above, arrow })
        return
      }
      const middle = column.left + column.width / 2
      const pages = leaves()
      const source = pages.find(leaf => middle >= leaf.left && middle <= leaf.right)
      const page = props.spreadPoint?.facing ? pages.find(leaf => leaf !== source) ?? source : source
      const foot = page ? page.bottom : column.bottom
      const height = card.offsetHeight
      const point = props.spreadPoint
      if (page && point && Number.isFinite(point.x) && Number.isFinite(point.dy)) {
        const x = noteMarkX(page, page.left + page.width / 2 < window.innerWidth / 2 ? 'left' : 'right', page.left + point.x * page.width)
        const y = Math.max(page.top, Math.min(foot, (first.top + first.bottom) / 2 + point.dy * page.height))
        pin(page, x, y, Math.min(24, Math.max(POINT_GAP, first.height / 2 + 5)))
        return
      }
      const below = last.bottom + (props.clickY !== undefined ? POINT_GAP : GAP)
      const above = below + height > foot
      if (page) {
        const edge = above ? first : last
        pin(page, edge.left + edge.width / 2, above ? first.top : last.bottom, GAP)
        return
      }
      const top = above ? first.top - GAP - height : below
      const left = Math.max(column.left - 8, column.right + 8 - wide)
      const arrow = Math.max(24, Math.min(wide - 24, (above ? first.left : last.left) + 24 - left))
      setPlace({ left, top, above, arrow, ...(wide === CARD_W ? {} : { width: wide }) })
    }
    at()
    let frame = 0
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; at() }) }
    window.addEventListener('resize', schedule)
    const unwatch = props.centredScroll ? watchWritingRoom(at) : null
    const scroller = props.centredScroll ? ref.current?.closest('.lab')?.querySelector('.continuous-reader') : null
    scroller?.addEventListener('scroll', schedule)
    const observer = typeof ResizeObserver === 'function' && ref.current ? new ResizeObserver(schedule) : null
    if (ref.current) observer?.observe(ref.current)
    const host = props.fromMarker && props.layout === 'spread' ? document.querySelector('.nr-margin-numbers') : null
    const markers = host ? new MutationObserver(schedule) : null
    if (host) markers?.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'data-part'] })
    return () => {
      unwatch?.()
      scroller?.removeEventListener('scroll', schedule)
      if (props.centredScroll && ref.current) ref.current.style.maxHeight = ''
      markers?.disconnect(); cancelAnimationFrame(frame); window.removeEventListener('resize', schedule); observer?.disconnect()
    }
  }, [props.markId, props.fromMarker, props.fromNotebook, props.part, props.paragraphIndex, props.fromWord, props.endParagraphIndex, props.toWord, props.chapterNumber, props.layout, props.clickY, props.spreadPoint, props.centredScroll, scrollHost])

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-nr-card-open', '')
    return () => { if (!document.querySelector('[data-testid="nr-card"]')) root.removeAttribute('data-nr-card-open') }
  }, [])

  // Escape and first click outside close the note card and consume the click so it never opens Define (owner ruling 14 Dec 2026).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); dismiss() } }
    const outside = (event: PointerEvent) => {
      if (props.layout === 'phone' || event.button > 0) return
      const target = event.target instanceof Element ? event.target : null
      if (!target || ref.current?.contains(target)) return
      if (target.closest('[data-testid="nr-margin-number"], [data-testid="nr-margin-note"], .nr-margin-notes, [data-testid="nr-header"]')) return
      if (target === scrollHost && event.clientX > scrollHost.getBoundingClientRect().left + scrollHost.clientWidth) return
      consumeDismissGesture(event, '[data-testid="nr-text"]')
      dismiss()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', outside, true)
    }
  }, [props.layout, scrollHost])

  const run = (name: 'bold' | 'italic' | 'bullet') => () => editor.current?.command(name)
  const hold = (event: { preventDefault(): void }) => event.preventDefault()
  const card = (
    <div ref={ref} className={`nr-card nr-note-card is-${props.layout ?? 'spread'}${place?.above ? ' is-above' : ' is-below'}${long ? ' is-long' : ''}`} data-testid="nr-card" data-kind="note"
      data-compare={props.layout === 'phone' ? undefined : 'anchored'} data-anchor={props.markId} data-anchor-line={props.layout === 'margin' ? undefined : 'last'}
      role="dialog" aria-label={t('nr.note.label' as ReaderCopyKey)}
      style={{
        left: place?.left ?? 0,
        top: place?.scroll ? scrollCardTop(place.top) : place?.top ?? -9999,
        ...(place?.width ? { width: place.width } : {}),
        ...(place?.scroll ? { position: 'absolute' as const } : {}),
        visibility: place ? undefined : 'hidden',
        transformOrigin: place && props.layout === 'spread' ? `${place.tip ?? place.arrow}px ${place.above ? `calc(100% + ${place.rise ?? GAP}px)` : `-${place.rise ?? GAP}px`}` : undefined,
        ['--nr-arrow-x' as string]: `${place?.arrow ?? 40}px`,
      }}
      onPointerDown={event => event.stopPropagation()}
      onPointerUp={event => event.stopPropagation()}
      onClick={event => event.stopPropagation()}>
      {place?.tip !== undefined && place.rise !== undefined ? place.rise > 0 && (
        <div className="nr-note-pointer" aria-hidden="true" data-testid="nr-note-pointer"
          style={{ position: 'absolute', pointerEvents: 'none', left: 0, right: 0, zIndex: -1,
            ...(place.above ? { bottom: -place.rise, top: 0, transform: 'scaleY(-1)' } : { top: -place.rise, bottom: 0 }),
            clipPath: `polygon(0 ${place.rise}px, ${place.arrow - 9}px ${place.rise}px, ${place.tip}px 0, ${place.arrow + 9}px ${place.rise}px, 100% ${place.rise}px, 100% 100%, 0 100%)` }} />
      ) : <i className="nr-card-arrow" aria-hidden="true" />}
      {props.layout === 'phone' && <div className="nr-mark-grab" aria-hidden="true" />}
      <div className="nr-card-head" data-testid="nr-card-head" data-draggable={props.onMove ? '' : undefined}
        onPointerDown={props.onMove ? event => {
          if ((event.target as Element).closest('button')) return
          const move = props.onMove!
          startNoteDrag(event.nativeEvent, { chapterNumber: props.chapterNumber, onDrop: move, carry: ref.current })
        } : undefined}>
        <span className="nr-card-label" data-testid="nr-card-label">{t('nr.note.label' as ReaderCopyKey)}</span>
        <span className="nr-card-tools">
          {long && props.onPage && <button type="button" className="nr-card-icon nr-note-expand" data-testid="nr-note-expand" aria-label={t('nr.note.openPage' as ReaderCopyKey)} title={t('nr.note.openPage' as ReaderCopyKey)}
            onPointerDown={hold} onMouseDown={hold} onClick={() => openPage(false)}>
            <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M10.5 3.5h4v4M14.5 3.5l-4.8 4.8M7.5 14.5h-4v-4M3.5 14.5l4.8-4.8" /></svg>
          </button>}
          <button type="button" className="nr-card-icon nr-card-x" data-testid="nr-card-close" aria-label={t('card.close')} title={t('card.close')} onClick={dismiss}>×</button>
        </span>
      </div>
      {/* With an Ask thread, the note, its tools and the thread scroll as one, the follow-up field pinned at the foot
          (Anders, 1 Jan 2027, S1: "fix this scroll bar situation", two scroll areas in one card). */}
      <Scroll on={!!props.askInline}>
      <div className="nr-note-body">
        <div ref={field} className="nr-note-input" data-testid="nr-card-input" data-placeholder={t('note.placeholder')} aria-label={t('nr.note.label' as ReaderCopyKey)} />
        {props.madeIn && <p className="nr-card-made-in" data-testid="nr-card-made-in">{props.madeIn}</p>}
      </div>
      <div className="nr-note-tools" data-testid="nr-note-tools" role="toolbar" aria-label={t('note.format' as ReaderCopyKey)}>
        <button type="button" className="nr-note-tool is-bold" data-testid="nr-note-tool" data-tool="bold" aria-label={t('note.bold' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('bold')}>B</button>
        <button type="button" className="nr-note-tool is-italic" data-testid="nr-note-tool" data-tool="italic" aria-label={t('note.italic' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('italic')}>I</button>
        <button type="button" className="nr-note-tool" data-testid="nr-note-tool" data-tool="list" aria-label={t('note.bulletedList' as ReaderCopyKey)} onPointerDown={hold} onMouseDown={hold} onClick={run('bullet')}>•</button>
        {/* Delete lives in the foot, at the right before "ask" (owner ruling 10 Dec 2026, F079: the head has × only). */}
        <button type="button" className="nr-note-tool is-remove" data-testid="nr-card-remove" aria-label={t('card.deleteNote')} title={t('card.deleteNote')} onClick={props.onDelete}>
          <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 5h11M7.2 5V3.4h3.6V5M5 5l.8 9.6h6.4L13 5" /></svg>
        </button>
        {props.onAsk && <button type="button" className="nr-note-tool is-ask" data-testid="nr-note-tool" data-tool="ask" onClick={long && props.onPage ? () => openPage(true) : props.onAsk}>
          <span className="nr-note-ast" aria-hidden="true">⁂</span> <span>{t('bar.ask')}</span>
        </button>}
      </div>
      {props.askInline && <div className="nr-note-ask-inline" data-testid="nr-note-ask-inline">{props.askInline}</div>}
      </Scroll>
      {props.askInline && props.askField && <div className="nr-note-ask-inline nr-note-ask-foot">{props.askField}</div>}
    </div>
  )
  if (props.layout === 'margin' && scrollHost) return createPortal(card, scrollHost)
  return (<>
    {/* The phone's card dims page and bar under one scrim (rule 7.7); a press on it closes the card. */}
    {props.layout === 'phone' && <div className="nr-scrim is-more" aria-hidden="true" onPointerDown={event => { event.preventDefault(); props.onClose() }} />}
    {card}
  </>)
}
