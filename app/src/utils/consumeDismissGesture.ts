/** A press given back to the page as a drag: what is still closing must not take it again. */
const resumed = new WeakSet<Event>()

/**
 * Consume the closing gesture, including events delivered after a popup unmounts.
 *
 * `dragFrom`: a mouse press on this text that becomes a drag is no click away but a new selection (Anders, 24 Dec 2026:
 * a noted passage "should also be able to select / highlight it with the cursor"; with its card open the drag was
 * swallowed). The press is given back where it began and the drag goes on; a plain click still only dismisses.
 */
export function consumeDismissGesture(event: PointerEvent, dragFrom?: string): void {
  if (resumed.has(event)) return
  const pressed = dragFrom && event.pointerType === 'mouse' && event.button === 0 && event.target instanceof Element && event.target.closest(dragFrom) ? event.target : null
  event.preventDefault()
  event.stopImmediatePropagation()
  const types = ['pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'contextmenu'] as const
  const consume = (next: Event) => {
    if (pressed?.isConnected && next.type === 'pointermove' && next instanceof PointerEvent && next.buttons & 1
      && Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY) >= 4) {
      cleanup()
      const again = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerId: event.pointerId, pointerType: 'mouse', isPrimary: true,
        button: 0, buttons: 1, clientX: event.clientX, clientY: event.clientY, screenX: event.screenX, screenY: event.screenY, detail: event.detail,
        shiftKey: event.shiftKey, altKey: event.altKey, ctrlKey: event.ctrlKey, metaKey: event.metaKey })
      resumed.add(again)
      pressed.dispatchEvent(again)
      return
    }
    next.preventDefault()
    next.stopImmediatePropagation()
    if (next.type === 'click') cleanup()
  }
  const cleanup = () => {
    types.forEach(type => window.removeEventListener(type, consume, true))
    window.removeEventListener('pointerdown', cleanup, true)
    window.removeEventListener('pointercancel', cleanup, true)
    clearTimeout(timer)
  }
  types.forEach(type => window.addEventListener(type, consume, { capture: true, passive: false }))
  // A new gesture always proceeds. The timer only clears abandoned listeners.
  window.addEventListener('pointerdown', cleanup, { capture: true, once: true })
  window.addEventListener('pointercancel', cleanup, { capture: true, once: true })
  const timer = window.setTimeout(cleanup, 10_000)
}
