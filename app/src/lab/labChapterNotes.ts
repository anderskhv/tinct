/**
 * Client side of chapter notes (Summarize "so far", chapter-end summary,
 * Primer) and of stored explanations. Both are kept on this device under the
 * `tinct:` namespace (so sign-out wipes them) and never enter the chat feed;
 * they are stored so other surfaces can reuse them.
 */
import { apiUrl } from '../utils/apiUrl'
import { CHAPTER_NOTES_ROUTE, chapterNotesCacheKey, parseChapterNotesBeats, type ChapterNotesBeat, type ChapterNotesRequest } from '../chapterNotes'
import { internalTrafficHeaders } from '../utils/internalTraffic'
import { allowanceAuthHeaders, isAllowanceUsedResponse } from './labAiAllowance'
import { aiRefusalOfResponse } from './labCompanion'
import type { LanguageCode } from '../i18n/languages'
import { readerText } from '../i18n/readerCopy'

export const CHAPTER_NOTES_STORAGE_KEY = 'tinct:chapter-notes'
export const EXPLANATIONS_STORAGE_KEY = 'tinct:explanations'
const NOTES_MAX = 120
const EXPLANATIONS_MAX = 200

type FetchLike = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

function readMap<T>(key: string): Record<string, T> {
  try { const value = JSON.parse(localStorage.getItem(key) || '{}'); return value && typeof value === 'object' ? value as Record<string, T> : {} } catch { return {} }
}
function writeMap<T extends { at: number }>(key: string, map: Record<string, T>, max: number): void {
  const entries = Object.entries(map).sort((a, b) => b[1].at - a[1].at).slice(0, max)
  try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(entries))) } catch { /* full or private */ }
}

export function chapterNotesKey(request: ChapterNotesRequest): string {
  return chapterNotesCacheKey({ ...request, through: request.kind === 'sofar' ? request.paragraphIndex ?? 0 : null })
}

export function storedChapterNotes(request: ChapterNotesRequest): ChapterNotesBeat[] | null {
  const entry = readMap<{ beats: ChapterNotesBeat[]; at: number }>(CHAPTER_NOTES_STORAGE_KEY)[chapterNotesKey(request)]
  return entry ? parseChapterNotesBeats(entry) : null
}

/**
 * `allowanceUsed`: refused because the reader's AI allowance is at zero (only while the switch is on).
 * `resting`: a provider limit, or a ceiling that could not be checked (503 `ai_resting`); the card says so above Retry.
 * `guest`: a guest's free AI is spent for today (503 `ai_resting`, cause `guest_ceiling`); the card asks them to sign in.
 */
export type ChapterNotesResult = { ok: true; beats: ChapterNotesBeat[] } | { ok: false; status: number; allowanceUsed?: true; resting?: true; guest?: true }

/**
 * A whole book's card being written for another reader (202 `pending`, worker/lib/bookNotes.ts): ask again after the
 * Worker's wait, this many times at most (about the time one card takes to write), then the card's failure and Retry.
 */
export const CHAPTER_NOTES_PENDING_TRIES = 15

function pendingWait(body: unknown): number | null {
  if (!body || typeof body !== 'object' || (body as { pending?: unknown }).pending !== true) return null
  const wait = (body as { retryAfterMs?: unknown }).retryAfterMs
  return typeof wait === 'number' && Number.isFinite(wait) ? Math.min(10_000, Math.max(250, wait)) : 2_000
}

export async function fetchChapterNotes(request: ChapterNotesRequest, options: { fetchImpl?: FetchLike; readToken?: () => Promise<string | null>; sleep?: (ms: number) => Promise<void> } = {}): Promise<ChapterNotesResult> {
  const stored = storedChapterNotes(request)
  if (stored) return { ok: true, beats: stored }
  const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? (url: string, init: RequestInit) => fetch(url, init) : null)
  if (!fetchImpl) return { ok: false, status: 0 }
  try {
    // The session goes along so a signed-in reader's card draws on their own allowance, never the guest ceiling.
    const token = options.readToken ? await options.readToken().catch(() => null) : null
    const ask = () => fetchImpl(apiUrl(CHAPTER_NOTES_ROUTE), { method: 'POST', headers: { 'Content-Type': 'application/json', ...allowanceAuthHeaders(token), ...internalTrafficHeaders() }, body: JSON.stringify(request) })
    const sleep = options.sleep ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)))
    let response = await ask()
    for (let tries = 0; response.status === 202 && tries < CHAPTER_NOTES_PENDING_TRIES; tries++) {
      const wait = pendingWait(await response.json().catch(() => null))
      if (wait === null) break
      await sleep(wait)
      response = await ask()
    }
    if (response.status === 202) return { ok: false, status: 202 }
    if (!response.ok) {
      if (await isAllowanceUsedResponse(response)) return { ok: false, status: response.status, allowanceUsed: true }
      if (response.status === 503) { const refusal = await aiRefusalOfResponse(response); if (refusal) return { ok: false, status: response.status, ...(refusal === 'guest' ? { guest: true as const } : { resting: true as const }) } }
      return { ok: false, status: response.status }
    }
    const beats = parseChapterNotesBeats(await response.json())
    if (!beats) return { ok: false, status: response.status }
    keepChapterNotes(request, beats)
    return { ok: true, beats }
  } catch {
    return { ok: false, status: 0 }
  }
}

/** Keep a chapter's notes on this device, so a reopen is instant (also an own book's: userBook/ownChapterNotes.ts). */
export function keepChapterNotes(request: ChapterNotesRequest, beats: ChapterNotesBeat[]): void {
  const map = readMap<{ beats: ChapterNotesBeat[]; at: number }>(CHAPTER_NOTES_STORAGE_KEY)
  map[chapterNotesKey(request)] = { beats, at: Date.now() }
  writeMap(CHAPTER_NOTES_STORAGE_KEY, map, NOTES_MAX)
}

export interface StoredExplanation { bookId: string; chapterNumber: number; paragraphIndex: number; passage: string; answer: string; at: number }

/** Keep an explanation for reuse, outside the chat feed. Same passage → replaced. */
export function saveExplanation(entry: Omit<StoredExplanation, 'at'>, now = Date.now()): void {
  if (!entry.answer.trim() || !entry.passage.trim()) return
  const map = readMap<StoredExplanation>(EXPLANATIONS_STORAGE_KEY)
  map[`${entry.bookId}/${entry.chapterNumber}/${entry.paragraphIndex}/${entry.passage.slice(0, 120)}`] = { ...entry, at: now }
  writeMap(EXPLANATIONS_STORAGE_KEY, map, EXPLANATIONS_MAX)
}

/** Beats that all stand under one title are one text in paragraphs (the whole-book Summary's, under the book's name). */
function plainParagraphs(beats: ChapterNotesBeat[]): boolean {
  return beats.length > 1 && beats.every(beat => beat.title === beats[0].title)
}

export function chapterNotesText(title: string, beats: ChapterNotesBeat[]): string {
  if (plainParagraphs(beats)) return [title, ...beats.map(beat => beat.text)].join('\n')
  return [title, ...beats.map(beat => `${beat.title}: ${beat.text}`)].join('\n')
}

/** The card as plain text for Copy: its title, then each beat's title and text, blocks separated by blank lines. */
export function chapterNotesPlainText(title: string, beats: ChapterNotesBeat[]): string {
  if (plainParagraphs(beats)) return [title, ...beats.map(beat => beat.text)].join('\n\n')
  return [title, ...beats.map(beat => `${beat.title}\n${beat.text}`)].join('\n\n')
}

/**
 * The chapter pill's Summary (the phone's ✧ Summary chip, the desktop margin's start card): a summary of that
 * chapter, the whole of it, wherever the reader is in it (Anders, 11 Nov 2026). It is the chapter-end card's request
 * (`end`) under the pill's own name; never the chapter "so far", and never Catch me up's "what came before".
 */
export const CHAPTER_SUMMARY_KIND = 'end' as const

/** A chapter card's title: the page's own names for them (✧ Primer, ✧ Recap, ✧ Summary). */
export function chapterNotesTitle(kind: 'primer' | 'end' | 'sofar', label: string, as?: 'summary'): string {
  if (kind === 'primer') return `Primer · ${label}`
  if (kind === 'end') return `${as === 'summary' ? 'Summary' : 'Recap'} · ${label}`
  return `Summary · ${label} so far`
}

/**
 * A chapter card's title as shown, in the reader's interface language (Danish step 2): the English title above keeps
 * carrying the card into Chat and Talk; only its words are put in the language here ("Resumé · Kapitel 3").
 */
export function chapterNotesShownTitle(title: string, lang: LanguageCode): string {
  if (lang === 'en') return title
  const match = title.match(/^(Primer|Summary|Recap) · (.*?)( so far)?$/s)
  if (!match) return title
  const name = readerText(lang, match[1] === 'Primer' ? 'card.primer' : match[1] === 'Recap' ? 'card.recap' : 'card.summary')
  return match[3] ? readerText(lang, 'card.soFar', { name, chapter: match[2] }) : `${name} · ${match[2]}`
}
