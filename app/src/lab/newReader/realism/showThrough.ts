/**
 * Show-through on the desktop two-page spread (owner feedback 18 Dec 2026: "how cool is it that on a white or mostly
 * white page you can see the letters slightly behind it"; his pick: "I like whisper", the faintest, 4.5 %; "no show
 * through on phone or scroll read - only two page").
 *
 * Each page of the spread carries a small canvas under its text (`.nr-ghost`, NrSpreadBook) with the print of the page
 * on the other side of its leaf: for the left-hand page the right-hand page of the spread before, for the right-hand
 * page the left-hand page of the spread after. The print is drawn once when the spread has settled, mirrored, at one
 * canvas pixel per CSS pixel and a little soft, in the theme's ink, and shown at 4.5 %. Nothing is live: a turn clears
 * the canvases (the turning leaf's copies of a page never have a print), and they are drawn again in idle time after it.
 *
 * Where the print comes from:
 *   - a text page: the reverse page's own words (the paginator's page: its paragraphs' word ranges), set again in the
 *     page's type and measure, justified. The line breaks are this drawing's, not the real page's: no layout of a page
 *     that is not on screen is made or kept;
 *   - the blank page facing chapter 1: the title page, which is the other side of that leaf, as it stood when the reader
 *     saw it (its words where they stood, remembered per book for the session).
 * Where there is none: White and Paper only (not Dark, not e-ink), the spread only (not Compare, the margin reader,
 * Scroll or the phone), and a page whose reverse is not known (the other side of a chapter's first or last leaf when
 * that is another chapter) stays plain.
 */
import { chapterPageSegments, segmentWordTexts, tokenizeHearingWords, type ChapterHearingPage } from '../../labHearing'

/** What the paginator shows on this spread: its pages, the page on the left (or, with `right`, alone on the right). */
export interface NrThrough {
  pages: ChapterHearingPage[]
  index: number
  paragraphs: string[]
  /** `pages[index]` stands on the right-hand page (a chapter opening on the right). */
  right: boolean
  /** The left-hand page is the blank one facing chapter 1: the back of the title page. */
  first: boolean
}

/** The whisper: how strong the print shows (the review's option A). */
export const SHOW_THROUGH_ALPHA = 0.045

type Line = { text: string; x: number; y: number; font: string; spacing: string }
const titles = new Map<string, { w: number; h: number; lines: Line[] }>()

/** The paragraphs of one page, each its words. */
export function pageWords(page: ChapterHearingPage | undefined, paragraphs: string[]): string[][] {
  if (!page) return []
  return chapterPageSegments(page).map(segment => segmentWordTexts(tokenizeHearingWords(paragraphs[segment.paragraphIndex] ?? ''), segment).map(word => word.text).filter(Boolean))
    .filter(words => words.length > 0)
}

/** Which page lies behind each page of the spread (an index into `pages`, 'title', or null: not known, or blank). */
export function reversePages(t: NrThrough): { left: number | 'title' | null; right: number | null } {
  const has = (i: number) => (i >= 0 && i < t.pages.length ? i : null)
  if (t.right) return { left: t.first ? 'title' : null, right: has(t.index + 1) }
  return { left: has(t.index - 1), right: t.index + 1 < t.pages.length ? has(t.index + 2) : null }
}

function context(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  if (canvas.width !== w) canvas.width = w
  if (canvas.height !== h) canvas.height = h
  const x = canvas.getContext('2d')
  if (!x) return null
  x.setTransform(1, 0, 0, 1, 0, 0)
  x.clearRect(0, 0, w, h)
  // Mirrored: the print is seen from behind. A little soft where the browser can (Safari has no canvas filter: there
  // the print is as sharp as one canvas pixel per CSS pixel is).
  x.setTransform(-1, 0, 0, 1, w, 0)
  try { x.filter = 'blur(0.45px)' } catch { /* no canvas filter */ }
  return x
}

/** Clears a page's print. */
export function clearPrint(canvas: HTMLCanvasElement | null): void {
  if (!canvas || !canvas.width) return
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
  canvas.width = 0
  delete canvas.dataset.print
}

/**
 * Sets `paragraphs` again in `box` (CSS px in the page, as the reverse page holds it) and draws them mirrored. `type`:
 * the page's own type. `top`: how far down the block the text begins (a chapter's first page begins under its head).
 */
export function drawTextPrint(canvas: HTMLCanvasElement, size: { w: number; h: number }, box: { x: number; y: number; w: number; h: number },
  paragraphs: string[][], type: { font: string; lineHeight: number; indent: number; ink: string }, top = 0): boolean {
  const x = context(canvas, Math.round(size.w), Math.round(size.h))
  if (!x || !paragraphs.length) return false
  x.font = type.font
  x.fillStyle = type.ink
  x.textBaseline = 'alphabetic'
  const space = x.measureText(' ').width
  let y = box.y + top + type.lineHeight * 0.74
  const foot = box.y + box.h
  for (const [p, words] of paragraphs.entries()) {
    let line: Array<{ word: string; w: number }> = [], used = 0, first = true
    const flush = (last: boolean) => {
      if (!line.length || y > foot) return
      const indent = first && p > 0 ? type.indent : 0
      const gap = last || line.length < 2 ? space : Math.min(space * 2.2, (box.w - indent - line.reduce((sum, item) => sum + item.w, 0)) / (line.length - 1))
      let at = box.x + indent
      for (const item of line) { x.fillText(item.word, at, y); at += item.w + gap }
      y += type.lineHeight
      line = []; used = 0; first = false
    }
    for (const word of words) {
      const w = x.measureText(word).width
      const indent = first && p > 0 ? type.indent : 0
      if (line.length && used + space + w > box.w - indent) flush(false)
      line.push({ word, w }); used += (line.length > 1 ? space : 0) + w
      if (y > foot) break
    }
    flush(true)
    if (y > foot) break
  }
  canvas.dataset.print = 'text'
  return true
}

/** Remembers the title page as it stands (`page`: its page's box; `title`: the element that holds its words). */
export function rememberTitlePage(bookId: string, page: HTMLElement, title: HTMLElement): void {
  const box = page.getBoundingClientRect()
  if (box.width <= 0 || box.height <= 0) return
  const lines: Line[] = []
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? ''
    const parent = node.parentElement
    if (!text.trim() || !parent) continue
    const style = getComputedStyle(parent)
    if (style.visibility === 'hidden' || style.display === 'none' || parseFloat(style.opacity) === 0) continue
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const upper = style.textTransform === 'uppercase'
    for (const match of text.matchAll(/\S+/g)) {
      range.setStart(node, match.index); range.setEnd(node, match.index + match[0].length)
      const r = range.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) continue
      lines.push({ text: upper ? match[0].toUpperCase() : match[0], x: r.left - box.left, y: r.top - box.top + r.height / 2, font, spacing: style.letterSpacing === 'normal' ? '0px' : style.letterSpacing })
    }
  }
  if (lines.length) titles.set(bookId, { w: box.width, h: box.height, lines })
}

/** Draws the remembered title page of `bookId`, mirrored, on the blank page that is its other side. */
export function drawTitlePrint(canvas: HTMLCanvasElement, size: { w: number; h: number }, bookId: string, ink: string): boolean {
  const title = titles.get(bookId)
  if (!title || Math.abs(title.w - size.w) > 2 || Math.abs(title.h - size.h) > 2) return false
  const x = context(canvas, Math.round(size.w), Math.round(size.h))
  if (!x) return false
  x.fillStyle = ink
  x.textBaseline = 'middle'
  for (const line of title.lines) {
    x.font = line.font
    ;(x as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = line.spacing
    x.fillText(line.text, line.x, line.y)
  }
  canvas.dataset.print = 'title'
  return true
}
