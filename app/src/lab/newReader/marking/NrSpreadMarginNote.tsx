/** Blank paper in a desktop spread. Resolve the visible line and exact paper
 * position separately. The source word keeps the note with its passage on
 * reflow. A frontispiece uses the facing text. Touch keeps its turn zones. */
import { useEffect, useRef, useState } from 'react'
import { book3dOn } from '../../book3dSeam'
import { noteMarkX } from './notePoint'

export interface NrSpreadMarginLine { chapterNumber: number; paragraphIndex: number; fromWord: number; endParagraphIndex: number; endWord: number; clickY?: number; spreadPoint?: import('../../labHighlights').SpreadPoint }

interface Strip { page: DOMRect; side: 'left' | 'right'; left: number; right: number; top: number; bottom: number; text: DOMRect; column: HTMLElement }
interface Line { chapterNumber: number; left: number; right: number; top: number; bottom: number; mid: number; anchorMid: number; first: [number, number]; last: [number, number] }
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
    if (column.closest('.nr-leaf-layer')) continue
    out.push({ page: leaf.box, side: leaf.side, left, right, top: text.top, bottom: text.bottom, text, column })
  }
  return out
}

const before = (a: [number, number], b: [number, number]) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])

/** The lines of this chapter's words on one page, top to bottom, each with its first and last word. */
function linesOf(strip: Strip, chapterNumber: number): Line[] {
  const lines: Line[] = []
  for (const word of Array.from(strip.column.querySelectorAll<HTMLElement>('[data-testid="lab-word"], [data-testid="lab-opening-word"]'))) {
    // A spread can end one letter on the left and open the next on the right.
    const owner = Number(word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? chapterNumber)
    if (!Number.isInteger(owner) || owner < 1) continue
    const at: [number, number] = [Number(word.dataset.paragraphIndex), Number(word.dataset.wordIndex)]
    if (!Number.isFinite(at[0]) || !Number.isFinite(at[1])) continue
    const rects = Array.from(word.getClientRects())
    // Both the card and the mark resolve a word at its first fragment, even
    // when the nearest line starts with the second half of a hyphenated word.
    const anchorMid = rects.length ? (rects[0].top + rects[0].bottom) / 2 : 0
    for (const rect of rects) {
      const mid = (rect.top + rect.bottom) / 2
      const centre = (rect.left + rect.right) / 2
      if (!rect.width || !rect.height || mid < strip.top || mid > strip.bottom || centre < strip.text.left - 2 || centre > strip.text.right + 2) continue
      const line = lines.find(item => Math.abs(item.mid - mid) < rect.height / 2)
      if (!line) { lines.push({ chapterNumber: owner, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, mid, anchorMid, first: at, last: at }); continue }
      if (before(at, line.first)) { line.first = at; line.anchorMid = anchorMid }
      if (before(line.last, at)) line.last = at
      line.left = Math.min(line.left, rect.left); line.right = Math.max(line.right, rect.right)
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

/** Resolve blank paper on a click only. Keep the existing cheap hover path
 * in the outer margin, and leave the spaces within a line to text selection. */
function blankPaper(x: number, y: number, chapter: number) {
  const columns = strips()
  const leaf = Array.from(document.querySelectorAll('[data-testid="nr-page-left"], [data-testid="nr-page-right"]'))
    .map(el => el.getBoundingClientRect()).find(r => x >= r.left && x < r.right && y >= r.top && y < r.bottom)
  // The 3D book's fold is not the window's middle: it is where a page ends.
  if (!leaf || (book3dOn() ? Math.min(x - leaf.left, leaf.right - x) : Math.abs(x - innerWidth / 2)) < 3) return null
  const local = columns.find(({ page }) =>
    x >= page.left && x < page.right &&
    y >= page.top && y < page.bottom)
  // A frontispiece has no words. Tie its paper to the opening on the facing leaf.
  const strip = local ?? columns[0]
  if (!strip) return null
  // Several printed elements ignore pointer events. Test their painted area too.
  for (const el of document.querySelectorAll('.nr-folio, .nr-running-head, .nr-opening-vignette, .nr-frontispiece, .nr-head-name, .nr-head-chapter, .nr-primer-line, .nr-end-line, .nr-initial')) {
    if (el.matches('.nr-folio, .nr-head-name, .nr-head-chapter, .nr-primer-line, .nr-end-line, .nr-running-head')) {
      // The heading box spans the whole column. Only its printed text is occupied.
      const range = document.createRange()
      range.selectNodeContents(el)
      if (Array.from(range.getClientRects()).some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) return null
      continue
    }
    const box = el.getBoundingClientRect()
    if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return null
  }
  const lines = linesOf(strip, chapter)
  if (!lines.length || lines.some(l => y >= l.top - 2 && y <= l.bottom + 2 && x >= l.left - 2 && x <= l.right + 2)) return null
  const line = lines.reduce((best, l) => Math.abs(l.mid - y) < Math.abs(best.mid - y) ? l : best)
  return { strip, line, leaf, facing: !local }
}

/** A number already standing beside this line on this side (a note or a saved AI card that starts on it). */
function numberBeside(strip: Strip, line: Line): HTMLElement | null {
  return Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="nr-margin-number"].is-${strip.side}`))
    .find(number => { const box = number.getBoundingClientRect(); return box.width > 0 && box.top >= line.top - 3 && box.top <= line.bottom + 3 }) ?? null
}

/** The page under the pointer belongs to the reading surface, not to a panel, a card, a button or the header. */
function onPage(target: EventTarget | null): boolean {
  const el = target instanceof Element ? target : null
  if (!el || el.closest('[data-testid="lab-word"], [data-testid="lab-opening-word"], img, svg, canvas, button, a, input, textarea, select, [role="button"], [role="dialog"], [contenteditable="true"]')) return false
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
      // With the 3D book the margin at the fold takes a note as well (Anders, 31 Dec 2026).
      const beside = (item: Strip) => (x >= item.left && x < item.right) || (book3dOn() && x >= item.page.left + 3 && x < item.page.right - 3 && (x < item.text.left || x > item.text.right))
      const strip = strips().find(item => beside(item) && y >= item.top - 4 && y <= item.bottom + 4)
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
    const press = (event: PointerEvent) => {
      down = event.button === 0 ? { x: event.clientX, y: event.clientY, pointer: event.pointerType } : null
      // Resolve before LabPassage can capture the pointer and snap blank paper to the nearest word.
      if (down && event.pointerType === 'mouse' && onPage(event.target) && blankPaper(event.clientX, event.clientY, chapterNumber)) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    const click = (event: MouseEvent) => {
      const start = down
      down = null
      if (!start || start.pointer === 'touch' || event.button !== 0 || !onPage(event.target)) return
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP) return
      const selection = window.getSelection?.()
      if (selection && !selection.isCollapsed && selection.toString().trim()) return
      const at = blankPaper(event.clientX, event.clientY, chapterNumber)
      if (!at?.line) return
      event.preventDefault(); event.stopPropagation()
      show(null)
      const beside = numberBeside(at.strip, at.line)
      const box = beside?.getBoundingClientRect()
      if (box && event.clientX >= box.left && event.clientX <= box.right && Math.abs(event.clientY - box.top) < box.height) { beside?.click(); return }
      note.current({ chapterNumber: at.line.chapterNumber, paragraphIndex: at.line.first[0], fromWord: at.line.first[1], endParagraphIndex: at.line.last[0], endWord: at.line.last[1], clickY: event.clientY,
        spreadPoint: { x: (noteMarkX(at.leaf, at.leaf.left + at.leaf.width / 2 < innerWidth / 2 ? 'left' : 'right', event.clientX) - at.leaf.left) / at.leaf.width, dy: (event.clientY - at.line.anchorMid) / at.leaf.height, ...(at.facing ? { facing: true } : {}) } })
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

  // No pencil is drawn beside the line (owner, Anders, 18 Dec 2026: "when you click in the margin in the 2-page spread, you
  // see this small little pencil. Can we just remove that?" ... "I meant remove only the icon. The click should still
  // work."). The pointer is still a hand beside a line (styles.css, `data-nr-margin-note`), and the click starts the note.
  void hover
  return null
}
