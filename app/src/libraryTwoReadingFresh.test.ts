// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { emptyLabPositionState } from './lab/labPosition'
import type { RecapLoadDeps } from './readingMemory/recapLoad'

const calls = vi.hoisted(() => ({
  membership: vi.fn(), saved: vi.fn(),
  auth: vi.fn(), memory: vi.fn(), localPositions: vi.fn(), cloudPositions: vi.fn(),
  completions: vi.fn(), readingList: vi.fn(), readMemory: vi.fn(),
  readPosition: vi.fn(), writePosition: vi.fn(), putPosition: vi.fn(), onAuth: vi.fn(),
  ownShelf: vi.fn(async () => []),
}))
// The reader's own books (their private account copies and places): an independent read, stubbed here.
vi.mock('./lab/userBook/ownSync', async original => {
  const { ownReadingNow } = await import('./lab/userBook/ownShelf')
  return {
    ...await original<typeof import('./lab/userBook/ownSync')>(), ownShelfWithAccount: calls.ownShelf,
    ownReadingNowWithAccount: async (owner: string | null) => owner ? ownReadingNow(await calls.ownShelf() ?? []) : [],
  }
})
vi.mock('./libraryTwoSaved', () => ({ loadShelfMembership: calls.membership, setSavedBook: calls.saved, loadSavedBooks: vi.fn() }))
vi.mock('./services/supabase', () => ({
  supabase: {
    auth: { getSession: calls.auth, onAuthStateChange: calls.onAuth },
    from: () => ({ select: () => ({ eq: () => ({ or: calls.completions }) }) }),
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
vi.mock('./preReader/libraryRecap', async original => ({
  ...await original<typeof import('./preReader/libraryRecap')>(), readingList: calls.readingList,
}))
// These rows stand for books already being read: Continue's three-turn rule (preReader/continueGate.ts) is
// proved with real places in libraryTwoReadingContinue.test.ts, not here.
vi.mock('./preReader/continueGate', async original => ({
  ...await original<typeof import('./preReader/continueGate')>(), readContinueGate: () => null,
}))

function gate<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

beforeEach(() => { calls.readPosition.mockReturnValue(emptyLabPositionState('device-a', null)); calls.writePosition.mockImplementation(value => value); calls.membership.mockResolvedValue({ removed: [], tableHidden: [] }); calls.saved.mockResolvedValue({ ids: [], synced: true }) })
afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks(); vi.resetModules(); localStorage.clear() })


// Anders, 30 Dec 2026: "if a book is entirely removed from shelf, it should open as a new book, not directly port you
// into your last place.. but the ToC/notebook should still show what you've already read".
describe('a book taken off the shelf since it was read opens as a new book', { timeout: 20_000 }, () => {
  const catalogue = () => Promise.resolve({ books: [{ id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', defaultEditionKey: 'modern-en',
    editions: [{ key: 'original-en', language: 'en', style: 'original' }, { key: 'modern-en', language: 'en', style: 'modern' }],
    readingStructure: { chapters: [{ number: 1, title: 'Letter 1', paragraphCount: 20 }, { number: 7, title: 'Chapter 7', paragraphCount: 40 }] } }] })
  async function open(membership: { removed: string[]; removedAt?: Record<string, number> }, readAt: number) {
    calls.auth.mockResolvedValue({ data: { session: null } })
    calls.memory.mockResolvedValue(null)
    const positions = emptyLabPositionState('device-a', null)
    calls.localPositions.mockResolvedValue(positions)
    calls.readMemory.mockReturnValue({ version: 1, sessions: {}, updatedAt: 0 })
    calls.membership.mockResolvedValue({ tableHidden: [], ...membership })
    const target = { chapterNumber: 7, pageIndex: 4, paragraphIndex: 11, wordIndex: 23, editionKey: 'original-en', chapterLabel: 'Chapter 7', at: readAt }
    calls.readingList.mockReturnValue({ readingNow: [{ bookId: 'frankenstein', target, finishedChapters: [1, 2, 3], progress: 'middle', lastActiveAt: readAt, session: null }], finished: [] })
    const before = JSON.stringify(positions)
    localStorage.setItem('tinct-lab-position', before)
    const api = await import('./libraryTwoReading')
    await api.loadReadingTable({ catalogue: catalogue() })
    expect(await api.readerDestination('frankenstein', null)).toBe('/reader')
    // Nothing is written: the saved place, finished chapters and the rest of the record stay as they are.
    expect(localStorage.getItem('tinct-lab-position')).toBe(before)
    return JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff')!)
  }

  it('removed after it was last read: opens at the first chapter\'s start, never resuming the saved place', async () => {
    const now = Date.now()
    const handoff = await open({ removed: ['frankenstein'], removedAt: { frankenstein: now - 60_000 } }, now - 3_600_000)
    expect(handoff).toMatchObject({ bookId: 'frankenstein', startFresh: true, savedPlace: { bookId: 'frankenstein', chapterNumber: 1, page: 0, paragraphIndex: 0, wordIndex: 0 } })
    expect(handoff.resumeLatest).toBeUndefined()
    // It keeps the edition it was read in.
    expect(handoff.primaryEditionKey).toBe('original-en')
  })

  it('removed at an unknown time, or dated ahead of this clock: resumes (reading again could never end such a removal)', async () => {
    let handoff = await open({ removed: ['frankenstein'] }, Date.now() - 60_000)
    expect(handoff).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 7, paragraphIndex: 11 } })
    expect(handoff.startFresh).toBeUndefined()
    vi.resetModules()
    handoff = await open({ removed: ['frankenstein'], removedAt: { frankenstein: Date.now() + 3_600_000 } }, Date.now() - 60_000)
    expect(handoff).toMatchObject({ resumeLatest: true })
  })

  it('read since the removal on this page, without the library reloading: resumes the new place', async () => {
    const now = Date.now()
    calls.readPosition.mockReturnValue({ ...emptyLabPositionState('lab-library', null), books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 4, wordIndex: 0, updatedAt: now - 5_000, deviceId: 'phone', rev: 9 } } })
    const handoff = await open({ removed: ['frankenstein'], removedAt: { frankenstein: now - 60_000 } }, now - 3_600_000)
    expect(handoff).toMatchObject({ resumeLatest: true })
    expect(handoff.startFresh).toBeUndefined()
  })

  it('still on the shelf: resumes its place as before', async () => {
    const handoff = await open({ removed: [] }, Date.now() - 60_000)
    expect(handoff).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 7, page: 4, paragraphIndex: 11, wordIndex: 23 } })
    expect(handoff.startFresh).toBeUndefined()
  })

  it('read again after it was removed: resumes its new place', async () => {
    const now = Date.now()
    const handoff = await open({ removed: ['frankenstein'], removedAt: { frankenstein: now - 3_600_000 } }, now - 60_000)
    expect(handoff).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 7, paragraphIndex: 11 } })
    expect(handoff.startFresh).toBeUndefined()
  })

  it('another book removed: this one resumes', async () => {
    const handoff = await open({ removed: ['hamlet'], removedAt: { hamlet: Date.now() } }, Date.now() - 60_000)
    expect(handoff).toMatchObject({ resumeLatest: true, savedPlace: { chapterNumber: 7 } })
  })
})
