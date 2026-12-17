/**
 * A new note from the spread's outer margin (owner request, 10 Dec 2026: "make it such that you can create a new note
 * in the margin by clicking in the margin also on the two page spread"). The margin reader starts a note with a click
 * in its blank margin (SourceMarginRail `onBlankNote`); on the spread a mouse click in a page's outer margin, level with
 * a line of text, opens S3's "your note" card on that line, saved as the pencil saves a selection (the line's words as
 * production's highlight row; LabApp `nrMarginLineNote`).
 *
 * Where: only the outer margin, between the text block and the page's fore-edge, and only level with a line of this
 * chapter's text. The inner gutter, the running head and the folio (above and below the text block), the room and the
 * page-turn buttons (outside the page) are never part of it. A line that already has a number (a note or a saved AI
 * card starting on it) opens that number's card, as the number does. Hovering a free line shows a faint pencil in the
 * meta ink where its number would stand (measurements.md "Margin numbers": left page 10px left of the text, right page
 * 16px right of it), and the pointer becomes a hand.
 *
 * Nothing is laid over the page: the listeners watch the document, so a drag that starts in the margin still selects,
 * and a click is taken only when it did not move. A mouse or pen only: where a finger turns the page at the page's edge
 * (production's tap zones) the margin keeps doing that. Keyboard and screen-reader readers make the same note with the
 * pencil on a selection (the same card, the same row), so nothing here takes focus or is announced.
 */
import { useEffect, useRef, useState } from 'react'

export interface NrSpreadMarginLine { paragraphIndex: number; fromWord: number; endParagraphIndex: number; endWord: number; clickY?: number }

interface Strip { side: 'left' | 'right'; left: number; right: number; top: number; bottom: number; text: DOMRect; column: HTMLElement }
interface Line { top: number; bottom: number; mid: number; first: [number, number]; last: [number, number] }
interface Hover { side: 'left' | 'right'; x: number; y: number }

/** A margin narrower than this (px) is no sensible place to aim at; the spread's is 66–74px (measurements.md). */
export const NR_SPREAD_MARGIN_MIN = 24
const CLICK_SLOP = 5

/** The outer margin of each page that shows text: from the text block to the page's fore-edge, as tall as the block. */
function strips(): Strip[] {
  const leaves = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nr-page-left"], [data-testid="nr-page-right"]'))
    .map(leaf => ({ side: leaf.dataset.testid === 'nr-page-left' ? 'left' as const : 'right' as const, box: leaf.getBoundingClientRect() }))
    .filter(leaf => leaf.box.width > 0)
  const out: Strip[] = []
  for (const column of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nr-text"]'))) {
    const text = column.getBoundingClientRect()
    if (!text.width || !text.height) continue
    const middle = text.left + text.width / 2
    const leaf = leaves.find(item => middle >= item.box.left && middle <= item.box.right)
    if (!leaf) continue
    const left = leaf.side === 'left' ? leaf.box.left : text.right
    const right = leaf.side === 'left' ? text.left : leaf.box.right
    if (right - left < NR_SPREAD_MARGIN_MIN) continue
    out.push({ side: leaf.side, left, right, top: text.top, bottom: text.bottom, text, column })
  }
  return out
}

const before = (a: [number, number], b: [number, number]) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])

/** The lines of this chapter's words on one page, top to bottom, each with its first and last word. */
function linesOf(strip: Strip, chapterNumber: number): Line[] {
  const lines: Line[] = []
  for (const word of Array.from(strip.column.querySelectorAll<HTMLElement>('[data-testid="lab-word"]'))) {
    if (Number(word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? chapterNumber) !== chapterNumber) continue
    const at: [number, number] = [Number(word.dataset.paragraphIndex), Number(word.dataset.wordIndex)]
    if (!Number.isFinite(at[0]) || !Number.isFinite(at[1])) continue
    for (const rect of Array.from(word.getClientRects())) {
      const mid = (rect.top + rect.bottom) / 2
      const centre = (rect.left + rect.right) / 2
      if (!rect.width || !rect.height || mid < strip.top || mid > strip.bottom || centre < strip.text.left - 2 || centre > strip.text.right + 2) continue
      const line = lines.find(item => Math.abs(item.mid - mid) < rect.height / 2)
      if (!line) { lines.push({ top: rect.top, bottom: rect.bottom, mid, first: at, last: at }); continue }
      if (before(at, line.first)) line.first = at
      if (before(line.last, at)) line.last = at
      line.top = Math.min(line.top, rect.top); line.bottom = Math.max(line.bottom, rect.bottom)
    }
  }
  return lines.sort((a, b) => a.mid - b.mid)
}

/** The line level with `y`: the nearest, within half the distance between lines (a paragraph's gap is no line). */
function lineAt(lines: Line[], y: number): Line | null {
  if (!lines.length) return null
  const gaps = lines.slice(1).map((line, index) => line.mid - lines[index].mid).filter(gap => gap > 0).sort((a, b) => a - b)
  const pitch = gaps.length ? gaps[Math.floor(gaps.length / 2)] : (lines[0].bottom - lines[0].top) * 1.5
  let best: Line | null = null
  for (const line of lines) if (!best || Math.abs(line.mid - y) < Math.abs(best.mid - y)) best = line
  return best && Math.abs(best.mid - y) <= pitch / 2 ? best : null
}

/** A number already standing beside this line on this side (a note or a saved AI card that starts on it). */
function numberBeside(strip: Strip, line: Line): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="nr-margin-number"].is-${strip.side}`))
    .find(number => { const box = number.getBoundingClientRect(); return box.width > 0 && box.top >= line.top - 3 && box.top <= line.bottom + 3 }) ?? null
}

/** The page under the pointer belongs to the reading surface, not to a panel, a card, a button or the header. */
function onPage(target: EventTarget | null): boolean {
  const el = target instanceof Element ? target : null
  if (!el || el.closest('button, a, input, textarea, select, [role="button"], [role="dialog"], [contenteditable="true"]')) return false
  return !!el.closest('.lab-page-wrap')
}

export interface NrSpreadMarginNoteProps {
  chapterNumber: number
  /** Off while a card, the selection bar, a chooser or the share sheet is open: a click then does what it did before. */
  enabled: boolean
  onNote: (line: NrSpreadMarginLine) => void
}

export function NrSpreadMarginNote({ chapterNumber, enabled, onNote }: NrSpreadMarginNoteProps) {
  const [hover, setHover] = useState<Hover | null>(null)
  const note = useRef(onNote)
  note.current = onNote
  useEffect(() => {
    if (!enabled) { setHover(null); return }
    const root = document.documentElement
    let down: { x: number; y: number; pointer: string } | null = null
    let cache: { strip: Strip; lines: Line[] } | null = null
    const find = (x: number, y: number, fresh: boolean): { strip: Strip; line: Line | null } | null => {
      const strip = strips().find(item => x >= item.left && x < item.right && y >= item.top - 4 && y <= item.bottom + 4)
      if (!strip) { cache = null; return null }
      if (fresh || !cache || cache.strip.column !== strip.column || cache.strip.top !== strip.top || cache.strip.left !== strip.left) cache = { strip, lines: linesOf(strip, chapterNumber) }
      return { strip, line: lineAt(cache.lines, y) }
    }
    const show = (next: Hover | null) => {
      setHover(current => current?.side === next?.side && current?.x === next?.x && current?.y === next?.y ? current : next)
      if (next) root.setAttribute('data-nr-margin-note', 'line'); else root.removeAttribute('data-nr-margin-note')
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.buttons || !onPage(event.target)) { show(null); return }
      const at = find(event.clientX, event.clientY, false)
      if (!at?.line) { show(null); return }
      const beside = numberBeside(at.strip, at.line)
      if (beside) { show(null); root.setAttribute('data-nr-margin-note', 'number'); return }
      show({ side: at.strip.side, x: at.strip.side === 'left' ? at.strip.text.left : at.strip.text.right, y: at.line.mid })
    }
    const leave = () => show(null)
    const press = (event: PointerEvent) => { down = event.button === 0 ? { x: event.clientX, y: event.clientY, pointer: event.pointerType } : null }
    const click = (event: MouseEvent) => {
      const start = down
      down = null
      if (!start || start.pointer === 'touch' || event.button !== 0 || !onPage(event.target)) return
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP) return
      const selection = window.getSelection?.()
      if (selection && !selection.isCollapsed && selection.toString().trim()) return
      const at = find(event.clientX, event.clientY, true)
      if (!at?.line) return
      event.preventDefault(); event.stopPropagation()
      show(null)
      const beside = numberBeside(at.strip, at.line)
      if (beside) { beside.click(); return }
      note.current({ paragraphIndex: at.line.first[0], fromWord: at.line.first[1], endParagraphIndex: at.line.last[0], endWord: at.line.last[1], clickY: event.clientY })
    }
    // The pages move under a still pointer (a turn, a key, text arriving): the hint goes until the pointer moves again.
    const drop = () => { cache = null; show(null) }
    document.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('click', click, true)
    document.documentElement.addEventListener('pointerleave', leave)
    document.addEventListener('keydown', drop, true)
    document.addEventListener('wheel', drop, { passive: true })
    window.addEventListener('resize', drop)
    return () => {
      document.removeEventListener('pointermove', move)
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('click', click, true)
      document.documentElement.removeEventListener('pointerleave', leave)
      document.removeEventListener('keydown', drop, true)
      document.removeEventListener('wheel', drop)
      window.removeEventListener('resize', drop)
      root.removeAttribute('data-nr-margin-note')
    }
  }, [enabled, chapterNumber])

  if (!hover) return null
  // Where the line's number would stand (NrMarginNumbers): a 30px box, its right edge 10px left of the text on the left
  // page, its left edge 16px right of the text on the right page.
  const left = hover.side === 'left' ? hover.x - 10 - 30 : hover.x + 16
  return (
    <div className="nr-margin-new" aria-hidden="true">
      <span className={`nr-margin-new-hint is-${hover.side}`} data-testid="nr-margin-new-hint" data-side={hover.side} style={{ left, top: hover.y }}>
        <svg viewBox="0 0 18 18" focusable="false"><path d="M11.6 3.4l2.9 2.9-7.6 7.6-3.6.8.8-3.6z" /><path d="M10.1 4.9l2.9 2.9" /></svg>
      </span>
    </div>
  )
}
