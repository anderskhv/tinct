/** Match the existing companion document-prefix bounds. Source units are sent
 * whole or rejected; a page count alone must not silently change their scope. */
export const PDF_SOURCE_PAGES = 5000
export const PDF_SOURCE_PAGE_CHARS = 200_000
export const PDF_SOURCE_CHARS = 560_000

/** Every screen zooms to three times Fit; past the column the page scrolls sideways (Anders, 27 Dec 2026). */
export const PDF_ZOOM_LIMIT = 3
