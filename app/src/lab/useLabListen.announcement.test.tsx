// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHAPTER_ANNOUNCEMENT_GRACE_MS, CHAPTER_ANNOUNCEMENT_PAUSE_MS, openingCueOutcome, useLabListen } from './useLabListen'
import { NarrationEnsureError, type NarrationParagraphResult, type NarrationParagraphState } from './labNarration'
import { chunkNarrationText, narrationTextForParagraph, sha256Hex } from '../narration/narrationCore'
import { clipUrlOfSource } from './narrationClipBuffer'

/** The recording a source plays: its link, also when it plays from a downloaded copy. */
const heard = (src: string) => clipUrlOfSource(src) ?? src

vi.mock('../utils/funnel', () => ({ trackFunnel: vi.fn() }))

const PARAGRAPHS = [
  'Call me Ishmael.',
  'Some years ago, never mind how long precisely, I thought I would sail about a little.',
  'It is a way I have of driving off the spleen.',
]
const CUE_URL = '/api/audio-file?path=narration%2Fgrok%2Fblob%2Fannouncement.mp3'

async function state(index: number, ready: number): Promise<NarrationParagraphState> {
  const text = narrationTextForParagraph(PARAGRAPHS[index])
  const tokens = text.split(' ')
  const layout = chunkNarrationText(PARAGRAPHS[index])
  const chunks = layout.map(chunk => ({
    index: chunk.index, wordFrom: chunk.wordFrom, wordTo: chunk.wordTo, ready: chunk.index < ready,
    ...(chunk.index < ready ? {
      hash: `hash-${index}-${chunk.index}`, url: `/api/audio-file?path=narration%2Fgrok%2Fblob%2Fhash-${index}-${chunk.index}.mp3`, duration: 4,
      words: tokens.slice(chunk.wordFrom, chunk.wordTo).map((word, i) => ({ text: word, start: i * 0.2, end: i * 0.2 + 0.2 })), timingsUsable: true,
    } : {}),
  }))
  return {
    paragraph: index, status: ready >= layout.length ? 'ready' : ready > 0 ? 'partial' : 'pending',
    textHash: await sha256Hex(text), chunkCount: layout.length, readyChunks: Math.min(ready, layout.length), chunks,
    duration: ready >= layout.length ? 4 * layout.length : undefined, words: null, timingsUsable: false,
  }
}

/** The Worker's answer for an announcement: one recording. */
const cueReady = (): NarrationParagraphResult[] => [{
  paragraph: 0, status: 'ready', textHash: 'cue', chunkCount: 1, readyChunks: 1, duration: 1.4, words: null, timingsUsable: true,
  chunks: [{ index: 0, wordFrom: 0, wordTo: 3, ready: true, hash: 'cue', url: CUE_URL, duration: 1.4, words: [], timingsUsable: true }],
}]

interface Deferred<T> { promise: Promise<T>; resolve: (value: T) => void; reject: (error: Error) => void }
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function harness(options: { prepared?: NarrationParagraphResult[] | null } = {}) {
  const pending: Array<{ resolve: () => void }> = []
  const audio = new EventTarget() as HTMLAudioElement
  Object.assign(audio, {
    src: '', currentTime: 0, playbackRate: 1, pause: vi.fn(), load: vi.fn(),
    removeAttribute: vi.fn((name: string) => { if (name === 'src') (audio as { src: string }).src = '' }),
    play: vi.fn(() => new Promise<void>(resolve => pending.push({ resolve }))),
  })
  const calls: Array<{ indexes: number[]; resolve: (results: NarrationParagraphResult[]) => void }> = []
  const ensure = vi.fn((indexes: number[], signal: AbortSignal) => new Promise<NarrationParagraphResult[]>((resolve, reject) => {
    calls.push({ indexes, resolve })
    signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  }))
  const cue = deferred<NarrationParagraphResult[]>()
  const cueEnsure = vi.fn(() => cue.promise)
  const kept: NarrationParagraphResult[][] = []
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(0) })))
  const followed = PARAGRAPHS.map((text, index) => ({ index, text }))
  const narration = {
    voice: 'f', ensure,
    openingCue: { ensure: cueEnsure, prepared: () => options.prepared ?? null, onResult: (results: NarrationParagraphResult[]) => { kept.push(results) } },
  }
  const hook = renderHook(() => useLabListen({
    guardPlaybackRequests: true, bookId: 'moby-dick', chapterNumber: 1, audioEdition: 'original-en',
    paragraphs: PARAGRAPHS, followParagraphs: followed, createAudio: () => audio, narration,
  }))
  const answer = async (index: number) => {
    const call = calls.find(item => item.indexes[0] === index)!
    await act(async () => call.resolve(await Promise.all(call.indexes.map(i => state(i, 1)))))
  }
  /** The element reached the end of what it plays. */
  const end = () => act(() => {
    Object.assign(audio, { ended: true, currentTime: 1.4 })
    audio.dispatchEvent(new Event('ended'))
    Object.assign(audio, { ended: false })
  })
  return { ...hook, audio, pending, calls, ensure, cue, cueEnsure, kept, answer, end }
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('chapter announcement', () => {
  it('reads what an answer says of it', () => {
    expect(openingCueOutcome(cueReady())).toEqual({ status: 'ready', url: CUE_URL, duration: 1.4 })
    expect(openingCueOutcome([])).toEqual({ status: 'none' })
    expect(openingCueOutcome([{ paragraph: 0, status: 'failed', reason: 'budget_exhausted' }])).toEqual({ status: 'none' })
  })

  it('plays first at the chapter’s first word, asked for beside the first sentence, unhighlighted and outside the chapter’s length', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    // Asked for together with the first sentence.
    expect(h.cueEnsure).toHaveBeenCalledTimes(1)
    await act(async () => h.cue.resolve(cueReady()))
    await h.answer(0)
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.src).toContain('announcement.mp3')
    expect(h.result.current.clips[0]).toMatchObject({ kind: 'title', announcement: true })
    await act(async () => h.pending[0].resolve())
    act(() => { h.audio.currentTime = 0.5; h.audio.dispatchEvent(new Event('timeupdate')) })
    expect(h.result.current.follow).toEqual({ kind: 'none' })
    expect(h.result.current.chapterTime).toBe(0)
    const withCue = h.result.current.chapterDuration
    expect(withCue).toBeGreaterThan(0)
    expect(h.kept).toEqual([cueReady()])
    // Its end: a short rest, then the chapter's first sentence.
    vi.useFakeTimers()
    h.end()
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    await act(async () => { vi.advanceTimersByTime(CHAPTER_ANNOUNCEMENT_PAUSE_MS - 50) })
    expect(h.audio.play).toHaveBeenCalledTimes(1)
    await act(async () => { vi.advanceTimersByTime(100) })
    vi.useRealTimers()
    expect(h.audio.play).toHaveBeenCalledTimes(2)
    expect(h.audio.src).toContain('hash-0-0.mp3')
    await act(async () => h.pending[1].resolve())
    act(() => { h.audio.currentTime = 0; h.audio.dispatchEvent(new Event('timeupdate')) })
    expect(h.result.current.follow).toMatchObject({ kind: 'word', paragraphIndex: 0, wordIndex: 0 })
    expect(h.result.current.chapterDuration).toBe(withCue)
  })

  it('is never asked for or played mid-chapter', async () => {
    const h = harness({ prepared: cueReady() })
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 1, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await h.answer(1)
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.src).toContain('hash-1-0.mp3')
    expect(h.cueEnsure).not.toHaveBeenCalled()
  })

  it('a step back, a seek or a pause and Play never says it again', async () => {
    const h = harness({ prepared: cueReady() })
    await act(async () => { void h.result.current.start({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await h.answer(0)
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    // Made already (with the chapter's first sentences): played without asking.
    expect(h.cueEnsure).not.toHaveBeenCalled()
    expect(h.audio.src).toContain('announcement.mp3')
    await act(async () => h.pending[0].resolve())
    // Paused during the announcement: Play goes on from the first sentence.
    act(() => h.result.current.pause())
    act(() => { h.result.current.resume() })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.audio.src).toContain('hash-0-0.mp3')
    await act(async () => h.pending[1].resolve())
    // Back to the chapter's first word by seeking: the sentence, not the announcement.
    act(() => h.result.current.seekToPlace(0, 0))
    expect(h.audio.src).toContain('hash-0-0.mp3')
    act(() => h.result.current.seek(-30))
    expect(h.audio.src).toContain('hash-0-0.mp3')
    act(() => h.result.current.seekChapter(0))
    expect(h.audio.src).toContain('hash-0-0.mp3')
  })

  it('a failed announcement never stops the book: the first sentence plays', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await act(async () => h.cue.reject(new NarrationEnsureError('HTTP 500', 'http', 500)))
    await h.answer(0)
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.src).toContain('hash-0-0.mp3')
    expect(h.result.current.narration).toEqual({ status: 'idle' })
  })

  it('one not there in time is not waited for beyond a short grace', async () => {
    const h = harness()
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await h.answer(0)
    expect(h.audio.play).not.toHaveBeenCalled()
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1), { timeout: CHAPTER_ANNOUNCEMENT_GRACE_MS + 1000 })
    expect(h.audio.src).toContain('hash-0-0.mp3')
    // It lands later: the sentence already playing goes on.
    await act(async () => h.cue.resolve(cueReady()))
    expect(h.audio.src).toContain('hash-0-0.mp3')
    expect(h.result.current.clips[h.result.current.clipIndex]).toMatchObject({ kind: 'paragraph', index: 0 })
  })

  it('a recording that will not load is left out and the first sentence plays', async () => {
    const h = harness({ prepared: cueReady() })
    await act(async () => { void h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.calls.length).toBe(1))
    await h.answer(0)
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(1))
    expect(h.audio.src).toContain('announcement.mp3')
    act(() => {
      Object.assign(h.audio, { error: { code: 2 } })
      h.audio.dispatchEvent(new Event('error'))
      Object.assign(h.audio, { error: null })
    })
    await waitFor(() => expect(h.audio.play).toHaveBeenCalledTimes(2))
    expect(h.audio.src).toContain('hash-0-0.mp3')
    expect(h.result.current.clips.some(clip => clip.kind === 'title')).toBe(false)
    expect(h.result.current.narration).toEqual({ status: 'idle' })
  })
})

class FakeAudio extends EventTarget {
  private source = ''
  currentTime = 0
  duration = 2
  ended = false
  paused = true
  playbackRate = 1
  autoplay = false
  muted = false
  loop = false
  preload = ''
  error: { code: number } | null = null
  playLog: string[] = []
  get src() { return this.source }
  set src(value: string) { this.source = value; this.paused = true; this.ended = false; this.currentTime = 0; this.error = null }
  play = vi.fn(() => {
    this.playLog.push(this.source)
    this.paused = false
    this.ended = false
    queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
    return Promise.resolve()
  })
  pause = vi.fn(() => { if (!this.paused) { this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) } })
  load = vi.fn()
  setAttribute = vi.fn()
  removeAttribute = vi.fn((name: string) => { if (name === 'src') this.src = '' })
  finish() {
    this.currentTime = this.duration
    this.ended = true
    this.paused = true
    this.dispatchEvent(new Event('pause'))
    this.dispatchEvent(new Event('ended'))
  }
}

describe('chapter announcement when the voice goes on into the next chapter', () => {
  it('plays the next chapter’s announcement, rests, then its first sentence, on the same element, and never says it twice', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new Uint8Array(64).buffer })))
    const audio = new FakeAudio()
    const one = [await state(0, 1)].map(result => ({ ...result, chunks: result.chunks.map(chunk => ({ ...chunk, url: '/c1-p0' })) }))
    const two = await Promise.all([0, 1, 2].map(index => state(index, 1)))
    // Chapter 1 is known to have nothing to say; chapter 2's announcement was made with its first sentences.
    const cues = new Map<number, NarrationParagraphResult[]>([[1, []], [2, cueReady()]])
    const cueEnsure = vi.fn(async () => [] as NarrationParagraphResult[])
    let chapter = 1
    const texts = { 1: [PARAGRAPHS[0]], 2: PARAGRAPHS } as Record<number, string[]>
    const follows = { 1: texts[1].map((text, index) => ({ index, text })), 2: texts[2].map((text, index) => ({ index, text })) } as Record<number, Array<{ index: number; text: string }>>
    const props = () => ({
      guardPlaybackRequests: true, bookId: 'moby-dick', chapterNumber: chapter, audioEdition: 'original-en',
      paragraphs: texts[chapter],
      followParagraphs: follows[chapter],
      createAudio: () => audio as unknown as HTMLAudioElement,
      // As the reader does: the chapter's audio session is kept across the hand-off.
      onChapterComplete: () => { handoff(); return true },
      nextChapterAudio: () => ({ chapterNumber: 2, urls: [CUE_URL, ...two.flatMap(result => 'chunks' in result ? result.chunks.map(c => c.url!) : [])], announced: true }),
      narration: {
        voice: 'f', ensure: vi.fn(async () => (chapter === 1 ? one : two)), prepared: () => (chapter === 1 ? one : two),
        openingCue: { ensure: cueEnsure, prepared: () => cues.get(chapter) ?? null },
      },
    })
    let handoff = () => {}
    const h = renderHook(() => useLabListen(props()))
    handoff = () => h.result.current.handoffChapter()
    await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
    await waitFor(() => expect(h.result.current.playing).toBe(true))
    await waitFor(() => expect(heard(audio.src)).toContain('c1-p0'))
    // The chapter's last word: the next chapter's announcement starts inside `ended`.
    act(() => audio.finish())
    expect(heard(audio.playLog[audio.playLog.length - 1])).toContain('announcement.mp3')
    // The page moves on to chapter 2 and starts it at its first word, as the reader does.
    chapter = 2
    h.rerender()
    await act(async () => { await h.result.current.start({ paragraphIndex: 0, wordIndex: 0 }) })
    expect(h.result.current.clips[h.result.current.clipIndex]).toMatchObject({ kind: 'title', announcement: true })
    expect(h.result.current.follow).toEqual({ kind: 'none' })
    const plays = audio.play.mock.calls.length
    act(() => audio.finish())
    // The rest after it: nothing for a moment, then the first sentence.
    expect(audio.play.mock.calls.length).toBe(plays)
    await waitFor(() => expect(audio.play.mock.calls.length).toBe(plays + 1), { timeout: CHAPTER_ANNOUNCEMENT_PAUSE_MS + 1000 })
    expect(heard(audio.src)).toContain('hash-0-0.mp3')
    expect(audio.playLog.map(heard).filter(src => src.includes('announcement.mp3'))).toHaveLength(1)
    expect(cueEnsure).not.toHaveBeenCalled()
  })
})
