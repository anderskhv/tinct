import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    ctx: any; env: any
    constructor(ctx: any, env: any) { this.ctx = ctx; this.env = env }
  },
}))
import { UsageCoordinator } from './worker/usageCoordinator'
import { CHECK_POOLS_PATH, handleCheckPools } from './worker/routes/checkPools'
import { releaseWarmSignature } from './narration/narrationReleaseAuth'
import { listenTrialSlot, takeListenTrial } from './worker/lib/listenTrial'
import { createGuestSpendHolder } from './worker/lib/aiSpend'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as { DatabaseSync: new (path: string) => any }

function storage() {
  const db = new DatabaseSync(':memory:')
  let alarm: number | null = null
  const exec = (query: string, ...bindings: unknown[]) => {
    const rows = /^\s*SELECT/i.test(query) ? db.prepare(query).all(...bindings) : (db.prepare(query).run(...bindings), [])
    return { toArray: () => rows, one: () => rows[0] }
  }
  return {
    sql: { exec },
    transactionSync<T>(fn: () => T): T { db.exec('BEGIN'); try { const value = fn(); db.exec('COMMIT'); return value } catch (error) { db.exec('ROLLBACK'); throw error } },
    getAlarm: async () => alarm,
    setAlarm: async (value: number) => { alarm = value },
  }
}

/** A namespace of real coordinators (SQLite in memory), one per name, as Cloudflare gives them. */
function namespace() {
  const objects = new Map<string, UsageCoordinator>()
  return {
    names: () => [...objects.keys()],
    getByName(name: string) {
      if (!objects.has(name)) objects.set(name, new UsageCoordinator({ storage: storage() } as unknown as DurableObjectState, {}))
      return objects.get(name)!
    },
  }
}

const KEY = 'test-only-release-key'
async function signed(key = KEY, path = CHECK_POOLS_PATH, method = 'GET') {
  const time = String(Date.now())
  return new Request('https://tinct.app' + path, { method, headers: {
    'x-narration-release-time': time, 'x-narration-release-signature': await releaseWarmSignature(key, method, path, time, ''),
  } })
}

describe('GET /api/release/check-pools', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-30T20:00:00Z')) })
  afterEach(() => vi.useRealTimers())

  it('returns today\'s check counters only, without counting anything', async () => {
    const ns = namespace()
    const env = { USAGE_COORDINATOR: ns as never, XAI_API_KEY: KEY }
    const slot = await listenTrialSlot(env as never, { ip: '203.0.113.9', check: true, day: '2026-12-30' })
    expect(await takeListenTrial(env as never, slot, 3_900)).toBe(true)
    const hold = await createGuestSpendHolder(env as never)(120_000)
    expect(hold).not.toBeNull()
    // A reader's own (hashed-IP) listening day is never read.
    const reader = await listenTrialSlot(env as never, { ip: '198.51.100.7', check: false, day: '2026-12-30' })
    expect(await takeListenTrial(env as never, reader, 100)).toBe(true)
    const before = new Set(ns.names())

    const response = await handleCheckPools(await signed(), env)
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    const body = await response.json()
    expect(body).toEqual({ day: '2026-12-30', listen: { used: 3_900, resetAt: Date.parse('2026-12-31T20:00:00Z') },
      talk: { used: 0, resetAt: null }, guestAi: { usedMicros: 120_000 } })
    expect(JSON.stringify(body)).not.toMatch(/198\.51|203\.0|ip|user|email/i)
    // Reading counted nothing: the next read is the same.
    expect(await (await handleCheckPools(await signed(), env)).json()).toEqual(body)
    // Only the check pools and the guest day were opened, never a reader's object.
    expect(ns.names().filter(name => !before.has(name))).toEqual(['rl:talk-trial:2026-12-30:check'])
  })

  it('refuses an unsigned, wrongly signed or stale request, and other methods', async () => {
    const env = { USAGE_COORDINATOR: namespace() as never, XAI_API_KEY: KEY }
    expect((await handleCheckPools(new Request('https://tinct.app' + CHECK_POOLS_PATH), env)).status).toBe(403)
    expect((await handleCheckPools(await signed('another-key'), env)).status).toBe(403)
    const stale = await signed()
    vi.setSystemTime(Date.now() + 300_001)
    expect((await handleCheckPools(stale, env)).status).toBe(403)
    expect((await handleCheckPools(await signed(), { ...env, XAI_API_KEY: undefined })).status).toBe(403)
    expect((await handleCheckPools(new Request('https://tinct.app' + CHECK_POOLS_PATH, { method: 'POST' }), env)).status).toBe(405)
  })

  it('a signature for this path does not open narration routes, and the other way round', async () => {
    const env = { USAGE_COORDINATOR: namespace() as never, XAI_API_KEY: KEY }
    const time = String(Date.now())
    const forUsage = new Request('https://tinct.app' + CHECK_POOLS_PATH, { headers: {
      'x-narration-release-time': time, 'x-narration-release-signature': await releaseWarmSignature(KEY, 'GET', '/api/narration/usage', time, ''),
    } })
    expect((await handleCheckPools(forUsage, env)).status).toBe(403)
  })

  it('an ended window reads as nothing used', async () => {
    const ns = namespace()
    const env = { USAGE_COORDINATOR: ns as never, XAI_API_KEY: KEY }
    const slot = await listenTrialSlot(env as never, { ip: '', check: true, day: '2026-12-30' })
    await takeListenTrial(env as never, slot, 600)
    expect(ns.getByName(slot.name).peek()).toEqual({ count: 600, resetAt: Date.parse('2026-12-31T20:00:00Z') })
    vi.setSystemTime(new Date('2026-12-31T20:00:00Z'))
    expect(ns.getByName(slot.name).peek()).toEqual({ count: 0, resetAt: null })
  })

  it('is routed by the Worker', async () => {
    const { readFileSync } = await import('node:fs')
    expect(readFileSync('src/worker.ts', 'utf8')).toContain('case CHECK_POOLS_PATH: return handleCheckPools(request, env)')
  })
})
