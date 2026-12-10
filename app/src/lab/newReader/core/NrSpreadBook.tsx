/**
 * The open book of the spread (DESIGN-RULES.md 5.1, 5.2, 5.3; NEW-BEHAVIOUR.md N-02, N-03): the cloth board showing at
 * the edges, the block of pages, two leaves with the fold lit from the left, running heads and folios. The page stacks
 * at the fore-edges show how far into the book the reader is (`progress`, owner round 1, item 1); the look of every
 * part is drawn by ../realism/styles.css.
 *
 * It is drawn behind the page wrap's text: production's paginated passage (LabPassage) lays its two columns into the
 * two text blocks of these leaves (styles.css), so the text, its selection and its words are production's own. Only
 * the furniture is here. A leaf that carries a chapter head has no running head; chapter 1's left leaf is blank (no
 * running head, no folio).
 */
import type { CSSProperties } from 'react'

export interface NrLeaf {
  /** Nothing on the leaf: chapter 1's left page before the opening. */
  blank?: boolean
  runningHead?: string | null
  folio?: string | null
  /** Compare's one folio, centred under the gutter: the left page cuts it at the fold, as F323-F325 and F328 draw it
   *  (COMPARE.md § 9, data-audit). */
  folioAtGutter?: boolean
}

export function NrSpreadBook({ left, right, progress = 0, motion }: {
  left: NrLeaf
  right: NrLeaf
  /** How far into the book, 0…1 (bookStackProgress): the left stack is the pages read, the right the pages to come. */
  progress?: number
  /** How the pages change (S7b, rule 17.3): "fade" under reduced motion, "none" in e-ink; absent for the turn. */
  motion?: 'fade' | 'none'
}) {
  return <div className="nr-book" data-testid="nr-book" data-motion={motion} aria-hidden="true"
    style={{ '--nr-book-progress': String(progress) } as CSSProperties}>
    <div className="nr-cloth" />
    <div className="nr-block" />
    <div className={`nr-page is-left${left.blank ? ' is-blank' : ''}`} data-testid="nr-page-left">
      <div className="nr-page-shade" />
      {!left.blank && left.runningHead && <div className="nr-running-head" data-testid="nr-running-head-left">{left.runningHead}</div>}
      {!left.blank && left.folio && <div className="nr-folio" data-testid="nr-folio-left" data-audit={left.folioAtGutter ? 'clip-ok' : undefined}>{left.folio}</div>}
    </div>
    <div className={`nr-page is-right${right.blank ? ' is-blank' : ''}`} data-testid="nr-page-right">
      <div className="nr-page-shade" />
      {!right.blank && right.runningHead && <div className="nr-running-head" data-testid="nr-running-head-right">{right.runningHead}</div>}
      {!right.blank && right.folio && <div className="nr-folio" data-testid="nr-folio-right">{right.folio}</div>}
    </div>
  </div>
}
