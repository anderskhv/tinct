/**
 * Notes on the phone's blank paper (Anders, 25 Dec 2026: "long tap on mobile on blank space on page / margin makes a
 * note icon and opens a note ... key is that the icon shows up in the right spot").
 *
 * Where a press is blank, and where a note's mark stands. The spot is kept as on the spread (labHighlights SpreadPoint):
 * a share of the page's width, and a share of its height from the middle of the nearest line's first word. The word
 * carries the note through a new text size, a turned phone or another device; the mark is then drawn where it was put,
 * unless words have come to stand there: it goes to the margin beside its line, never over the text.
 */
import type { SpreadPoint } from '../../labHighlights'
import type { NrNumbered } from './NrMarginNumbers'

/** The drawn letter is 21 px: half of it, and a little air. */
const HALF = 11
/** A press this near the words is on the words (it selects). */
const NEAR = 10
/** The window the bar and the phone's own edge leave a mark, px. */
const EDGE = 14

export interface PaperSpot { paragraphIndex: number; word: number; lastWord: number; x: number; y: number; point: SpreadPoint }
export interface PaperMark { id: string; x: number; y: number }

interface Page { column: HTMLElement; box: DOMRect; text: DOMRect }

function pageOf(wrap: Element | null | undefined): Page | null {
  const column = wrap?.querySelector<HTMLElement>('[data-testid="nr-text"]')
  if (!wrap || !column) return null
  const box = wrap.getBoundingClientRect(), text = column.getBoundingClientRect()
  return box.width && box.height && text.width ? { column, box, text } : null
}

const wordsOf = (page: Page) => [...page.column.querySelectorAll<HTMLElement>('[data-testid="lab-word"], [data-testid="lab-opening-word"]')]
  .filter(word => Number.isFinite(Number(word.dataset.paragraphIndex ?? NaN)) && Number.isFinite(Number(word.dataset.wordIndex ?? NaN)))
const inView = (page: Page, rect: DOMRect) => rect.width > 0 && rect.height > 0 && rect.bottom > page.box.top + 1 && rect.top < page.box.bottom - 1
const holds = (rect: DOMRect, x: number, y: number, by: number) => x > rect.left - by && x < rect.right + by && y > rect.top - Math.min(by, 4) && y < rect.bottom + Math.min(by, 4)

/** Everything printed near the point: words, headings, links, pictures. */
function printedAt(page: Page, wrap: Element, x: number, y: number): boolean {
  // The page wrap also holds the text laid out unseen, to be measured.
  wrap = page.column.closest('.lab-passage') ?? wrap
  const walk = document.createTreeWalker(wrap, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.nodeValue?.trim()) continue
    range.selectNodeContents(node)
    for (const rect of range.getClientRects()) if (inView(page, rect) && holds(rect, x, y, NEAR)) return true
  }
  return [...wrap.querySelectorAll('img, canvas, svg, button, a, input')].some(el => !el.closest('.lab-highlight-stroke, .nr-slide-layer')
    && holds(el.getBoundingClientRect(), x, y, 0))
}

const clampY = (y: number) => {
  const bar = document.querySelector('.nr-header.is-phone')?.getBoundingClientRect().bottom ?? 0
  return Math.max(bar + EDGE, Math.min(window.innerHeight - EDGE, y))
}

/** Keeps a mark whole on the paper: in a margin when it was put in one, clear of the screen's edge. */
function clampX(page: Page, x: number): number {
  const { left, right } = page.text, width = window.innerWidth
  if (x < left) return Math.max(Math.min(HALF + 1, left / 2), Math.min(left - HALF, x))
  if (x > right) return Math.min(Math.max(width - HALF - 1, (right + width) / 2), Math.max(right + HALF, x))
  return Math.max(HALF + 1, Math.min(width - HALF - 1, x))
}

/** The blank paper under a finger, tied to the nearest line; null on or beside anything printed. */
export function paperSpotAt(wrap: Element | null | undefined, x: number, y: number): PaperSpot | null {
  const page = pageOf(wrap)
  if (!wrap || !page || y !== clampY(y) && Math.abs(y - clampY(y)) > EDGE) return null
  const inMargin = x < page.text.left || x > page.text.right
  if (!inMargin && printedAt(page, wrap, x, y)) return null
  const foot = document.querySelector('.nr-foot.is-phone .nr-progress')?.getBoundingClientRect()
  if (foot?.width && holds(foot, x, y, NEAR)) return null
  const seen = wordsOf(page).flatMap(word => [...word.getClientRects()].filter(rect => inView(page, rect)).map(rect => ({ word, rect, mid: (rect.top + rect.bottom) / 2 })))
  if (!seen.length) return null
  const nearest = seen.reduce((best, at) => Math.abs(at.mid - y) < Math.abs(best.mid - y) ? at : best)
  const place = (word: HTMLElement): [number, number] => [Number(word.dataset.paragraphIndex), Number(word.dataset.wordIndex)]
  const order = (a: HTMLElement, b: HTMLElement) => { const [p, w] = place(a), [q, v] = place(b); return p - q || w - v }
  const line = seen.filter(at => Math.abs(at.mid - nearest.mid) < nearest.rect.height / 2).map(at => at.word).sort(order)
  // The line's first word of its own: one carried over from the line above is drawn from there.
  const first = line.find(word => Math.abs(middleOf(word) - nearest.mid) < nearest.rect.height / 2) ?? line[0]
  const [paragraphIndex, word] = place(first)
  const at = { x: clampX(page, x), y: clampY(y) }
  return { paragraphIndex, word, lastWord: Math.max(...line.map(place).filter(([p]) => p === paragraphIndex).map(([, w]) => w)), ...at,
    point: { x: at.x / window.innerWidth, dy: Math.max(-1, Math.min(1, (at.y - middleOf(first)) / page.box.height)) } }
}

function middleOf(word: HTMLElement): number {
  const rect = word.getClientRects()[0]
  return rect ? (rect.top + rect.bottom) / 2 : 0
}

/**
 * Where a note's word stands: its own box, or, for a verse number folded into a chapter's initial (no width, only its
 * line), the next word drawn on that same line of its paragraph. A word on another page has neither.
 */
function lineRect(words: HTMLElement[], word: HTMLElement, paragraphIndex: number, wordIndex: number): DOMRect | undefined {
  const rects = [...word.getClientRects()]
  const own = rects.find(at => at.width > 0)
  if (own || !rects[0]?.height) return own
  const line = rects[0], mid = (line.top + line.bottom) / 2
  return words.filter(el => Number(el.dataset.paragraphIndex) === paragraphIndex && Number(el.dataset.wordIndex) > wordIndex)
    .sort((a, b) => Number(a.dataset.wordIndex) - Number(b.dataset.wordIndex))
    .map(el => [...el.getClientRects()].find(at => at.width > 0))
    .find(at => at && Math.abs((at.top + at.bottom) / 2 - mid) < Math.max(line.height, at.height) / 2)
}

/** A note on no words: one made on blank paper, or in the margin of the desktop. */
export const isPaperNote = (item: Pick<NrNumbered, 'paragraphIndex' | 'endParagraphIndex' | 'fromWord' | 'toWord'>) =>
  item.paragraphIndex === item.endParagraphIndex && item.fromWord === item.toWord

/** Where the marks of this page's notes stand, in the window. `wrap` may be the page beside this one, laid out for a picture. */
export function placePaperNotes(wrap: Element | null | undefined, items: readonly NrNumbered[]): PaperMark[] {
  if (!items.length) return []
  const page = pageOf(wrap)
  if (!page) return []
  const words = wordsOf(page)
  const marks: PaperMark[] = []
  let rects: DOMRect[] | undefined
  for (const item of items) {
    const word = words.find(el => Number(el.dataset.paragraphIndex) === item.paragraphIndex && Number(el.dataset.wordIndex) === item.fromWord)
    const rect = word && lineRect(words, word, item.paragraphIndex, item.fromWord)
    if (!word || !rect || !inView(page, rect)) continue
    const mid = (rect.top + rect.bottom) / 2, point = item.spreadPoint
    // A spot on a picture's page has no page of its own here.
    let x = point && !point.facing ? clampX(page, point.x * window.innerWidth) : clampX(page, window.innerWidth)
    let y = clampY(point && !point.facing ? mid + point.dy * page.box.height : mid)
    rects ??= words.flatMap(el => [...el.getClientRects()]).filter(at => inView(page, at))
    // As wide as the letter: half of it over a word is over the word.
    if (rects.some(at => x + HALF - 3 > at.left && x - HALF + 3 < at.right && y > at.top && y < at.bottom)) {
      x = clampX(page, x < window.innerWidth / 2 ? 0 : window.innerWidth)
      // Beside its own line when that line has moved from where it was.
      if (Math.abs(y - mid) > rect.height) y = clampY(mid)
    }
    while (marks.some(at => Math.abs(at.x - x) < HALF && Math.abs(at.y - y) < HALF * 1.6)) y += HALF * 2
    marks.push({ id: item.id, x, y: clampY(y) })
  }
  return marks
}

/** The reader's mark for a note: a longhand letter (as in the spread's margin, NrMarginNumbers). */
const LETTER = '<svg class="nr-longhand" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M1 22Q14 19 22 8C27 1 16 5 11 16C6 27 17 21 20 17C17 22 21 22 30 18" stroke-width="1.45"/><path d="M17 9Q8 17 12 22M20 17Q18 21 22 21" stroke-width="2.55"/></svg>'

/** The marks printed on a page's picture (NrPageSlide), so they turn with it. `top`: the picture's own top in the window. */
export function printPaperNotes(wrap: Element, items: readonly NrNumbered[], top: number): HTMLElement[] {
  return placePaperNotes(wrap, items).map(mark => {
    const letter = document.createElement('span')
    letter.className = 'nr-paper-note'
    letter.innerHTML = LETTER
    Object.assign(letter.style, { position: 'absolute', left: `${mark.x}px`, top: `${mark.y - top}px` })
    return letter
  })
}
export const NR_PAPER_LETTER = LETTER
