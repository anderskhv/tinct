/**
 * A deleted account's old sign-in token still verifies until it expires (up to an hour, on every other device the reader
 * used). TIN-29, 28 Dec 2026: another phone kept looking signed in, and its place save was accepted and stored again.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(readonly ctx: unknown, readonly env: unknown) {} } }))
import worker, { resetVerifiedUsersForTest } from './worker'
import { ReaderPositionCoordinator } from './worker/readerPositionCoordinator'
import { deleteAccountData, handleAdminDeleteUser, type AdminAccountsEnv } from './worker/routes/adminAccounts'
import { durableNamespace } from './worker/fakeDurableStorage'
import { fakeUserBooksBucket } from './worker/fakeUserBooksBucket'

const SB = 'https://sb.test'
const GONE = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222'
const DAY = 86_400_000
const b64 = (data: string | Uint8Array) => Buffer.from(data).toString('base64url')
let keys: CryptoKeyPair, jwk: JsonWebKey, rows: Array<Record<string, unknown>>
beforeAll(async () => {
  keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair
  jwk = await crypto.subtle.exportKey('jwk', keys.publicKey)
})
/** Another device's token: same account, its own session. */
async function token(sub: string, session = 'other-device'): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const input = `${b64(JSON.stringify({ alg: 'ES256', typ: 'JWT', kid: 'k' }))}.${b64(JSON.stringify({ sub, session_id: session, email: 'a@example.com', aud: 'authenticated', role: 'authenticated', iss: `${SB}/auth/v1`, exp: now + 3600, iat: now }))}`
  return `${input}.${b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, new TextEncoder().encode(input))))}`
}

function world() {
  const kv = new Map<string, string>()
  const RATE_LIMIT = {
    get: vi.fn(async (key: string) => kv.has(key) ? JSON.parse(kv.get(key)!) : null),
    put: vi.fn(async (key: string, value: string) => { kv.set(key, value) }),
    delete: vi.fn(async (key: string) => { kv.delete(key) }),
  }
  const positions = durableNamespace((state, _name) => new ReaderPositionCoordinator(state as never, { RATE_LIMIT } as never))
  const quiet = () => ({ getByName: () => ({ purge: async () => {}, forgetCreator: async () => 0, usage: async () => [], exportState: async () => ({}), hit: async () => true, hitUnits: async () => true }) })
  const books = fakeUserBooksBucket({ pageSize: 10, log: [] })
  const env = {
    SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: 'service', SUPABASE_ANON_KEY: 'anon', STRIPE_SECRET_KEY: 'stripe', SOCIAL_READING_TIME: '1',
    ASSETS: { fetch: async () => new Response('nf', { status: 404 }) },
    RATE_LIMIT, READER_POSITION: positions.namespace, RECAP_PREPARATION: quiet(), NARRATION_COORDINATOR: quiet(), USAGE_COORDINATOR: quiet(), SHARE_STORE: quiet(), OWN_OCR: quiet(), USER_BOOKS: books.bucket,
  }
  const waits: Promise<unknown>[] = []
  const ask = async (path: string, bearer: string, init: RequestInit = {}) => {
    const response = await worker.fetch(new Request(`https://tinct.app${path}`, { ...init, headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' } }), env as never, { waitUntil: (p: Promise<unknown>) => { waits.push(p) } } as never)
    await Promise.allSettled(waits)
    return response
  }
  const remove = (userId: string) => deleteAccountData(env as unknown as AdminAccountsEnv, { userId, email: 'a@example.com', authUser: { id: userId }, profile: { id: userId } } as never, 'test')
  return { env, kv, positions, books, ask, remove }
}
const place = (chapter: number, at = Date.now()) => JSON.stringify({
  books: { emma: { bookId: 'emma', headerBook: 'emma', chapterNumber: chapter, sequentialChapter: chapter, paragraphIndex: 2, wordIndex: 5, updatedAt: at, deviceId: 'phone', rev: at } },
  finished: {}, hidden: {}, lastSettledBookId: 'emma', lastSettledAt: at, updatedAt: at, deviceId: 'phone',
})
const placeRows = (w: ReturnType<typeof world>, id: string) => Object.keys((w.positions.getByName(id) as ReaderPositionCoordinator).exportState()).filter(key => key !== 'accountDeletedUntil')

beforeEach(() => {
  resetVerifiedUsersForTest()
  rows = []
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/jwks.json')) return Response.json({ keys: [{ ...jwk, kid: 'k', alg: 'ES256', use: 'sig', key_ops: ['verify'] }] })
    if (url.includes('/rest/v1/analytics_events') && init?.method === 'POST') { rows.push(...[JSON.parse(String(init.body))].flat()); return new Response(null, { status: 201 }) }
    if (url.includes('api.stripe.com')) return Response.json({ data: [] })
    if (url.includes('/auth/v1/admin/users/')) return Response.json({})
    return Response.json([])
  }))
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers() })

describe('another device after its account is deleted', () => {
  it('cannot put a place back, and is told the account is gone', async () => {
    const w = world(), old = await token(GONE)
    expect((await w.ask('/api/lab-position', old, { method: 'PUT', body: place(3) })).status).toBe(200)
    expect((await w.remove(GONE)).ok).toBe(true)

    const put = await w.ask('/api/lab-position', old, { method: 'PUT', body: place(4) })
    expect(put.status).toBe(401)
    expect(await put.json()).toMatchObject({ reason: 'account_deleted' })
    expect(placeRows(w, GONE)).toEqual([])
    expect(w.kv.size).toBe(0)
  })

  it('is refused on every route that keeps or returns the reader\'s data, reads included', async () => {
    const w = world(), old = await token(GONE)
    await w.remove(GONE)
    for (const [path, init] of [
      ['/api/lab-position', {}], ['/api/lab-chat-history', {}], ['/api/lab-chat-history', { method: 'PUT', body: '{"threads":[]}' }],
      ['/api/user-books', {}], ['/api/user-books/places', {}], ['/api/reading-time', {}], ['/api/subscription-info', {}],
    ] as Array<[string, RequestInit]>) {
      const response = await w.ask(path, old, init)
      expect([path, init.method ?? 'GET', response.status]).toEqual([path, init.method ?? 'GET', 401])
      expect(await response.json(), path).toMatchObject({ reason: 'account_deleted' })
    }
    expect(w.kv.size).toBe(0)
    expect(w.books.objects.size).toBe(0)
  })

  it('a save is refused even where a read was let through moments before the deletion', async () => {
    const w = world(), old = await token(GONE)
    expect((await w.ask('/api/lab-chat-history', old)).status).toBe(200)
    await w.remove(GONE)
    expect((await w.ask('/api/lab-chat-history', old, { method: 'PUT', body: '{"threads":[]}' })).status).toBe(401)
    expect(w.kv.size).toBe(0)
  })

  it('leaves no event of the account, not even without its name', async () => {
    const w = world(), old = await token(GONE), other = await token(OTHER)
    await w.remove(GONE)
    const event = { deviceId: 'device-abc12345', sessionId: 'session-abc12345', surface: 'lab', path: '/reader', events: [{ name: 'book_opened', at: Date.now(), props: {} }] }
    await w.ask('/api/events', old, { method: 'POST', body: JSON.stringify(event) })
    expect(rows).toEqual([])
    await w.ask('/api/events', other, { method: 'POST', body: JSON.stringify(event) })
    expect(rows.map(row => row.user_id)).toEqual([OTHER])
  })

  it('a report is not kept without its name', async () => {
    const w = world(), old = await token(GONE)
    await w.remove(GONE)
    const before = vi.mocked(fetch).mock.calls.length
    const report = { bookId: 'emma', editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 1, selectedText: 'text', tag: 'typo', comment: 'mine' }
    expect((await w.ask('/api/report-issue', old, { method: 'POST', body: JSON.stringify(report) })).status).toBe(401)
    expect(vi.mocked(fetch).mock.calls.slice(before).filter(([url, init]) => String(url).includes('issue_reports') && init?.method === 'POST')).toEqual([])
  })

  it('running the admin deletion again clears a place that came back before the mark existed, however the id is typed', async () => {
    const w = world(), id = 'abcdefab-1111-4111-8111-111111111111'
    await (w.positions.getByName(id) as ReaderPositionCoordinator).update(id, JSON.parse(place(4)))
    w.kv.set(`lab-position:${id}`, place(4))
    const answer = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (input, init) => String(input).includes('/auth/v1/admin/users/') ? new Response('{}', { status: 404 }) : answer(input, init))
    const again = await handleAdminDeleteUser(new Request('https://tinct.app/api/admin/delete-user', { method: 'POST', body: JSON.stringify({ userId: id.toUpperCase(), confirmEmail: 'gone@tinct.app' }) }), w.env as unknown as AdminAccountsEnv, async () => true)
    expect(await again.json()).toMatchObject({ ok: true, accountAlreadyDeleted: true })
    expect(placeRows(w, id)).toEqual([])
    expect(w.kv.size).toBe(0)
  })

  it('leaves every other reader alone, and a deletion that failed locks nobody out', async () => {
    const w = world(), other = await token(OTHER), old = await token(GONE)
    ;(w.env as { SHARE_STORE: unknown }).SHARE_STORE = { getByName: () => ({ forgetCreator: async () => { throw new Error('down') } }) }
    expect((await w.remove(GONE)).authGone).toBe(false)
    expect((await w.ask('/api/lab-position', old, { method: 'PUT', body: place(3) })).status).toBe(200)
    expect((await w.ask('/api/lab-position', other, { method: 'PUT', body: place(5) })).status).toBe(200)
    expect(placeRows(w, OTHER)).toContain('position')
  })
})

describe('the lookup', () => {
  it('lets a reader in when it fails or hangs', async () => {
    const w = world(), reader = await token(OTHER)
    ;(w.env as { READER_POSITION: unknown }).READER_POSITION = { getByName: () => ({ accountDeleted: async () => { throw new Error('down') } }) }
    expect((await w.ask('/api/lab-chat-history', reader)).status).toBe(200)
    ;(w.env as { READER_POSITION: unknown }).READER_POSITION = { getByName: () => ({ accountDeleted: () => new Promise(() => {}) }) }
    expect((await w.ask('/api/lab-chat-history', reader, { method: 'PUT', body: '{"threads":[]}' })).status).toBe(200)
  })

  it('is asked once a minute for reads and every time for a change', async () => {
    const w = world(), reader = await token(OTHER), asked = vi.fn(async () => false)
    ;(w.env as { READER_POSITION: unknown }).READER_POSITION = { getByName: () => ({ accountDeleted: asked }) }
    for (let i = 0; i < 4; i++) await w.ask('/api/lab-chat-history', reader)
    expect(asked).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 2; i++) await w.ask('/api/lab-chat-history', reader, { method: 'PUT', body: '{"threads":[]}' })
    expect(asked).toHaveBeenCalledTimes(3)
  })
})

describe('the mark in the account\'s place object', () => {
  const object = () => {
    const kv = { get: vi.fn(async () => null as unknown), put: vi.fn(async () => {}), delete: vi.fn(async () => {}) }
    const space = durableNamespace((state, _name) => new ReaderPositionCoordinator(state as never, { RATE_LIMIT: kv } as never))
    return { kv, it: space.getByName(GONE) as ReaderPositionCoordinator, fake: space.instances.get(GONE)!.fake }
  }
  const saved = () => JSON.parse(place(3)) as never

  it('refuses places itself, stays through a second purge, and goes when no old token can be left', async () => {
    const o = object()
    vi.useFakeTimers({ now: Date.now() })
    await o.it.update(GONE, saved())
    await o.it.markAccountDeleted(Date.now() + 8 * DAY)
    await o.it.purge()
    expect(o.it.accountDeleted()).toBe(true)
    await expect(o.it.update(GONE, saved())).rejects.toThrow()
    await expect(o.it.read(GONE)).rejects.toThrow()
    expect(o.it.positionHistory()).toEqual([])
    vi.setSystemTime(Date.now() + 8 * DAY + 1000)
    await o.it.alarm()
    expect(o.it.accountDeleted()).toBe(false)
    expect(o.it.exportState()).toEqual({})
  })

  it('a save under way when the mark is written leaves nothing', async () => {
    const o = object()
    let release!: (value: unknown) => void
    o.kv.get.mockImplementationOnce(() => new Promise(done => { release = done }))
    const saving = o.it.update(GONE, saved())
    await o.it.markAccountDeleted(Date.now() + DAY)
    release(null)
    await expect(saving).rejects.toThrow()
    expect(Object.keys(o.it.exportState())).toEqual(['accountDeletedUntil'])
  })

  it('a copy on its way to the old store when the mark is written is taken away again', async () => {
    const o = object()
    await o.it.update(GONE, saved())
    vi.useFakeTimers({ now: Date.now() + 200_000 })
    let release!: () => void
    o.kv.put.mockImplementationOnce(() => new Promise<void>(done => { release = done }))
    const copying = o.it.alarm()
    await vi.waitFor(() => expect(o.kv.put).toHaveBeenCalled())
    await o.it.markAccountDeleted(Date.now() + DAY)
    release()
    await copying
    expect(o.kv.delete).toHaveBeenCalledWith(`lab-position:${GONE}`)
    expect(o.it.accountDeleted()).toBe(true)
  })
})
