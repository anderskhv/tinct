// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DICTATION_COPY, DICTATION_MAX_SECONDS, useLabDictation } from './useLabDictation'
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })
it('dictates into the draft and ignores late recognition after stop or book switch', () => {
  let recognition: any
  class Recognition {
    onstart: any; onresult: any; onend: any; onerror: any
    start = vi.fn(); stop = vi.fn()
    constructor() { recognition = this }
  }
  vi.stubGlobal('SpeechRecognition', Recognition)
  const onDraft = vi.fn()
  const { result, rerender } = renderHook(({ book }) => useLabDictation(book, onDraft), { initialProps: { book: 'romeo-and-juliet' } })
  act(() => result.current.toggle('Tell me'))
  expect(result.current.state).toBe('starting')
  act(() => recognition.onstart())
  expect(result.current.state).toBe('listening')
  const lateResult = recognition.onresult
  act(() => recognition.onresult({ results: [{ 0: { transcript: 'about the feud' }, isFinal: false }] }))
  expect(onDraft).toHaveBeenLastCalledWith('Tell me about the feud')
  act(() => result.current.stop())
  act(() => lateResult({ results: [{ 0: { transcript: 'late words' }, isFinal: true }] }))
  expect(onDraft).toHaveBeenCalledTimes(1)
  expect(recognition.stop).toHaveBeenCalledTimes(1)
  act(() => result.current.toggle(''))
  const previous = recognition
  rerender({ book: 'bible' })
  expect(previous.stop).toHaveBeenCalledTimes(1)
  expect(result.current.state).toBe('idle')
})
it('reports unavailable dictation without starting a conversation', () => {
  vi.stubGlobal('SpeechRecognition', undefined)
  vi.stubGlobal('webkitSpeechRecognition', undefined)
  const { result } = renderHook(() => useLabDictation('bible', vi.fn()))
  act(() => result.current.toggle(''))
  expect(result.current.notice).toContain('unavailable')
  expect(result.current.state).toBe('idle')
})

// ---- Signed in: MediaRecorder + /api/dictation ----

let recorder: FakeRecorder | null = null
const track = { stop: vi.fn() }
class FakeRecorder {
  static isTypeSupported = vi.fn((type: string) => type === 'audio/mp4')
  state: 'inactive' | 'recording' = 'inactive'
  mimeType: string
  ondataavailable: any = null; onstart: any = null; onstop: any = null; onerror: any = null
  constructor(_stream: unknown, options: { mimeType?: string } = {}) { this.mimeType = options.mimeType || 'audio/webm'; recorder = this }
  start = vi.fn(() => { this.state = 'recording'; this.onstart?.() })
  stop = vi.fn(() => {
    if (this.state === 'inactive') return
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob([new Uint8Array(400)], { type: this.mimeType }) })
    this.onstop?.()
  })
}

function stubRecording(fetchImpl: (url: string, init: RequestInit) => Promise<Response>) {
  recorder = null
  track.stop.mockClear()
  const getUserMedia = vi.fn(async () => ({ getTracks: () => [track] }))
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  vi.stubGlobal('navigator', { ...navigator, language: 'en-US', mediaDevices: { getUserMedia } })
  const fetchMock = vi.fn(fetchImpl)
  vi.stubGlobal('fetch', fetchMock)
  // No browser recognition unless a test gives one: the words then appear on stop, as before live words.
  const recognition = vi.fn()
  vi.stubGlobal('SpeechRecognition', undefined)
  vi.stubGlobal('webkitSpeechRecognition', undefined)
  return { getUserMedia, fetchMock, recognition }
}

const flush = async () => { for (let i = 0; i < 6; i++) await Promise.resolve() }
const signedInOptions = { signedIn: true, getAuthToken: () => 'token-1', getKeyterms: () => ['Zerubbabel', 'Ezra'], language: 'en' }

it('signed in: records, sends the clip with keyterms on stop, and adds the text after the draft', async () => {
  const { getUserMedia, fetchMock, recognition } = stubRecording(async () => new Response(JSON.stringify({ text: 'who was Zerubbabel?' }), { status: 200 }))
  const onDraft = vi.fn()
  const { result } = renderHook(() => useLabDictation('bible', onDraft, signedInOptions))
  act(() => result.current.toggle('Tell me'))
  expect(result.current.state).toBe('starting')
  await act(flush)
  expect(getUserMedia).toHaveBeenCalledWith({ audio: true })
  expect(recognition).not.toHaveBeenCalled()
  expect(recorder!.mimeType).toBe('audio/mp4')
  expect(result.current.state).toBe('listening')
  act(() => result.current.toggle('Tell me'))
  expect(result.current.state).toBe('transcribing')
  // A second tap while transcribing does nothing.
  act(() => result.current.toggle('Tell me'))
  await act(flush)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toContain('/api/dictation')
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-1')
  const form = init.body as FormData
  expect(JSON.parse(String(form.get('keyterms')))).toEqual(['Zerubbabel', 'Ezra'])
  expect(form.get('language')).toBe('en')
  expect(form.get('bookId')).toBe('bible')
  expect((form.get('audio') as Blob).type).toBe('audio/mp4')
  expect(onDraft).toHaveBeenCalledWith('Tell me who was Zerubbabel?')
  expect(result.current.state).toBe('idle')
  expect(track.stop).toHaveBeenCalled()
})

it('signed in: stop() discards the recording and a late transcription is ignored', async () => {
  let resolveFetch: (response: Response) => void = () => {}
  const { fetchMock } = stubRecording(() => new Promise(resolve => { resolveFetch = resolve }))
  const onDraft = vi.fn()
  const { result, rerender } = renderHook(({ book }) => useLabDictation(book, onDraft, signedInOptions), { initialProps: { book: 'bible' } })
  act(() => result.current.toggle(''))
  await act(flush)
  act(() => result.current.stop())
  await act(flush)
  expect(fetchMock).not.toHaveBeenCalled()
  expect(track.stop).toHaveBeenCalled()
  expect(result.current.state).toBe('idle')

  act(() => result.current.toggle(''))
  await act(flush)
  act(() => result.current.toggle(''))
  await act(flush)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  rerender({ book: 'odyssey' })
  resolveFetch(new Response(JSON.stringify({ text: 'late words' }), { status: 200 }))
  await act(flush)
  expect(onDraft).not.toHaveBeenCalled()
  expect(result.current.state).toBe('idle')
})

it('signed in: finishes on its own at the time cap', async () => {
  vi.useFakeTimers()
  const { fetchMock } = stubRecording(async () => new Response(JSON.stringify({ text: 'a long question' }), { status: 200 }))
  const onDraft = vi.fn()
  const { result } = renderHook(() => useLabDictation('bible', onDraft, signedInOptions))
  act(() => result.current.toggle(''))
  await act(flush)
  expect(result.current.state).toBe('listening')
  await act(async () => { vi.advanceTimersByTime(DICTATION_MAX_SECONDS * 1000); await flush() })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(onDraft).toHaveBeenCalledWith('a long question')
})

it('signed in: reports denied microphone, empty speech and failed transcription', async () => {
  const denied = stubRecording(async () => new Response('{}'))
  denied.getUserMedia.mockRejectedValueOnce(Object.assign(new Error('no'), { name: 'NotAllowedError' }))
  const { result } = renderHook(() => useLabDictation('bible', vi.fn(), signedInOptions))
  act(() => result.current.toggle(''))
  await act(flush)
  expect(result.current.notice).toBe(DICTATION_COPY.denied)
  expect(result.current.state).toBe('idle')

  stubRecording(async () => new Response(JSON.stringify({ text: '  ' }), { status: 200 }))
  act(() => result.current.toggle(''))
  await act(flush)
  act(() => result.current.toggle(''))
  await act(flush)
  expect(result.current.notice).toBe(DICTATION_COPY.noSpeech)

  stubRecording(async () => new Response(JSON.stringify({ error: 'x' }), { status: 502 }))
  act(() => result.current.toggle(''))
  await act(flush)
  act(() => result.current.toggle(''))
  await act(flush)
  expect(result.current.notice).toBe(DICTATION_COPY.failed)
  expect(result.current.state).toBe('idle')
})

it('signed out: keeps the browser recognition and never records', async () => {
  const { getUserMedia, fetchMock } = stubRecording(async () => new Response('{}'))
  let started = false
  class Recognition { onstart: any; onresult: any; onend: any; onerror: any; start = () => { started = true }; stop = vi.fn() }
  vi.stubGlobal('SpeechRecognition', Recognition)
  const { result } = renderHook(() => useLabDictation('bible', vi.fn(), { signedIn: false }))
  act(() => result.current.toggle(''))
  await act(flush)
  expect(started).toBe(true)
  expect(getUserMedia).not.toHaveBeenCalled()
  expect(fetchMock).not.toHaveBeenCalled()
})

// ---- Signed in: live words from the browser's recognition while recording ----

type FakeResult = { isFinal: boolean; 0: { transcript: string } }
let previews: LivePreview[] = []
class LivePreview {
  continuous = false; interimResults = false; lang = ''
  onstart: any = null; onresult: any = null; onerror: any = null; onend: any = null
  start = vi.fn(); stop = vi.fn()
  constructor() { previews.push(this) }
  say(...parts: Array<[string, boolean]>) {
    const results: FakeResult[] = parts.map(([transcript, isFinal]) => ({ isFinal, 0: { transcript } }))
    this.onresult?.({ results })
  }
}
function stubLivePreview(name: 'SpeechRecognition' | 'webkitSpeechRecognition' = 'webkitSpeechRecognition') {
  previews = []
  vi.stubGlobal(name, LivePreview)
}

it('signed in: shows the words live while recording, then the xAI text replaces them', async () => {
  let resolveFetch: (response: Response) => void = () => {}
  const { fetchMock } = stubRecording(() => new Promise(resolve => { resolveFetch = resolve }))
  stubLivePreview()
  const onDraft = vi.fn()
  const { result } = renderHook(() => useLabDictation('bible', onDraft, signedInOptions))
  act(() => result.current.toggle('Tell me'))
  await act(flush)
  expect(result.current.state).toBe('listening')
  expect(previews).toHaveLength(1)
  const preview = previews[0]
  expect(preview.interimResults).toBe(true)
  expect(preview.continuous).toBe(true)
  expect(preview.start).toHaveBeenCalledTimes(1)
  act(() => preview.say(['who was', false]))
  expect(onDraft).toHaveBeenLastCalledWith('Tell me who was')
  act(() => preview.say(['who was', true], ['Zero Babel', false]))
  expect(onDraft).toHaveBeenLastCalledWith('Tell me who was Zero Babel')
  // The recording is what is sent: the preview never posts anything.
  expect(fetchMock).not.toHaveBeenCalled()

  act(() => result.current.toggle(''))
  expect(result.current.state).toBe('transcribing')
  expect(preview.stop).toHaveBeenCalled()
  // Late browser words after stop do not move the field.
  const calls = onDraft.mock.calls.length
  act(() => preview.say(['who was Zero Babel anyway', false]))
  expect(onDraft).toHaveBeenCalledTimes(calls)
  await act(flush)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  resolveFetch(new Response(JSON.stringify({ text: 'who was Zerubbabel?' }), { status: 200 }))
  await act(flush)
  expect(onDraft).toHaveBeenLastCalledWith('Tell me who was Zerubbabel?')
  expect(result.current.state).toBe('idle')
  expect(result.current.notice).toBeNull()
})

it('signed in: cancelling takes the live words back out; a failed transcription keeps them', async () => {
  stubRecording(async () => new Response(JSON.stringify({ error: 'x' }), { status: 502 }))
  stubLivePreview('SpeechRecognition')
  const onDraft = vi.fn()
  const { result } = renderHook(() => useLabDictation('bible', onDraft, signedInOptions))
  act(() => result.current.toggle('Draft'))
  await act(flush)
  act(() => previews[0].say(['spoken words', false]))
  expect(onDraft).toHaveBeenLastCalledWith('Draft spoken words')
  act(() => result.current.stop())
  expect(onDraft).toHaveBeenLastCalledWith('Draft')
  expect(previews[0].stop).toHaveBeenCalled()

  // xAI fails: the browser's words stay in the field, with no notice.
  act(() => result.current.toggle(''))
  await act(flush)
  act(() => previews[1].say(['what the browser heard', true]))
  act(() => result.current.toggle(''))
  await act(flush)
  expect(onDraft).toHaveBeenLastCalledWith('what the browser heard')
  expect(result.current.notice).toBeNull()
  expect(result.current.state).toBe('idle')
})

it('signed in: a preview that errors or cannot start leaves the recording to finish as before', async () => {
  const { fetchMock } = stubRecording(async () => new Response(JSON.stringify({ text: 'from xAI' }), { status: 200 }))
  stubLivePreview()
  const onDraft = vi.fn()
  const { result, rerender } = renderHook(({ book }) => useLabDictation(book, onDraft, signedInOptions), { initialProps: { book: 'bible' } })
  act(() => result.current.toggle(''))
  await act(flush)
  act(() => previews[0].onerror?.({ error: 'audio-capture' }))
  expect(result.current.state).toBe('listening')
  expect(result.current.notice).toBeNull()
  act(() => previews[0].say(['ignored', false]))
  expect(onDraft).not.toHaveBeenCalled()
  act(() => result.current.toggle(''))
  await act(flush)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(onDraft).toHaveBeenLastCalledWith('from xAI')

  // start() throws (another recognition holds the microphone): silently no preview.
  previews = []
  vi.stubGlobal('webkitSpeechRecognition', class extends LivePreview { start = vi.fn(() => { throw new Error('busy') }) })
  act(() => result.current.toggle(''))
  await act(flush)
  expect(result.current.state).toBe('listening')
  expect(result.current.notice).toBeNull()
  act(() => result.current.stop())
  // A book switch mid-dictation does not write the old words into the next book's draft.
  stubLivePreview()
  act(() => result.current.toggle(''))
  await act(flush)
  act(() => previews[0].say(['old book words', false]))
  expect(onDraft).toHaveBeenLastCalledWith('old book words')
  const before = onDraft.mock.calls.length
  rerender({ book: 'odyssey' })
  expect(onDraft).toHaveBeenCalledTimes(before)
  expect(result.current.state).toBe('idle')
})
