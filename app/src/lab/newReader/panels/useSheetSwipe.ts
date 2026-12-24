/**
 * The swipe that dismisses a phone bottom card (DESIGN-RULES.md 7.5a, 7.5b; R-082; measurements.md § 3): a downward
 * drag past 80px, or a quick flick (24px at more than .5 px/ms), started on the card's grab or head. Handlers for the
 * element that carries them; `touch-action: none` belongs on that element (panels/styles.css `.nr-sheet-swipe`).
 * A press on a button inside is left to the button.
 */
import { useRef, type PointerEvent as ReactPointerEvent } from 'react'

/** `handle`: where a swipe may start, as a selector the press must be inside (default: the element itself). */
export function useSheetSwipe(onClose: () => void, handle?: string) {
  const start = useRef<{ y: number; at: number; id: number } | null>(null)
  const close = useRef(onClose)
  close.current = onClose
  return {
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      if (handle && !(event.target instanceof Element && event.target.closest(handle))) return
      if (event.button > 0 || (event.target instanceof Element && event.target.closest('button, a, input, textarea, [contenteditable="true"]'))) return
      start.current = { y: event.clientY, at: performance.now(), id: event.pointerId }
      try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* no capture */ }
    },
    onPointerUp(event: ReactPointerEvent<HTMLElement>) {
      const from = start.current
      start.current = null
      if (!from || from.id !== event.pointerId) return
      const dy = event.clientY - from.y
      const speed = dy / Math.max(1, performance.now() - from.at)
      if (dy > 80 || (dy > 24 && speed > .5)) close.current()
    },
    onPointerCancel() { start.current = null },
  }
}
