/**
 * One page instead of the spread (NEW-BEHAVIOUR.md N-05, N-62; F032, F035): a narrow desktop window and a tablet held
 * upright read the spread's right-hand page alone, centred, with its cloth, running head and folio. Production's
 * paginated passage lays its one column into this page's text block (edges.css), as on the spread.
 *
 * The page carries the spread's class names, so the page turn (core/NrLeafTurn) copies it as it copies a spread's
 * right-hand page. The left page is there with no width and no test id: a turn folds the old page away to the spine
 * and the new one lies beneath it (forward), or unfolds over it (backward), as a single leaf turns.
 */
import type { CSSProperties } from 'react'
import type { NrLeaf } from '../../core/NrSpreadBook'

export function NrPaneBook({ leaf, motion, progress = 0 }: { leaf: NrLeaf; motion?: 'fade' | 'none'
  /** How far into the book, 0…1, as the spread's (bookStackProgress; owner round 1, item 1). */
  progress?: number }) {
  return <div className="nr-book is-pane" data-testid="nr-book" data-motion={motion} aria-hidden="true"
    style={{ '--nr-book-progress': String(progress) } as CSSProperties}>
    <div className="nr-cloth" />
    <div className="nr-block" />
    <div className="nr-page is-left is-blank nr-pane-spine" />
    <div className={`nr-page is-right${leaf.blank ? ' is-blank' : ''}`} data-testid="nr-page-right">
      <div className="nr-page-shade" />
      {!leaf.blank && leaf.runningHead && <div className="nr-running-head" data-testid="nr-running-head-right">{leaf.runningHead}</div>}
      {!leaf.blank && leaf.folio && <div className="nr-folio" data-testid="nr-folio-right">{leaf.folio}</div>}
    </div>
  </div>
}
