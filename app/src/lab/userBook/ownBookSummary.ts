/**
 * The whole book's Summary on a reader's own book (`/api/own-catch-up`, kinds `note` and `overview`;
 * shared contract in `src/ownCatchUp.ts`).
 *
 * Why not the running recap (ownCatchUp.ts): that is one chain, each chapter waiting for the recap
 * before it, so a 57-chapter book was 57 model calls one after another and took minutes (2 Dec 2026).
 * Here every chapter gets a short note of its own, asked for OWN_BOOK_SUMMARY_CONCURRENCY at a time;
 * the reader sees the notes as they finish, then one overview is written from them. Notes the
 * account already holds (same chapter text) are read back in one lookup and cost no AI.
 *
 * The work belongs to the book, not to the card showing it (Anders: "if you click away it stops"):
 * `startOwnBookSummary` keeps one run per book in this module, so closing the card, opening
 * another or moving on leaves it running, and opening the Summary again shows it where it is.
 * Every finished note is kept by the Worker as it arrives, so even a reload resumes, never redoes.
 */
import {
  OWN_BOOK_NOTE_MAX_CHARS,
  OWN_BOOK_NOTES_MAX_CHARS,
  OWN_CATCH_UP_MAX_TITLE_CHARS,
  OWN_CATCH_UP_ROUTE,
  ownBookOverviewHash,
  type OwnBookNoteItem,
  type OwnBookNoteRequest,
  type OwnBookOverviewRequest,
  type OwnBookSummaryLookup,
} from '../../ownCatchUp'
import { sha256Hex } from '../../narration/narrationCore'
import { apiUrl } from '../../utils/apiUrl'
import { internalTrafficHeaders } from '../../utils/internalTraffic'
import { isAllowanceUsedResponse } from '../labAiAllowance'
import { AI_RESTING_ERROR_TYPE, labChatErrorType } from '../labCompanion'
import { OWN_CATCH_UP_RATE_WAIT_MS, OWN_CATCH_UP_RATE_WAITS, OWN_CATCH_UP_RETRY_MS, type OwnCatchUpPlanStep } from './ownCatchUp'

/**
 * Chapters asked for at once. Ten keeps a 57-chapter book to six rounds: about half a minute even at
 * 3–6 s a chapter, and its 58 model requests inside the Worker's 60 a minute (a longer book waits that out).
 */
export const OWN_BOOK_SUMMARY_CONCURRENCY = 10

type FetchLike = (input: string, init: RequestInit) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; headers?: { get(name: string): string | null } }>

/** Why a run stopped short: the same shape the running recap reports (ownCatchUpFailureReason reads it). */
export interface OwnBookSummaryFailure { status: number; allowanceUsed?: true; resting?: true; chapter?: number; title?: string }

export interface OwnBookSummaryState {
  phase: 'loading' | 'ok' | 'error'
  /** Chapters with text: the notes the Summary is written from. */
  total: number
  /** Finished notes by chapter; '' when a chapter has nothing to summarise (a title page). */
  notes: Readonly<Record<number, string>>
  /** Chapters whose note could not be written, even on a second try. The overview is written without them. */
  failed: readonly number[]
  /** The whole book in one entry, once written. */
  overview: string | null
  /** Set when phase is 'error': what stopped the run. Notes already written stay. */
  error?: OwnBookSummaryFailure
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

function retryAfterMs(response: Awaited<ReturnType<FetchLike>>): number {
  const seconds = Number(response.headers?.get('retry-after'))
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 60) * 1000 : OWN_CATCH_UP_RATE_WAIT_MS
}

type Outcome<T> = { ok: true; value: T } | { ok: false; status: number; allowanceUsed?: true; resting?: true }

async function post<T>(fetchImpl: FetchLike, headers: Record<string, string>, body: unknown, read: (data: Record<string, unknown> | null) => T | null, sleep: (ms: number) => Promise<void>, cancelled: () => boolean): Promise<Outcome<T>> {
  let rateWaits = 0
  let retried = false
  for (;;) {
    let outcome: Outcome<T> & { waitMs?: number }
    try {
      const response = await fetchImpl(apiUrl(OWN_CATCH_UP_ROUTE), { method: 'POST', headers, body: JSON.stringify(body) })
      if (response.ok) {
        const value = read(await response.json() as Record<string, unknown> | null)
        // A 200 without the answer is the model's fault, not the reader's: an unusable answer.
        outcome = value === null ? { ok: false, status: 502 } : { ok: true, value }
      } else if (await isAllowanceUsedResponse(response)) outcome = { ok: false, status: response.status, allowanceUsed: true }
      else if (response.status === 429) outcome = { ok: false, status: 429, waitMs: retryAfterMs(response) }
      else if (response.status === 503 && await labChatErrorType(response) === AI_RESTING_ERROR_TYPE) outcome = { ok: false, status: 503, resting: true }
      else outcome = { ok: false, status: response.status }
    } catch {
      outcome = { ok: false, status: 0 }
    }
    if (outcome.ok || cancelled()) return outcome
    // The per-minute limit: wait it out and ask again for the same thing.
    if (outcome.status === 429 && rateWaits < OWN_CATCH_UP_RATE_WAITS) {
      rateWaits++
      await sleep(outcome.waitMs ?? OWN_CATCH_UP_RATE_WAIT_MS)
      continue
    }
    // An unusable answer or a dropped connection: once more.
    if ((outcome.status === 502 || outcome.status === 0) && !retried) {
      retried = true
      await sleep(OWN_CATCH_UP_RETRY_MS)
      continue
    }
    const { waitMs: _waitMs, ...failure } = outcome
    return failure
  }
}

/** Failures that stop every chapter, not only the one that met them: no point asking for the rest. */
const stopsTheRun = (failure: { status: number; allowanceUsed?: true; resting?: true }) =>
  !!failure.allowanceUsed || !!failure.resting || failure.status === 401 || failure.status === 403 || failure.status === 404 || failure.status === 429 || failure.status === 503

/**
 * The notes going into the overview, in reading order, within the request's caps: an over-long note is cut,
 * and a book whose notes together run past the cap has each cut evenly.
 */
export function ownBookOverviewNotes(steps: readonly OwnCatchUpPlanStep[], notes: Readonly<Record<number, string>>): OwnBookNoteItem[] {
  const items = steps
    .filter(step => notes[step.chapter])
    .map(step => ({ chapter: step.chapter, ...(step.title ? { title: step.title } : {}), note: notes[step.chapter].slice(0, OWN_BOOK_NOTE_MAX_CHARS) }))
  const total = items.reduce((sum, item) => sum + item.note.length, 0)
  if (total <= OWN_BOOK_NOTES_MAX_CHARS) return items
  const each = Math.max(40, Math.floor(OWN_BOOK_NOTES_MAX_CHARS / items.length))
  return items.map(item => ({ ...item, note: item.note.slice(0, each) }))
}

/**
 * Build (or read back) the whole book's Summary. One GET reads every note the account holds; the chapters it
 * lacks are asked for `concurrency` at a time, in reading order; then the overview. `onUpdate` gets every change
 * (a note arriving, the overview). One chapter that cannot be written is left out and named; the Summary is still
 * written from the rest. Any failure is a state, never a throw; `seed` carries notes this device already has.
 */
export async function buildOwnBookSummary(input: {
  bookHex: string
  bookTitle?: string
  steps: readonly OwnCatchUpPlanStep[]
  token: string | null
  seed?: Readonly<Record<number, string>>
  fetchImpl?: FetchLike
  onUpdate?: (state: OwnBookSummaryState) => void
  cancelled?: () => boolean
  concurrency?: number
  /** Tests: the waits between attempts. */
  sleep?: (ms: number) => Promise<void>
}): Promise<OwnBookSummaryState> {
  const sleep = input.sleep ?? defaultSleep
  const cancelled = input.cancelled ?? (() => false)
  const steps = input.steps
  const notes: Record<number, string> = {}
  const failed: number[] = []
  let overview: string | null = null
  const snapshot = (phase: OwnBookSummaryState['phase'], error?: OwnBookSummaryFailure): OwnBookSummaryState =>
    ({ phase, total: steps.length, notes: { ...notes }, failed: [...failed].sort((a, b) => a - b), overview, ...(error ? { error } : {}) })
  const fail = (error: OwnBookSummaryFailure) => { const state = snapshot('error', error); input.onUpdate?.(state); return state }

  const fetchImpl = input.fetchImpl ?? (typeof fetch === 'function' ? (url: string, init: RequestInit) => fetch(url, init) : null)
  if (!fetchImpl) return fail({ status: 0 })
  if (!input.token) return fail({ status: 401 })
  const finish = () => { const state = snapshot('ok'); input.onUpdate?.(state); return state }
  if (steps.length === 0) { overview = ''; return finish() }
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${input.token}`, ...internalTrafficHeaders() }
  const bookTitle = input.bookTitle ? input.bookTitle.slice(0, OWN_CATCH_UP_MAX_TITLE_CHARS) : undefined

  const hashes = await Promise.all(steps.map(step => sha256Hex(step.text)))
  let lookup: OwnBookSummaryLookup = { notes: [], overview: null }
  try {
    const response = await fetchImpl(apiUrl(`${OWN_CATCH_UP_ROUTE}?book=${encodeURIComponent(input.bookHex)}&summary=1`), { method: 'GET', headers })
    if (!response.ok) return fail({ status: response.status })
    const data = await response.json() as Partial<OwnBookSummaryLookup> | null
    lookup = { notes: Array.isArray(data?.notes) ? data.notes : [], overview: data?.overview ?? null }
  } catch {
    // Unreachable for now: what this device already has still shows, and Retry asks again.
    if (!input.seed) return fail({ status: 0 })
  }
  const storedNotes = new Map(lookup.notes.map(note => [note.chapter, note]))
  steps.forEach((step, index) => {
    const stored = storedNotes.get(step.chapter)
    if (stored && stored.textHash === hashes[index] && typeof stored.note === 'string') notes[step.chapter] = stored.note
    else if (input.seed && typeof input.seed[step.chapter] === 'string') notes[step.chapter] = input.seed[step.chapter]
  })
  input.onUpdate?.(snapshot('loading'))

  // The chapters still to write, in reading order, a few at a time.
  const pending = steps.filter(step => typeof notes[step.chapter] !== 'string')
  let next = 0
  let stop: OwnBookSummaryFailure | null = null
  const worker = async () => {
    while (!stop && !cancelled() && next < pending.length) {
      const step = pending[next++]
      const body: OwnBookNoteRequest = {
        kind: 'note', book: input.bookHex, chapter: step.chapter, text: step.text,
        ...(bookTitle ? { bookTitle } : {}), ...(step.title ? { chapterTitle: step.title } : {}),
      }
      const outcome = await post(fetchImpl, headers, body, data => typeof data?.note === 'string' ? data.note : null, sleep, () => !!stop || cancelled())
      if (outcome.ok) {
        notes[step.chapter] = outcome.value
        input.onUpdate?.(snapshot('loading'))
        continue
      }
      if (cancelled()) return
      const at = { chapter: step.chapter, ...(step.title ? { title: step.title } : {}) }
      const { ok: _ok, ...failure } = outcome
      if (stopsTheRun(failure)) { stop ??= { ...failure, ...at }; return }
      // This chapter alone: leave it out, say so, and carry on with the rest.
      failed.push(step.chapter)
      input.onUpdate?.(snapshot('loading'))
    }
  }
  await Promise.all(Array.from({ length: Math.min(input.concurrency ?? OWN_BOOK_SUMMARY_CONCURRENCY, pending.length) }, worker))
  if (cancelled()) return snapshot('error', { status: 0 })
  if (stop) return fail(stop)

  const items = ownBookOverviewNotes(steps, notes)
  // Nothing in the book had anything to summarise (or nothing could be written).
  if (items.length === 0) {
    if (failed.length) { const first = steps.find(step => step.chapter === failed[0]); return fail({ status: 502, chapter: failed[0], ...(first?.title ? { title: first.title } : {}) }) }
    overview = ''
    return finish()
  }
  const partial = failed.length > 0
  const notesHash = await ownBookOverviewHash(items, partial)
  if (lookup.overview && lookup.overview.notesHash === notesHash && typeof lookup.overview.overview === 'string') {
    overview = lookup.overview.overview
  } else {
    const body: OwnBookOverviewRequest = { kind: 'overview', book: input.bookHex, notes: items, ...(partial ? { partial: true } : {}), ...(bookTitle ? { bookTitle } : {}) }
    const outcome = await post(fetchImpl, headers, body, data => typeof data?.overview === 'string' ? data.overview : null, sleep, cancelled)
    if (cancelled()) return snapshot('error', { status: 0 })
    if (!outcome.ok) { const { ok: _ok, ...failure } = outcome; return fail(failure) }
    overview = outcome.value
  }
  return finish()
}

// ===== One run per book, outliving the card that shows it =====

export interface OwnBookSummaryJob {
  readonly key: string
  state(): OwnBookSummaryState
  subscribe(listener: (state: OwnBookSummaryState) => void): () => void
  running(): boolean
  /** Settles when this run ends (tests). */
  readonly done: Promise<OwnBookSummaryState>
}

const jobs = new Map<string, OwnBookSummaryJob>()

/** The run for this book on this device, if one was started this session. */
export function ownBookSummaryJob(bookHex: string): OwnBookSummaryJob | null {
  return jobs.get(bookHex) ?? null
}

/** Tests: forget every run. */
export function resetOwnBookSummaryJobs(): void { jobs.clear() }

/**
 * The run for this book: the one already going (or finished well), else a new one. A new run starts from the
 * notes the last one left on this device as well as those the account holds, so nothing written is asked for again.
 * `force` (Retry) starts again after a finished run that left chapters out.
 */
export function startOwnBookSummary(input: {
  bookHex: string
  bookTitle?: string
  steps: readonly OwnCatchUpPlanStep[]
  readToken: () => Promise<string | null>
  force?: boolean
  fetchImpl?: FetchLike
  sleep?: (ms: number) => Promise<void>
  concurrency?: number
}): OwnBookSummaryJob {
  const previous = jobs.get(input.bookHex)
  if (previous && (previous.running() || (!input.force && previous.state().phase === 'ok'))) return previous
  const listeners = new Set<(state: OwnBookSummaryState) => void>()
  const seed = previous?.state().notes
  let current: OwnBookSummaryState = {
    phase: 'loading', total: input.steps.length, notes: seed ?? {}, failed: [], overview: null,
  }
  let running = true
  const publish = (state: OwnBookSummaryState) => { current = state; for (const listener of [...listeners]) listener(state) }
  const done = (async () => {
    const token = await input.readToken().catch(() => null)
    return buildOwnBookSummary({
      bookHex: input.bookHex, bookTitle: input.bookTitle, steps: input.steps, token,
      ...(seed ? { seed } : {}),
      ...(input.fetchImpl ? { fetchImpl: input.fetchImpl } : {}),
      ...(input.sleep ? { sleep: input.sleep } : {}),
      ...(input.concurrency ? { concurrency: input.concurrency } : {}),
      onUpdate: publish,
    })
  })().catch((): OwnBookSummaryState => ({ ...current, phase: 'error', error: { status: 0 } })).then(state => {
    running = false
    publish(state)
    return state
  })
  const job: OwnBookSummaryJob = {
    key: input.bookHex,
    state: () => current,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    running: () => running,
    done,
  }
  jobs.set(input.bookHex, job)
  return job
}
