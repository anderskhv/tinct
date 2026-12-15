/**
 * Continue lists a book only once it has been read: three page turns in it
 * (Anders, 10 Dec 2026). Opening a book to look at it, and closing it again,
 * must not put it on the library's Continue (the reading table, My shelf's
 * Currently reading, the reader's Reading now). The place itself is saved
 * exactly as before, from the first turn: only the listing waits.
 *
 * A page turn, per surface (the same three on every layout):
 * - Paged reading (phone page, Two-page spread, Compare; Tinct's books and
 *   the reader's own EPUB, pasted text and PDF read as text): each turn the
 *   reader makes, forward or back (tap, swipe, key, arrow), including a turn
 *   across a chapter's edge (LabApp goNext / goPrev).
 * - Scrolled reading (the Margin reader in /reader, the margin view of a Tinct
 *   book or of an own book): each three quarters of a screen the reader
 *   scrolls the text, forward or back. Scrolls the reader did not make
 *   (opening at the place, a reflow, another device's place) are not turns.
 * - A PDF's original pages: each new page the reader scrolls to.
 *
 * What is kept: `books` names each book Continue may list, with the time it
 * earned that; `since` is when this gate began (the account's earliest).
 * Books read before the gate began stay listed (nothing already on Continue
 * leaves it): as a device's gate begins, the places that device wrote are
 * marked listed; a row whose reading predates `since` is listed; and a reader
 * about to write a newer place for such a book marks it first
 * (`keepContinueListing`), so that newer place does not hide it. Partial turn
 * counts stay on the device.
 *
 * Storage: this device (`tinct:continue-gate:<account|guest>`), and for a
 * signed-in reader one versioned `user_data` row (`continue-gate`, through
 * commit_user_data), so a book read on the phone is on the laptop's
 * Continue. Book ids only (an own book's id is its opaque `userbook-<hex>`)
 * and times; never a title, a place or any text.
 */
import { supabase } from '../services/supabase'
import { coerceRev, versionedWriteApplied, type VersionedStorageRow } from '../services/supabaseStorage.versioning'
import { readCachedSupabaseUser } from '../lab/labLibraryBoot'
import { LAB_POSITION_DEVICE_KEY, LAB_POSITION_STORAGE_KEY } from '../lab/labPosition'
import { CONTINUE_PAGE_TURNS, CONTINUE_GATE_ROW, mergeContinueGate, parseContinueGate, positive, validId, type ContinueGate } from './continueGateRule'

export { CONTINUE_PAGE_TURNS, CONTINUE_GATE_ROW, continueListed, mergeContinueGate, parseContinueGate, type ContinueGate } from './continueGateRule'

const LOCAL_PREFIX = 'tinct:continue-gate:'
const SYNC_DELAY_MS = 2000

interface LocalGate extends ContinueGate {
  v: 1
  /** Turns counted on this device in books not yet listed. */
  turns: Record<string, number>
}

function parseLocal(raw: unknown): LocalGate | null {
  const gate = parseContinueGate(raw)
  if (!gate) return null
  const turns: Record<string, number> = {}
  const src = (raw as { turns?: unknown }).turns
  if (src && typeof src === 'object') for (const [id, n] of Object.entries(src as Record<string, unknown>)) if (validId(id) && positive(n)) turns[id] = Math.min(CONTINUE_PAGE_TURNS, positive(n))
  return { v: 1, ...gate, turns }
}

// ------------------------------------------------------------------ device store

const memory = new Map<string, LocalGate>()

function ownerKey(owner: string | null | undefined): string {
  return owner || 'guest'
}

/** The signed-in account on this device (the persisted session), or null. */
export function continueGateOwner(): string | null {
  return readCachedSupabaseUser()?.id ?? null
}

function readLocal(owner: string | null): LocalGate | null {
  const key = ownerKey(owner)
  try {
    const raw = localStorage.getItem(LOCAL_PREFIX + key)
    const parsed = raw ? parseLocal(JSON.parse(raw)) : null
    if (parsed) { memory.set(key, parsed); return parsed }
  } catch { /* blocked storage: the copy kept for this visit */ }
  return memory.get(key) ?? null
}

function writeLocal(owner: string | null, gate: LocalGate): void {
  const key = ownerKey(owner)
  memory.set(key, gate)
  try { localStorage.setItem(LOCAL_PREFIX + key, JSON.stringify(gate)) } catch { /* private mode: kept for this visit */ }
}

/**
 * This device's gate for the account, begun now when it has none. What this device read before it
 * began is on Continue already and stays: its own places then (the position record's places stamped
 * with this device's id, its own books' places) are marked listed as the gate begins. Places another
 * device wrote are left to that device, or to the time rule (reading older than the gate's start).
 */
function localGate(owner: string | null, now = Date.now()): LocalGate {
  const known = readLocal(owner)
  if (known) return known
  const begun: LocalGate = { v: 1, since: now, books: readBeforeGate(owner, now), turns: {} }
  writeLocal(owner, begun)
  return begun
}

function readBeforeGate(owner: string | null, now: number): Record<string, number> {
  const books: Record<string, number> = {}
  const mark = (id: string, at: unknown) => {
    const when = positive(at)
    if (validId(id) && when && when < now && (books[id] === undefined || when < books[id])) books[id] = when
  }
  try {
    const record = JSON.parse(localStorage.getItem(LAB_POSITION_STORAGE_KEY) || 'null') as { owner?: unknown; books?: Record<string, { bookId?: unknown; updatedAt?: unknown; deviceId?: unknown }> } | null
    const device = localStorage.getItem(LAB_POSITION_DEVICE_KEY)
    if (record?.books && device && (record.owner ?? null) === owner) {
      for (const place of Object.values(record.books)) if (place?.deviceId === device && typeof place.bookId === 'string') mark(place.bookId, place.updatedAt)
    }
  } catch { /* unreadable: nothing marked */ }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) || ''
      const hex = /^tinct-addbook:(?:place|pos:epub|pos:pdf):([0-9a-f]{8,64})$/.exec(key)?.[1]
      if (hex) mark(`userbook-${hex}`, ownPlaceAt(hex))
    }
  } catch { /* unreadable: nothing marked */ }
  return books
}

/**
 * The gate as every Continue list applies it, for the account signed in on
 * this device (or the guest). Books a guest earned on this device count for
 * the account it signs in to, as its places do.
 */
export function readContinueGate(owner: string | null | undefined = continueGateOwner(), now = Date.now()): ContinueGate {
  const own = localGate(owner ?? null, now)
  if (!owner) return { since: own.since, books: { ...own.books } }
  const guest = readLocal(null)
  const books = { ...own.books }
  if (guest) for (const [id, at] of Object.entries(guest.books)) if (!books[id]) books[id] = at
  return { since: own.since, books }
}

/**
 * One page turn in `bookId` (see the header for what a turn is on each
 * surface). Returns true on the turn that lists the book.
 */
export function noteContinueTurn(bookId: string, owner: string | null | undefined = continueGateOwner(), now = Date.now()): boolean {
  if (!validId(bookId)) return false
  const gate = localGate(owner ?? null, now)
  if (gate.books[bookId]) return false
  const turns = (gate.turns[bookId] ?? 0) + 1
  if (turns < CONTINUE_PAGE_TURNS) {
    writeLocal(owner ?? null, { ...gate, turns: { ...gate.turns, [bookId]: turns } })
    return false
  }
  const rest = { ...gate.turns }
  delete rest[bookId]
  writeLocal(owner ?? null, { ...gate, books: { ...gate.books, [bookId]: now }, turns: rest })
  scheduleContinueGateSync(owner ?? null)
  return true
}

/**
 * Before a reader writes a newer place for a book: when the book's stored
 * reading (`priorAt`) predates the gate, it was on Continue before the gate
 * began and stays there. Returns true when that marked it.
 */
export function keepContinueListing(bookId: string, priorAt: number | null | undefined, owner: string | null | undefined = continueGateOwner(), now = Date.now()): boolean {
  // The gate begins here at the latest, before the place about to be written: that place is never older than it.
  const gate = localGate(owner ?? null, now)
  if (!validId(bookId) || !(typeof priorAt === 'number' && priorAt > 0)) return false
  if (gate.books[bookId] || priorAt >= gate.since) return false
  writeLocal(owner ?? null, { ...gate, books: { ...gate.books, [bookId]: priorAt } })
  scheduleContinueGateSync(owner ?? null)
  return true
}

/** The latest time a reader's own book has a place on this device (its Tinct text, Margin view, PDF pages); 0 for none. */
export function ownPlaceAt(hex: string): number {
  let latest = 0
  const read = (key: string, field: 'updatedAt' | 'at') => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null') as Record<string, unknown> | null
      latest = Math.max(latest, positive(value?.[field]))
    } catch { /* unreadable: none */ }
  }
  read(`tinct-addbook:place:${hex}`, 'updatedAt')
  read(`tinct-addbook:pos:epub:${hex}`, 'at')
  read(`tinct-addbook:pos:pdf:${hex}`, 'at')
  return latest
}

// ------------------------------------------------------------------ account row

type SupabaseLike = NonNullable<typeof supabase>

/**
 * Takes the account's row in (as read elsewhere: the library reads it with its
 * other rows) and writes back what this device knows that the row does not.
 * A conflicting write is merged with the server's row and retried once.
 */
export async function reconcileContinueGate(userId: string, row: VersionedStorageRow | null, client: SupabaseLike | null = supabase): Promise<ContinueGate> {
  const local = localGate(userId)
  let remote = parseContinueGate(row?.value ?? null)
  let rev = row ? coerceRev(row.rev) ?? 0 : null
  let merged = mergeContinueGate(local, remote)!
  writeLocal(userId, { ...local, since: merged.since, books: merged.books })
  if (!client) return merged
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (remote && JSON.stringify(sorted(merged)) === JSON.stringify(sorted(remote))) break
    const { data: written, error } = await client.rpc('commit_user_data', { p_user_id: userId, p_key: CONTINUE_GATE_ROW, p_value: sorted(merged), p_expected_rev: rev })
    if (error) throw new Error(error.message)
    const result = (Array.isArray(written) ? written[0] : written) as VersionedStorageRow | undefined
    if (versionedWriteApplied(result)) break
    remote = parseContinueGate(result?.value ?? null)
    rev = coerceRev(result?.rev) ?? rev
    merged = mergeContinueGate(merged, remote)!
    writeLocal(userId, { ...localGate(userId), since: merged.since, books: merged.books })
  }
  return merged
}

/** Reads the account's row and reconciles it with this device's gate. */
export async function syncContinueGate(userId: string, client: SupabaseLike | null = supabase): Promise<ContinueGate> {
  if (!client) return readContinueGate(userId)
  const { data, error } = await client.from('user_data').select('key, value, rev').eq('user_id', userId).eq('key', CONTINUE_GATE_ROW).maybeSingle()
  if (error) throw new Error(error.message)
  return reconcileContinueGate(userId, (data as VersionedStorageRow | null) ?? null, client)
}

function sorted(gate: ContinueGate): ContinueGate {
  return { since: gate.since, books: Object.fromEntries(Object.entries(gate.books).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) }
}

let syncTimer: ReturnType<typeof setTimeout> | null = null
function scheduleContinueGateSync(owner: string | null): void {
  if (!owner || !supabase || typeof window === 'undefined') return
  if (syncTimer !== null) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    syncTimer = null
    if (continueGateOwner() !== owner) return
    void syncContinueGate(owner).catch(() => { /* offline: the next library visit sends it */ })
  }, SYNC_DELAY_MS)
}

/** Tests: forget the copies kept for this visit. */
export function resetContinueGateMemory(): void {
  memory.clear()
  if (syncTimer !== null) clearTimeout(syncTimer)
  syncTimer = null
}
