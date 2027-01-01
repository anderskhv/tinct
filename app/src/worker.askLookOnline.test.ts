/**
 * A reader who asks the companion to look online (30 Dec 2026). "look online", "search the web", "check online",
 * "google it" are a request to check sources, as "check specific sources" already was: the same OpenAI source search
 * runs before the answer (privacy.html: "Until Chat's web search runs through Anthropic, a source check in Chat sends your
 * recent questions to OpenAI too"), and the answer cites what it found as links. With CHAT_WEB_SEARCH on (1 Jan 2027)
 * Anthropic's web search runs instead. A reader's own book (no registry id) had no
 * search at all in the book reader's chat, so the request went unanswered.
 * Every provider call is mocked; nothing reaches Anthropic or OpenAI.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LAB_ASK_POLICY, LAB_ASK_PROVENANCE_RULE } from './companion/labAskPrompt'
import { OWN_TEXT_SOURCES_LINE } from './companion/marginPrompts'
import { createAllowanceGate } from './worker/lib/aiAllowance'
import { explicitlyRequestsSourceSearch, handleChat, handleLabChat } from './worker/routes/chat'

const reader = async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'reader@example.com' })
const allow = async () => true
const env = { ANTHROPIC_API_KEY: 'anthropic-key', OPENAI_API_KEY: 'openai-key', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-role' }
const gateOff = { allowanceGate: createAllowanceGate({}, false) }
// A made-up article a reader added to their own books: no bookId, no kind (the book reader's own-book context).
const context = { bookTitle: 'The Lamplighter of Fenwick', bookAuthor: 'A. Writer', chapterLabel: 'Chapter 1', paragraphs: ['Mara Quill taught physics in a town by the marsh.'], paragraphIndex: 0 }
const history = [
  { role: 'user', content: 'Did Mara Quill really study under Professor Vell?' },
  { role: 'assistant', content: 'The article says so; I cannot confirm more.' },
]
// The book reader's turn as sent (useLabAsk.ts): its location note, then the highlighted passage (labAsk.ts askedContent).
const ask = (content: string) => ({ stream: false, messages: [...history, { role: 'user', content: `[Current reading location for this question: The Lamplighter of Fenwick, Chapter 1, edition Original. Historical messages do not change this location.]\n\n[The reader highlighted this passage:\nMara Quill taught physics. Check online, she said.]\n\n${content}` }], companion: { intent: 'ask', context } })

type Reply = Record<string, unknown>
function stubFetch() {
  const anthropic: Array<Record<string, unknown>> = [], openai: Array<Record<string, unknown>> = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.includes('/rest/v1/profiles')) return Response.json([{ messages_used_this_period: 0, message_balance: 5, subscription_status: 'active', subscription_period_end: null, created_at: '2026-06-01T12:00:00Z' }])
    if (url.includes('/rest/v1/')) return Response.json({})
    if (url === 'https://api.openai.com/v1/responses') {
      openai.push(JSON.parse(String(init?.body)))
      return Response.json({ status: 'completed', output: [{ type: 'web_search_call' }, { type: 'message', content: [{ text: 'A 1998 obituary names Vell as her teacher.', annotations: [{ type: 'url_citation', url: 'https://example.org/quill-obituary', title: 'Obituary: Mara Quill' }] }] }], usage: { input_tokens: 900, output_tokens: 90 } })
    }
    if (url === 'https://api.anthropic.com/v1/messages') {
      anthropic.push(JSON.parse(String(init?.body)))
      return Response.json({ id: 'msg', type: 'message', role: 'assistant', content: [{ type: 'text', text: 'Yes: an obituary names Vell as her teacher.\n\nSources: [Obituary: Mara Quill](https://example.org/quill-obituary)' }], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10 } } satisfies Reply)
    }
    return Response.json({ error: 'unexpected fetch' }, { status: 500 })
  }))
  return { anthropic, openai }
}
async function send(body: unknown, guest = false) {
  const pending: Promise<unknown>[] = []
  const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(Promise.resolve(p)) } } as unknown as ExecutionContext
  const request = new Request(`https://tinct.app/api/${guest ? 'lab-chat' : 'chat'}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' } })
  const response = guest ? await handleLabChat(request, env, ctx, allow, async () => true) : await handleChat(request, env, ctx, reader, allow, gateOff)
  const text = await response.text()
  await Promise.all(pending)
  return { status: response.status, text }
}
const systemText = (body: Record<string, unknown>) => typeof body.system === 'string' ? body.system : (body.system as Array<{ text: string }>).map(block => block.text).join('\n\n')

afterEach(() => { vi.unstubAllGlobals() })

describe('an explicit request to look online', () => {
  it.each([
    'look online pls',
    'Can you search the web for this?',
    'check online please',
    'search online for what Vell said',
    'please look it up online',
    'google it',
    'do a web search on this',
    'søg på nettet',
    'Please check specific sources for this claim.',
  ])('is a request to check sources: %s', message => {
    expect(explicitlyRequestsSourceSearch([{ role: 'user', content: message }])).toBe(true)
  })

  it.each([
    'Is this article available online?',
    'I read it online last year.',
    'I looked online and found nothing.',
    'What does the web of relations mean here?',
    'Who was Professor Vell?',
    'Look at the web of alliances in chapter 3, what does it mean?',
    "Don't search the web, just answer from the text.",
    'How does the book look at the internet?',
    "I couldn't find anything online about Vell.",
    'Kig på nettet af løgne i kapitel 3',
    'theres plenty about it online I believe',
    "Don't check sources, just answer from the text.",
    'What sources did Darwin consult?',
    'Search the text for every mention of the internet.',
    'Look how the narrator describes life online',
    'Look at the scene where they go online',
  ])('is not: %s', message => {
    expect(explicitlyRequestsSourceSearch([{ role: 'user', content: message }])).toBe(false)
  })

  it('runs the source search on a reader\'s own book and cites what it found', async () => {
    const { anthropic, openai } = stubFetch()
    const { status, text } = await send(ask('look online pls'))
    expect(status).toBe(200)
    expect(openai).toHaveLength(1)
    // Their recent questions, without the app's location note.
    expect(openai[0].input).toContain('Did Mara Quill really study under Professor Vell?')
    expect(openai[0].input).toContain('look online pls')
    expect(openai[0].input).not.toContain('Current reading location')
    expect(openai[0].input).not.toContain('taught physics')
    expect(openai[0].store).toBe(false)
    expect(anthropic).toHaveLength(1)
    expect((anthropic[0].tools as Array<{ name: string }>).map(tool => tool.name)).toEqual(['search_reading_sources'])
    const messages = anthropic[0].messages as Array<{ role: string; content: unknown }>
    const result = messages.at(-1)!.content as Array<{ type: string; content: string; is_error?: boolean }>
    expect(result[0].type).toBe('tool_result')
    expect(result[0].is_error).toBeUndefined()
    expect(result[0].content).toContain('https://example.org/quill-obituary')
    expect(systemText(anthropic[0])).toContain(OWN_TEXT_SOURCES_LINE)
    expect(text).toContain('https://example.org/quill-obituary')
  })

  it('leaves an ordinary question on a reader\'s own book without a search', async () => {
    const { anthropic, openai } = stubFetch()
    const { status } = await send(ask('Who was Professor Vell?'))
    expect(status).toBe(200)
    expect(openai).toHaveLength(0)
    expect(anthropic[0].tools).toBeUndefined()
    expect(systemText(anthropic[0])).not.toContain(OWN_TEXT_SOURCES_LINE)
  })

  it("with Chat's web search on (CHAT_WEB_SEARCH=1), asks Anthropic's web search instead of OpenAI", async () => {
    const { anthropic, openai } = stubFetch()
    const pending: Promise<unknown>[] = []
    const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(Promise.resolve(p)) } } as unknown as ExecutionContext
    const request = new Request('https://tinct.app/api/chat', { method: 'POST', body: JSON.stringify(ask('look online pls')), headers: { 'content-type': 'application/json' } })
    const response = await handleChat(request, { ...env, CHAT_WEB_SEARCH: '1' } as typeof env, ctx, reader, allow, gateOff)
    await response.text()
    await Promise.all(pending)
    expect(openai).toHaveLength(0)
    expect(anthropic[0].tools).toEqual([{ type: 'web_search_20260318', name: 'web_search', max_uses: 2 }])
    expect(systemText(anthropic[0])).not.toContain(OWN_TEXT_SOURCES_LINE)
    expect(systemText(anthropic[0])).toContain('The reader asked you to search: search before you answer.')
  })

  it('never searches for a signed-out reader', async () => {
    const { openai } = stubFetch()
    await send(ask('look online pls'), true)
    expect(openai).toHaveLength(0)
  })
})

describe('naming sources', () => {
  it('forbids naming a publication, author or year as a source the companion cannot point to', () => {
    expect(LAB_ASK_POLICY).toContain(LAB_ASK_PROVENANCE_RULE)
    expect(LAB_ASK_PROVENANCE_RULE).toContain('Never name a specific publication, article, interview or date as the source of the open text')
  })
})
