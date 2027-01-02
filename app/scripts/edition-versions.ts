/**
 * Build step: the content tag of every edition file the reader asks for by
 * name (src/data/editionVersions.ts reads the result).
 *
 * Edition data used to be requested as `?v=<build version>`, so every deploy
 * gave every file a new address and every reader downloaded every book again.
 * Now each file is requested under a tag made from its own bytes: an unchanged
 * file keeps its address across deploys (the Worker lets the browser keep it
 * for a year, src/worker/lib/staticCache.ts editionDataCacheControl) and a
 * changed file always gets a new one.
 *
 * The map names the files a reader starts from: each whole-book file in
 * data/editions and each chapter manifest in data/editions-chapters. A
 * manifest names its own packs' tags (`fileVersions`, written by
 * scripts/chapter-packs.ts), so a changed pack changes its manifest's tag too.
 * A file the map does not name (a reader-added pd- book, a pre-pack chapter
 * file) keeps the build version, as before.
 *
 * The map is one content-named file, `assets/edition-versions-<tag>.json`,
 * fetched once by the reader's head script and the app (cached for a year).
 * It also names each character package the build itself checked against the
 * text shipped beside it (scripts/verified-characters.ts), so the reader takes
 * those as they are instead of checking them again on every device.
 *
 * scripts/verify-bundle.cjs recomputes every tag from dist and fails on any
 * difference, so a tag can never name other bytes than the file served.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { PackedEdition } from './chapter-packs'
import { EDITION_VERSIONS_FORMAT } from '../src/data/editionVersions'

export { EDITION_VERSIONS_FORMAT }

/** First 10 hex of the sha256 of the bytes: the tag (EDITION_CONTENT_TAG in src/data/editionUrls.ts). */
export function contentTag(bytes: string | Buffer): string {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 10)
}

export interface EditionVersions {
  format: typeof EDITION_VERSIONS_FORMAT
  /** Path under /data/ (`editions/<id>.json`, `editions-chapters/<id>/manifest.json`) to its content tag. */
  files: Record<string, string>
}

/** Every whole-book file in `<publicRoot>/data/editions` and every packed manifest, as dist serves them. */
export function buildEditionVersions(publicRoot: string, packed: Map<string, PackedEdition>, characters: Record<string, string> = {}): EditionVersions {
  const files: Record<string, string> = { ...characters }
  const editions = path.join(publicRoot, 'data', 'editions')
  if (fs.existsSync(editions)) {
    for (const name of fs.readdirSync(editions).sort()) {
      if (!name.endsWith('.json')) continue
      const file = path.join(editions, name)
      if (!fs.statSync(file).isFile()) continue
      files[`editions/${name}`] = contentTag(fs.readFileSync(file))
    }
  }
  for (const [name, edition] of [...packed].sort(([a], [b]) => a.localeCompare(b))) {
    const manifest = edition.files.get('manifest.json')
    if (manifest !== undefined) files[`editions-chapters/${name}/manifest.json`] = contentTag(manifest)
  }
  return { format: EDITION_VERSIONS_FORMAT, files }
}

/** The map as the build emits it: named by its own content, like the reader's head scripts. */
export function editionVersionsAsset(versions: EditionVersions): { source: string; fileName: string } {
  const source = JSON.stringify(versions)
  return { source, fileName: `assets/edition-versions-${contentTag(source)}.json` }
}
