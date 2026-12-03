import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OWN_BOOK_NOTE_MAX_TOKENS,
  OWN_BOOK_NOTE_SYSTEM_PROMPT,
  OWN_BOOK_OVERVIEW_SYSTEM_PROMPT,
  OWN_CATCH_UP_LEDGER_BOOK_ID,
  handleOwnCatchUp,
  type OwnCatchUpDeps,
  type OwnCatchUpEnv,
} from './worker/routes/ownCatchUp'
import { handleUserBooks } from './worker/routes/userBooks'
import { fakeUserBooksBucket } from './worker/fakeUserBooksBucket'
import { OWN_BOOK_NOTE_MAX_CHARS, OWN_BOOK_SUMMARY_VERSION, OWN_CATCH_UP_MAX_CHAPTER_CHARS } from './ownCatchUp'
import { RECAP_FAST_MODEL } from './companionModel'

/**
 * The whole book's Summary on an own book (routes/ownCatchUp.ts, kinds note and overview; 2 Dec 2026).
 * The model is a stub: no request leaves the test. Storage is the private USER_BOOKS fake.
 */

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const SHA = 'ab12cd34ef56ab12cd34ef56'.padEnd(64, '0')
const HEX = SHA.slice(0, 24)
const CH1 = 'Chapter one text. The lamp is lit and Mara waits by the door.'

function setup() {
  const userBooks = fakeUserBooksBucket()
  const book = (owner: string, id: string) => userBooks.objects.set(`u/${owner}/${id}`, {
    key: `u/${owner}/${id}`, bytes: new Uint8Array(100), uploaded: new Date('2026-10-01T00:00:00Z'),
    customMetadata: { name: 'Mine.epub', title: 'Mine', author: '', type: 'epub', sha256: SHA, createdAt: '2026-10-01T00:00:00.000Z' },
  })
  book(A, 'a'.repeat(32))
  book(B, 'b'.repeat(32))
  const env = {
    ANTHROPIC_API_KEY: 'test-key',
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role',
    USER_BOOKS: userBooks.bucket,
  } as unknown as OwnCatchUpEnv
  const ledgerRows: Record<string, unknown>[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/rest/v1/ai_usage_events')) { ledgerRows.push(JSON.parse(String(init?.body))); return new Response(null, { status: 201 }) }
    throw new Error(`unexpected fetch ${url}`)
  }))
  const modelCalls: Array<{ system: string; content: string; model: string; maxTokens: number }> = []
  const fetchAnthropic = vi.fn(async (payload: Record<string, unknown>) => {
    const messages = payload.messages as Array<{ content: string }>
    modelCalls.push({ system: String(payload.system), content: messages[0].content, model: String(payload.model), maxTokens: Number(payload.max_tokens) })
    const summary = payload.system === OWN_BOOK_NOTE_SYSTEM_PROMPT ? 'Mara waits by the lit lamp.' : 'Mara waits, then leaves for the city.'
    return Response.json({ content: [{ type: 'tool_use', name: 'write_entry', input: { nothing_to_summarise: false, summary } }], stop_reason: 'tool_use', usage: { input_tokens: 700, output_tokens: 30 } })
  })
  const users: Record<string, string> = { 'Bearer token-a': A, 'Bearer token-b': B }
  const rateKeys: string[] = []
  const deps: OwnCatchUpDeps = {
    verifyUser: async (_env, request) => { const id = users[request.headers.get('authorization') ?? '']; return id ? { id } : null },
    checkRateLimit: async (key) => { rateKeys.push(key); return true },
    reserveGuestSpend: vi.fn(async () => true),
    allowsAi: vi.fn(async () => true),
    fetchAnthropic,
  }
  const ctx = { waited: [] as Promise<unknown>[], waitUntil(promise: Promise<unknown>) { this.waited.push(promise) }, passThroughOnException() {} } as unknown as ExecutionContext & { waited: Promise<unknown>[] }
  return { env, deps, ctx, userBooks, modelCalls, ledgerRows, rateKeys }
}
type World = ReturnType<typeof setup>

async function post(w: World, body: Record<string, unknown>, token = 'token-a') {
  const response = await handleOwnCatchUp(new Request('https://tinct.app/api/own-catch-up', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ book: HEX, ...body }),
  }), w.env, w.ctx, w.deps)
  await Promise.all(w.ctx.waited)
  return { status: response.status, json: await response.json() as Record<string, any> }
}
const note = (w: World, chapter: number, text = CH1, token?: string) => post(w, { kind: 'note', chapter, text, bookTitle: 'Mine', chapterTitle: `Part ${chapter}` }, token)
const overview = (w: World, notes: Array<{ chapter: number; note: string; title?: string }>, extra: Record<string, unknown> = {}) => post(w, { kind: 'overview', notes, bookTitle: 'Mine', ...extra })
async function lookup(w: World, token = 'token-a') {
  const response = await handleOwnCatchUp(new Request(`https://tinct.app/api/own-catch-up?book=${HEX}&summary=1`, { headers: { Authorization: `Bearer ${token}` } }), w.env, w.ctx, w.deps)
  return { status: response.status, json: await response.json() as Record<string, any> }
}
const keys = (w: World, prefix: string) => [...w.userBooks.objects.keys()].filter(key => key.startsWith(prefix)).sort()

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('own-book Summary: a note per chapter, then an overview', () => {
  it('writes a chapter’s note from that chapter alone, on the fast model, and keeps it privately', async () => {
    const w = setup()
    expect(await note(w, 3)).toEqual({ status: 200, json: { note: 'Mara waits by the lit lamp.', chapter: 3, cached: false } })
    expect(w.modelCalls).toHaveLength(1)
    expect(w.modelCalls[0]).toMatchObject({ system: OWN_BOOK_NOTE_SYSTEM_PROMPT, model: RECAP_FAST_MODEL, maxTokens: OWN_BOOK_NOTE_MAX_TOKENS })
    expect(w.modelCalls[0].content).toContain(CH1)
    expect(w.modelCalls[0].content).not.toContain('Recap so far')
    expect(keys(w, `u/${A}/recaps/`)).toEqual([`u/${A}/recaps/${HEX}/${OWN_BOOK_SUMMARY_VERSION}/n3.json`])
    expect(keys(w, `u/${B}/`)).toEqual([`u/${B}/${'b'.repeat(32)}`])
  })

  it('reuses a note only for the same chapter text, and never another account’s', async () => {
    const w = setup()
    await note(w, 1)
    expect((await note(w, 1)).json.cached).toBe(true)
    expect((await note(w, 1, 'A different text.')).json.cached).toBe(false)
    expect((await note(w, 1, CH1, 'token-b')).json.cached).toBe(false)
    expect(w.modelCalls).toHaveLength(3)
  })

  it('writes the overview from the notes in order, reuses it for the same notes, and says when some are missing', async () => {
    const w = setup()
    const notes = [{ chapter: 1, title: 'One', note: 'Mara waits.' }, { chapter: 2, title: 'Two', note: 'Mara leaves.' }]
    expect(await overview(w, notes)).toEqual({ status: 200, json: { overview: 'Mara waits, then leaves for the city.', cached: false } })
    expect(w.modelCalls[0].system).toBe(OWN_BOOK_OVERVIEW_SYSTEM_PROMPT)
    expect(w.modelCalls[0].content).toContain('One: Mara waits.\n\nTwo: Mara leaves.')
    expect(w.modelCalls[0].content).not.toContain('Some chapters have no note')
    expect((await overview(w, notes)).json.cached).toBe(true)
    expect((await overview(w, notes, { partial: true })).json.cached).toBe(false)
    expect(w.modelCalls[1].content).toContain('Some chapters have no note')
    expect(w.modelCalls).toHaveLength(2)
  })

  it('the lookup returns every stored note in chapter order and the overview, with no AI; owner only', async () => {
    const w = setup()
    for (const chapter of [12, 2, 1]) await note(w, chapter)
    await overview(w, [{ chapter: 1, note: 'x' }])
    w.modelCalls.length = 0
    const found = await lookup(w)
    expect(found.status).toBe(200)
    expect(found.json.notes.map((n: { chapter: number }) => n.chapter)).toEqual([1, 2, 12])
    expect(found.json.overview.overview).toBe('Mara waits, then leaves for the city.')
    expect(w.modelCalls).toEqual([])
    expect((await lookup(w, 'token-b')).json).toEqual({ notes: [], overview: null })
    const other = await handleOwnCatchUp(new Request(`https://tinct.app/api/own-catch-up?book=${'9'.repeat(24)}&summary=1`, { headers: { Authorization: 'Bearer token-a' } }), w.env, w.ctx, w.deps)
    expect(other.status).toBe(404)
  })

  it('refuses malformed and over-long requests before any AI', async () => {
    const w = setup()
    expect((await post(w, { kind: 'note', chapter: 0, text: CH1 })).status).toBe(400)
    expect((await post(w, { kind: 'note', chapter: 1, text: 'x'.repeat(OWN_CATCH_UP_MAX_CHAPTER_CHARS + 1) })).status).toBe(413)
    expect((await post(w, { kind: 'overview', notes: [] })).status).toBe(400)
    expect((await post(w, { kind: 'overview', notes: [{ chapter: 1, note: 'x'.repeat(OWN_BOOK_NOTE_MAX_CHARS + 1) }] })).status).toBe(413)
    expect((await post(w, { kind: 'unknown', chapter: 1, text: CH1 })).status).toBe(400)
    expect(w.modelCalls).toEqual([])
  })
})

describe('own-book Summary: gated and metered as Catch me up always was', () => {
  it('every model call is one catch_up ledger row with the marker book id; stored answers add none', async () => {
    const w = setup()
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    await note(w, 1)
    await note(w, 2)
    await overview(w, [{ chapter: 1, note: 'a' }, { chapter: 2, note: 'b' }])
    await note(w, 1)
    await overview(w, [{ chapter: 1, note: 'a' }, { chapter: 2, note: 'b' }])
    expect(w.ledgerRows).toHaveLength(3)
    for (const row of w.ledgerRows) expect(row).toMatchObject({ feature: 'catch_up', provider: 'anthropic', book_id: OWN_CATCH_UP_LEDGER_BOOK_ID, user_id: A, input_tokens: 700, output_tokens: 30 })
    expect(JSON.stringify(w.ledgerRows)).not.toContain(HEX)
    const lines = log.mock.calls.map(call => String(call[0]))
    expect(lines.map(line => JSON.parse(line).event)).toEqual(['own_book_note_usage', 'own_book_note_usage', 'own_book_overview_usage'])
    for (const line of lines) expect(line).not.toContain('lamp')
    expect(w.rateKeys.filter(key => key.startsWith('own-catch-up-model:'))).toHaveLength(3)
  })

  it('refuses with 402 allowance_used when the allowance is used up and 503 at the spend ceiling; a stored note is served regardless', async () => {
    const w = setup()
    vi.mocked(w.deps.allowsAi!).mockResolvedValueOnce(false)
    expect(await note(w, 1)).toEqual({ status: 402, json: { error: 'allowance_used' } })
    vi.mocked(w.deps.reserveGuestSpend!).mockResolvedValueOnce(false)
    expect((await note(w, 1)).status).toBe(503)
    expect(w.modelCalls).toHaveLength(0)
    await note(w, 1)
    vi.mocked(w.deps.allowsAi!).mockResolvedValue(false)
    expect((await note(w, 1)).json.cached).toBe(true)
  })

  it('a refused model (rate limit) or an unusable answer is 503 or 502, and nothing is stored', async () => {
    const w = setup()
    w.deps.fetchAnthropic = async () => new Response('', { status: 429 })
    expect((await note(w, 1)).status).toBe(503)
    w.deps.fetchAnthropic = async () => Response.json({ content: [], stop_reason: 'max_tokens' })
    expect((await note(w, 1)).status).toBe(502)
    expect(keys(w, `u/${A}/recaps/`)).toEqual([])
  })
})

describe('own-book Summary: deleted with the book', () => {
  it('DELETE /api/user-books/{id} removes the notes and the overview', async () => {
    const w = setup()
    await note(w, 1)
    await overview(w, [{ chapter: 1, note: 'a' }])
    expect(keys(w, `u/${A}/recaps/`)).toHaveLength(2)
    const verifyUser = async (request: Request) => request.headers.get('authorization') === 'Bearer token-a' ? { id: A } : null
    const res = await handleUserBooks(new Request(`https://tinct.app/api/user-books/${'a'.repeat(32)}`, { method: 'DELETE', headers: { Authorization: 'Bearer token-a' } }), { USER_BOOKS: w.userBooks.bucket }, { verifyUser, checkRateLimit: async () => true })
    expect(res.status).toBe(200)
    expect(keys(w, `u/${A}/recaps/`)).toEqual([])
  })
})
