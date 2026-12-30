// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from '@testing-library/react'
import { getBook } from '../data/bookRegistry'
import type { MutableRefObject } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LAB_POSITION_DEBOUNCE_MS,
  LAB_POSITION_DEVICE_KEY,
  LAB_POSITION_STORAGE_KEY,
  emptyLabPositionState,
  type LabBookPlace,
  type LabPositionState,
  type LabReaderStateSnapshot,
} from './labPosition'
import { clearLabPositionLocal, readLabPositionLocal } from './labPositionStore'
import * as sourceModule from './labSource'
import { bibleFallbackSource, type LabChapter, type LabSource } from './labSource'
import { bookFromResumePlace, bootLabReading, placeRestoresInView, remoteResumeAudioEditionKey, remoteResumeSelection, resumePlaceEditionKey, resumePlaceForLibrary, useLabPositionSync } from './useLabPositionSync'
import { readLabPrefs } from './labPrefs'

const PHONE = 'phone-device'
const READER = 'user-reader'
const OTHER_ACCOUNT = 'user-github'
const DESK = 'desk-device'

/** Enough of the real KJV manifest to place Proverbs and Hebrews. */
const MANIFEST: LabChapter[] = [
  { number: 1, title: 'Genesis 1', path: 'ch0001.json' },
  { number: 2, title: 'Genesis 2', path: 'ch0002.json' },
  { number: 773, title: 'Jeremiah 37', path: 'ch0773.json' },
  { number: 774, title: 'Jeremiah 38', path: 'ch0774.json' },
  { number: 644, title: 'Proverbs 16', path: 'ch0644.json' },
  { number: 645, title: 'Proverbs 17', path: 'ch0645.json' },
  { number: 646, title: 'Proverbs 18', path: 'ch0646.json' },
  { number: 1134, title: 'Hebrews 1', path: 'ch1134.json' },
  { number: 1135, title: 'Hebrews 2', path: 'ch1135.json' },
  { number: 1136, title: 'Hebrews 3', path: 'ch1136.json' },
]

function proverbs17(over: Partial<LabBookPlace> = {}): LabBookPlace {
  return {
    bookId: 'proverbs',
    headerBook: 'Proverbs',
    chapterNumber: 17,
    sequentialChapter: 645,
    paragraphIndex: 3,
    wordIndex: 7,
    pageIndex: 2,
    updatedAt: 100_000,
    deviceId: PHONE,
    rev: 3,
    ...over,
  }
}

function hebrews3(over: Partial<LabBookPlace> = {}): LabBookPlace {
  return {
    bookId: 'hebrews',
    headerBook: 'Hebrews',
    chapterNumber: 3,
    sequentialChapter: 1136,
    paragraphIndex: 1,
    wordIndex: 4,
    pageIndex: 1,
    updatedAt: 200_000,
    deviceId: DESK,
    rev: 1,
    ...over,
  }
}

function jeremiah38(over: Partial<LabBookPlace> = {}): LabBookPlace {
  return {
    bookId: 'jeremiah',
    headerBook: 'Jeremiah',
    chapterNumber: 38,
    sequentialChapter: 774,
    paragraphIndex: 6,
    wordIndex: 3,
    pageIndex: 2,
    updatedAt: 500_000,
    deviceId: DESK,
    rev: 12,
    ...over,
  }
}

/** The account's real row: a long Bible history, settled in Jeremiah 38. */
function settledJeremiahCloud(owner?: string): LabPositionState {
  return {
    ...emptyLabPositionState(DESK),
    books: { jeremiah: jeremiah38(), proverbs: proverbs17() },
    finished: { bible: [773] },
    lastSettledBookId: 'jeremiah',
    lastSettledAt: 500_000,
    updatedAt: 500_000,
    ...(owner ? { owner } : {}),
  }
}

function settledProverbsLocal(): LabPositionState {
  return {
    ...emptyLabPositionState(PHONE),
    books: { proverbs: proverbs17() },
    lastSettledBookId: 'proverbs',
    lastSettledAt: 100_000,
    updatedAt: 100_000,
  }
}

function settledHebrewsCloud(): LabPositionState {
  return {
    ...emptyLabPositionState(DESK),
    books: { proverbs: proverbs17(), hebrews: hebrews3() },
    lastSettledBookId: 'hebrews',
    lastSettledAt: 200_000,
    updatedAt: 200_000,
  }
}

/** The reader's book once `loadLabSource` has the real manifest. */
function manifestBook(sequentialChapter: number): LabSource {
  const entry = MANIFEST.find(item => item.number === sequentialChapter)!
  const [headerBook, headerChapter] = [entry.title.replace(/\s+\d+$/, ''), entry.title.match(/(\d+)$/)![1]]
  return {
    ...bibleFallbackSource(),
    chapterNumber: sequentialChapter,
    chapterTitle: entry.title,
    chapterLabel: entry.title,
    headerBook,
    headerChapter,
    paragraphs: ['¹ Text of the chapter.'],
    followParagraphs: [{ index: 0, text: '¹ Text of the chapter.' }],
    compareParagraphs: [],
    chapters: [...MANIFEST],
    chaptersProvisional: undefined,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

interface FetchCall { url: string; init?: RequestInit }

function stubPositionApi(cloud: Promise<LabPositionState | null>) {
  const calls: FetchCall[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, init })
    if (url.includes('/api/lab-position')) {
      if (init?.method === 'PUT') return { ok: true, json: async () => JSON.parse(String(init.body)) }
      const body = await cloud
      if (!body) return { ok: false, status: 503, json: async () => ({}) }
      return { ok: true, json: async () => body }
    }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
  return {
    calls,
    gets: () => calls.filter(call => call.url.includes('/api/lab-position') && call.init?.method === 'GET'),
    puts: () => calls.filter(call => call.url.includes('/api/lab-position') && call.init?.method === 'PUT'),
  }
}

const harness: {
  notePlace: ReturnType<typeof useLabPositionSync>['notePlace'] | null
  markChapterFinished: ReturnType<typeof useLabPositionSync>['markChapterFinished'] | null
  finishedChapters: Set<number>
  initialPositionResolved: boolean | null
  /** Every value `initialPositionResolved` took, in render order. */
  resolvedTrail: boolean[]
  followNewerStoredPlace: ReturnType<typeof useLabPositionSync>['followNewerStoredPlace'] | null
} = { notePlace: null, markChapterFinished: null, finishedChapters: new Set(), initialPositionResolved: null, resolvedTrail: [], followNewerStoredPlace: null }

function Harness(props: {
  book: LabSource
  placeRef: MutableRefObject<{ paragraphIndex: number; wordIndex: number }>
  onRemoteResume: (place: LabBookPlace) => void
  onResolvedPlace?: (place: LabBookPlace) => void
  onMovedBack?: Parameters<typeof useLabPositionSync>[0]['onMovedBack']
  interactedRef?: MutableRefObject<boolean>
  token?: string | null
  ownerId?: string | null
  sourceLocked?: boolean
  writesSuspended?: boolean
  initialCloudWaitMs?: number
  resolveBeforePaint?: boolean
  readerStateRef?: MutableRefObject<LabReaderStateSnapshot>
}) {
  const { notePlace, markChapterFinished, finishedChapters, initialPositionResolved, followNewerStoredPlace } = useLabPositionSync({
    book: props.book,
    placeRef: props.placeRef,
    readerStateRef: props.readerStateRef,
    sourceLocked: props.sourceLocked ?? false,
    writesSuspended: props.writesSuspended,
    authToken: props.token === undefined ? 'signed-in' : props.token,
    ownerId: props.ownerId === undefined ? READER : props.ownerId,
    onRemoteResume: props.onRemoteResume,
    onResolvedPlace: props.onResolvedPlace,
    onMovedBack: props.onMovedBack,
    interactedRef: props.interactedRef,
    initialCloudWaitMs: props.initialCloudWaitMs,
    resolveBeforePaint: props.resolveBeforePaint,
  })
  harness.notePlace = notePlace
  harness.markChapterFinished = markChapterFinished
  harness.finishedChapters = finishedChapters
  harness.followNewerStoredPlace = followNewerStoredPlace
  if (harness.resolvedTrail[harness.resolvedTrail.length - 1] !== initialPositionResolved) harness.resolvedTrail.push(initialPositionResolved)
  harness.initialPositionResolved = initialPositionResolved
  return null
}

async function settle() {
  await act(async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve()
  })
}

beforeEach(() => {
  localStorage.setItem(LAB_POSITION_DEVICE_KEY, PHONE)
})

afterEach(() => {
  cleanup()
  harness.notePlace = null
  harness.markChapterFinished = null
  harness.finishedChapters = new Set()
  harness.initialPositionResolved = null
  harness.resolvedTrail = []
  try { localStorage.removeItem('tinct-lab-finished-chapters') } catch { /* jsdom */ }
  clearLabPositionLocal()
  try { localStorage.removeItem(LAB_POSITION_DEVICE_KEY) } catch { /* jsdom */ }
  try { localStorage.removeItem('tinct-lab-position-dirty') } catch { /* jsdom */ }
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('cloud merge gate (Proverbs 17 / Hebrews 3 flip-flop)', () => {
  it('applies a newer cloud book that arrives before the real manifest', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const cloud = deferred<LabPositionState | null>()
    const api = stubPositionApi(cloud.promise)
    const onRemoteResume = vi.fn()
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }

    // Boot render: the book is built from the local resume place and still
    // carries the Genesis fallback chapter list.
    const boot = bootLabReading()
    expect(boot.book.headerBook).toBe('Proverbs')
    const view = render(<Harness book={boot.book} placeRef={placeRef} onRemoteResume={onRemoteResume} />)

    // Cloud answers (Hebrews 3, newer) while the manifest is still loading.
    await act(async () => { cloud.resolve(settledHebrewsCloud()) })
    await settle()

    // Manifest arrives: the reader now knows Proverbs 17 and Hebrews 3 exist.
    view.rerender(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={onRemoteResume} />)

    await waitFor(() => {
      expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({
        bookId: 'hebrews',
        sequentialChapter: 1136,
        paragraphIndex: 1,
        wordIndex: 4,
      }))
    })
    const stored = readLabPositionLocal(PHONE)
    expect(stored.lastSettledBookId).toBe('hebrews')
    expect(stored.books.hebrews?.sequentialChapter).toBe(1136)
    expect(stored.books.proverbs?.wordIndex).toBe(7)
    expect(api.gets().length).toBeGreaterThan(0)
  })

  it('applies the same cloud book when the manifest arrives first', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const cloud = deferred<LabPositionState | null>()
    stubPositionApi(cloud.promise)
    const onRemoteResume = vi.fn()
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }

    const view = render(<Harness book={bootLabReading().book} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    view.rerender(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    await settle()
    await act(async () => { cloud.resolve(settledHebrewsCloud()) })

    await waitFor(() => {
      expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'hebrews', sequentialChapter: 1136 }))
    })
    expect(readLabPositionLocal(PHONE).lastSettledBookId).toBe('hebrews')
  })

  it('never merges the cloud while the book only has the fallback chapter list', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledHebrewsCloud()))
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const api = stubPositionApi(Promise.resolve(settledHebrewsCloud()))
    const onRemoteResume = vi.fn()
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }

    render(<Harness book={bootLabReading().book} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    await settle()

    // The GET is warmed at once so the merge does not wait on the network,
    // but nothing is merged or followed against the Genesis fallback list.
    expect(api.gets()).toHaveLength(1)
    expect(onRemoteResume).not.toHaveBeenCalled()
    expect(harness.initialPositionResolved).toBe(false)
    expect(readLabPositionLocal(PHONE).lastSettledBookId).toBe('proverbs')
  })

  it('keeps a newer local place when the cloud record is older', async () => {
    const local = settledProverbsLocal()
    local.books.proverbs = proverbs17({ updatedAt: 300_000, rev: 9 })
    local.lastSettledAt = 300_000
    local.updatedAt = 300_000
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(local))
    stubPositionApi(Promise.resolve(settledHebrewsCloud()))
    const onRemoteResume = vi.fn()
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }

    render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    await settle()
    await settle()

    expect(onRemoteResume).not.toHaveBeenCalled()
    const stored = readLabPositionLocal(PHONE)
    expect(stored.lastSettledBookId).toBe('proverbs')
    expect(stored.books.hebrews?.sequentialChapter).toBe(1136)
  })

  it('retries the cloud fetch after a failed response once chapters change', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    let answer: LabPositionState | null = null
    const api = stubPositionApi(new Promise<LabPositionState | null>((resolve) => {
      setTimeout(() => resolve(answer), 0)
    }))
    const onRemoteResume = vi.fn()
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }

    const view = render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    await waitFor(() => expect(api.gets()).toHaveLength(1))
    await settle()
    expect(onRemoteResume).not.toHaveBeenCalled()

    // The failed answer resolved the first place: the reader painted Proverbs.
    expect(harness.initialPositionResolved).toBe(true)

    answer = settledHebrewsCloud()
    api.calls.length = 0
    vi.unstubAllGlobals()
    const retry = stubPositionApi(Promise.resolve(answer))
    view.rerender(<Harness book={manifestBook(646)} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    await waitFor(() => expect(retry.gets()).toHaveLength(1))
    // The retried record merges (Hebrews is the settled book for the next
    // open) but a painted reader is never moved to another book.
    await waitFor(() => expect(readLabPositionLocal(PHONE).lastSettledBookId).toBe('hebrews'))
    await settle()
    expect(onRemoteResume).not.toHaveBeenCalled()
  })
})

describe('initial resolution: one place before first paint', () => {
  function proverbs18(over: Partial<LabBookPlace> = {}): LabBookPlace {
    return proverbs17({ chapterNumber: 18, sequentialChapter: 646, paragraphIndex: 0, wordIndex: 0, pageIndex: 0, updatedAt: 300_000, deviceId: DESK, rev: 1, ...over })
  }

  it('signed out: resolved at once, the local place is final', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const api = stubPositionApi(Promise.resolve(settledHebrewsCloud()))
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} token={null} />)
    await settle()
    expect(harness.resolvedTrail).toEqual([true])
    expect(api.gets()).toHaveLength(0)
    expect(onRemoteResume).not.toHaveBeenCalled()
  })

  it('a library handoff still downloads account pins without moving the chosen place', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const api = stubPositionApi(Promise.resolve(settledHebrewsCloud()))
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} sourceLocked />)
    await settle()
    expect(harness.resolvedTrail).toEqual([true])
    expect(api.gets()).toHaveLength(1)
    expect(readLabPositionLocal(PHONE).books.hebrews).toEqual(hebrews3())
    expect(onRemoteResume).not.toHaveBeenCalled()
  })

  it('retains other account books while validating the resume against the current manifest', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const odyssey = hebrews3({ bookId: 'odyssey', headerBook: 'The Odyssey', sequentialChapter: 2, chapterNumber: 2 })
    const cloud = settledHebrewsCloud()
    cloud.books.odyssey = odyssey
    stubPositionApi(Promise.resolve(cloud))
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} />)
    await settle()
    expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'hebrews', sequentialChapter: 1136 }))
    expect(readLabPositionLocal(PHONE).books.odyssey).toEqual(odyssey)
  })

  it('local Proverbs 17, cloud Hebrews 3 newer: stays unresolved until the merge, then moves exactly once', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const cloud = deferred<LabPositionState | null>()
    stubPositionApi(cloud.promise)
    const onRemoteResume = vi.fn()
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    const view = render(<Harness book={bootLabReading().book} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    expect(harness.initialPositionResolved).toBe(false)
    view.rerender(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={onRemoteResume} />)
    await settle()
    // Manifest in, cloud still pending: nothing may paint yet.
    expect(harness.initialPositionResolved).toBe(false)
    expect(onRemoteResume).not.toHaveBeenCalled()
    await act(async () => { cloud.resolve(settledHebrewsCloud()) })
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
    expect(onRemoteResume).toHaveBeenCalledTimes(1)
    expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'hebrews', sequentialChapter: 1136 }))
    expect(harness.resolvedTrail).toEqual([false, true])
  })

  it('local Proverbs 17 newer than cloud Hebrews 3: resolves to the local place, no move', async () => {
    const local = settledProverbsLocal()
    local.books.proverbs = proverbs17({ updatedAt: 300_000, rev: 9 })
    local.lastSettledAt = 300_000
    local.updatedAt = 300_000
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(local))
    stubPositionApi(Promise.resolve(settledHebrewsCloud()))
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} />)
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
    await settle()
    expect(onRemoteResume).not.toHaveBeenCalled()
    expect(harness.resolvedTrail).toEqual([false, true])
  })

  it('cloud same chapter, further in: restores the place without a reload', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const further = { ...settledProverbsLocal(), books: { proverbs: proverbs17({ paragraphIndex: 9, wordIndex: 2, updatedAt: 250_000, deviceId: DESK }) }, lastSettledAt: 250_000, updatedAt: 250_000, deviceId: DESK }
    stubPositionApi(Promise.resolve(further))
    const onRemoteResume = vi.fn()
    const onResolvedPlace = vi.fn()
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={onRemoteResume} onResolvedPlace={onResolvedPlace} />)
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
    expect(onRemoteResume).not.toHaveBeenCalled()
    expect(onResolvedPlace).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 9, wordIndex: 2 }))
    expect(placeRef.current).toEqual({ paragraphIndex: 9, wordIndex: 2 })
  })

  it('cloud same chapter in another edition: reloads in that edition, never restores its words into this text', async () => {
    // 14 Nov 2026: a KJV place restored by word into the BSB names another part of the chapter.
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ ...settledProverbsLocal(), books: { proverbs: proverbs17({ primaryEditionKey: 'bsb-en' }) } }))
    const kjv = { ...settledProverbsLocal(), books: { proverbs: proverbs17({ paragraphIndex: 9, wordIndex: 2, primaryEditionKey: 'kjv-en', updatedAt: 250_000, deviceId: DESK }) }, lastSettledAt: 250_000, updatedAt: 250_000, deviceId: DESK }
    stubPositionApi(Promise.resolve(kjv))
    const onRemoteResume = vi.fn()
    const onResolvedPlace = vi.fn()
    const readerStateRef = { current: { pageIndex: 0, primaryEditionKey: 'bsb-en', readerMode: 'read' as const } }
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} onResolvedPlace={onResolvedPlace} readerStateRef={readerStateRef} />)
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 9, wordIndex: 2, primaryEditionKey: 'kjv-en' })))
    expect(onResolvedPlace).not.toHaveBeenCalled()
  })

  it('a failed cloud answer resolves to the local place', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    stubPositionApi(Promise.resolve(null))
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} />)
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
    expect(onRemoteResume).not.toHaveBeenCalled()
  })

  it('the bounded wait paints the local place; a late record for another book is merged, never followed', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const cloud = deferred<LabPositionState | null>()
    stubPositionApi(cloud.promise)
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} initialCloudWaitMs={5} />)
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
    await act(async () => { cloud.resolve(settledHebrewsCloud()) })
    await waitFor(() => expect(readLabPositionLocal(PHONE).lastSettledBookId).toBe('hebrews'))
    await settle()
    expect(onRemoteResume).not.toHaveBeenCalled()
  })

  it('a late record inside the same book is followed forward only, and never after the reader touched the page', async () => {
    const run = async (cloudState: LabPositionState, interacted: boolean) => {
      localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
      const cloud = deferred<LabPositionState | null>()
      stubPositionApi(cloud.promise)
      const onRemoteResume = vi.fn()
      const onResolvedPlace = vi.fn()
      const interactedRef = { current: interacted }
      const view = render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} onResolvedPlace={onResolvedPlace} interactedRef={interactedRef} initialCloudWaitMs={5} />)
      await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
      await act(async () => { cloud.resolve(cloudState) })
      await settle()
      await settle()
      view.unmount()
      clearLabPositionLocal()
      vi.unstubAllGlobals()
      return { onRemoteResume, onResolvedPlace }
    }
    const forward: LabPositionState = { ...emptyLabPositionState(DESK), books: { proverbs: proverbs18() }, lastSettledBookId: 'proverbs', lastSettledAt: 300_000, updatedAt: 300_000 }
    const back: LabPositionState = { ...emptyLabPositionState(DESK), books: { proverbs: proverbs17({ chapterNumber: 16, sequentialChapter: 644, updatedAt: 300_000, deviceId: DESK }) }, lastSettledBookId: 'proverbs', lastSettledAt: 300_000, updatedAt: 300_000 }
    const sameFurther: LabPositionState = { ...emptyLabPositionState(DESK), books: { proverbs: proverbs17({ paragraphIndex: 8, updatedAt: 300_000, deviceId: DESK }) }, lastSettledBookId: 'proverbs', lastSettledAt: 300_000, updatedAt: 300_000 }

    const followed = await run(forward, false)
    expect(followed.onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'proverbs', sequentialChapter: 646 }))

    const backward = await run(back, false)
    expect(backward.onRemoteResume).not.toHaveBeenCalled()
    expect(backward.onResolvedPlace).not.toHaveBeenCalled()

    const touched = await run(forward, true)
    expect(touched.onRemoteResume).not.toHaveBeenCalled()

    const further = await run(sameFurther, false)
    expect(further.onRemoteResume).not.toHaveBeenCalled()
    expect(further.onResolvedPlace).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 8 }))
  })
})

describe('writes from the reader', () => {
  it('writes a page turn to localStorage at once and seeds rev from the stored place', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const api = stubPositionApi(Promise.resolve(null))
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={() => {}} />)
    // The cloud answered (empty): the first place is resolved and notes flow.
    await settle()
    expect(harness.initialPositionResolved).toBe(true)

    act(() => { harness.notePlace!('page-turn', { paragraphIndex: 5, wordIndex: 0 }) })
    const stored = readLabPositionLocal(PHONE)
    expect(stored.books.proverbs).toMatchObject({ sequentialChapter: 645, chapterNumber: 17, paragraphIndex: 5, wordIndex: 0 })
    expect(stored.books.proverbs?.rev).toBe(4)
    expect(stored.lastSettledBookId).toBe('proverbs')
    expect(api.puts()).toHaveLength(0)
  })

  it('writes a still-debounced page turn when the reader unmounts, never later from the dead reader', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const api = stubPositionApi(Promise.resolve(null))
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    const { unmount } = render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={() => {}} />)
    await settle()
    act(() => { harness.markChapterFinished!(644) })
    act(() => { harness.notePlace!('page-turn', { paragraphIndex: 5, wordIndex: 0 }) })
    await settle()
    const putsBefore = api.puts().length
    // The page turn is waiting on its debounce: the cloud has not had it yet.
    unmount()
    await settle()
    expect(api.puts()).toHaveLength(putsBefore + 1)
    expect(JSON.parse(String(api.puts()[putsBefore]!.init?.body)).books.proverbs).toMatchObject({ paragraphIndex: 5, wordIndex: 0 })
    // Whatever the device stores next (here: nothing, a cleared record) is
    // never overwritten by the gone reader's timer.
    clearLabPositionLocal()
    await act(async () => { vi.advanceTimersByTime(LAB_POSITION_DEBOUNCE_MS * 2) })
    await settle()
    expect(localStorage.getItem(LAB_POSITION_STORAGE_KEY)).toBeNull()
    expect(api.puts()).toHaveLength(putsBefore + 1)
  })

  it('PUTs with keepalive on hide and flushes a dirty record when back online', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const api = stubPositionApi(Promise.resolve(null))
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={() => {}} />)
    await settle()

    act(() => { harness.notePlace!('hide') })
    await settle()
    const hidePut = api.puts()[api.puts().length - 1]
    expect(hidePut?.init?.keepalive).toBe(true)
    const body = JSON.parse(String(hidePut?.init?.body)) as LabPositionState
    expect(body.books.proverbs).toMatchObject({ sequentialChapter: 645, paragraphIndex: 3, wordIndex: 7 })

    localStorage.setItem('tinct-lab-position-dirty', '1')
    const before = api.puts().length
    act(() => { window.dispatchEvent(new Event('online')) })
    await waitFor(() => expect(api.puts().length).toBe(before + 1))
  })

  it('labels each PUT with this tab, the build and why it was written, for the server history only', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const api = stubPositionApi(Promise.resolve(null))
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={() => {}} />)
    await settle()
    act(() => { harness.notePlace!('hide') })
    await settle()
    const body = JSON.parse(String(api.puts()[api.puts().length - 1]?.init?.body)) as LabPositionState & { client?: Record<string, string> }
    expect(body.client).toEqual({ tab: expect.stringMatching(/^[a-f0-9]{8}\.[a-f0-9]{4}$/), build: 'dev', reason: 'hide' })
    expect(body.books.proverbs).not.toHaveProperty('client')
  })
})

describe('bookFromResumePlace', () => {
  it('marks the boot book as provisional until the manifest replaces it', () => {
    const book = bookFromResumePlace(proverbs17())
    expect(book.headerBook).toBe('Proverbs')
    expect(book.chapterNumber).toBe(645)
    expect(book.chaptersProvisional).toBe(true)
    expect(bibleFallbackSource().chaptersProvisional).toBe(true)
  })
})

describe('finished chapters sync with the position record', () => {
  it('writes a finished chapter to the local record and PUTs it at once, and it is there after a reload', async () => {
    const api = stubPositionApi(Promise.resolve(null))
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    const { unmount } = render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={() => {}} />)
    await settle()
    expect(harness.finishedChapters.size).toBe(0)
    act(() => { harness.markChapterFinished!(645) })
    expect(harness.finishedChapters).toEqual(new Set([645]))
    expect(readLabPositionLocal(PHONE).finished).toEqual({ bible: [645] })
    await settle()
    const put = api.puts()[api.puts().length - 1]
    expect(put).toBeTruthy()
    expect(JSON.parse(String(put!.init?.body)).finished).toEqual({ bible: [645] })
    unmount()
    render(<Harness book={manifestBook(646)} placeRef={placeRef} onRemoteResume={() => {}} token={null} />)
    expect(harness.finishedChapters).toEqual(new Set([645]))
  })

  it('adopts finished chapters from the cloud and the legacy device list on boot', async () => {
    localStorage.setItem('tinct-lab-finished-chapters', JSON.stringify([644]))
    stubPositionApi(Promise.resolve({ ...settledProverbsLocal(), deviceId: DESK, finished: { bible: [1134], odyssey: [2] } }))
    const placeRef = { current: { paragraphIndex: 0, wordIndex: 0 } }
    render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={() => {}} />)
    expect(harness.finishedChapters).toEqual(new Set([644]))
    expect(localStorage.getItem('tinct-lab-finished-chapters')).toBeNull()
    await waitFor(() => {
      expect(harness.finishedChapters).toEqual(new Set([644, 1134]))
    })
    expect(readLabPositionLocal(PHONE).finished).toEqual({ bible: [644, 1134], odyssey: [2] })
  })
})

describe('remoteResumeSelection', () => {
  const prefs = { ...readLabPrefs('phone'), primaryEdition: 'kjv-en', compareEdition: 'web-en', compareOpen: false }

  it('a biblical pin is the Bible, in the current editions', () => {
    const selection = remoteResumeSelection(hebrews3(), { libraryBookId: 'bible', prefs })
    expect(selection).toMatchObject({ bookId: 'bible', primaryEditionKey: 'kjv-en', compareEditionKey: undefined })
    expect(selection?.prefs).toBe(prefs)
  })

  it('a registry pin is that book, never the open book\'s loader with its chapter number (Crito 3 is not Genesis 3)', () => {
    const crito: LabBookPlace = { ...hebrews3(), bookId: 'crito', headerBook: 'Crito', chapterNumber: 3, sequentialChapter: 3, primaryEditionKey: undefined }
    const selection = remoteResumeSelection(crito, { libraryBookId: 'bible', prefs })
    expect(selection?.bookId).toBe('crito')
    expect(selection?.primaryEditionKey).not.toBe('kjv-en')
    expect(selection?.prefs.primaryEdition).toBe(selection?.primaryEditionKey)
    expect(selection?.prefs).not.toBe(prefs)
  })

  it('a place from the account opens in the edition it was saved in, in the open book too (14 Nov 2026, KJV Luke 13 opened in the BSB)', () => {
    const bsb = { ...prefs, primaryEdition: 'bsb-en', audioEdition: 'bsb-en' }
    const luke: LabBookPlace = { ...hebrews3(), bookId: 'luke', headerBook: 'Luke', chapterNumber: 13, sequentialChapter: 986, paragraphIndex: 6, wordIndex: 150, primaryEditionKey: 'kjv-en' }
    const selection = remoteResumeSelection(luke, { libraryBookId: 'bible', prefs: bsb })
    expect(selection).toMatchObject({ bookId: 'bible', primaryEditionKey: 'kjv-en' })
    // The reader's main edition on this device becomes the place's, as if chosen.
    expect(selection?.prefs.primaryEdition).toBe('kjv-en')
    const frankenstein: LabBookPlace = { ...hebrews3(), bookId: 'frankenstein', headerBook: 'Frankenstein', chapterNumber: 11, sequentialChapter: 11, primaryEditionKey: 'original-en' }
    const modern = { ...prefs, primaryEdition: 'modern-en', audioEdition: 'modern-en' }
    expect(remoteResumeSelection(frankenstein, { libraryBookId: 'frankenstein', prefs: modern })).toMatchObject({ bookId: 'frankenstein', primaryEditionKey: 'original-en' })
    expect(remoteResumeSelection(frankenstein, { libraryBookId: 'bible', prefs: modern })).toMatchObject({ bookId: 'frankenstein', primaryEditionKey: 'original-en' })
  })

  it('a place in an edition the reader may not open reads in the current edition', () => {
    const bsb = { ...prefs, primaryEdition: 'bsb-en', audioEdition: 'bsb-en' }
    const gone: LabBookPlace = { ...hebrews3(), primaryEditionKey: 'modern-en' }
    expect(resumePlaceEditionKey(gone)).toBeUndefined()
    expect(remoteResumeSelection(gone, { libraryBookId: 'bible', prefs: bsb })).toMatchObject({ bookId: 'bible', primaryEditionKey: 'bsb-en' })
    // Held (Pride and Prejudice's Danish is not offered; Frankenstein's was until 2026-11-18): the
    // book's current edition, never the held one.
    const danish: LabBookPlace = { ...hebrews3(), bookId: 'pride-and-prejudice', headerBook: 'Pride and Prejudice', chapterNumber: 11, sequentialChapter: 11, primaryEditionKey: 'modern-da' }
    expect(resumePlaceEditionKey(danish)).toBeUndefined()
    const modern = { ...prefs, primaryEdition: 'modern-en', audioEdition: 'modern-en' }
    expect(remoteResumeSelection(danish, { libraryBookId: 'pride-and-prejudice', prefs: modern })).toMatchObject({ primaryEditionKey: 'modern-en' })
  })

  // 27 Nov 2026: a place saved in Danish, opened on a device showing the book in English (or the reverse), never
  // loaded: the reader passed the audio edition it had open, the loader refused it for the place's language, and
  // the reader stayed on its old chapter under "Your saved chapter is temporarily unavailable".
  it('loads a place with the audio edition of its own language, never the one this device had open', () => {
    const editions = getBook('crito')!.editions
    const valid = (selection: NonNullable<ReturnType<typeof remoteResumeSelection>>) => {
      const key = remoteResumeAudioEditionKey(selection)
      const primary = editions.find(edition => edition.key === selection.primaryEditionKey)!
      // Nothing, and the loader chooses; or an edition with narration in the place's language.
      if (key !== undefined) expect(editions.some(edition => edition.key === key && edition.hasAudio && edition.language === primary.language), `${selection.primaryEditionKey} with ${key}`).toBe(true)
      return key
    }
    const place = (primaryEditionKey: string): LabBookPlace => ({ ...hebrews3(), bookId: 'crito', headerBook: 'Crito', chapterNumber: 2, sequentialChapter: 2, primaryEditionKey })
    const english = { ...prefs, primaryEdition: 'modern-en', audioEdition: 'modern-en', audioFollowsPrimary: true }
    const danish = { ...prefs, primaryEdition: 'modern-da', audioEdition: 'modern-da', audioFollowsPrimary: true }
    // A Danish place on a device showing English: never the English narration.
    const toDanish = remoteResumeSelection(place('modern-da'), { libraryBookId: 'crito', prefs: english })!
    expect(toDanish.primaryEditionKey).toBe('modern-da')
    expect(valid(toDanish)).not.toBe('modern-en')
    // An English place on a device showing Danish: never the Danish one.
    const toEnglish = remoteResumeSelection(place('original-en'), { libraryBookId: 'crito', prefs: danish })!
    expect(toEnglish.primaryEditionKey).toBe('original-en')
    expect(valid(toEnglish)).not.toBe('modern-da')
    // Even when the reader had picked that narration by hand.
    expect(valid(remoteResumeSelection(place('modern-da'), { libraryBookId: 'crito', prefs: { ...english, audioFollowsPrimary: false } })!)).not.toBe('modern-en')
    // Inside one language nothing changes: the open narration goes with the place.
    const same = remoteResumeSelection(place('original-en'), { libraryBookId: 'crito', prefs: english })!
    expect(valid(same)).toBe(same.prefs.audioEdition)
    // The Bible, as before.
    const bible = remoteResumeSelection({ ...hebrews3(), primaryEditionKey: 'kjv-en' }, { libraryBookId: 'bible', prefs: { ...prefs, audioEdition: 'kjv-en' } })!
    expect(remoteResumeAudioEditionKey(bible)).toBe(bible.prefs.audioEdition)
  })

  it('restores in view only a place whose words are the ones on screen', () => {
    const kjv = { bookId: 'luke', sequentialChapter: 986, primaryEditionKey: 'kjv-en' }
    expect(placeRestoresInView(kjv, { bookId: 'luke', chapterNumber: 986, primaryEditionKey: 'kjv-en' })).toBe(true)
    expect(placeRestoresInView(kjv, { bookId: 'luke', chapterNumber: 986, primaryEditionKey: 'bsb-en' })).toBe(false)
    expect(placeRestoresInView(kjv, { bookId: 'luke', chapterNumber: 985, primaryEditionKey: 'kjv-en' })).toBe(false)
    expect(placeRestoresInView({ ...kjv, primaryEditionKey: undefined }, { bookId: 'luke', chapterNumber: 986, primaryEditionKey: 'bsb-en' })).toBe(true)
    expect(placeRestoresInView(kjv, { bookId: 'luke', chapterNumber: 986 })).toBe(true)
  })

  it('keeps the edition the registry pin was read in when that book offers it', () => {
    const odyssey: LabBookPlace = { ...hebrews3(), bookId: 'odyssey', headerBook: 'The Odyssey', chapterNumber: 2, sequentialChapter: 2, primaryEditionKey: 'modern-en' }
    const selection = remoteResumeSelection(odyssey, { libraryBookId: 'crito', prefs })
    expect(selection).toMatchObject({ bookId: 'odyssey', primaryEditionKey: 'modern-en' })
  })
})

describe('sign-in restore (2026-09-07 Genesis 1 incident)', () => {
  /**
   * A device wiped by sign-out signs back in. The reader has nothing local,
   * paints the Genesis 1 fallback, and the bounded paint wait expires before
   * the account's record answers. Leaving the page must not settle that
   * fallback as the account's place, and the record that comes back must
   * still be the reader's real one.
   */
  it('a fallback painted before the cloud answers never becomes the account place', async () => {
    const cloud = deferred<LabPositionState | null>()
    const api = stubPositionApi(cloud.promise)
    const onRemoteResume = vi.fn()
    const placeRef = { current: { paragraphIndex: 0, wordIndex: 0 } }

    const boot = bootLabReading()
    expect(boot.book.headerBook).toBe('Genesis')
    const view = render(<Harness book={boot.book} placeRef={placeRef} onRemoteResume={onRemoteResume} initialCloudWaitMs={5} />)
    view.rerender(<Harness book={manifestBook(1)} placeRef={placeRef} onRemoteResume={onRemoteResume} initialCloudWaitMs={5} />)
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))

    // The reader leaves the page while the record is still in flight.
    act(() => { harness.notePlace!('hide') })
    await settle()
    expect(readLabPositionLocal(PHONE).lastSettledBookId).not.toBe('genesis')
    expect(api.puts().map(put => (JSON.parse(String(put.init?.body)) as LabPositionState).lastSettledBookId)).not.toContain('genesis')

    await act(async () => { cloud.resolve(settledJeremiahCloud(READER)) })
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'jeremiah', sequentialChapter: 774 })))
    const stored = readLabPositionLocal(PHONE)
    expect(stored.lastSettledBookId).toBe('jeremiah')
    expect(stored.books.jeremiah?.chapterNumber).toBe(38)
  })

  /**
   * The same device read Genesis 1 anonymously between sign-out and sign-in.
   * That pin is newer in wall-clock time than the account's record, but the
   * account's own place still wins: the local record was never this
   * account's.
   */
  it('an anonymous Genesis pin does not outrank the account record on first sign-in', async () => {
    const anonymous: LabPositionState = {
      ...emptyLabPositionState(PHONE),
      books: { genesis: { bookId: 'genesis', headerBook: 'Genesis', chapterNumber: 1, sequentialChapter: 1, paragraphIndex: 0, wordIndex: 0, updatedAt: 900_000, deviceId: PHONE, rev: 1 } },
      lastSettledBookId: 'genesis',
      lastSettledAt: 900_000,
      updatedAt: 900_000,
    }
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(anonymous))
    stubPositionApi(Promise.resolve(settledJeremiahCloud(READER)))
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(1)} placeRef={{ current: { paragraphIndex: 0, wordIndex: 0 } }} onRemoteResume={onRemoteResume} />)

    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'jeremiah', sequentialChapter: 774 })))
    const stored = readLabPositionLocal(PHONE)
    expect(stored.lastSettledBookId).toBe('jeremiah')
    // The anonymous pin is adopted, not thrown away.
    expect(stored.books.genesis?.chapterNumber).toBe(1)
    expect(stored.owner).toBe(READER)
  })

  /**
   * Signing in with a second provider makes a second account. That account
   * must not inherit — or push to its own row — the place the previous
   * account left on this device.
   */
  it('another account record on the device is never adopted or pushed', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ ...settledJeremiahCloud(READER) , deviceId: PHONE }))
    const api = stubPositionApi(Promise.resolve(emptyLabPositionState(OTHER_ACCOUNT)))
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(1)} placeRef={{ current: { paragraphIndex: 0, wordIndex: 0 } }} onRemoteResume={onRemoteResume} ownerId={OTHER_ACCOUNT} />)
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
    await settle()

    act(() => { harness.notePlace!('hide') })
    await settle()

    const stored = readLabPositionLocal(PHONE)
    expect(stored.books.jeremiah).toBeUndefined()
    expect(stored.books.proverbs).toBeUndefined()
    expect(stored.finished.bible ?? []).not.toContain(773)
    expect(onRemoteResume).not.toHaveBeenCalled()
    for (const put of api.puts()) {
      const body = JSON.parse(String(put.init?.body)) as LabPositionState
      expect(body.books.jeremiah).toBeUndefined()
      expect(body.books.proverbs).toBeUndefined()
    }
  })
})

describe('verified return before first paint', () => {
  it('does not expose a stale place when the old paint deadline passes', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const cloud = deferred<LabPositionState | null>()
    stubPositionApi(cloud.promise)
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} initialCloudWaitMs={5} resolveBeforePaint />)
    await act(async () => { await new Promise(r => setTimeout(r, 25)) })
    expect(harness.initialPositionResolved).toBe(false)
    await act(async () => { cloud.resolve(settledHebrewsCloud()) })
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'hebrews', sequentialChapter: 1136 })))
    expect(harness.initialPositionResolved).toBe(true)
  })
  it('validates the cloud destination from its manifest while local chapter text is still loading', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    stubPositionApi(Promise.resolve(settledHebrewsCloud()))
    const load = vi.spyOn(sourceModule, 'loadLabChapterList').mockResolvedValue(MANIFEST)
    const onRemoteResume = vi.fn()
    render(<Harness book={bookFromResumePlace(proverbs17())} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} resolveBeforePaint />)
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ sequentialChapter: 1136 })))
    expect(load).toHaveBeenCalledWith('bible', expect.any(String))
    load.mockRestore()
  })
  it('also resolves a newer place in a different library book, using that book’s manifest', async () => {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(settledProverbsLocal()))
    const odyssey = { ...proverbs17(), bookId: 'odyssey', headerBook: 'The Odyssey', chapterNumber: 2, sequentialChapter: 2, updatedAt: 800000, primaryEditionKey: 'original-en' }
    stubPositionApi(Promise.resolve({ ...settledHebrewsCloud(), books: { odyssey }, lastSettledBookId: 'odyssey', lastSettledAt: 800000 }))
    const load = vi.spyOn(sourceModule, 'loadLabChapterList').mockResolvedValue([{ number: 1, title: 'Book 1' }, { number: 2, title: 'Book 2' }])
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} resolveBeforePaint />)
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'odyssey', sequentialChapter: 2 })))
    expect(load).toHaveBeenCalledWith('odyssey', 'original-en')
    load.mockRestore()
  })
})

describe('returning to a reader after another device reads', () => {
  function returningApi(initial: LabPositionState) {
    let answer: Promise<LabPositionState> = Promise.resolve(initial)
    const gets = vi.fn()
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (!String(input).includes('/api/lab-position')) return { ok: false }
      if (init?.method === 'PUT') return { ok: true }
      gets()
      const body = await answer
      return { ok: true, json: async () => body }
    }))
    return { gets, respond: (next: Promise<LabPositionState>) => { answer = next } }
  }

  it('refreshes on focus and follows a newer intentional backwards move in another Bible book', async () => {
    const original = { ...settledHebrewsCloud(), owner: READER }
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(original))
    const api = returningApi(original)
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(1136)} placeRef={{ current: { paragraphIndex: 1, wordIndex: 4 } }} onRemoteResume={onRemoteResume} />)
    await settle()
    onRemoteResume.mockClear()
    const newer = { ...settledProverbsLocal(), owner: READER, lastSettledAt: 900_000, updatedAt: 900_000,
      books: { proverbs: proverbs17({ updatedAt: 900_000 }) } }
    api.respond(Promise.resolve(newer))
    act(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')) })
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'proverbs', sequentialChapter: 645 })))
    expect(api.gets).toHaveBeenCalledTimes(2)
    expect(readLabPositionLocal().lastSettledBookId).toBe('proverbs')
  })

  it('does not move the page if the reader interacts while the refresh is in flight', async () => {
    const original = { ...settledProverbsLocal(), owner: READER }
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(original))
    const api = returningApi(original)
    const onRemoteResume = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} />)
    await settle()
    onRemoteResume.mockClear()
    const pending = deferred<LabPositionState>()
    api.respond(pending.promise)
    act(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')) })
    act(() => document.dispatchEvent(new Event('pointerdown', { bubbles: true })))
    await act(async () => pending.resolve({ ...settledHebrewsCloud(), owner: READER }))
    await settle()
    expect(onRemoteResume).not.toHaveBeenCalled()
    expect(readLabPositionLocal().lastSettledBookId).toBe('proverbs')
  })

  it('rechecks a return delayed by a reader load without swallowing the newer cloud place', async () => {
    const original = { ...settledProverbsLocal(), owner: READER }
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(original))
    const api = returningApi(original)
    const onRemoteResume = vi.fn()
    const props = { book: manifestBook(645), placeRef: { current: { paragraphIndex: 3, wordIndex: 7 } }, onRemoteResume }
    const view = render(<Harness {...props} />)
    await settle()
    onRemoteResume.mockClear()
    api.respond(Promise.resolve({ ...settledHebrewsCloud(), owner: READER }))
    view.rerender(<Harness {...props} writesSuspended />)
    act(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')) })
    await settle()
    expect(onRemoteResume).not.toHaveBeenCalled()
    expect(readLabPositionLocal().lastSettledBookId).toBe('proverbs')
    view.rerender(<Harness {...props} writesSuspended={false} />)
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'hebrews', sequentialChapter: 1136 })))
    expect(api.gets).toHaveBeenCalledTimes(2)
  })

  it('cancels a deferred return when the reader makes a new deliberate action', async () => {
    const original = { ...settledProverbsLocal(), owner: READER }
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(original))
    const api = returningApi(original)
    const onRemoteResume = vi.fn()
    const props = { book: manifestBook(645), placeRef: { current: { paragraphIndex: 3, wordIndex: 7 } }, onRemoteResume }
    const view = render(<Harness {...props} />)
    await settle()
    onRemoteResume.mockClear()
    api.respond(Promise.resolve({ ...settledHebrewsCloud(), owner: READER }))
    view.rerender(<Harness {...props} writesSuspended />)
    act(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')) })
    act(() => document.dispatchEvent(new Event('pointerdown', { bubbles: true })))
    view.rerender(<Harness {...props} writesSuspended={false} />)
    await settle()
    expect(onRemoteResume).not.toHaveBeenCalled()
    expect(api.gets).toHaveBeenCalledTimes(1)
  })

  it('does not turn hiding a stale page into newly read progress', async () => {
    const original = { ...settledProverbsLocal(), owner: READER }
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(original))
    returningApi(original)
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={vi.fn()} />)
    await settle()
    const before = readLabPositionLocal()
    act(() => harness.notePlace!('hide'))
    expect(readLabPositionLocal().lastSettledAt).toBe(before.lastSettledAt)
    expect(readLabPositionLocal().books.proverbs.updatedAt).toBe(before.books.proverbs.updatedAt)
  })
})

it('library Continue selects the newest Bible pin instead of a stale local chapter or unrelated last book', () => {
  const state = { ...settledHebrewsCloud(), lastSettledBookId: 'crito', books: {
    ...settledHebrewsCloud().books,
    crito: { ...proverbs17({ updatedAt: 500_000 }), bookId: 'crito', sequentialChapter: 1 },
  } }
  expect(resumePlaceForLibrary(state, 'bible')?.bookId).toBe('hebrews')
  expect(resumePlaceForLibrary(state, 'crito')?.bookId).toBe('crito')
})

it('an added (pd-) or own (userbook-) book\'s pin is never a Bible pin', () => {
  const hebrews = settledHebrewsCloud()
  const added = { ...proverbs17({ updatedAt: hebrews.books.hebrews.updatedAt + 60_000 }), bookId: 'pd-gut-the-time-machine', headerBook: 'The Time Machine', sequentialChapter: 2 }
  const own = { ...added, bookId: 'userbook-0123456789abcdef01234567', headerBook: 'My book' }
  const state = { ...hebrews, lastSettledBookId: own.bookId, books: { ...hebrews.books, [added.bookId]: added, [own.bookId]: own } }
  expect(resumePlaceForLibrary(state, 'bible')?.bookId).toBe('hebrews')
  expect(resumePlaceForLibrary({ ...state, books: { [added.bookId]: added, [own.bookId]: own } }, 'bible')).toBeNull()
})

it('library Continue keeps the settled Bible book over a newer short peek, as the library\'s own Continue does', () => {
  const hebrews = settledHebrewsCloud()
  const state = { ...hebrews, lastSettledBookId: 'hebrews', books: {
    ...hebrews.books,
    romans: { ...proverbs17({ updatedAt: hebrews.books.hebrews.updatedAt + 60_000 }), bookId: 'romans', headerBook: 'Romans', chapterNumber: 8, sequentialChapter: 1054 },
  } }
  expect(resumePlaceForLibrary(state, 'bible')?.bookId).toBe('hebrews')
  expect(resumePlaceForLibrary({ ...state, lastSettledBookId: 'crito' }, 'bible')?.bookId).toBe('romans')
})

describe('a stale reader on the same device (12 Nov 2026, two tabs on one iPhone)', () => {
  /** What another tab on this device stored after this reader last wrote: Proverbs 17, further on. */
  function storeFromOtherTab(over: Partial<LabBookPlace> = {}) {
    const record = readLabPositionLocal(PHONE)
    const place = proverbs17({ paragraphIndex: 9, wordIndex: 2, updatedAt: Date.now() + 5_000, rev: 9, ...over })
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({
      ...record, books: { ...record.books, proverbs: place }, lastSettledBookId: 'proverbs', lastSettledAt: place.updatedAt, updatedAt: place.updatedAt,
    }))
    return place
  }

  async function mountCurrent(props: { onRemoteResume?: (place: LabBookPlace) => void; onResolvedPlace?: (place: LabBookPlace) => void } = {}) {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ ...settledProverbsLocal(), owner: READER }))
    const api = stubPositionApi(Promise.resolve(null))
    const placeRef = { current: { paragraphIndex: 3, wordIndex: 7 } }
    render(<Harness book={manifestBook(645)} placeRef={placeRef} onRemoteResume={props.onRemoteResume ?? (() => {})} onResolvedPlace={props.onResolvedPlace} />)
    await settle()
    expect(harness.initialPositionResolved).toBe(true)
    return { api, placeRef }
  }

  it('a page turn from the stale page moves to the newer place and never writes the stale one', async () => {
    const onResolvedPlace = vi.fn()
    const { api, placeRef } = await mountCurrent({ onResolvedPlace })
    const newer = storeFromOtherTab()
    act(() => { harness.notePlace!('page-turn', { paragraphIndex: 4, wordIndex: 0 }) })
    await settle()
    expect(readLabPositionLocal(PHONE).books.proverbs).toMatchObject({ paragraphIndex: 9, wordIndex: 2, updatedAt: newer.updatedAt })
    expect(onResolvedPlace).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 9, wordIndex: 2 }))
    expect(placeRef.current).toEqual({ paragraphIndex: 9, wordIndex: 2 })
    expect(api.puts().some(put => JSON.parse(String(put.init?.body)).books.proverbs?.paragraphIndex === 4)).toBe(false)
  })

  it('reads on from the adopted place: the next turn is written, newer than the place it followed', async () => {
    await mountCurrent()
    const newer = storeFromOtherTab()
    act(() => { harness.notePlace!('page-turn', { paragraphIndex: 4, wordIndex: 0 }) })
    act(() => { harness.notePlace!('page-turn', { paragraphIndex: 10, wordIndex: 0 }) })
    const stored = readLabPositionLocal(PHONE).books.proverbs
    expect(stored).toMatchObject({ paragraphIndex: 10, wordIndex: 0 })
    expect(stored.updatedAt).toBeGreaterThan(newer.updatedAt)
    expect(stored.rev).toBeGreaterThan(newer.rev)
  })

  it('a chosen destination (Contents) is still written by a stale reader', async () => {
    await mountCurrent()
    storeFromOtherTab()
    act(() => { harness.notePlace!('chapter-jump', { sequentialChapter: 646, paragraphIndex: 0, wordIndex: 0 }) })
    expect(readLabPositionLocal(PHONE).books.proverbs).toMatchObject({ sequentialChapter: 646, paragraphIndex: 0 })
  })

  it('coming back to the tab shows the newer place at once, before any tap', async () => {
    const onResolvedPlace = vi.fn()
    await mountCurrent({ onResolvedPlace })
    storeFromOtherTab()
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(onResolvedPlace).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 9, wordIndex: 2 }))
  })

  it('a page restored from the back/forward cache loads the chapter another tab read on into', async () => {
    const onRemoteResume = vi.fn()
    await mountCurrent({ onRemoteResume })
    storeFromOtherTab({ sequentialChapter: 646, chapterNumber: 18, paragraphIndex: 1, wordIndex: 0 })
    act(() => { window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })) })
    expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ sequentialChapter: 646, paragraphIndex: 1 }))
  })

  it('a current reader writes its own page turns and its hide flush as before', async () => {
    const onResolvedPlace = vi.fn()
    const { api } = await mountCurrent({ onResolvedPlace })
    act(() => { harness.notePlace!('page-turn', { paragraphIndex: 5, wordIndex: 0 }) })
    act(() => { harness.notePlace!('hide') })
    await settle()
    expect(onResolvedPlace).not.toHaveBeenCalled()
    expect(readLabPositionLocal(PHONE).books.proverbs).toMatchObject({ paragraphIndex: 5, wordIndex: 0 })
    expect(api.puts().length).toBeGreaterThan(0)
    expect(JSON.parse(String(api.puts().at(-1)!.init?.body)).books.proverbs).toMatchObject({ paragraphIndex: 5, wordIndex: 0 })
  })

  // 30 Dec 2026: the voice reached its chapter's end in a tab that had not been back in front since another tab read
  // on. Moving on is written as a chapter entered, which a stale reader writes as chosen, over the newer place. The
  // reader checks first (followNewerStoredPlace) and the voice stops at the newer place instead.
  it('before the voice moves on by itself: the newer place another tab stored is taken and shown, nothing written over it', async () => {
    const onResolvedPlace = vi.fn()
    const { api } = await mountCurrent({ onResolvedPlace })
    const newer = storeFromOtherTab()
    let took = false
    act(() => { took = harness.followNewerStoredPlace!() })
    await settle()
    expect(took).toBe(true)
    expect(onResolvedPlace).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 9, wordIndex: 2 }))
    expect(readLabPositionLocal(PHONE).books.proverbs).toMatchObject({ sequentialChapter: 645, paragraphIndex: 9, wordIndex: 2, updatedAt: newer.updatedAt })
    expect(api.puts().some(put => JSON.parse(String(put.init?.body)).books.proverbs?.sequentialChapter === 646)).toBe(false)
    // Taken in: asked again, there is nothing newer, and the reader moves on as before.
    act(() => { took = harness.followNewerStoredPlace!() })
    expect(took).toBe(false)
  })

  it('before the voice moves on: a newer place in another chapter loads that chapter', async () => {
    const onRemoteResume = vi.fn()
    await mountCurrent({ onRemoteResume })
    storeFromOtherTab({ sequentialChapter: 646, chapterNumber: 18, paragraphIndex: 1, wordIndex: 0 })
    let took = false
    act(() => { took = harness.followNewerStoredPlace!() })
    expect(took).toBe(true)
    expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ sequentialChapter: 646, paragraphIndex: 1 }))
  })

  it('a newer place in a chapter this book does not list is not shown: the reader moves on as before', async () => {
    const onResolvedPlace = vi.fn(), onRemoteResume = vi.fn()
    await mountCurrent({ onResolvedPlace, onRemoteResume })
    storeFromOtherTab({ sequentialChapter: 99_999, chapterNumber: 99_999 })
    let took = true
    act(() => { took = harness.followNewerStoredPlace!() })
    expect(took).toBe(false)
    expect(onResolvedPlace).not.toHaveBeenCalled()
    expect(onRemoteResume).not.toHaveBeenCalled()
  })

  it('a current reader moves on: nothing newer is stored, so nothing is taken', async () => {
    const onResolvedPlace = vi.fn(), onRemoteResume = vi.fn()
    await mountCurrent({ onResolvedPlace, onRemoteResume })
    let took = true
    act(() => { took = harness.followNewerStoredPlace!() })
    expect(took).toBe(false)
    expect(onResolvedPlace).not.toHaveBeenCalled()
    expect(onRemoteResume).not.toHaveBeenCalled()
  })

  describe('another tab stores a place (the storage event)', () => {
    const setVisibility = (state: DocumentVisibilityState) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
    afterEach(() => { delete (document as unknown as Record<string, unknown>).visibilityState })

    it('a tab out of sight takes it at once', async () => {
      const onResolvedPlace = vi.fn()
      await mountCurrent({ onResolvedPlace })
      storeFromOtherTab()
      setVisibility('hidden')
      act(() => { window.dispatchEvent(new StorageEvent('storage', { key: LAB_POSITION_STORAGE_KEY })) })
      expect(onResolvedPlace).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 9, wordIndex: 2 }))
      // Its own next write is then newer than the place it took, never the page it had shown.
      act(() => { harness.notePlace!('page-turn', { paragraphIndex: 10, wordIndex: 0 }) })
      expect(readLabPositionLocal(PHONE).books.proverbs).toMatchObject({ paragraphIndex: 10, wordIndex: 0 })
    })

    it('a tab in sight is not moved under the reader; it takes the place when it is next used', async () => {
      const onResolvedPlace = vi.fn()
      await mountCurrent({ onResolvedPlace })
      storeFromOtherTab()
      setVisibility('visible')
      act(() => { window.dispatchEvent(new StorageEvent('storage', { key: LAB_POSITION_STORAGE_KEY })) })
      expect(onResolvedPlace).not.toHaveBeenCalled()
      act(() => { window.dispatchEvent(new Event('focus')) })
      expect(onResolvedPlace).toHaveBeenCalledWith(expect.objectContaining({ paragraphIndex: 9, wordIndex: 2 }))
    })

    it('another key changing moves nothing', async () => {
      const onResolvedPlace = vi.fn()
      await mountCurrent({ onResolvedPlace })
      storeFromOtherTab()
      setVisibility('hidden')
      act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'tinct-some-other-key' })) })
      expect(onResolvedPlace).not.toHaveBeenCalled()
    })
  })

  it('another account\'s record on the device is never adopted', async () => {
    const onResolvedPlace = vi.fn()
    await mountCurrent({ onResolvedPlace })
    const record = readLabPositionLocal(PHONE)
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify({ ...record, owner: OTHER_ACCOUNT,
      books: { proverbs: proverbs17({ paragraphIndex: 9, updatedAt: Date.now() + 5_000 }) } }))
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(onResolvedPlace).not.toHaveBeenCalled()
  })
})

// 17 Nov 2026: a reader in chapter 5 on the phone opened chapter 4 on a PC; the phone came back in chapter 4. The
// move stays (the newest place wins, backwards too); the reader is told the place this device had read to, so it can
// offer "Continue from chapter 5" (labFurtherPlace.ts).
describe('another device moved this device back a chapter', () => {
  const proverbs16ByDesk = () => proverbs17({ chapterNumber: 16, sequentialChapter: 644, paragraphIndex: 1, wordIndex: 0, updatedAt: 500_000, deviceId: DESK, rev: 12 })
  const cloudAt = (place: LabBookPlace): LabPositionState => ({
    ...emptyLabPositionState(DESK), owner: READER, books: { [place.bookId]: place },
    lastSettledBookId: place.bookId, lastSettledAt: place.updatedAt, updatedAt: place.updatedAt,
  })
  const ownLocal = (place: LabBookPlace = proverbs17()): LabPositionState => ({ ...settledProverbsLocal(), owner: READER, books: { proverbs: place } })

  async function open(local: LabPositionState, cloud: LabPositionState) {
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(local))
    stubPositionApi(Promise.resolve(cloud))
    const onRemoteResume = vi.fn(), onMovedBack = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} onMovedBack={onMovedBack} />)
    await waitFor(() => expect(harness.initialPositionResolved).toBe(true))
    await settle()
    return { onRemoteResume, onMovedBack }
  }

  it('on opening: follows the earlier chapter and reports the place this device had', async () => {
    const { onRemoteResume, onMovedBack } = await open(ownLocal(), cloudAt(proverbs16ByDesk()))
    expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ bookId: 'proverbs', sequentialChapter: 644 }))
    expect(onMovedBack).toHaveBeenCalledTimes(1)
    expect(onMovedBack).toHaveBeenCalledWith({
      place: expect.objectContaining({ bookId: 'proverbs', sequentialChapter: 645, paragraphIndex: 3, wordIndex: 7, deviceId: PHONE }),
      libraryBookId: 'bible',
      fromChapter: 644,
    })
    // The rule itself is unchanged: the account's place is this device's place now.
    expect(readLabPositionLocal().books.proverbs).toMatchObject({ sequentialChapter: 644, deviceId: DESK })
  })

  it('reports nothing for a move forward', async () => {
    const { onRemoteResume, onMovedBack } = await open(ownLocal(), cloudAt(proverbs17({ chapterNumber: 18, sequentialChapter: 646, updatedAt: 500_000, deviceId: DESK, rev: 12 })))
    expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ sequentialChapter: 646 }))
    expect(onMovedBack).not.toHaveBeenCalled()
  })

  it('reports nothing when the later place was never read on this device', async () => {
    const { onRemoteResume, onMovedBack } = await open(ownLocal(proverbs17({ deviceId: 'tablet-device' })), cloudAt(proverbs16ByDesk()))
    expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ sequentialChapter: 644 }))
    expect(onMovedBack).not.toHaveBeenCalled()
  })

  it('reports nothing when this device holds the newer place and nothing moves', async () => {
    const { onRemoteResume, onMovedBack } = await open(ownLocal(proverbs17({ updatedAt: 900_000, rev: 20 })), cloudAt(proverbs16ByDesk()))
    expect(onRemoteResume).not.toHaveBeenCalled()
    expect(onMovedBack).not.toHaveBeenCalled()
  })

  it('reports nothing from a device record that was not this account\'s', async () => {
    const { onMovedBack } = await open({ ...ownLocal(), owner: OTHER_ACCOUNT }, cloudAt(proverbs16ByDesk()))
    expect(onMovedBack).not.toHaveBeenCalled()
  })

  it('on coming back to an open reader: follows the earlier chapter and reports the place this device had', async () => {
    const original = ownLocal()
    localStorage.setItem(LAB_POSITION_STORAGE_KEY, JSON.stringify(original))
    let answer = original
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (!String(input).includes('/api/lab-position')) return { ok: false }
      if (init?.method === 'PUT') return { ok: true }
      return { ok: true, json: async () => answer }
    }))
    const onRemoteResume = vi.fn(), onMovedBack = vi.fn()
    render(<Harness book={manifestBook(645)} placeRef={{ current: { paragraphIndex: 3, wordIndex: 7 } }} onRemoteResume={onRemoteResume} onMovedBack={onMovedBack} />)
    await settle()
    expect(onMovedBack).not.toHaveBeenCalled()
    answer = cloudAt(proverbs16ByDesk())
    act(() => { window.dispatchEvent(new Event('blur')); window.dispatchEvent(new Event('focus')) })
    await waitFor(() => expect(onRemoteResume).toHaveBeenCalledWith(expect.objectContaining({ sequentialChapter: 644 })))
    expect(onMovedBack).toHaveBeenCalledTimes(1)
    expect(onMovedBack).toHaveBeenCalledWith(expect.objectContaining({ fromChapter: 644, libraryBookId: 'bible', place: expect.objectContaining({ sequentialChapter: 645, deviceId: PHONE }) }))
  })
})
