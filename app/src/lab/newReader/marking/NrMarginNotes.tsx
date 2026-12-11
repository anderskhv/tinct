/**
 * The notes column of the margin reader and of the phone held sideways (DESIGN-RULES.md 6.4, 5.5; INTERACTION.md
 * R-107, R-108; frames F018, F026, F027): beside the sheet, each saved note and AI card closed to its number, its kind
 * and its first words, level with its passage. Yours gold and in italic, the AI's pale and on one line. Numbered from 1
 * in each chapter in reading order, yours and the AI's in one sequence (numberMarks). A click opens the card.
 *
 * Where (measurements.md "Margin reader"): the column starts 30px right of the sheet and is 300px wide (narrower when the
 * window is: it keeps 22px from the window's edge); a closed note's top is its passage's first line box top − 2px; its
 * number hangs 24px left of the column; its text starts 16px inside. A note that would overlap the one above moves down.
 */
import { useLayoutEffect, useState } from 'react'

export interface NrMarginNoteItem {
  id: string
  kind: 'note' | 'ai'
  number: number
  /** "your note", or the AI card's kind ("explain", "ask" …). */
  label: string
  text: string
  chapterNumber: number
  paragraphIndex: number
  fromWord: number
}

interface Placed { top: number; left: number; width: number; height: number }
interface Box { top: number; bottom: number; left: number; right: number }

function openCardBox(): Box | null {
  const card = Array.from(document.querySelectorAll<HTMLElement>('.lab[data-new-reader="1"] .nr-card.is-column')).find(el => el.getClientRects().length)
  if (!card) return null
  const { top, bottom, left, right } = card.getBoundingClientRect()
  return { top, bottom, left, right }
}

function sameBox(next: Box | null) {
  return (current: Box | null) => current && next && Math.abs(current.top - next.top) < .5 && Math.abs(current.bottom - next.bottom) < .5
    && Math.abs(current.left - next.left) < .5 && Math.abs(current.right - next.right) < .5 ? current : !current && !next ? current : next
}

const GAP = 8

function place(items: readonly NrMarginNoteItem[], heights: Map<string, number>, fallback = 40): Map<string, Placed> {
  const out = new Map<string, Placed>()
  let floor = -Infinity
  for (const item of items) {
    const word = Array.from(document.querySelectorAll<HTMLElement>(`[data-testid="nr-paragraph"][data-chapter="${item.chapterNumber}"] [data-testid="lab-word"][data-paragraph-index="${item.paragraphIndex}"][data-word-index="${item.fromWord}"]`))
      .find(el => el.getClientRects().length)
    if (!word) continue
    const line = word.getClientRects()[0]
    const sheet = word.closest<HTMLElement>('[data-testid="nr-sheet"]')?.getBoundingClientRect()
      ?? word.closest<HTMLElement>('[data-testid="nr-text"]')?.getBoundingClientRect()
    if (!sheet) continue
    const left = sheet.right + 30
    const width = Math.max(0, Math.min(300, window.innerWidth - 22 - left))
    const top = Math.max(line.top - 2, floor)
    const height = heights.get(item.id) ?? fallback
    out.set(item.id, { top, left, width, height })
    floor = top + height + GAP
  }
  return out
}

/** `bare`: the phone held sideways has room for the numbers only (F026, F027): each number level with its passage,
 * 30px right of the sheet. */
export function NrMarginNotes({ items, onOpen, openId, openNew = false, bare = false }: { items: readonly NrMarginNoteItem[]; onOpen: (id: string) => void; openId?: string | null; /** S4: the open card is a new AI card, not one opened again (F096). */ openNew?: boolean; bare?: boolean }) {
  const [placed, setPlaced] = useState<Map<string, Placed>>(new Map())
  // The AI card open in the column (S4, rule 6.6) is drawn in the page's layer, under this column: a note it covers
  // would paint over it and take the clicks meant for it (read-through 10 Dec 2026, bug 1: its × could not be clicked).
  const [cover, setCover] = useState<Box | null>(null)
  const key = items.map(item => `${item.id}:${item.number}:${item.chapterNumber}:${item.paragraphIndex}:${item.fromWord}:${item.text.length}`).join(',')
  useLayoutEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const heights = new Map<string, number>()
      for (const item of items) {
        const el = document.querySelector<HTMLElement>(`[data-testid="nr-margin-note"][data-anchor="${CSS.escape(item.id)}"]`)
        if (el) heights.set(item.id, el.offsetHeight)
      }
      const got = place(items, heights, bare ? 6 : 40)
      setPlaced(current => {
        if (current.size === got.size && [...got].every(([id, at]) => { const was = current.get(id); return was && was.top === at.top && was.left === at.left && was.width === at.width && was.height === at.height })) return current
        return got
      })
      setCover(sameBox(openCardBox()))
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure) }
    measure()
    const late = window.setTimeout(schedule, 150)
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    document.fonts?.addEventListener?.('loadingdone', schedule)
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null
    document.querySelectorAll('[data-testid="nr-text"]').forEach(column => observer?.observe(column))
    return () => {
      cancelAnimationFrame(frame); window.clearTimeout(late)
      document.removeEventListener('scroll', schedule, { capture: true })
      window.removeEventListener('resize', schedule)
      document.fonts?.removeEventListener?.('loadingdone', schedule)
      observer?.disconnect()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  // While the column is drawn, production's folded rail items give way to it (styles.css).
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.nrMarginNotes = '1'
    return () => { delete root.dataset.nrMarginNotes }
  }, [])
  // Text arriving, a theme or a size change move the lines: measure again after each render, once.
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      const heights = new Map<string, number>()
      for (const item of items) {
        const el = document.querySelector<HTMLElement>(`[data-testid="nr-margin-note"][data-anchor="${CSS.escape(item.id)}"]`)
        if (el) heights.set(item.id, el.offsetHeight)
      }
      const got = place(items, heights, bare ? 6 : 40)
      setPlaced(current => [...got].every(([id, at]) => { const was = current.get(id); return was && was.top === at.top && was.left === at.left && was.width === at.width && was.height === at.height }) && current.size === got.size ? current : got)
      setCover(sameBox(openCardBox()))
    })
    return () => cancelAnimationFrame(frame)
  })
  return (
    // The column moves with the text: a note at the window's edge is cut there as its line is (F018 draws note 5 cut at
    // the foot), so its clipping is designed (COMPARE.md § 9, data-audit).
    <div className="nr-margin-notes" data-testid="nr-margin-notes" data-audit="clip-ok">
      {items.map(item => {
        const at = placed.get(item.id)
        // A note outside the window is not compared (it has no place a picture could show), nor a new AI card's line
        // while that card stands in its place (F096).
        const covered = !!at && !!cover && !(openId === item.id && item.kind === 'ai') && at.top < cover.bottom && at.top + at.height > cover.top
          && at.left < cover.right && at.left + at.width > cover.left
        const shown = !!at && at.top < window.innerHeight && at.top > -200 && !(openId === item.id && item.kind === 'ai' && openNew) && !covered
        if (bare) return (
          <button type="button" key={item.id} className={`nr-margin-number is-right is-${item.kind === 'note' ? 'mine' : 'ai'}${openId === item.id ? ' is-open' : ''}${openId === item.id && openNew ? ' is-new' : ''}${covered ? ' is-covered' : ''}`}
            data-testid="nr-margin-number" data-number={item.number} data-kind={item.kind} data-compare={shown ? 'anchored' : undefined} data-anchor={item.id}
            style={at ? { left: at.left, top: at.top + 7 } : { left: 0, top: -9999, visibility: 'hidden' }}
            onClick={() => onOpen(item.id)}>{item.number}</button>
        )
        return (
          <button type="button" key={item.id} className={`nr-margin-note is-${item.kind === 'note' ? 'mine' : 'ai'}${openId === item.id ? ' is-open' : ''}${openId === item.id && openNew ? ' is-new' : ''}${covered ? ' is-covered' : ''}`}
            data-testid="nr-margin-note" data-number={item.number} data-kind={item.kind} data-compare={shown ? 'anchored' : undefined} data-anchor={item.id}
            style={at ? { top: at.top, left: at.left, width: at.width } : { top: -9999, left: 0, width: 300, visibility: 'hidden' }}
            onClick={() => onOpen(item.id)}>
            <span className="nr-margin-note-number" data-testid="nr-margin-number" data-number={item.number} data-kind={item.kind}>{item.number}</span>{' '}
            <span className="nr-margin-note-label">{item.label}</span>{' '}
            <span className="nr-margin-note-text">{item.text}</span>
          </button>
        )
      })}
    </div>
  )
}
