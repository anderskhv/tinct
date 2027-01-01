/**
 * The leather book's one lazy entry (steps 4b–6; Anders, 16 Dec 2026): LabApp imports this module, and only this, when a
 * leather-book motion is needed, so the eager bundle carries one small hook per step (S1 V2 ≤ 120 KB).
 */
import { parseBibleChapterTitle } from '../../labSource'
import { mountScrollMode, rollerLeather } from './scrollMode'

/** What LabApp hands over, read when Scroll mode mounts. */
export interface DelightReader {
  book: { bookId?: string | null; chapterNumber: number; chapters: ReadonlyArray<{ number: number; title: string }> }
  cloth: { top: string; bottom: string } | null
  /** The reader is at the book's first chapter. */
  start: boolean
  reducedMotion: boolean
  /** Reached by a switch from another layout of the same book on this page (Book, Compare): the page is there, no unroll. */
  switched?: boolean
}

/** The unroll plays once per page, for a book opened at its start; a returning reader goes straight to the page. */
let arrived = false

/** Scroll mode (step 5) on the desktop margin reader; returns its teardown. */
export function scrollMode(root: HTMLElement, readerOrGet: DelightReader | (() => DelightReader)): () => void {
  // Read again at each use: the chapter list is provisional while the book loads (a snapshot would name one chapter the last).
  const live = (): DelightReader => typeof readerOrGet === 'function' ? readerOrGet() : readerOrGet
  const reader = live()
  const scroller = root.querySelector<HTMLElement>('.lab-page-wrap[data-nr-surface] [data-testid="continuous-reader"]')
  const fresh = !arrived && !reader.switched && reader.start && (scroller?.scrollTop ?? 0) < 400
  arrived = true
  const cloth = reader.cloth ?? { top: '#3f4b3a', bottom: '#2f3a2b' }
  // Set before Scroll mode's own attribute, in the same task: the title page's reveal never starts (scrollMode.css).
  if (reader.switched) root.setAttribute('data-nr-scroll-switch', '')
  const mounted = mountScrollMode(root, {
    colour: rollerLeather(reader.book.bookId || null, cloth.top, cloth.bottom),
    nextBook: number => {
      const book = live().book
      if (book.bookId !== 'bible') return null
      const at = book.chapters.findIndex(c => c.number === (Number.isFinite(number) ? number : book.chapterNumber))
      const next = at >= 0 && book.chapters[at + 1]
      if (!next) return null
      const title = parseBibleChapterTitle(next.title)
      return title.chapter === '1' ? title.book : null
    },
    nextTitle: number => {
      const book = live().book
      const at = book.chapters.findIndex(chapter => chapter.number === (Number.isFinite(number) ? number : book.chapterNumber))
      return at >= 0 && at + 1 < book.chapters.length ? book.chapters[at + 1].title : null
    },
    bookStart: number => {
      const book = live().book
      return book.chapters.length > 0 && book.chapters[0].number === (Number.isFinite(number) ? number : book.chapterNumber)
    },
    // The chapter just read is the book's last: only then does the scroll end in a roller.
    bookEnd: number => {
      const book = live().book
      const at = book.chapters.findIndex(chapter => chapter.number === (Number.isFinite(number) ? number : book.chapterNumber))
      return at >= 0 && at + 1 >= book.chapters.length
    },
    arrive: fresh && !reader.reducedMotion ? 'unroll' : 'none',
    reducedMotion: reader.reducedMotion,
  })
  // The chapter list fills in after the book opens: the lower roller is then asked for again (only the last chapter has one).
  let seen = live().book.chapters.length
  const poll = window.setInterval(() => {
    const now = live().book.chapters.length
    if (now !== seen) { seen = now; mounted.relayout() }
  }, 400)
  return () => { window.clearInterval(poll); mounted.destroy(); root.removeAttribute('data-nr-scroll-switch') }
}
