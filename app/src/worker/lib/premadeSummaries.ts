/**
 * The Worker's reader of pre-made summaries files (src/premadeSummaries.ts): a static asset, parsed once per isolate
 * (the Bible's file is a few MB), so a chapter card or a whole-book Summary costs one lookup in memory. A missing
 * file is remembered too: most books have none.
 */
import { parsePremadeSummaries, premadeSummariesPath, type PremadeSummariesFile } from '../../premadeSummaries'
import type { ReplyLanguage } from '../../companion/replyLanguage'

type Assets = { fetch: (request: Request) => Promise<Response> }

/** Files kept parsed per isolate; the oldest goes first. */
export const PREMADE_SUMMARIES_MEMO_MAX = 6
const memo = new Map<string, Promise<PremadeSummariesFile | null>>()

export function resetPremadeSummariesMemo(): void {
  memo.clear()
}

export function loadPremadeSummaries(assets: Assets | undefined, origin: string, bookId: string, editionKey: string, reply: Pick<ReplyLanguage, 'code' | 'edition'>): Promise<PremadeSummariesFile | null> {
  if (!assets) return Promise.resolve(null)
  const path = premadeSummariesPath(bookId, editionKey, reply)
  const known = memo.get(path)
  if (known) {
    memo.delete(path)
    memo.set(path, known)
    return known
  }
  const pending = (async () => {
    try {
      const response = await assets.fetch(new Request(new URL(path, origin)))
      if (!response.ok) return null
      return parsePremadeSummaries(await response.json(), { bookId, editionKey, language: reply.code })
    } catch {
      return null
    }
  })()
  memo.set(path, pending)
  while (memo.size > PREMADE_SUMMARIES_MEMO_MAX) memo.delete(memo.keys().next().value as string)
  return pending
}
