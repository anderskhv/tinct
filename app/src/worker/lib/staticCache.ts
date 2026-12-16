/**
 * Browser caching for the static files the Worker serves from the assets
 * binding. The binding answers every fixed-name file with
 * `max-age=0, must-revalidate`, so a returning reader's library revalidated
 * about 120 files on every visit (all 304s; 2026-10-10 measurement): the
 * module graph alone cost four serial round trips before the desk could show.
 *
 * - Vite's content-hashed bundles (`/assets/name-<hash>.js`) never change
 *   under their name: a year, immutable. So do the reader's two head scripts,
 *   `/assets/reader-boot-<hash>.js` and `/assets/reader-opening-<hash>.js`
 *   (scripts/readerBootScript.ts), whose hash is the first 10 hex of the
 *   file's sha256, not Vite's 8 characters: they block the reader's <head>,
 *   so revalidating them cost every reader load serial round trips before the
 *   first paint (10 Dec 2026).
 * - The library's and the lab's fixed-name scripts and styles carry a cache
 *   tag (`?v=<tag>`) that is bumped when a file changes (code and styles only;
 *   JSON data such as the catalogue keeps revalidating, since it changes with
 *   every book release while its tag rarely does) (the tests in
 *   src/libraryShelfMotion.test.ts keep the tags agreeing), so the tagged URL
 *   is reused for a day and refreshed in the background for a week after
 *   that. An untagged fixed-name module keeps the binding's revalidation.
 * - Cover paintings and scene images change rarely; a day, then a week of
 *   stale-while-revalidate. The 2× covers (`name@2x.webp`, the picture the
 *   book opening draws) included, at the address the static assets redirect
 *   `@` to and serve them at (`name%402x.webp`) as well.
 * - The edition-versions map (`/assets/edition-versions-<hash>.json`, scripts/edition-versions.ts), named like the
 *   head scripts by 10 hex of its content: a year, immutable.
 * - Avatar crops (`/lab/library_2/assets/avatars/<name>-<hash>.webp`,
 *   scripts/build-avatar-crops.mjs) carry their content hash in the name: a
 *   year, immutable, like the bundles.
 * - The reading pages' shared stylesheet and scripts (`/read/chapter-page.css`,
 *   `/read/scene-page.js`, `/read/scene-layout.js`, scripts/seo/build-scene-pages.mjs)
 *   are linked as `?v=<first 10 hex of the file's sha256>`, written by the build
 *   and never by hand: a new file always has a new address, so the tagged URL
 *   is kept for a year, immutable. Without that tag they keep revalidating.
 *
 * - The fonts' stylesheet, linked by every built page as `/fonts/tinct-fonts.css?v=<first 10 hex of its sha256>`
 *   (scripts/stamp-font-css-tag.cjs): a year, immutable. It blocks the reader's first frame, so its revalidation was a
 *   round trip on every load (10 Dec 2026). Untagged (the pages the Worker composes) it keeps revalidating.
 * - The font files (`/fonts/<8 hex>-<name>.woff2`): named by their content (the 8 hex, and the font host's own file
 *   name after it), so a year, immutable, like the bundles (10 Dec 2026; a day plus a week of revalidation before).
 *
 * HTML is never touched here (the pages set their own headers), and only a
 * 200 is given a new header: a conditional 304 passes through untouched.
 */
const ONE_DAY = 'public, max-age=86400, stale-while-revalidate=604800'
const IMMUTABLE = 'public, max-age=31536000, immutable'

const HASHED_BUNDLE = /^\/assets\/[\w.-]+-[\w-]{8}\.(?:js|css|woff2?|svg|png|jpe?g|webp|avif)$/
// The reader's head scripts (scripts/readerBootScript.ts): named by 10 hex of their content hash.
const READER_HEAD_SCRIPT = /^\/assets\/reader-(?:boot|opening)-[0-9a-f]{10}\.js$/
// The build's edition-versions map (scripts/edition-versions.ts): named by 10 hex of its content hash.
const EDITION_VERSIONS_MAP = /^\/assets\/edition-versions-[0-9a-f]{10}\.json$/
const AVATAR_CROP = /^\/lab\/library_2\/assets\/avatars\/[a-z0-9-]+-[0-9a-f]{8}\.webp$/
// Code and styles only: JSON under /lab is data (the catalogue changes with every book release) and keeps revalidating.
const TAGGED_CODE = /^\/(?:lab|omarchy)\/[\w\-./]+\.(?:js|css)$/
// The reading pages' assets, tagged by the build with their content hash (never by hand).
const READING_PAGE_ASSET = /^\/read\/(?:chapter-page\.css|scene-page\.js|scene-layout\.js)$/
const CONTENT_TAG = /^[0-9a-f]{10}$/
// The fonts' stylesheet, tagged by the build with its content hash (scripts/stamp-font-css-tag.cjs), and the font files.
const FONT_CSS = '/fonts/tinct-fonts.css'
const FONT_FILE = /^\/fonts\/[0-9a-f]{8}-[\w-]+\.woff2$/
// `@` as the browser sends it (`name@2x.webp`) or as the static assets redirect it and serve it (`name%402x.webp`).
const IMAGE_DIRS = [/^\/covers\/(?:[\w\-./@]|%40)+\.(?:webp|jpe?g|png|avif|svg)$/, /^\/lab\/library_2\/(?:assets|shelf-study)\/(?:[\w\-./@]|%40)+\.(?:webp|jpe?g|png|avif|svg)$/]

export function staticCacheControl(url: URL, status: number, contentType: string | null): string | null {
  if (status !== 200) return null
  if ((contentType || '').includes('text/html')) return null
  const path = url.pathname
  if (HASHED_BUNDLE.test(path) || READER_HEAD_SCRIPT.test(path) || EDITION_VERSIONS_MAP.test(path) || AVATAR_CROP.test(path)) return IMMUTABLE
  if (READING_PAGE_ASSET.test(path) && CONTENT_TAG.test(url.searchParams.get('v') || '')) return IMMUTABLE
  if (path === FONT_CSS && CONTENT_TAG.test(url.searchParams.get('v') || '')) return IMMUTABLE
  if (FONT_FILE.test(path)) return IMMUTABLE
  if (TAGGED_CODE.test(path) && /^[\w.-]+$/.test(url.searchParams.get('v') || '')) return ONE_DAY
  if (IMAGE_DIRS.some(pattern => pattern.test(path))) return ONE_DAY
  return null
}

const EDITION_CONTENT_TAG = /^[0-9a-f]{10}$/

/**
 * The browser's policy for a JSON file under /data/ (worker/routes/seo.ts serves them):
 * - onboarding: five minutes, then revalidate (it is edited as books are tuned);
 * - a content tag (`?v=<first 10 hex of the file's sha256>`, scripts/edition-versions.ts): the address names those
 *   bytes and no others, so a year, immutable. Book text is asked for this way since 11 Dec 2026, so an unchanged
 *   book is not downloaded again after a deploy;
 * - any other tag (the build version, a package revision): thirty days, immutable, as before content tags. Each such
 *   tag is new whenever the file can change;
 * - no tag: revalidate on every use, so an untagged file is never served stale (it was thirty days, immutable, until
 *   11 Dec 2026).
 */
export function dataJsonCacheControl(url: URL): string {
  if (url.pathname.startsWith('/data/onboarding/')) return 'public, max-age=300, must-revalidate'
  const tag = url.searchParams.get('v') || ''
  if (EDITION_CONTENT_TAG.test(tag)) return IMMUTABLE
  if (tag) return 'public, max-age=2592000, immutable'
  return 'public, max-age=0, must-revalidate'
}

/** The response with the static policy applied, or the same response when none applies. */
export function withStaticCache(url: URL, response: Response): Response {
  const policy = staticCacheControl(url, response.status, response.headers.get('content-type'))
  if (!policy) return response
  const result = new Response(response.body, response)
  result.headers.set('Cache-Control', policy)
  return result
}
