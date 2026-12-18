/**
 * Drag a note to another line (Anders, 16 Dec 2026, on the note card: "you should also be able to drag and drop them").
 *
 * A note is picked up by its line in the margin reader's notes column, by its number on the spread, or by its card's
 * label row. A mouse or pen picks it up once it has moved a few pixels; a finger by holding it still for a moment
 * (a long press) and then moving. While it is carried the note itself follows the pointer (`carry`): by its transform
 * alone, once a frame, with nothing measured on the way (owner feedback 18 Dec 2026: "Dragging notes up/down should not
 * have a horizontal line that follows in the text, and rn it feels laggy and slow"; the 2px line that marked the landing
 * line is gone). Let go over a line of this chapter's text and the note re-attaches there (`onDrop`) and settles into
 * its place; Escape, or letting go anywhere that is not a line of the text, lets it glide back where it was.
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

/** The lines of this chapter's text beside the height `y`, top to bottom per column, each within one paragraph: only
 *  the paragraphs that reach that height are measured (a chapter's every word was, which made letting go slow). */
function linesOf(chapterNumber: number, y: number): Line[] {
  const lines: Line[] = []
  for (const column of Array.from(document.querySelectorAll<HTMLElement>('[data-testid="nr-text"]'))) {
    const box = column.getBoundingClientRect()
    if (!box.width || !box.height) continue
    let current: Line | null = null
    const near = Array.from(column.querySelectorAll<HTMLElement>('[data-testid="nr-paragraph"]')).filter(paragraph => {
      const at = paragraph.getBoundingClientRect()
      return at.height > 0 && at.top - 40 <= y && at.bottom + 40 >= y
    })
    for (const word of near.flatMap(paragraph => Array.from(paragraph.querySelectorAll<HTMLElement>('[data-testid="lab-word"]')))) {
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
  /** What is carried with the pointer: the note's line, its number or its card. */
  carry?: HTMLElement | null
  /** It moves down and up only (the margin reader's notes column). */
  axis?: 'y'
}

const SETTLE = 'transform 180ms cubic-bezier(.2, .8, .2, 1)'
const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-eink') === 'true'

/** Let go: from where it was dropped, the carried element glides to where it now stands (its new line, or back). */
function settle(el: HTMLElement, moved: boolean, rest: { top: number; left: number }) {
  const done = () => { el.style.transition = ''; el.style.transform = ''; el.style.willChange = ''; el.removeAttribute('data-nr-carried') }
  if (!el.isConnected || still()) { done(); return }
  const from = el.getBoundingClientRect()
  // A dropped note's new place is drawn by the reader (the drop is saved through its store): for a few frames, wait
  // for it; the transform keeps the note where it was let go meanwhile.
  let tries = moved ? 8 : 0
  const glide = () => {
    if (!el.isConnected) return
    const held = el.style.transform
    el.style.transition = 'none'
    el.style.transform = ''
    const to = el.getBoundingClientRect()
    const dx = from.left - to.left, dy = from.top - to.top
    if (tries-- > 0 && held && to.top === rest.top && to.left === rest.left) { el.style.transform = held; requestAnimationFrame(glide); return }
    if (Math.abs(dx) < .5 && Math.abs(dy) < .5) { done(); return }
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
    void el.offsetHeight
    el.style.transition = SETTLE
    el.style.transform = 'translate3d(0, 0, 0)'
    window.setTimeout(done, 220)
  }
  requestAnimationFrame(glide)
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
  const carry = options.carry ?? null
  let frame = 0
  let at = { x: x0, y: y0 }
  /** Where the carried element stood when it was picked up. */
  let rest = { top: 0, left: 0 }
  const veil = document.createElement('div')
  const hold = touch ? window.setTimeout(() => { held = true; begin() }, HOLD_MS) : 0

  // Once a frame, the transform alone: nothing is read from the page while the note is carried.
  const follow = () => {
    frame = 0
    if (carry) carry.style.transform = `translate3d(${options.axis === 'y' ? 0 : at.x - x0}px, ${at.y - y0}px, 0)`
  }
  function begin() {
    if (dragging) return
    dragging = true
    // Read first, then write: nothing is laid out again for the pick-up.
    if (carry) { const box = carry.getBoundingClientRect(); rest = { top: box.top, left: box.left }; carry.style.transition = 'none'; carry.style.willChange = 'transform'; carry.setAttribute('data-nr-carried', '') }
    // The grabbing hand over the whole window, by one layer (a rule on every element restyled the whole book).
    veil.className = 'nr-note-drag-veil'
    veil.setAttribute('aria-hidden', 'true')
    ;(document.querySelector('.lab[data-new-reader="1"]') ?? document.body).appendChild(veil)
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
    at = { x: next.clientX, y: next.clientY }
    if (!frame) frame = requestAnimationFrame(follow)
  }
  const up = (next: PointerEvent) => {
    if (next.pointerId !== event.pointerId) return
    if (dragging) {
      next.preventDefault()
      // The text's lines are read once, when the note is let go.
      veil.remove()
      const line = lineAt(linesOf(options.chapterNumber, next.clientY), next.clientX, next.clientY)
      at = { x: next.clientX, y: next.clientY }
      cancelAnimationFrame(frame)
      follow()
      finish(true, !!line)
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
  const noSelect = (next: Event) => { if (dragging) next.preventDefault() }
  function finish(wasDrag: boolean, moved = false) {
    window.clearTimeout(hold)
    cancelAnimationFrame(frame)
    veil.remove()
    window.removeEventListener('selectstart', noSelect, true)
    if (carry && dragging) settle(carry, moved, rest)
    window.removeEventListener('pointermove', move, true)
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('pointercancel', cancel, true)
    window.removeEventListener('keydown', key, true)
    window.removeEventListener('touchmove', noTouchScroll, true)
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
  window.addEventListener('selectstart', noSelect, true)
}
