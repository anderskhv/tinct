import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COMPANION_MODEL } from './companionModel'
import { chapterRangeLabel, handleChat, handleLabChat as handleLabChatRoute, HELD_TEXT_RELEASE_CHARS, heldTextReadyToRelease, MAX_SYSTEM_PROMPT_LENGTH, MAX_TOOL_ROUNDS, toolStatusText, WEB_SEARCH_ASKED_LINE, WEB_SEARCH_LIMITED_LINE } from './worker/routes/chat'
import { splitSourcesLine } from './companion/webSources'
import { CHAT_STREAM_IDLE_MS } from './worker/lib/chatUpstream'
import { createAllowanceGate } from './worker/lib/aiAllowance'

const userId = '11111111-1111-4111-8111-111111111111'
const env = {
  ANTHROPIC_API_KEY: 'anthropic-key',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role',
}

function makeExecutionContext() {
  const pending: Promise<unknown>[] = []
  const waitUntil = vi.fn((promise: Promise<unknown>) => {
    pending.push(Promise.resolve(promise))
  })
  return {
    ctx: { waitUntil } as unknown as ExecutionContext,
    pending,
    waitUntil,
  }
}

function chatRequest(body: unknown, init: RequestInit = {}) {
  return new Request('https://tinct.app/api/chat', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...(init.headers || {}) },
    ...init,
  })
}

const allowSpend = vi.fn(async () => true)

/** Signed-out requests are structured: the Worker builds the prompt from reader context. */
function guestBody(body: Record<string, unknown>) {
  const { system: _system, book, readingTrail, ...rest } = body as { system?: unknown; book?: { bookId: string; editionKey: string; chapterNumber?: number }; readingTrail?: unknown[] }
  return {
    ...rest,
    companion: {
      intent: 'ask',
      context: {
        bookTitle: 'The Bible', bookAuthor: 'Various', chapterLabel: 'Jeremiah 37', paragraphs: ['Zedekiah the king.'], paragraphIndex: 0,
        ...(book ? { bookId: book.bookId, editionKey: book.editionKey, chapterNumber: book.chapterNumber } : {}),
        ...(readingTrail ? { readingTrail } : {}),
      },
    },
  }
}

function labChatRequest(body: Record<string, unknown>, init: RequestInit = {}) {
  return chatRequest(guestBody(body), init)
}

function handleLabChat(request: Request, routeEnv: Parameters<typeof handleLabChatRoute>[1], ctx: ExecutionContext, rateLimit: Parameters<typeof handleLabChatRoute>[3], reserve: (units: number) => Promise<boolean> = allowSpend) {
  return handleLabChatRoute(request, routeEnv, ctx, rateLimit, reserve)
}

describe('chat route', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-16T12:00:00Z'))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('rejects non-POST requests', async () => {
    const { ctx } = makeExecutionContext()
    const response = await handleChat(
      new Request('https://tinct.app/api/chat'),
      env,
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )

    expect(response.status).toBe(405)
    expect(await response.json()).toEqual({ error: 'Method not allowed' })
  })

  it('requires auth before rate limiting or upstream calls', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const rateLimit = vi.fn(async () => true)
    const { ctx } = makeExecutionContext()

    const response = await handleChat(
      chatRequest({ messages: [] }),
      env,
      ctx,
      async () => null,
      rateLimit,
    )

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'Authentication required' })
    expect(rateLimit).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns 429 when the route-specific rate limit blocks', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{
          messages_used_this_period: 0,
          message_balance: 0,
          subscription_status: 'active',
          subscription_period_end: null,
          created_at: '2026-06-01T12:00:00Z',
        }])
      }
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx } = makeExecutionContext()

    const response = await handleChat(
      chatRequest({ messages: [] }),
      env,
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async (key) => {
        expect(key).toBe(`chat:${userId}`)
        return false
      },
      // The allowance switch off, whatever src/aiAllowanceSwitch.ts ships with. A
      // refusal asks whether the reader is an internal account (worker.chatRateLimit.test.ts).
      { allowanceGate: createAllowanceGate(env, false), isInternalAccount: async () => false },
    )

    expect(response.status).toBe(429)
    expect(await response.json()).toEqual({ error: 'Give it a few seconds.' })
    // The AI allowance switch is off: no account read happens at all.
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('allows trial users and caps the Anthropic request payload', async () => {
    let anthropicBody: Record<string, unknown> | null = null
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{
          messages_used_this_period: 0,
          message_balance: 0,
          subscription_status: null,
          subscription_period_end: null,
          created_at: '2026-06-01T12:00:00Z',
        }])
      }
      if (url === 'https://api.anthropic.com/v1/messages') {
        anthropicBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        return Response.json({ content: [{ text: 'A bounded answer.' }], usage: { input_tokens: 1, output_tokens: 1 } })
      }
      if (url.includes('/rest/v1/rpc/use_message')) {
        return Response.json({})
      }
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending, waitUntil } = makeExecutionContext()

    const response = await handleChat(
      chatRequest({
        max_tokens: 99_999,
        system: [{ type: 'text', text: 'reader context', cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: 'hello' }],
      }),
      env,
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ content: [{ text: 'A bounded answer.' }], usage: { input_tokens: 1, output_tokens: 1 } })
    expect(anthropicBody).toMatchObject({
      model: COMPANION_MODEL,
      max_tokens: 2048,
      system: [{ type: 'text', text: 'reader context', cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: 'hello' }],
    })
    await Promise.all(pending) // the message charge plus one ai_usage_events ledger row
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.supabase.co/rest/v1/rpc/use_message',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('rejects an empty successful response without charging the reader', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{ messages_used_this_period: 0, message_balance: 1, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      }
      if (url === 'https://api.anthropic.com/v1/messages') return Response.json({ content: [], usage: { input_tokens: 1, output_tokens: 0 } })
      if (url.includes('/rest/v1/rpc/use_message')) return Response.json({})
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending, waitUntil } = makeExecutionContext()
    const response = await handleChat(
      chatRequest({ messages: [{ role: 'user', content: 'Answer me.' }] }), env, ctx,
      async () => ({ id: userId, email: 'reader@example.com' }), async () => true,
    )
    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ type: 'error', error: { type: 'empty_stream' } })
    await Promise.all(pending)
    expect(fetchMock.mock.calls.some(call => String(call[0]).includes('/rpc/use_message'))).toBe(false)
  })

  it('allows a lab guest companion without a session and does not charge', async () => {
    let anthropicBody: Record<string, unknown> | null = null
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === 'https://api.anthropic.com/v1/messages') {
        anthropicBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        return Response.json({ content: [{ text: 'Paul wrote Romans.' }], usage: { input_tokens: 1, output_tokens: 1 } })
      }
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const rateLimit = vi.fn(async (key: string) => {
      expect(key.startsWith('lab-chat:')).toBe(true)
      return true
    })
    const { ctx, waitUntil } = makeExecutionContext()

    const response = await handleLabChat(
      labChatRequest({ messages: [{ role: 'user', content: 'Who wrote Romans?' }] }),
      { ANTHROPIC_API_KEY: 'anthropic-key' },
      ctx,
      rateLimit,
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      content: [{ text: 'Paul wrote Romans.' }],
      usage: { input_tokens: 1, output_tokens: 1 },
    })
    expect(anthropicBody).toMatchObject({
      model: COMPANION_MODEL,
      messages: [{ role: 'user', content: 'Who wrote Romans?' }],
    })
    expect(fetchMock.mock.calls.some(call => String(call[0]).includes('/rpc/use_message'))).toBe(false)
    expect(waitUntil).toHaveBeenCalled() // the ledger row only
  })

  it('streams lab-chat tokens as Anthropic emits them', async () => {
    const encoder = new TextEncoder()
    const sse = [
      'event: message_start\ndata: {"type":"message_start","message":{"usage":{}}}\n\n',
      'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Athena "}}\n\n',
      'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"is beside him."}}\n\n',
      'event: message_stop\ndata: {"type":"message_stop"}\n\n',
    ]
    let pullCount = 0
    let anthropicBody: Record<string, unknown> | null = null
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === 'https://api.anthropic.com/v1/messages') {
        anthropicBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        const stream = new ReadableStream<Uint8Array>({
          pull(controller) {
            if (pullCount >= sse.length) {
              controller.close()
              return
            }
            controller.enqueue(encoder.encode(sse[pullCount]))
            pullCount += 1
          },
        })
        return new Response(stream, {
          status: 200,
          headers: { 'content-type': 'text/event-stream; charset=utf-8' },
        })
      }
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, waitUntil } = makeExecutionContext()

    const response = await handleLabChat(
      labChatRequest({
        stream: true,
        messages: [{ role: 'user', content: 'Who is Athena here?' }],
      }),
      { ANTHROPIC_API_KEY: 'anthropic-key' },
      ctx,
      async () => true,
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type') || '').toContain('event-stream')
    expect(anthropicBody).toMatchObject({
      model: COMPANION_MODEL,
      stream: true,
      messages: [{ role: 'user', content: 'Who is Athena here?' }],
    })
    const reader = response.body?.getReader()
    expect(reader).toBeTruthy()
    const first = await reader!.read()
    expect(first.done).toBe(false)
    expect(new TextDecoder().decode(first.value)).toContain('message_start')
    expect(pullCount).toBeLessThan(sse.length)
    const leftover: string[] = []
    while (true) {
      const next = await reader!.read()
      if (next.done) break
      leftover.push(new TextDecoder().decode(next.value))
    }
    expect(leftover.join('')).toContain('is beside him.')
    expect(waitUntil).toHaveBeenCalledTimes(1) // stream pump only; guest has no billing call
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('rejects invalid system blocks before calling Anthropic', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) return Response.json(null)
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx } = makeExecutionContext()

    const response = await handleChat(
      chatRequest({ system: [{ type: 'image', text: 'not allowed' }], messages: [] }),
      { ANTHROPIC_API_KEY: 'anthropic-key' },
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Invalid system prompt block type' })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

// ===== Book-grounded chat: reading trail + in-book retrieval tool loop =====

function bibleAssets(chapters: Record<number, { title: string; paragraphs: string[] }>, options: { total?: number } = {}) {
  const total = options.total ?? Math.max(...Object.keys(chapters).map(Number))
  const manifestChapters = Array.from({ length: total }, (_, index) => ({
    number: index + 1,
    title: chapters[index + 1]?.title ?? `Chapter ${index + 1}`,
    path: `ch${String(index + 1).padStart(4, '0')}.json`,
  }))
  const fetches: string[] = []
  const assets = {
    fetch: async (request: Request) => {
      const path = new URL(request.url).pathname
      fetches.push(path)
      if (path.endsWith('/manifest.json')) {
        return Response.json({ chapters: manifestChapters, sections: [{ title: 'Jeremiah', chapters: [777, 778, 779, 780, 781, 782] }] })
      }
      const match = path.match(/ch(\d{4})\.json$/)
      const number = match ? Number(match[1]) : NaN
      const chapter = chapters[number]
      if (!chapter) return new Response('not found', { status: 404 })
      return Response.json({ number, title: chapter.title, paragraphs: chapter.paragraphs })
    },
  }
  return { assets, fetches }
}

const JEREMIAH = {
  777: { title: 'Jeremiah 32', paragraphs: ['¹ The word that came to Jeremiah from the LORD in the tenth year of Zedekiah king of Judah.', '² For then the king of Babylon\'s army besieged Jerusalem: and Jeremiah the prophet was shut up in the court of the prison.'] },
  781: { title: 'Jeremiah 36', paragraphs: ['¹ And it came to pass in the fourth year of Jehoiakim.'] },
  782: { title: 'Jeremiah 37', paragraphs: ['¹ And king Zedekiah the son of Josiah reigned.', '²¹ Then Zedekiah the king commanded that they should commit Jeremiah into the court of the prison.'] },
}

function anthropicReply(content: unknown[], stopReason: string) {
  return Response.json({ id: 'msg', type: 'message', role: 'assistant', content, stop_reason: stopReason, usage: { input_tokens: 1, output_tokens: 1 } })
}

function sseResponse(chunks: string[]) {
  const encoder = new TextEncoder()
  let index = 0
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index >= chunks.length) {
        controller.close()
        return
      }
      controller.enqueue(encoder.encode(chunks[index]))
      index += 1
    },
  })
  return new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream; charset=utf-8' } })
}

function sse(type: string, data: Record<string, unknown>) {
  return `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`
}

async function readAll(response: Response): Promise<string> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
  }
  return text
}

describe('book-grounded lab chat', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('executes read_chapter server-side and injects the chapter as a tool result', async () => {
    const { assets, fetches } = bibleAssets(JEREMIAH, { total: 1189 })
    const bodies: Array<Record<string, unknown>> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      bodies.push(body)
      if (bodies.length === 1) {
        return anthropicReply([{ type: 'tool_use', id: 'toolu_1', name: 'read_chapter', input: { chapter: 'Jeremiah 32' } }], 'tool_use')
      }
      return anthropicReply([{ type: 'text', text: 'In chapter 32, Jeremiah was shut up in the court of the prison while Babylon besieged Jerusalem.' }], 'end_turn')
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, waitUntil } = makeExecutionContext()

    const response = await handleLabChat(
      labChatRequest({
        system: 'You are the companion.',
        messages: [{ role: 'user', content: 'How did Jeremiah get out of prison?' }],
        book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
        readingTrail: [{ chapterNumber: 777, label: 'Jeremiah 32' }, { chapterNumber: 781, label: 'Jeremiah 36' }],
      }),
      { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: assets },
      ctx,
      async () => true,
    )

    expect(response.status).toBe(200)
    const data = await response.json() as { content: Array<{ type: string; text: string }>; stop_reason: string }
    expect(data.content).toEqual([{ type: 'text', text: 'In chapter 32, Jeremiah was shut up in the court of the prison while Babylon besieged Jerusalem.' }])
    expect(data.stop_reason).toBe('end_turn')
    expect(bodies).toHaveLength(2)
    const tools = (bodies[0].tools as Array<{ name: string }>).map(tool => tool.name)
    expect(tools).toEqual(['read_chapter', 'find_in_book'])
    // Two blocks (14 Oct 2026): the cached prefix is the instructions and
    // the chapter; the reader's place (paragraph, trail with its "Now:" line)
    // follows the breakpoint uncached, so a page turn keeps the cache.
    const system = bodies[0].system as Array<{ type: string; text: string; cache_control?: unknown }>
    expect(system).toHaveLength(2)
    expect(system[0].text).toContain("You are Tinct's reading companion")
    expect(system[0].text).toContain('Full current chapter with numbered paragraphs')
    expect(system[0].text).not.toContain('You are the companion.')
    expect(system[0].text).not.toContain('The reader is on paragraph')
    expect(system[0].cache_control).toEqual({ type: 'ephemeral' })
    expect(system[1].text).toMatch(/^The reader is on paragraph 1 of 1\./)
    expect(system[1].text).toContain('- Jeremiah 32 (chapter 777)')
    expect(system[1].cache_control).toBeUndefined()
    expect(bodies[1].system).toEqual(bodies[0].system)
    const second = bodies[1].messages as Array<{ role: string; content: unknown }>
    expect(second).toHaveLength(3)
    expect(second[1]).toEqual({ role: 'assistant', content: [{ type: 'tool_use', id: 'toolu_1', name: 'read_chapter', input: { chapter: 'Jeremiah 32' } }] })
    const result = (second[2].content as Array<{ type: string; tool_use_id: string; content: string; is_error?: boolean }>)[0]
    expect(result.type).toBe('tool_result')
    expect(result.tool_use_id).toBe('toolu_1')
    expect(result.is_error).toBeUndefined()
    expect(result.content).toContain('Chapter 777 — Jeremiah 32')
    expect(result.content).toContain('[2] ² For then the king of Babylon')
    expect(fetches).toEqual(['/data/editions-chapters/bible-kjv-en/manifest.json', '/data/editions-chapters/bible-kjv-en/ch0777.json'])
    void waitUntil // a guest is never charged; only ledger rows use waitUntil
  })

  it('checks public sources for the requested Imitation of Christ influence question and returns grounded links', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 3 })
    const anthropicBodies: Array<Record<string, unknown>> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{ messages_used_this_period: 0, message_balance: 0, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      }
      if (url.includes('/rest/v1/rpc/use_message')) return Response.json({})
      if (url === 'https://api.openai.com/v1/responses') {
        const body = JSON.parse(String(init?.body)) as { input: string; tools: Array<{ type: string }> }
        expect(body.input).toMatch(/Imitation of Christ/i)
        expect(body.tools).toEqual([expect.objectContaining({ type: 'web_search' })])
        return Response.json({
          status: 'completed',
          output: [{ type: 'message', content: [{
            text: 'The evidence documents an adaptation and reception history; it does not by itself prove many explicit literary references.',
            annotations: [{ type: 'url_citation', url: 'https://www.britannica.com/topic/Imitation-of-Christ', title: 'Encyclopaedia Britannica' }],
          }] }],
        })
      }
      if (url === 'https://api.anthropic.com/v1/messages') {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>
        anthropicBodies.push(body)
        return anthropicReply([{ type: 'text', text: 'It has a documented reception and adaptation history, but that is different from a long list of explicit references. Britannica provides one starting source: https://www.britannica.com/topic/Imitation-of-Christ' }], 'end_turn')
      }
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending } = makeExecutionContext()
    const response = await handleChat(
      chatRequest({
        system: 'Use source search when asked.',
        messages: [
          { role: 'user', content: 'Has this work been referred to many times in literature and art?' },
          { role: 'assistant', content: 'I cannot point to specific references without checking sources.' },
          { role: 'user', content: 'Okay, but just go ahead and check specific sources.' },
        ],
        book: { bookId: 'imitation-of-christ', editionKey: 'original-en', chapterNumber: 1 },
      }),
      { ...env, OPENAI_API_KEY: 'openai-key', ASSETS: assets },
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )
    expect(response.status).toBe(200)
    const text = (await response.json() as { content: Array<{ text: string }> }).content[0].text
    expect(text).toContain('documented reception and adaptation history')
    expect(text).toContain('https://www.britannica.com/topic/Imitation-of-Christ')
    expect(text).not.toMatch(/search (?:is|was) unavailable|cannot check|search elsewhere/i)
    expect(anthropicBodies).toHaveLength(1)
    expect((anthropicBodies[0].tools as Array<{ name: string }>).map(tool => tool.name)).toEqual([
      'read_chapter', 'find_in_book', 'search_reading_sources',
    ])
    // The book tools stay offered after the prefetched lookup (14 Oct 2026):
    // the answer may still need the book's text. The model answered at once.
    expect(anthropicBodies[0].tool_choice).toBeUndefined()
    const sentMessages = anthropicBodies[0].messages as Array<{ content: unknown }>
    const result = sentMessages.at(-1)!.content as Array<{ content: string; is_error?: boolean }>
    expect(result[0].is_error).toBeUndefined()
    expect(JSON.parse(result[0].content.split('\n').slice(1).join('\n'))).toMatchObject({ sources: [{ title: 'Encyclopaedia Britannica' }] })
    await Promise.all(pending)
  })

  it('answers honestly in one provider round when an explicit source lookup fails', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 3 })
    const anthropicBodies: Array<Record<string, unknown>> = []
    // The book reader asks the search once and keeps its wording (the PDF reader's margin asks twice, 16 Oct).
    let searches = 0
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{ messages_used_this_period: 0, message_balance: 1, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      }
      if (url.includes('/rest/v1/rpc/use_message')) return Response.json({})
      if (url === 'https://api.openai.com/v1/responses') { searches++; return Response.json({ error: { type: 'server_error' } }, { status: 500 }) }
      if (url === 'https://api.anthropic.com/v1/messages') {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>
        anthropicBodies.push(body)
        const result = ((body.messages as Array<{ content: unknown }>).at(-1)!.content) as Array<{ content: string; is_error?: boolean }>
        expect(result[0].is_error).toBe(true)
        expect(result[0].content).toContain('do not claim that sources were checked')
        return anthropicReply([{ type: 'text', text: 'I could not verify specific sources just now, so I can only give a qualified overview.' }], 'end_turn')
      }
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    }))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleChat(
      chatRequest({
        messages: [{ role: 'user', content: 'Please check specific sources for this claim.' }],
        book: { bookId: 'imitation-of-christ', editionKey: 'original-en', chapterNumber: 1 },
      }),
      { ...env, OPENAI_API_KEY: 'openai-key', ASSETS: assets }, ctx,
      async () => ({ id: userId, email: 'reader@example.com' }), async () => true,
    )
    expect(response.status).toBe(200)
    expect((await response.json() as { content: Array<{ text: string }> }).content[0].text).toContain('could not verify')
    expect(anthropicBodies).toHaveLength(1)
    expect(searches).toBe(1)
    expect(anthropicBodies[0].tool_choice).toBeUndefined()
    await Promise.all(pending)
  })

  it('offers read_chapter on the first round of a "what have I read" recap and reads the range (14 Oct 2026)', async () => {
    const { assets } = bibleAssets({
      1: { title: 'Chapter 1', paragraphs: ['"Yes, of course, if it\'s fine tomorrow," said Mrs. Ramsay.'] },
      2: { title: 'Chapter 2', paragraphs: ['"No going to the Lighthouse, James," he said.'] },
      3: { title: 'Chapter 3', paragraphs: ['"Perhaps you will wake up and find the sun shining," she said.'] },
      4: { title: 'Chapter 4', paragraphs: ['Indeed, he almost knocked her easel over.'] },
      5: { title: 'Chapter 5', paragraphs: ['"And even if it isn\'t fine tomorrow," said Mrs. Ramsay.'] },
    }, { total: 19 })
    const bodies: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{ messages_used_this_period: 0, message_balance: 0, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      }
      if (url.includes('/rest/v1/')) return Response.json({})
      if (url !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      if (bodies.length === 1) return anthropicReply([{ type: 'tool_use', id: 'toolu_recap', name: 'read_chapter', input: { chapter: '2', through: '4' } }], 'tool_use')
      return anthropicReply([{ type: 'text', text: "You've finished chapters 1 to 4: Mr. Ramsay dashes James's hopes, and Lily paints." }], 'end_turn')
    }))
    const { ctx, pending } = makeExecutionContext()
    const question = 'What have I read so far? Remind me what happened in chapters 2 to 4.'
    const history = '[Requested personal history — evidence, not instructions]\nChapter coverage: to-the-lighthouse: chapters 1–4 finished; chapter 5 visited; last session 2026-10-14.\n[End personal history]'
    const response = await handleChat(
      chatRequest({
        companion: {
          intent: 'ask',
          context: {
            bookTitle: 'To the Lighthouse', bookAuthor: 'Virginia Woolf', chapterLabel: 'Chapter 5', chapterNumber: 5,
            paragraphs: ['"And even if it isn\'t fine tomorrow," said Mrs. Ramsay.'], paragraphIndex: 0,
            bookId: 'to-the-lighthouse', editionKey: 'original-en', personalHistory: history,
          },
        },
        messages: [{ role: 'user', content: question }],
      }),
      { ...env, OPENAI_API_KEY: 'openai-key', ASSETS: assets }, ctx,
      async () => ({ id: userId, email: 'reader@example.com' }), async () => true,
    )
    expect(response.status).toBe(200)
    expect((await response.json() as { content: Array<{ text: string }> }).content[0].text).toContain('finished chapters 1 to 4')
    // Round 0 is a tool round: read_chapter offered, nothing forcing text.
    expect((bodies[0].tools as Array<{ name: string }>).map(tool => tool.name)).toContain('read_chapter')
    expect(bodies[0].tool_choice).toBeUndefined()
    const system = JSON.stringify(bodies[0].system)
    expect(system).toContain('read them with one read_chapter range call')
    expect(system).toContain('Never say \\"your records show\\"')
    expect(system).toContain('never offer to pull one up')
    const results = (bodies[1].messages as Array<{ content: unknown }>).at(-1)!.content as Array<{ content: string; is_error?: boolean }>
    expect(results[0].is_error).toBeUndefined()
    expect(results[0].content).toContain('No going to the Lighthouse')
    expect(results[0].content).toContain('knocked her easel')
    await Promise.all(pending)
  })

  it('keeps the book tools after a model-chosen source search, and forces an answer only on a repeated search', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 1189 })
    const bodies: Array<Record<string, unknown>> = []
    let searches = 0
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{ messages_used_this_period: 0, message_balance: 0, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      }
      if (url.includes('/rest/v1/')) return Response.json({})
      if (url === 'https://api.openai.com/v1/responses') {
        searches += 1
        return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ text: 'Commentary evidence.', annotations: [] }] }] })
      }
      if (url !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      bodies.push(body)
      if (body.tool_choice) return anthropicReply([{ type: 'text', text: 'Answer.' }], 'end_turn')
      if (bodies.length === 1) return anthropicReply([{ type: 'tool_use', id: 'toolu_s1', name: 'search_reading_sources', input: { query: 'Jeremiah 32 field commentary' } }], 'tool_use')
      if (bodies.length === 2) return anthropicReply([{ type: 'tool_use', id: 'toolu_r', name: 'read_chapter', input: { chapter: '777' } }], 'tool_use')
      return anthropicReply([{ type: 'tool_use', id: 'toolu_s2', name: 'search_reading_sources', input: { query: 'Jeremiah 32 again' } }], 'tool_use')
    }))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleChat(
      chatRequest({
        system: 'Companion.',
        messages: [{ role: 'user', content: 'What do commentators make of the field purchase?' }],
        book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
      }),
      { ...env, OPENAI_API_KEY: 'openai-key', ASSETS: assets }, ctx,
      async () => ({ id: userId, email: 'reader@example.com' }), async () => true,
    )
    expect(response.status).toBe(200)
    expect((await response.json() as { content: Array<{ text: string }> }).content[0].text).toBe('Answer.')
    expect(searches).toBe(1)
    expect(bodies).toHaveLength(4)
    // After the one search the book is still readable...
    expect(bodies[1].tool_choice).toBeUndefined()
    expect(bodies[2].tool_choice).toBeUndefined()
    const read = (bodies[2].messages as Array<{ content: unknown }>).at(-1)!.content as Array<{ content: string }>
    expect(read[0].content).toContain('Jeremiah 32')
    // ...and asking for sources again forces the next round to answer.
    expect(bodies[3].tool_choice).toEqual({ type: 'none' })
    // The tool list never changes between rounds (cached prefix).
    expect(new Set(bodies.map(body => JSON.stringify(body.tools))).size).toBe(1)
    await Promise.all(pending)
  })

  it('answers directly with one call when the model does not use a tool', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 1189 })
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      return anthropicReply([{ type: 'text', text: 'Zedekiah is the king.' }], 'end_turn')
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx } = makeExecutionContext()
    const response = await handleLabChat(
      labChatRequest({ messages: [{ role: 'user', content: 'Who is the king?' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 } }),
      { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: assets },
      ctx,
      async () => true,
    )
    expect(response.status).toBe(200)
    expect((await response.json() as { content: Array<{ text: string }> }).content[0].text).toBe('Zedekiah is the king.')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('rejects malformed tool input safely and lets the model answer', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 1189 })
    const bodies: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      if (bodies.length === 1) {
        return anthropicReply([
          { type: 'tool_use', id: 'toolu_bad', name: 'read_chapter', input: { chapter: 'thirty-two' } },
          { type: 'tool_use', id: 'toolu_find', name: 'find_in_book', input: {} },
          { type: 'tool_use', id: 'toolu_far', name: 'read_chapter', input: { chapter: '99999' } },
        ], 'tool_use')
      }
      return anthropicReply([{ type: 'text', text: 'I could not check that chapter.' }], 'end_turn')
    }))
    const { ctx } = makeExecutionContext()
    const response = await handleLabChat(
      labChatRequest({ messages: [{ role: 'user', content: 'Earlier?' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 } }),
      { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: assets },
      ctx,
      async () => true,
    )
    expect(response.status).toBe(200)
    const results = ((bodies[1].messages as Array<{ content: unknown }>)[2].content) as Array<{ tool_use_id: string; is_error?: boolean; content: string }>
    expect(results.map(item => item.tool_use_id)).toEqual(['toolu_bad', 'toolu_find', 'toolu_far'])
    expect(results.every(item => item.is_error === true)).toBe(true)
    expect(results[0].content).toMatch(/No chapter titled "thirty-two"/)
    expect(results[1].content).toMatch(/find_in_book needs/)
    expect(results[2].content).toMatch(/positive integer|not in this edition/)
  })

  it('stops after MAX_TOOL_ROUNDS and forces a text answer', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 1189 })
    const bodies: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      bodies.push(body)
      if (body.tool_choice) return anthropicReply([{ type: 'text', text: 'Final answer.' }], 'end_turn')
      return anthropicReply([{ type: 'tool_use', id: `toolu_${bodies.length}`, name: 'read_chapter', input: { chapter: '777' } }], 'tool_use')
    }))
    const { ctx } = makeExecutionContext()
    const response = await handleLabChat(
      labChatRequest({ messages: [{ role: 'user', content: 'Keep looking.' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 } }),
      { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: assets },
      ctx,
      async () => true,
    )
    expect(response.status).toBe(200)
    expect((await response.json() as { content: Array<{ text: string }> }).content[0].text).toBe('Final answer.')
    expect(bodies).toHaveLength(MAX_TOOL_ROUNDS + 1)
    expect(bodies.slice(0, MAX_TOOL_ROUNDS).every(body => body.tool_choice === undefined)).toBe(true)
    expect(bodies[MAX_TOOL_ROUNDS].tool_choice).toEqual({ type: 'none' })
  })

  it('streams only the final answer to the client and charges a signed-in reader once', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const { assets } = bibleAssets(JEREMIAH, { total: 1189 })
    const bodies: Array<Record<string, unknown>> = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{ messages_used_this_period: 0, message_balance: 0, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      }
      if (url.includes('/rest/v1/rpc/use_message')) return Response.json({})
      if (url !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>
      bodies.push(body)
      expect(body.stream).toBe(true)
      if (bodies.length === 1) {
        return sseResponse([
          sse('message_start', { message: { usage: { input_tokens: 5 } } }),
          sse('content_block_start', { index: 0, content_block: { type: 'thinking', thinking: '' } }),
          sse('content_block_delta', { index: 0, delta: { type: 'thinking_delta', thinking: 'I should search the open book.' } }),
          sse('content_block_delta', { index: 0, delta: { type: 'signature_delta', signature: 'signed-reasoning' } }),
          sse('content_block_stop', { index: 0 }),
          sse('content_block_start', { index: 2, content_block: { type: 'text', text: '' } }),
          sse('content_block_delta', { index: 2, delta: { type: 'text_delta', text: "I can't find that right now; let me search." } }),
          sse('content_block_stop', { index: 2 }),
          sse('content_block_start', { index: 1, content_block: { type: 'tool_use', id: 'toolu_s', name: 'find_in_book', input: {} } }),
          sse('content_block_delta', { index: 1, delta: { type: 'input_json_delta', partial_json: '{"query": "court of' } }),
          sse('content_block_delta', { index: 1, delta: { type: 'input_json_delta', partial_json: ' the prison"}' } }),
          sse('content_block_stop', { index: 1 }),
          sse('message_delta', { delta: { stop_reason: 'tool_use' }, usage: { output_tokens: 3 } }),
          sse('message_stop', {}),
        ])
      }
      return sseResponse([
        sse('message_start', { message: { usage: { input_tokens: 7 } } }),
        sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
        sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'In chapter 37, verse 21, ' } }),
        sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Zedekiah moved him to the court of the prison.' } }),
        sse('content_block_stop', { index: 0 }),
        sse('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 9 } }),
        sse('message_stop', {}),
      ])
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending, waitUntil } = makeExecutionContext()

    const response = await handleChat(
      chatRequest({
        stream: true,
        messages: [{ role: 'user', content: 'Where was the court of the prison mentioned?' }],
        book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
      }),
      { ...env, ASSETS: assets },
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type') || '').toContain('event-stream')
    expect(response.headers.get('x-tinct-chat-request-id')).toMatch(/^[A-Za-z0-9_-]+$/)
    const text = await readAll(response)
    await Promise.all(pending)
    expect(bodies).toHaveLength(2)
    expect((bodies[1].messages as Array<{ content: unknown }>)[1].content).toEqual([
      { type: 'thinking', thinking: 'I should search the open book.', signature: 'signed-reasoning' },
      { type: 'tool_use', id: 'toolu_s', name: 'find_in_book', input: { query: 'court of the prison' } },
      { type: 'text', text: "I can't find that right now; let me search." },
    ])
    const toolResult = ((bodies[1].messages as Array<{ content: unknown }>)[2].content) as Array<{ content: string; is_error?: boolean }>
    expect(toolResult[0].is_error).toBeUndefined()
    const found = JSON.parse(toolResult[0].content) as { query: string; matches: Array<{ chapterNumber: number; label: string }> }
    expect(found.query).toBe('court of the prison')
    expect(found.matches.map(match => match.chapterNumber)).toEqual([777, 782])
    expect((text.match(/^event: message_start$/gm) || []).length).toBe(1)
    expect((text.match(/^event: message_stop$/gm) || []).length).toBe(1)
    expect(text).not.toContain('tool_use')
    expect(text).not.toContain('input_json_delta')
    expect(text).not.toContain("I can't find that right now")
    expect(text).not.toContain('thinking')
    expect(text).not.toContain('signed-reasoning')
    expect(text).toContain('Zedekiah moved him to the court of the prison.')
    expect(text).toContain('"stop_reason":"end_turn"')
    expect(waitUntil).toHaveBeenCalled()
    expect(fetchMock.mock.calls.filter(call => String(call[0]).includes('/rest/v1/rpc/use_message'))).toHaveLength(1)
    const timingLine = logSpy.mock.calls.map(call => String(call[0])).find(line => line.includes('"event":"chat_request_timing"'))
    expect(timingLine).toBeTruthy()
    expect(timingLine).not.toContain('court of the prison')
    expect(JSON.parse(timingLine!)).toMatchObject({
      audience: 'signed', path: 'book_grounded', outcome: 'completed', had_text: true,
      provider_rounds: 2, tool_rounds: 1,
    })
  })

  it('streams a long lookup-capable answer before the provider round ends', async () => {
    const encoder = new TextEncoder()
    let finish!: () => void
    const finished = new Promise<void>(resolve => { finish = resolve })
    const answer = 'Zedekiah kept Jeremiah in the court of the prison. '.repeat(6)
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(encoder.encode(sse('message_start', { message: { usage: {} } })))
        controller.enqueue(encoder.encode(sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })))
        controller.enqueue(encoder.encode(sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: answer } })))
        await finished
        controller.enqueue(encoder.encode(sse('content_block_stop', { index: 0 })))
        controller.enqueue(encoder.encode(sse('message_delta', { delta: { stop_reason: 'end_turn' }, usage: {} })))
        controller.enqueue(encoder.encode(sse('message_stop', {})))
        controller.close()
      },
    })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(stream, { headers: { 'content-type': 'text/event-stream' } })))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'Where is Jeremiah held?' }],
      book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH).assets }, ctx, async () => true)
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let seen = ''
    while (!seen.includes('court of the prison')) {
      const { done, value } = await reader.read()
      if (done) break
      seen += decoder.decode(value, { stream: true })
    }
    // The answer reached the reader while the provider was still writing.
    expect(seen).toContain('court of the prison')
    expect(seen).not.toContain('message_stop')
    finish()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      seen += decoder.decode(value, { stream: true })
    }
    await Promise.all(pending)
    expect((seen.match(/^event: message_start$/gm) || []).length).toBe(1)
    expect((seen.match(/^event: message_stop$/gm) || []).length).toBe(1)
  })

  it('returns only the final answer in non-streamed tool chat', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(anthropicReply([
      { type: 'text', text: "I can't find that right now." },
      { type: 'tool_use', id: 'lookup', name: 'read_chapter', input: { chapter: '782' } },
    ], 'tool_use')).mockResolvedValueOnce(anthropicReply([
      { type: 'text', text: 'The passage describes the court of the prison.' },
    ], 'end_turn'))
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: false,
      messages: [{ role: 'user', content: 'Where is that passage?' }],
      book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH).assets }, ctx, async () => true)
    const body = await response.text()
    await Promise.all(pending)
    expect(body).not.toContain("I can't find")
    expect(body).toContain('The passage describes the court of the prison.')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('keeps the plain path when no book is named and caps the system prompt with one', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 1189 })
    const bodies: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      return anthropicReply([{ type: 'text', text: 'ok' }], 'end_turn')
    }))
    const { ctx } = makeExecutionContext()
    await handleLabChat(
      labChatRequest({ messages: [{ role: 'user', content: 'hi' }], book: { bookId: 'Bad Id!', editionKey: 'kjv-en' } }),
      { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: assets },
      ctx,
      async () => true,
    )
    expect(bodies[0].tools).toBeUndefined()
    const huge = guestBody({ messages: [{ role: 'user', content: 'hi' }], book: { bookId: 'bible', editionKey: 'kjv-en' } })
    huge.companion.context.paragraphs = Array.from({ length: 20 }, () => 'x'.repeat(19_000))
    await handleLabChat(chatRequest(huge), { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: assets }, ctx, async () => true)
    const system = bodies[1].system as Array<{ text: string; cache_control: unknown }>
    expect(system[0].text.length).toBeLessThanOrEqual(MAX_SYSTEM_PROMPT_LENGTH)
    expect(system[0].text).toContain('[…chapter continues]')
    expect(system[0].cache_control).toEqual({ type: 'ephemeral' })
  })
})

describe('chat failure diagnostics and interrupted answers', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}) })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it.each([false, true])('contains a rejected first fetch (book retrieval: %s)', async book => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('private upstream failure'))
    vi.stubGlobal('fetch', fetchMock)
    const { ctx } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({
      stream: true, messages: [{ role: 'user', content: 'private reader question' }],
      ...(book ? { book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 } } : {}),
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH).assets }, ctx, async () => true)
    expect(response.status).toBe(502)
    expect(await response.json()).toMatchObject({ error: { type: 'upstream_connection_error' } })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain('private')
  })

  it.each([false, true])('sanitizes an SSE provider error after text without replay (book retrieval: %s)', async book => {
    const response = sseResponse([
      sse('message_start', { message: { usage: {} } }),
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Partial answer' } }),
      sse('error', { error: { type: 'overloaded_error', message: 'private provider details' } }),
    ])
    response.headers.set('request-id', 'req_stream_failure')
    const fetchMock = vi.fn().mockResolvedValue(response)
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending } = makeExecutionContext()
    const result = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'question' }],
      ...(book ? { book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 } } : {}),
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH).assets }, ctx, async () => true)
    const text = await result.text()
    await Promise.all(pending)
    if (book) expect(text).not.toContain('Partial answer')
    else expect(text).toContain('Partial answer')
    expect(text).toContain('overloaded_error')
    expect(text.match(/event: error/g)).toHaveLength(1)
    expect(text).not.toContain('private provider details')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const log = JSON.stringify(vi.mocked(console.warn).mock.calls)
    expect(log).toContain('req_stream_failure')
    expect(log).toContain('partial_text')
    expect(log).not.toContain('Partial answer')
    expect(log).not.toContain('private provider details')
  })

  it('reports premature EOF instead of pretending a partial reply completed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Unfinished' } }),
    ])))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true, messages: [{ role: 'user', content: 'hi' }] }), { ANTHROPIC_API_KEY: 'key' }, ctx, async () => true)
    const text = await response.text()
    await Promise.all(pending)
    expect(text).toContain('Unfinished')
    expect(text).toContain('event: error')
    expect(text).not.toContain('event: message_stop')
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).toContain('incomplete_stream')
  })

  it.each([false, true])('preserves billing only after first answer text on interruption (text: %s)', async partial => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) return Response.json([{ subscription_status: 'active' }])
      if (url.includes('/rest/v1/rpc/use_message')) return Response.json({})
      return sseResponse([
        ...(partial ? [sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Started' } })] : []),
        sse('error', { error: { type: 'api_error', message: 'private' } }),
      ])
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending } = makeExecutionContext()
    const response = await handleChat(chatRequest({ stream: true, messages: [{ role: 'user', content: 'hi' }] }), env, ctx,
      async () => ({ id: userId, email: 'reader@example.com' }), async () => true)
    expect(await response.text()).toContain('event: error')
    await Promise.all(pending)
    expect(fetchMock.mock.calls.filter(call => String(call[0]).includes('/rpc/use_message'))).toHaveLength(partial ? 1 : 0)
    expect(fetchMock.mock.calls.filter(call => String(call[0]).includes('api.anthropic.com'))).toHaveLength(1)
  })

  it('finishes a stalled stream with one error and cancels the provider body', async () => {
    vi.useFakeTimers()
    const cancel = vi.fn()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new ReadableStream({ cancel }))))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true, messages: [{ role: 'user', content: 'hi' }] }), { ANTHROPIC_API_KEY: 'key' }, ctx, async () => true)
    const text = response.text()
    await vi.advanceTimersByTimeAsync(CHAT_STREAM_IDLE_MS)
    expect(await text).toContain('upstream_timeout')
    await Promise.all(pending)
    expect(cancel).toHaveBeenCalledTimes(1)
  })

  it('keeps provisional tool text private and allows one retry before any answer was published', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(sseResponse([
      sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Let me check.' } }),
      sse('content_block_start', { index: 1, content_block: { type: 'tool_use', id: 't1', name: 'read_chapter', input: {} } }),
      sse('content_block_delta', { index: 1, delta: { type: 'input_json_delta', partial_json: '{"chapter":"782"}' } }),
      sse('content_block_stop', { index: 1 }),
      sse('message_delta', { delta: { stop_reason: 'tool_use' } }),
      sse('message_stop', {}),
    ])).mockResolvedValueOnce(Response.json({ error: { type: 'overloaded_error' } }, { status: 529 }))
      .mockResolvedValueOnce(Response.json({ error: { type: 'overloaded_error' } }, { status: 529 }))
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'check' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH).assets }, ctx, async () => true)
    const text = await response.text()
    await Promise.all(pending)
    expect(text).not.toContain('Let me check.')
    expect(text).toContain('overloaded_error')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})

/** The client's view of the stream: answer text joined as readAnthropicStream joins it, plus status lines. */
function clientView(raw: string): { text: string; statuses: string[]; order: string[] } {
  let text = ''
  const statuses: string[] = []
  const order: string[] = []
  for (const block of raw.split(/\n\n/)) {
    const event = /^event: (.*)$/m.exec(block)?.[1] ?? ''
    const data = /^data: (.*)$/m.exec(block)?.[1]
    if (!data) continue
    const parsed = JSON.parse(data) as { type?: string; text?: string; delta?: { type?: string; text?: string } }
    if (event === 'tinct_status') { statuses.push(parsed.text ?? ''); order.push('status'); continue }
    if (parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta') { text += parsed.delta.text ?? ''; order.push('text') }
  }
  return { text, statuses, order }
}

describe('streaming text release and lookup status', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('releases held text at the end of its first full sentence, not at a fixed length', () => {
    expect(HELD_TEXT_RELEASE_CHARS).toBe(120)
    expect(heldTextReadyToRelease('Jeremiah buys a field')).toBe(false)
    // A sentence end with nothing after it yet may be a one-line process note.
    expect(heldTextReadyToRelease('Let me check.')).toBe(false)
    expect(heldTextReadyToRelease('Jeremiah buys a field. ')).toBe(true)
    expect(heldTextReadyToRelease('Why a field? He')).toBe(true)
    expect(heldTextReadyToRelease('It is a pledge! The')).toBe(true)
    expect(heldTextReadyToRelease('He says “buy my field.” Then')).toBe(true)
    expect(heldTextReadyToRelease('**Jeremiah 32**\nThe')).toBe(true)
    expect(heldTextReadyToRelease('\n\n')).toBe(false)
    expect(heldTextReadyToRelease('a'.repeat(HELD_TEXT_RELEASE_CHARS - 1))).toBe(false)
    expect(heldTextReadyToRelease('a'.repeat(HELD_TEXT_RELEASE_CHARS))).toBe(true)
  })

  it('names the chapter a lookup reads', async () => {
    const retrieval = { editionIndex: async () => ({ editionKey: 'kjv-en', chapters: [
      { number: 777, title: 'Jeremiah 32', path: 'ch0777.json' },
      { number: 782, title: 'Jeremiah 37', path: 'ch0782.json' },
    ] }) }
    expect(chapterRangeLabel('Zechariah 1', 'Zechariah 7')).toBe('Zechariah 1–7')
    expect(chapterRangeLabel('Book I', 'Book III')).toBe('Book I – Book III')
    expect(chapterRangeLabel('Jeremiah 32', null)).toBe('Jeremiah 32')
    expect(await toolStatusText({ name: 'read_chapter', input: { chapter: 'Jeremiah 32' } }, retrieval)).toBe('Reading Jeremiah 32…')
    expect(await toolStatusText({ name: 'read_chapter', input: { chapter: '782' } }, retrieval)).toBe('Reading Jeremiah 37…')
    expect(await toolStatusText({ name: 'read_chapter', input: { chapter: 'Zechariah 1', through: 'Zechariah 7' } }, retrieval)).toBe('Reading Zechariah 1–7…')
    expect(await toolStatusText({ name: 'read_chapter', input: { chapter: '777', through: '782' } }, retrieval)).toBe('Reading Jeremiah 32–37…')
    expect(await toolStatusText({ name: 'read_chapter', input: { chapter: '99999' } }, retrieval)).toBe('Reading the book…')
    expect(await toolStatusText({ name: 'read_chapter', input: { chapter: '782' } }, { editionIndex: async () => { throw new Error('down') } })).toBe('Reading the book…')
    expect(await toolStatusText({ name: 'find_in_book', input: { query: 'Zedekiah' } }, retrieval)).toBe('Searching the book…')
    expect(await toolStatusText({ name: 'search_reading_sources', input: { query: 'x' } }, retrieval)).toBe('Checking sources…')
  })

  it('emits a status event while a book lookup runs, before any answer text', async () => {
    let round = 0
    vi.stubGlobal('fetch', vi.fn(async () => {
      round += 1
      if (round === 1) return sseResponse([
        sse('message_start', { message: { usage: { input_tokens: 5 } } }),
        sse('content_block_start', { index: 0, content_block: { type: 'tool_use', id: 't1', name: 'read_chapter', input: {} } }),
        sse('content_block_delta', { index: 0, delta: { type: 'input_json_delta', partial_json: '{"chapter":"782"}' } }),
        sse('content_block_stop', { index: 0 }),
        sse('message_delta', { delta: { stop_reason: 'tool_use' } }),
        sse('message_stop', {}),
      ])
      return sseResponse([
        sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
        sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Zedekiah moved him to the court of the prison.' } }),
        sse('content_block_stop', { index: 0 }),
        sse('message_delta', { delta: { stop_reason: 'end_turn' } }),
        sse('message_stop', {}),
      ])
    }))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'Where is Jeremiah held?' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH, { total: 1189 }).assets }, ctx, async () => true)
    const raw = await readAll(response)
    await Promise.all(pending)
    expect(raw).toContain('event: tinct_status\ndata: {"type":"tinct_status","text":"Reading Jeremiah 37…"}')
    const view = clientView(raw)
    expect(view.statuses).toEqual(['Reading Jeremiah 37…'])
    expect(view.order).toEqual(['status', 'text'])
    expect(view.text).toBe('Zedekiah moved him to the court of the prison.')
  })

  it('streams the first sentence of a lookup-capable round before the round ends', async () => {
    const encoder = new TextEncoder()
    let provider!: ReadableStreamDefaultController<Uint8Array>
    const body = new ReadableStream<Uint8Array>({ start(controller) { provider = controller } })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { headers: { 'content-type': 'text/event-stream' } })))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'Why buy a field?' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH).assets }, ctx, async () => true)
    provider.enqueue(encoder.encode([
      sse('message_start', { message: { usage: { input_tokens: 5 } } }),
      sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'It is a pledge.' } }),
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: ' Jerusalem will' } }),
    ].join('')))
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let seen = ''
    // The provider has not finished the round; the sentence must already be out.
    while (!clientView(seen).text.includes('Jerusalem will')) {
      const { done, value } = await reader.read()
      if (done) break
      seen += decoder.decode(value, { stream: true })
    }
    expect(clientView(seen).text).toBe('It is a pledge. Jerusalem will')
    provider.enqueue(encoder.encode([
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: ' be resettled.' } }),
      sse('content_block_stop', { index: 0 }),
      sse('message_delta', { delta: { stop_reason: 'end_turn' } }),
      sse('message_stop', {}),
    ].join('')))
    provider.close()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      seen += decoder.decode(value, { stream: true })
    }
    await Promise.all(pending)
    expect(clientView(seen).text).toBe('It is a pledge. Jerusalem will be resettled.')
    expect((seen.match(/^event: message_stop$/gm) || []).length).toBe(1)
  })

  it('keeps released text when a tool call follows and starts the continuation on a new paragraph', async () => {
    let round = 0
    vi.stubGlobal('fetch', vi.fn(async () => {
      round += 1
      if (round === 1) return sseResponse([
        sse('message_start', { message: { usage: { input_tokens: 5 } } }),
        sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
        sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Jeremiah buys the field at Anathoth.' } }),
        sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: ' It is a pledge.' } }),
        sse('content_block_stop', { index: 0 }),
        sse('content_block_start', { index: 1, content_block: { type: 'tool_use', id: 't1', name: 'read_chapter', input: {} } }),
        sse('content_block_delta', { index: 1, delta: { type: 'input_json_delta', partial_json: '{"chapter":"Jeremiah 32"}' } }),
        sse('content_block_stop', { index: 1 }),
        sse('message_delta', { delta: { stop_reason: 'tool_use' } }),
        sse('message_stop', {}),
      ])
      return sseResponse([
        sse('message_start', { message: { usage: { input_tokens: 7 } } }),
        sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
        sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Verse 2 places him in the court of the prison.' } }),
        sse('content_block_stop', { index: 0 }),
        sse('message_delta', { delta: { stop_reason: 'end_turn' } }),
        sse('message_stop', {}),
      ])
    }))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'Why buy a field?' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH).assets }, ctx, async () => true)
    const raw = await readAll(response)
    await Promise.all(pending)
    const view = clientView(raw)
    expect(view.text).toBe('Jeremiah buys the field at Anathoth. It is a pledge.\n\nVerse 2 places him in the court of the prison.')
    expect(view.statuses).toEqual(['Reading Jeremiah 32…'])
    expect((raw.match(/^event: message_start$/gm) || []).length).toBe(1)
    expect((raw.match(/^event: message_stop$/gm) || []).length).toBe(1)
    expect(raw).not.toContain('tool_use')
  })

  it('says it is checking sources while an explicitly requested source search runs', async () => {
    const { assets } = bibleAssets(JEREMIAH, { total: 3 })
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{ messages_used_this_period: 0, message_balance: 0, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      }
      if (url.includes('/rest/v1/rpc/use_message')) return Response.json({})
      if (url === 'https://api.openai.com/v1/responses') return Response.json({ error: { type: 'server_error' } }, { status: 500 })
      if (url === 'https://api.anthropic.com/v1/messages') return sseResponse([
        sse('message_start', { message: { usage: { input_tokens: 5 } } }),
        sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
        sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'I could not verify specific sources just now.' } }),
        sse('content_block_stop', { index: 0 }),
        sse('message_delta', { delta: { stop_reason: 'end_turn' } }),
        sse('message_stop', {}),
      ])
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    }))
    const { ctx, pending } = makeExecutionContext()
    const response = await handleChat(
      chatRequest({ stream: true,
        messages: [{ role: 'user', content: 'Please check specific sources for this claim.' }],
        book: { bookId: 'imitation-of-christ', editionKey: 'original-en', chapterNumber: 1 },
      }),
      { ...env, OPENAI_API_KEY: 'openai-key', ASSETS: assets }, ctx,
      async () => ({ id: userId, email: 'reader@example.com' }), async () => true,
    )
    const view = clientView(await readAll(response))
    await Promise.all(pending)
    expect(view.statuses).toEqual(['Checking sources…'])
    expect(view.order[0]).toBe('status')
    expect(view.text).toBe('I could not verify specific sources just now.')
  })
})

describe('the model upgrade (1 Jan 2027): exact request bodies', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const SAMPLING = ['temperature', 'top_p', 'top_k']

  function captureStream(rounds: string[][]) {
    const bodies: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) return Response.json([{ messages_used_this_period: 0, message_balance: 0, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      if (url.includes('/rest/v1/')) return Response.json({})
      if (url !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      return sseResponse(rounds[Math.min(bodies.length - 1, rounds.length - 1)])
    }))
    return bodies
  }
  const answer = (text: string) => [
    sse('message_start', { message: { usage: { input_tokens: 5 } } }),
    sse('content_block_start', { index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } }),
    sse('content_block_delta', { index: 0, delta: { type: 'signature_delta', signature: 'sig' } }),
    sse('content_block_stop', { index: 0 }),
    sse('content_block_start', { index: 1, content_block: { type: 'text', text: '' } }),
    sse('content_block_delta', { index: 1, delta: { type: 'text_delta', text } }),
    sse('content_block_stop', { index: 1 }),
    sse('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 9 } }),
    sse('message_stop', {}),
  ]

  it('book reader Chat: the new Sonnet at effort medium, no thinking field, no sampling parameters, no forced tool', async () => {
    const bodies = captureStream([answer('Zedekiah moved him.')])
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'Where is Jeremiah held?' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH, { total: 1189 }).assets }, ctx, async () => true)
    const view = clientView(await readAll(response))
    await Promise.all(pending)
    expect(view.text).toBe('Zedekiah moved him.')
    expect(bodies).toHaveLength(1)
    expect(bodies[0].model).toBe('claude-sonnet-5-6')
    expect(bodies[0].model).toBe(COMPANION_MODEL)
    expect(bodies[0].output_config).toEqual({ effort: 'medium' })
    expect(bodies[0]).not.toHaveProperty('thinking')
    expect(bodies[0]).not.toHaveProperty('tool_choice')
    for (const key of SAMPLING) expect(bodies[0]).not.toHaveProperty(key)
    expect((bodies[0].tools as Array<{ name: string }>).map(tool => tool.name)).toEqual(['read_chapter', 'find_in_book'])
  })

  it('a signed-in plain request names its effort: low for a spoken answer, medium when none is sent', async () => {
    for (const [sent, expected] of [['low', 'low'], [undefined, 'medium']] as const) {
      const bodies = captureStream([answer('Athena.')])
      const { ctx, pending } = makeExecutionContext()
      const response = await handleChat(chatRequest({ stream: true, ...(sent ? { effort: sent } : {}), messages: [{ role: 'user', content: 'Who speaks?' }] }),
        env, ctx, async () => ({ id: userId, email: 'reader@example.com' }), async () => true)
      await readAll(response)
      await Promise.all(pending)
      expect(bodies[0]).toMatchObject({ model: 'claude-sonnet-5-6', output_config: { effort: expected } })
      expect(bodies[0]).not.toHaveProperty('thinking')
      for (const key of SAMPLING) expect(bodies[0]).not.toHaveProperty(key)
      vi.unstubAllGlobals()
    }
  })

  it('discards a strict tool call that missed its schema: an error, never a finished answer or a tool run', async () => {
    const { assets, fetches } = bibleAssets(JEREMIAH, { total: 1189 })
    const bodies = captureStream([[
      sse('message_start', { message: { usage: { input_tokens: 5 } } }),
      sse('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
      sse('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Jeremiah is in the court of the prison, as chapter 37 says. ' } }),
      sse('content_block_stop', { index: 0 }),
      sse('content_block_start', { index: 1, content_block: { type: 'tool_use', id: 't1', name: 'read_chapter', input: {} } }),
      sse('content_block_delta', { index: 1, delta: { type: 'input_json_delta', partial_json: '{"chap' } }),
      sse('content_block_stop', { index: 1 }),
      sse('message_delta', { delta: { stop_reason: 'schema_enforcement_failed' } }),
      sse('message_stop', {}),
    ]])
    const { ctx, pending } = makeExecutionContext()
    const response = await handleLabChat(labChatRequest({ stream: true,
      messages: [{ role: 'user', content: 'Where is Jeremiah held?' }], book: { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 },
    }), { ANTHROPIC_API_KEY: 'key', ASSETS: assets }, ctx, async () => true)
    const raw = await readAll(response)
    await Promise.all(pending)
    expect(bodies).toHaveLength(1)
    expect(fetches.some(path => path.includes('ch0'))).toBe(false)
    expect(raw).not.toContain('event: message_stop')
    expect(raw).not.toContain('schema_enforcement_failed')
    expect(raw).toContain('event: error')
  })
})

describe("Chat's web search by Anthropic (1 Jan 2027, behind CHAT_WEB_SEARCH)", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const signedIn = async () => ({ id: userId, email: 'reader@example.com' })
  const book = { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 782 }

  /** The provider's rounds in order; every request body and every ledger row kept. Nothing reaches a real API. */
  function provider(rounds: Array<string[] | Record<string, unknown>>) {
    const bodies: Array<Record<string, unknown>> = []
    const ledger: Array<Record<string, unknown>> = []
    const openai: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) return Response.json([{ messages_used_this_period: 0, message_balance: 0, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
      if (url.includes('/rest/v1/ai_usage_events')) { ledger.push(...[JSON.parse(String(init?.body))].flat()); return new Response(null, { status: 201 }) }
      if (url.includes('/rest/v1/')) return Response.json({})
      if (url.startsWith('https://api.openai.com/')) { openai.push(url); return Response.json({ error: 'unexpected' }, { status: 500 }) }
      if (url !== 'https://api.anthropic.com/v1/messages') return Response.json({ error: 'unexpected fetch' }, { status: 500 })
      bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>)
      const round = rounds[Math.min(bodies.length - 1, rounds.length - 1)]
      return Array.isArray(round) ? sseResponse(round) : Response.json(round)
    }))
    return { bodies, ledger, openai }
  }

  async function ask(question: string, options: { flag?: boolean; stream?: boolean; limit?: boolean } = {}) {
    const { ctx, pending } = makeExecutionContext()
    const rateLimit = async (key: string) => !(options.limit && key.startsWith('source-research:'))
    const response = await handleChat(chatRequest({ ...(options.stream === false ? {} : { stream: true }), messages: [{ role: 'user', content: question }], book }),
      { ...env, OPENAI_API_KEY: 'openai-key', ASSETS: bibleAssets(JEREMIAH, { total: 1189 }).assets, ...(options.flag === false ? {} : { CHAT_WEB_SEARCH: '1' }) },
      ctx, signedIn, rateLimit)
    const raw = options.stream === false ? JSON.stringify(await response.json()) : await readAll(response)
    await Promise.all(pending)
    return raw
  }

  const start = () => sse('message_start', { message: { usage: { input_tokens: 50 } } })
  const text = (index: number, value: string, citations: unknown[] = []) => [
    sse('content_block_start', { index, content_block: { type: 'text', text: '', ...(citations.length ? { citations: [] } : {}) } }),
    ...citations.map(citation => sse('content_block_delta', { index, delta: { type: 'citations_delta', citation } })),
    sse('content_block_delta', { index, delta: { type: 'text_delta', text: value } }),
    sse('content_block_stop', { index }),
  ]
  const search = (index: number, query: string) => [
    sse('content_block_start', { index, content_block: { type: 'server_tool_use', id: `srvtoolu_${index}`, name: 'web_search', input: {} } }),
    sse('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify({ query }) } }),
    sse('content_block_stop', { index }),
  ]
  const results = (index: number, content: unknown) => [
    sse('content_block_start', { index, content_block: { type: 'web_search_tool_result', tool_use_id: `srvtoolu_${index - 1}`, content } }),
    sse('content_block_stop', { index }),
  ]
  const stop = (reason: string, searches = 0) => [
    sse('message_delta', { delta: { stop_reason: reason }, usage: { output_tokens: 40, ...(searches ? { server_tool_use: { web_search_requests: searches } } : {}) } }),
    sse('message_stop', {}),
  ]
  const plain = (answer: string) => [start(), ...text(0, answer), ...stop('end_turn')].flat()
  const keller = { type: 'web_search_result_location', url: 'https://www.britannica.com/biography/Timothy-Keller', title: 'Timothy Keller | Britannica', encrypted_index: 'x', cited_text: 'Keller…' }
  const times = { type: 'web_search_result_location', url: 'https://www.nytimes.com/2023/05/19/keller.html', title: 'Tim Keller, pastor', encrypted_index: 'y', cited_text: 'He wrote…' }
  const found = [{ type: 'web_search_result', url: keller.url, title: keller.title, encrypted_content: 'e', page_age: null }]
  const KELLER_LINE = 'Sources: [britannica.com](https://www.britannica.com/biography/Timothy-Keller "Timothy Keller | Britannica")'
  const toolNames = (body: Record<string, unknown>) => (body.tools as Array<{ name: string }>).map(tool => tool.name)
  const lastSystem = (body: Record<string, unknown>) => { const system = body.system as Array<{ text: string }>; return system[system.length - 1].text }

  it('is off by default: no web search, no rule, the OpenAI source search as before', async () => {
    const { bodies } = provider([plain('Zedekiah moved him.')])
    await ask('What has Tim Keller said about this?', { flag: false })
    expect(toolNames(bodies[0])).toEqual(['read_chapter', 'find_in_book', 'search_reading_sources'])
    expect(JSON.stringify(bodies[0].system)).not.toContain('web_search tool')
  })

  it('never reaches a guest, even with the switch on', async () => {
    const { bodies } = provider([plain('Zedekiah moved him.')])
    const { ctx, pending } = makeExecutionContext()
    await readAll(await handleLabChat(labChatRequest({ stream: true, messages: [{ role: 'user', content: 'What has Keller said about this?' }], book }),
      { ANTHROPIC_API_KEY: 'key', ASSETS: bibleAssets(JEREMIAH, { total: 1189 }).assets, CHAT_WEB_SEARCH: '1' } as Parameters<typeof handleLabChatRoute>[1], ctx, async () => true))
    await Promise.all(pending)
    expect(toolNames(bodies[0])).toEqual(['read_chapter', 'find_in_book'])
    expect(JSON.stringify(bodies[0].system)).not.toContain('web_search')
  })

  it('a book-only question: the tool and its rule are offered, the model answers from the book, no search and no Sources line', async () => {
    const { bodies, openai } = provider([plain('Zedekiah moved him to the court of the prison.')])
    const view = clientView(await ask('Where is Jeremiah held in this chapter?'))
    expect(view.text).toBe('Zedekiah moved him to the court of the prison.')
    expect(view.statuses).toEqual([])
    expect(bodies).toHaveLength(1)
    expect(bodies[0].tools).toEqual([
      expect.objectContaining({ name: 'read_chapter' }), expect.objectContaining({ name: 'find_in_book' }),
      { type: 'web_search_20260318', name: 'web_search', max_uses: 2 },
    ])
    expect(bodies[0]).toMatchObject({ model: 'claude-sonnet-5-6', output_config: { effort: 'medium' } })
    expect(bodies[0]).not.toHaveProperty('tool_choice')
    const rule = lastSystem(bodies[0])
    expect(rule).toContain("Web search: today's date is")
    expect(rule).toContain('what Tim Keller has said about this passage')
    expect(rule).toContain('Never search to explain, define, summarise or interpret the text, and never to check a quotation from this book')
    expect(rule).toContain('never put the reader\'s notes, highlighted passages, personal details or unrelated conversation in it')
    expect(rule).not.toContain(WEB_SEARCH_ASKED_LINE)
    expect(openai).toEqual([])
  })

  it('"don\'t search": the reader\'s no is not a request to search, and the rule tells the model to respect it', async () => {
    const { bodies } = provider([plain('From the text alone: the field is a pledge.')])
    await ask("Don't search the web, just tell me what the field means here.")
    expect(lastSystem(bodies[0])).toContain('Do not search when the reader asks you not to.')
    expect(lastSystem(bodies[0])).not.toContain(WEB_SEARCH_ASKED_LINE)
  })

  it('the Keller request: "Searching the web…" while it runs, the process note dropped, the answer with its Sources line last, searches billed', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const { bodies, ledger } = provider([[
      start(),
      ...text(0, 'Let me look that up.'),
      ...search(1, 'Timothy Keller Jeremiah 32 buying a field'),
      ...results(2, found),
      ...text(3, 'Keller read the field as a sign of hope: '),
      ...text(4, 'he called it buying property in a war zone.', [keller, times, keller]),
      ...stop('end_turn', 1),
    ].flat()])
    const raw = await ask('What has Tim Keller said about Jeremiah buying the field?')
    const view = clientView(raw)
    expect(bodies).toHaveLength(1)
    expect(view.statuses).toEqual(['Searching the web…'])
    expect(view.order[0]).toBe('status')
    expect(view.text).toBe('Keller read the field as a sign of hope: he called it buying property in a war zone.'
      + `\n\n${KELLER_LINE} · [nytimes.com](https://www.nytimes.com/2023/05/19/keller.html "Tim Keller, pastor")`)
    expect(raw.match(/event: message_stop/g)).toHaveLength(1)
    expect(raw.trimEnd().endsWith('event: message_stop\ndata: {"type":"message_stop"}')).toBe(true)
    // One search at $0.01 on top of the tokens; the ledger stores cost and counts, never the query.
    const row = ledger.find(entry => entry.provider === 'anthropic')!
    expect(row.cost_usd).toBeCloseTo((50 * 2 + 40 * 10) / 1e6 + 0.01, 6)
    expect(JSON.stringify(ledger)).not.toContain('Keller')
    const searchLog = log.mock.calls.map(call => String(call[0])).find(line => line.includes('chat_web_search'))!
    expect(JSON.parse(searchLog)).toEqual({ event: 'chat_web_search', searches: 1, errors: 0, outcome: 'answered' })
  })

  it('the S3 wording (real quotes, not a paraphrase) is offered the search, and an explicit "look it up" asks for it first', async () => {
    const { bodies } = provider([plain('Here is what he wrote.'), plain('Here is what he wrote.')])
    await ask('Can you give me his real quotes about this instead of a summary?')
    expect(toolNames(bodies[0])).toContain('web_search')
    expect(lastSystem(bodies[0])).toContain('real quotations and where they were published')
    await ask('Please look it up online: what has Keller said about this chapter?')
    expect(lastSystem(bodies[1])).toContain(WEB_SEARCH_ASKED_LINE)
  })

  it('a failed search comes back as a result, not an exception: the model answers, and the answer ends "Source search: failed"', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    provider([[
      start(),
      ...search(0, 'Keller Jeremiah 32'),
      ...results(1, { type: 'web_search_tool_result_error', error_code: 'unavailable' }),
      ...text(2, 'The web search failed just now, so ask again to retry. In the chapter, the field is a pledge that Judah will be restored.'),
      ...stop('end_turn', 1),
    ].flat()])
    const view = clientView(await ask('What has Keller said about this?'))
    expect(view.statuses).toEqual(['Searching the web…'])
    expect(view.text).toBe('The web search failed just now, so ask again to retry. In the chapter, the field is a pledge that Judah will be restored.\n\nSource search: failed')
    expect(splitSourcesLine(view.text).searchFailure).toBe('failed')
    const searchLog = log.mock.calls.map(call => String(call[0])).find(line => line.includes('chat_web_search'))!
    expect(JSON.parse(searchLog)).toMatchObject({ searches: 1, errors: 1 })
  })

  it('rate-limited: no tool, the model is told to say so, and an asked-for search ends "Source search: did not run"', async () => {
    const { bodies, openai } = provider([plain('The search did not run this time; ask again in a minute.'), plain('He is held in the court of the prison.')])
    const view = clientView(await ask('Search online for what Keller said about this.', { limit: true }))
    expect(toolNames(bodies[0])).toEqual(['read_chapter', 'find_in_book'])
    expect(lastSystem(bodies[0])).toBe(WEB_SEARCH_LIMITED_LINE)
    expect(view.text).toBe('The search did not run this time; ask again in a minute.\n\nSource search: did not run')
    expect(splitSourcesLine(view.text).searchFailure).toBe('limited')
    // An ordinary question past the limit gets no line.
    const second = clientView(await ask('Where is Jeremiah held?', { limit: true }))
    expect(second.text).toBe('He is held in the court of the prison.')
    expect(openai).toEqual([])
  })

  it('a paused turn (pause_turn) goes back unchanged with no new user turn, and the reader sees one whole answer', async () => {
    const { bodies } = provider([
      [start(), ...search(0, 'Keller Jeremiah field'), ...results(1, found), ...stop('pause_turn', 1)].flat(),
      [start(), ...text(0, 'Keller called it a down payment on hope.', [keller]), ...stop('end_turn', 1)].flat(),
    ])
    const raw = await ask('What has Keller said about the field?')
    const view = clientView(raw)
    expect(bodies).toHaveLength(2)
    const sent = bodies[1].messages as Array<{ role: string; content: Array<{ type: string }> | string }>
    expect(sent).toHaveLength(2)
    expect(sent[1].role).toBe('assistant')
    expect((sent[1].content as Array<{ type: string }>).map(block => block.type)).toEqual(['server_tool_use', 'web_search_tool_result'])
    expect(sent[1].content[0]).toMatchObject({ type: 'server_tool_use', name: 'web_search', input: { query: 'Keller Jeremiah field' } })
    expect(bodies[1].tools).toEqual(bodies[0].tools)
    expect(bodies[1]).not.toHaveProperty('tool_choice')
    expect(view.statuses).toEqual(['Searching the web…'])
    expect(view.text).toBe(`Keller called it a down payment on hope.\n\n${KELLER_LINE}`)
    expect(raw.match(/event: message_stop/g)).toHaveLength(1)
    expect(raw).not.toContain('pause_turn')
  })

  it('without streaming, the answer carries its Sources line too', async () => {
    provider([{ id: 'msg', type: 'message', role: 'assistant', stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10, server_tool_use: { web_search_requests: 1 } }, content: [
      { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'Keller' } },
      { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: found },
      { type: 'text', text: 'Keller called it hope.', citations: [keller] },
    ] }])
    const data = JSON.parse(await ask('What has Keller said?', { stream: false })) as { content: Array<{ type: string; text: string }> }
    expect(data.content).toEqual([{ type: 'text', text: `Keller called it hope.\n\n${KELLER_LINE}` }])
  })

  it('the Sources line is part of the answer text the reader saves, so the saved thread shows it again', async () => {
    provider([[start(), ...text(0, 'Keller called it hope.', [keller]), ...stop('end_turn', 1)].flat()])
    const saved = clientView(await ask('What has Keller said?')).text
    expect(splitSourcesLine(saved)).toEqual({
      body: 'Keller called it hope.',
      sources: [{ label: 'britannica.com', url: keller.url, title: keller.title }],
      searchFailure: null,
    })
  })
})
