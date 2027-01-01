/**
 * The PDF layout labeller's Worker route and shared rules (worker/routes/pdfLayout.ts, pdfLayout.ts).
 * The model is a stub: no request leaves the test.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deleteOwnBookWithLayout, handlePdfLayout, type PdfLayoutDeps, type PdfLayoutEnv } from './worker/routes/pdfLayout'
import { handleUserBooks } from './worker/routes/userBooks'
import { fakeUserBooksBucket } from './worker/fakeUserBooksBucket'
import { PDF_LAYOUT_MODEL } from './companionModel'
import {
  LAYOUT_LABELS, LAYOUT_SCHEMA, LAYOUT_SYSTEM_PROMPT, LAYOUT_VERSION, PDF_LAYOUT_BATCH_PAGES, PDF_LAYOUT_MAX_PAGES,
  buildLayoutRequest, isLayoutPageLabels, parseLayoutRequest, readLayoutAnswer, type LayoutPage,
} from './pdfLayout'

const A = '11111111-1111-4111-8111-111111111111'
const SHA = 'ab12cd34ef56ab12cd34ef56'.padEnd(64, '0')
const HEX = SHA.slice(0, 24)

afterEach(() => vi.unstubAllGlobals())

const pageOf = (n: number, blocks = 3): LayoutPage => ({
  n, w: 612, h: 792, body: 11, sig: `${blocks}:${blocks * 10}`,
  blocks: Array.from({ length: blocks }, (_, i) => ({ id: `b${i + 1}`, x: 72, y: 72 + i * 100, w: 468, h: 80, size: i === blocks - 1 ? 8 : 11, font: 'f1', words: 10, text: `Block ${i + 1} of page ${n}.` })),
})
const reply = (pages: LayoutPage[], stop = 'end_turn') => ({
  stop_reason: stop,
  content: [{ type: 'text', text: JSON.stringify({ pages: pages.map(p => ({ page: p.n, sig: p.sig, labels: [{ id: 'b1', label: 'header' }, { id: `b${p.blocks.length}`, label: 'note' }, { id: 'b2', label: 'body' }], order: [] })) }) }],
  usage: { input_tokens: 900, output_tokens: 120, cache_read_input_tokens: 700 },
})

describe('the labelling request and its answer', () => {
  it('checks a batch: an owned book\'s hex, the rules, the layout version, pages of blocks', () => {
    const body = { book: HEX, rules: 12, layout: LAYOUT_VERSION, pages: [pageOf(2), pageOf(1)] }
    expect(parseLayoutRequest(body)?.pages.map(p => p.n)).toEqual([1, 2])
    expect(parseLayoutRequest({ ...body, layout: LAYOUT_VERSION + 1 })).toBeNull()
    expect(parseLayoutRequest({ ...body, book: 'nope' })).toBeNull()
    expect(parseLayoutRequest({ ...body, pages: Array.from({ length: PDF_LAYOUT_BATCH_PAGES + 1 }, (_, i) => pageOf(i + 1)) })).toBeNull()
    expect(parseLayoutRequest({ ...body, pages: [pageOf(1), pageOf(1)] })).toBeNull()
    expect(parseLayoutRequest({ ...body, pages: [pageOf(PDF_LAYOUT_MAX_PAGES + 1)] })).toBeNull()
    expect(parseLayoutRequest({ ...body, pages: [{ ...pageOf(1), blocks: [{ ...pageOf(1).blocks[0], text: 'x'.repeat(401) }] }] })).toBeNull()
    expect(parseLayoutRequest({ ...body, pages: [{ ...pageOf(1), blocks: [{ ...pageOf(1).blocks[0], id: 'b1"; drop' }] }] })).toBeNull()
  })

  it('asks for structured labels with the fixed instructions cached and no sampling parameters', () => {
    const request = buildLayoutRequest([pageOf(1)], PDF_LAYOUT_MODEL)
    expect(request).toMatchObject({ model: PDF_LAYOUT_MODEL, output_config: { effort: 'low', format: { type: 'json_schema', schema: LAYOUT_SCHEMA } } })
    expect(request).not.toHaveProperty('temperature')
    expect(request).not.toHaveProperty('top_p')
    expect(request).not.toHaveProperty('thinking')
    const system = request.system as Array<Record<string, unknown>>
    expect(system).toEqual([{ type: 'text', text: LAYOUT_SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }])
    // Long enough to be cached (a few characters a token).
    expect(LAYOUT_SYSTEM_PROMPT.length).toBeGreaterThan(512 * 3)
    const messages = request.messages as Array<{ role: string; content: string }>
    expect(messages).toHaveLength(1)
    expect(messages[0].role).toBe('user')
    expect(messages[0].content).toContain('b3 x=72 y=272 w=468 h=80 size=8 f1 words=10: "Block 3 of page 1."')
    const schema = LAYOUT_SCHEMA.properties.pages.items
    expect(schema.properties.labels.items.properties.label.enum).toEqual([...LAYOUT_LABELS])
    expect(schema.additionalProperties).toBe(false)
  })

  it('reads no labels from a refusal, a reply cut short, or one that does not parse', () => {
    const sent = [pageOf(1)]
    expect(readLayoutAnswer(reply(sent, 'refusal'), sent)).toEqual({ ok: false, reason: 'refusal' })
    expect(readLayoutAnswer(reply(sent, 'max_tokens'), sent)).toEqual({ ok: false, reason: 'max_tokens' })
    expect(readLayoutAnswer({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"pages": [' }] }, sent)).toEqual({ ok: false, reason: 'malformed' })
    expect(readLayoutAnswer({ stop_reason: 'end_turn', content: [] }, sent)).toEqual({ ok: false, reason: 'malformed' })
  })

  it('keeps only what was asked: known pages with their sig, known blocks, known labels, a whole order', () => {
    const sent = [pageOf(1), pageOf(2)]
    const text = JSON.stringify({ pages: [
      { page: 1, sig: sent[0].sig, labels: [{ id: 'b1', label: 'footer' }, { id: 'b9', label: 'note' }, { id: 'b2', label: 'sidebar' }, { id: 'b1', label: 'note' }, { id: 'b3', label: 'body' }], order: ['b3', 'b1', 'b2'] },
      { page: 2, sig: '9:9', labels: [{ id: 'b1', label: 'note' }], order: [] },
      { page: 7, sig: sent[0].sig, labels: [], order: [] },
      { page: 1, sig: sent[0].sig, labels: [{ id: 'b2', label: 'note' }], order: [] },
    ] })
    const answer = readLayoutAnswer({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '…' }, { type: 'text', text }] }, sent)
    expect(answer).toEqual({ ok: true, pages: [{ page: 1, sig: sent[0].sig, labels: [{ id: 'b1', label: 'footer' }], order: ['b3', 'b1', 'b2'] }] })
    const partial = JSON.stringify({ pages: [{ page: 1, sig: sent[0].sig, labels: [], order: ['b3', 'b1'] }] })
    expect(readLayoutAnswer({ stop_reason: 'end_turn', content: [{ type: 'text', text: partial }] }, sent)).toEqual({ ok: true, pages: [{ page: 1, sig: sent[0].sig, labels: [], order: [] }] })
    expect(isLayoutPageLabels({ page: 1, sig: '3:30', labels: [{ id: 'b1', label: 'note' }], order: [] })).toBe(true)
    expect(isLayoutPageLabels({ page: 1, sig: '3:30', labels: [{ id: 'b1', label: 'nonsense' }], order: [] })).toBe(false)
  })
})

describe('/api/pdf-layout', () => {
  function setup(options: { on?: boolean; premium?: boolean | null; answer?: (pages: LayoutPage[]) => Record<string, unknown> } = {}) {
    const userBooks = fakeUserBooksBucket()
    userBooks.objects.set(`u/${A}/${'a'.repeat(32)}`, {
      key: `u/${A}/${'a'.repeat(32)}`, bytes: new Uint8Array(100), uploaded: new Date('2026-10-01T00:00:00Z'),
      customMetadata: { name: 'Paper.pdf', title: 'Paper', author: '', type: 'pdf', sha256: SHA, createdAt: '2026-10-01T00:00:00.000Z' },
    })
    const env = {
      ANTHROPIC_API_KEY: 'k', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 's', USER_BOOKS: userBooks.bucket,
      ...(options.on === false ? {} : { PDF_LAYOUT: '1' }),
    } as unknown as PdfLayoutEnv
    const ledger: Record<string, unknown>[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/rest/v1/ai_usage_events')) { ledger.push(JSON.parse(String(init?.body))); return new Response(null, { status: 201 }) }
      throw new Error(`unexpected fetch ${String(input)}`)
    }))
    const calls: Array<Record<string, unknown>> = []
    const deps: PdfLayoutDeps = {
      verifyUser: async (_env, request) => request.headers.get('authorization') === 'Bearer a' ? { id: A } : null,
      checkRateLimit: async () => true,
      premiumAccess: async () => options.premium === undefined ? true : options.premium,
      reserveGuestSpend: vi.fn(async () => true),
      fetchAnthropic: vi.fn(async (payload: Record<string, unknown>) => {
        calls.push(payload)
        const sent = (parseLayoutRequest({ book: HEX, rules: 12, layout: LAYOUT_VERSION, pages: lastPages }) ?? { pages: [] }).pages
        return Response.json(options.answer ? options.answer(sent) : reply(sent))
      }),
    }
    let lastPages: LayoutPage[] = []
    const ctx = { waited: [] as Promise<unknown>[], waitUntil(p: Promise<unknown>) { this.waited.push(p) }, passThroughOnException() {} } as unknown as ExecutionContext & { waited: Promise<unknown>[] }
    const post = (pages: LayoutPage[], token = 'a', book = HEX) => {
      lastPages = pages
      return handlePdfLayout(new Request('https://tinct.app/api/pdf-layout', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ book, rules: 12, layout: LAYOUT_VERSION, pages }),
      }), env, ctx, deps)
    }
    const get = (token = 'a', book = HEX, rules = 12) => handlePdfLayout(new Request(`https://tinct.app/api/pdf-layout/${book}?rules=${rules}`, { headers: { Authorization: `Bearer ${token}` } }), env, ctx, deps)
    return { env, deps, ctx, calls, ledger, post, get, objects: userBooks.objects }
  }

  it('does not exist while the switch is off', async () => {
    const w = setup({ on: false })
    expect((await w.get()).status).toBe(404)
    expect((await w.post([pageOf(1)])).status).toBe(404)
    expect(w.calls).toHaveLength(0)
  })

  it('refuses strangers, readers without Premium and books not their own, before any text reaches the model', async () => {
    expect((await setup().get('nobody')).status).toBe(401)
    expect((await setup().post([pageOf(1)], 'nobody')).status).toBe(401)
    for (const premium of [false, null]) {
      const w = setup({ premium })
      const refused = await w.get()
      expect(refused.status).toBe(403)
      expect(await refused.json()).toEqual({ error: 'premium_required' })
      expect((await w.post([pageOf(1)])).status).toBe(403)
      expect(w.calls).toHaveLength(0)
    }
    const w = setup()
    expect((await w.get('a', 'f'.repeat(24))).status).toBe(404)
    expect((await w.post([pageOf(1)], 'a', 'f'.repeat(24))).status).toBe(404)
    expect(w.calls).toHaveLength(0)
  })

  it('labels a batch once, keeps it with the account without the text, and meters the call without the book', async () => {
    const w = setup()
    expect(await (await w.get()).json()).toEqual({ pages: [] })
    const first = await w.post([pageOf(1), pageOf(2)])
    expect(first.status).toBe(200)
    const body = await first.json() as { pages: Array<{ page: number; labels: unknown[] }> }
    expect(body.pages.map(p => p.page)).toEqual([1, 2])
    expect(body.pages[0].labels).toEqual([{ id: 'b1', label: 'header' }, { id: 'b3', label: 'note' }])
    expect(w.calls).toHaveLength(1)
    expect(w.calls[0].model).toBe(PDF_LAYOUT_MODEL)
    await Promise.all(w.ctx.waited)
    expect(w.ledger[0]).toMatchObject({ feature: 'ocr', book_id: 'userbook' })
    const kept = [...w.objects.keys()].filter(key => key.startsWith(`u/${A}/layout/${HEX}/`))
    expect(kept).toEqual([`u/${A}/layout/${HEX}/v${LAYOUT_VERSION}-r12/p1-2.json`])
    expect(new TextDecoder().decode(w.objects.get(kept[0])!.bytes)).not.toContain('Block 1 of page')
    // Asked again: answered as kept, no second call; and the GET serves it.
    expect(await (await w.post([pageOf(1), pageOf(2)])).json()).toEqual(body)
    expect(w.calls).toHaveLength(1)
    expect(((await (await w.get()).json()) as { pages: unknown[] }).pages).toEqual(body.pages)
    expect(await (await w.get('a', HEX, 11)).json()).toEqual({ pages: [] })
    // The same pages with other blocks are labelled afresh.
    await w.post([pageOf(1, 4), pageOf(2, 4)])
    expect(w.calls).toHaveLength(2)
  })

  it('keeps nothing from a refusal, a reply cut short or a malformed one, and answers no pages', async () => {
    for (const answer of [
      (pages: LayoutPage[]) => reply(pages, 'refusal'),
      (pages: LayoutPage[]) => reply(pages, 'max_tokens'),
      () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'not json' }], usage: { input_tokens: 10, output_tokens: 1 } }),
    ]) {
      const w = setup({ answer })
      const response = await w.post([pageOf(1)])
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ pages: [] })
      expect([...w.objects.keys()].some(key => key.includes('/layout/'))).toBe(false)
      await Promise.all(w.ctx.waited)
      expect(w.ledger).toHaveLength(1)
    }
  })

  it('deletes a book\'s labels with the book, and only that book\'s, with the flag on or off', async () => {
    for (const on of [true, false]) {
      const w = setup()
      await w.post([pageOf(1)])
      const other = `u/${A}/layout/${'c'.repeat(24)}/v1-r12/p1-1.json`
      w.objects.set(other, { key: other, bytes: new TextEncoder().encode('{}'), uploaded: new Date(), customMetadata: { pages: '1' } })
      const env = { ...w.env, ...(on ? {} : { PDF_LAYOUT: undefined }) } as unknown as PdfLayoutEnv
      const verify = async (request: Request) => request.headers.get('authorization') === 'Bearer a' ? { id: A } : null
      const request = (token: string) => new Request(`https://tinct.app/api/user-books/${'a'.repeat(32)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
      const remove = (r: Request) => () => handleUserBooks(r, env as never, { verifyUser: verify, checkRateLimit: async () => true, premiumAccess: async () => true })
      // A stranger deletes nothing.
      const refused = request('nobody')
      expect((await deleteOwnBookWithLayout(refused, env.USER_BOOKS, verify, remove(refused))).status).toBe(401)
      expect([...w.objects.keys()].filter(key => key.includes(`/layout/${HEX}/`))).toHaveLength(1)
      const owner = request('a')
      expect((await deleteOwnBookWithLayout(owner, env.USER_BOOKS, verify, remove(owner))).status).toBe(200)
      expect(w.objects.has(`u/${A}/${'a'.repeat(32)}`)).toBe(false)
      expect([...w.objects.keys()].filter(key => key.includes('/layout/'))).toEqual([other])
    }
  })

  it('stops at the per-book cap and when the shared AI ceiling refuses', async () => {
    const w = setup()
    w.objects.set(`u/${A}/layout/${HEX}/v${LAYOUT_VERSION}-r11/p1-600.json`, {
      key: `u/${A}/layout/${HEX}/v${LAYOUT_VERSION}-r11/p1-600.json`, bytes: new TextEncoder().encode('{"pages":[]}'), uploaded: new Date(),
      customMetadata: { pages: String(PDF_LAYOUT_MAX_PAGES - 1) },
    })
    expect((await w.post([pageOf(1)])).status).toBe(200)
    const capped = await w.post([pageOf(2)])
    expect(capped.status).toBe(429)
    expect(await capped.json()).toEqual({ error: 'book_cap' })
    expect(w.calls).toHaveLength(1)
    const resting = setup()
    resting.deps.reserveGuestSpend = vi.fn(async () => false)
    expect((await resting.post([pageOf(1)])).status).toBe(503)
    expect(resting.calls).toHaveLength(0)
  })
})
