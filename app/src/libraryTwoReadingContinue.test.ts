// @vitest-environment jsdom
// The library's Continue (the reading table and My shelf's Currently reading) lists a book only after three page
// turns in it (Anders, 10 Dec 2026; preReader/continueGate.ts). Real places and the real reading list here.
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { platoDialogueFixture, sessionFor } from './readingMemory/fixtures.test-helpers'
import { emptyLabPositionState, type LabBookPlace } from './lab/labPosition'

const calls = vi.hoisted(() => ({
  membership: vi.fn(), saved: vi.fn(), auth: vi.fn(), memory: vi.fn(), localPositions: vi.fn(), cloudPositions: vi.fn(),
  completions: vi.fn(), readMemory: vi.fn(), readPosition: vi.fn(), writePosition: vi.fn(), putPosition: vi.fn(), onAuth: vi.fn(),
  rpc: vi.fn(), ownShelf: vi.fn(async () => []),
}))
vi.mock('./lab/userBook/ownSync', async original => ({
  ...await original<typeof import('./lab/userBook/ownSync')>(), ownReadingNowWithAccount: async () => [],
}))
vi.mock('./libraryTwoSaved', () => ({ loadShelfMembership: calls.membership, setSavedBook: calls.saved, loadSavedBooks: vi.fn() }))
vi.mock('./services/supabase', () => ({
  supabase: {
    auth: { getSession: calls.auth, onAuthStateChange: calls.onAuth },
    from: () => ({ select: () => ({ eq: () => ({ or: calls.completions }) }) }),
    rpc: calls.rpc,
  },
  isSupabaseConfigured: () => true,
}))
vi.mock('./readingMemory/recapLoad', () => ({ loadRecap: calls.memory }))
vi.mock('./lab/labPositionStore', () => ({
  prepareLabPositionLocal: calls.localPositions, fetchLabPositionCloud: calls.cloudPositions,
  readLabPositionLocal: calls.readPosition, writeLabPositionLocal: calls.writePosition, putLabPositionCloud: calls.putPosition,
}))
vi.mock('./readingMemory/deviceStore', async original => ({
  ...await original<typeof import('./readingMemory/deviceStore')>(), readDeviceReadingMemory: calls.readMemory,
}))

const SINCE = Date.UTC(2026, 11, 10, 12)
const VIEWER = 'viewer-a'
const pin = (bookId: string, updatedAt: number): LabBookPlace => ({ bookId, headerBook: bookId, chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 3, wordIndex: 7, pageIndex: 1, primaryEditionKey: 'original-en', updatedAt, deviceId: 'device-a', rev: 1 })
const entry = (id: string) => ({ id, title: id, author: 'Author', defaultEditionKey: 'original-en', editions: [{ key: 'original-en', language: 'en', style: 'original' }], readingStructure: { chapters: [{ number: 1, title: 'Chapter 1', paragraphCount: 40 }] } })

function account(places: Record<string, LabBookPlace>, gate: { books: Record<string, number> }, rows: unknown[] = []) {
  calls.auth.mockResolvedValue({ data: { session: { user: { id: VIEWER }, access_token: 'token' } } })
  const positions = emptyLabPositionState('device-a', VIEWER)
  positions.books = places
  calls.localPositions.mockResolvedValue(structuredClone(positions))
  calls.readPosition.mockReturnValue(structuredClone(positions))
  calls.cloudPositions.mockResolvedValue(null)
  calls.memory.mockResolvedValue(null)
  calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 0 })
  calls.completions.mockResolvedValue({ data: rows, error: null })
  calls.rpc.mockImplementation(async (_name: string, args: { p_key: string; p_value: unknown }) => ({ data: [{ key: args.p_key, value: args.p_value, rev: 2, applied: true, conflict: false }], error: null }))
  localStorage.setItem(`tinct:continue-gate:${VIEWER}`, JSON.stringify({ v: 1, since: SINCE, books: gate.books, turns: {} }))
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
  return positions
}

beforeEach(() => { calls.writePosition.mockImplementation(value => value); calls.membership.mockResolvedValue({ removed: [], tableHidden: [] }); calls.saved.mockResolvedValue({ ids: [], synced: true }) })
afterEach(async () => { vi.unstubAllGlobals(); vi.resetAllMocks(); vi.resetModules(); localStorage.clear(); (await import('./preReader/continueGate')).resetContinueGateMemory() })

it('a book opened and closed is not on Continue; three turns put it there; a book on Continue before the rule stays', async () => {
  const positions = account({
    'moby-dick': pin('moby-dick', SINCE + 60_000),
    frankenstein: pin('frankenstein', SINCE + 50_000),
    hamlet: pin('hamlet', SINCE - 86_400_000),
  }, { books: { frankenstein: SINCE + 40_000 } })
  const books = ['moby-dick', 'frankenstein', 'hamlet'].map(entry)
  const { loadReadingTable } = await import('./libraryTwoReading')
  const table = await loadReadingTable({ catalogue: Promise.resolve({ books }) })
  expect(table.reading.map(book => book.bookId)).toEqual(['frankenstein', 'hamlet'])
  expect(table.shelfReading?.map(book => book.bookId)).toEqual(['frankenstein', 'hamlet'])
  // The library writes no place: the opened book keeps its place for when it is read.
  expect(calls.writePosition).not.toHaveBeenCalled()
  expect(positions.books['moby-dick'].paragraphIndex).toBe(3)
})

it('the featured action stays Read after a title-page glance, but resumes real progress before the third turn', async () => {
  account({ 'moby-dick': pin('moby-dick', SINCE + 60_000) }, { books: {} })
  const glance = sessionFor({ ...platoDialogueFixture(), bookId: 'frankenstein', editionKey: 'original-en' },
    { state: 'started', startedAt: SINCE + 50_000, page: 1 })
  calls.readMemory.mockReturnValue({ version: 1, sessions: { [glance.id]: glance }, updatedAt: glance.lastActiveAt })
  const { loadReadingTable } = await import('./libraryTwoReading')
  const books = ['moby-dick', 'frankenstein'].map(entry)
  const table = await loadReadingTable({ catalogue: Promise.resolve({ books }) })
  expect(table.reading).toEqual([])
  const { hasReadingPlace } = (window as unknown as { __tinctLibraryTwoReading: { hasReadingPlace: (id: string) => boolean } }).__tinctLibraryTwoReading
  expect(hasReadingPlace('frankenstein')).toBe(false)
  expect(hasReadingPlace('moby-dick')).toBe(true)
  expect(calls.writePosition).not.toHaveBeenCalled()
})

it('a book read on another device (the account’s row) is on this device’s Continue, and this device’s books go up', async () => {
  account({
    'moby-dick': pin('moby-dick', SINCE + 60_000),
    frankenstein: pin('frankenstein', SINCE + 50_000),
  }, { books: { frankenstein: SINCE + 40_000 } }, [{ key: 'continue-gate', value: { since: SINCE - 10, books: { 'moby-dick': SINCE + 55_000 } }, rev: 1 }])
  const books = ['moby-dick', 'frankenstein'].map(entry)
  const { loadReadingTable } = await import('./libraryTwoReading')
  const table = await loadReadingTable({ catalogue: Promise.resolve({ books }) })
  expect(table.reading.map(book => book.bookId)).toEqual(['moby-dick', 'frankenstein'])
  expect(calls.rpc).toHaveBeenCalledWith('commit_user_data', { p_user_id: VIEWER, p_key: 'continue-gate', p_value: { since: SINCE - 10, books: { frankenstein: SINCE + 40_000, 'moby-dick': SINCE + 55_000 } }, p_expected_rev: 1 })
  // The account's row is not mirrored as a completion record.
  expect(localStorage.getItem('tinct:continue-gate')).toBeNull()
})

it('the book just left leads the first paint only when Continue lists it', async () => {
  const { justListed } = await import('./libraryTwoReading')
  const left = { bookId: 'moby-dick', title: 'Moby-Dick', chapterLabel: 'Chapter 1', headline: '', lastReadAt: SINCE + 1 }
  expect(justListed(left, null, { since: SINCE, books: {} })).toBeNull()
  expect(justListed(left, null, { since: SINCE, books: { 'moby-dick': SINCE + 1 } })).toEqual(left)
  expect(justListed(left, { reading: [{ bookId: 'moby-dick' } as never] }, { since: SINCE, books: {} })).toEqual(left)
  expect(justListed(left, null, null)).toEqual(left)
})
