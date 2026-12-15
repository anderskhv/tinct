import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleLabChat, settleGuestHold } from './worker/routes/chat'
import { AI_RESTING_TYPE, type GuestSpendHold } from './worker/lib/aiSpend'

/**
 * Signed-out chat makes two Durable Object calls before the provider: the
 * rate-limit hit and the guest spend reservation. They now run alongside
 * each other (time to first text, 14 Oct 2026). What the reader sees must not
 * change: rate-limited still answers 429 ahead of an empty budget or a bad
 * body, an empty budget still answers 503, and a reservation made for a
 * request the limiter then refused is given back. No provider is called:
 * fetch is stubbed throughout.
 */

const context = { bookTitle: 'The Bible', bookAuthor: 'Various', chapterLabel: 'Jeremiah 37', paragraphs: ['Zedekiah the king.'], paragraphIndex: 0 }

function request(body: unknown) {
  return new Request('https://tinct.app/api/lab-chat', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
  })
}
const ask = () => request({ companion: { intent: 'ask', context }, messages: [{ role: 'user', content: 'Who is Zedekiah?' }] })

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(r => { resolve = r })
  return { promise, resolve }
}

function harness() {
  const pending: Promise<unknown>[] = []
  const ctx = { waitUntil: vi.fn((promise: Promise<unknown>) => { pending.push(Promise.resolve(promise)) }) } as unknown as ExecutionContext
  const provider = vi.fn(async () => Response.json({ content: [{ text: 'The last king of Judah.' }], usage: { input_tokens: 1, output_tokens: 1 } }))
  vi.stubGlobal('fetch', provider)
  const release = vi.fn(async () => {})
  const settle = vi.fn(async () => {})
  return { ctx, pending, provider, release, settle, hold: (granted: boolean) => vi.fn(async (): Promise<GuestSpendHold | null> => granted ? { release, settle } : null) }
}

afterEach(() => { vi.unstubAllGlobals() })

describe('signed-out chat: rate limit and spend reservation', () => {
  it('starts the spend reservation before the rate-limit check has answered', async () => {
    const { ctx, provider, release, settle } = harness()
    const rate = deferred<boolean>()
    const order: string[] = []
    const rateLimit = vi.fn(() => { order.push('rate'); return rate.promise })
    const hold = vi.fn(async (): Promise<GuestSpendHold | null> => { order.push('hold'); return { release, settle } })
    const answered = handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, rateLimit, undefined, hold)
    await vi.waitFor(() => expect(hold).toHaveBeenCalledTimes(1))
    expect(order).toEqual(['rate', 'hold'])
    expect(provider).not.toHaveBeenCalled()
    rate.resolve(true)
    const response = await answered
    expect(response.status).toBe(200)
    expect(provider).toHaveBeenCalledTimes(1)
    expect(release).not.toHaveBeenCalled()
  })

  it('rate-limited: answers 429, gives the reservation back and never calls the provider', async () => {
    const { ctx, pending, provider, release, hold } = harness()
    const holder = hold(true)
    const response = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => false, undefined, holder)
    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ error: 'Give it a few seconds.' })
    await Promise.all(pending)
    expect(release).toHaveBeenCalledTimes(1)
    expect(provider).not.toHaveBeenCalled()
  })

  it('rate-limited and over budget: 429 wins, as when the limit was checked first', async () => {
    const { ctx, provider, release, hold } = harness()
    const response = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => false, undefined, hold(false))
    expect(response.status).toBe(429)
    expect(release).not.toHaveBeenCalled()
    expect(provider).not.toHaveBeenCalled()
  })

  it('rate-limited with a bad body: still 429, and nothing is reserved', async () => {
    const { ctx, provider, hold } = harness()
    const holder = hold(true)
    const response = await handleLabChat(request({ companion: { intent: 'nonsense' } }), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => false, undefined, holder)
    expect(response.status).toBe(429)
    expect(holder).not.toHaveBeenCalled()
    expect(provider).not.toHaveBeenCalled()
  })

  it('a bad body within the rate limit keeps its own error', async () => {
    const { ctx, hold } = harness()
    const response = await handleLabChat(request({ companion: { intent: 'nonsense' } }), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => true, undefined, hold(true))
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Invalid companion request' })
  })

  it('over budget within the rate limit: answers 503 AI resting and never calls the provider', async () => {
    const { ctx, provider, release, hold } = harness()
    const response = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => true, undefined, hold(false))
    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ error: { type: AI_RESTING_TYPE } })
    expect(release).not.toHaveBeenCalled()
    expect(provider).not.toHaveBeenCalled()
  })

  it('without a releasable hold the check stays first: a rate-limited request reserves nothing', async () => {
    const { ctx, provider } = harness()
    const reserve = vi.fn(async () => true)
    const response = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => false, reserve)
    expect(response.status).toBe(429)
    expect(reserve).not.toHaveBeenCalled()
    expect(provider).not.toHaveBeenCalled()
  })
})

describe('signed-out chat: the hold settles to the real cost (9 Dec 2026)', () => {
  const sse = (type: string, data: Record<string, unknown>) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`

  it('a finished answer keeps only its metered cost', async () => {
    const { ctx, pending, release, settle, hold } = harness()
    const response = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => true, undefined, hold(true))
    expect(response.status).toBe(200)
    await Promise.all(pending)
    expect(settle).toHaveBeenCalledTimes(1)
    const actual = (settle.mock.calls[0] as unknown as [number])[0]
    expect(actual).toBeGreaterThan(0)
    expect(actual).toBeLessThan(100) // 1 input and 1 output token: about $0.00001, against a hold of several cents
    expect(release).not.toHaveBeenCalled()
  })

  it('a streamed answer settles only once its stream has metered its usage', async () => {
    const { ctx, pending, settle, hold } = harness()
    const encoder = new TextEncoder()
    let finish!: () => void
    const finished = new Promise<void>(resolve => { finish = resolve })
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(sse('message_start', { message: { id: 'm', usage: { input_tokens: 1000, output_tokens: 1 } } })))
        controller.enqueue(encoder.encode(sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })))
        controller.enqueue(encoder.encode(sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'The last king of Judah.' } })))
        await finished
        controller.enqueue(encoder.encode(sse('content_block_stop', { index: 0 })))
        controller.enqueue(encoder.encode(sse('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 200 } })))
        controller.enqueue(encoder.encode(sse('message_stop', {})))
        controller.close()
      },
    })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(stream, { headers: { 'content-type': 'text/event-stream' } })))
    const body = { stream: true, companion: { intent: 'ask', context }, messages: [{ role: 'user', content: 'Who is Zedekiah?' }] }
    const response = await handleLabChat(request(body), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => true, undefined, hold(true))
    expect(response.status).toBe(200)
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(settle).not.toHaveBeenCalled()
    finish()
    await response.text()
    await Promise.all(pending)
    expect(settle).toHaveBeenCalledTimes(1)
    expect((settle.mock.calls[0] as unknown as [number])[0]).toBeGreaterThan(0)
  })

  it('a call that fails before any usage gives the whole hold back', async () => {
    const { ctx, pending, settle, hold } = harness()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('connection reset') }))
    const response = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => true, undefined, hold(true))
    expect(response.status).toBeGreaterThanOrEqual(500)
    await Promise.all(pending)
    expect(settle).toHaveBeenCalledWith(0)
  })

  it('names the refusal: a full guest day, or a ceiling that could not be checked', async () => {
    const { ctx } = harness()
    const full = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => true, undefined, async (_units, onRefused) => { onRefused?.('guest_ceiling'); return null })
    expect(await full.json()).toEqual({ type: 'error', error: { type: AI_RESTING_TYPE, message: 'Free AI for guests is used up for today. Sign in to keep going.', cause: 'guest_ceiling' } })
    const unchecked = await handleLabChat(ask(), { ANTHROPIC_API_KEY: 'k' }, ctx, async () => true, undefined, async () => { throw new Error('coordinator down') })
    expect(await unchecked.json()).toMatchObject({ error: { type: AI_RESTING_TYPE, message: 'AI is resting — try again later.', cause: 'ceiling_unavailable' } })
  })

  it('waits for work queued while it waits before settling', async () => {
    let late!: () => void
    const work: Promise<unknown>[] = [Promise.resolve().then(() => { work.push(new Promise<void>(resolve => { late = resolve })) })]
    const settled = vi.fn(async () => {})
    const done = settleGuestHold({ release: vi.fn(), settle: settled }, work, () => 42)
    await new Promise(resolve => setTimeout(resolve, 5))
    expect(settled).not.toHaveBeenCalled()
    late()
    await done
    expect(settled).toHaveBeenCalledWith(42)
  })
})
