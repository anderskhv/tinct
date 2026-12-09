// @vitest-environment jsdom
// The new reader's two-second rest between chapters (docs/design/reader-redesign NEW-BEHAVIOUR.md N-45, MOTION.md M-25):
// with `restBeforeNextChapter`, the chapter's last clip ends, the voice rests NARRATION_CHAPTER_REST_MS with the whole
// chapter in the trail, then hands off. Without it (the switch off), the hand-off is immediate, as today.
import { useState } from 'react'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NARRATION_CHAPTER_REST_MS, useLabListen } from './useLabListen'
import type { NarrationParagraphResult } from './labNarration'
import { chunkNarrationText, narrationTextForParagraph, sha256Hex } from '../narration/narrationCore'

const paragraph = 'Call me Ishmael. Some years ago, never mind how long precisely, I thought I would sail about a little.'
// Stable across renders, as the reader's are: a new array each render would re-run the player's effects.
const paragraphs = [paragraph]
const followParagraphs = [{ index: 0, text: paragraph }]
async function ready(): Promise<NarrationParagraphResult[]> {
  const tokens = narrationTextForParagraph(paragraph).split(' ')
  const chunks = chunkNarrationText(paragraph).map(chunk => ({
    ...chunk, ready: true, hash: 'moby-1-' + chunk.index,
    url: '/api/audio-file?clip=moby-1-' + chunk.index, duration: 5, timingsUsable: true,
    words: tokens.slice(chunk.wordFrom, chunk.wordTo).map((word, index, list) => ({ text: word, start: index / list.length * 5, end: (index + 1) / list.length * 5 })),
  }))
  return [{ paragraph: 0, status: 'ready', textHash: await sha256Hex(narrationTextForParagraph(paragraph)), chunkCount: chunks.length, readyChunks: chunks.length, chunks, duration: 5 * chunks.length }]
}
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

async function setUp(rest: boolean) {
  const prepared = await ready()
  const audio = new EventTarget() as HTMLAudioElement
  Object.assign(audio, {
    src: '', currentTime: 0, duration: 5, ended: false, playbackRate: 1,
    pause: vi.fn(), load: vi.fn(), removeAttribute: vi.fn(),
    play: vi.fn(async () => {}),
  })
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })))
  const completed = vi.fn(() => true)
  const ensure = vi.fn(async () => prepared)
  const narration = { voice: 'ara', prepared: () => prepared, ensure }
  const restBeforeNextChapter = rest ? () => true : undefined
  const h = renderHook(() => {
    const [chapter] = useState(1)
    return useLabListen({
      guardPlaybackRequests: true, bookId: 'moby-dick', chapterNumber: chapter, audioEdition: 'original-en',
      paragraphs, followParagraphs, createAudio: () => audio,
      narration,
      onChapterComplete: completed,
      restBeforeNextChapter,
    })
  })
  return { h, audio, completed, clips: (prepared[0] as Extract<NarrationParagraphResult, { status: 'ready' }>).chunks.length }
}
async function playToEnd(h: Awaited<ReturnType<typeof setUp>>['h'], audio: HTMLAudioElement, clips: number) {
  await act(async () => { await h.result.current.startAtPlace({ paragraphIndex: 0, wordIndex: 0 }) })
  await waitFor(() => expect(h.result.current.pending).toBe(false))
  for (let clip = 0; clip < clips; clip += 1) {
    await waitFor(() => expect(audio.src).toContain('moby-1-' + clip))
    act(() => { Object.assign(audio, { currentTime: 5, ended: true }); audio.dispatchEvent(new Event('ended')) })
  }
}

it('rests two seconds after the chapter, the whole chapter in the trail, then hands off', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const { h, audio, completed, clips } = await setUp(true)
  await playToEnd(h, audio, clips)
  await waitFor(() => expect(h.result.current.resting).toBe(true))
  expect(completed).not.toHaveBeenCalled()
  expect(h.result.current.follow).toEqual({ kind: 'word', paragraphIndex: 1, wordIndex: 0 })
  await act(async () => { await vi.advanceTimersByTimeAsync(NARRATION_CHAPTER_REST_MS - 300) })
  expect(completed).not.toHaveBeenCalled()
  await act(async () => { await vi.advanceTimersByTimeAsync(400) })
  expect(completed).toHaveBeenCalledTimes(1)
  expect(h.result.current.resting).toBe(false)
})

it('a pause during the rest holds the hand-off until the voice resumes', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const { h, audio, completed, clips } = await setUp(true)
  await playToEnd(h, audio, clips)
  await waitFor(() => expect(h.result.current.resting).toBe(true))
  act(() => { h.result.current.pause() })
  await act(async () => { await vi.advanceTimersByTimeAsync(NARRATION_CHAPTER_REST_MS * 2) })
  expect(completed).not.toHaveBeenCalled()
  await act(async () => { h.result.current.resume() })
  await waitFor(() => expect(completed).toHaveBeenCalledTimes(1))
})

it('without the option (the switch off) the hand-off is immediate', async () => {
  const { h, audio, completed, clips } = await setUp(false)
  await playToEnd(h, audio, clips)
  await waitFor(() => expect(completed).toHaveBeenCalledTimes(1))
  expect(h.result.current.resting).toBe(false)
})
