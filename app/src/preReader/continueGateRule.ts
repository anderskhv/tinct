/**
 * The rule of continueGate.ts, without storage: what a gate is, how two merge,
 * and whether it lets Continue list a book. Pure (preReader/readingNow.ts and
 * userBook/ownShelf.ts apply it to the lists they build).
 */

/** Page turns in a book before Continue lists it. */
export const CONTINUE_PAGE_TURNS = 3
/** The account's row (user_data key). */
export const CONTINUE_GATE_ROW = 'continue-gate'
const MAX_BOOKS = 2000

export interface ContinueGate {
  /** When the gate began (ms); 0 when unknown (then nothing is gated). */
  since: number
  /** Books Continue may list: id → when it earned it (ms). */
  books: Record<string, number>
}

export const positive = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0)
export const validId = (id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= 120

function parseBooks(raw: unknown): Record<string, number> {
  const books: Record<string, number> = {}
  if (!raw || typeof raw !== 'object') return books
  for (const [id, at] of Object.entries(raw as Record<string, unknown>)) {
    if (!validId(id)) continue
    const when = positive(at)
    if (when) books[id] = when
    if (Object.keys(books).length >= MAX_BOOKS) break
  }
  return books
}

/** A stored gate (device or account), checked; null when it is not one. */
export function parseContinueGate(raw: unknown): ContinueGate | null {
  if (!raw || typeof raw !== 'object') return null
  const src = raw as { since?: unknown; books?: unknown }
  const since = positive(src.since)
  if (!since) return null
  return { since, books: parseBooks(src.books) }
}

/** Two gates as one: the earlier start, every listed book at its earliest time. Commutative and idempotent. */
export function mergeContinueGate(a: ContinueGate | null, b: ContinueGate | null): ContinueGate | null {
  if (!a) return b ? { since: b.since, books: { ...b.books } } : null
  if (!b) return { since: a.since, books: { ...a.books } }
  const books: Record<string, number> = { ...a.books }
  for (const [id, at] of Object.entries(b.books)) books[id] = books[id] ? Math.min(books[id], at) : at
  return { since: Math.min(a.since, b.since), books }
}

/**
 * Whether Continue lists a book: it earned it (`books`), or some reading of it
 * predates the gate. `activity` holds the times of that book's records the
 * caller knows (places, reading sessions' starts); `keys` other ids its
 * records go by (the Bible's places are kept per biblical book). No gate: listed.
 */
export function continueListed(gate: ContinueGate | null | undefined, bookId: string, activity: ReadonlyArray<number | null | undefined> = [], keys: readonly string[] = []): boolean {
  if (!gate || !gate.since) return true
  if (gate.books[bookId]) return true
  if (keys.some(key => gate.books[key])) return true
  return activity.some(at => typeof at === 'number' && at > 0 && at < gate.since)
}
