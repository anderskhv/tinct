/**
 * The heavy half of the photographic book plate, loaded as one separate chunk after `.lab[data-nr-settled="true"]`
 * (TESTS.md V3: the pre-ready bundle stays under its budget). `NrSpreadBook` imports it with `import('../realism/plateRuntime')`;
 * nothing else may import `bookPlate.ts`, `covers.ts`, `cover-map.json` or `covers.json` statically from the reader's
 * first bundle. Until it arrives the book draws exactly as before (no plate, no flash); the geometry the tabs need is
 * already in `plateGeometry.ts`.
 */
export { computeShadowReach, drawBookPlate, keepPlatePicture, loadBookPlate, loadPaperTile, paperTile, restorePlatePicture } from './bookPlate'
export { leatherCoverForBook } from './covers'
export { clearPrint, drawTextPrint, drawTitlePrint, pageWords, rememberTitlePage, reversePages } from './showThrough'
