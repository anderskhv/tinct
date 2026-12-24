/**
 * Split from NrHalfTitle.tsx (release 2, 16 Dec 2026) so it loads with `later.ts`, after the first page (S1 V2).
 */
import { useEffect, useRef } from 'react'
import type { NrBibleBook } from './halfTitle'
import { NrHalfTitle } from './NrHalfTitle'

/**
 * The phone: a biblical book's title page on a page of its own before its chapter 1 (Anders, 16 Dec 2026: the title
 * block and chapter 1's drop cap never share a page, so a chapter opening is never cut mid-page). It lies over the
 * reader like the book's title page (NrFrontMatter's welcome page) and is not a place: forward (swipe, tap on the right,
 * → space PageDown) shows chapter 1's first page under it; back goes on to the chapter before.
 */
export function NrHalfTitlePage({ book, onForward, onBack, onPrimer, onSummary }: {
  book: NrBibleBook
  onForward: () => void
  onBack: () => void
  /** The whole book's card, as on the spread and the margin reader (scope `book:<name>`). */
  onPrimer: (chapterNumber: number, bookName: string) => void
  onSummary: (chapterNumber: number, bookName: string) => void
}) {
  const touch = useRef<{ x: number; y: number } | null>(null)
  const turns = useRef({ onForward, onBack }); turns.current = { onForward, onBack }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if ((event.target as HTMLElement | null)?.closest('input, textarea, [contenteditable="true"]')) return
      const forward = event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' '
      const back = event.key === 'ArrowLeft' || event.key === 'PageUp'
      if (!forward && !back) return
      event.preventDefault(); event.stopImmediatePropagation()
      if (forward) turns.current.onForward(); else turns.current.onBack()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  return <div className="nr-front is-page nr-half-page" data-testid="nr-half-page"
    onClick={event => { if ((event.target as HTMLElement).closest('button')) return; if (event.clientX >= window.innerWidth / 2) onForward(); else onBack() }}
    onTouchStart={event => { if ((event.target as Element).closest('button')) { touch.current = null; return }
      const p = event.touches[0]; touch.current = p ? { x: p.clientX, y: p.clientY } : null }}
    onTouchEnd={event => {
      const start = touch.current, p = event.changedTouches[0]; touch.current = null
      if (!start || !p) return
      const dx = p.clientX - start.x
      if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(p.clientY - start.y)) return
      if (dx < 0) onForward(); else onBack()
    }}>
    <NrHalfTitle book={book} side="page" onPrimer={onPrimer} onSummary={onSummary} />
  </div>
}
