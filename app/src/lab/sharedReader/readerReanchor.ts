/**
 * The scroll reader moved its own scroll to keep the held word where it was (text above it grew or shrank). Sent on
 * the scroller, bubbling, with the px its scrollTop moved, before the scroll event that move makes: whatever reads the
 * reader's scrolling as a gesture (Scroll mode's top bar) takes this move out of it.
 */
export const READER_REANCHOR_EVENT = 'tinct:reader-reanchor'

export function tellReanchor(host: HTMLElement, by: number): void {
  if (by) host.dispatchEvent(new CustomEvent<{ by: number }>(READER_REANCHOR_EVENT, { bubbles: true, detail: { by } }))
}
