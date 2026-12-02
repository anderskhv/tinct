import { afterEach, describe, expect, it, vi } from 'vitest'
import { ownCatchUpPlan } from './ownCatchUp'
import { buildOwnBookSummary, ownBookSummaryJob, OWN_BOOK_SUMMARY_CONCURRENCY, resetOwnBookSummaryJobs, startOwnBookSummary, type OwnBookSummaryState } from './ownBookSummary'
import type { UserBookChapter } from './userEdition'
import { handleOwnCatchUp, OWN_BOOK_NOTE_SYSTEM_PROMPT, type OwnCatchUpDeps, type OwnCatchUpEnv } from '../../worker/routes/ownCatchUp'
import { fakeUserBooksBucket } from '../../worker/fakeUserBooksBucket'

/**
 * The whole book's Summary on an own book (2 Dec 2026: a 57-chapter EPUB showed "Chapter 18 of 57" and took
 * minutes), against the real Worker route: fake private bucket, a stub model that takes its time. No request
 * leaves the test.
 */

const USER = '11111111-1111-4111-8111-111111111111'
const SHA = 'ab12cd34ef56ab12cd34ef56'.padEnd(64, '0')
const HEX = SHA.slice(0, 24)

/** A 57-chapter, roughly 60,000-word non-fiction book, as Anders uploaded. */
function longBook(count = 57): UserBookChapter[] {
  return Array.from({ length: count }, (_, i) => ({
    number: i + 1, title: `Chapter ${i + 1}`,
    paragraphs: Array.from({ length: 10 }, (_, p) => Array.from({ length: 105 }, (_, w) => `c${i + 1}p${p}w${w % 50}`).join(' ')),
  }))
}
const wholeBook = (chapters: UserBookChapter[]) => {
  const last = chapters[chapters.length - 1]
  return ownCatchUpPlan({ chapters, chapterNumber: last.number, paragraphIndex: last.paragraphs.length - 1, completed: true })
}
const chapterOf = (content: string) => Number(/Chapter: Mine, Chapter (\d+)\./.exec(content)?.[1] ?? /Chapter (\d+)\./.exec(content)?.[1])

type Model = (payload: Record<string, unknown>) => Promise<Response>
const entry = (summary: string) => Response.json({ content: [{ type: 'tool_use', name: 'write_entry', input: { nothing_to_summarise: false, summary } }], stop_reason: 'tool_use', usage: { input_tokens: 10, output_tokens: 5 } })

function world(model: Model, deps: Partial<OwnCatchUpDeps> = {}) {
  const userBooks = fakeUserBooksBucket()
  userBooks.objects.set(`u/${USER}/${'1'.repeat(32)}`, {
    key: `u/${USER}/${'1'.repeat(32)}`, bytes: new Uint8Array(10), uploaded: new Date('2026-10-01T00:00:00Z'),
    customMetadata: { name: 'Mine.epub', title: 'Mine', author: '', type: 'epub', sha256: SHA, createdAt: '2026-10-01T00:00:00.000Z' },
  })
  const env = { ANTHROPIC_API_KEY: 'k', USER_BOOKS: userBooks.bucket } as unknown as OwnCatchUpEnv
  const ctx = { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext
  const calls: Array<{ kind: 'note' | 'overview'; chapter?: number; content: string }> = []
  let inFlight = 0
  let maxInFlight = 0
  const requests: Array<{ method: string; body: Record<string, unknown> | null }> = []
  const fetchImpl = async (url: string, init: RequestInit) => {
    requests.push({ method: String(init.method), body: init.body ? JSON.parse(String(init.body)) : null })
    return handleOwnCatchUp(new Request(new URL(url, 'https://tinct.app'), init), env, ctx, {
      verifyUser: async () => ({ id: USER }),
      checkRateLimit: async () => true,
      reserveGuestSpend: async () => true,
      allowsAi: async () => true,
      ...deps,
      fetchAnthropic: async payload => {
        const content = (payload.messages as Array<{ content: string }>)[0].content
        const kind = payload.system === OWN_BOOK_NOTE_SYSTEM_PROMPT ? 'note' : 'overview'
        calls.push({ kind, ...(kind === 'note' ? { chapter: chapterOf(content) } : {}), content })
        inFlight++
        maxInFlight = Math.max(maxInFlight, inFlight)
        try { return await model(payload) } finally { inFlight-- }
      },
    })
  }
  return { userBooks, calls, requests, fetchImpl, maxInFlight: () => maxInFlight }
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
/** Notes answer `Note N.`, the overview `Overview of K notes.`; each takes `latency` ms. */
const steadyModel = (latency: (chapter: number) => number = () => 0): Model => async payload => {
  const content = (payload.messages as Array<{ content: string }>)[0].content
  if (payload.system === OWN_BOOK_NOTE_SYSTEM_PROMPT) {
    const chapter = chapterOf(content)
    await wait(latency(chapter))
    return entry(`Note ${chapter}.`)
  }
  return entry(`Overview of ${content.split('\n\n').filter(line => /^Chapter \d+: /.test(line)).length} notes.`)
}

afterEach(() => { vi.restoreAllMocks(); resetOwnBookSummaryJobs() })

describe('whole-book Summary: one note per chapter, side by side, then one overview', () => {
  it('summarises a 57-chapter book with one model call per chapter plus one, never more than OWN_BOOK_SUMMARY_CONCURRENCY at once', async () => {
    const chapters = longBook()
    expect(chapters.flatMap(c => c.paragraphs).join(' ').split(' ').length).toBeGreaterThan(59_000)
    const w = world(steadyModel(chapter => 5 + (chapter * 7) % 11))
    const result = await buildOwnBookSummary({ bookHex: HEX, bookTitle: 'Mine', steps: wholeBook(chapters), token: 'reader', fetchImpl: w.fetchImpl })
    expect(result.phase).toBe('ok')
    expect(result.overview).toBe('Overview of 57 notes.')
    expect(result.failed).toEqual([])
    expect(w.calls.filter(call => call.kind === 'note')).toHaveLength(57)
    expect(w.calls.filter(call => call.kind === 'overview')).toHaveLength(1)
    expect(w.maxInFlight()).toBe(OWN_BOOK_SUMMARY_CONCURRENCY)
    // Each note is asked for from its chapter alone: no recap carried from one call to the next.
    expect(w.calls.every(call => !call.content.includes('Recap so far'))).toBe(true)
  })

  it('is done in a fraction of the one-after-another time (stub latency 20–40 ms per chapter)', async () => {
    const chapters = longBook()
    const latency = (chapter: number) => 20 + (chapter * 13) % 21
    const sequential = chapters.reduce((sum, c) => sum + latency(c.number), 0)
    const w = world(steadyModel(latency))
    let first = 0
    const started = Date.now()
    const result = await buildOwnBookSummary({
      bookHex: HEX, steps: wholeBook(chapters), token: 'reader', fetchImpl: w.fetchImpl,
      onUpdate: state => { if (!first && Object.keys(state.notes).length) first = Date.now() - started },
    })
    const done = Date.now() - started
    expect(result.phase).toBe('ok')
    expect(sequential).toBeGreaterThan(1_500)
    expect(done).toBeLessThan(sequential / 2)
    expect(first).toBeLessThan(200)
  })

  it('asks in reading order and keeps the overview in reading order, whatever order the notes finish in', async () => {
    const chapters = longBook(12)
    // Later chapters answer first.
    const w = world(steadyModel(chapter => (13 - chapter) * 3))
    const updates: OwnBookSummaryState[] = []
    const result = await buildOwnBookSummary({ bookHex: HEX, steps: wholeBook(chapters), token: 'reader', fetchImpl: w.fetchImpl, onUpdate: state => updates.push(state) })
    expect(result.phase).toBe('ok')
    const asked = w.requests.filter(r => r.body?.kind === 'note').map(r => r.body!.chapter)
    expect(asked).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
    const overview = w.requests.find(r => r.body?.kind === 'overview')!.body!
    expect((overview.notes as Array<{ chapter: number }>).map(n => n.chapter)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
    // Partial results: the notes arrive one by one, each update holding more than the last.
    const counts = updates.map(state => Object.keys(state.notes).length)
    expect(counts.filter((n, i) => i > 0 && n > counts[i - 1]).length).toBeGreaterThanOrEqual(11)
    expect(updates.filter(state => state.phase === 'loading' && Object.keys(state.notes).length > 0 && state.overview === null).length).toBeGreaterThan(0)
  })

  it('opened again, reads everything back: one lookup, no model call', async () => {
    const w = world(steadyModel())
    const steps = wholeBook(longBook(20))
    await buildOwnBookSummary({ bookHex: HEX, steps, token: 'reader', fetchImpl: w.fetchImpl })
    w.calls.length = 0
    w.requests.length = 0
    const again = await buildOwnBookSummary({ bookHex: HEX, steps, token: 'reader', fetchImpl: w.fetchImpl })
    expect(again.overview).toBe('Overview of 20 notes.')
    expect(w.calls).toEqual([])
    expect(w.requests.map(r => r.method)).toEqual(['GET'])
  })

  it('one chapter the model keeps failing is asked for once more, then left out and named; the rest still make the Summary', async () => {
    const w = world(async payload => {
      const content = (payload.messages as Array<{ content: string }>)[0].content
      if (payload.system === OWN_BOOK_NOTE_SYSTEM_PROMPT && chapterOf(content) === 9) return Response.json({ error: 'overloaded' }, { status: 500 })
      return steadyModel()(payload)
    })
    const sleep = vi.fn(async () => {})
    const result = await buildOwnBookSummary({ bookHex: HEX, steps: wholeBook(longBook(20)), token: 'reader', fetchImpl: w.fetchImpl, sleep })
    expect(result.phase).toBe('ok')
    expect(result.failed).toEqual([9])
    expect(result.overview).toBe('Overview of 19 notes.')
    expect(w.calls.filter(call => call.chapter === 9)).toHaveLength(2)
    const overview = w.requests.find(r => r.body?.kind === 'overview')!.body!
    expect(overview.partial).toBe(true)
  })

  it('a chapter that fails once and then answers is not left out', async () => {
    let failedOnce = false
    const w = world(async payload => {
      const content = (payload.messages as Array<{ content: string }>)[0].content
      if (payload.system === OWN_BOOK_NOTE_SYSTEM_PROMPT && chapterOf(content) === 4 && !failedOnce) { failedOnce = true; return Response.json({ content: [], stop_reason: 'max_tokens' }) }
      return steadyModel()(payload)
    })
    const result = await buildOwnBookSummary({ bookHex: HEX, steps: wholeBook(longBook(8)), token: 'reader', fetchImpl: w.fetchImpl, sleep: async () => {} })
    expect(result).toMatchObject({ phase: 'ok', failed: [], overview: 'Overview of 8 notes.' })
  })

  it('the allowance running out stops the run, keeps every note written, and a later run asks only for the rest', async () => {
    let allowed = 10
    const w = world(steadyModel(() => 2), { allowsAi: async () => allowed-- > 0 })
    const steps = wholeBook(longBook(20))
    const result = await buildOwnBookSummary({ bookHex: HEX, steps, token: 'reader', fetchImpl: w.fetchImpl })
    expect(result.phase).toBe('error')
    expect(result.error).toMatchObject({ status: 402, allowanceUsed: true })
    const written = Object.keys(result.notes).length
    expect(written).toBe(10)
    expect(w.calls.filter(call => call.kind === 'overview')).toHaveLength(0)
    allowed = Infinity
    w.calls.length = 0
    const again = await buildOwnBookSummary({ bookHex: HEX, steps, token: 'reader', fetchImpl: w.fetchImpl })
    expect(again.phase).toBe('ok')
    expect(w.calls.filter(call => call.kind === 'note')).toHaveLength(20 - written)
  })

  it('cancelled, it starts no more chapters; what was written stays, and the next run picks up from there', async () => {
    const w = world(steadyModel(() => 5))
    const steps = wholeBook(longBook(30))
    let stop = false
    const result = await buildOwnBookSummary({
      bookHex: HEX, steps, token: 'reader', fetchImpl: w.fetchImpl, cancelled: () => stop,
      onUpdate: state => { if (Object.keys(state.notes).length >= 3) stop = true },
    })
    expect(result.phase).toBe('error')
    const asked = w.calls.length
    // The chapters already in flight finish; no new ones start.
    expect(asked).toBeLessThanOrEqual(3 + OWN_BOOK_SUMMARY_CONCURRENCY)
    w.calls.length = 0
    const again = await buildOwnBookSummary({ bookHex: HEX, steps, token: 'reader', fetchImpl: w.fetchImpl })
    expect(again.phase).toBe('ok')
    expect(w.calls.filter(call => call.kind === 'note')).toHaveLength(30 - asked)
  })
})

describe('the run outlives the card', () => {
  it('one run per book: starting it again while it runs returns the same run, and nothing is asked for twice', async () => {
    const w = world(steadyModel(() => 3))
    const steps = wholeBook(longBook(16))
    const input = { bookHex: HEX, steps, readToken: async () => 'reader', fetchImpl: w.fetchImpl }
    const first = startOwnBookSummary(input)
    const seen: number[] = []
    const unsubscribe = first.subscribe(state => seen.push(Object.keys(state.notes).length))
    await vi.waitFor(() => expect(seen.some(n => n > 0)).toBe(true))
    // The card closes: it only stops listening.
    unsubscribe()
    expect(startOwnBookSummary(input)).toBe(first)
    const state = await first.done
    expect(state.phase).toBe('ok')
    expect(ownBookSummaryJob(HEX)?.state().overview).toBe('Overview of 16 notes.')
    expect(w.calls.filter(call => call.kind === 'note')).toHaveLength(16)
    // Opened again later: the finished run, no new one.
    expect(startOwnBookSummary(input)).toBe(first)
    expect(w.calls).toHaveLength(17)
  })

  it('a run that stopped is followed by a new one seeded with its notes, even when the account cannot be reached', async () => {
    let offline = false
    let allowed = 5
    const w = world(steadyModel(), { allowsAi: async () => allowed-- > 0 })
    const fetchImpl = async (url: string, init: RequestInit) => {
      if (offline && init.method === 'GET') throw new Error('offline')
      return w.fetchImpl(url, init)
    }
    const steps = wholeBook(longBook(10))
    const input = { bookHex: HEX, steps, readToken: async () => 'reader', fetchImpl, concurrency: 1 }
    const first = await startOwnBookSummary(input).done
    expect(first.phase).toBe('error')
    expect(Object.keys(first.notes)).toHaveLength(5)
    offline = true
    allowed = Infinity
    w.calls.length = 0
    const second = await startOwnBookSummary(input).done
    expect(second.phase).toBe('ok')
    expect(w.calls.filter(call => call.kind === 'note').map(call => call.chapter)).toEqual([6, 7, 8, 9, 10])
  })
})
