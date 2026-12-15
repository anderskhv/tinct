// Public image URLs shared by the table and the reader's idle preloader.
// The paintings and the rule for which cover a book wears live in /lab/book-cover.js,
// shared with My shelf, the reader's book switcher and Add a book's viewer.
import { COVER_ART_WIDTHS, coverArtSrc, paintedCover, paintedCoverSources } from '../book-cover.js?v=20261009owncover';
export function coverAsset(id, fallback) {
  return paintedCover(id) ?? fallback;
}

/**
 * A Tinct book's catalogue art as the catalogue gives it (src/preReader/catalogue.ts labCoverArt): the 540 px
 * cover and its 1080 px @2x, by width. For the library's own starter books (books.js), which the page paints
 * before the catalogue arrives (1 Dec 2026: they wear the approved covers, not the old paintings).
 */
export function catalogueArt(id) {
  const src = coverArtSrc(id);
  return { src, srcSet: `${src} ${COVER_ART_WIDTHS.oneX}w, ${coverArtSrc(id, { twoX: true })} ${COVER_ART_WIDTHS.twoX}w` };
}

/** The catalogue's art files are 540 px wide, its `@2x` 1080 (art.srcSet "… 540w, … 1080w"; before 1 Dec 2026 "… 1x, … 2x"). */
export const ART_WIDTH = 540;
/**
 * A book's cover files, smallest first, each `{ src, width }` (2026-10-10): a painting's copies and the
 * painting (book-cover.js), or the catalogue art and its @2x, or the one file there is. A surface takes
 * the smallest with at least the pixels it draws (app.js ensureCover). Null for the paper cover.
 */
export function coverSources(id, art) {
  const painted = paintedCoverSources(id);
  if (painted) return painted;
  const src = typeof art === 'string' ? art : typeof art?.src === 'string' ? art.src : null;
  if (!src) return null;
  const twoX = typeof art?.srcSet === 'string' ? art.srcSet.split(',').map(part => part.trim().split(/\s+/)).find(([, descriptor]) => descriptor === '2x' || descriptor === `${ART_WIDTH * 2}w`)?.[0] : null;
  return twoX ? [{ src, width: ART_WIDTH }, { src: twoX, width: ART_WIDTH * 2 }] : [{ src, width: Infinity }];
}
