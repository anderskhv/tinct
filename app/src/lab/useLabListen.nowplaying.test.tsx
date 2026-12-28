// @vitest-environment jsdom
// Now Playing (F1, Anders on an iPhone, 16 Dec 2026): "the audio segments when you open the audio player are like short,
// they're not chapter length in lock screen mode". The lock screen shows one track per chapter: "Book · Chapter" over
// the author, the chapter's full length, and a position that runs on across paragraphs and sentence groups. The track
// buttons step a paragraph. And (F2) a group not recorded yet is timed from the chapter's own recorded pace.
import { clipUrlOfSource } from './narrationClipBuffer'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLabListen } from './useLabListen'
import type { NarrationParagraphResult } from './labNarration'
import { chunkNarrationText, narrationTextForParagraph, sha256Hex } from '../narration/narrationCore'
import { calibratedCharsPerSecond, NARRATION_CHARS_PER_SECOND, narratedChars } from './narrationPace'

const paragraphs = [
  'I was strengthened according to the hand of Yahweh my God on me.',
  'And I gathered together out of Israel chief men to go up with me.',
  "Now these are the heads of their fathers' houses, and this is the genealogy.",
]
const followed = paragraphs.map((text, index) => ({ index, text }))

/** Every paragraph one recorded sentence group of `seconds`, except those in `cold`. */
async function prepared(seconds: number, cold: number[] = []): Promise<NarrationParagraphResult[]> {
  return Promise.all(paragraphs.map(async (paragraph, index) => {
    const tokens = narrationTextForParagraph(paragraph).split(' ')
    const ready = !cold.includes(index)
    const chunks = chunkNarrationText(paragraph).map(chunk => ({
      ...chunk, ready, hash: `ezra-${index}-${chunk.index}`,
      url: ready ? `/api/audio-file?clip=ezra-${index}-${chunk.index}` : undefined, duration: ready ? seconds : undefined, timingsUsable: true,
      words: ready ? tokens.slice(chunk.wordFrom, chunk.wordTo).map((word, at) => ({ text: word, start: at / tokens.length * seconds, end: (at + 1) / tokens.length * seconds })) : undefined,
    }))
    const textHash = await sha256Hex(narrationTextForParagraph(paragraph))
    return ready
      ? { paragraph: index, status: 'ready' as const, textHash, chunkCount: chunks.length, readyChunks: chunks.length, chunks, duration: seconds * chunks.length }
      : { paragraph: index, status: 'pending' as const, textHash, chunkCount: chunks.length, readyChunks: 0, chunks }
  })) as Promise<NarrationParagraphResult[]>
}

class FakeAudio extends EventTarget {
  private source = ''
  currentTime = 0
  duration = 10
  ended = false
  paused = true
  playbackRate = 1
  autoplay = false
  muted = false
  preload = ''
  get src() { return this.source }
  set src(value: string) { this.source = value; this.paused = true; this.ended = false; this.currentTime = 0; onSource() }
  play = vi.fn(() => {
    this.paused = false
    queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
    return Promise.resolve()
  })
  pause = vi.fn(() => { if (this.paused) return; this.paused = true; queueMicrotask(() => this.dispatchEvent(new Event('pause'))) })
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

type Handler = (details: MediaSessionActionDetails) => void
let handlers: Map<string, Handler>
let position: MediaPositionState | null
let session: { metadata: MediaMetadataInit | null; playbackState: string; setActionHandler: (action: string, handler: Handler | null) => void; setPositionState: (state?: MediaPositionState) => void }
/** WebKit forgets the page's position state when the element takes a new source. */
function onSource() { position = null }

beforeEach(() => {
  handlers = new Map()
  position = null
  session = {
    metadata: null,
    playbackState: 'none',
    setActionHandler: (action, handler) => { if (handler) handlers.set(action, handler); else handlers.delete(action) },
    setPositionState: (state) => { position = state ?? null },
  }
  Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: session })
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  delete (navigator as { mediaSession?: unknown }).mediaSession
})

async function playing(audio: FakeAudio, results: NarrationParagraphResult[]) {
  const h = renderHook(() => useLabListen({
    guardPlaybackRequests: true, bookId: 'bible', bookTitle: 'Ezra', author: 'The Scribe', chapterTitle: 'Chapter 8', chapterNumber: 8,
    audioEdition: 'web-en', coverSrc: '/covers/v2/bible.webp',
    paragraphs, followParagraphs: followed, createAudio: () => audio as unknown as HTMLAudioElement,
    narration: { voice: 'ara', prepared: () => results, ensure: vi.fn(async () => results) },
  }))
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(clipUrlOfSource(audio.src)).toContain('ezra-0'))
  await waitFor(() => expect(h.result.current.playing).toBe(true))
  return h
}

describe('Now Playing is the chapter, not the sentence group (F1)', () => {
  it('names the chapter as one track: "Book · Chapter", the author with the AI-narration note, the cover', async () => {
    const audio = new FakeAudio()
    await playing(audio, await prepared(10))
    expect(session.metadata?.title).toBe('Ezra · Chapter 8')
    expect(session.metadata?.artist).toBe('The Scribe · AI narration')
    expect(session.metadata?.artwork?.[0]?.src).toMatch(/\/covers\/v2\/bible\.webp$/)
  })

  it('publishes the whole chapter\'s length and a position that runs on across paragraphs', async () => {
    const audio = new FakeAudio()
    await playing(audio, await prepared(10))
    await waitFor(() => expect(position?.duration).toBeCloseTo(30))
    audio.currentTime = 6
    act(() => { audio.dispatchEvent(new Event('timeupdate')) })
    expect(position?.position).toBeCloseTo(6)
    // The group ends: the next paragraph's recording takes the element; WebKit drops the position state with it.
    act(() => { audio.finish() })
    await waitFor(() => expect(clipUrlOfSource(audio.src)).toContain('ezra-1'))
    await waitFor(() => expect(position).not.toBeNull())
    expect(position?.duration).toBeCloseTo(30)
    audio.currentTime = 4
    act(() => { audio.dispatchEvent(new Event('timeupdate')) })
    expect(position?.position).toBeCloseTo(14)
    // A duration change alone (WebKit restates Now Playing from the element) publishes the chapter again.
    position = null
    act(() => { audio.dispatchEvent(new Event('durationchange')) })
    expect(position?.duration).toBeCloseTo(30)
    expect(position?.position).toBeCloseTo(14)
  })

  it('reasserts the chapter on lock, return and a deferred native source reset', async () => {
    const audio = new FakeAudio()
    await playing(audio, await prepared(10))
    act(() => { audio.finish() })
    await waitFor(() => expect(clipUrlOfSource(audio.src)).toContain('ezra-1'))
    audio.currentTime = 4
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    try {
      position = { duration: 10, position: 4 }
      act(() => { document.dispatchEvent(new Event('visibilitychange')) })
      expect(position?.duration).toBeCloseTo(30)
      expect(position?.position).toBeCloseTo(14)
    } finally { visibility.mockRestore() }
    for (const [target, event] of [[document, 'visibilitychange'], [window, 'pageshow'], [audio, 'durationchange']] as const) {
      position = { duration: 10, position: 4 }
      act(() => { target.dispatchEvent(new Event(event)) })
      if (event === 'durationchange') position = { duration: 10, position: 4 }
      await waitFor(() => expect(position?.duration).toBeCloseTo(30))
      expect(position?.position).toBeCloseTo(14)
    }
  })

  it('sets the card once: no new details, buttons or state while the voice reads on (Anders\'s iPhone, 28 Dec 2026)', async () => {
    const audio = new FakeAudio()
    const count = { metadata: 0, handlers: 0, state: 0, position: 0 }
    const details = new Set<unknown>()
    let metadata: MediaMetadataInit | null = null, state = 'none'
    const own = session.setActionHandler, state0 = session.setPositionState
    Object.defineProperty(session, 'metadata', { get: () => metadata, set: value => { count.metadata += 1; details.add(value); metadata = value } })
    Object.defineProperty(session, 'playbackState', { get: () => state, set: value => { count.state += 1; state = value } })
    session.setActionHandler = (action, handler) => { count.handlers += 1; own(action, handler) }
    session.setPositionState = value => { count.position += 1; state0(value) }
    vi.useFakeTimers({ toFake: ['Date'], now: 1_000_000 })
    const wait = (ms: number) => vi.setSystemTime(new Date().getTime() + ms)
    try {
      const h = await playing(audio, await prepared(10))
      expect(details.size).toBe(1)
      await waitFor(() => expect(position).not.toBeNull())
      Object.assign(count, { metadata: 0, handlers: 0, state: 0, position: 0 })
      const read = () => { for (let tick = 1; tick <= 36; tick += 1) { wait(250); audio.currentTime = tick / 4; act(() => { audio.dispatchEvent(new Event('timeupdate')) }) } }
      read()
      expect(h.result.current.currentTime).toBeCloseTo(9)
      expect(count).toEqual({ metadata: 0, handlers: 0, state: 0, position: 0 })
      wait(1000)
      act(() => { audio.finish() })
      await waitFor(() => expect(clipUrlOfSource(audio.src)).toContain('ezra-1'))
      await waitFor(() => expect(position?.position).toBeCloseTo(10))
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
      read()
      expect(count).toMatchObject({ metadata: 0, handlers: 0, state: 0 })
      expect(count.position).toBeLessThanOrEqual(3)
      expect(state).toBe('playing')
      // The buttons registered at the start act on where the voice is now.
      act(() => { handlers.get('seekbackward')!({ action: 'seekbackward', seekOffset: 5 }) })
      expect(audio.currentTime).toBeCloseTo(4)
      act(() => { handlers.get('pause')!({ action: 'pause' }) })
      expect(state).toBe('paused')
    } finally { vi.useRealTimers() }
  })

  it('previous and next track step a paragraph; previous first returns to the start of the one playing', async () => {
    const audio = new FakeAudio()
    await playing(audio, await prepared(10))
    expect(handlers.has('nexttrack')).toBe(true)
    expect(handlers.has('previoustrack')).toBe(true)
    act(() => { handlers.get('nexttrack')!({ action: 'nexttrack' }) })
    await waitFor(() => expect(clipUrlOfSource(audio.src)).toContain('ezra-1'))
    audio.currentTime = 5
    act(() => { audio.dispatchEvent(new Event('timeupdate')) })
    act(() => { handlers.get('previoustrack')!({ action: 'previoustrack' }) })
    await waitFor(() => expect(audio.currentTime).toBe(0))
    expect(clipUrlOfSource(audio.src)).toContain('ezra-1')
    act(() => { handlers.get('previoustrack')!({ action: 'previoustrack' }) })
    await waitFor(() => expect(clipUrlOfSource(audio.src)).toContain('ezra-0'))
  })
})

describe('a group not recorded yet is timed at the chapter\'s own pace (F2)', () => {
  it('uses the measured voice pace until 20 s are recorded, then the chapter\'s own', () => {
    expect(calibratedCharsPerSecond([])).toBe(NARRATION_CHARS_PER_SECOND)
    expect(calibratedCharsPerSecond([{ chars: 100, seconds: 10 }])).toBe(NARRATION_CHARS_PER_SECOND)
    expect(calibratedCharsPerSecond([{ chars: 400, seconds: 20 }, { chars: 200, seconds: 10 }])).toBe(20)
    expect(calibratedCharsPerSecond([{ chars: 10, seconds: 30 }])).toBe(10)
  })

  it('times the cold paragraph from the recorded ones', async () => {
    const audio = new FakeAudio()
    const h = await playing(audio, await prepared(12, [2]))
    const recorded = narratedChars(paragraphs[0]) + narratedChars(paragraphs[1])
    const pace = Math.max(10, Math.min(24, recorded / 24))
    const cold = Math.max(1, narratedChars(paragraphs[2]) / pace)
    await waitFor(() => expect(h.result.current.chapterDuration).toBeCloseTo(24 + cold, 1))
  })
})
