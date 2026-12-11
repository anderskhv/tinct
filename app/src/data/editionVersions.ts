/**
 * The content tag of each edition file (scripts/edition-versions.ts), loaded
 * once per page. The reader's head script starts the request
 * (readerBootEntry.ts) and leaves its promise on `window`, so the loaders here
 * reuse it rather than ask again. Without the map (the dev server, a failed
 * request, a file it does not name) a file keeps the build version, as before
 * content tags.
 */
import { editionFileVersion } from './editionUrls'

/** The map's format (scripts/edition-versions.ts writes it). */
export const EDITION_VERSIONS_FORMAT = 'tinct-edition-versions-v1'

/** The head script's request for the map (readerBootEntry.ts). */
export const EDITION_VERSIONS_PREFETCH = '__tinctEditionVersions'

export type EditionVersionMap = Record<string, string>

let pending: Promise<EditionVersionMap | null> | null = null
let loaded: EditionVersionMap | null = null
let settled = false

export function editionBuildVersion(): string {
  return typeof __BUILD_VERSION__ === 'string' ? __BUILD_VERSION__ : 'dev'
}

function versionsUrl(): string {
  return typeof __EDITION_VERSIONS_URL__ === 'string' ? __EDITION_VERSIONS_URL__ : ''
}

/** The `files` of a fetched map, or null when it is not one. */
export function editionVersionFiles(data: unknown): EditionVersionMap | null {
  const files = (data as { format?: unknown; files?: unknown } | null)?.files
  if ((data as { format?: unknown } | null)?.format !== EDITION_VERSIONS_FORMAT) return null
  return files && typeof files === 'object' && !Array.isArray(files) ? files as EditionVersionMap : null
}

/** The map, fetched once (null without one). Never rejects. */
export function loadEditionVersions(): Promise<EditionVersionMap | null> {
  if (pending) return pending
  const url = versionsUrl()
  if (!url) {
    settled = true
    return (pending = Promise.resolve(null))
  }
  let started: Promise<unknown> | undefined
  try {
    started = (globalThis as Record<string, unknown>)[EDITION_VERSIONS_PREFETCH] as Promise<unknown> | undefined
  } catch { /* no window */ }
  const request = started && typeof (started as Promise<unknown>).then === 'function'
    ? started
    : fetch(url).then(response => (response.ok ? response.json() : null))
  pending = Promise.resolve(request)
    .then(data => (loaded = editionVersionFiles(data)))
    .catch(() => null)
    .then(files => { settled = true; return files })
  return pending
}

/**
 * The map without waiting when it is already known (or there is none), else the wait: a loader that awaits only when
 * it must starts its request in the same turn, as before the map existed.
 */
export function editionVersionsReady(): EditionVersionMap | null | Promise<EditionVersionMap | null> {
  const request = loadEditionVersions()
  return settled ? loaded : request
}

/** The map if it has arrived already. */
export function editionVersionsNow(): EditionVersionMap | null {
  return loaded
}

/** The tag a file under /data/ (`editions/odyssey-threads.json`) is requested under. */
export async function dataFileVersion(key: string): Promise<string> {
  return editionFileVersion(await loadEditionVersions(), key, editionBuildVersion())
}

/** Tests only. */
export function resetEditionVersionsForTest(): void {
  pending = null
  loaded = null
  settled = false
}
