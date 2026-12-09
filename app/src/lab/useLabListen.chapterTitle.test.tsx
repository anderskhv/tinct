// @vitest-environment jsdom
// The chapter's title read aloud before its first paragraph (owner, 9 Dec 2026: "yes chapters should be
// read aloud"; docs/design/reader-redesign/states/NEW-BEHAVIOUR.md N-45). The title is its own recording
// at a virtual index: it paints no words, the paragraphs keep their word indexes, the spoken-word trail
// starts at the text, and a title that cannot be had never holds the chapter back.
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { narrationBridgeUrls, narrationOpeningIndex, useLabListen } from './useLabListen'
import { NarrationEnsureError, type NarrationParagraphResult, type NarrationParagraphState } from './labNarration'
import { chunkNarrationText, narrationTextForParagraph, sha256Hex } from '../narration/narrationCore'

const paragraph = 'Call me Ishmael. Some years ago, never mind how long precisely, I thought I would sail about a little.'
const title = 'Chapter 1. Loomings.'
const paragraphs = [paragraph]
const followParagraphs = [{ index: 0, text: paragraph }]
type Ready = NarrationParagraphState

async function recorded(text: string, clip: string, seconds: number): Promise<Ready> {
  const tokens = narrationTextForParagraph(text).split(' ')
  const chunks = chunkNarrationText(text).map(chunk => ({
    ...chunk, ready: true, hash: `${clip}-${chunk.index}`,
    url: `/api/audio-file?clip=${clip}-${chunk.index}`, duration: seconds, timingsUsable: true,
    words: tokens.slice(chunk.wordFrom, chunk.wordTo).map((word, index, list) => ({ text: word, start: index / list.length * seconds, end: (index + 1) / list.length * seconds })),
  }))
  return { paragraph: 0, status: 'ready', textHash: await sha256Hex(narrationTextForParagraph(text)), chunkCount: chunks.length, readyChunks: chunks.length, chunks, duration: seconds * chunks.length }
}
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

async function setUp(cue: (signal: AbortSignal) => Promise<NarrationParagraphResult[]>, options: { warmed?: boolean; textFailsOnce?: boolean } = {}) {
  const text = await recorded(paragraph, 'moby-1', 5)
  const audio = new EventTarget() as HTMLAudioElement
  Object.assign(audio, {
    src: '', currentTime: 0, duration: 5, ended: false, playbackRate: 1,
    pause: vi.fn(), load: vi.fn(), removeAttribute: vi.fn(),
    play: vi.fn(async () => {}),
  })
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })))
  let failures = options.textFailsOnce ? 1 : 0
  const ensure = vi.fn(async () => {
    if (failures > 0) { failures -= 1; throw new NarrationEnsureError('HTTP 503', 'http', 503) }
    return [text]
  })
  const opening = vi.fn(cue)
  // Stable across renders, as the reader's options are.
  const warmed = options.warmed === false ? [] : [text]
  const narration = { voice: 'ara', prepared: () => warmed, ensure, openingCue: { text: title, ensure: opening } }
  const h = renderHook(() => useLabListen({
    guardPlaybackRequests: true, bookId: 'moby-dick', chapterNumber: 1, audioEdition: 'original-en',
    paragraphs, followParagraphs, createAudio: () => audio, narration,
  }))
  return { h, audio, opening, ensure }
}

it('reads the title first, painting no words, then the text from its first word', async () => {
  const spoken = await recorded(title, 'title-1', 2)
  const { h, audio, opening } = await setUp(async () => [spoken])
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(audio.src).toContain('title-1-0'))
  expect(opening).toHaveBeenCalled()
  expect(h.result.current.narration.status).not.toBe('error')
  act(() => { audio.dispatchEvent(new Event('timeupdate')) })
  // The title is spoken navigation: no word of the page is painted while it plays.
  expect(h.result.current.follow).toEqual({ kind: 'none' })
  // Only the title's own word is reported, for the new reader's chapter head: "Loomings." (its third word) at 1.5 s.
  act(() => { Object.assign(audio, { currentTime: 1.5 }); audio.dispatchEvent(new Event('timeupdate')) })
  expect(h.result.current.spokenTitleWord).toBe(2)
  expect(h.result.current.follow).toEqual({ kind: 'none' })
  act(() => { Object.assign(audio, { currentTime: 2, ended: true }); audio.dispatchEvent(new Event('ended')) })
  // The element may play a downloaded copy (a blob): the player's own source names the recording.
  await waitFor(() => expect(h.result.current.src).toContain('moby-1-0'))
  expect(h.result.current.clipIndex).toBe(1)
  Object.assign(audio, { currentTime: 0, ended: false })
  act(() => { audio.dispatchEvent(new Event('timeupdate')) })
  // The trail starts at the text's first word: paragraph 0, word 0, not shifted by the title's words.
  expect(h.result.current.follow).toEqual({ kind: 'word', paragraphIndex: 0, wordIndex: 0 })
  expect(h.result.current.spokenTitleWord).toBeNull()
})

it('keeps the title out of the paragraphs and their word indexes', async () => {
  const spoken = await recorded(title, 'title-1', 2)
  const { h, audio } = await setUp(async () => [spoken])
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(audio.src).toContain('title-1-0'))
  const clips = h.result.current.clips
  const head = clips[0]
  expect(head).toMatchObject({ kind: 'paragraph', index: narrationOpeningIndex(paragraphs.length), announcement: true })
  const text = clips.filter(clip => clip.kind === 'paragraph' && !clip.announcement)
  // Exactly the chunks the chapter has without a title, from word 0.
  expect(text.map(clip => clip.kind === 'paragraph' && clip.chunk?.wordFrom)).toEqual(chunkNarrationText(paragraph).map(chunk => chunk.wordFrom))
  expect(text.every(clip => clip.kind === 'paragraph' && clip.index === 0)).toBe(true)
  expect(h.result.current.followParagraphs.map(item => item.index)).toEqual([0])
})

it('starts mid-chapter at the place, without the title', async () => {
  const spoken = await recorded(title, 'title-1', 2)
  const { h, audio, opening } = await setUp(async () => [spoken])
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 6 }) })
  await waitFor(() => expect(audio.src).toContain('moby-1-'))
  expect(audio.src).not.toContain('title-1')
  expect(opening).not.toHaveBeenCalled()
})

it('a title the Worker refuses is skipped: the text starts, with no error', async () => {
  const { h, audio, opening } = await setUp(async () => { throw new NarrationEnsureError('HTTP 404', 'http', 404) })
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(audio.src).toContain('moby-1-0'))
  expect(opening).toHaveBeenCalled()
  expect(h.result.current.narration.status).not.toBe('error')
  expect(h.result.current.playing).toBe(true)
})

it('a title whose words differ from the Worker\'s is skipped, never played', async () => {
  const other = { ...(await recorded('Chapter 1. Something else.', 'title-x', 2)) }
  const { h, audio } = await setUp(async () => [other])
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(audio.src).toContain('moby-1-0'))
  expect(audio.src).not.toContain('title-x')
  expect(h.result.current.narration.status).not.toBe('error')
})

it('the locked-phone bridge leads with a whole title, and never with a title alone', async () => {
  const spoken = await recorded(title, 'title-2', 2)
  const text = await recorded(paragraph, 'moby-2', 5)
  const textUrls = text.chunks.map(chunk => chunk.url!)
  expect(narrationBridgeUrls([text], [spoken])).toEqual(['/api/audio-file?clip=title-2-0', ...textUrls])
  expect(narrationBridgeUrls([text])).toEqual(textUrls)
  expect(narrationBridgeUrls([], [spoken])).toEqual([])
  const partial: NarrationParagraphResult = { ...spoken, status: 'partial', chunks: spoken.chunks.map(chunk => ({ ...chunk, ready: false, url: undefined })), readyChunks: 0 }
  expect(narrationBridgeUrls([text], [partial])).toEqual(textUrls)
})

it('asks for the text\'s first group beside the title; if that fails, the title still plays and the text is asked again', async () => {
  const spoken = await recorded(title, 'title-1', 2)
  const { h, audio, ensure } = await setUp(async () => [spoken], { warmed: false, textFailsOnce: true })
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(h.result.current.src).toContain('title-1-0'))
  expect((ensure.mock.calls[0] as unknown[])[0]).toEqual([0])
  act(() => { Object.assign(audio, { currentTime: 2, ended: true }); audio.dispatchEvent(new Event('ended')) })
  await waitFor(() => expect(h.result.current.src).toContain('moby-1-0'))
  expect(ensure.mock.calls.length).toBeGreaterThanOrEqual(2)
  expect(h.result.current.narration.status).not.toBe('error')
})

it('a title that is refused while the text beside it fails shows the text\'s failure, and Retry starts again', async () => {
  const { h, opening } = await setUp(async () => { throw new NarrationEnsureError('HTTP 404', 'http', 404) }, { warmed: false, textFailsOnce: true })
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(h.result.current.narration.status).toBe('error'))
  expect(h.result.current.playing).toBe(false)
  await act(async () => { h.result.current.retryNarration() })
  await waitFor(() => expect(h.result.current.src).toContain('moby-1-0'))
  expect(opening).toHaveBeenCalledTimes(2)
  expect(h.result.current.narration.status).not.toBe('error')
})
