// @vitest-environment jsdom
// Continue lists a book only after three page turns in it (Anders, 10 Dec 2026; preReader/continueGate.ts). The
// reader counts the turns the reader makes; the place is saved as always.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LabApp } from './LabApp'
import { LAB_POSITION_STORAGE_KEY } from './labPosition'
import { readLabPositionLocal } from './labPositionStore'
import { resetLabBibleManifestCache, resetLabChapterTextCache } from './labSource'
import { readingNowList } from '../preReader/readingNow'
import { readContinueGate, resetContinueGateMemory } from '../preReader/continueGate'
import { emptyReadingMemory } from '../readingMemory/sessions'

const chapter = Array.from({ length: 30 }, (_, index) => `Paragraph ${index} has source words to hold a nonzero resume position.`)
const GATE_KEY = 'tinct:continue-gate:guest'

function store({ placeAt, since }: { placeAt: number; since: number }) {
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({
    books: { genesis: { bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 1, sequentialChapter: 1,
      paragraphIndex: 13, wordIndex: 4, primaryEditionKey: 'kjv-en', updatedAt: placeAt, deviceId: 'device-a', rev: 1 } },
    lastSettledBookId: 'genesis', lastSettledAt: placeAt, finished: {},
  }))
  localStorage.setItem(GATE_KEY, JSON.stringify({ v: 1, since, books: {}, turns: {} }))
}

beforeEach(() => {
  resetLabBibleManifestCache()
  resetLabChapterTextCache()
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'kjv-en', audioEdition: 'kjv-en' }))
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

/** The library's list over this device's places, as Continue builds it. */
const onContinue = () => readingNowList({
  memory: emptyReadingMemory(),
  viewer: null,
  positions: readLabPositionLocal(),
  books: new Map([['bible', { id: 'bible', title: 'The Bible', chapters: [{ number: 1, title: 'Genesis 1', paragraphCount: 30 }] }]]),
  continued: readContinueGate(null),
}).readingNow.map(row => row.bookId)

async function open(view: 'two-page' | 'margin') {
  window.history.replaceState(null, '', `/reader?book=bible&sharedReader=1${view === 'two-page' ? '&view=two-page' : ''}`)
  if (view === 'margin') localStorage.setItem('tinct:reader-desktop-layout', JSON.stringify({ bible: 'margin' }))
  const rendered = render(<LabApp pathname="/reader" authToken={null} sharedReader />)
  const root = screen.getByTestId('lab-root')
  await waitFor(() => expect(root.getAttribute('data-reader-ready')).toBe('true'))
  await waitFor(() => expect(root.getAttribute('data-place')).toBe('13:4'))
  return { ...rendered, root }
}

describe('Continue after three page turns, in the reader', () => {
  it('a book opened after the rule began and closed again is not on Continue; its place is kept', async () => {
    const now = Date.now()
    store({ placeAt: now - 1000, since: now - 5000 })
    const { unmount } = await open('two-page')
    unmount()
    expect(readContinueGate(null).books).toEqual({})
    expect(onContinue()).toEqual([])
    expect(readLabPositionLocal().books.genesis).toMatchObject({ paragraphIndex: 13, wordIndex: 4 })
  })

  it('a browser that never had the rule: a book opened for the first time and closed is not on Continue', async () => {
    window.history.replaceState(null, '', '/reader?book=bible&sharedReader=1&view=two-page')
    const { unmount } = render(<LabApp pathname="/reader" authToken={null} sharedReader />)
    await waitFor(() => expect(screen.getByTestId('lab-root').getAttribute('data-reader-ready')).toBe('true'))
    await waitFor(() => expect(readLabPositionLocal().books.genesis).toBeTruthy())
    unmount()
    // The rule began before the first place this visit wrote, so that place does not count as reading from before it.
    expect(readContinueGate(null).since).toBeLessThanOrEqual(readLabPositionLocal().books.genesis.updatedAt)
    expect(onContinue()).toEqual([])
  })

  it('two turns are not enough and the third lists the book; every turn keeps saving the place', async () => {
    const now = Date.now()
    store({ placeAt: now - 1000, since: now - 5000 })
    const { root } = await open('two-page')
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    expect(readContinueGate(null).books).toEqual({})
    expect(onContinue()).toEqual([])
    // The place is the reader's own as before: one tuple of this book, written by the reader, not by the gate.
    expect(readLabPositionLocal().books.genesis).toMatchObject({ bookId: 'genesis', sequentialChapter: 1 })
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(Object.keys(readContinueGate(null).books)).toEqual(['bible'])
    expect(onContinue()).toEqual(['bible'])
    expect(root.getAttribute('data-chapter')).toBe('1')
  })

  it('a book on Continue before the rule stays there when it is opened again, with no turn', async () => {
    const now = Date.now()
    store({ placeAt: now - 86_400_000, since: now - 5000 })
    expect(onContinue()).toEqual(['bible'])
    const { unmount } = await open('margin')
    unmount()
    expect(onContinue()).toEqual(['bible'])
    // Opening it wrote a newer place (the open itself is a place); the book was marked listed first.
    expect(readLabPositionLocal().books.genesis?.updatedAt).toBeGreaterThan(now - 5000)
    expect(readContinueGate(null).books.bible).toBe(now - 86_400_000)
  })
})
