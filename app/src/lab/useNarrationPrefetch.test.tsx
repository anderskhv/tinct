// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNarrationPrefetch, NARRATION_PREFETCH_PARAGRAPHS } from './useNarrationPrefetch'
import type { NarrationParagraphResult, NarrationParagraphState } from './labNarration'

function ready(index: number, readyChunks: number, chunkCount = 2): NarrationParagraphState {
  return {
    paragraph: index, status: readyChunks >= chunkCount ? 'ready' : readyChunks > 0 ? 'partial' : 'pending',
    textHash: `h${index}`, chunkCount, readyChunks,
    chunks: Array.from({ length: chunkCount }, (_, c) => ({ index: c, wordFrom: c * 5, wordTo: c * 5 + 5, ready: c < readyChunks })),
  }
}

function harness(overrides: Partial<Parameters<typeof useNarrationPrefetch>[0]> = {}) {
  const calls: Array<{ chapter: number; indexes: number[]; mode?: string; token?: string | null }> = []
  const progress = new Map<number, number>()
  const ensureImpl = vi.fn(async (request: { chapter: number; paragraphs: Array<{ index: number }>; mode?: 'next' | 'all' }, options?: { authToken?: string | null }) => {
    calls.push({ chapter: request.chapter, indexes: request.paragraphs.map(p => p.index), mode: request.mode, token: options?.authToken })
    // Each round lands one chunk of the first incomplete paragraph.
    const key = (index: number) => request.chapter * 100 + index
    const first = request.paragraphs.find(p => (progress.get(key(p.index)) ?? 0) < 2)
    if (first) progress.set(key(first.index), (progress.get(key(first.index)) ?? 0) + 1)
    return request.paragraphs.map(p => ready(p.index, progress.get(key(p.index)) ?? 0)) as NarrationParagraphResult[]
  })
  const base = {
    active: true, voice: 'a', bookId: 'odyssey', editionKey: 'original-en', chapter: 1, nextChapter: 2,
    paragraphCount: 32, currentParagraph: 0, authToken: 'tok', ensureImpl: ensureImpl as never,
    ...overrides,
  }
  const hook = renderHook((props: typeof base) => useNarrationPrefetch(props), { initialProps: base })
  return { ...hook, calls, ensureImpl, base }
}

afterEach(() => cleanup())

describe('useNarrationPrefetch', () => {
  it('does not warm the current chapter during silent reading', async () => {
    const h = harness()
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(h.calls.length).toBe(0)
  })

  it('warms the next chapter only when the reader nears the end, once', async () => {
    const h = harness({ currentParagraph: 10 })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(h.calls.length).toBe(0)
    h.rerender({ ...h.base, currentParagraph: 30 })
    await waitFor(() => expect(h.calls.filter(call => call.chapter === 2).length).toBe(6))
    h.rerender({ ...h.base, currentParagraph: 31 })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(h.calls.filter(call => call.chapter === 2).length).toBe(6)
  })

  it('asks for the next chapter’s announcement once, after its first sentences’ first answer, and keeps it', async () => {
    const answer = [{ paragraph: 0, status: 'ready', textHash: 'cue', chunkCount: 1, readyChunks: 1, chunks: [] }] as unknown as NarrationParagraphResult[]
    let callsBefore = -1
    const h = harness({ currentParagraph: 30 })
    const announce = vi.fn(async () => { callsBefore = h.calls.length; return answer })
    const onAnnouncement = vi.fn()
    h.rerender({ ...h.base, nextChapter: 3, currentParagraph: 30, announce, onAnnouncement } as never)
    await waitFor(() => expect(onAnnouncement).toHaveBeenCalledWith(3, answer))
    // Right after the first answer for the chapter's opening, before any further round.
    expect(callsBefore).toBe(h.calls.filter(call => call.chapter === 2).length + 1)
    await waitFor(() => expect(h.calls.filter(call => call.chapter === 3).length).toBeGreaterThan(2))
    expect(announce).toHaveBeenCalledTimes(1)
    expect(announce).toHaveBeenCalledWith(3, expect.any(AbortSignal), 'tok')
  })

  it('warms the next chapter earlier at speed: at 3x it starts three times as far from the end', async () => {
    const h = harness({ currentParagraph: 22, speed: 3 })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(h.calls.length).toBe(0)
    h.rerender({ ...h.base, currentParagraph: 23 })
    await waitFor(() => expect(h.calls.filter(call => call.chapter === 2).length).toBeGreaterThan(0))
  })

  it('goes on past the opening as the chapter heard runs out: both together never over the window', async () => {
    vi.useFakeTimers()
    try {
      const made = new Set<number>()
      const onPrepared = vi.fn()
      const ensureImpl = vi.fn(async (request: { paragraphs: Array<{ index: number }> }) => {
        // Forty paragraphs of 8 seconds, one made a round.
        const next = request.paragraphs.find(p => p.index < 40 && !made.has(p.index))
        if (next) made.add(next.index)
        return request.paragraphs.map(({ index }) => index >= 40 ? { paragraph: index, status: 'failed', textHash: '', reason: 'unknown_paragraph' } : {
          paragraph: index, status: made.has(index) ? 'ready' : 'pending', textHash: `h${index}`, chunkCount: 1, readyChunks: made.has(index) ? 1 : 0,
          chunks: [{ index: 0, wordFrom: 0, wordTo: 5, ready: made.has(index), duration: 8 }],
        }) as NarrationParagraphResult[]
      })
      const h = harness({ currentParagraph: 31, remainingSeconds: 100, ensureImpl: ensureImpl as never, onPrepared })
      await vi.advanceTimersByTimeAsync(10_000)
      // The opening as before, and no more while the chapter heard fills the window by itself.
      expect([...made]).toEqual([0, 1, 2])
      for (const remainingSeconds of [60, 40, 20, 5]) {
        h.rerender({ ...h.base, remainingSeconds })
        await vi.advanceTimersByTimeAsync(5_000)
        expect(remainingSeconds + (made.size - 1) * 8).toBeLessThan(90)
        expect(remainingSeconds + made.size * 8).toBeGreaterThanOrEqual(90)
      }
      expect([...made]).toEqual([...made].sort((a, b) => a - b))
      expect((onPrepared.mock.calls.at(-1)![1] as NarrationParagraphResult[]).filter(result => result.status === 'ready')).toHaveLength(made.size)
      // A pause makes nothing; Play goes on from there, and the opening is not asked for again.
      const paused = made.size
      h.rerender({ ...h.base, active: false, remainingSeconds: 5 })
      await vi.advanceTimersByTimeAsync(5_000)
      expect(made.size).toBe(paused)
      const before = ensureImpl.mock.calls.length
      h.rerender({ ...h.base, active: true, remainingSeconds: 0 })
      await vi.advanceTimersByTimeAsync(5_000)
      expect(made.size * 8).toBeGreaterThanOrEqual(90)
      expect((made.size - 1) * 8).toBeLessThan(90)
      expect(ensureImpl.mock.calls.slice(before).every(([request]) => request.paragraphs[0].index >= paused)).toBe(true)
      // The reader stops: nothing more is made.
      const size = made.size
      h.rerender({ ...h.base, active: false, remainingSeconds: 0 })
      await vi.advanceTimersByTimeAsync(60_000)
      expect(made.size).toBe(size)
    } finally { vi.useRealTimers() }
  })

  it('waits while the player has three requests out, and counts as one itself', async () => {
    vi.useFakeTimers()
    try {
      let out = 3
      const requestRef = { current: 0 }
      let answer = () => {}
      const ensureImpl = vi.fn(async () => { await new Promise<void>(resolve => { answer = resolve }); return [ready(0, 2), ready(1, 2), ready(2, 2)] })
      const h = harness({ currentParagraph: 31, ensureImpl: ensureImpl as never, requestsOut: () => out, requestRef })
      await vi.advanceTimersByTimeAsync(5_000)
      expect(ensureImpl).not.toHaveBeenCalled()
      out = 2
      await vi.advanceTimersByTimeAsync(500)
      expect(ensureImpl).toHaveBeenCalledTimes(1)
      expect(requestRef.current).toBe(1)
      answer()
      await vi.advanceTimersByTimeAsync(100)
      expect(requestRef.current).toBe(0)
      h.unmount()
    } finally { vi.useRealTimers() }
  })

  it('does nothing when the pilot is off or no voice is known', async () => {
    const off = harness({ active: false })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(off.calls.length).toBe(0)
    const noVoice = harness({ voice: null })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(noVoice.calls.length).toBe(0)
  })

  it('does not call the Worker for a reader without a session token', async () => {
    const h = harness({ authToken: null, readToken: async () => null } as never)
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(h.calls.length).toBe(0)
  })

  it('stops on a failure and aborts on unmount', async () => {
    const calls: number[] = []
    const failing = vi.fn(async (request: { paragraphs: Array<{ index: number }> }) => {
      calls.push(request.paragraphs.length)
      return [{ paragraph: 0, status: 'failed', reason: 'budget_exhausted' }] as NarrationParagraphResult[]
    })
    const h = harness({ currentParagraph: 31, ensureImpl: failing as never })
    await waitFor(() => expect(calls.length).toBe(1))
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(calls.length).toBe(1)
    h.unmount()
  })
})

it('warms by remaining listening time even when many short paragraphs remain', async () => {
 const h=harness({currentParagraph:10,remainingSeconds:45})
 await waitFor(()=>expect(h.calls.length).toBeGreaterThan(0))
})
it('hands metadata and the first two audio downloads to the next chapter', async () => {
 const onPrepared=vi.fn()
 const fetcher=vi.fn(async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}))
 vi.stubGlobal('fetch',fetcher)
 const results=[{...ready(0,2),chunks:[0,1].map(index=>({index,wordFrom:index*5,wordTo:index*5+5,ready:true,url:'/api/audio-file?clip='+index,duration:30}))}]
 const h=harness({currentParagraph:31,onPrepared,ensureImpl:vi.fn(async()=>results) as never})
 await waitFor(()=>expect(onPrepared).toHaveBeenCalledWith(2,results))
 await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(2))
 expect(fetcher.mock.calls[0][0]).toBe('/api/audio-file?clip=0')
 h.unmount();vi.unstubAllGlobals()
})

it('prepares the next opening with mobile-network headroom, without waiting for the final minute', async()=>{
 const h=harness({currentParagraph:10,remainingSeconds:120})
 await waitFor(()=>expect(h.calls.length).toBeGreaterThan(0))
})
it('recovers from one interrupted preparation request before the chapter ends', async()=>{
 const results=[ready(0,2),ready(1,2),ready(2,2)]
 const ensure=vi.fn().mockRejectedValueOnce(new TypeError('Network interrupted')).mockResolvedValue(results)
 const h=harness({currentParagraph:31,ensureImpl:ensure as never})
 await waitFor(()=>expect(ensure).toHaveBeenCalledTimes(2),{timeout:2000})
 h.unmount()
})
