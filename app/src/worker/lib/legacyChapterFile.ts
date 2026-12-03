/**
 * The per-chapter edition files the build no longer ships
 * (`/data/editions-chapters/{edition}/chNNNN.json`), answered from the pack
 * that now holds the chapter (src/data/chapterPacks.ts).
 *
 * Nothing current asks for them: the loaders read the manifest and its
 * packs. A reader page opened before the release that introduced packs, an
 * installed app on an older bundle, or an old offline copy re-saving can
 * still name them for a while, and the chapter must not go missing for them.
 * Costs two asset reads (manifest, pack) and only happens on such requests.
 */
import { chapterFileOf, chapterFromFile, isChapterPack } from '../../data/chapterPacks'

const LEGACY_CHAPTER = /^\/data\/editions-chapters\/([a-z0-9][a-z0-9-]{0,127})\/ch(\d{4,5})\.json$/

type Assets = { fetch: (request: Request) => Promise<Response> }

export function legacyChapterRequest(pathname: string): { edition: string; chapterNumber: number } | null {
  const match = LEGACY_CHAPTER.exec(pathname)
  if (!match) return null
  const chapterNumber = Number(match[2])
  return Number.isSafeInteger(chapterNumber) && chapterNumber > 0 ? { edition: match[1], chapterNumber } : null
}

/** The chapter's v1 JSON (as its own file held it, re-serialized), or null when it cannot be found. */
export async function legacyChapterBody(assets: Assets, origin: string, edition: string, chapterNumber: number): Promise<string | null> {
  const read = async (path: string): Promise<unknown> => {
    const response = await assets.fetch(new Request(new URL(path, origin)))
    if (!response.ok) return null
    try { return await response.json() } catch { return null }
  }
  const directory = `/data/editions-chapters/${edition}/`
  const manifest = await read(`${directory}manifest.json`) as { chapters?: unknown } | null
  if (!manifest || !Array.isArray(manifest.chapters)) return null
  const entry = (manifest.chapters as Array<{ number?: unknown; pack?: unknown }>).find(item => item?.number === chapterNumber)
  if (!entry || typeof entry.pack !== 'string') return null
  const pack = await read(`${directory}${chapterFileOf({ number: chapterNumber, pack: entry.pack })}`)
  if (!isChapterPack(pack)) return null
  const chapter = chapterFromFile(pack, chapterNumber)
  return chapter ? `${JSON.stringify(chapter)}\n` : null
}
