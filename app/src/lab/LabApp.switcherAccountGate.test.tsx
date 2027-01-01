// @vitest-environment jsdom
// The reader's book switcher lists what the library's Reading now lists (preReader/readingNow.ts), including a book
// that earned its listing on another device or browser: the switcher reconciles the account's Continue gate, as the
// library does (libraryTwoReading.ts). 1 Jan 2027, iPhone home-screen app: The Story of the Iliad, read in Moderne
// dansk, could be opened from the library but not picked from the switcher, because the home-screen app keeps its own
// storage and its gate had never heard of the book.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VersionedStorageRow } from '../services/supabaseStorage.versioning'

const USER = 'reader-account-1'
const ILIAD = 'iliad-for-boys-and-girls'

const gate = vi.hoisted(() => ({ synced: [] as string[] }))
vi.mock('../hooks/useAuth', async importOriginal => {
  const actual = await importOriginal<typeof import('../hooks/useAuth')>()
  return { ...actual, useAuth: () => ({ ...actual.useAuth(), user: { id: 'reader-account-1' } as never }) }
})
vi.mock('../preReader/continueGate', async importOriginal => {
  const actual = await importOriginal<typeof import('../preReader/continueGate')>()
  // The account's row lists the Iliad (earned on another device); reconciled without a server.
  return {
    ...actual,
    syncContinueGate: async (userId: string) => {
      gate.synced.push(userId)
      const row = { key: actual.CONTINUE_GATE_ROW, value: { since: 1, books: { 'iliad-for-boys-and-girls': 2 } }, rev: 1 } as VersionedStorageRow
      return actual.reconcileContinueGate(userId, row, null)
    },
  }
})

import { LabApp } from './LabApp'
import { LAB_POSITION_STORAGE_KEY } from './labPosition'
import { resetLabBibleManifestCache, resetLabChapterTextCache } from './labSource'
import { resetContinueGateMemory } from '../preReader/continueGate'

const chapter = Array.from({ length: 30 }, (_, index) => `Paragraph ${index} has source words to hold a nonzero resume position.`)

beforeEach(() => {
  gate.synced = []
  resetLabBibleManifestCache()
  resetLabChapterTextCache()
  const now = Date.now()
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'kjv-en', audioEdition: 'kjv-en' }))
  // This device has the Iliad's place (the reader merges the account's places), in Moderne dansk, newer than the
  // device's gate, and a gate that never counted a turn in it.
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({
    owner: USER,
    books: {
      genesis: { bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 13, wordIndex: 4,
        primaryEditionKey: 'kjv-en', updatedAt: now - 1000, deviceId: 'device-a', rev: 1 },
      [ILIAD]: { bookId: ILIAD, headerBook: 'The Story of the Iliad', chapterNumber: 5, sequentialChapter: 5, paragraphIndex: 3, wordIndex: 0,
        primaryEditionKey: 'modern-da', updatedAt: now - 2000, deviceId: 'device-b', rev: 1 },
    },
    lastSettledBookId: 'genesis', lastSettledAt: now - 1000, finished: {},
  }))
  localStorage.setItem(`tinct:continue-gate:${USER}`, JSON.stringify({ v: 1, since: now - 60_000, books: { bible: now - 50_000 }, turns: {} }))
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('manifest.json')) return { ok: true, json: async () => ({ chapters: [{ number: 1, title: 'Genesis 1', path: 'ch1.json' }] }) }
    if (url.includes('ch1.json')) return { ok: true, json: async () => ({ paragraphs: chapter }) }
    if (url.includes('threads.json')) return { ok: true, json: async () => ({ characters: [] }) }
    return { ok: false, status: 503, json: async () => ({}) }
  }))
})
afterEach(() => {
  cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); resetContinueGateMemory()
  window.history.replaceState(null, '', '/')
})

describe('the reader\u2019s book switcher, signed in', () => {
  it('lists a book the account earned elsewhere, as the library does, and picks it', async () => {
    window.history.replaceState(null, '', '/reader?book=bible&sharedReader=1&view=two-page')
    render(<LabApp pathname="/reader" authToken="test-token" sharedReader />)
    const root = screen.getByTestId('lab-root')
    await waitFor(() => expect(root.getAttribute('data-reader-ready')).toBe('true'))
    fireEvent.click(await screen.findByTestId('lab-header-book'))
    const switcher = await screen.findByTestId('lab-book-switcher')
    await waitFor(() => expect(switcher.textContent).toContain('The Story of the Iliad'))
    expect(gate.synced).toContain(USER)
    const row = [...switcher.querySelectorAll<HTMLButtonElement>('.lab-book-switcher-row')].find(item => item.textContent?.includes('The Story of the Iliad'))!
    fireEvent.click(row)
    // It opens at its place, in the edition it was read in.
    expect(JSON.parse(sessionStorage.getItem('tinct:lab-reader-handoff') || 'null')).toMatchObject({
      bookId: ILIAD, primaryEditionKey: 'modern-da', savedPlace: { bookId: ILIAD, chapterNumber: 5, paragraphIndex: 3 },
    })
  }, 30_000)
})
