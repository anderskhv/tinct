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

  it('warms the next chapter earlier at speed: at 3x it starts three times as far from the end', async () => {
    const h = harness({ currentParagraph: 22, speed: 3 })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(h.calls.length).toBe(0)
    h.rerender({ ...h.base, currentParagraph: 23 })
    await waitFor(() => expect(h.calls.filter(call => call.chapter === 2).length).toBeGreaterThan(0))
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

// The next chapter's spoken title (owner, 9 Dec 2026: "yes chapters should be read aloud"): one cue request
// beside the opening, handed over for the locked-phone bridge; its failure never stops the opening.
it('warms the next chapter\'s spoken title once, beside its opening', async () => {
  type Request = { kind?: string; chapter: number; paragraphs: Array<{ index: number }> }
  const answer = (request: Request) => request.paragraphs.map(p => ready(p.index, 2)) as NarrationParagraphResult[]
  const kinds: Array<string | undefined> = []
  const titles: NarrationParagraphResult[][] = []
  const refusing = vi.fn(async (request: Request) => {
    kinds.push(request.kind)
    if (request.kind === 'chapter-title') throw new TypeError('title refused')
    return answer(request)
  })
  const h = harness({ currentParagraph: 31, ensureImpl: refusing as never, onPreparedTitle: (_chapter, results) => { titles.push(results) } })
  await waitFor(() => expect(kinds.filter(kind => kind === undefined).length).toBeGreaterThan(0))
  await new Promise(resolve => setTimeout(resolve, 20))
  expect(kinds.filter(kind => kind === 'chapter-title')).toHaveLength(1)
  expect(titles).toHaveLength(0)
  h.unmount()
  const warmed: number[] = []
  const second = harness({ currentParagraph: 31, ensureImpl: vi.fn(async (request: Request) => answer(request)) as never, onPreparedTitle: (chapter) => { warmed.push(chapter) } })
  await waitFor(() => expect(warmed).toEqual([2]))
  second.unmount()
  // Without the option (a reader's own book, another provider) no title is asked for.
  const plain: Array<string | undefined> = []
  const none = harness({ currentParagraph: 31, ensureImpl: vi.fn(async (request: Request) => { plain.push(request.kind); return answer(request) }) as never })
  await waitFor(() => expect(plain.length).toBeGreaterThan(0))
  expect(plain.includes('chapter-title')).toBe(false)
  none.unmount()
})
