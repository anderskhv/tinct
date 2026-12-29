/**
 * The client URLs for edition text. The loaders and the reader's boot
 * preload (src/lab/readerBoot.ts) both build them here, so a response the
 * page preloaded is exactly the request the loader later makes and the
 * browser serves it once. Keep this module free of imports: it is bundled
 * into the tiny boot script as well as the app.
 */

function versionQuery(version: string): string {
  return `?v=${encodeURIComponent(version)}`
}

/**
 * The tag a file's own bytes give it (scripts/edition-versions.ts contentTag): the first 10 hex of its sha256. Under
 * this tag a file never changes, so the Worker lets the browser keep it for a year; any other tag (the build version)
 * is the per-deploy address every file had before content tags (11 Dec 2026).
 */
export const EDITION_CONTENT_TAG = /^[0-9a-f]{10}$/

/**
 * A file's content tag from a versions map (the build's, keyed by the path under /data/, src/data/editionVersions.ts;
 * or a chapter manifest's `fileVersions`, keyed by file name), else the fallback (the build version).
 */
export function editionFileVersion(versions: unknown, key: string, fallback: string): string {
  const tag = versions && (versions as Record<string, unknown>)[key]
  return typeof tag == 'string' && EDITION_CONTENT_TAG.test(tag) ? tag : fallback
}

/** Under /data/: as `editionFileVersion` keys the build's map. */
function dataUrl(file: string, version: string, versions?: unknown): string {
  return `/data/${file}${versionQuery(editionFileVersion(versions, file, version))}`
}

/** Whole-book edition JSON: under its content tag when `versions` (the build's map) names one, else `version`. */
export function editionWholeUrl(bookId: string, editionKey: string, version: string, versions?: unknown): string {
  return dataUrl(`editions/${bookId}-${editionKey}.json`, version, versions)
}

export function editionShardDirectory(bookId: string, editionKey: string): string {
  return `/data/editions-chapters/${bookId}-${editionKey}/`
}

export function editionShardManifestUrl(bookId: string, editionKey: string, version: string, versions?: unknown): string {
  return dataUrl(`editions-chapters/${bookId}-${editionKey}/manifest.json`, version, versions)
}

/** The file every chapter manifest names for a chapter number. */
export function editionShardPath(chapterNumber: number): string {
  return `ch${String(chapterNumber).padStart(4, '0')}.json`
}

/** A chapter file: under the content tag its manifest records (`fileVersions`, scripts/chapter-packs.ts), else `version`. */
export function editionShardUrl(bookId: string, editionKey: string, path: string, version: string, manifest?: unknown): string {
  return `${editionShardDirectory(bookId, editionKey)}${path}${versionQuery(editionFileVersion(manifest && (manifest as { fileVersions?: unknown }).fileVersions, path, version))}`
}

/** Same-origin API path; native builds prefix it with their API base. */
export function editionPatchesPath(bookId: string, editionKey: string): string {
  // api-path-ok: a path builder; editionLoader fetches it through apiUrl(), the boot preload is the website's own.
  return `/api/edition-patches?bookId=${encodeURIComponent(bookId)}&editionKey=${encodeURIComponent(editionKey)}`
}
