/**
 * Chapter notes: the short titled "beats" card behind Summarize ("so far"),
 * the chapter-end summary and Primer. Shared by the Worker route and the lab
 * client. Notes depend only on the text, so the Worker caches them for every
 * reader; the client keeps its own copies per book/edition/chapter/kind so a
 * reopen is instant and the notes can be reused elsewhere (they never enter
 * the chat feed).
 */
import { aiPrefsSignature, type AiRequestPrefs } from './aiSettings'
import { replyLanguageKeyFor } from './companion/replyLanguage'

export const CHAPTER_NOTES_ROUTE = '/api/lab-chapter-notes' // api-path-ok: route name; callers wrap it in apiUrl()
export const CHAPTER_NOTES_CACHE_TTL_SECONDS = 30 * 24 * 60 * 60

export type ChapterNotesKind = 'sofar' | 'end' | 'primer'

/**
 * Prompt version per kind, the first segment of every cache key (Worker and
 * device). Bump a kind's version when its prompt changes so cards written by
 * the old prompt are never served again; the other kinds keep their caches.
 * 2026-10-07: `end` v2 adds one text-grounded observation per beat, v3 is the
 * tested prompt on Sonnet; `primer` v2 is two beats on Sonnet (no "And").
 * 2026-10-08: `primer` v3 prepares the reader (why the chapter is interesting,
 * what to expect, what to watch for), at most one line on what came before.
 * 2026-10-14: every kind bumped once: a beat longer than the old 320-character
 * cap was cut mid-word ("muttered self-a"); those cached notes are rewritten.
 * 2026-11-11: `primer` prompt v4 (key notes-v5): the chapter's role in its book, how it
 * is built, then "Watch for" (three beats; v3 was why it is interesting + "Watch for").
 * A reader's own book's Primer cards (userBook/ownChapterNotes.ts, the companion's v5 own-book
 * primer with the same three parts) are kept on the device under this key too, so notes-v5 also
 * retires the own-book cards made by the earlier gist-and-sections primer.
 */
export const CHAPTER_NOTES_PROMPT_VERSIONS: Readonly<Record<ChapterNotesKind, string>> = Object.freeze({
  sofar: 'notes-v2',
  end: 'notes-v4',
  primer: 'notes-v5',
})
/**
 * A whole book of a collection (the Bible's Colossians): `book:<name>` on a Primer or Summary pressed on that book's
 * title page (Anders, 16 Dec 2026: "1 yes"). It covers every chapter of that book; a chapter page keeps the chapter's
 * scope (no `scope`). Its cards have their own prompts, so their own versions, the first segment of their keys.
 */
export const BOOK_SCOPE_PREFIX = 'book:'
export type BookNotesKind = Extract<ChapterNotesKind, 'primer' | 'end'>
/**
 * The whole-book Summary's prompt and content version (worker/lib/bookSummary.ts): the first segment of its key in the
 * edge cache, the shared store and on the device. Bump it when the prompt or what the model is given changes, so every
 * book's summary is written again.
 */
export const BOOK_SUMMARY_PROMPT_VERSION = 'book-summary-v1'
export const BOOK_NOTES_PROMPT_VERSIONS: Readonly<Record<BookNotesKind, string>> = Object.freeze({
  primer: 'book-notes-v1',
  end: BOOK_SUMMARY_PROMPT_VERSION,
})
/**
 * The whole edition as one unit: `scope: "whole"` on a Summary (`end`) pressed on a book's title page (Anders, 18 Dec
 * 2026: "generate by book and store"). One summary per book, edition and answer language, written the first time a
 * reader asks and served to every reader after. A book of the Bible is its own unit (`book:<name>`), as before.
 */
export const WHOLE_BOOK_SCOPE = 'whole'
/** A book's name as the edition's sections tree gives it: "Colossians", "1 Corinthians", "Esther (Greek)". */
const BOOK_NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ().,'’-]{0,59}$/u

/** `book:Colossians` → "Colossians"; null for anything else (no scope, a chapter's, a malformed one). */
export function bookScopeName(scope: unknown): string | null {
  if (typeof scope !== 'string' || !scope.startsWith(BOOK_SCOPE_PREFIX)) return null
  const name = scope.slice(BOOK_SCOPE_PREFIX.length)
  return name === name.trim() && BOOK_NAME_PATTERN.test(name) ? name : null
}

export function bookScope(name: string): string {
  return `${BOOK_SCOPE_PREFIX}${name}`
}

/** The book's segment in a cache key: "book-colossians", "book-1-corinthians", "book-esther-greek". */
export function bookScopeSlug(name: string): string {
  return `book-${name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`
}

/** The scope's segment in a key: "whole", "book-colossians"; null for a chapter's card or a malformed scope. */
export function notesScopeSlug(scope: unknown): string | null {
  if (scope === WHOLE_BOOK_SCOPE) return WHOLE_BOOK_SCOPE
  const name = bookScopeName(scope)
  return name ? bookScopeSlug(name) : null
}

/**
 * The whole-book Summary: `end` with a scope (the whole edition, or one book of the Bible). It is the same for every
 * reader: the reader's length and instructions are not part of it (its key carries the answer language only).
 */
export function isBookSummary(input: { kind: ChapterNotesKind; scope?: unknown }): boolean {
  return input.kind === 'end' && notesScopeSlug(input.scope) !== null
}

/** `items`: a beat that is a list (a Primer's people, terms, threads), one entry a line; `text` is them joined. */
export interface ChapterNotesBeat { title: string; text: string; items?: string[] }

export interface ChapterNotesRequest {
  bookId: string
  editionKey: string
  chapterNumber: number
  kind: ChapterNotesKind
  /** "So far" only: the paragraph the reader is in. */
  paragraphIndex?: number
  bookTitle?: string
  /**
   * `book:<name>`: the card is the whole book's (a biblical book's title page), not the chapter's; `chapterNumber`
   * is then that book's first chapter. Primer and the whole-chapter summary (`end`) only. `whole`: the whole
   * edition's Summary (`end` only), from the book's own title page; `chapterNumber` is its first chapter.
   */
  scope?: string
  /**
   * The reader's AI settings for this card (aiSettings.ts): Summary's row for
   * "so far" and "in brief", Primer's for a primer. A card with settings is
   * the reader's own: its cache key carries them (chapterNotesCacheKey).
   */
  ai?: AiRequestPrefs
}

export interface ChapterNotesResponse {
  beats: ChapterNotesBeat[]
  kind: ChapterNotesKind
  chapterNumber: number
  /** "So far": the last paragraph covered; null for whole-chapter kinds. */
  through: number | null
  /** The book's scope (`book:<name>`) when the card is a whole book's. */
  scope?: string
  /**
   * `static`: a pre-made card shipped with the edition (premadeSummaries.ts). `store`: the durable shared store
   * (worker/lib/sharedAiCards.ts), the edge cache having missed.
   */
  source: 'static' | 'cache' | 'store' | 'model'
}

/** A card keeps at most four beats, whatever length the reader set (Detailed is the prompt as written). */
const MAX_BEATS = 4
const MAX_TITLE = 60
// The prompts ask for 35–45 words; this only guards against a runaway answer.
const MAX_TEXT = 700

/** Text within `max` characters, never cut mid-word: at the last sentence end, else the last word. */
export function clipBeatText(text: string, max = MAX_TEXT): string {
  if (text.length <= max) return text
  const head = text.slice(0, max)
  let end = -1
  for (const match of head.matchAll(/[.!?]["'”’)]?(?=\s)/g)) end = match.index + match[0].length
  if (end > max / 2) return head.slice(0, end)
  const word = head.lastIndexOf(' ')
  return `${(word > 0 ? head.slice(0, word) : head).replace(/[\s,;:—–-]+$/, '')}…`
}

/** Accepts `{beats:[{title,text}]}` with 1–4 non-empty beats; anything else is null. */
export function parseChapterNotesBeats(raw: unknown, maxBeats = MAX_BEATS): ChapterNotesBeat[] | null {
  const list = raw && typeof raw === 'object' ? (raw as { beats?: unknown }).beats : null
  if (!Array.isArray(list)) return null
  const beats = list.flatMap(item => {
    if (!item || typeof item !== 'object') return []
    const { title, text } = item as Record<string, unknown>
    if (typeof title !== 'string' || typeof text !== 'string') return []
    const t = title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE)
    const x = clipBeatText(text.replace(/\s+/g, ' ').trim())
    return t && x ? [{ title: t, text: x }] : []
  }).slice(0, maxBeats)
  return beats.length ? beats : null
}

export function chapterNotesCacheKey(input: { bookId: string; editionKey: string; chapterNumber: number; kind: ChapterNotesKind; through?: number | null; ai?: AiRequestPrefs; scope?: string }): string {
  // One shared card per shorter length (Standard, Brief); a reader with instructions has their own; Detailed and
  // a request that names no length share the key the cards always had.
  const prefs = aiPrefsSignature(input.ai)
  // The answer's language (Danish step 1): no segment for English on an English edition, so those cards keep their
  // keys; `reply-<code>` otherwise, so a Danish card never shares an English one's key and a Danish edition's cards
  // from before (no language rule) are never served again.
  const language = replyLanguageKeyFor(input.bookId, input.editionKey, input.ai?.replyLanguage)
  const tail = `${prefs ? `/${prefs}` : ''}${language ? `/${language}` : ''}`
  // A whole book's card: by edition, book and language (and the shared length), never by chapter. The whole-book
  // Summary is one per book, edition and language: no length, nothing of the reader's own.
  const slug = input.kind !== 'sofar' ? notesScopeSlug(input.scope) : null
  if (slug && input.kind === 'end') return `${BOOK_SUMMARY_PROMPT_VERSION}/${input.bookId}/${input.editionKey}/${slug}/end/all${language ? `/${language}` : ''}`
  if (slug && slug !== WHOLE_BOOK_SCOPE) return `${BOOK_NOTES_PROMPT_VERSIONS[input.kind as BookNotesKind]}/${input.bookId}/${input.editionKey}/${slug}/${input.kind}/all${tail}`
  return `${CHAPTER_NOTES_PROMPT_VERSIONS[input.kind]}/${input.bookId}/${input.editionKey}/${input.chapterNumber}/${input.kind}/${input.through ?? 'all'}${tail}`
}
