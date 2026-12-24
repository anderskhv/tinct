/**
 * How the new reader draws a passage that has a note (DESIGN-RULES.md 5.5, 11.3; INTERACTION.md R-107, R-117): no
 * marker stroke, a thin underline in the note's colour along each line of the passage. Called from production's mark
 * painter (useTextRangeHighlights.ts) only when the passage is in the new reader; the stroke of a highlight stays
 * production's careStroke in the new inks (inks.ts).
 *
 * Which stored marks are notes: a mark with note text, unless the reader also highlighted it (the additive field
 * `inked`, written by the new reader only; QUESTIONS.md Q-S3-04). The stored format of every other mark is unchanged.
 */
import { isNoteMark, type NrMark as Mark } from '../../newReaderInks'

// Kept in the first page's code so a note's words are named at the first paint (newReaderInks.ts).
export { hasNote, isNoteMark, lineHasNote, wordAttributes, markSignature } from '../../newReaderInks'

/** The wrapper around a mark's first word on a page: the mark itself for the reader's checks and clicks (STATE-PAGE.md
 * § 6 `nr-mark`, `data-anchor-id`). It draws nothing. */
export function markAttributes(mark: Mark): Record<string, string> {
  return { 'data-testid': 'nr-mark', 'data-anchor-id': mark.id, 'data-kind': isNoteMark(mark) ? 'note' : 'highlight', 'data-color': mark.color }
}

/**
 * One line of a note's underline: a band from 90% to 97% of the line's text box (the reference's `.anc.mine`), in
 * `--nr-note-mine-underline`; while its card is open (`data-nr-open` on the word) a pale wash under the text and the
 * underline at `--nr-note-mine-open`. Positioned inside `line` like production's stroke layers.
 */
export function noteUnderlineLayer(row: { left: number; top: number; width: number; height: number }, lineBox: DOMRect, id: string, open: boolean): HTMLElement {
  const layer = document.createElement('span')
  layer.className = `nr-note-underline${open ? ' is-open' : ''}`
  layer.setAttribute('aria-hidden', 'true')
  layer.dataset.highlightId = id
  Object.assign(layer.style, { left: `${row.left - lineBox.left}px`, top: `${row.top - lineBox.top}px`, width: `${row.width}px`, height: `${row.height}px` })
  return layer
}
