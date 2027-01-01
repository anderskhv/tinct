/**
 * Margin numbers on the spread (DESIGN-RULES.md 5.5, 5.5a; INTERACTION.md R-107, R-108, R-113; frames F021, F082,
 * F084): small printed figures in the outer margin, yours gold, the AI's pale, counted from 1 in each chapter in
 * reading order, yours and the AI's in one sequence. A number stands level with its passage's first line on each page
 * the passage is on: a passage over the page turn has its number on both pages (F084). Several notes that start on one
 * line share one place (the stack, measured from F082). The phone upright has none (rule 7.4).
 *
 * Where: measurements.md "Margin numbers": a box 30px wide; on the left page its right edge 10px left of the text,
 * figures right-aligned; on the right page its left edge 16px right of the text, figures left-aligned; its top 5px
 * below the top of the passage's first line box.
 */
import { useLayoutEffect, useState } from 'react'
import { startNoteDrag, type NoteDropLine } from './noteDrag'
import { nrLightPassage } from './NrMarginNotes'
import { noteMarkX } from './notePoint'
import { useReaderText } from '../../../i18n/useReaderCopy'
import type { ReaderCopyKey } from '../../../i18n/readerCopy'

export interface NrNumbered {
  id: string
  kind: 'note' | 'ai'
  paragraphIndex: number
  fromWord: number
  endParagraphIndex: number
  toWord: number
  chapterNumber: number
  spreadPoint?: import('../../labHighlights').SpreadPoint
}

/** Numbers in reading order, from 1 (R-108). Ties keep the given order. */
export function numberMarks<T extends Pick<NrNumbered, 'paragraphIndex' | 'fromWord'>>(items: readonly T[]): Array<T & { number: number }> {
  return [...items]
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.paragraphIndex - b.item.paragraphIndex || a.item.fromWord - b.item.fromWord || a.index - b.index)
    .map(({ item }, index) => ({ ...item, number: index + 1 }))
}

interface Placed { point?: boolean; id: string; kind: 'note' | 'ai'; number: number; left: number; top: number; side: 'left' | 'right'; part: number }

function inRange(item: NrNumbered, paragraph: number, word: number): boolean {
  if (item.paragraphIndex === item.endParagraphIndex && item.fromWord === item.toWord) {
    return paragraph === item.paragraphIndex && word === item.fromWord
  }
  if (paragraph < item.paragraphIndex || paragraph > item.endParagraphIndex) return false
  if (paragraph === item.paragraphIndex && word < item.fromWord) return false
  if (paragraph === item.endParagraphIndex && word >= item.toWord) return false
  return true
}

/** The first word of each numbered item in each text column of the spread, and the number's place beside it. */
export function placeNumbers(host: ParentNode, items: Array<NrNumbered & { number: number }>, chapterNumber: number): Placed[] {
  const placed: Placed[] = []
  for (const column of host.querySelectorAll<HTMLElement>('[data-testid="nr-text"]')) {
    // The snapshots carry their own ink. Measuring one would force layout
    // of the entire curl even when every numbered passage is off the page.
    if (column.closest('.nr-leaf-layer')) continue
    const words = Array.from(column.querySelectorAll<HTMLElement>('[data-testid="lab-word"], [data-testid="lab-opening-word"]'))
    let box: DOMRect | undefined
    for (const item of items) {
      const first = words.find(word => inRange(item, Number(word.dataset.paragraphIndex), Number(word.dataset.wordIndex))
        && Number(word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? chapterNumber) === chapterNumber)
      if (!first) continue
      box ??= column.getBoundingClientRect()
      if (!box.width || !box.height) break
      const side = box.left + box.width / 2 < window.innerWidth / 2 ? 'left' : 'right'
      const rect = first.getClientRects()[0]
      if (!rect || rect.bottom < box.top || rect.top > box.bottom) continue
      const point = item.spreadPoint
      const pointSide = point?.facing ? (side === 'left' ? 'right' : 'left') : side
      const leaf = point && host.querySelector(`[data-testid="nr-page-${pointSide}"]`)?.getBoundingClientRect()
      if (point && leaf?.width && Number.isFinite(point.x) && Number.isFinite(point.dy)) {
        const x = noteMarkX(leaf, pointSide, leaf.left + point.x * leaf.width)
        const y = Math.max(leaf.top + 7, Math.min(leaf.bottom - 7, (rect.top + rect.bottom) / 2 + point.dy * leaf.height))
        placed.push({ id: item.id, kind: item.kind, number: item.number, side: pointSide, part: 0, left: x, top: y, point: true })
        continue
      }
      placed.push({ id: item.id, kind: item.kind, number: item.number, side, part: placed.filter(p => p.id === item.id).length,
        left: side === 'left' ? box.left - 10 - 30 : box.right + 16, top: rect.top + 5 })
    }
  }
  return placed
}

/** Notes that start on one line share one place: the stack (F082, R-113). Grouped by side and line. */
function stacks(placed: readonly Placed[]): Placed[][] {
  const groups = new Map<string, Placed[]>()
  for (const item of placed) {
    const at = `${item.side}:${Math.round(item.left)}:${Math.round(item.top)}`
    groups.set(at, [...(groups.get(at) ?? []), item])
  }
  return [...groups.values()]
}
const faceClass = (item: Placed, stacked: boolean, open = false) => `nr-margin-number is-${item.kind === 'note' ? 'mine' : 'ai'} is-${item.side}${stacked ? ' is-stacked' : ''}${open ? ' is-open' : ''}`
const faceStyle = (item: Placed, index: number) => ({ left: item.left, top: item.top, ...(item.point ? { transform: 'translate(-50%, -50%)', textAlign: 'center' as const } : {}), zIndex: index + 1 })
const Longhand = () => <svg className="nr-longhand" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
  <path d="M1 22Q14 19 22 8C27 1 16 5 11 16C6 27 17 21 20 17C17 22 21 22 30 18" strokeWidth="1.45" />
  <path d="M17 9Q8 17 12 22M20 17Q18 21 22 21" strokeWidth="2.55" />
</svg>

/** The numbers of a spread that is only pictured (`host`, under a page being pulled: core/NrLeafTurn), as they will stand on it. */
export function NrPrintedNumbers({ host, items, chapters }: { host: ParentNode; items: readonly NrNumbered[]; chapters: readonly number[] }) {
  return <>{chapters.flatMap(chapter => stacks(placeNumbers(host, numberMarks(items.filter(item => item.chapterNumber === chapter)), chapter))
    .flatMap(group => group.map((item, index) => <span key={`${item.id}:${item.part}`} className={faceClass(item, group.length > 1)} style={faceStyle(item, index)}>
      {item.kind === 'note' && group.length === 1 ? <Longhand /> : item.number}
    </span>)))}</>
}

export interface NrMarginNumbersProps {
  items: readonly NrNumbered[]
  chapterNumber: number
  /** Something that changes when the pages move (page index, layout): the numbers are measured again. */
  layoutKey: string
  onOpen: (id: string, part: number) => void
  /** Several numbers in one place (the stack): the chooser lists them (rule 5.5a, F082). Without it the one clicked opens. */
  onChoose?: (ids: string[]) => void
  openId?: string | null
  /** Your note's number dragged and let go over another line of the text (noteDrag); a stack is not dragged. */
  onMove?: (id: string, line: NoteDropLine) => void
}

export function NrMarginNumbers({ items, chapterNumber, layoutKey, onOpen, onChoose, openId, onMove }: NrMarginNumbersProps) {
  const t = useReaderText()
  const [placed, setPlaced] = useState<Placed[]>([])
  const [host, setHost] = useState<HTMLElement | null>(null)
  const numbered = numberMarks(items.filter(item => item.chapterNumber === chapterNumber))
  const key = numbered.map(item => `${item.id}:${item.number}:${item.paragraphIndex}:${item.fromWord}:${item.endParagraphIndex}:${item.toWord}`).join(',')
  useLayoutEffect(() => {
    const root = host ? document : null
    // Nothing numbered on this chapter: nothing to measure (no layout is forced while the reader opens; V3).
    if (!root || !numbered.length) { setPlaced(current => current.length ? [] : current); return }
    let frame = 0
    const measure = () => { frame = 0; setPlaced(placeNumbers(document, numbered, chapterNumber)) }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    measure()
    // Fonts, the page turn and the text arriving move the lines.
    const late = window.setTimeout(schedule, 120)
    window.addEventListener('resize', schedule)
    window.addEventListener('nr-book-moved', schedule) // the 3D book leans or is nearer (book3d/)
    document.fonts?.addEventListener?.('loadingdone', schedule)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
    root.querySelectorAll('[data-testid="nr-text"]').forEach(column => observer?.observe(column))
    return () => { cancelAnimationFrame(frame); window.clearTimeout(late); window.removeEventListener('resize', schedule); window.removeEventListener('nr-book-moved', schedule); document.fonts?.removeEventListener?.('loadingdone', schedule); observer?.disconnect() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, key, layoutKey, chapterNumber])
  // Every render of the reader may have moved or replaced the pages (a turn, a chapter arriving): measure again after
  // it, once, in the next frame. Only a changed result is drawn again.
  useLayoutEffect(() => {
    if (!host || !numbered.length) return
    const frame = requestAnimationFrame(() => {
      const got = placeNumbers(document, numbered, chapterNumber)
      setPlaced(current => JSON.stringify(current) === JSON.stringify(got) ? current : got)
    })
    return () => cancelAnimationFrame(frame)
  })
  return (
    <div ref={setHost} className="nr-margin-numbers">
      {stacks(placed).flatMap(group => group.map((item, index) => (
        <button key={`${item.id}:${item.part}`} type="button"
          className={faceClass(item, group.length > 1, openId === item.id)}
          data-testid="nr-margin-number" data-paper-point={item.point || undefined} data-kind={item.kind} data-number={item.number}
          data-compare="anchored" data-anchor={item.id} data-part={item.part}
          // A stack lies on its first number by design (F082): only the first is the text box (COMPARE.md § 9, data-audit).
          data-audit={index > 0 ? 'over-ok' : undefined}
          aria-label={`${t(item.kind === 'note' ? 'nr.note.label' as ReaderCopyKey : 'card.note')} ${item.number}`}
          style={{ ...faceStyle(item, index), pointerEvents: index > 0 ? 'none' : undefined }}
          onPointerDown={onMove && item.kind === 'note' && group.length === 1 ? event => startNoteDrag(event.nativeEvent, { chapterNumber, onDrop: line => onMove(item.id, line), carry: event.currentTarget }) : undefined}
          // An AI passage is underlined only while its number is pointed at or has the focus, or its card is open (owner, 18 Dec 2026).
          {...(item.kind === 'ai' ? (() => { const of = items.find(entry => entry.id === item.id); const lit = (on: boolean) => () => nrLightPassage(of ? { ...of, chapterNumber: of.chapterNumber ?? chapterNumber } : undefined, on); return { onPointerEnter: lit(true), onPointerLeave: lit(false), onFocus: lit(true), onBlur: lit(false) } })() : null)}
          onClick={() => { if (group.length > 1 && onChoose) onChoose([...group].sort((x, y) => x.number - y.number).map(entry => entry.id)); else onOpen(item.id, item.part) }}>
          {item.kind === 'note' && group.length === 1 ? <Longhand /> : item.number}
        </button>
      )))}
    </div>
  )
}
