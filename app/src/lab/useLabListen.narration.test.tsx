// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readNarrationReplay, storeNarrationReplay } from './narrationReplayCache'
import { NARRATION_PREPARE_CEILING_MS, narrationLookAheadWidth, NARRATION_ROUND_WAIT_MS, NARRATION_SYNTHESIS_WIDTH, useLabListen, type LabNarrationOption } from './useLabListen'
import { NarrationEnsureError, type NarrationParagraphResult, type NarrationParagraphState } from './labNarration'
import { chunkNarrationText, narrationTextForParagraph, sha256Hex } from '../narration/narrationCore'

const funnel = vi.hoisted(() => ({ track: vi.fn() }))
vi.mock('../utils/funnel', () => ({ trackFunnel: funnel.track }))

const LONG = 'Now Neptune had gone off to the Ethiopians, who are at the world’s end, and lie in two halves, the one looking West and the other East. '
  + 'He had gone there to accept a hecatomb of sheep and oxen, and was enjoying himself at his festival; but the other gods met in the house of Olympian Jove, and the sire of gods and men spoke first. '
  + 'At that moment he was thinking of Aegisthus, who had been killed by Agamemnon’s son Orestes; so he said to the other gods what follows, and they listened with attention.'

const PARAGRAPHS = [
  'Tell me, O Muse, of that ingenious hero.',
  'So now all who escaped death had got safely home.',
  LONG,
  'Meanwhile the other gods were assembled.',
]

/** A paragraph state with the first `ready` chunks playable, as the Worker would report it. */
async function state(index: number, ready: number, options: { words?: boolean; duration?: number; textHash?: string; failure?: { reason: string } } = {}): Promise<NarrationParagraphState> {
  const text = narrationTextForParagraph(PARAGRAPHS[index])
  const tokens = text.split(' ')
  const layout = chunkNarrationText(PARAGRAPHS[index])
  const perChunk = options.duration ?? 4
  const chunks = layout.map((chunk) => {
    const isReady = chunk.index < ready
    const count = chunk.wordTo - chunk.wordFrom
    return {
      index: chunk.index,
      wordFrom: chunk.wordFrom,
      wordTo: chunk.wordTo,
      ready: isReady,
      ...(isReady ? {
        hash: `hash-${index}-${chunk.index}`,
        url: `/api/audio-file?path=narration%2Ffish%2Fblob%2Fhash-${index}-${chunk.index}.mp3`,
        duration: perChunk,
        words: options.words === false ? null : tokens.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: (i * perChunk) / count, end: ((i + 1) * perChunk) / count })),
        timingsUsable: options.words !== false,
      } : {}),
    }
  })
  const complete = ready >= layout.length
  return {
    paragraph: index,
    status: complete ? 'ready' : ready > 0 ? 'partial' : 'pending',
    textHash: options.textHash ?? await sha256Hex(text),
    chunkCount: layout.length,
    readyChunks: Math.min(ready, layout.length),
    chunks,
    duration: complete ? perChunk * layout.length : undefined,
    words: complete && options.words !== false
      ? tokens.map((word, i) => ({ text: word, start: i * 0.1, end: i * 0.1 + 0.1 }))
      : null,
    timingsUsable: complete && options.words !== false,
    failure: options.failure,
  }
}

interface EnsureCall { fromChunks?: Record<number, number>; indexes: number[]; mode?: string; signal: AbortSignal; resolve: (results: NarrationParagraphResult[]) => void; reject: (error: Error) => void }

function harness(options: { nextChapterRequests?: { current: number }; voice?: string; speed?: number; prepared?: () => NarrationParagraphResult[]; endingCue?: LabNarrationOption['endingCue']; onChapterComplete?: () => boolean } = {}) {
  const pending: Array<{ resolve: () => void; reject: (error: Error) => void }> = []
  const audio = new EventTarget() as HTMLAudioElement
  Object.assign(audio, {
    src: '', currentTime: 0, playbackRate: 1,
    pause: vi.fn(), load: vi.fn(),
    // Like a real element: removing the attribute empties `src`.
    removeAttribute: vi.fn((name: string) => { if (name === 'src') (audio as { src: string }).src = '' }),
    play: vi.fn(() => new Promise<void>((resolve, reject) => pending.push({ resolve, reject }))),
  })
  const calls: EnsureCall[] = []
  const ensure = vi.fn((indexes: number[], signal: AbortSignal, mode?: string, fromChunks?: Record<number, number>) => new Promise<NarrationParagraphResult[]>((resolve, reject) => {
    calls.push({ indexes, mode, fromChunks, signal, resolve, reject })
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  }))
  // Kokoro manifest words for the same paragraphs must never paint over Fish audio.
  const followed = PARAGRAPHS.map((text, index) => ({
    index, text, file: `p${index}.mp3`, duration: 9,
    words: text.split(' ').map((word, i) => ({ text: word, start: i * 0.9, end: i * 0.9 + 0.9 })),
  }))
  const fetchSpy = vi.fn()
  vi.stubGlobal('fetch', fetchSpy)
  const followedCache = new Map<string[], Array<{ index: number; text: string }>>()
  const followedFor = (paragraphs: string[]) => {
    let entry = followedCache.get(paragraphs)
    if (!entry) { entry = paragraphs.map((text, index) => ({ index, text })); followedCache.set(paragraphs, entry) }
    return entry
  }
  type Props = { voice: string; narrationOn: boolean; edition: string; paragraphs?: string[] }
  const hook = renderHook(
    (props: Props) => useLabListen({
      guardPlaybackRequests: true,
      playbackSpeed: options.speed,
      bookId: 'odyssey',
      chapterNumber: 1,
      audioEdition: props.edition,
      paragraphs: props.paragraphs ?? PARAGRAPHS,
      followParagraphs: props.paragraphs ? followedFor(props.paragraphs) : followed,
      createAudio: () => audio,
      onChapterComplete: options.onChapterComplete,
      narration: props.narrationOn ? { voice: props.voice, ensure, nextChapterRequests: options.nextChapterRequests, prepared: options.prepared, endingCue: options.endingCue } : null,
    }),
    { initialProps: { voice: options.voice ?? 'a', narrationOn: true, edition: 'original-en' } as Props },
  )
  const rerenderWith = (paragraphs: string[]) => hook.rerender({ voice: options.voice ?? 'a', narrationOn: true, edition: 'original-en', paragraphs })
  /** Answer the latest call with the given ready counts per requested paragraph. */
  const answer = async (call: EnsureCall, readyByIndex: Record<number, number>, extra: Parameters<typeof state>[2] = {}) => {
    call.resolve(await Promise.all(call.indexes.map(index => state(index, readyByIndex[index] ?? 0, extra))))
  }
  return { ...hook, audio, pending, calls, ensure, fetchSpy, rerenderWith, answer }
}

const last = (h: ReturnType<typeof harness>) => h.calls[h.calls.length - 1]

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('useLabListen narration pilot (sentence groups)', () => {
  it('seeks directly to an uncached sentence group without preparing skipped groups', async () => {
    const h = harness()
    const layout = chunkNarrationText(PARAGRAPHS[2])
    const target = layout[layout.length - 1]
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: target.wordFrom }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    expect(h.calls[0].indexes).toEqual([2])
    expect(h.calls[0].fromChunks).toEqual({ 2: target.index })
    const ready = await state(2, layout.length)
    ready.chunks = ready.chunks.map(chunk => chunk.index === target.index ? chunk : { index: chunk.index, wordFrom: chunk.wordFrom, wordTo: chunk.wordTo, ready: false })
    ready.status = 'partial'; ready.readyChunks = 1; ready.duration = undefined; ready.words = null
    await act(async () => h.calls[0].resolve([ready]))
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.src).toContain('hash-2-' + target.index)
    expect(h.result.current.chapterDuration).toBeGreaterThan(4)
    h.unmount()
  })

  it('remembers an uncached word chosen while paused until explicit resume', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({paragraphIndex:0,wordIndex:0}) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    act(() => h.result.current.pause())
    await act(async () => { await Promise.resolve() })
    act(() => h.result.current.seekToPlace(3, 3))
    expect(h.calls.length).toBe(1)
    act(() => h.result.current.resume())
    await waitFor(() => expect(h.calls.length).toBe(2))
    expect(h.calls[1].indexes).toEqual([3])
    await act(async () => { await h.answer(h.calls[1], {3:1}) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.currentTime).toBe(2)
    h.unmount()
  })

  it('opening a reader schedules no synthesis', async () => {
    const h = harness()
    await act(async () => { await Promise.resolve() })
    expect(h.ensure).not.toHaveBeenCalled()
    h.unmount()
  })

  it('retains the ended media element while the next generated clip arrives and ignores stale media events', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    // The look-ahead asks for three groups side by side: paragraph 1 and the first two of paragraph 2.
    await waitFor(() => expect(h.calls.length).toBe(4))
    Object.assign(h.audio, { ended: true, currentTime: 4 })
    vi.mocked(h.audio.pause).mockClear()
    const previous = h.audio.src
    act(() => h.audio.dispatchEvent(new Event('ended')))
    expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 1 })
    expect(h.audio.src).toBe(previous)
    expect(h.audio.pause).not.toHaveBeenCalled()
    act(() => {
      h.audio.dispatchEvent(new Event('timeupdate'))
      h.audio.dispatchEvent(new Event('ended'))
    })
    expect(h.result.current.currentTime).toBe(0)
    expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 1 })
    // A lock-screen seek must use the pending clip's clock, not the previous
    // element's ended time that we retained to preserve the media session.
    act(() => h.result.current.seek(0))
    await act(async () => { await h.answer(h.calls[1], { 1: 1, 2: 1, 3: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.audio.src).toContain('hash-1-0.mp3')
    expect(h.audio.currentTime).toBe(0)
    expect(h.audio.pause).not.toHaveBeenCalled()
    h.unmount()
  })
  it('prepares the first sentence group before playing it and never touches the Kokoro manifest', async () => {
    const h = harness()
    let started: Promise<boolean> | undefined
    await act(async () => { started = h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    expect(h.calls[0].indexes).toEqual([0])
    expect(h.calls[0].mode).toBe('next')
    expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 0 })
    expect(h.audio.play).not.toHaveBeenCalled()
    expect(h.fetchSpy).not.toHaveBeenCalled()
    expect(h.result.current.followParagraphs.every(paragraph => !paragraph.words)).toBe(true)

    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(await started).toBe(true)
    expect(h.audio.src).toContain('hash-0-0.mp3')
    expect(h.result.current.narration).toEqual({ status: 'idle' })
    expect(h.result.current.clips[0]).toMatchObject({ kind: 'paragraph', index: 0, chunk: { index: 0, count: 1 }, narration: { ready: true } })
    await act(async () => h.pending[0].resolve())
    expect(h.result.current.playing).toBe(true)
    expect(h.result.current.follow).toMatchObject({ kind: 'word', paragraphIndex: 0, wordIndex: 0 })
  })

  it('plays a long paragraph as consecutive sentence-group clips while later groups arrive', async () => {
    const h = harness()
    const layout = chunkNarrationText(LONG)
    expect(layout.length).toBeGreaterThanOrEqual(3)
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 2: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.src).toContain('hash-2-0.mp3')
    const chunkClips = h.result.current.clips.filter(clip => clip.kind === 'paragraph' && clip.index === 2)
    expect(chunkClips.length).toBe(layout.length)
    expect(chunkClips[1]).toMatchObject({ url: undefined, narration: { ready: false } })
    await act(async () => h.pending[0].resolve())

    // The look-ahead asks for the next three groups side by side, in playing order: the
    // ordinary request (paragraphs 2..3 reported, group 2:1 made) and one naming each of the others.
    await waitFor(() => expect(h.calls.length).toBe(4))
    expect(h.calls.slice(1, 3).map(call => [call.indexes, call.fromChunks])).toEqual([[[2, 3], { 2: 1, 3: 0 }], [[2], { 2: 2 }]])
    // The nearer one lands first and is adopted at once, without waiting for the other.
    await act(async () => { await h.answer(h.calls[1], { 2: 2, 3: 0 }) })
    const second = h.result.current.clips.filter(clip => clip.kind === 'paragraph' && clip.index === 2)[1]
    expect(second).toMatchObject({ url: expect.stringContaining('hash-2-1'), chunk: { index: 1, wordFrom: layout[1].wordFrom } })

    // Reaching the end of group 0 flows into group 1 without a new request.
    const callsBefore = h.calls.length
    act(() => h.audio.dispatchEvent(new Event('ended')))
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.audio.src).toContain('hash-2-1.mp3')
    expect(h.result.current.clipIndex).toBe(h.result.current.clips.findIndex(clip => clip.kind === 'paragraph' && clip.index === 2 && clip.chunk?.index === 1))
    expect(h.calls.length).toBeGreaterThanOrEqual(callsBefore)
    await act(async () => h.pending[1].resolve())
    // Follow paint reports paragraph-level word indexes from the chunk's own timings.
    h.audio.currentTime = 0
    act(() => h.audio.dispatchEvent(new Event('timeupdate')))
    expect(h.result.current.follow).toMatchObject({ kind: 'word', paragraphIndex: 2, wordIndex: layout[1].wordFrom })
  })

  it('downloads the next ready groups while one plays, so a boundary does not wait on the network', async () => {
    const h = harness()
    h.fetchSpy.mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) })
    const layout = chunkNarrationText(LONG)
    expect(layout.length).toBeGreaterThanOrEqual(3)
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    // Every group of the paragraph is already made.
    await act(async () => { await h.answer(h.calls[0], { 2: layout.length }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(h.fetchSpy).toHaveBeenCalledTimes(2))
    expect(h.fetchSpy.mock.calls.map(([url, init]) => [url, init?.cache])).toEqual([
      [expect.stringContaining('hash-2-1.mp3'), 'force-cache'],
      [expect.stringContaining('hash-2-2.mp3'), 'force-cache'],
    ])
    // Moving on downloads only what is new, never a clip twice.
    act(() => h.audio.dispatchEvent(new Event('ended')))
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    const urls = h.fetchSpy.mock.calls.map(([url]) => String(url))
    expect(new Set(urls).size).toBe(urls.length)
    expect(urls.every(url => !url.includes('hash-2-0'))).toBe(true)
  })

  it('at 3x prepares the next sentence groups side by side, so loading never becomes the barrier', async () => {
    expect([1, 1.25, 1.5, 2, 2.5, 3].map(narrationLookAheadWidth)).toEqual([1, 1, 2, 2, 3, 3])
    const h = harness({ speed: 3 })
    const layout = chunkNarrationText(LONG)
    expect(layout.length).toBeGreaterThanOrEqual(3)
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: 0 }) })
    // The first group and the two after it are asked for at once, each by name.
    await waitFor(() => expect(h.calls.length).toBe(3))
    expect(h.calls.map(call => [call.indexes, call.fromChunks])).toEqual([[[2], { 2: 0 }], [[2], { 2: 1 }], [[2], { 2: 2 }]])
    // Answers arrive out of order; none takes back what another made playable.
    const only = async (call: EnsureCall, group: number) => {
      const empty = await state(2, 0)
      const full = await state(2, layout.length)
      call.resolve([{ ...empty, status: 'partial', readyChunks: 1, chunks: empty.chunks.map((chunk, i) => i === group ? full.chunks[i] : chunk) }])
    }
    await act(async () => {
      await only(h.calls[2], 2)
      await only(h.calls[1], 1)
      await only(h.calls[0], 0)
    })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.playbackRate).toBe(3)
    expect(h.audio.src).toContain('hash-2-0.mp3')
    const clips = h.result.current.clips.filter(clip => clip.kind === 'paragraph' && clip.index === 2)
    expect(clips[1]).toMatchObject({ url: expect.stringContaining('hash-2-1') })
    expect(clips[2]).toMatchObject({ url: expect.stringContaining('hash-2-2') })
    // Listening on, the look-ahead asks only for what is still missing, never twice for one group.
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(h.calls.length).toBeGreaterThanOrEqual(4))
    const ahead = h.calls.slice(3)
    expect(new Set(ahead.map(call => JSON.stringify(call.fromChunks))).size).toBe(ahead.length)
    expect(ahead.map(call => call.fromChunks)).not.toContainEqual({ 2: 1 })
    expect(ahead.map(call => call.fromChunks)).not.toContainEqual({ 2: 2 })
  })

  it('at normal speed asks for the next three groups at a time, never more (Anders, 20 Oct 2026: one at a time fell behind; 28 Dec 2026: three)', async () => {
    expect(NARRATION_SYNTHESIS_WIDTH).toBe(3)
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: 0 }) })
    // Play itself waits on exactly one group at 1x.
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 2: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(h.calls.length).toBe(4))
    await new Promise(resolve => setTimeout(resolve, 50))
    expect(h.calls.length).toBe(4)
    expect(h.calls.slice(1, 3).map(call => call.fromChunks)).toEqual([{ 2: 1, 3: 0 }, { 2: 2 }])
  })

  it('keeps the chapter clock moving forward across sentence-group boundaries', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 2: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(h.calls.length).toBe(4))
    await act(async () => { await h.answer(h.calls[1], { 2: 2, 3: 0 }) })
    h.audio.currentTime = 3
    act(() => h.audio.dispatchEvent(new Event('timeupdate')))
    const before = h.result.current.chapterTime
    expect(before).toBeGreaterThan(3)
    act(() => h.audio.dispatchEvent(new Event('ended')))
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    h.audio.currentTime = 0
    await act(async () => h.pending[1].resolve())
    h.audio.currentTime = 0.5
    act(() => h.audio.dispatchEvent(new Event('timeupdate')))
    expect(h.result.current.chapterTime).toBeGreaterThan(before)
  })

  it('seeks to a word inside a later, unprepared sentence group after preparing it', async () => {
    const h = harness()
    const layout = chunkNarrationText(LONG)
    const target = layout[1].wordFrom + 2
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: target }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    expect(h.calls[0].indexes).toEqual([2])
    await act(async () => { await h.answer(h.calls[0], { 2: 1 }) })
    // Group 0 is ready but the word lives in group 1: keep preparing.
    await waitFor(() => expect(h.calls.length).toBe(2))
    expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 2 })
    await act(async () => { await h.answer(h.calls[1], { 2: 2 }, { duration: 8 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.src).toContain('hash-2-1.mp3')
    const count = layout[1].wordTo - layout[1].wordFrom
    expect(h.audio.currentTime).toBeCloseTo(2 * 8 / count, 3)
  })

  it('shows a failure with a retry instead of skipping or switching narrators', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { h.calls[0].resolve([{ paragraph: 0, status: 'failed', reason: 'budget_exhausted', textHash: 'x' }]) })
    await waitFor(() => expect(h.result.current.narration.status).toBe('error'))
    expect(h.result.current.narration).toMatchObject({ status: 'error', paragraphIndex: 0, reason: 'budget_exhausted' })
    expect(h.audio.play).not.toHaveBeenCalled()
    expect(h.result.current.playing).toBe(false)
    expect(h.audio.src).toBe('')

    act(() => h.result.current.retryNarration())
    await waitFor(() => expect(h.calls.length).toBe(2))
    expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 0 })
    await act(async () => { await h.answer(h.calls[1], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
  })

  it('reports transport failures from the ensure call as a retryable error', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { h.calls[0].reject(new NarrationEnsureError('Sign in', 'unauthenticated', 401)) })
    await waitFor(() => expect(h.result.current.narration.status).toBe('error'))
    expect(h.result.current.narration).toMatchObject({ reason: 'unauthenticated', message: expect.stringContaining('Sign in') })
  })

  it('polls a pending recording another listener is generating', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      await act(async () => { h.calls[0].resolve([{ ...(await state(0, 0)), retryAfterMs: 500 }]) })
      await act(async () => { await vi.advanceTimersByTimeAsync(600) })
      await waitFor(() => expect(h.calls.length).toBe(2))
      await act(async () => { await h.answer(h.calls[1], { 0: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    } finally {
      vi.useRealTimers()
    }
  })

  it('aborts in-flight preparation and forgets prepared clips when the voice changes', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    const firstSignal = h.calls[0].signal
    await act(async () => { h.rerender({ voice: 'b', narrationOn: true, edition: 'original-en' }) })
    expect(firstSignal.aborted).toBe(true)
    expect(h.result.current.narration).toEqual({ status: 'idle' })
    expect(h.result.current.clips).toEqual([])
    expect(h.result.current.playing).toBe(false)
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(2))
    expect(h.calls[1].indexes).toEqual([0])
    expect(h.audio.play).not.toHaveBeenCalled()
  })

  it('drops prepared recordings when the edition changes and re-prepares for the new text', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => { h.rerender({ voice: 'a', narrationOn: true, edition: 'modern-en' }) })
    expect(h.result.current.clips).toEqual([])
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.filter(call => call.indexes[0] === 0).length).toBe(2))
  })

  it('ignores a ready recording whose text hash no longer matches the paragraph', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { h.calls[0].resolve([await state(0, 1, { textHash: 'stale' })]) })
    await waitFor(() => expect(h.result.current.narration.status).toBe('error'))
    expect(h.audio.play).not.toHaveBeenCalled()
    const placeholder = h.result.current.clips[0]
    expect(placeholder.kind === 'paragraph' && placeholder.url).toBeUndefined()
    expect(placeholder.kind === 'paragraph' && placeholder.narration?.ready).toBe(false)
  })

  it('plays audio without word paint when the recording carries no usable timings', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }, { words: false }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    expect(h.result.current.followParagraphs[0].words).toBeUndefined()
    expect(h.result.current.follow).toEqual({ kind: 'paragraph', paragraphIndex: 0 })
  })

  it('stops with a retry when the prepared audio fails to load', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    act(() => h.audio.dispatchEvent(new Event('playing')))
    act(() => h.audio.dispatchEvent(new Event('error')))
    expect(h.result.current.playing).toBe(false)
    expect(h.result.current.narration).toMatchObject({ status: 'error', reason: 'playback' })
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    act(() => h.result.current.retryNarration())
    expect(h.audio.play).toHaveBeenCalledTimes(2)
  })

  it('reuses prepared recordings after stop and start on the same tuple', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    act(() => h.result.current.stop())
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.calls.filter(call => call.indexes[0] === 0 && call.indexes.length === 1).length).toBe(1)
  })

  it('does not start playback on its own when the reader pauses while preparing', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 0 })
    act(() => h.result.current.pause())
    expect(h.result.current.narration).toEqual({ status: 'idle' })
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await act(async () => { await Promise.resolve() })
    expect(h.audio.play).not.toHaveBeenCalled()
    expect(h.result.current.playing).toBe(false)
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(2))
    await act(async () => { await h.answer(h.calls[1], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
  })

  it('does not loop when a prepared entry no longer matches the paragraph text', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    act(() => h.result.current.stop())
    const changed = [...PARAGRAPHS]
    changed[0] = 'Sing to me, Muse, of the man of twists and turns.'
    await act(async () => { h.rerenderWith(changed) })
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.filter(call => call.indexes[0] === 0 && call.indexes.length === 1).length).toBe(2))
    expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 0 })
    const text = narrationTextForParagraph(changed[0])
    await act(async () => {
      const fresh = await state(0, 1, { words: false })
      last(h).resolve([{ ...fresh, textHash: await sha256Hex(text), chunks: fresh.chunks.map(chunk => ({ ...chunk, url: '/api/audio-file?path=narration%2Ffish%2Fblob%2Fhash-0b.mp3', wordTo: text.split(' ').length })) }])
    })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.audio.src).toContain('hash-0b')
  })

  it('keeps a paused seek into an unprepared paragraph paused', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }, { duration: 4 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    act(() => h.result.current.pause())
    await waitFor(() => expect(h.calls.length).toBe(4)) // look-ahead round: three groups side by side
    act(() => { h.result.current.seek(30) })
    await act(async () => { await Promise.resolve() })
    expect(h.calls.length).toBe(4) // Seeking while paused cannot synthesize.
    expect(h.result.current.narration).toEqual({ status: 'idle' })
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    expect(h.result.current.playing).toBe(false)
    expect(h.result.current.clipIndex).toBe(1)
  })

  it('tapping a word ahead while listening silences the old chunk until the target is ready', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    act(() => h.audio.dispatchEvent(new Event('playing')))
    expect(h.result.current.playing).toBe(true)
    await waitFor(() => expect(h.calls.length).toBe(4)) // look-ahead: paragraph 1 and two groups of paragraph 2, side by side
    const pauses = (h.audio.pause as ReturnType<typeof vi.fn>).mock.calls.length

    act(() => h.result.current.seekToPlace(3, 0))
    // The old chunk stops at once; its clock cannot paint the target's words.
    expect((h.audio.pause as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(pauses)
    expect(h.audio.removeAttribute).toHaveBeenCalledWith('src')
    expect(h.result.current.follow).toEqual({ kind: 'none' })
    await waitFor(() => expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 3 }))
    // An `ended` from the silenced element must not advance past the target.
    h.audio.src = ''
    act(() => h.audio.dispatchEvent(new Event('ended')))
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    // The look-ahead round answers first, then the target's own round.
    await act(async () => {
      await h.answer(h.calls[1], { 1: 1 })
      await h.answer(h.calls[2], { 2: 1 })
      await h.answer(h.calls[3], { 2: 2 })
    })
    await waitFor(() => expect(h.calls.length).toBe(5))
    expect(h.calls[4].indexes).toEqual([3])
    await act(async () => { await h.answer(h.calls[4], { 3: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.audio.src).toContain('hash-3-0.mp3')
    expect(h.result.current.clipIndex).toBe(h.result.current.clips.findIndex(clip => clip.kind === 'paragraph' && clip.index === 3))
  })

  it('resumes through preparation, never by replaying the previous chunk', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(h.calls.length).toBe(4))
    // Paragraph 1 is not ready yet; playback reaches it.
    act(() => h.audio.dispatchEvent(new Event('ended')))
    await waitFor(() => expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 1 }))
    expect(h.result.current.src).toBeTruthy()
    expect(h.result.current.src).not.toContain('hash-0-0')
    act(() => h.result.current.pause())
    expect(h.result.current.narration).toEqual({ status: 'idle' })
    // Play again: the shell sees a src and resumes; the hook prepares the target instead of replaying chunk 0.
    act(() => { h.result.current.resume() })
    await waitFor(() => expect(h.calls.length).toBe(5))
    await waitFor(() => expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 1 }))
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    await act(async () => { await h.answer(h.calls[4], { 1: 1, 2: 0 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.audio.src).toContain('hash-1-0.mp3')
  })

  it('a group that takes a minute holds up none after it, is asked for once, and is played in its place', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
      await act(async () => h.pending[0].resolve())
      await waitFor(() => expect(h.calls.length).toBe(4))
      const asked = () => h.calls.map(call => `${call.indexes[0]}:${call.fromChunks?.[call.indexes[0]] ?? 0}`)
      expect(asked()).toEqual(['0:0', '1:0', '2:0', '2:1'])
      // Paragraph 1 is stuck; the two after it have landed.
      await act(async () => { await h.answer(h.calls[2], { 2: 1 }); await h.answer(h.calls[3], { 2: 2 }) })
      for (let ms = 0; ms < NARRATION_ROUND_WAIT_MS + 500; ms += 500) { h.audio.currentTime += 0.3; await pass(500) }
      expect(asked().slice(4)).toContain('2:2')
      expect(asked().filter(group => group === '1:0')).toHaveLength(1)
      expect(h.calls.filter(call => call.indexes.includes(1))).toHaveLength(1)
      // The voice reaches it: Pause stays, and the wait shows after a second, not before.
      act(() => h.audio.dispatchEvent(new Event('ended')))
      const plays = vi.mocked(h.audio.play).mock.calls.length
      await pass(600)
      expect(h.result.current).toMatchObject({ playing: true, starting: false, waiting: false })
      await pass(600)
      expect(h.result.current).toMatchObject({ playing: true, starting: false, waiting: true })
      await pass(70_000)
      expect(h.result.current).toMatchObject({ playing: true, waiting: true })
      expect(h.audio.play).toHaveBeenCalledTimes(plays)
      expect(asked().filter(group => group === '1:0')).toHaveLength(1)
      await act(async () => { await h.answer(h.calls[1], { 1: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(plays + 1))
      expect(h.audio.src).toContain('hash-1-0.mp3')
      await act(async () => h.pending[plays].resolve())
      expect(h.result.current.waiting).toBe(false)
    } finally { vi.useRealTimers() }
  })

  it('skipping about while three are being made never makes a fourth request, and the place chosen last is next', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
      await act(async () => h.pending[0].resolve())
      await waitFor(() => expect(h.calls.length).toBe(4))
      const asked = () => h.calls.map(call => `${call.indexes[0]}:${call.fromChunks?.[call.indexes[0]] ?? 0}`)
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 3, wordIndex: 0 }) })
      await pass(NARRATION_ROUND_WAIT_MS + 1000)
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 2, wordIndex: chunkNarrationText(LONG)[2].wordFrom + 1 }) })
      await pass(NARRATION_ROUND_WAIT_MS * 2)
      expect(asked().slice(1)).toEqual(['1:0', '2:0', '2:1'])
      await act(async () => { await h.answer(h.calls[1], { 1: 1 }) })
      await waitFor(() => expect(h.calls).toHaveLength(5))
      expect(asked()[4]).toBe('2:2')
    } finally { vi.useRealTimers() }
  })

  it.each([['a sentence', 500], ['a sentence', 6000], ['the next chapter', 500], ['the next chapter', 8000]] as const)('a jump takes the request %s frees after %i ms, and the last of two jumps wins', async (freed, after) => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const nextChapterRequests = { current: freed === 'the next chapter' ? 1 : 0 }
      const h = harness({ nextChapterRequests })
      const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
      await act(async () => h.pending[0].resolve())
      await waitFor(() => expect(h.calls.length + nextChapterRequests.current).toBe(4))
      const before = h.calls.length
      act(() => { h.result.current.seekToPlace(3, 0) })
      await pass(100)
      act(() => { h.result.current.seekToPlace(2, chunkNarrationText(LONG)[2].wordFrom + 1) })
      await pass(after)
      expect(h.calls).toHaveLength(before)
      expect(h.result.current.placesWaiting()).toBe(1)
      if (freed === 'a sentence') await act(async () => { await h.answer(h.calls[1], { 1: 1 }) })
      else nextChapterRequests.current = 0
      await pass(600)
      expect(h.calls.slice(before).map(call => [call.indexes[0], call.fromChunks?.[call.indexes[0]]])).toEqual([[2, 2]])
      expect(h.result.current.placesWaiting()).toBe(0)
    } finally { vi.useRealTimers() }
  })

  it('a pause lets go of a group still being made: Play asks for it again at once', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    act(() => h.result.current.pause())
    expect(h.calls[0].signal.aborted).toBe(true)
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(2))
    await act(async () => { await h.answer(h.calls[1], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
  })

  it('treats a rate limit as a short wait, not a failure', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      await act(async () => { h.calls[0].reject(new NarrationEnsureError('Too many', 'rate_limited', 429)) })
      await act(async () => { await vi.advanceTimersByTimeAsync(3100) })
      await waitFor(() => expect(h.calls.length).toBe(2))
      expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 0, waiting: true })
      await act(async () => { await h.answer(h.calls[1], { 0: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    } finally {
      vi.useRealTimers()
    }
  })

  it('leaves the Kokoro path untouched when narration is off', async () => {
    const h = harness()
    await act(async () => { h.rerender({ voice: 'a', narrationOn: false, edition: 'original-en' }) })
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.ensure).not.toHaveBeenCalled()
    expect(h.audio.src).toContain('odyssey%2Foriginal-en%2Fch1%2Fp0.mp3')
    expect(h.result.current.followParagraphs[0].words?.[1].start).toBe(0.9)
  })
})


describe('cancellable inline playback loading', () => {
  it('is cancellable immediately, delays the spinner, and never starts a late prepared recording', async () => {
    const h = harness()
    act(() => { void h.result.current.start() })
    expect(h.result.current.pending).toBe(true)
    expect(h.result.current.loading).toBe(false)
    await waitFor(() => expect(h.calls).toHaveLength(1))
    await waitFor(() => expect(h.result.current.loading).toBe(true))
    await act(async () => { await h.result.current.start(); h.result.current.resume() })
    expect(h.calls).toHaveLength(1)
    const request = h.calls[0]
    act(() => h.result.current.pause())
    expect(request.signal.aborted).toBe(true)
    expect(h.result.current.pending).toBe(false)
    expect(h.result.current.loading).toBe(false)
    await act(async () => { await h.answer(request, { 0: 1 }) })
    expect(h.audio.play).not.toHaveBeenCalled()
    expect(h.calls).toHaveLength(1)
  })

  it('keeps loading after preparation until native playback, and cancels a late native start', async () => {
    const h = harness()
    await act(async () => { void h.result.current.start() })
    await waitFor(() => expect(h.calls).toHaveLength(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledOnce())
    expect(h.result.current.narration.status).toBe('idle')
    expect(h.result.current.pending).toBe(true)
    await waitFor(() => expect(h.result.current.loading).toBe(true))
    act(() => h.result.current.pause())
    const pauses = vi.mocked(h.audio.pause).mock.calls.length
    await act(async () => { h.audio.dispatchEvent(new Event('playing')); h.pending[0].resolve() })
    expect(h.audio.pause).toHaveBeenCalledTimes(pauses + 1)
    expect(h.result.current.playing).toBe(false)
    expect(h.result.current.loading).toBe(false)
  })

  it('clears loading on native success and resumes cached audio without spinner flicker', async () => {
    const h = harness()
    await act(async () => { void h.result.current.start() })
    await waitFor(() => expect(h.calls).toHaveLength(1))
    await act(async () => { await h.answer(h.calls[0], { 0: 1 }) })
    await waitFor(() => expect(h.pending).toHaveLength(1))
    await act(async () => { h.audio.dispatchEvent(new Event('playing')); h.pending[0].resolve() })
    expect(h.result.current.pending).toBe(false)
    act(() => h.result.current.pause())
    await act(async () => { h.result.current.resume(); h.pending[1].resolve() })
    expect(h.result.current.playing).toBe(true)
    expect(h.result.current.pending).toBe(false)
    expect(h.result.current.loading).toBe(false)
  })

  it('shows a retryable failure instead of endless loading, then retries the same place', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 1 }) })
    await waitFor(() => expect(h.calls).toHaveLength(1))
    await act(async () => h.calls[0].reject(new NarrationEnsureError('HTTP 500', 'http', 500)))
    expect(h.result.current.pending).toBe(false)
    expect(h.result.current.loading).toBe(false)
    expect(h.result.current.narration.status).toBe('error')
    act(() => h.result.current.retryNarration())
    expect(h.result.current.pending).toBe(true)
    await waitFor(() => expect(h.calls).toHaveLength(2))
    expect(h.calls[1].indexes).toEqual([1])
    await act(async () => { await h.answer(h.calls[1], { 1: 1 }) })
    await waitFor(() => expect(h.pending).toHaveLength(1))
    await act(async () => h.pending[0].resolve())
    expect(h.result.current.narration.status).toBe('idle')
    expect(h.result.current.pending).toBe(false)
  })

  it('clears pending loading when the voice or edition changes', async () => {
    const h = harness()
    await act(async () => { void h.result.current.start() })
    await waitFor(() => expect(h.calls).toHaveLength(1))
    h.rerender({ voice: 'm', narrationOn: true, edition: 'original-en' })
    expect(h.calls[0].signal.aborted).toBe(true)
    expect(h.result.current.pending).toBe(false)
    expect(h.result.current.loading).toBe(false)
    expect(h.audio.play).not.toHaveBeenCalled()
  })
})

it('ends a stalled start with a retryable timeout and aborts its preparation', async () => {
  const h = harness()
  vi.useFakeTimers()
  try {
    await act(async () => { await h.result.current.start() })
    expect(h.calls).toHaveLength(1)
    await act(async () => { await vi.advanceTimersByTimeAsync(45_000) })
    expect(h.calls[0].signal.aborted).toBe(true)
    expect(h.result.current.pending).toBe(false)
    expect(h.result.current.loading).toBe(false)
    expect(h.result.current.narration).toMatchObject({ status: 'error', reason: 'timeout' })
    expect(h.audio.play).not.toHaveBeenCalled()
  } finally { vi.useRealTimers() }
})

describe('prepared next-chapter handoff', () => {
 it('starts the warmed opening without another blocking ensure request', async () => {
  const prepared=await state(0,1)
  const h=harness({prepared:()=>[prepared]})
  await act(async()=>{void h.result.current.startAtPlace({paragraphIndex:0,wordIndex:0})})
  await waitFor(()=>expect(h.audio.play).toHaveBeenCalledTimes(1))
  // Requests for later paragraphs may refill the buffer in the background;
  // the opening itself starts before any of those unresolved calls finish.
  expect(h.calls.every(call => !call.indexes.includes(0))).toBe(true)
  expect(h.audio.src).toContain('hash-0-0')
  h.unmount()
 })
 it('rejects warmed audio for different text and prepares the current words', async () => {
  const prepared=await state(0,1,{textHash:'obsolete'})
  const h=harness({prepared:()=>[prepared]})
  await act(async()=>{void h.result.current.startAtPlace({paragraphIndex:0,wordIndex:0})})
  await waitFor(()=>expect(h.calls).toHaveLength(1))
  expect(h.audio.play).not.toHaveBeenCalled()
  h.unmount()
 })
})

describe('replay after reopening a reader', () => {
  it('starts persisted exact-text audio without a blocking preparation request', async () => {
    const values = new Map<string,string>()
    const device = { getItem: (key:string) => values.get(key) ?? null, setItem: (key:string,value:string) => { values.set(key,value) } }
    const scope = { bookId:'odyssey', editionKey:'original-en', chapter:1, identity:'b'.repeat(64) }
    const recorded = await state(0,1)
    recorded.chunks = recorded.chunks.map(chunk => ({ ...chunk, hash:'a'.repeat(64), url:'/api/audio-file?path='+encodeURIComponent('narration/grok/blob/'+'a'.repeat(64)+'.mp3') }))
    storeNarrationReplay(scope,[recorded],device)
    const h = harness({ prepared: () => readNarrationReplay(scope,device) })
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex:0, wordIndex:0 }) })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.calls.every(call => !call.indexes.includes(0))).toBe(true)
    expect(h.audio.src).toContain('a'.repeat(64))
    h.unmount()
    const changed = harness({ prepared: () => readNarrationReplay(scope,device) })
    const paragraphs = [...PARAGRAPHS]; paragraphs[0] = 'A different accepted text must use a different recording.'
    await act(async () => { changed.rerenderWith(paragraphs) })
    await act(async () => { void changed.result.current.startAtPlace({ paragraphIndex:0, wordIndex:0 }) })
    await waitFor(() => expect(changed.calls).toHaveLength(1))
    expect(changed.audio.play).not.toHaveBeenCalled()
    changed.unmount()
  })
})

describe('spoken navigation stays outside reader text', () => {
  const text = 'You have completed Ezra. Next book: Nehemiah.'
  async function cueState(): Promise<NarrationParagraphState> {
    const tokens = narrationTextForParagraph(text).split(' ')
    return { paragraph: 0, status: 'ready', textHash: await sha256Hex(tokens.join(' ')),
      chunkCount: 1, readyChunks: 1, chunks: [{ index: 0, wordFrom: 0, wordTo: tokens.length,
        ready: true, url: '/api/audio-file?path=cue.mp3', duration: 4 }], duration: 4 }
  }
  it('uses the same player after the final source words, paints no cue words and advances once', async () => {
    const prepared = await Promise.all(PARAGRAPHS.map((_, i) => state(i, 99)))
    const cue = await cueState(), ensureCue = vi.fn(async () => [cue]), onChapterComplete = vi.fn(() => true)
    const h = harness({ prepared: () => prepared, endingCue: { text, ensure: ensureCue }, onChapterComplete })
    expect(ensureCue).not.toHaveBeenCalled()
    await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 3, wordIndex: 0 }) })
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(ensureCue).toHaveBeenCalledOnce())
    expect(h.result.current.followParagraphs.map(p => p.text)).toEqual(PARAGRAPHS)
    expect(h.audio.src).toContain('hash-3-0')
    expect(onChapterComplete).not.toHaveBeenCalled()
    await act(async () => { h.audio.currentTime = 4; h.audio.dispatchEvent(new Event('ended')) })
    expect(h.audio.src).toContain('cue.mp3')
    await act(async () => h.pending[1].resolve())
    expect(h.result.current.follow).toEqual({ kind: 'none' })
    act(() => h.result.current.pause())
    expect(h.audio.autoplay).toBe(false)
    act(() => h.result.current.resume())
    await act(async () => h.pending[2].resolve())
    expect(h.audio.src).toContain('cue.mp3')
    await act(async () => { h.audio.currentTime = 4; h.audio.dispatchEvent(new Event('ended')); h.audio.dispatchEvent(new Event('ended')) })
    expect(onChapterComplete).toHaveBeenCalledOnce()
    h.unmount()
  })
  it('a paused pending cue never starts late or advances the reader', async () => {
    const prepared = await Promise.all(PARAGRAPHS.map((_, i) => state(i, 99)))
    let resolveCue!: (value: NarrationParagraphResult[]) => void
    const ensureCue = vi.fn(() => new Promise<NarrationParagraphResult[]>(resolve => { resolveCue = resolve }))
    const onChapterComplete = vi.fn(() => true)
    const h = harness({ prepared: () => prepared, endingCue: { text, ensure: ensureCue }, onChapterComplete })
    await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 3, wordIndex: 0 }) })
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(ensureCue).toHaveBeenCalledOnce())
    await act(async () => { h.audio.currentTime = 4; h.audio.dispatchEvent(new Event('ended')) })
    act(() => h.result.current.pause())
    await act(async () => resolveCue([await cueState()]))
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    expect(h.result.current.playing).toBe(false)
    expect(onChapterComplete).not.toHaveBeenCalled()
    expect(h.result.current.followParagraphs).toHaveLength(PARAGRAPHS.length)
    h.unmount()
  })
  it('changing voice discards a pending cue before it can play', async () => {
    const prepared = await Promise.all(PARAGRAPHS.map((_, i) => state(i, 99)))
    let resolveCue!: (value: NarrationParagraphResult[]) => void
    const ensureCue = vi.fn(() => new Promise<NarrationParagraphResult[]>(resolve => { resolveCue = resolve }))
    const h = harness({ prepared: () => prepared, endingCue: { text, ensure: ensureCue } })
    await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 3, wordIndex: 0 }) })
    await act(async () => h.pending[0].resolve())
    await waitFor(() => expect(ensureCue).toHaveBeenCalledOnce())
    h.rerender({ voice: 'b', narrationOn: true, edition: 'original-en' })
    await act(async () => resolveCue([await cueState()]))
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    expect(h.result.current.playing).toBe(false)
    expect(h.result.current.clips).toHaveLength(0)
    h.unmount()
  })
})

describe('cold chapter: narration still being made', () => {
  /** Answer every call so far that is still open with "nothing ready yet, ask again in 1 s". */
  const answerPending = async (h: ReturnType<typeof harness>, from: number) => {
    for (const call of h.calls.slice(from)) call.resolve([{ ...(await state(0, 0)), retryAfterMs: 1000 }])
    return h.calls.length
  }

  it('keeps waiting with back-off past the old three polls and starts once the first group lands', async () => {
    funnel.track.mockClear()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      let answered = 0
      // ~20 s of "pending": six answers, well beyond the previous three-poll limit.
      for (let poll = 0; poll < 6; poll += 1) {
        await act(async () => { answered = await answerPending(h, answered) })
        await act(async () => { await vi.advanceTimersByTimeAsync(5_100) })
        await waitFor(() => expect(h.calls.length).toBe(answered + 1))
        expect(h.result.current.narration).toEqual({ status: 'loading', paragraphIndex: 0, waiting: true })
      }
      await act(async () => { await h.answer(last(h), { 0: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
      expect(h.result.current.narration).toEqual({ status: 'idle' })
      expect(funnel.track).not.toHaveBeenCalledWith('audio_failed', expect.anything())
      const slow = funnel.track.mock.calls.find(call => call[0] === 'audio_slow_start')
      expect(slow?.[1]).toEqual({ seconds: expect.any(Number), outcome: 'started' })
      expect(slow![1].seconds).toBeGreaterThanOrEqual(15)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps waiting through repeated rate limits', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      for (let poll = 0; poll < 5; poll += 1) {
        await waitFor(() => expect(h.calls.length).toBe(poll + 1))
        await act(async () => { h.calls[poll].reject(new NarrationEnsureError('Too many', 'rate_limited', 429)) })
        await act(async () => { await vi.advanceTimersByTimeAsync(5_100) })
      }
      await waitFor(() => expect(h.calls.length).toBe(6))
      expect(h.result.current.narration.status).toBe('loading')
      await act(async () => { await h.answer(h.calls[5], { 0: 1 }) })
      await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    } finally {
      vi.useRealTimers()
    }
  })

  it('gives up with a retryable error only after the ceiling', async () => {
    funnel.track.mockClear()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      const started = Date.now()
      let answered = 0
      while (h.result.current.narration.status === 'loading' && Date.now() - started < 120_000) {
        await act(async () => { answered = await answerPending(h, answered) })
        await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
      }
      const waited = Date.now() - started
      expect(h.result.current.narration).toMatchObject({ status: 'error', reason: 'pending' })
      expect(waited).toBeGreaterThanOrEqual(NARRATION_PREPARE_CEILING_MS - 6_000)
      expect(waited).toBeLessThanOrEqual(NARRATION_PREPARE_CEILING_MS + 2_000)
      expect(h.result.current.pending).toBe(false)
      expect(h.audio.play).not.toHaveBeenCalled()
      expect(funnel.track).toHaveBeenCalledWith('audio_failed', expect.objectContaining({ reason: 'pending' }))
      expect(funnel.track).toHaveBeenCalledWith('audio_slow_start', { seconds: expect.any(Number), outcome: 'failed' })
      // Retry asks again.
      const before = h.calls.length
      act(() => h.result.current.retryNarration())
      await waitFor(() => expect(h.calls.length).toBe(before + 1))
    } finally {
      vi.useRealTimers()
    }
  })

  it('cancel while preparing stops polling and never starts late', async () => {
    funnel.track.mockClear()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const h = harness()
      await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
      await waitFor(() => expect(h.calls.length).toBe(1))
      await act(async () => { await answerPending(h, 0) })
      await waitFor(() => expect(h.result.current.narration).toMatchObject({ status: 'loading', waiting: true }))
      act(() => h.result.current.pause())
      expect(h.result.current.narration).toEqual({ status: 'idle' })
      expect(h.result.current.pending).toBe(false)
      await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
      expect(h.calls.length).toBe(1)
      expect(h.audio.play).not.toHaveBeenCalled()
      expect(funnel.track).not.toHaveBeenCalledWith('audio_failed', expect.anything())
    } finally {
      vi.useRealTimers()
    }
  })
})
