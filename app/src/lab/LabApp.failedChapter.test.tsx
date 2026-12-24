// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { LabApp } from './LabApp'
import { LAB_POSITION_STORAGE_KEY } from './labPosition'
import { readLabPositionLocal } from './labPositionStore'

// Found 23 Dec 2026: asking for a chapter moved the saved place there before its text had loaded. When the load
// failed the reader said "Your current reading place has been preserved" over a place that was already the start of
// the chapter that failed, on this device and in the account. In a browser: scripts/check-failed-chapter-keeps-place.mjs.
vi.mock('../data/audioAvailability', async importOriginal => ({ ...await importOriginal<typeof import('../data/audioAvailability')>(), isAudioHeld: () => false }))
vi.mock('./labNarration', async importOriginal => ({
  ...await importOriginal<typeof import('./labNarration')>(),
  fetchNarrationPilotInfo: async () => ({ enabled: false, provider: 'google', voices: [] }),
}))

type Answer = { ok: boolean; status?: number; json: () => Promise<unknown> }
const LAST = 26
let uploads: Array<{ sequentialChapter: number }>
let answer: (chapter: number) => Promise<void> | void
// Chapter texts stay in memory for the session: each test reads chapters of its own.
let from = -7

beforeEach(() => {
  from += 10
  vi.stubGlobal('__BUILD_VERSION__', 'test')
  uploads = []
  answer = () => {}
  const at = Date.now() - 30_000
  const record = {
    books: { odyssey: { bookId: 'odyssey', headerBook: 'The Odyssey', chapterNumber: from, sequentialChapter: from, paragraphIndex: 6, wordIndex: 2, primaryEditionKey: 'original-en', updatedAt: at, deviceId: 'device-a', rev: 1 } },
    lastSettledBookId: 'odyssey', lastSettledAt: at, finished: {},
  }
  localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(record))
  localStorage.setItem('tinct-lab-prefs', JSON.stringify({ primaryEdition: 'original-en' }))
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Answer> => {
    const url = String(input)
    if (url.includes('/api/lab-position')) {
      if (init?.method === 'PUT') { uploads.push(JSON.parse(String(init.body)).books.odyssey); return { ok: true, status: 200, json: async () => ({}) } }
      return { ok: true, status: 200, json: async () => record }
    }
    if (url.includes('odyssey') && url.includes('manifest.json')) {
      return { ok: true, json: async () => ({ format: 'tinct-edition-chapters-v1', bookId: 'odyssey', editionKey: 'original-en', chapters:
        Array.from({ length: LAST }, (_, i) => ({ number: i + 1, title: `Book ${i + 1}`, path: `ch${String(i + 1).padStart(4, '0')}.json` })) }) }
    }
    const chapter = Number(url.match(/odyssey.*ch0*(\d+)\.json/)?.[1])
    if (chapter) {
      await answer(chapter)
      return { ok: true, json: async () => ({ number: chapter, title: `Book ${chapter}`, paragraphs: Array.from({ length: 20 }, (_, i) => `Odyssey ${chapter} paragraph ${i} has a few words in it.`) }) }
    }
    return { ok: false, status: 503, json: async () => ({}) }
  }))
  window.history.replaceState(null, '', '/reader?book=odyssey')
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear(); window.history.replaceState(null, '', '/') })

const saved = () => readLabPositionLocal().books.odyssey
const root = () => screen.getByTestId('lab-root')
const nextChapter = () => act(async () => { window.__tinctDesktopCommands!.commands.find(command => command.id === 'next-chapter')!.run() })
/** Out of reach from two chapters on, so the next chapter (which is read with its neighbours) cannot open. */
const outOfReach = (chapter: number) => { if (chapter >= from + 2) throw new Error('offline') }

async function open() {
  render(<LabApp pathname="/reader" authToken="token" />)
  await waitFor(() => expect(root().getAttribute('data-reader-ready')).toBe('true'))
  await waitFor(() => expect(root().getAttribute('data-chapter')).toBe(String(from)))
  expect(root().getAttribute('data-place')).toBe('6:2')
}

it('a chapter that fails to load leaves the saved place, the place on screen and the account as they were', async () => {
  answer = outOfReach
  await open()
  const before = saved()
  await nextChapter()
  await waitFor(() => expect(screen.getByTestId('lab-reader-load-error').textContent).toContain('has been preserved'))
  expect(saved()).toEqual(before)
  expect(root().getAttribute('data-chapter')).toBe(String(from))
  expect(root().getAttribute('data-place')).toBe('6:2')
  act(() => { window.dispatchEvent(new Event('pagehide')) })
  expect(saved()).toEqual(before)
  expect(uploads.filter(place => place.sequentialChapter !== from)).toEqual([])
})

it('asked for again once its text is back, the chapter opens and is saved, although the failure was still showing', async () => {
  answer = outOfReach
  await open()
  await nextChapter()
  await screen.findByTestId('lab-reader-load-error')
  answer = () => {}
  await nextChapter()
  await waitFor(() => expect(root().getAttribute('data-chapter')).toBe(String(from + 1)))
  expect(screen.queryByTestId('lab-reader-load-error')).toBeNull()
  expect(saved()).toMatchObject({ sequentialChapter: from + 1, paragraphIndex: 0, wordIndex: 0 })
  await waitFor(() => expect(uploads.at(-1)).toMatchObject({ sequentialChapter: from + 1 }))
})

it('a chapter still on its way is not the saved place; it is saved by the time it shows', async () => {
  let release = () => {}
  const held = new Promise<void>(resolve => { release = resolve })
  answer = chapter => chapter >= from + 2 ? held : undefined
  await open()
  const before = saved()
  await nextChapter()
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 60)) })
  expect(saved()).toEqual(before)
  expect(root().getAttribute('data-place')).toBe('6:2')
  let whenShown: number | undefined
  const watch = new MutationObserver(() => { if (whenShown === undefined && root().getAttribute('data-chapter') === String(from + 1)) whenShown = saved().sequentialChapter })
  watch.observe(root(), { attributes: true, attributeFilter: ['data-chapter'] })
  await act(async () => { release() })
  await waitFor(() => expect(root().getAttribute('data-chapter')).toBe(String(from + 1)))
  await waitFor(() => expect(whenShown).toBe(from + 1))
  watch.disconnect()
  fireEvent(window, new Event('pagehide'))
  expect(saved()).toMatchObject({ sequentialChapter: from + 1, paragraphIndex: 0, wordIndex: 0 })
})
