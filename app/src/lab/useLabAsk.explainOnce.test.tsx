// @vitest-environment jsdom
/**
 * One Explain, one paid request (read-through 2, bug C, 11 Dec 2026: one real Explain sent two or three `/api/chat`
 * requests). Every call for the same words joins the request already made for them, whichever path built it, while it
 * streams and for a minute after; a closed bar and reopened selection, or a second passage, no longer starts it again;
 * a failed speculation is not retried by itself.
 */
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { EXPLAIN_DISCARD_GRACE_MS, explanationKey, useLabAsk, type UseLabAskOptions } from './useLabAsk'

vi.mock('../data/editionLoader', () => ({ loadEditionWindow: vi.fn() }))
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ session: null, likelyAuthenticated: false }) }))
vi.mock('../hooks/useVoiceSession', () => ({
  useVoiceSession: () => ({ state: 'idle', activity: 'idle', connection: 'idle', isActive: false, stop: vi.fn(), setAssistantPace: vi.fn() }),
}))
vi.mock('../utils/analytics', () => ({ trackEvent: vi.fn() }))

const PARAGRAPHS = ['Of the children of Ammon.', 'Thus saith the LORD; Hath Israel no sons?', 'Therefore, behold, the days come.']
const base: UseLabAskOptions = {
  bookId: 'bible', editionKey: 'web-en', bookTitle: 'The Bible', bookAuthor: 'Various', chapterLabel: 'Jeremiah 49', chapterNumber: 794,
  paragraphs: PARAGRAPHS, paragraphIndex: 0, signedIn: true, authToken: 'fixture', userId: null,
  voiceToolAdapter: {} as UseLabAskOptions['voiceToolAdapter'],
}
const ANSWER = 'Jeremiah 49 collects oracles against Israel’s neighbours.'
const ok = () => new Response(JSON.stringify({ content: [{ text: ANSWER }] }), { headers: { 'Content-Type': 'application/json' } })
const passage = { text: 'Hath Israel no sons?', editionKey: 'web-en', paragraphs: PARAGRAPHS, paragraphIndex: 1 }

/** A fetch that answers after `ms` (fake timers), rejecting on abort as fetch does. */
const slowFetch = (ms: number) => vi.fn().mockImplementation((_url: string, init: { signal: AbortSignal }) => new Promise((resolve, reject) => {
  if (init.signal.aborted) { reject(new DOMException('aborted', 'AbortError')); return }
  init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
  setTimeout(() => resolve(ok()), ms)
}))

afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.clearAllMocks() })

it('a tap on Explain joins the speculation still streaming for the same words: one request', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const fetcher = slowFetch(6_000); vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  const speculative = result.current.explainSelection({ ...passage, speculative: true }, vi.fn())
  await act(async () => { await vi.advanceTimersByTimeAsync(2_000) })
  // The card's own copy of the chapter (a new array, as each caller holds) and its own chapter number: the same words.
  const tapped = result.current.explainSelection({ ...passage, paragraphs: [...PARAGRAPHS], chapterNumber: 794, chapterLabel: 'Jeremiah 49' }, vi.fn())
  await act(async () => { await vi.advanceTimersByTimeAsync(6_000) })
  await expect(speculative).resolves.toBe(ANSWER)
  await expect(tapped).resolves.toBe(ANSWER)
  expect(fetcher).toHaveBeenCalledOnce()
})

it('the same words selected again while the bar closed and reopened join the speculation, not a new request', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const fetcher = slowFetch(6_000); vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  const first = result.current.explainSelection({ ...passage, speculative: true }, vi.fn())
  act(() => result.current.discardSpeculativeExplanation())
  await act(async () => { await vi.advanceTimersByTimeAsync(EXPLAIN_DISCARD_GRACE_MS / 2) })
  const again = result.current.explainSelection({ ...passage, speculative: true }, vi.fn())
  await act(async () => { await vi.advanceTimersByTimeAsync(EXPLAIN_DISCARD_GRACE_MS) })
  expect(fetcher.mock.calls[0][1].signal.aborted).toBe(false)
  const tapped = result.current.explainSelection(passage, vi.fn())
  await act(async () => { await vi.advanceTimersByTimeAsync(6_000) })
  await expect(Promise.all([first, again, tapped])).resolves.toEqual([ANSWER, ANSWER, ANSWER])
  expect(fetcher).toHaveBeenCalledOnce()
})

it('an answered speculation survives the bar closing: Explain on the same words a moment later asks nothing', async () => {
  const fetcher = vi.fn().mockImplementation(async () => ok()); vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  await act(async () => { await result.current.explainSelection({ ...passage, speculative: true }, vi.fn()) })
  act(() => result.current.discardSpeculativeExplanation())
  let answer = ''
  await act(async () => { answer = await result.current.explainSelection(passage, vi.fn()) })
  expect(answer).toBe(ANSWER)
  expect(fetcher).toHaveBeenCalledOnce()
})

it('a second passage does not push out the first one’s answer', async () => {
  const fetcher = vi.fn().mockImplementation(async () => ok()); vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  await act(async () => { await result.current.explainSelection({ ...passage, speculative: true }, vi.fn()) })
  await act(async () => { await result.current.explainSelection({ ...passage, text: 'the days come', paragraphIndex: 2, speculative: true }, vi.fn()) })
  await act(async () => { await result.current.explainSelection(passage, vi.fn()) })
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('different words, or another action on the same words, are their own request', async () => {
  const fetcher = vi.fn().mockImplementation(async () => ok()); vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  await act(async () => { await result.current.explainSelection(passage, vi.fn()) })
  await act(async () => { await result.current.explainSelection({ ...passage, intent: 'simplify' }, vi.fn()) })
  await act(async () => { await result.current.explainSelection({ ...passage, text: 'Hath Israel no sons? hath he no heir?' }, vi.fn()) })
  expect(fetcher).toHaveBeenCalledTimes(3)
})

it('a speculation that fails is not retried by itself; the tap asks once, with its one recovery', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response('bad gateway', { status: 502 })).mockImplementation(async () => ok())
  vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  await act(async () => { await expect(result.current.explainSelection({ ...passage, speculative: true }, vi.fn())).rejects.toThrow() })
  expect(fetcher).toHaveBeenCalledOnce()
  let answer = ''
  await act(async () => { answer = await result.current.explainSelection(passage, vi.fn()) })
  expect(answer).toBe(ANSWER)
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('a speculation the reader opened before it failed keeps the tap\'s one recovery', async () => {
  let fail!: (response: Response) => void
  const fetcher = vi.fn()
    .mockImplementationOnce(() => new Promise(resolve => { fail = resolve }))
    .mockImplementation(async () => ok())
  vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  const speculative = result.current.explainSelection({ ...passage, speculative: true }, vi.fn())
  await act(async () => { await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce()) })
  const tapped = result.current.explainSelection(passage, vi.fn())
  fail(new Response('bad gateway', { status: 502 }))
  await act(async () => { await expect(tapped).resolves.toBe(ANSWER) })
  await expect(speculative).resolves.toBe(ANSWER)
  expect(fetcher).toHaveBeenCalledTimes(2)
  expect(new Headers(fetcher.mock.calls[1][1].headers).get('x-tinct-retry')).toBe('1')
})

it('a failed request is forgotten, so Try again asks afresh', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new Error('dropped')).mockImplementation(async () => ok())
  vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  await act(async () => { await expect(result.current.explainSelection(passage, vi.fn())).rejects.toThrow() })
  let answer = ''
  await act(async () => { answer = await result.current.explainSelection(passage, vi.fn()) })
  expect(answer).toBe(ANSWER)
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('the key names the words, not the caller’s copy of the chapter', () => {
  const key = (text: string, extra: Partial<Parameters<typeof explanationKey>[0]> = {}) => explanationKey({ viewerId: 'u', readingAngle: undefined, aiSettings: {}, bookId: 'bible', chapterNumber: 794, editionKey: 'web-en', paragraphIndex: 1, text, ...extra })
  expect(key('Hath Israel  no\nsons?')).toBe(key(' Hath Israel no sons? '))
  expect(key('Hath Israel no sons?')).not.toBe(key('Hath Israel no sons?', { intent: 'define' }))
  expect(key('Hath Israel no sons?')).not.toBe(key('Hath Israel no sons?', { editionKey: 'bsb' }))
  expect(key('Hath Israel no sons?')).not.toBe(key('Hath Israel no sons?', { viewerId: 'other' }))
})

// Define's pressed use (Anders, 18 Dec 2026, "wrath" at Colossians 3:8 answered as verse 6's "wrath of God").
const WRATH = 'For these things’ sake the wrath of God comes. Put them all away: anger, wrath, malice.'
const defined = () => new Response(JSON.stringify({ content: [{ text: JSON.stringify({ kind: 'definition', definition: 'Noun. Rage.' }) }] }), { headers: { 'Content-Type': 'application/json' } })
const word = { text: 'wrath', intent: 'define' as const, editionKey: 'web-en', paragraphs: [WRATH], paragraphIndex: 0 }
const FIRST = 'For these things’ sake the [[wrath]] of God comes.'
const SECOND = 'Put them all away: anger, [[wrath]], malice.'

it('the key tells two uses of one word in a paragraph apart', () => {
  const key = (inSentence?: string) => explanationKey({ viewerId: 'u', readingAngle: undefined, aiSettings: {}, bookId: 'bible', chapterNumber: 1, editionKey: 'web-en', paragraphIndex: 0, text: 'wrath', intent: 'define', inSentence })
  expect(key(FIRST)).not.toBe(key(SECOND))
  expect(key(FIRST)).toBe(key(FIRST))
  expect(key(FIRST)).not.toBe(key())
})

it('Define sends the pressed use, and the same word pressed elsewhere in the paragraph is its own request', async () => {
  const fetcher = vi.fn().mockImplementation(async () => defined()); vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  await act(async () => { await result.current.explainSelection({ ...word, inSentence: SECOND }, vi.fn()) })
  await act(async () => { await result.current.explainSelection({ ...word, inSentence: FIRST }, vi.fn()) })
  // The same use again within the minute joins its answer.
  await act(async () => { await result.current.explainSelection({ ...word, inSentence: SECOND }, vi.fn()) })
  expect(fetcher).toHaveBeenCalledTimes(2)
  const sent = fetcher.mock.calls.map(call => JSON.parse(call[1].body).companion)
  expect(sent.map(companion => [companion.intent, companion.selection, companion.inSentence])).toEqual([['define', 'wrath', SECOND], ['define', 'wrath', FIRST]])
})

it('a Define without a pressed use (a typed word), and every other action, sends none', async () => {
  const fetcher = vi.fn().mockImplementation(async () => defined()); vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk(base))
  await act(async () => { await result.current.explainSelection(word, vi.fn()) })
  await act(async () => { await result.current.explainSelection({ ...passage, inSentence: SECOND }, vi.fn()) })
  const sent = fetcher.mock.calls.map(call => JSON.parse(call[1].body).companion)
  expect(sent.map(companion => companion.intent)).toEqual(['define', 'explain'])
  for (const companion of sent) expect('inSentence' in companion).toBe(false)
})

it('a Define card handed to Chat is kept as "Define “wrath”." over its definition, never as JSON (Anders, 18 Dec 2026)', () => {
  const { result } = renderHook(() => useLabAsk(base))
  act(() => result.current.keepExplanation('wrath', '```json\n{"kind":"definition","definition":"Noun. Rage."}\n```', 0))
  act(() => result.current.keepExplanation('Hath Israel no sons?', 'A taunt: Israel has heirs.', 1))
  expect(result.current.turns.map(item => [item.role, item.content, item.highlightedText ?? null, item.shownExplanation])).toEqual([
    ['user', 'Define “wrath”.', 'wrath', true], ['assistant', 'Noun. Rage.', null, true],
    ['user', 'Explain this passage.', 'Hath Israel no sons?', true], ['assistant', 'A taunt: Israel has heirs.', null, true],
  ])
})
