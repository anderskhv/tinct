import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { consumeDismissGesture } from '../utils/consumeDismissGesture'
import type { PlacedFootnote } from './labFootnotes'

export interface OpenFootnote {
  note: PlacedFootnote
  /** Where the marker sits, in viewport pixels. */
  x: number
  y: number
  showBelow: boolean
}

/** The footnote a marker opened, in the surface the selection popup uses. */
export function LabFootnote({ open, onClose }: { open: OpenFootnote; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (ref.current?.contains(event.target as Node)) return
      // The first outside gesture only closes: it must not also act on the page.
      consumeDismissGesture(event)
      closeRef.current()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      closeRef.current()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', outside, { capture: true, passive: false })
    return () => { window.removeEventListener('pointerdown', outside, true); window.removeEventListener('keydown', onKey, true) }
  }, [])
  useEffect(() => { ref.current?.focus({ preventScroll: true }) }, [open.note.id])
  // An own book's: above or below its number and never over it, whatever its length: a long note scrolls in the room there
  // is. The popup's touch styles read their place from these two properties, and stand at the top of the page without them.
  useLayoutEffect(() => {
    const box = ref.current
    if (!box || !open.note.inText) return
    const edge = 12
    box.style.maxHeight = `${Math.max(120, (open.showBelow ? window.innerHeight - open.y : open.y) - edge)}px`
    const { offsetWidth: width, offsetHeight: height } = box
    const left = `${Math.max(edge, Math.min(open.x - width / 2, window.innerWidth - width - edge))}px`
    const top = `${open.showBelow ? open.y : Math.max(edge, open.y - height)}px`
    box.style.transform = 'none'
    box.style.left = left
    box.style.top = top
    box.style.setProperty('--anchored-popup-x', left)
    box.style.setProperty('--anchored-popup-y', top)
  }, [open])
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-label={String(open.note.number)}
      data-testid="lab-footnote"
      className={`selection-popup is-compact is-lab lab-footnote${open.showBelow ? ' selection-popup-below' : ''}`}
      style={{ left: open.x, top: open.y, position: 'fixed' } as CSSProperties}
      onClick={event => event.stopPropagation()}
      onMouseUp={event => event.stopPropagation()}
      onTouchEnd={event => event.stopPropagation()}
    >
      <div className="popup-character lab-footnote-body">
        <p><sup className="lab-footnote-number">{open.note.number}</sup> {open.note.text}</p>
      </div>
    </div>
  )
}
