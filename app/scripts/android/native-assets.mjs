/**
 * What the Android app leaves out of the web build it bundles (prepare-assets.mjs), as one pure rule.
 *
 * - 'website-only': files the app never requests (pages and art the Worker serves to the website:
 *   the About and story pages, e-mail and share art, the desktop library films). Removed.
 * - 'on-demand': library images and recovery maps the app does request, too large to carry for
 *   every book. Removed; NativeBooksStore.remote reads them from tinct.app when first shown and,
 *   for images, keeps them in its bounded remote-cache/ so they work offline afterwards.
 * - 'bundled': everything else, among it all files of the bundled books (their text, cover, painting,
 *   author portrait and recovery maps), so those read fully offline from first launch.
 *
 * Paths are relative to dist/, with forward slashes. NATIVE_REMOTE_PREFIXES lists the URL prefixes the
 * native fallback serves; every 'on-demand' file must sit under one of them (src/nativeApkAssets.test.ts
 * holds this, and the Java list, to it).
 */

/** Pages and art only the website requests. */
const WEBSITE_ONLY_PREFIXES = Object.freeze([
  'assets/about-v20/', // the /story page (story.html); /about and /story open the reader shell in the app
  'lab/try/', // the About page's frames and demo (about.html)
  'email-art/', // e-mail art, sent by the Worker
  'demo-screens/', // landing page screenshots
  'curation-demo/',
  // Per-book share images (og:image) in any dated brand folder (brand/<date>/books/): BOOK_SHARE_IMAGES below.
  // Cover archives (covers/archive-<month>/): retired covers kept for restoring, never requested (book-cover.js).
  'covers/archive-',
  // Filmed loops of the wide library paintings: desktop only (scene-video.js: width >= 900 and a fine
  // pointer). Without the film the painting stays, as on every phone and e-reader.
  'lab/library_2/assets/scenes/',
])
const WEBSITE_ONLY_FILES = Object.freeze(new Set([
  'hero-bg.png', 'hero-devices.png', 'og-image.png', 'og-image-v3.jpg', 'og-image-v4.jpg', 'odyssey-ch1-words.json',
]))
/** Share images (og:image) in the dated brand folders; the icons and favicons beside them stay. */
const SHARE_IMAGE = /^brand\/[^/]+\/share-[^/]+\.jpg$/
/** Per-book share images (og:image, referenced by absolute tinct.app URLs), in every dated brand folder (20260921, 20261201). */
const BOOK_SHARE_IMAGES = /^brand\/[^/]+\/books\//
/** Pencil character studies no page references (the library draws the -character-ink sheets). */
const CHARACTER_STUDIES = /^lab\/library_2\/assets\/[a-z0-9-]+-character-studies\.(?:png|jpg)$/

/** URL prefixes NativeBooksStore.remote serves from tinct.app when a file is not bundled. */
export const NATIVE_REMOTE_PREFIXES = Object.freeze(['/data/', '/covers/', '/lab/prefaces/', '/lab/library_2/assets/'])
/** Of those, the prefixes whose files the native store keeps in remote-cache/ (images only). */
export const NATIVE_CACHED_PREFIXES = Object.freeze(['/covers/', '/data/figures/', '/lab/library_2/assets/'])
/** Under the remote prefixes, but never fetched: the desktop films (Range requests, no use on a phone). */
export const NATIVE_REMOTE_EXCLUDED = Object.freeze(['/lab/library_2/assets/scenes/'])

/**
 * @param {string} path dist-relative path of a file
 * @param {{ bundledBooks: string[], bookIds: Iterable<string>, keep?: Iterable<string> }} context
 *   bundledBooks: the books the APK carries; bookIds: every published book id (the native index);
 *   keep: dist-relative files that stay although a rule would remove them (bundled books' portraits)
 * @returns {'website-only' | 'on-demand' | 'bundled'}
 */
export function nativeAssetFate(path, { bundledBooks, bookIds, keep = [] }) {
  if (new Set(keep).has(path)) return 'bundled'
  if (WEBSITE_ONLY_FILES.has(path) || WEBSITE_ONLY_PREFIXES.some(prefix => path.startsWith(prefix))
    || SHARE_IMAGE.test(path) || BOOK_SHARE_IMAGES.test(path) || CHARACTER_STUDIES.test(path)) return 'website-only'
  const bundled = new Set(bundledBooks), books = new Set(bookIds)
  // Author portraits on the book slip (author-images.json); a bundled book's are kept by `keep`.
  if (path.startsWith('lab/library_2/assets/author-flaps/')) return 'on-demand'
  // A book's painted cover (book-cover.js): the 1024 px painting, its 480/960 px copies and thumbnail.
  // The library draws the paper cover while one is missing (app.js ensureCover, paperFallback).
  const painting = /^lab\/library_2\/assets\/(?:covers\/|thumbs\/)?([a-z0-9-]+?)(?:-(?:480|960))?\.(?:jpg|webp)$/.exec(path)
  if (painting && books.has(painting[1]) && !bundled.has(painting[1])) return 'on-demand'
  // The catalogue's cover art (and its @2x); a downloaded book brings its own cover in its pack.
  const cover = /^covers\/v2\/([a-z0-9-]+)(?:@2x)?\.webp$/.exec(path)
  if (cover && !bundled.has(cover[1])) return 'on-demand'
  // Maps that move saved places and highlights after a text revision (editionContentRevisions.ts).
  const migration = /^data\/edition-migrations\/([a-z0-9-]+)\.[a-z]+\.json$/.exec(path)
  if (migration && !bundled.has(migration[1])) return 'on-demand'
  // Pictures inside a book's text (labFigures.ts); the reader shows "Picture not available" while missing.
  const figure = /^data\/figures\/([a-z0-9-]+)\//.exec(path)
  if (figure && !bundled.has(figure[1])) return 'on-demand'
  return 'bundled'
}
