/**
 * "Catch me up" for a reader's own book (`userbook-{hex}`), shared by the
 * Worker route (`worker/routes/ownCatchUp.ts`) and the reader
 * (`lab/userBook/ownCatchUp.ts`). Pure.
 *
 * The Worker cannot read an own book (the file sits in R2 as the raw EPUB or
 * PDF; conversion happens on the reader's device), so the recap is built
 * incrementally on the reader's request: one chapter at a time, the client
 * sends that chapter's text (up to the reader's place) with the cumulative
 * recap so far, and the Worker returns the new cumulative recap. Each step is
 * kept privately in the owner's account (`u/{userId}/recaps/{bookHex}/`),
 * never shared between accounts, and deleted with the book.
 */
import { sha256Hex } from './narration/narrationCore'

export const OWN_CATCH_UP_ROUTE = '/api/own-catch-up' // api-path-ok: route name; callers wrap it in apiUrl()
/** Part of every stored key: a new prompt starts a new chain. */
export const OWN_CATCH_UP_PROMPT_VERSION = 'own-catch-up-v2'
/** One request carries one chapter, at most this many characters (sampled when longer). */
export const OWN_CATCH_UP_MAX_CHAPTER_CHARS = 32_000
/** The cumulative recap sent back with the next chapter. */
export const OWN_CATCH_UP_MAX_RECAP_CHARS = 4_000
export const OWN_CATCH_UP_MAX_TITLE_CHARS = 120
export const OWN_CATCH_UP_MAX_CHAPTER_NUMBER = 10_000

/** One stored step of the chain: the recap of everything through `chapter` (to `through`). */
export interface OwnCatchUpStep {
  version: string
  chapter: number
  /** The step covers the whole chapter (stored per chapter) or the reader's place in it (one slot per book). */
  complete: boolean
  /** 0-based last paragraph covered. */
  through: number
  /** SHA-256 of the chapter text this step summarised. */
  textHash: string
  /** SHA-256 of the cumulative recap it was built on ('' for the first step). */
  previousHash: string
  /** The cumulative recap; '' when nothing so far had anything to summarise. */
  recap: string
}

/** POST body: one chapter and the recap so far. */
export interface OwnCatchUpRequest {
  book: string
  chapter: number
  complete: boolean
  through: number
  text: string
  previous: string
  bookTitle?: string
  chapterTitle?: string
}

export interface OwnCatchUpResponse {
  recap: string
  chapter: number
  complete: boolean
  cached: boolean
}

/** GET answer: the account's stored chain for this book, through the chapter asked about. */
export interface OwnCatchUpLookup {
  steps: OwnCatchUpStep[]
  current: OwnCatchUpStep | null
}

/** Opening and closing of a text within `maxChars`, the middle marked as left out. */
export function sampleCatchUpText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const marker = ' […] '
  const head = Math.max(0, Math.floor((maxChars - marker.length) * 0.6))
  const tail = Math.max(0, maxChars - marker.length - head)
  // Never cut a character in two: a lone surrogate makes the model's API refuse the request.
  let start = head
  if (start > 0 && isHighSurrogate(text.charCodeAt(start - 1))) start--
  let end = text.length - tail
  if (end < text.length && isLowSurrogate(text.charCodeAt(end))) end++
  return `${text.slice(0, start).trimEnd()}${marker}${text.slice(end).trimStart()}`
}

const isHighSurrogate = (code: number) => code >= 0xd800 && code <= 0xdbff
const isLowSurrogate = (code: number) => code >= 0xdc00 && code <= 0xdfff

/**
 * The whole book's Summary on an own book (2 Dec 2026). The running recap above is one chain: each
 * chapter waits for the recap before it, so a 57-chapter book was 57 model calls one after another
 * and took minutes. The Summary instead asks for one short note per chapter, each on its own (they
 * run side by side and the reader sees them as they finish), then one overview written from the
 * notes. Same fast model; fewer tokens in all (no recap carried into every call, shorter answers).
 * Kept privately beside the recap chain, under `u/{userId}/recaps/{bookHex}/{OWN_BOOK_SUMMARY_VERSION}/`.
 */
export const OWN_BOOK_SUMMARY_VERSION = 'own-summary-v1'
/** One chapter's note as the overview request carries it. */
export const OWN_BOOK_NOTE_MAX_CHARS = 600
/** All the notes in one overview request (a 57-chapter book's notes run to about 17,000). */
export const OWN_BOOK_NOTES_MAX_CHARS = 40_000
export const OWN_BOOK_MAX_NOTES = 2_000
export const OWN_BOOK_OVERVIEW_MAX_CHARS = 4_000

/** One chapter's note. `note` is '' when the chapter has nothing to summarise (a title page, a dedication). */
export interface OwnBookNote {
  version: string
  chapter: number
  /** SHA-256 of the chapter text the note was written from. */
  textHash: string
  note: string
}

/** The overview, written from the notes whose hash it carries. */
export interface OwnBookOverview {
  version: string
  /** SHA-256 of the notes it was written from (ownBookNotesText). */
  notesHash: string
  overview: string
}

/** POST body for one chapter's note. */
export interface OwnBookNoteRequest {
  kind: 'note'
  book: string
  chapter: number
  text: string
  bookTitle?: string
  chapterTitle?: string
}

/** One chapter's note as the overview request carries it. */
export interface OwnBookNoteItem { chapter: number; title?: string; note: string }

/** POST body for the overview: the notes, in reading order. */
export interface OwnBookOverviewRequest {
  kind: 'overview'
  book: string
  notes: OwnBookNoteItem[]
  /** Some chapters have no note (they could not be written): the overview says nothing about them. */
  partial?: boolean
  bookTitle?: string
}

export interface OwnBookNoteResponse { note: string; chapter: number; cached: boolean }
export interface OwnBookOverviewResponse { overview: string; cached: boolean }

/** GET `?book={hex}&summary=1`: every stored note and the overview, no AI. */
export interface OwnBookSummaryLookup {
  notes: OwnBookNote[]
  overview: OwnBookOverview | null
}

/** The notes as the model reads them, and as their hash is taken (client and Worker alike). */
export function ownBookNotesText(notes: readonly OwnBookNoteItem[]): string {
  return notes.map(item => `${item.title || `Chapter ${item.chapter}`}: ${item.note}`).join('\n\n')
}

/** The hash an overview is kept under: the notes it was written from, and whether some were missing. */
export function ownBookOverviewHash(notes: readonly OwnBookNoteItem[], partial: boolean): Promise<string> {
  return sha256Hex(`${partial ? 'partial\n' : ''}${ownBookNotesText(notes)}`)
}
