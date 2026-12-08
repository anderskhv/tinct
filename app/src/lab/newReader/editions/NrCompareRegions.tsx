/**
 * Compare's two text blocks (DESIGN-RULES.md 16.1; measurements.md "Compare"): the original page's and the modern
 * page's, each the spread's text block. Production lays the aligned paragraphs of both editions into one grid that
 * runs across the two pages, so neither page has an element of its own; these two empty boxes stand exactly over the
 * blocks and carry the names of the book's text (`nr-text`, a flow region, COMPARE.md § 5) for the checks. They take
 * no pointer events and hold nothing.
 */
export function NrCompareRegions() {
  return <>
    <div className="nr-compare-region is-left" data-testid="nr-text" data-compare="flow" aria-hidden="true" />
    <div className="nr-compare-region is-right" data-testid="nr-text" data-compare="flow" aria-hidden="true" />
  </>
}
