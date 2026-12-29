// @vitest-environment jsdom
// What could stop the voice (Anders, 27 Dec 2026: "today it was footnote numbers and three stars.. what will it be
// tomorrow?"): a sentence group no voice can record, a chapter with nothing to say, a recording's link that changed
// or ran out, media iOS dropped, and Play on the lock screen in each of the player's waiting states.
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chunkNarrationText, narrationTextForParagraph, sha256Hex } from '../narration/narrationCore'
import { NarrationEnsureError, type NarrationParagraphResult } from './labNarration'
import { clipUrlOfSource } from './narrationClipBuffer'
import { useLabListen, type UseLabListenOptions } from './useLabListen'

class FakeAudio extends EventTarget {
  private source = ''
  currentTime = 0
  duration = 10
  ended = false
  paused = true
  playbackRate = 1
  autoplay = false
  muted = false
  loop = false
  preload = ''
  readyState = 4
  error: { code: number } | null = null
  refuse = false
  /** A source that cannot be loaded (an expired link, dropped media). */
  dead: (source: string) => boolean = () => false
  playLog: string[] = []
  get src() { return this.source }
  set src(value: string) { this.source = value; this.paused = true; this.ended = false; this.currentTime = 0; this.error = null }
  play = vi.fn(() => {
    this.playLog.push(this.source)
    if (this.refuse || this.error) return Promise.reject(new DOMException('no', this.refuse ? 'NotAllowedError' : 'NotSupportedError'))
    if (this.dead(this.source)) {
      this.error = { code: 4 }
      queueMicrotask(() => this.dispatchEvent(new Event('error')))
      return Promise.reject(new DOMException('no', 'NotSupportedError'))
    }
    this.paused = false
    this.ended = false
    queueMicrotask(() => { this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')) })
    return Promise.resolve()
  })
  pause = vi.fn(() => {
    if (this.paused) return
    this.paused = true
    queueMicrotask(() => this.dispatchEvent(new Event('pause')))
  })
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
let session: { metadata: unknown; playbackState: string; setActionHandler: (action: string, handler: Handler | null) => void; setPositionState: () => void }
const press = (action: MediaSessionAction, details: Partial<MediaSessionActionDetails> = {}) => handlers.get(action)!({ action, ...details })

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

beforeEach(() => {
  handlers = new Map()
  session = { metadata: null, playbackState: 'none', setPositionState: () => {},
    setActionHandler: (action, handler) => { if (handler) handlers.set(action, handler); else handlers.delete(action) } }
  Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: session })
  // Nothing is downloaded ahead: the element plays each recording's own link.
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  setVisibility('visible')
  delete (navigator as { mediaSession?: unknown }).mediaSession
})

interface Voice {
  /** Why sentence group `chunk` of paragraph `p` cannot be recorded, if it cannot. */
  fails?: (p: number, chunk: number) => string | null
  /** The link handed out for a group, now. */
  link?: (p: number, chunk: number) => string
  asked: string[]
}
const linkOf = (p: number, chunk: number) => `/api/audio-file?clip=p${p}-c${chunk}.`

function player(paragraphs: string[], voice: Voice, more: Partial<UseLabListenOptions> = {}) {
  const audio = new FakeAudio()
  const made = new Set<string>()
  const ensure = vi.fn(async (indexes: number[], _signal: AbortSignal, _mode?: 'next' | 'all', from?: Record<number, number>): Promise<NarrationParagraphResult[]> => {
    let generated = false
    // One after another, as the Worker does: the first one missing is the one made.
    const results: unknown[] = []
    for (const index of indexes) results.push(await (async () => {
      const tokens = narrationTextForParagraph(paragraphs[index]).split(' ')
      const textHash = await sha256Hex(tokens.join(' '))
      const chunks = chunkNarrationText(paragraphs[index])
      if (!chunks.length) return { paragraph: index, status: 'failed', textHash, reason: 'empty_paragraph' }
      let failure: { reason: string } | undefined
      const next = chunks.find(chunk => chunk.index >= (from?.[index] ?? 0) && !made.has(`${index}:${chunk.index}`))
      if (next && !generated) {
        voice.asked.push(`${index}:${next.index}`)
        const reason = voice.fails?.(index, next.index)
        if (reason) failure = { reason }
        else { made.add(`${index}:${next.index}`); generated = true }
      }
      const readyChunks = chunks.filter(chunk => made.has(`${index}:${chunk.index}`)).length
      if (failure && readyChunks === 0) return { paragraph: index, status: 'failed', textHash, reason: failure.reason }
      return {
        paragraph: index, status: readyChunks === chunks.length ? 'ready' : readyChunks ? 'partial' : 'pending', textHash, chunkCount: chunks.length, readyChunks,
        chunks: chunks.map(chunk => made.has(`${index}:${chunk.index}`)
          ? { ...chunk, ready: true, url: (voice.link ?? linkOf)(index, chunk.index), duration: 10, words: tokens.slice(chunk.wordFrom, chunk.wordTo).map((text, i) => ({ text, start: i / 10, end: (i + 1) / 10 })) }
          : { ...chunk, ready: false }),
        ...(failure ? { failure } : {}),
      }
    })())
    return results as NarrationParagraphResult[]
  })
  const onChapterComplete = vi.fn(() => false)
  const followed = new Map<string[], Array<{ index: number; text: string }>>()
  const followOf = (given: string[]) => followed.get(given) ?? followed.set(given, given.map((text, index) => ({ index, text }))).get(given)!
  const options = (given: string[], chapterNumber: number): UseLabListenOptions => ({
    guardPlaybackRequests: true, bookId: 'own', chapterNumber, audioEdition: 'own', paragraphs: given,
    followParagraphs: followOf(given), createAudio: () => audio as unknown as HTMLAudioElement,
    narration: { voice: 'ara', prepared: () => [], ensure }, onChapterComplete, ...more,
  })
  const h = renderHook((input: { paragraphs: string[]; chapterNumber: number }) => useLabListen(options(input.paragraphs, input.chapterNumber)),
    { initialProps: { paragraphs, chapterNumber: 1 } })
  const at = (place: { paragraphIndex: number; wordIndex?: number }) => act(async () => { await h.result.current.startAtPlace(place) })
  const hears = (clip: string) => waitFor(() => {
    expect(clipUrlOfSource(audio.src)).toContain(clip)
    expect(h.result.current.pending).toBe(false)
    expect(h.result.current.playing).toBe(true)
  }, { timeout: 4000 })
  return { audio, h, ensure, onChapterComplete, at, hears }
}

const long = (n: number) => Array.from({ length: n }, (_, i) => `Sentence number ${i} of this paragraph goes on for a good while so that every group holds only a few of them at most.`).join(' ')

describe('a sentence group no voice can record', () => {
  for (const reason of ['validation_failed', 'provider_rejected', 'provider_empty']) {
    it(`${reason}: tried again once, then the voice goes on after it`, async () => {
      const voice: Voice = { asked: [], fails: p => p === 1 ? reason : null }
      const p = player(['One is read.', '1,234 5,678 9,012', 'Three is read.'], voice)
      await p.at({ paragraphIndex: 0 })
      await p.hears('p0-c0')
      await act(async () => { p.audio.finish() })
      await p.hears('p2-c0')
      expect(p.h.result.current.narration.status).not.toBe('error')
      // Each try is paid for: never more than two, however far the look-ahead reaches.
      expect(voice.asked.filter(item => item === '1:0')).toHaveLength(2)
    })
  }
  it('the last group of the chapter: the chapter is over', async () => {
    const p = player(['One is read.', 'x'], { asked: [], fails: i => i === 1 ? 'validation_failed' : null })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    await act(async () => { p.audio.finish() })
    await waitFor(() => expect(p.onChapterComplete).toHaveBeenCalledTimes(1), { timeout: 4000 })
    expect(p.h.result.current.narration.status).not.toBe('error')
  })
  it('never a long stretch: a third in a row stops the voice and says so', async () => {
    const p = player(['One is read.', 'Two.', 'Three.', 'Four.', 'Five is read.'], { asked: [], fails: i => i >= 1 && i <= 3 ? 'provider_rejected' : null })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    await act(async () => { p.audio.finish() })
    await waitFor(() => expect(p.h.result.current.narration).toMatchObject({ status: 'error', reason: 'provider_rejected' }), { timeout: 4000 })
    expect(p.h.result.current.playing).toBe(false)
  })
  it('and nothing past the place it will stop at is paid for ahead of time', async () => {
    const voice: Voice = { asked: [], fails: i => i >= 1 ? 'validation_failed' : null }
    const p = player(['One is read.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.', 'Seven.', 'Eight.'], voice)
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 9000)) })
    // One look-ahead round names three groups, so one more can go out before the third is known to have failed.
    expect(voice.asked.filter(item => Number(item.split(':')[0]) > 3).length).toBeLessThanOrEqual(1)
  }, 15000)
  it('a reader who must act is told as before', async () => {
    for (const reason of ['budget_exhausted', 'provider_auth', 'provider_payment', 'own_book_cap']) {
      const p = player(['One.', 'Two.'], { asked: [], fails: i => i === 0 ? reason : null })
      await p.at({ paragraphIndex: 0 })
      await waitFor(() => expect(p.h.result.current.narration).toMatchObject({ status: 'error', reason }))
      cleanup()
    }
    const p = player(['One.', 'Two.'], { asked: [] })
    p.ensure.mockRejectedValue(new NarrationEnsureError('x', 'own_book_premium', 402))
    await p.at({ paragraphIndex: 0 })
    await waitFor(() => expect(p.h.result.current.narration).toMatchObject({ status: 'error', reason: 'own_book_premium' }))
  })
})

describe('nothing to say', () => {
  it('a whole chapter of ornaments is over at once, for its start and for a place in it', async () => {
    const p = player(['* * *', '———'], { asked: [] })
    await act(async () => { await p.h.result.current.start() })
    expect(p.onChapterComplete).toHaveBeenCalledTimes(1)
    expect(p.h.result.current.narration.status).not.toBe('error')
    expect(p.h.result.current.pending).toBe(false)
    await p.at({ paragraphIndex: 1 })
    expect(p.onChapterComplete).toHaveBeenCalledTimes(2)
  })
  it('the reader is told it plays before the next chapter is asked for: LabApp hands over only a playing voice', async () => {
    let playing = false
    const p = player(['* * *'], { asked: [] }, { onChapterComplete: () => { playing = p.h.result.current.playing; return true } })
    await act(async () => { await p.h.result.current.start() })
    expect(playing).toBe(true)
  })
  it('started below the last words of a chapter, it does not go back to the last paragraph', async () => {
    const p = player(['The last words of it.', '* * *'], { asked: [] })
    await p.at({ paragraphIndex: 1 })
    expect(p.audio.playLog.filter(source => source.includes('clip='))).toEqual([])
    expect(p.onChapterComplete).toHaveBeenCalledTimes(1)
  })
  it('a chapter with words, opened while Play is still looking up the one before, is not taken for one', async () => {
    const p = player(['One is read here.'], { asked: [] })
    await act(async () => {
      const started = p.h.result.current.start()
      p.h.rerender({ paragraphs: ['Another chapter, with words.'], chapterNumber: 2 })
      await started
    })
    expect(p.onChapterComplete).not.toHaveBeenCalled()
  })
})

describe('a recording\'s link', () => {
  it('handed out anew while it plays: its end still leads to the next one', async () => {
    let day = 1
    const p = player([long(6)], { asked: [], link: (i, c) => `/api/narration/own/audio?h=p${i}-c${c}.&e=99999999999999&s=${day}` })
    // One group at a time: the second answer arrives while the first recording plays, with links of a new period.
    const first = p.ensure.getMockImplementation()!
    p.ensure.mockImplementation(async (...args) => { const answer = await first(...args); day += 1; return answer })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    await waitFor(() => expect(p.h.result.current.clips.every(clip => clip.kind === 'paragraph' && clip.url)).toBe(true))
    await act(async () => { p.audio.finish() })
    await p.hears('p0-c1')
  })
  it('run out while paused: Play asks for a new one and goes on at the same second', async () => {
    let expires = Date.now() + 3600_000
    const p = player(['One is read here.', 'Two is read here.'], { asked: [], link: (i, c) => `/api/narration/own/audio?h=p${i}-c${c}.&e=${expires}&s=x` })
    p.audio.dead = source => Number(/[?&]e=(\d+)/.exec(source)?.[1] ?? Infinity) <= Date.now()
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    p.audio.currentTime = 4
    act(() => { press('pause') })
    const now = Date.now()
    vi.spyOn(Date.prototype, 'getTime').mockImplementation(() => now + 2 * 3600_000)
    vi.spyOn(Date, 'now').mockImplementation(() => now + 2 * 3600_000)
    expires = now + 24 * 3600_000
    // iOS dropped the media meanwhile.
    p.audio.src = ''
    act(() => { press('play') })
    await p.hears(`e=${expires}`)
    p.audio.dispatchEvent(new Event('loadedmetadata'))
    expect(p.audio.currentTime).toBe(4)
    vi.restoreAllMocks()
  })
  it('refused by the server before its time: asked for once more, not a dead Retry', async () => {
    let signature = 'old'
    const p = player(['One is read here.', 'Two is read here.'], { asked: [], link: (i, c) => `/api/narration/own/audio?h=p${i}-c${c}.&e=99999999999999&s=${signature}` })
    p.audio.dead = source => source.includes('s=old')
    const first = p.ensure.getMockImplementation()!
    p.ensure.mockImplementation(async (...args) => { const answer = await first(...args); signature = 'new'; return answer })
    await p.at({ paragraphIndex: 0 })
    await p.hears('s=new')
  })
})

it('a group still being made counts toward the window: nothing past it is asked for while it is out', async () => {
  // Groups of ten seconds, as long as the estimate: ninety seconds is the one playing and the eight after it.
  const p = player(Array.from({ length: 14 }, (_, i) => `This is a paragraph numbered ${i} which should last as long as the sound saved for it is set to last in seconds of sound in the human voice today.`), { asked: [] })
  const answers = p.ensure.getMockImplementation()!
  let release = () => {}
  const stuck = new Promise<void>(resolve => { release = resolve })
  p.ensure.mockImplementation(async (indexes, ...rest) => { if (indexes[0] === 1) await stuck; return answers(indexes, ...rest) })
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await p.at({ paragraphIndex: 0 })
  await p.hears('p0-c0')
  await act(async () => { await vi.advanceTimersByTimeAsync(40_000) })
  const asked = p.ensure.mock.calls.map(call => call[0][0])
  expect(new Set(asked).size).toBe(asked.length)
  expect(Math.max(...asked)).toBe(8)
  release()
})

describe('a request for the voice that is lost on the way while the page is in front of the reader', () => {
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
  const losing = async (error: () => Error) => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const p = player(['One is read here.'], { asked: [] })
    const answers = p.ensure.getMockImplementation()!
    p.ensure.mockImplementation(async () => { throw error() })
    await p.at({ paragraphIndex: 0 })
    await waitFor(() => expect(p.ensure).toHaveBeenCalled())
    return { ...p, back: () => { p.ensure.mockImplementation(answers) } }
  }
  const lost = () => new NarrationEnsureError('network', 'network')
  it('is sent again by itself, and the voice starts', async () => {
    const p = await losing(lost)
    await pass(3500)
    expect(p.h.result.current.narration.status).toBe('loading')
    expect(p.h.result.current.pending).toBe(true)
    p.back()
    await pass(4000)
    await p.hears('p0-c0')
  })
  it('for good: six tries in about half a minute, then Retry, and Retry starts it', async () => {
    const p = await losing(lost)
    await pass(29_000)
    expect(p.h.result.current.narration.status).toBe('loading')
    await pass(5000)
    expect(p.h.result.current.narration).toMatchObject({ status: 'error', reason: 'network' })
    await pass(60_000)
    expect(p.ensure).toHaveBeenCalledTimes(6)
    p.back()
    act(() => { p.h.result.current.retryNarration() })
    await p.hears('p0-c0')
  })
  it('a pause meanwhile stays a pause, and nothing more is asked for', async () => {
    const p = await losing(lost)
    await pass(500)
    act(() => { p.h.result.current.pause() })
    p.back()
    await pass(60_000)
    expect(p.ensure).toHaveBeenCalledTimes(1)
    expect(p.h.result.current.playing).toBe(false)
    expect(p.h.result.current.narration.status).not.toBe('error')
  })
  it.each([['own_book_limit', 429], ['own_book_premium', 402], ['unauthenticated', 401], ['http', 500]] as const)('an answer that says no (%s) is shown at once and not asked for again', async (code, status) => {
    const p = await losing(() => new NarrationEnsureError(code, code, status))
    await waitFor(() => expect(p.h.result.current.narration).toMatchObject({ status: 'error', reason: code }))
    await pass(60_000)
    expect(p.ensure).toHaveBeenCalledTimes(1)
  })
})

it('a sentence that takes longer than a minute once the voice has been heard is waited for, and read in its place', async () => {
  const p = player(['One is read here.', 'Two is read here.'], { asked: [] })
  const answers = p.ensure.getMockImplementation()!
  let release = () => {}
  const back = new Promise<void>(resolve => { release = resolve })
  p.ensure.mockImplementation(async (indexes, ...rest) => { if (indexes[0] === 1) await back; return answers(indexes, ...rest) })
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await p.at({ paragraphIndex: 0 })
  await p.hears('p0-c0')
  await act(async () => { p.audio.finish() })
  await act(async () => { await vi.advanceTimersByTimeAsync(75_000) })
  expect(p.h.result.current.playing).toBe(true)
  expect(p.h.result.current.narration.status).not.toBe('error')
  release()
  await p.hears('p1-c0')
})
it('two minutes in all, however often its request is lost and sent again', async () => {
  const p = player(['One is read here.', 'Two is read here.'], { asked: [] })
  const answers = p.ensure.getMockImplementation()!
  p.ensure.mockImplementation(async (indexes, ...rest) => {
    if (indexes[0] !== 1) return answers(indexes, ...rest)
    await new Promise(resolve => setTimeout(resolve, 50_000))
    throw new NarrationEnsureError('timeout', 'network')
  })
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await p.at({ paragraphIndex: 0 })
  await p.hears('p0-c0')
  await act(async () => { p.audio.finish() })
  await act(async () => { await vi.advanceTimersByTimeAsync(110_000) })
  expect(p.h.result.current.narration.status).toBe('loading')
  await act(async () => { await vi.advanceTimersByTimeAsync(14_000) })
  expect(p.h.result.current.narration.status).toBe('error')
  expect(p.h.result.current.playing).toBe(false)
})
it('a sentence that never comes ends in Retry after two minutes', async () => {
  const p = player(['One is read here.', 'Two is read here.'], { asked: [] })
  const answers = p.ensure.getMockImplementation()!
  p.ensure.mockImplementation(async (indexes, ...rest) => { if (indexes[0] === 1) await new Promise(() => {}); return answers(indexes, ...rest) })
  vi.useFakeTimers({ shouldAdvanceTime: true })
  await p.at({ paragraphIndex: 0 })
  await p.hears('p0-c0')
  await act(async () => { p.audio.finish() })
  await act(async () => { await vi.advanceTimersByTimeAsync(115_000) })
  expect(p.h.result.current.narration.status).toBe('loading')
  await act(async () => { await vi.advanceTimersByTimeAsync(8_000) })
  expect(p.h.result.current.narration).toMatchObject({ status: 'error', reason: 'timeout' })
  expect(p.h.result.current.playing).toBe(false)
})

describe('a recording whose download fails while the page is in front of the reader (iPhone, 28 Dec 2026)', () => {
  const two = ['One is read here.', 'Two is read here.']
  const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
  const failing = (clip: string) => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const voice: Voice = { asked: [] }
    const p = player(two, voice)
    let down = true
    p.audio.dead = source => down && source.includes(clip)
    /** Play, up to the first refused download: finding the words takes real time, which the clock here must not run past. */
    const start = async () => { await p.at({ paragraphIndex: 0 }); await waitFor(() => expect(p.audio.playLog.length).toBeGreaterThan(0)) }
    return { ...p, voice, start, back: () => { down = false }, tries: () => p.audio.playLog.filter(source => source.includes(clip)).length }
  }
  it('the first one: loaded again by itself, and the voice starts with it', async () => {
    const p = failing('p0-c0')
    await p.start()
    await pass(3500)
    expect(p.h.result.current.narration.status).not.toBe('error')
    expect(p.h.result.current.pending).toBe(true)
    p.back()
    await pass(4000)
    await p.hears('p0-c0')
    expect(p.h.result.current.narration).toEqual({ status: 'idle' })
    expect(p.voice.asked.filter(group => group === '0:0')).toHaveLength(1)
  })
  it('the next one: the voice goes on with it, nothing skipped', async () => {
    const p = failing('p1-c0')
    await p.start()
    await p.hears('p0-c0')
    await pass(100)
    act(() => { p.audio.finish() })
    await pass(2000)
    p.back()
    await pass(2000)
    await p.hears('p1-c0')
    expect(p.h.result.current.clipIndex).toBe(1)
    expect(p.onChapterComplete).not.toHaveBeenCalled()
  })
  it('part-way through: on from the same second', async () => {
    const p = failing('p0-c0')
    p.back()
    await p.start()
    await p.hears('p0-c0')
    p.audio.currentTime = 6
    p.audio.error = { code: 4 }
    act(() => { p.audio.dispatchEvent(new Event('error')) })
    await pass(1100)
    await p.hears('p0-c0')
    act(() => { p.audio.dispatchEvent(new Event('loadedmetadata')) })
    expect(p.audio.currentTime).toBe(6)
  })
  it('for good: six tries in about half a minute, then Retry, and Retry starts it', async () => {
    const p = failing('p0-c0')
    await p.start()
    await pass(29_000)
    expect(p.h.result.current.narration.status).not.toBe('error')
    await pass(40_000)
    expect(p.h.result.current.narration).toMatchObject({ status: 'error', reason: 'playback' })
    expect(p.h.result.current.playing).toBe(false)
    expect(p.h.result.current.pending).toBe(false)
    const loads = p.tries()
    await pass(60_000)
    expect(p.tries()).toBe(loads)
    p.back()
    act(() => { p.h.result.current.retryNarration() })
    await p.hears('p0-c0')
  })
  it('a pause by the reader meanwhile stays a pause', async () => {
    const p = failing('p0-c0')
    await p.start()
    await pass(500)
    act(() => { p.h.result.current.pause() })
    p.back()
    await pass(60_000)
    expect(p.audio.paused).toBe(true)
    expect(p.h.result.current.playing).toBe(false)
    expect(p.h.result.current.narration.status).not.toBe('error')
  })
  it('a pause by the phone meanwhile stays a pause', async () => {
    const p = failing('p0-c0')
    await p.start()
    await pass(500)
    act(() => { p.audio.paused = true; p.audio.dispatchEvent(new Event('pause')) })
    p.back()
    await pass(60_000)
    expect(p.audio.paused).toBe(true)
    expect(p.h.result.current.playing).toBe(false)
    expect(p.h.result.current.pending).toBe(false)
  })
  it('Play after a pause has all the tries again, however long the pause was', async () => {
    const p = failing('p0-c0')
    await p.start()
    await pass(1500)
    act(() => { p.h.result.current.pause() })
    await pass(51_000)
    act(() => { p.h.result.current.resume() })
    await pass(29_000)
    expect(p.h.result.current.narration.status).not.toBe('error')
    p.back()
    await pass(3000)
    await p.hears('p0-c0')
  })
})

describe('Play on the lock screen', () => {
  const two = ['One is read here.', 'Two is read here.']
  it('after iOS dropped the media with an error: the same tap loads it again at the same second', async () => {
    const p = player(two, { asked: [] })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    setVisibility('hidden')
    p.audio.currentTime = 6
    act(() => { press('pause') })
    p.audio.error = { code: 2 }
    act(() => { press('play') })
    await p.hears('p0-c0')
    p.audio.dispatchEvent(new Event('loadedmetadata'))
    expect(p.audio.currentTime).toBe(6)
  })
  it('after a Play iOS refused: the next tap loads it afresh', async () => {
    const p = player(two, { asked: [] })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    setVisibility('hidden')
    act(() => { press('pause') })
    p.audio.refuse = true
    await act(async () => { press('play') })
    await waitFor(() => expect(p.h.result.current.playing).toBe(false))
    p.audio.refuse = false
    const sources = p.audio.playLog.length
    act(() => { press('play'); expect(p.audio.playLog.length).toBeGreaterThan(sources) })
    await p.hears('p0-c0')
  })
  it('while a start is still on its way and the element is empty: the tap is used, not swallowed', async () => {
    const p = player(two, { asked: [] })
    let release = () => {}
    const first = p.ensure.getMockImplementation()!
    p.ensure.mockImplementation(async (...args) => { await new Promise<void>(resolve => { release = resolve }); return first(...args) })
    await p.at({ paragraphIndex: 0 })
    expect(p.h.result.current.pending).toBe(true)
    expect(p.audio.src).toBe('')
    setVisibility('hidden')
    act(() => { press('play'); expect(p.audio.playLog.length).toBe(1) })
    await waitFor(() => expect(p.audio.paused).toBe(false))
    await act(async () => { release() })
    act(() => { p.audio.dispatchEvent(new Event('timeupdate')) })
    await waitFor(() => { act(() => { p.audio.dispatchEvent(new Event('timeupdate')) }); expect(clipUrlOfSource(p.audio.src)).toContain('p0-c0') })
  })
  it('after the reader turned to another chapter while paused: sound starts inside the tap', async () => {
    const p = player(two, { asked: [] }, { shownPlace: () => ({ paragraphIndex: 1, wordIndex: 0 }) })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    act(() => { press('pause') })
    p.h.rerender({ paragraphs: two.slice(), chapterNumber: 2 })
    setVisibility('hidden')
    p.audio.playLog = []
    act(() => { press('play'); expect(p.audio.playLog.length).toBe(1) })
    // Silence, not the chapter the reader has left; then the chapter shown, from the page shown.
    expect(p.audio.playLog[0]).not.toContain('clip=')
    await waitFor(() => { act(() => { p.audio.dispatchEvent(new Event('timeupdate')) }); expect(clipUrlOfSource(p.audio.src)).toContain('p1-c0') })
  })
  it('at a place not yet recorded: the silence that holds the element is not stopped as a late start', async () => {
    let release = () => {}
    const q = player([long(6), 'Later words.'], { asked: [] })
    const answer = q.ensure.getMockImplementation()!
    await q.at({ paragraphIndex: 0 })
    await q.hears('p0-c0')
    q.ensure.mockImplementation(async (...args) => { await new Promise<void>(resolve => { release = resolve }); return answer(...args) })
    act(() => { press('pause') })
    await act(async () => { q.h.result.current.seekToPlace(1, 0) })
    setVisibility('hidden')
    await act(async () => { press('play') })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)) })
    expect(q.audio.paused).toBe(false)
    await act(async () => { release() })
    await waitFor(() => { act(() => { q.audio.dispatchEvent(new Event('timeupdate')) }); expect(clipUrlOfSource(q.audio.src)).toContain('p1-c0') })
  })
  it('a skip while paused, into the next recording, stays paused and without an error', async () => {
    const p = player(two, { asked: [] })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    await waitFor(() => expect(p.h.result.current.clips.every(clip => clip.kind === 'paragraph' && clip.url)).toBe(true))
    setVisibility('hidden')
    p.audio.currentTime = 5
    act(() => { press('pause') })
    await act(async () => { press('seekforward', { seekOffset: 8 }) })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 1200)) })
    expect(p.audio.paused).toBe(true)
    expect(p.h.result.current.playing).toBe(false)
    expect(p.h.result.current.narration.status).not.toBe('error')
    act(() => { press('play') })
    await p.hears('p1-c0')
    p.audio.dispatchEvent(new Event('loadedmetadata'))
    expect(p.audio.currentTime).toBe(3)
  })
})

describe('an own book\'s end notes (quietFrom)', () => {
  const chapter = ['The text is read.', 'Notes', '1 The first note.', '2 The second note.']
  it('are left out when the voice comes to them from the text', async () => {
    const voice: Voice = { asked: [] }
    const p = player(chapter, voice, { quietFrom: 1 })
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    await act(async () => { p.audio.finish() })
    await waitFor(() => expect(p.onChapterComplete).toHaveBeenCalledTimes(1))
    expect(voice.asked).toEqual(['0:0'])
  })
  it('are read from the place Play is pressed at among them, and the chapter is not left', async () => {
    const p = player(chapter, { asked: [] }, { quietFrom: 1 })
    await p.at({ paragraphIndex: 2 })
    await p.hears('p2-c0')
    expect(p.onChapterComplete).not.toHaveBeenCalled()
    await act(async () => { p.audio.finish() })
    await p.hears('p3-c0')
    // Back in the text, the voice ends before them again.
    await p.at({ paragraphIndex: 0 })
    await p.hears('p0-c0')
    await act(async () => { p.audio.finish() })
    await waitFor(() => expect(p.onChapterComplete).toHaveBeenCalledTimes(1))
  })
})
