import { CHAPTER_SHARDED_EDITION_IDS } from '../data/editionShardRegistry'
import { editionFileVersion } from '../data/editionUrls'
import { loadEditionVersions } from '../data/editionVersions'
import { chapterFileOf, chapterFromFile, legacyChapterFile, type ChapterFileEntry } from '../data/chapterPacks'
import { isUserBookId } from '../lab/userBook/userBookId'
import { registeredUserBook } from '../lab/userBook/userBookSource'

/**
 * Resolve the exact edition chapter text a session's anchors point at.
 * Chapter-sharded editions live under `/data/editions-chapters/{bookId}-{editionKey}/`,
 * whose manifest names the file holding each chapter (a pack when served,
 * `chNNNN.json` in the repository); editions that are not sharded, or whose
 * chapter cannot be read, fall back to the whole-book `/data/editions/{book}-{edition}.json`.
 */
export interface ResolvedChapterText {
  title: string
  paragraphs: string[]
}

type FetchLike = (input: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>

export function chapterShardPath(chapterNumber: number): string {
  return legacyChapterFile(chapterNumber)
}

function paragraphsOf(value: unknown): string[] | null {
  if (!value || typeof value !== 'object') return null
  const paragraphs = (value as { paragraphs?: unknown }).paragraphs
  if (!Array.isArray(paragraphs)) return null
  const clean = paragraphs.filter((item): item is string => typeof item === 'string')
  return clean.length > 0 ? clean : null
}

function titleOf(value: unknown, fallback: string): string {
  const title = (value as { title?: unknown } | null)?.title
  return typeof title === 'string' && title.trim() ? title : fallback
}

export async function loadChapterText(input: {
  bookId: string
  editionKey: string
  chapterNumber: number
  fetchImpl?: FetchLike
  version?: string
}): Promise<ResolvedChapterText | null> {
  // A reader's own book is on this device only; it is never fetched.
  if (isUserBookId(input.bookId)) {
    const chapter = registeredUserBook(input.bookId)?.chapters.find(item => item.number === input.chapterNumber)
    return chapter ? { title: chapter.title, paragraphs: chapter.paragraphs } : null
  }
  const fetchImpl = input.fetchImpl ?? (typeof fetch === 'function' ? (url: string) => fetch(url) : null)
  if (!fetchImpl) return null
  // Each file under the content tag the build gives it (src/data/editionVersions.ts; a pack's from its manifest), as
  // the reader's own loaders ask, so the copy they read serves this too; else `version`, else untagged.
  const versions = await loadEditionVersions()
  const tagged = (map: unknown, key: string) => {
    const tag = editionFileVersion(map, key, input.version || '')
    return tag ? `?v=${encodeURIComponent(tag)}` : ''
  }
  let packVersions: unknown = null
  const fallbackTitle = `Chapter ${input.chapterNumber}`
  const directory = `/data/editions-chapters/${input.bookId}-${input.editionKey}/`
  if ((CHAPTER_SHARDED_EDITION_IDS as readonly string[]).includes(`${input.bookId}-${input.editionKey}`)) {
    const read = async (file: string): Promise<ResolvedChapterText | null> => {
      try {
        const res = await fetchImpl(`${directory}${file}${tagged(packVersions, file)}`)
        if (!res.ok) return null
        const data = chapterFromFile(await res.json(), input.chapterNumber)
        const paragraphs = paragraphsOf(data)
        return paragraphs ? { title: titleOf(data, fallbackTitle), paragraphs } : null
      } catch {
        return null
      }
    }
    // The manifest names the file that holds the chapter (a pack, src/data/chapterPacks.ts).
    let file: string | null = null
    try {
      const res = await fetchImpl(`${directory}manifest.json${tagged(versions, `editions-chapters/${input.bookId}-${input.editionKey}/manifest.json`)}`)
      const manifest = res.ok ? await res.json() as { chapters?: unknown; fileVersions?: unknown } : null
      packVersions = manifest?.fileVersions ?? null
      const entry = Array.isArray(manifest?.chapters)
        ? (manifest.chapters as ChapterFileEntry[]).find(item => item?.number === input.chapterNumber)
        : undefined
      if (entry) file = chapterFileOf(entry)
    } catch { /* the chapter's own file below */ }
    const chapter = (file && await read(file))
      // Without a manifest entry, or a pack that cannot be read: the chapter's own (v1) file.
      ?? (file !== legacyChapterFile(input.chapterNumber) ? await read(legacyChapterFile(input.chapterNumber)) : null)
    if (chapter) return chapter
  }
  try {
    const res = await fetchImpl(`/data/editions/${input.bookId}-${input.editionKey}.json${tagged(versions, `editions/${input.bookId}-${input.editionKey}.json`)}`)
    if (!res.ok) return null
    const data = await res.json() as { chapters?: unknown }
    if (!Array.isArray(data?.chapters)) return null
    const chapter = data.chapters.find(item => (item as { number?: unknown })?.number === input.chapterNumber)
    const paragraphs = paragraphsOf(chapter)
    if (!paragraphs) return null
    return { title: titleOf(chapter, fallbackTitle), paragraphs }
  } catch {
    return null
  }
}
