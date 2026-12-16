/**
 * Chapter packs: how a chapter-sharded edition is served.
 *
 * The repository keeps one file per chapter (`public/data/editions-chapters/
 * {bookId}-{editionKey}/chNNNN.json`, format v1, written by
 * scripts/split-edition-chapters.cjs). Cloudflare's free plan allows 20,000
 * static files per Worker, and those chapter files were about 16,000 of them,
 * so `npm run build` serves them in packs instead (scripts/chapter-packs.ts):
 * consecutive chapters in one file of about CHAPTER_PACK_TARGET_BYTES, the
 * manifest (format v2) naming the pack that holds each chapter. A reader
 * fetches a pack once and takes the chapter it needs; the neighbouring
 * chapters come with it, so a page turn into them needs no request.
 *
 * Every reader of these files accepts both formats: the dev server serves
 * the v1 files from public/, and a reader who saved a book offline before
 * packs existed keeps a v1 manifest and its chapter files in the service
 * worker's cache.
 *
 * Keep this module free of imports: the Worker, the app and the build use it.
 */

export const CHAPTER_MANIFEST_FORMAT_V1 = 'tinct-edition-chapters-v1'
export const CHAPTER_MANIFEST_FORMAT_V2 = 'tinct-edition-chapters-v2'
export const CHAPTER_PACK_FORMAT = 'tinct-edition-chapter-pack-v1'

/** Raw bytes a pack aims for (uncompressed; about a third of that on the wire). */
export const CHAPTER_PACK_TARGET_BYTES = 128 * 1024

/** A manifest chapter entry as far as finding its text goes. */
export interface ChapterFileEntry {
  number: number
  /** v1: the chapter's own file (`chNNNN.json`). */
  path?: string
  /** v2: the pack file that holds the chapter, under the key `String(number)`. */
  pack?: string
}

export function isChapterManifestFormat(format: unknown): boolean {
  return format === CHAPTER_MANIFEST_FORMAT_V1 || format === CHAPTER_MANIFEST_FORMAT_V2
}

/** The v1 name of a chapter's own file, as split-edition-chapters.cjs writes it. */
export function legacyChapterFile(chapterNumber: number): string {
  return `ch${String(chapterNumber).padStart(4, '0')}.json`
}

const SAFE_FILE = /^[a-z0-9][a-z0-9._-]*\.json$/i

/** The file (in the edition's chapter directory) that holds this chapter's text. */
export function chapterFileOf(entry: ChapterFileEntry): string {
  const file = typeof entry.pack === 'string' && entry.pack ? entry.pack
    : typeof entry.path === 'string' && entry.path ? entry.path
      : legacyChapterFile(entry.number)
  // A manifest names files beside it, never elsewhere.
  return SAFE_FILE.test(file) && !file.includes('..') ? file : legacyChapterFile(entry.number)
}

/** Whether a fetched file is a pack (several chapters) rather than one chapter. */
export function isChapterPack(data: unknown): data is { format: string; chapters: Record<string, unknown> } {
  if (!data || typeof data !== 'object') return false
  const record = data as { format?: unknown; chapters?: unknown }
  return record.format === CHAPTER_PACK_FORMAT && !!record.chapters && typeof record.chapters === 'object' && !Array.isArray(record.chapters)
}

/**
 * The chapter object for `chapterNumber` from a fetched chapter file: the
 * pack's entry for it, or the v1 file itself. Null when the pack lacks it.
 */
export function chapterFromFile(data: unknown, chapterNumber: number): unknown | null {
  if (isChapterPack(data)) {
    const chapter = data.chapters[String(chapterNumber)]
    return chapter && typeof chapter === 'object' ? chapter : null
  }
  return data && typeof data === 'object' ? data : null
}

/** The distinct files a manifest's chapters are read from, in chapter order. */
export function manifestChapterFiles(chapters: readonly ChapterFileEntry[]): string[] {
  const files: string[] = []
  const seen = new Set<string>()
  for (const entry of chapters) {
    if (!entry || typeof entry.number !== 'number') continue
    const file = chapterFileOf(entry)
    if (seen.has(file)) continue
    seen.add(file)
    files.push(file)
  }
  return files
}
