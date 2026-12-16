/**
 * The leather book's one lazy entry (Anders, 16 Dec 2026): LabApp imports this module, and only this, when a leather-book
 * motion is needed, so the eager bundle carries one small hook per step (S1 V2 ≤ 120 KB). Steps 4b (Book opening) and
 * 6 (phone opening) add their exports here.
 */
import { mountScrollMode, rollerLeather } from './scrollMode'

/** What LabApp hands over, read when Scroll mode mounts. */
export interface DelightReader {
  book: { bookId?: string | null; chapterNumber: number; chapters: ReadonlyArray<{ number: number; title: string }> }
  cloth: { top: string; bottom: string } | null
  /** The reader is at the book's first chapter. */
  start: boolean
  reducedMotion: boolean
}

/** The unroll plays once per page, for a book opened at its start; a returning reader goes straight to the page. */
let arrived = false

/** Scroll mode (step 5) on the desktop margin reader; returns its teardown. */
export function scrollMode(root: HTMLElement, reader: DelightReader): () => void {
  const scroller = root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface] [data-testid="continuous-reader"]')
  const fresh = !arrived && reader.start && (scroller?.scrollTop ?? 0) < 400
  arrived = true
  const cloth = reader.cloth ?? { top: '#3f4b3a', bottom: '#2f3a2b' }
  const book = reader.book
  const mounted = mountScrollMode(root, {
    colour: rollerLeather(book.bookId || null, cloth.top, cloth.bottom),
    nextTitle: number => {
      const at = book.chapters.findIndex(chapter => chapter.number === (Number.isFinite(number) ? number : book.chapterNumber))
      return at >= 0 && at + 1 < book.chapters.length ? book.chapters[at + 1].title : null
    },
    arrive: fresh && !reader.reducedMotion ? 'unroll' : 'none',
    reducedMotion: reader.reducedMotion,
  })
  return () => mounted.destroy()
}
