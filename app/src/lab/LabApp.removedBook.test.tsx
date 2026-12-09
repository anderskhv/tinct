// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { LabApp } from './LabApp'
import { LAB_POSITION_STORAGE_KEY } from './labPosition'
import { LAB_READER_HANDOFF_KEY, releaseLabReaderHandoffForPage, consumeLabReaderHandoffForPage } from './labReaderHandoff'
import { BOOK_LEFT_PAUSE_MS } from './BookLeftNotice'
import { writeReplyLanguageChoice } from './labAiPrefs'

const leave = vi.hoisted(() => vi.fn())
vi.mock('./BookLeftNotice', async importOriginal => ({ ...await importOriginal<typeof import('./BookLeftNotice')>(), goToLibraryFromRemovedBook: leave }))
vi.mock('../data/audioAvailability', async importOriginal => ({ ...await importOriginal<typeof import('../data/audioAvailability')>(), isAudioHeld: () => false }))
vi.mock('./labNarration', async importOriginal => ({
  ...await importOriginal<typeof import('./labNarration')>(),
  fetchNarrationPilotInfo: async () => ({ enabled: false, provider: 'google', voices: [] }),
}))

/**
 * The Social Contract and Discourse on Inequality left the library (9 Dec 2026). A reader whose saved place, hand-off
 * or link opens one gets one quiet line in the reader's language and then the library: never the hold panel, its
 * internal reason or a name. The saved place, highlights and notes stay exactly as stored, and nothing is written.
 */
const NOW = Date.now()
const place = (bookId: string) => ({ bookId, headerBook: bookId, chapterNumber: 2, sequentialChapter: 2, paragraphIndex: 3, wordIndex: 1, pageIndex: 0, primaryEditionKey: 'modern-en', updatedAt: NOW - 60_000, deviceId: 'device-a', rev: 1 })
let seeded: Record<string, string> = {}
let fetches: Array<{ url: string; method: string }> = []

function seed(bookId: string) {
  seeded = {
    [LAB_POSITION_STORAGE_KEY]: JSON.stringify({ books: { [bookId]: place(bookId) }, recentChapters: {}, finished: {}, hidden: {}, lastSettledBookId: bookId, lastSettledAt: NOW - 60_000, updatedAt: NOW - 60_000, deviceId: 'device-a', owner: null }),
    'tinct-lab-highlights': JSON.stringify([{ id: 'kept', bookId, editionKey: 'modern-en', chapterNumber: 2, paragraphIndex: 3, fromWord: 0, endParagraphIndex: 3, toWord: 2, color: 'yellow', text: 'Kept quotation', note: 'Kept note', kept: true }]),
    'tinct-lab-highlights-tap-cleanup-v1': '1',
    [`tinct:notes:${bookId}`]: 'legacy-note',
  }
  for (const [key, value] of Object.entries(seeded)) localStorage.setItem(key, value)
}
const stored = () => Object.fromEntries(Object.keys(seeded).map(key => [key, localStorage.getItem(key)]))

beforeEach(() => {
  leave.mockReset()
  fetches = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    fetches.push({ url: String(input), method: init?.method ?? 'GET' })
    return { ok: false, status: 410, json: async () => ({ error: 'book_removed' }), text: async () => '' }
  }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  releaseLabReaderHandoffForPage(consumeLabReaderHandoffForPage())
  window.history.replaceState(null, '', '/')
})

async function expectBookLeft() {
  const notice = await screen.findByTestId('book-left')
  expect(notice.textContent).toContain('That book has left the library.')
  expect(notice.textContent).not.toMatch(/Social Contract|Inequality|Rousseau|Anders|Rights|Cole|not currently offered/)
  expect(screen.queryByTestId('edition-hold')).toBeNull()
  expect(screen.queryByTestId('lab-root')).toBeNull()
  expect(notice.querySelector('a')?.getAttribute('href')).toBe('/library')
  // Then the library, after the line has been seen.
  expect(leave).not.toHaveBeenCalled()
  await waitFor(() => expect(leave).toHaveBeenCalledTimes(1), { timeout: BOOK_LEFT_PAUSE_MS + 2000 })
  expect(stored()).toEqual(seeded)
  expect(fetches.filter(call => call.method !== 'GET')).toEqual([])
}

for (const bookId of ['social-contract', 'discourse-on-inequality']) {
  it(`${bookId}: a saved place opens the quiet line, then the library, and keeps every stored byte`, async () => {
    seed(bookId)
    window.history.replaceState(null, '', '/reader')
    render(<LabApp pathname="/reader" authToken={null} />)
    await expectBookLeft()
  }, 10_000)
}

it('the library\'s hand-off of a removed book does the same (a stale tab)', async () => {
  seed('social-contract')
  sessionStorage.setItem(LAB_READER_HANDOFF_KEY, JSON.stringify({ kind: 'open-reader', bookId: 'social-contract', primaryEditionKey: 'modern-en', savedPlace: { bookId: 'social-contract', chapterNumber: 2, paragraphIndex: 3, wordIndex: 1, page: 0 } }))
  window.history.replaceState(null, '', '/reader')
  render(<LabApp pathname="/reader" authToken={null} />)
  await expectBookLeft()
}, 10_000)

it('a direct /reader?book= link that reaches the reader does the same, in Danish for a Danish reader', async () => {
  seed('social-contract')
  writeReplyLanguageChoice('da')
  window.history.replaceState(null, '', '/reader?book=social-contract')
  render(<LabApp pathname="/reader" authToken={null} />)
  const notice = await screen.findByTestId('book-left')
  expect(notice.textContent).toBe('Den bog er ikke længere i biblioteket.Gå til biblioteket')
  await waitFor(() => expect(leave).toHaveBeenCalledTimes(1), { timeout: BOOK_LEFT_PAUSE_MS + 2000 })
}, 10_000)
