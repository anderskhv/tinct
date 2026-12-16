/**
 * Drag a note to another line (Anders, 16 Dec 2026, on the note card: "you should also be able to drag and drop them").
 *
 * A note is picked up by its line in the margin reader's notes column, by its number on the spread, or by its card's
 * label row. A mouse or pen picks it up once it has moved a few pixels; a finger by holding it still for a moment
 * (a long press) and then moving. While it is carried a thin line in the accent stands at the top of the text line it
 * would land on; let go over a line of this chapter's text and the note re-attaches there (`onDrop`). Escape, or
 * letting go anywhere that is not a line of the text, puts it back where it was.
 *
 * Nothing is saved here: the caller rewrites the mark's own range (book, chapter, paragraph and words are fields the
 * mark already has), so a moved note syncs as any edit to it does.
 */

export interface NoteDropLine {
  paragraphIndex: number
  /** The line's first and last word in that paragraph (the last inclusive). */
  fromWord: number
  lastWord: number
  /** The line's words as shown. */
  text: string
}

interface Line extends NoteDropLine { top: number; bottom: number; left: number; right: number; words: string[] }

const MOVE_SLOP = 5
const HOLD_MS = 380
const HOLD_SLOP = 8

/** The lines of this chapter's text on screen, top to bottom per column, each within one paragraph. */
function linesOf(chapterNumber: number): Line[] {
  const lines: Line[] = []
  for (const column of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nr-text"]'))) {
    const box = column.getBoundingClientRect()
    if (!box.width || !box.height) continue
    let current: Line | null = null
    for (const word of Array.from(column.querySelectorAll<HTMLElement>('[data-testid="lab-word"]'))) {
      if (Number(word.closest('[data-chapter]')?.getAttribute('data-chapter') ?? chapterNumber) !== chapterNumber) continue
      const p = Number(word.dataset.paragraphIndex), w = Number(word.dataset.wordIndex)
      if (!Number.isFinite(p) || !Number.isFinite(w)) continue
      const rect = word.getClientRects()[0]
      if (!rect || !rect.width || rect.bottom < 0 || rect.top > window.innerHeight) continue
      if (current && current.paragraphIndex === p && Math.abs(rect.top - current.top) < rect.height / 2) {
        current.lastWord = w
        current.words.push(word.textContent ?? '')
        current.bottom = Math.max(current.bottom, rect.bottom)
        continue
      }
      current = { paragraphIndex: p, fromWord: w, lastWord: w, text: '', words: [word.textContent ?? ''], top: rect.top, bottom: rect.bottom, left: box.left, right: box.right }
      lines.push(current)
    }
  }
  return lines
}

/** The line a point lands on: on a line's height (or within half a line of it), in the column nearest the point
 * across (the spread's two pages; the margin reader's notes column carries to its sheet), at most REACH px from it. */
const REACH = 500
function lineAt(lines: readonly Line[], x: number, y: number): Line | null {
  const target = document.elementFromPoint(x, y)
  if (target?.closest('[data-testid="nr-header"], [data-testid="nr-panel"]')) return null
  let best: Line | null = null
  let bestScore = Infinity
  for (const line of lines) {
    const across = x < line.left ? line.left - x : x > line.right ? x - line.right : 0
    if (across > REACH) continue
    const down = y < line.top - 2 ? line.top - 2 - y : y > line.bottom + 2 ? y - line.bottom - 2 : 0
    if (down > (line.bottom - line.top) / 2) continue
    // The column first, then the line.
    const score = across * 1000 + down
    if (score < bestScore) { best = line; bestScore = score }
  }
  return best
}

export interface NoteDragOptions {
  chapterNumber: number
  /** Let go over a line: re-attach the note there. */
  onDrop: (line: NoteDropLine) => void
  /** The drag started (the pick-up threshold was passed). */
  onStart?: () => void
  /** The drag ended, dropped or put back. */
  onEnd?: () => void
}

let active: (() => void) | null = null

/**
 * Begin watching a press on a note's handle. Returns nothing; the press becomes a drag only past the threshold, so a
 * plain click still clicks. A click that ends a drag is swallowed.
 */
export function startNoteDrag(event: PointerEvent | { pointerId: number; pointerType: string; clientX: number; clientY: number; button: number }, options: NoteDragOptions) {
  if (event.button > 0) return
  active?.()
  const touch = event.pointerType === 'touch'
  const x0 = event.clientX, y0 = event.clientY
  let dragging = false
  let held = !touch
  let lines: Line[] = []
  const host = document.querySelector<HTMLElement>('.lab[data-new-reader="1"]') ?? document.body
  const drop = document.createElement('div')
  drop.className = 'nr-note-drop'
  drop.setAttribute('data-testid', 'nr-note-drop')
  drop.setAttribute('aria-hidden', 'true')
  const hold = touch ? window.setTimeout(() => { held = true; begin() }, HOLD_MS) : 0

  const show = (line: Line | null) => {
    if (!line) { drop.hidden = true; return }
    drop.hidden = false
    drop.style.left = `${line.left - 6}px`
    drop.style.width = `${line.right - line.left + 12}px`
    drop.style.top = `${line.top - 2}px`
  }
  function begin() {
    if (dragging) return
    dragging = true
    lines = linesOf(options.chapterNumber)
    drop.hidden = true
    host.appendChild(drop)
    document.documentElement.setAttribute('data-nr-note-dragging', '')
    getSelection()?.removeAllRanges()
    options.onStart?.()
  }
  const move = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return
    const dx = next.clientX - x0, dy = next.clientY - y0
    if (!dragging) {
      if (!held) { if (Math.hypot(dx, dy) > HOLD_SLOP) finish(false); return }
      if (Math.hypot(dx, dy) < MOVE_SLOP) return
      begin()
    }
    next.preventDefault()
    show(lineAt(lines, next.clientX, next.clientY))
  }
  const up = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return
    if (dragging) {
      next.preventDefault()
      const line = lineAt(lines, next.clientX, next.clientY)
      finish(true)
      if (line) options.onDrop({ paragraphIndex: line.paragraphIndex, fromWord: line.fromWord, lastWord: line.lastWord, text: line.words.join(' ').replace(/\s+/g, ' ').trim() })
      return
    }
    finish(false)
  }
  const key = (next: KeyboardEvent) => {
    if (next.key !== 'Escape' || !dragging) return
    next.preventDefault(); next.stopImmediatePropagation()
    finish(true)
  }
  // A drag's own click (mouseup → click) must not open or close anything.
  const swallow = (next: MouseEvent) => { next.preventDefault(); next.stopPropagation(); next.stopImmediatePropagation() }
  const noTouchScroll = (next: TouchEvent) => { if (dragging) next.preventDefault() }
  function finish(wasDrag: boolean) {
    window.clearTimeout(hold)
    window.removeEventListener('pointermove', move, true)
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('pointercancel', cancel, true)
    window.removeEventListener('keydown', key, true)
    window.removeEventListener('touchmove', noTouchScroll, true)
    drop.remove()
    document.documentElement.removeAttribute('data-nr-note-dragging')
    if (active === stop) active = null
    if (wasDrag) {
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 0)
      options.onEnd?.()
    }
  }
  const cancel = () => finish(dragging)
  const stop = () => finish(dragging)
  active = stop
  window.addEventListener('pointermove', move, { capture: true, passive: false })
  window.addEventListener('pointerup', up, { capture: true, passive: false })
  window.addEventListener('pointercancel', cancel, true)
  window.addEventListener('keydown', key, true)
  window.addEventListener('touchmove', noTouchScroll, { capture: true, passive: false })
}
