import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GUEST_CEILING_MESSAGE, AI_RESTING_MESSAGE, gateSharedAiGeneration, NO_GUEST_HOLD, type HoldGuestSpend } from './worker/lib/aiSpend'
import { resetBookRetrievalCache, type ChapterText } from './worker/lib/bookRetrieval'
import { handleLabChapterNotes } from './worker/routes/labChapterNotes'
import { handleLabCatchUp } from './worker/routes/labCatchUp'
import { handleLabRecap } from './worker/routes/labRecap'

/**
 * Who pays for a shared AI card (chapter notes, Catch me up and Summary entries, recaps), and what each refusal
 * says (Anders, 9 Dec 2026: "signed in users shouldn't be blocked"). A signed-in reader draws only on their own
 * allowance and is recorded against it; the guest ceiling is a backstop for signed-out readers only.
 */
const READER = '11111111-2222-4333-8444-555555555555'
const chapters: Record<number, ChapterText> = {
  1: { number: 1, title: 'Chapter 1', paragraphs: ['Anna arrives at the station.', 'The snow is falling on the platform.', 'Vronsky meets his mother there and sees Anna.'] },
  2: { number: 2, title: 'Chapter 2', paragraphs: ['Levin mows the field with the peasants all day.', 'He forgets himself in the work.'] },
}
const assets = { fetch: async (request: Request) => {
  const path = new URL(request.url).pathname
  if (path.endsWith('/manifest.json')) return Response.json({ chapters: Object.values(chapters).map(c => ({ number: c.number, title: c.title, path: `ch${String(c.number).padStart(4, '0')}.json` })) })
  if (path.startsWith('/data/catch-up/')) return new Response('not found', { status: 404 })
  const match = /ch(\d{4})\.json$/.exec(path)
  const chapter = match ? chapters[Number(match[1])] : undefined
  return chapter ? Response.json(chapter) : new Response('not found', { status: 404 })
} }
const env = { ANTHROPIC_API_KEY: 'k', ASSETS: assets, SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'service' }
const allow = async () => true
const usage = { input_tokens: 400, output_tokens: 40 }
const answers = {
  notes: () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ beats: [{ title: 'The platform', text: 'Anna arrives.' }, { title: 'Snow', text: 'It falls.' }] }) }], usage }),
  entry: () => Response.json({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'write_entry', input: { nothing_to_summarise: false, summary: 'Anna arrives at the station and meets Vronsky.' } }], usage }),
  recap: () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Anna arrives at the station in the falling snow, where Vronsky, meeting his mother, sees her for the first time.' }], usage }),
}

type Route = 'chapter notes' | 'catch-up' | 'recap'
const ROUTES: Route[] = ['chapter notes', 'catch-up', 'recap']

function call(route: Route, deps: Record<string, unknown>, headers: Record<string, string> = {}) {
  const pending: Promise<unknown>[] = []
  const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(p) } } as unknown as ExecutionContext
  const init = (path: string, body: unknown) => new Request(`https://tinct.app${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...headers } })
  const fetchAnthropic = deps.fetchAnthropic ?? vi.fn(async () => route === 'chapter notes' ? answers.notes() : route === 'catch-up' ? answers.entry() : answers.recap())
  const all = { cache: null, ...deps, fetchAnthropic }
  const response = route === 'chapter notes'
    ? handleLabChapterNotes(init('/api/lab-chapter-notes', { bookId: 'anna', editionKey: 'original-en', chapterNumber: 1, kind: 'end' }), env, ctx, allow, all as never)
    : route === 'catch-up'
      ? handleLabCatchUp(init('/api/lab-catch-up', { bookId: 'anna', editionKey: 'original-en', unitId: 'ch-1' }), env, ctx, allow, all as never)
      : handleLabRecap(init('/api/lab-recap', { bookId: 'anna', editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 2 }), env, ctx, allow, all as never)
  return { response, pending, fetchAnthropic: fetchAnthropic as ReturnType<typeof vi.fn> }
}

/** A guest ceiling that is spent: refuses every hold, and counts the attempts. */
function spentCeiling() {
  const hold = vi.fn<HoldGuestSpend>(async (_micros, onRefused) => { onRefused?.('guest_ceiling'); return null })
  return hold
}
const signedIn = { resolveUser: async (request: Request) => (request.headers.get('authorization') === 'Bearer reader' ? READER : null) }

let ledger: Array<{ user_id: string | null; guest_key: string | null; feature: string }>
beforeEach(() => {
  ledger = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (String(url).includes('/rest/v1/ai_usage_events')) ledger.push(JSON.parse(String(init?.body)))
    return new Response(null, { status: 201 })
  }))
})
afterEach(() => { vi.unstubAllGlobals(); resetBookRetrievalCache() })

describe.each(ROUTES)('%s: who pays for a generated card', route => {
  it('a signed-in reader is never refused by a spent guest ceiling, takes nothing from it, and the card is recorded against them', async () => {
    const holdGuestSpend = spentCeiling()
    const { response, pending, fetchAnthropic } = call(route, { ...signedIn, holdGuestSpend, allowsAi: async () => true }, { authorization: 'Bearer reader' })
    const res = await response
    expect(res.status).toBe(200)
    expect(fetchAnthropic).toHaveBeenCalled()
    expect(holdGuestSpend).not.toHaveBeenCalled()
    await Promise.all(pending)
    expect(ledger.length).toBeGreaterThan(0)
    for (const row of ledger) expect(row).toMatchObject({ user_id: READER, guest_key: null })
  })

  it('a signed-in reader at zero gets the allowance refusal (402 allowance_used), never a resting one', async () => {
    const holdGuestSpend = spentCeiling()
    const { response, fetchAnthropic } = call(route, { ...signedIn, holdGuestSpend, allowsAi: async () => false }, { authorization: 'Bearer reader' })
    const res = await response
    expect(res.status).toBe(402)
    expect(await res.json()).toEqual({ error: 'allowance_used' })
    expect(fetchAnthropic).not.toHaveBeenCalled()
    expect(holdGuestSpend).not.toHaveBeenCalled()
  })

  it('a guest at the spent backstop gets cause guest_ceiling and the sign-in copy; nothing is generated', async () => {
    const holdGuestSpend = spentCeiling()
    const { response, fetchAnthropic } = call(route, { ...signedIn, holdGuestSpend, allowsAi: async () => true })
    const res = await response
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ type: 'error', error: { type: 'ai_resting', message: GUEST_CEILING_MESSAGE, cause: 'guest_ceiling' } })
    expect(fetchAnthropic).not.toHaveBeenCalled()
    expect(holdGuestSpend).toHaveBeenCalledTimes(1)
  })

  it('a guest whose ceiling cannot be checked, or whose provider is at its limit, gets "AI is resting"', async () => {
    const unavailable = await (await call(route, { holdGuestSpend: undefined }).response).json()
    expect(unavailable).toEqual({ type: 'error', error: { type: 'ai_resting', message: AI_RESTING_MESSAGE, cause: 'ceiling_unavailable' } })
    const hold = vi.fn<HoldGuestSpend>(async () => NO_GUEST_HOLD)
    const limited = await call(route, { holdGuestSpend: hold, fetchAnthropic: vi.fn(async () => new Response('{}', { status: 429 })) }).response
    expect(limited.status).toBe(503)
    expect(await limited.json()).toEqual({ type: 'error', error: { type: 'ai_resting', message: AI_RESTING_MESSAGE, cause: 'provider_rate_limit' } })
  })

  it('a guest within the backstop generates under a hold, recorded under the guest key', async () => {
    const settle = vi.fn(async () => {})
    const holdGuestSpend = vi.fn<HoldGuestSpend>(async () => ({ release: async () => {}, settle }))
    const { response, pending } = call(route, { ...signedIn, holdGuestSpend })
    expect((await response).status).toBe(200)
    expect(holdGuestSpend).toHaveBeenCalledTimes(1)
    await Promise.all(pending)
    expect(settle).toHaveBeenCalled()
    for (const row of ledger) expect(row.user_id).toBeNull()
  })
})

describe('gateSharedAiGeneration', () => {
  const request = new Request('https://tinct.app/x')
  it('signed in: the allowance decides, and the follow-up holder (Catch me up\'s rewrite) reserves nothing', async () => {
    const holdGuestSpend = spentCeiling()
    const gate = await gateSharedAiGeneration(request, { resolveUser: async () => READER, allowsAi: allow, holdGuestSpend }, 1_000)
    expect(gate).toMatchObject({ ok: true, userId: READER, hold: NO_GUEST_HOLD })
    if (!gate.ok) throw new Error('refused')
    expect(await gate.extraHold!(1_000)).toBe(NO_GUEST_HOLD)
    expect(holdGuestSpend).not.toHaveBeenCalled()
  })
  it('a reader who cannot be resolved (an expired token) is a guest', async () => {
    const gate = await gateSharedAiGeneration(request, { resolveUser: async () => { throw new Error('auth down') }, holdGuestSpend: spentCeiling() }, 1_000)
    expect(gate).toEqual({ ok: false, cause: 'guest_ceiling' })
  })
})
