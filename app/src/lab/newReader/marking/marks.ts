/**
 * How the new reader draws a passage that has a note (DESIGN-RULES.md 5.5, 11.3; INTERACTION.md R-107, R-117): no
 * marker stroke, a thin underline in the note's colour along each line of the passage. Called from production's mark
 * painter (useTextRangeHighlights.ts) only when the passage is in the new reader; the stroke of a highlight stays
 * production's careStroke in the new inks (inks.ts).
 *
 * Which stored marks are notes: a mark with note text, unless the reader also highlighted it (the additive field
 * `inked`, written by the new reader only; QUESTIONS.md Q-S3-04). The stored format of every other mark is unchanged.
 */
import type { LabHighlight } from '../../labHighlights'

/** A mark the new reader draws as a note (underline and number), not with the marker. */
export function isNoteMark(mark: Pick<LabHighlight, 'note'> & { inked?: boolean } | null | undefined): boolean {
  return !!mark && !!mark.note?.trim() && !mark.inked
}

/** The painted words of note `id` in `line` carry `data-nr-note` (LabPassage, new reader only). */
export function lineHasNote(line: Element, id: string): boolean {
  return !!line.querySelector(`[data-highlight-id="${CSS.escape(id)}"][data-nr-note]`)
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

type Mark = Pick<LabHighlight, 'id' | 'note' | 'color'> & { inked?: boolean }

/** The attributes of every word of a saved mark in the new reader: a note's words carry `data-nr-note`, and
 * `data-nr-open` while its card is open. */
export function wordAttributes(mark: Mark, openMarkId: string | null): Record<string, string> | null {
  if (!isNoteMark(mark)) return null
  return mark.id === openMarkId ? { 'data-nr-note': '', 'data-nr-open': '' } : { 'data-nr-note': '' }
}

/** The wrapper around a mark's first word on a page: the mark itself for the reader's checks and clicks (STATE-PAGE.md
 * § 6 `nr-mark`, `data-anchor-id`). It draws nothing. */
export function markAttributes(mark: Mark): Record<string, string> {
  return { 'data-testid': 'nr-mark', 'data-anchor-id': mark.id, 'data-kind': isNoteMark(mark) ? 'note' : 'highlight', 'data-color': mark.color }
}

/** What of a mark changes its words in the new reader (LabPassage's stable-line signature). */
export function markSignature(mark: Mark, openMarkId: string | null): string {
  return `${isNoteMark(mark) ? 'n' : ''}${mark.id === openMarkId ? 'o' : ''}`
}
