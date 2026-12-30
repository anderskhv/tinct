// @vitest-environment jsdom
// The reader's own book opens first on phones and in the native app (Anders, 30 Dec 2026); a newer own place from
// another device is only offered (phoneOwnStart.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { phoneOwnElsewhere, phoneOwnStartDestination, resetPhoneOwnElsewhere } from './phoneOwnStart'
import { userBookReaderUrl } from './userBook/userBookId'
import { emptyLabPositionState, LAB_POSITION_STORAGE_KEY, type LabPositionState } from './labPosition'
import type { AccountOwnPlaces } from './continueLatest'

const OWNER = 'reader-a'
const EPUB = 'b'.repeat(24)
const PDF = 'a'.repeat(24)
const NOW = Date.now()

/** This device's own books as Add a book keeps them: one IndexedDB record each, tagged with the account. */
function stubOwnBooks(records: Array<Record<string, unknown>>) {
  const cursorOver = () => {
    const request: { result: unknown; onsuccess?: () => void; onerror?: () => void } = { result: null }
    let at = 0
    const step = () => setTimeout(() => {
      const value = records[at]
      request.result = value ? { value, continue: () => { at += 1; step() } } : null
      request.onsuccess?.()
    }, 0)
    step()
    return request
  }
  const db = { objectStoreNames: { contains: () => true }, close() {}, transaction: () => ({ objectStore: () => ({ openCursor: cursorOver }) }) }
  vi.stubGlobal('indexedDB', {
    databases: async () => [{ name: 'tinct-addbook' }],
    open: () => {
      const request: { result: unknown; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void } = { result: db }
      setTimeout(() => request.onsuccess?.(), 0)
      return request
    },
  })
}

const epubRecord = (owner: string) => ({ key: `epub:${EPUB}`, kind: 'epub', owner, name: 'mine.epub', title: 'Mine', openedAt: NOW - 60 * 60_000 })
const keepEpubPlace = (at: number) => localStorage.setItem(`tinct-addbook:place:${EPUB}`, JSON.stringify({ chapterNumber: 2, paragraphIndex: 4, wordIndex: 1, updatedAt: at }))
/** This device's record: the registered book it resumes, last read at `at`. */
function keepRegistered(at: number) {
  const state: LabPositionState = {
    ...emptyLabPositionState('phone'), owner: OWNER, lastSettledBookId: 'frankenstein', lastSettledAt: at, updatedAt: at,
    books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 3, sequentialChapter: 3, paragraphIndex: 2, wordIndex: 0, updatedAt: at, deviceId: 'phone', rev: 1 } },
  }
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(state))
}

const start = (extra: Partial<Parameters<typeof phoneOwnStartDestination>[0]> = {}) => phoneOwnStartDestination({
  pathname: '/reader', search: '', owner: OWNER, online: false, session: { getItem: () => null }, ...extra,
})

beforeEach(() => { localStorage.clear(); resetPhoneOwnElsewhere() })
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); resetPhoneOwnElsewhere() })

describe('a phone opens the book read last on this device', () => {
  it('an own book read after the registered book opens at its own address', async () => {
    stubOwnBooks([epubRecord(OWNER)])
    keepRegistered(NOW - 30 * 60_000)
    keepEpubPlace(NOW - 5 * 60_000)
    expect(await start()).toBe(userBookReaderUrl(EPUB))
  })

  it('the registered book read later opens as always', async () => {
    stubOwnBooks([epubRecord(OWNER)])
    keepRegistered(NOW - 5 * 60_000)
    keepEpubPlace(NOW - 30 * 60_000)
    expect(await start()).toBeNull()
  })

  it('another account\'s own book on this device is never opened', async () => {
    stubOwnBooks([epubRecord('reader-b')])
    keepRegistered(NOW - 30 * 60_000)
    keepEpubPlace(NOW - 5 * 60_000)
    expect(await start()).toBeNull()
  })

  it('signed out: nothing is read and the reader opens as always', async () => {
    const readLocal = vi.fn(async () => [])
    expect(await start({ owner: null, readLocal })).toBeNull()
    expect(readLocal).not.toHaveBeenCalled()
  })

  it('the reader\'s preview switches home forwards (newReader, sharedReader) name no book: still decided', async () => {
    stubOwnBooks([epubRecord(OWNER)])
    keepRegistered(NOW - 30 * 60_000)
    keepEpubPlace(NOW - 5 * 60_000)
    expect(await start({ search: '?newReader=1&sharedReader=1' })).toBe(userBookReaderUrl(EPUB))
  })

  it('a page that names a book decides nothing', async () => {
    const readLocal = vi.fn(async () => [])
    expect(await start({ search: '?userBook=' + EPUB, readLocal })).toBeNull()
    expect(await start({ pathname: '/library', readLocal })).toBeNull()
    expect(readLocal).not.toHaveBeenCalled()
  })

  it('an own book taken off Currently reading does not lead', async () => {
    stubOwnBooks([epubRecord(OWNER)])
    keepRegistered(NOW - 30 * 60_000)
    keepEpubPlace(NOW - 5 * 60_000)
    localStorage.setItem(`tinct-addbook:table-hidden:${EPUB}`, String(NOW - 60_000))
    expect(await start()).toBeNull()
  })

  it('never waits for the network: the account is not asked before the answer', async () => {
    stubOwnBooks([epubRecord(OWNER)])
    keepRegistered(NOW - 30 * 60_000)
    keepEpubPlace(NOW - 5 * 60_000)
    const readAccount = vi.fn(() => new Promise<AccountOwnPlaces | null>(() => {}))
    const readAccountPosition = vi.fn(() => new Promise<LabPositionState | null>(() => {}))
    expect(await start({ online: true, readAccount, readAccountPosition })).toBe(userBookReaderUrl(EPUB))
    expect(readAccount).not.toHaveBeenCalled()
  })

  it('a slow device store is given up: the reader opens as always', async () => {
    vi.useFakeTimers()
    try {
      const answer = start({ readLocal: () => new Promise(() => {}), registeredAt: () => 0, localWaitMs: 800 })
      await vi.advanceTimersByTimeAsync(800)
      expect(await answer).toBeNull()
    } finally { vi.useRealTimers() }
  })
})

describe('a newer own place from another device is offered, never followed', () => {
  it('the account\'s place read after the registered book is offered; the page itself does not move', async () => {
    stubOwnBooks([])
    keepRegistered(NOW - 30 * 60_000)
    const readAccount = async (): Promise<AccountOwnPlaces> => ({ text: {}, pages: { [PDF]: { updatedAt: NOW - 60_000 } } })
    expect(await start({ online: true, readAccount, readAccountPosition: async () => null })).toBeNull()
    expect(await phoneOwnElsewhere()).toMatchObject({ hex: PDF, href: userBookReaderUrl(PDF) })
  })

  it('not offered when the registered book was read later, here or on the account', async () => {
    stubOwnBooks([])
    keepRegistered(NOW - 30 * 60_000)
    const readAccount = async (): Promise<AccountOwnPlaces> => ({ text: {}, pages: { [PDF]: { updatedAt: NOW - 20 * 60_000 } } })
    const account = { ...emptyLabPositionState('desk'), owner: OWNER, lastSettledBookId: 'frankenstein', lastSettledAt: NOW - 60_000,
      books: { frankenstein: { bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 9, sequentialChapter: 9, paragraphIndex: 0, wordIndex: 0, updatedAt: NOW - 60_000, deviceId: 'desk', rev: 4 } } }
    expect(await start({ online: true, readAccount, readAccountPosition: async () => account })).toBeNull()
    expect(await phoneOwnElsewhere()).toBeNull()
  })

  it('not offered for the own book this device already holds at that place', async () => {
    stubOwnBooks([epubRecord(OWNER)])
    keepRegistered(NOW - 5 * 60_000)
    keepEpubPlace(NOW - 30 * 60_000)
    const readAccount = async (): Promise<AccountOwnPlaces> => ({ text: { [EPUB]: { updatedAt: NOW - 30 * 60_000 } }, pages: {} })
    expect(await start({ online: true, readAccount, readAccountPosition: async () => null })).toBeNull()
    expect(await phoneOwnElsewhere()).toBeNull()
  })

  it('a slow device store that missed the first paint does not make this device\'s own place look like another device\'s', async () => {
    keepRegistered(NOW - 30 * 60_000)
    const at = NOW - 5 * 60_000
    const book = { key: `epub:${EPUB}`, kind: 'epub' as const, hex: EPUB, title: 'Mine', author: '', cover: null, at: 1, href: userBookReaderUrl(EPUB),
      reading: { bookId: `userbook-${EPUB}`, chapterNumber: 2, chapterLabel: '', headline: '', percent: null, wordCount: null, lastActiveAt: at } }
    const readLocal = () => new Promise<typeof book[]>(resolve => setTimeout(() => resolve([book]), 30))
    const readAccount = async (): Promise<AccountOwnPlaces> => ({ text: { [EPUB]: { updatedAt: at } }, pages: {} })
    expect(await start({ online: true, readLocal, localWaitMs: 1, readAccount, readAccountPosition: async () => null })).toBeNull()
    expect(await phoneOwnElsewhere()).toBeNull()
  })

  it('offline or signed out: nothing is asked and nothing offered', async () => {
    stubOwnBooks([])
    const readAccount = vi.fn(async () => null)
    expect(await start({ online: false, readAccount })).toBeNull()
    expect(await start({ owner: null, online: true, readAccount })).toBeNull()
    expect(readAccount).not.toHaveBeenCalled()
    expect(phoneOwnElsewhere()).toBeNull()
  })
})
