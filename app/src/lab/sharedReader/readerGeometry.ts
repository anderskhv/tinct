/**
 * The reader's text moved on screen without a resize, a scroll or a DOM change: a transform on a part around the
 * scroller was set or cleared (Scroll mode's unroll scales the sheet, then clears it). Nothing observes a transform,
 * so whoever changes one says so; what measures the text's boxes (the margin rail's blank room, its cards'
 * leaders) measures again. Sent on window.
 */
export const READER_GEOMETRY_EVENT = 'tinct:reader-geometry'

export function tellGeometry(): void {
  window.dispatchEvent(new Event(READER_GEOMETRY_EVENT))
}
