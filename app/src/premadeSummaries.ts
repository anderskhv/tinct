/**
 * Pre-made summaries (Anders, 9 Dec 2026): chapter cards and whole-book Summary entries written ahead of readers, in
 * the conversation (on his subscription, as editions are, CLAUDE.md), and shipped as static files. The Worker serves
 * them before the edge cache, the shared store and the model, for the default request only: Standard length (the
 * default every reader starts on, aiSettings.ts), no instructions of the reader's own, the file's language.
 *
 * One file per book, edition and language: `/data/summaries/<bookId>-<editionKey>.json` in the edition's own
 * language, `/data/summaries/<bookId>-<editionKey>-<lang>.json` for another. Format:
 *
 *   {
 *     "format": "tinct-summaries-v1", "bookId": "bible", "editionKey": "kjv-en", "language": "en",
 *     "length": "standard",
 *     "promptVersions": { "end": "notes-v4", "primer": "notes-v5", "summary": "catch-up-v5" },
 *     "chapters": { "1": { "end": { "beats": [{ "title": "…", "text": "…" }] }, "primer": { "beats": [ … ] } } },
 *     "summary": { "<unitId>": "entry text" }
 *   }
 *
 * `chapters` holds a chapter's "in brief" (`end`) and Primer cards, the beats exactly as production returns them
 * (parseChapterNotesBeats); `summary` holds the whole book's Summary entries (Catch me up's timeline over the whole
 * book, by unit id: catchUpPlan wholeBook). Any part may be missing; what is missing is generated as before. A kind
 * is served only while its prompt version is production's, so a prompt bump retires it. Checked by
 * `scripts/validate-summaries.cjs`.
 */
import { CHAPTER_NOTES_PROMPT_VERSIONS, parseChapterNotesBeats, type ChapterNotesBeat } from './chapterNotes'
import { CATCH_UP_PROMPT_VERSION } from './catchUp'
import { aiShorterLength, type AiRequestPrefs } from './aiSettings'
import { isUsableRecapSummary } from './recapSummary'
import type { ReplyLanguage } from './companion/replyLanguage'

export const PREMADE_SUMMARIES_FORMAT = 'tinct-summaries-v1'
/** The length every pre-made card is written at: the default (AI_LENGTH_DEFAULT). */
export const PREMADE_SUMMARIES_LENGTH = 'standard'
export type PremadeChapterKind = 'end' | 'primer'

export interface PremadeSummariesFile {
  format: typeof PREMADE_SUMMARIES_FORMAT
  bookId: string
  editionKey: string
  language: string
  length: typeof PREMADE_SUMMARIES_LENGTH
  promptVersions: Partial<Record<PremadeChapterKind | 'summary', string>>
  chapters?: Record<string, Partial<Record<PremadeChapterKind, { beats: ChapterNotesBeat[] }>>>
  summary?: Record<string, string>
}

/** The file for this book, edition and answer language. */
export function premadeSummariesPath(bookId: string, editionKey: string, reply: Pick<ReplyLanguage, 'code' | 'edition'>): string {
  return `/data/summaries/${bookId}-${editionKey}${reply.code === reply.edition ? '' : `-${reply.code}`}.json`
}

/** Pre-made cards answer only the default request: Standard length, nothing of the reader's own. */
export function premadeServes(ai: AiRequestPrefs | undefined): boolean {
  return aiShorterLength(ai) === PREMADE_SUMMARIES_LENGTH && !ai?.instructions?.some(text => text.trim())
}

/** The file, if it is one of ours for this book, edition and language; anything else is null. */
export function parsePremadeSummaries(raw: unknown, expect: { bookId: string; editionKey: string; language: string }): PremadeSummariesFile | null {
  if (!raw || typeof raw !== 'object') return null
  const file = raw as Partial<PremadeSummariesFile>
  if (file.format !== PREMADE_SUMMARIES_FORMAT || file.length !== PREMADE_SUMMARIES_LENGTH) return null
  if (file.bookId !== expect.bookId || file.editionKey !== expect.editionKey || file.language !== expect.language) return null
  if (!file.promptVersions || typeof file.promptVersions !== 'object') return null
  return file as PremadeSummariesFile
}

/** A chapter's pre-made card, while its prompt version is production's. */
export function premadeChapterCard(file: PremadeSummariesFile | null, chapterNumber: number, kind: PremadeChapterKind): ChapterNotesBeat[] | null {
  if (!file || file.promptVersions[kind] !== CHAPTER_NOTES_PROMPT_VERSIONS[kind]) return null
  return parseChapterNotesBeats(file.chapters?.[String(chapterNumber)]?.[kind] ?? null)
}

/** A whole-book Summary entry, while Catch me up's prompt version is production's. */
export function premadeSummaryEntry(file: PremadeSummariesFile | null, unitId: string): string | null {
  if (!file || file.promptVersions.summary !== CATCH_UP_PROMPT_VERSION) return null
  const text = file.summary?.[unitId]
  return isUsableRecapSummary(text) ? text.trim() : null
}
