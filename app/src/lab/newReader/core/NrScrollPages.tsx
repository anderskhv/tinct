/**
 * Scroll's pages: at each spot of a chapter's sheet where the book would turn a page, that page's number, small, at the
 * sheet's edge. Pressed, it tells how far in it is, as the number at the foot of a book's page does. Only with the 3D book.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReaderText } from '../../../i18n/useReaderCopy'

export function NrScrollPages({ chapters, chapter, first, pages }: {
  chapters: readonly { number: number; wordCount: number }[]
  chapter: number
  /** The number of the chapter's first page in the book, and how many it has there. */
  first: number
  pages: number
}) {
  const t = useReaderText(), at = useRef<HTMLElement>(null)
  const [sheet, setSheet] = useState<HTMLElement | null>(null), [high, setHigh] = useState(0)
  const [told, setTold] = useState<{ page: number; whole: boolean } | null>(null)
  const index = chapters.findIndex(c => c.number === chapter), words = chapters[index]?.wordCount ?? 0
  const before = chapters.slice(0, index).reduce((n, c) => n + c.wordCount, 0), total = before + chapters.slice(index).reduce((n, c) => n + c.wordCount, 0)
  const page = high / Math.max(1, pages)
  useLayoutEffect(() => { setSheet(at.current?.closest<HTMLElement>('.book-scroll-chapter, .continuous-reader-window') ?? null) }, [])
  useLayoutEffect(() => {
    if (!sheet) return
    const measure = () => setHigh(sheet.offsetHeight), seen = new ResizeObserver(measure)
    measure(); seen.observe(sheet)
    return () => seen.disconnect()
  }, [sheet])
  useLayoutEffect(() => { if (page) sheet?.style.setProperty('--nr-b3-page', `${Math.round(page)}px`) }, [sheet, page])
  useEffect(() => { if (!told) return; const timer = window.setTimeout(() => setTold(null), 4000); return () => window.clearTimeout(timer) }, [told])
  return <><i ref={at} hidden />{sheet && page > 0 && createPortal(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => {
    const open = told?.page === i, read = words * (i + 1) / pages
    const tells = !open ? null : <small>{t(told!.whole ? 'foot.bookPercent' : 'foot.chapterPercent', { percent: Math.min(100, Math.round(told!.whole ? 100 * (before + read) / total : 100 * read / words)) })}</small>
    return <button key={i} type="button" className="nr-scroll-page" tabIndex={-1} data-long={first + i > 999 ? '' : undefined} aria-expanded={open} style={{ top: Math.round(page) * (i + 1) }}
      onPointerDown={event => event.stopPropagation()} onPointerUp={event => event.stopPropagation()}
      onClick={event => { event.stopPropagation(); setTold(!open ? { page: i, whole: true } : told!.whole ? { page: i, whole: false } : null) }}>{first + i}{tells}</button>
  }), sheet)}</>
}
