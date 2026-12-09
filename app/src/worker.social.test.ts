import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './worker'
import { handleSocial, runLeaderboardCron, serveProfilePage, withAddedBooks, type SocialDeps } from './worker/routes/social'
import { handleProfiles } from './worker/routes/profiles'
import type { AccountRow, ProfileStore, PublicCardRow, ReaderProfileRow } from './worker/lib/profileStore'
import { supabaseSocialStore, type AdminProfileRow, type LedgerDayRow, type ReportRow, type SocialStore } from './worker/lib/socialStore'
import { effectiveVisibility } from './social/profileRules'
import { leaderboardWindow, rankRows, windowSeconds, type BoardCard } from './social/socialRules'
import { readingTimeStats, type LedgerRow } from './readingTime/model'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'
const D = '44444444-4444-4444-8444-444444444444'
const E = '55555555-5555-4555-8555-555555555555'
const NAMES: Record<string, string> = { [A]: 'Anders', [B]: 'Bea', [C]: 'Carl', [D]: 'Dora', [E]: 'Erik' }

const NOW = Date.parse('2026-10-14T12:00:00Z')
const on = { SOCIAL_PROFILES: '1', SOCIAL_FRIENDS: '1', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-role' }

function day(offset: number): string {
  return new Date(NOW + offset * 86_400_000).toISOString().slice(0, 10)
}

/** reader_profiles, profiles, follows, blocks, reading_time, the 7-day cache and reports, in memory, as the SQL defines them. */
class World implements ProfileStore, SocialStore {
  profiles = new Map<string, ReaderProfileRow & { hidden_at: string | null }>()
  accounts = new Map<string, AccountRow>()
  follows: [string, string][] = []
  blocks: [string, string][] = []
  ledger: LedgerDayRow[] = []
  board = new Map<string, number>()
  refreshedAt: string | null = null
  refreshes = 0
  reports: ReportRow[] = []
  /** reader_profiles.internal */
  internal = new Set<string>()
  /** profiles.is_test (every test account is also internal) */
  tests = new Set<string>()
  countCalls = 0
  now = NOW

  add(id: string, over: Partial<ReaderProfileRow> = {}, confirmed = true) {
    this.profiles.set(id, {
      id, display_name: NAMES[id], handle: NAMES[id].toLowerCase(), picture_kind: 'initial', picture_value: null, picture_review: 'none',
      background_kind: 'library', background_value: null, background_review: 'none', visibility: 'everyone', show_reading: true, show_time: true,
      on_leaderboard: true, new_books_open_in: 'modern', auto_created: false, set_up_at: '2026-10-01T00:00:00Z', prompted_at: null, hidden_at: null, ...over,
    })
    this.accounts.set(id, { email_opt_in: false, email_confirmed_at: confirmed ? '2026-10-01T00:00:00Z' : null, email_consent_version: null })
  }
  read(id: string, offset: number, minutes: number, bookId = 'frankenstein') {
    this.ledger.push({ user_id: id, day: day(offset), book_id: bookId, read_seconds: minutes * 60, listen_seconds: 0 })
  }
  befriend(x: string, y: string) { this.follows.push([x, y], [y, x]) }

  /** public_profile_cards */
  card(row: ReaderProfileRow & { hidden_at: string | null }): PublicCardRow | null {
    if (row.visibility === 'only_me' || row.hidden_at) return null
    const stored = (row.picture_kind === 'upload' || row.picture_kind === 'google') && row.picture_review !== 'approved'
    const bg = row.background_kind === 'upload' && row.background_review !== 'approved'
    return {
      id: row.id, handle: row.handle, display_name: row.display_name,
      picture_kind: stored ? 'initial' : row.picture_kind, picture_value: stored ? null : row.picture_value,
      background_kind: bg ? 'library' : row.background_kind, background_value: bg ? null : row.background_value,
      visibility: effectiveVisibility(row.visibility, Boolean(this.accounts.get(row.id)?.email_confirmed_at)),
      show_reading: row.show_reading, show_time: row.show_time, on_leaderboard: row.on_leaderboard, internal: this.internal.has(row.id),
    }
  }
  cards(): PublicCardRow[] { return [...this.profiles.values()].map(row => this.card(row)).filter(Boolean) as PublicCardRow[] }

  // ProfileStore
  async getOwn(id: string) { const row = this.profiles.get(id); if (!row) return null; const { hidden_at: _hidden, ...own } = row; return own }
  async getAccount(id: string) { return this.accounts.get(id) ?? null }
  async takenHandles(candidates: string[]) { return new Set([...this.profiles.values()].map(row => row.handle).filter(handle => candidates.includes(handle))) }
  async create(row: ReaderProfileRow) { this.profiles.set(row.id, { ...row, hidden_at: null }); return 'ok' as const }
  async update(id: string, patch: Partial<ReaderProfileRow>) { this.profiles.set(id, { ...this.profiles.get(id)!, ...patch }); return 'ok' as const }
  async updateAccount(id: string, patch: Partial<AccountRow>) { this.accounts.set(id, { ...this.accounts.get(id)!, ...patch }) }
  async getCardByHandle(handle: string) { const row = [...this.profiles.values()].find(item => item.handle === handle); return row ? this.card(row) : null }
  async getCardById(id: string) { const row = this.profiles.get(id); return row ? this.card(row) : null }
  async relation(viewer: string, owner: string) {
    return {
      viewerFollowsOwner: this.follows.some(([f, t]) => f === viewer && t === owner),
      ownerFollowsViewer: this.follows.some(([f, t]) => f === owner && t === viewer),
      blocked: this.blocks.some(([x, y]) => (x === viewer && y === owner) || (x === owner && y === viewer)),
    }
  }

  // SocialStore
  async following(id: string) { return this.follows.filter(([f]) => f === id).map(([, t]) => t) }
  async followers(id: string) { return this.follows.filter(([, t]) => t === id).map(([f]) => f) }
  async blockedEitherWay(id: string) { return new Set(this.blocks.filter(([x, y]) => x === id || y === id).map(([x, y]) => (x === id ? y : x))) }
  async blockedByMe(id: string) { return this.blocks.filter(([x]) => x === id).map(([, y]) => y) }
  async follow(f: string, t: string) { if (!this.follows.some(([x, y]) => x === f && y === t)) this.follows.push([f, t]) }
  async unfollow(f: string, t: string) { this.follows = this.follows.filter(([x, y]) => !(x === f && y === t)) }
  async block(x: string, y: string) {
    if (!this.blocks.some(([a, b]) => a === x && b === y)) this.blocks.push([x, y])
    this.follows = this.follows.filter(([f, t]) => !((f === x && t === y) || (f === y && t === x)))
  }
  async unblock(x: string, y: string) { this.blocks = this.blocks.filter(([a, b]) => !(a === x && b === y)) }
  async cardsByIds(ids: string[]) { return this.cards().filter(card => ids.includes(card.id)) as BoardCard[] }
  async searchReaders(query: { kind: 'handle'; handle: string } | { kind: 'name'; text: string }) {
    return this.cards().filter(card => (card.visibility === 'friends' || card.visibility === 'everyone') && (query.kind === 'handle'
      ? card.handle === query.handle
      : card.display_name.toLowerCase().includes(query.text.toLowerCase()) || card.handle.includes(query.text.toLowerCase()))) as BoardCard[]
  }
  async everyoneBoardCards() { return this.cards().filter(card => card.visibility === 'everyone' && card.on_leaderboard && card.show_time) as BoardCard[] }
  async everyoneReaderCount() { this.countCalls++; return (await this.everyoneBoardCards()).filter(card => !card.internal).length }
  async markInternal(id: string) { this.internal.add(id) }
  async testAccounts(ids: string[]) { return new Set(ids.filter(id => this.tests.has(id))) }
  weekLedgerCalls = 0
  async weekLedger(ids: string[], since: string) {
    this.weekLedgerCalls++
    return this.ledger.filter(row => ids.includes(row.user_id) && row.day >= since && row.book_id !== '_earlier')
  }
  async boardSeconds(ids: string[]) { return new Map([...this.board].filter(([id]) => ids.includes(id))) }
  async boardRefreshedAt() { return this.refreshedAt }
  async refreshBoard() { this.refreshes++; this.board = windowSeconds(this.ledger, this.now); this.refreshedAt = new Date(this.now).toISOString() }
  async ledgerSince(ids: string[] | null, since: string, bookIds?: string[]) {
    return this.ledger.filter(row => (!ids || ids.includes(row.user_id)) && row.day >= since && (!bookIds || bookIds.includes(row.book_id)))
  }
  async report(row: { reporter: string; reported: string; handle: string; reason: ReportRow['reason'] }) {
    if (this.reports.some(r => r.reporter === row.reporter && r.reported === row.reported && !r.resolved_at)) return 'duplicate' as const
    this.reports.push({ id: this.reports.length + 1, ...row, created_at: new Date(this.now).toISOString(), resolved_at: null, resolution: null })
    return 'ok' as const
  }
  async openReports() { return this.reports.filter(r => !r.resolved_at) }
  async resolveReport(id: number, resolution: string) { const r = this.reports.find(item => item.id === id); if (r) { r.resolved_at = 'now'; r.resolution = resolution } }
  async pendingReviews() { return [...this.profiles.values()].filter(row => row.picture_review === 'pending' || row.background_review === 'pending') as AdminProfileRow[] }
  async recentPhotos() { return [...this.profiles.values()].filter(row => ['upload', 'google'].includes(row.picture_kind) || row.background_kind === 'upload') as AdminProfileRow[] }
  async adminProfiles(q: string) { return [...this.profiles.values()].filter(row => row.display_name.toLowerCase().includes(q.toLowerCase())) as AdminProfileRow[] }
  async adminProfile(id: string) { return (this.profiles.get(id) ?? null) as AdminProfileRow | null }
  async adminUpdate(id: string, patch: Record<string, unknown>) { this.profiles.set(id, { ...this.profiles.get(id)!, ...patch } as never); return 'ok' as const }
}

const CATALOGUE = new Map([
  ['frankenstein', { id: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', wordCount: 75000, art: { src: '/lab/library_2/assets/frankenstein.jpg' }, readingStructure: { chapters: Array.from({ length: 24 }, (_, i) => ({ number: i + 1, title: `Chapter ${i + 1}` })) } }],
  ['meditations', { id: 'meditations', title: 'Meditations', author: 'Marcus Aurelius', wordCount: 60000, art: { src: '/lab/library_2/assets/meditations.jpg' }, readingStructure: { chapters: Array.from({ length: 12 }, (_, i) => ({ number: i + 1, title: `Book ${i + 1}` })) } }],
])

function deps(world: World, extra: Partial<SocialDeps> = {}): SocialDeps {
  return {
    profiles: world, social: world, now: () => world.now,
    verifyUser: async request => {
      const token = request.headers.get('authorization')?.slice(7)
      return token ? { id: token, email: `${token}@readers.tinct.app` } : null
    },
    verifySiteAdmin: async request => request.headers.get('authorization') === `Bearer ${A}`,
    catalogue: async () => CATALOGUE as never,
    position: async () => null,
    // The small worlds below test who appears; the threshold has its own tests.
    everyoneMinReaders: 0,
    ledger: async id => world.ledger.filter(row => row.user_id === id).map(row => ({ day: row.day, bookId: row.book_id, read: row.read_seconds, listen: row.listen_seconds }) as LedgerRow),
    ...extra,
  }
}

async function api(world: World, path: string, as: string | null, init: RequestInit = {}, extra: Partial<SocialDeps> = {}, env: Record<string, unknown> = on) {
  const headers = new Headers(init.headers)
  if (as) headers.set('authorization', `Bearer ${as}`)
  if (init.body) headers.set('content-type', 'application/json')
  return handleSocial(new Request(`https://tinct.app${path}`, { ...init, headers }), env as never, deps(world, extra))
}

const json = async (response: Response) => response.json() as Promise<Record<string, any>>
const board = async (world: World, as: string, tab: 'friends' | 'everyone') => json(await api(world, `/api/social/board?tab=${tab}`, as))
const names = (data: Record<string, any>) => (data.entries as Array<{ name: string }>).map(entry => entry.name)

function everyoneWorld(): World {
  const world = new World()
  for (const id of [A, B, C, D, E]) world.add(id)
  return world
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('switch off', () => {
  it('every social route is a 404 and nothing is read', async () => {
    const world = everyoneWorld()
    const spy = vi.spyOn(world, 'following')
    for (const env of [{ ...on, SOCIAL_FRIENDS: '0' }, { ...on, SOCIAL_PROFILES: '0' }, { ...on, SOCIAL_FRIENDS: undefined }]) {
      for (const path of ['/api/social/board', '/api/social/find', '/api/social/profile/bea', '/api/admin/social']) {
        expect((await api(world, path, A, {}, {}, env)).status).toBe(404)
      }
    }
    expect(spy).not.toHaveBeenCalled()
  })

  it('the Worker router leaves /@handle, /admin/social, their assets and the pages exactly as before; /friends opens the Leaderboard card', async () => {
    const assets = vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname
      if (path.startsWith('/lab/library_2/') || path === '/lab/sign-in/' || path === '/reader') return new Response('<html><head><title>x</title></head><body></body></html>', { headers: { 'content-type': 'text/html' } })
      if (path === '/lab/admin-social/') return new Response('<html><head></head><body>page</body></html>', { headers: { 'content-type': 'text/html' } })
      return new Response('Not found', { status: 404 })
    })
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')))
    const ctx = { waitUntil: () => {} } as unknown as ExecutionContext
    const base = { ASSETS: { fetch: assets }, SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' }
    for (const vars of [{}, { SOCIAL_FRIENDS: '1' }, { SOCIAL_PROFILES: '1' }, { SOCIAL_FRIENDS: '1', SOCIAL_PROFILES: '0' }]) {
      const env = { ...base, ...vars } as never
      for (const path of ['/@anders', '/admin/social', '/lab/admin-social/index.html', '/api/social/board', '/api/admin/social']) {
        const response = await worker.fetch(new Request(`https://tinct.app${path}`), env, ctx)
        expect(response.status, `${path} ${JSON.stringify(vars)}`).toBe(404)
      }
      const library = await worker.fetch(new Request('https://tinct.app/library'), env, ctx)
      expect(await library.text()).not.toContain('tinct-friends')
      // The old Friends page is the Leaderboard card (Find readers for its Find tab), switch or not.
      const friends = await worker.fetch(new Request('https://tinct.app/friends?tab=find'), env, ctx)
      expect(friends.status).toBe(302)
      expect(friends.headers.get('Location')).toBe('/library?card=find')
    }
  })
})

describe('the 7-day window', () => {
  it('counts today and the six days before (plus a reader already in tomorrow), never older days or time from before the ledger', () => {
    const rows = [
      { user_id: A, day: day(0), book_id: 'frankenstein', read_seconds: 600, listen_seconds: 60 },
      { user_id: A, day: day(-6), book_id: 'frankenstein', read_seconds: 600, listen_seconds: 0 },
      { user_id: A, day: day(-7), book_id: 'frankenstein', read_seconds: 9000, listen_seconds: 0 },
      { user_id: A, day: day(1), book_id: 'odyssey', read_seconds: 300, listen_seconds: 0 },
      { user_id: A, day: day(-1), book_id: '_earlier', read_seconds: 99999, listen_seconds: 0 },
      { user_id: B, day: day(-8), book_id: 'odyssey', read_seconds: 600, listen_seconds: 0 },
    ]
    const seconds = windowSeconds(rows, NOW)
    expect(seconds.get(A)).toBe(600 + 60 + 600 + 300)
    expect(seconds.has(B)).toBe(false)
    expect(leaderboardWindow(NOW)).toEqual({ start: day(-6), end: day(1), today: day(0) })
  })

  it('ranks by time in the window; equal times share a rank', () => {
    const ranked = rankRows([{ n: 'b', s: 10 }, { n: 'a', s: 30 }, { n: 'c', s: 10 }, { n: 'd', s: 5 }], r => r.s, r => r.n)
    expect(ranked.map(r => [r.row.n, r.rank])).toEqual([['a', 1], ['b', 2], ['c', 2], ['d', 4]])
  })

  it('a week later the old reading has left the board', async () => {
    const world = everyoneWorld()
    world.read(B, 0, 120); world.read(C, -3, 60); world.read(D, -9, 600); world.read(A, 0, 30)
    const first = await board(world, A, 'everyone')
    expect(names(first)).toEqual(['Bea', 'Carl', 'You'])
    expect(first.me).toMatchObject({ rank: 3, duration: '30 m' })
    world.now = NOW + 4 * 86_400_000
    world.refreshedAt = new Date(NOW).toISOString()
    const later = await board(world, A, 'everyone')
    // Read live from the ledger (20 Oct 2026): the cache is not rebuilt on read.
    expect(world.refreshes).toBe(0)
    expect(names(later)).toEqual(['Bea', 'You'])
  })

  it('the fallback cache is rebuilt at least hourly: the cron in the first run of each hour; on read only when the live read fails and the cache is stale', async () => {
    const world = everyoneWorld()
    expect(await runLeaderboardCron(on as never, Date.parse('2026-10-14T13:04:00Z'), world)).toBe(true)
    expect(await runLeaderboardCron(on as never, Date.parse('2026-10-14T13:24:00Z'), world)).toBe(false)
    expect(await runLeaderboardCron({ ...on, SOCIAL_FRIENDS: '0' } as never, Date.parse('2026-10-14T14:04:00Z'), world)).toBe(false)
    expect(world.refreshes).toBe(1)
    // Live: a stale cache is left alone (the cron keeps it for the fallback).
    world.refreshedAt = new Date(NOW - 70 * 60_000).toISOString()
    await board(world, A, 'friends')
    expect(world.refreshes).toBe(1)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(world, 'weekLedger').mockRejectedValue(new Error('reading_time 503'))
    world.refreshedAt = new Date(NOW - 30 * 60_000).toISOString()
    await board(world, A, 'friends')
    expect(world.refreshes).toBe(1)
    world.refreshedAt = new Date(NOW - 70 * 60_000).toISOString()
    await board(world, A, 'friends')
    expect(world.refreshes).toBe(2)
  })

  it('the board is live and says what Your reading says (20 Oct 2026: a new reader saw 16 m on You, 0 m on the board)', async () => {
    const world = everyoneWorld()
    world.befriend(A, B); world.befriend(A, C)
    world.read(B, 0, 30); world.read(C, -2, 20)
    // The hourly cache was built ten minutes ago, before the new reader read.
    await world.refreshBoard()
    world.refreshedAt = new Date(NOW - 10 * 60_000).toISOString()
    world.read(A, 0, 16)
    const yourReading = (id: string, today: string) => readingTimeStats(world.ledger.filter(row => row.user_id === id).map(row => ({ day: row.day, bookId: row.book_id, read: row.read_seconds, listen: row.listen_seconds })), today).last7Seconds
    for (const tab of ['friends', 'everyone'] as const) {
      const data = await board(world, A, tab)
      expect(data.me, tab).toMatchObject({ seconds: 16 * 60, duration: '16 m' })
      expect(data.me.seconds).toBe(yourReading(A, day(0)))
      expect(data.refreshedAt).toBe(new Date(NOW).toISOString())
    }
    // The You card's "Nth of M" is the same computation.
    expect(await json(await api(world, '/api/social/rank', A))).toEqual({ rank: 3, total: 3, seconds: 16 * 60 })
    expect(world.refreshes).toBe(1)
  })

  it('the same 7 days as Your reading: the viewer\'s own date, and the seven days ending tomorrow once there is time there', async () => {
    const world = everyoneWorld()
    world.befriend(A, B)
    // A reader west of UTC, whose today is still yesterday by UTC: their 7 days run day(-7)..day(-1).
    world.read(A, -7, 10); world.read(A, -1, 5)
    // Bea already has time on tomorrow: her 7 days run day(-5)..day(1), so day(-6) has left them.
    world.read(B, -6, 40); world.read(B, 1, 3); world.read(B, 0, 2)
    const ledgerOf = (id: string) => world.ledger.filter(row => row.user_id === id).map(row => ({ day: row.day, bookId: row.book_id, read: row.read_seconds, listen: row.listen_seconds }))
    const west = await json(await api(world, `/api/social/board?tab=friends&today=${day(-1)}`, A))
    expect(west.me.seconds).toBe(readingTimeStats(ledgerOf(A), day(-1)).last7Seconds)
    expect(west.me.seconds).toBe(15 * 60)
    expect(west.entries.find((entry: { name: string }) => entry.name === 'Bea').seconds).toBe(readingTimeStats(ledgerOf(B), day(0)).last7Seconds)
    expect(west.entries.find((entry: { name: string }) => entry.name === 'Bea').seconds).toBe(5 * 60)
    expect((await json(await api(world, `/api/social/rank?today=${day(-1)}`, A))).seconds).toBe(15 * 60)
    // Without a date, or with one no device can have, the UTC date.
    for (const path of ['/api/social/board?tab=friends', `/api/social/board?tab=friends&today=${day(-3)}`, '/api/social/board?tab=friends&today=nonsense']) {
      expect((await json(await api(world, path, A))).me.seconds, path).toBe(5 * 60)
    }
  })
})

describe('friends and the Friends board', () => {
  it('friends are mutual follows; a one-way follow is not on the Friends board; your own row always shows', async () => {
    const world = everyoneWorld()
    world.befriend(A, B)
    world.follows.push([A, C])
    world.follows.push([D, A])
    world.read(B, 0, 60); world.read(C, 0, 90); world.read(D, 0, 100)
    const data = await board(world, A, 'friends')
    expect(names(data)).toEqual(['Bea', 'You'])
    expect(data.me).toMatchObject({ rank: 2, me: true, duration: '0 m' })
    const rank = await json(await api(world, '/api/social/rank', A))
    expect(rank).toEqual({ rank: 2, total: 2, seconds: 0 })
  })

  it('a row carries only name, picture and reading time (privacy notice), and `me` for your own; no id or book; another reader\'s row their handle, for a profile the viewer can already open', async () => {
    const world = everyoneWorld()
    world.befriend(A, B); world.befriend(A, C)
    world.profiles.get(C)!.show_reading = false
    world.read(B, 0, 60, 'meditations'); world.read(B, -1, 10, 'frankenstein'); world.read(C, 0, 30, 'frankenstein')
    for (const tab of ['friends', 'everyone'] as const) {
      const data = await board(world, A, tab)
      for (const entry of [...data.entries, data.me]) {
        expect(Object.keys(entry).sort()).toEqual(entry.me ? ['duration', 'me', 'name', 'picture', 'rank', 'seconds'] : ['duration', 'handle', 'me', 'name', 'picture', 'rank', 'seconds'])
      }
      expect(data.entries.map((e: { name: string; me: boolean; handle?: string }) => [e.name, e.me, e.handle])).toEqual([['Bea', false, 'bea'], ['Carl', false, 'carl'], ['You', true, undefined]])
      const text = JSON.stringify(data)
      for (const leak of ['"handle":"anders"', B, C, A, 'Meditations', 'Frankenstein', '"book"', '"id"']) expect(text).not.toContain(leak)
    }
  })

  it('every reader on a board is one whose profile that viewer can already open; the profile keeps its own rules', async () => {
    // Friends board: friends with a Friends or Everyone profile (Everyone unconfirmed counts as Friends).
    const world = new World()
    world.add(A); world.add(B, { visibility: 'friends' }); world.add(C, {}, false); world.add(D, { show_reading: false }); world.add(E)
    world.befriend(A, B); world.befriend(A, C); world.befriend(A, D)
    for (const id of [B, C, D, E]) world.read(id, 0, 60)
    for (const [viewer, tab] of [[A, 'friends'], [A, 'everyone'], [E, 'everyone'], [E, 'friends']] as const) {
      const data = await board(world, viewer, tab)
      for (const entry of data.entries.filter((e: { me: boolean }) => !e.me)) {
        const response = await api(world, `/api/social/profile/${entry.handle}`, viewer)
        expect(response.status, `${tab} ${entry.name} for ${NAMES[viewer]}`).toBe(200)
        expect((await json(response)).profile.limited, `${tab} ${entry.name}`).toBe(false)
      }
    }
    // A stranger's Everyone board never lists the Friends profile or the unconfirmed one.
    expect(names(await board(world, E, 'everyone')).sort()).toEqual(['Dora', 'You'])
    // Show what I'm reading off: the profile opened from the board shows no books, as from a link.
    expect((await json(await api(world, '/api/social/profile/dora', A))).profile.readingNow).toBeNull()
  })
})

describe('the leaderboard is opt-in', () => {
  it('a reader appears only with "appear on the leaderboard" and "show my reading time" on', async () => {
    const world = everyoneWorld()
    world.befriend(A, B); world.befriend(A, C); world.befriend(A, D)
    world.profiles.get(B)!.on_leaderboard = false
    world.profiles.get(C)!.show_time = false
    for (const id of [B, C, D]) world.read(id, 0, 60)
    expect(names(await board(world, A, 'friends'))).toEqual(['Dora', 'You'])
    expect(names(await board(world, A, 'everyone'))).toEqual(['Dora', 'You'])
  })

  it('switching "appear on the leaderboard" off removes you at once (well within the hour)', async () => {
    const world = everyoneWorld()
    world.befriend(A, B)
    world.read(B, 0, 60)
    await world.refreshBoard()
    expect(names(await board(world, A, 'friends'))).toContain('Bea')
    expect(names(await board(world, C, 'everyone'))).toContain('Bea')
    const off = await handleProfiles(new Request('https://tinct.app/api/profile', { method: 'POST', headers: { authorization: `Bearer ${B}`, 'content-type': 'application/json' }, body: JSON.stringify({ onLeaderboard: false }) }), on as never, {
      store: world, verifyUser: async () => ({ id: B, email: 'b@readers.tinct.app' }),
    })
    expect(off.status).toBe(200)
    // The fallback cache still holds Bea's seconds (it is rebuilt hourly); the board leaves her out now.
    expect(world.board.get(B)).toBe(3600)
    expect(names(await board(world, A, 'friends'))).not.toContain('Bea')
    expect(names(await board(world, C, 'everyone'))).not.toContain('Bea')
  })

  it('the Friends board never needs a confirmed email (Friends, or Everyone while unconfirmed)', async () => {
    const world = new World()
    world.add(A, {}, false); world.add(B, { visibility: 'friends' }, false); world.add(C, {}, false)
    world.befriend(A, B); world.befriend(A, C)
    for (const id of [A, B, C]) world.read(id, 0, 60)
    expect(names(await board(world, A, 'friends')).sort()).toEqual(['Bea', 'Carl', 'You'])
    expect(names(await board(world, B, 'friends')).sort()).toEqual(['Anders', 'You'])
  })

  it('the Everyone board lists only Everyone readers with a confirmed email', async () => {
    const world = new World()
    world.add(A); world.add(B); world.add(C, { visibility: 'friends' }); world.add(D, {}, false)
    for (const id of [B, C, D]) world.read(id, 0, 60)
    expect(names(await board(world, A, 'everyone'))).toEqual(['Bea', 'You'])
  })
})

describe('private readers never appear', () => {
  it('Only me and hidden profiles: on no board, in no search, no profile, no follow', async () => {
    const world = everyoneWorld()
    world.profiles.get(B)!.visibility = 'only_me'
    world.profiles.get(C)!.hidden_at = '2026-10-10T00:00:00Z'
    world.befriend(A, B); world.befriend(A, C)
    world.read(B, 0, 60); world.read(C, 0, 60); world.read(A, 0, 60)
    for (const tab of ['friends', 'everyone'] as const) expect(names(await board(world, A, tab))).toEqual(['You'])
    for (const q of ['bea', 'carl', 'tinct.app/@bea', '@carl']) expect((await json(await api(world, `/api/social/find?q=${encodeURIComponent(q)}`, A))).results).toEqual([])
    for (const handle of ['bea', 'carl']) {
      // Anders, whom they follow, gets only the follower view (name and link, the initial; no reading),
      // so he can remove or block them; nobody else gets anything.
      expect((await json(await api(world, `/api/social/profile/${handle}`, A))).profile).toMatchObject({ limited: true, time: null, readingNow: null, finished: null, picture: { src: null } })
      expect((await api(world, `/api/social/profile/${handle}`, D)).status).toBe(404)
      expect((await api(world, `/api/social/profile/${handle}`, null)).status).toBe(404)
      const follow = await api(world, '/api/social/follow', D, { method: 'POST', body: JSON.stringify({ handle }) })
      expect(await follow.json()).toEqual(await (await api(world, '/api/social/follow', D, { method: 'POST', body: JSON.stringify({ handle: 'nobody.here' }) })).json())
    }
    // Nothing was followed: an Only me or hidden profile cannot be followed by a stranger.
    expect(world.follows.filter(([f]) => f === D)).toEqual([])
    // The owner still sees their own profile.
    expect((await api(world, '/api/social/profile/bea', B)).status).toBe(200)
  })

  // Changed on request (Anders, 19 Oct 2026): Friends profiles are findable by name and picture, and a
  // follow is a request. Before, a Friends profile was Not found to every non-friend, signed in or out.
  it('a Friends profile shows a signed-in stranger or one-way follower its name and picture only; signed out it is Not found like Only me; a friend sees it', async () => {
    const world = everyoneWorld()
    Object.assign(world.profiles.get(B)!, { visibility: 'friends', picture_kind: 'set', picture_value: 'stoic', background_kind: 'set', background_value: 'stoic' })
    world.read(B, 0, 60)
    world.follows.push([D, B])
    const onlyMe = new World(); onlyMe.add(B, { visibility: 'only_me' })
    // C: a signed-in stranger; D: a one-way follower (request not accepted). Header only: no time, books or banner.
    for (const viewer of [C, D]) {
      const profile = (await json(await api(world, '/api/social/profile/bea', viewer))).profile
      expect(profile).toMatchObject({ name: 'Bea', handle: 'bea', limited: true, time: null, readingNow: null, finished: null })
      expect(profile.picture.src).toBe('/lab/library_2/assets/meditations.jpg')
      expect(profile.banner.src).toBe('/lab/library_2/assets/room-library-night.jpg')
      expect(JSON.stringify(profile)).not.toMatch(/Frankenstein|1 h/)
    }
    expect((await json(await api(world, '/api/social/profile/bea', D))).profile.relation).toBe('follower')
    // No board entry for a one-way follower or a stranger, on either board.
    world.read(D, 0, 30)
    for (const viewer of [C, D]) for (const tab of ['friends', 'everyone'] as const) expect(names(await board(world, viewer, tab))).not.toContain('Bea')
    // Signed out: Not found, the same as an Only me profile.
    const response = await api(world, '/api/social/profile/bea', null)
    expect(response.status).toBe(404)
    expect(await response.text()).toBe(await (await api(onlyMe, '/api/social/profile/bea', null)).text())
    const page = await serveProfilePage(new Request('https://tinct.app/@bea'), on as never, deps(world), 'bea')
    expect(page.status).toBe(404)
    const html = await page.text()
    expect(html).not.toContain('Bea')
    expect(html).toBe(await (await serveProfilePage(new Request('https://tinct.app/@bea'), on as never, deps(onlyMe), 'bea')).text())
    // The page nobody may see still offers Follow (sign in first), for every well-formed link alike.
    expect(html).toContain('/sign-in?returnTo=%2F%40bea')
    const profiles = await handleProfiles(new Request('https://tinct.app/api/profiles/bea'), on as never, { store: world, verifyUser: async () => null })
    expect(profiles.status).toBe(404)
    // In Find, by name and picture only.
    expect((await json(await api(world, '/api/social/find?q=bea', C))).results).toEqual([{ handle: 'bea', name: 'Bea', link: 'tinct.app/@bea', picture: expect.objectContaining({ src: '/lab/library_2/assets/meditations.jpg' }), relation: 'stranger', book: null }])
    // Mutual follows see each other in full.
    world.befriend(B, C)
    const friend = (await json(await api(world, '/api/social/profile/bea', C))).profile
    expect(friend).toMatchObject({ limited: false, relation: 'friend', time: { last7: '1 h' } })
    expect(friend.banner.src).toBe('/lab/library_2/assets/room-meditations-phone.jpg')
    expect(names(await board(world, C, 'friends'))).toContain('Bea')
  })

  it('following a Friends profile is a request: it shows name and picture until followed back, then opens to both', async () => {
    const world = everyoneWorld()
    world.profiles.get(B)!.visibility = 'friends'
    Object.assign(world.profiles.get(C)!, { visibility: 'friends', picture_kind: 'set', picture_value: 'at-sea' })
    world.read(B, 0, 60); world.read(C, 0, 60)
    const track = vi.fn()
    const follow = await json(await api(world, '/api/social/follow', C, { method: 'POST', body: JSON.stringify({ handle: 'bea' }) }, { track }))
    expect(follow).toEqual({ ok: true, relation: 'follower', followsYou: false })
    expect(world.follows).toEqual([[C, B]])
    expect(track).toHaveBeenCalledWith('follow', C)
    expect((await json(await api(world, '/api/social/profile/bea', C))).profile).toMatchObject({ limited: true, relation: 'follower', time: null, readingNow: null, finished: null })
    // Bea sees Carl's request under Following you: his name and picture (findable), not his reading.
    const find = await json(await api(world, '/api/social/find', B))
    expect(find.followingYou).toEqual([{ name: 'Carl', handle: 'carl', link: 'tinct.app/@carl', relation: 'followed', book: null, picture: expect.objectContaining({ src: '/lab/library_2/assets/odyssey.jpg' }) }])
    expect((await json(await api(world, '/api/social/profile/carl', B))).profile).toMatchObject({ limited: true, time: null, readingNow: null })
    // The dot on her picture asks for Following you alone (20 Oct 2026): the same rows, nothing else.
    expect(await json(await api(world, '/api/social/find?only=following-you', B))).toEqual({ followingYou: find.followingYou })
    // Accepting is following back: friends, each sees the other's reading.
    const back = await json(await api(world, '/api/social/follow', B, { method: 'POST', body: JSON.stringify({ handle: 'carl' }) }))
    expect(back).toMatchObject({ relation: 'friend' })
    expect((await json(await api(world, '/api/social/profile/bea', C))).profile).toMatchObject({ limited: false, relation: 'friend', time: { last7: '1 h' } })
    expect((await json(await api(world, '/api/social/profile/carl', B))).profile).toMatchObject({ limited: false, relation: 'friend', time: { last7: '1 h' } })
    // Unfollowing closes it again.
    await api(world, '/api/social/unfollow', C, { method: 'POST', body: JSON.stringify({ handle: 'bea' }) })
    expect(world.follows).toEqual([[B, C]])
    expect((await json(await api(world, '/api/social/profile/bea', C))).profile).toMatchObject({ limited: true, time: null })
  })

  it('a follower whose profile is Only me is listed to the reader they follow, and can be removed or blocked; no one else can find them', async () => {
    const world = everyoneWorld()
    world.profiles.get(C)!.visibility = 'only_me'
    world.profiles.get(C)!.picture_kind = 'set'
    world.profiles.get(C)!.picture_value = 'stoic'
    world.follows.push([C, A])
    const find = await json(await api(world, '/api/social/find', A))
    expect(find.followingYou).toEqual([{ handle: 'carl', name: 'Carl', link: 'tinct.app/@carl', picture: expect.objectContaining({ src: null, initial: 'C' }), relation: 'followed', book: null }])
    const view = (await json(await api(world, '/api/social/profile/carl', A))).profile
    expect(view).toMatchObject({ name: 'Carl', limited: true, relation: 'followed', followsYou: true, time: null, readingNow: null, finished: null })
    expect(view.picture.src).toBeNull()
    // Nobody else: not a stranger, not signed out, not by follow or block.
    for (const viewer of [D, null]) expect((await api(world, '/api/social/profile/carl', viewer)).status).toBe(404)
    const unseen = await json(await api(world, '/api/social/block', D, { method: 'POST', body: JSON.stringify({ handle: 'carl' }) }))
    expect(unseen).toEqual(await json(await api(world, '/api/social/block', D, { method: 'POST', body: JSON.stringify({ handle: 'nobody.here' }) })))
    expect(world.blocks).toEqual([])
    // Following back keeps the follower view (Only me stays Only me), and they stay listed.
    expect(await json(await api(world, '/api/social/follow', A, { method: 'POST', body: JSON.stringify({ handle: 'carl' }) }))).toMatchObject({ relation: 'friend', followsYou: true })
    expect((await json(await api(world, '/api/social/profile/carl', A))).profile).toMatchObject({ limited: true, time: null })
    expect((await json(await api(world, '/api/social/find', A))).followingYou.map((row: { name: string; relation: string }) => [row.name, row.relation])).toEqual([['Carl', 'friend']])
    // Remove follower works.
    const removed = await api(world, '/api/social/remove-follower', A, { method: 'POST', body: JSON.stringify({ handle: 'carl' }) })
    expect(removed.status).toBe(200)
    expect(world.follows.some(([f, t]) => f === C && t === A)).toBe(false)
    // So does block, for a follower of any visibility.
    world.follows.push([C, A])
    const blocked = await api(world, '/api/social/block', A, { method: 'POST', body: JSON.stringify({ handle: 'carl' }) })
    expect(await blocked.json()).toMatchObject({ ok: true, relation: 'blocked' })
    expect(world.blocks).toEqual([[A, C]])
    expect(world.follows).toEqual([])
    expect((await json(await api(world, '/api/social/find', A))).followingYou).toEqual([])
  })

  it('a hidden follower can be removed too', async () => {
    const world = everyoneWorld()
    world.profiles.get(C)!.hidden_at = '2026-10-10T00:00:00Z'
    world.follows.push([C, A])
    expect((await json(await api(world, '/api/social/find', A))).followingYou.map((row: { name: string }) => row.name)).toEqual(['Carl'])
    expect((await api(world, '/api/social/remove-follower', A, { method: 'POST', body: JSON.stringify({ handle: 'carl' }) })).status).toBe(200)
    expect(world.follows).toEqual([])
  })
})

describe('blocked readers never see each other', () => {
  it('in either direction: no profile, no board, no search, no follow; blocking ends follows both ways', async () => {
    const world = everyoneWorld()
    world.befriend(A, B)
    world.read(A, 0, 60); world.read(B, 0, 60)
    const blocked = await api(world, '/api/social/block', A, { method: 'POST', body: JSON.stringify({ handle: 'bea' }) })
    expect(blocked.status).toBe(200)
    expect(world.follows).toEqual([])
    for (const [viewer, other, handle] of [[A, B, 'bea'], [B, A, 'anders']] as const) {
      expect((await api(world, `/api/social/profile/${handle}`, viewer)).status).toBe(404)
      for (const tab of ['friends', 'everyone'] as const) expect(names(await board(world, viewer, tab))).not.toContain(NAMES[other])
      expect((await json(await api(world, `/api/social/find?q=${handle}`, viewer))).results).toEqual([])
      // No follow across a block, and the answer is the one a handle nobody has gets.
      const follow = await api(world, '/api/social/follow', viewer, { method: 'POST', body: JSON.stringify({ handle }) })
      expect(await follow.json()).toEqual(await (await api(world, '/api/social/follow', viewer, { method: 'POST', body: JSON.stringify({ handle: 'nobody.here' }) })).json())
      expect(world.follows).toEqual([])
    }
    // Others still see both.
    expect(names(await board(world, C, 'everyone'))).toEqual(expect.arrayContaining(['Anders', 'Bea']))
    const list = await json(await api(world, '/api/social/blocked', A))
    expect(list.blocked).toEqual([{ id: B, name: 'Bea', handle: 'bea' }])
    await api(world, '/api/social/unblock', A, { method: 'POST', body: JSON.stringify({ id: B }) })
    expect((await api(world, '/api/social/profile/bea', A)).status).toBe(200)
  })

  it('also in Also reading your books and Following you', async () => {
    const world = everyoneWorld()
    world.read(A, -1, 30, 'frankenstein'); world.read(B, -2, 30, 'frankenstein'); world.read(C, -2, 30, 'frankenstein')
    world.follows.push([C, A])
    world.blocks.push([B, A])
    const find = await json(await api(world, '/api/social/find', A))
    expect(find.alsoReading.map((row: { name: string }) => row.name)).toEqual(['Carl'])
    expect(find.followingYou.map((row: { name: string }) => row.name)).toEqual(['Carl'])
  })
})

describe('follows', () => {
  it('follow, follow back = friends, unfollow, remove follower; events recorded', async () => {
    const world = everyoneWorld()
    const track = vi.fn()
    const follow = await json(await api(world, '/api/social/follow', A, { method: 'POST', body: JSON.stringify({ handle: 'bea' }) }, { track }))
    expect(follow).toMatchObject({ relation: 'follower' })
    const back = await json(await api(world, '/api/social/follow', B, { method: 'POST', body: JSON.stringify({ handle: 'tinct.app/@anders'.replace('tinct.app/@', '') }) }, { track }))
    expect(back).toMatchObject({ relation: 'friend' })
    const removed = await json(await api(world, '/api/social/remove-follower', A, { method: 'POST', body: JSON.stringify({ handle: 'bea' }) }, { track }))
    expect(removed).toMatchObject({ relation: 'follower', followsYou: false })
    const unfollow = await json(await api(world, '/api/social/unfollow', A, { method: 'POST', body: JSON.stringify({ handle: 'bea' }) }, { track }))
    expect(unfollow).toMatchObject({ relation: 'stranger' })
    expect(track.mock.calls.map(call => call[0])).toEqual(['follow', 'follow', 'unfollow'])
  })

  // Changed on request (Anders, 19 Oct 2026): Find lists Friends profiles too. Before, only Everyone.
  it('Find searches Friends and Everyone readers by name or link, never Only me, hidden, blocked or yourself; results carry no reading', async () => {
    const world = everyoneWorld()
    world.profiles.get(C)!.visibility = 'friends'
    // An unconfirmed Everyone counts as Friends: findable too.
    world.accounts.get(B)!.email_confirmed_at = null
    world.profiles.get(D)!.visibility = 'only_me'
    world.profiles.get(E)!.hidden_at = '2026-10-10T00:00:00Z'
    for (const id of [B, C, D, E]) world.read(id, 0, 60)
    const find = async (q: string, as = A) => (await json(await api(world, `/api/social/find?q=${encodeURIComponent(q)}`, as))).results as Array<Record<string, unknown>>
    expect((await find('be')).map(r => r.handle)).toEqual(['bea'])
    expect((await find('carl')).map(r => r.handle)).toEqual(['carl'])
    expect((await find('https://tinct.app/@carl')).map(r => r.handle)).toEqual(['carl'])
    expect(await find('dora')).toEqual([])
    expect(await find('@dora')).toEqual([])
    expect(await find('erik')).toEqual([])
    expect(await find('anders')).toEqual([])
    // Two characters at least, as before.
    expect(await find('c')).toEqual([])
    // Name, handle, link and picture only (and the relation, for the button): no books, time or stats.
    for (const row of [...await find('bea'), ...await find('carl')]) {
      expect(Object.keys(row).sort()).toEqual(['book', 'handle', 'link', 'name', 'picture', 'relation'])
      expect(row.book).toBeNull()
    }
    // Blocked either way: not found.
    world.blocks.push([C, A])
    expect(await find('carl')).toEqual([])
  })

  it('Also reading your books: Everyone readers who show what they read, with the book', async () => {
    const world = everyoneWorld()
    world.profiles.get(C)!.show_reading = false
    world.profiles.get(D)!.visibility = 'friends'
    world.read(A, -1, 30, 'frankenstein')
    for (const id of [B, C, D]) world.read(id, -2, 30, 'frankenstein')
    world.read(E, -2, 30, 'meditations')
    const find = await json(await api(world, '/api/social/find', A))
    expect(find.alsoReading).toEqual([expect.objectContaining({ name: 'Bea', book: 'Frankenstein', relation: 'stranger' })])
    expect(find.link).toBe('tinct.app/@anders')
  })
})

describe('a reader’s own books are private', () => {
  const OWN = 'userbook-0123456789abcdef01234567'
  const PD = { id: 'pd-en-walden', title: 'Walden', author: 'Henry David Thoreau', wordCount: 110000, art: null, readingStructure: { chapters: [{ number: 1, title: 'Economy' }, { number: 2, title: 'Where I Lived' }] } }
  const withPd = () => new Map<string, unknown>([...CATALOGUE, [PD.id, PD]]) as never

  it('the leaderboard counts their time and shows "a private book", never an id or title', async () => {
    const world = everyoneWorld()
    world.befriend(A, B); world.befriend(A, C)
    world.read(B, 0, 90, 'private'); world.read(B, -1, 10, 'frankenstein')
    // A row from before the bucket existed is treated the same way.
    world.read(C, 0, 50, OWN); world.read(C, 0, 5, 'meditations')
    const data = await board(world, A, 'friends')
    expect(data.entries.map((e: { name: string; seconds: number }) => [e.name, e.seconds])).toEqual([
      ['Bea', 100 * 60], ['Carl', 55 * 60], ['You', 0],
    ])
    expect(JSON.stringify(data)).not.toMatch(/userbook-|a private book|Meditations|Frankenstein/)
  })

  it('a profile shows "a private book" with no cover and no link; its time counts; the payload has no own-book id', async () => {
    const world = everyoneWorld()
    world.read(B, 0, 70, 'private'); world.read(B, -2, 20, OWN); world.read(B, -1, 30, 'frankenstein')
    const data = await json(await api(world, '/api/social/profile/bea', A))
    const books = data.profile.readingNow as Array<{ bookId: string; title: string; cover: string | null }>
    expect(books.map(book => book.title)).toEqual(['a private book', 'Frankenstein'])
    expect(books[0]).toMatchObject({ bookId: 'private', cover: null, progress: null })
    expect(data.profile.time.last7).toBe('2 h')
    // The seconds as well, so the account cards write them as the Leaderboard row does (21 Oct 2026).
    expect(data.profile.time.last7Seconds).toBe(120 * 60)
    expect(data.profile.time.yearSeconds).toBeGreaterThanOrEqual(120 * 60)
    expect(JSON.stringify(data)).not.toContain('userbook-')
    const page = await serveProfilePage(new Request('https://tinct.app/@bea'), on as never, deps(world), 'bea')
    const html = await page.text()
    expect(html).toContain('a private book')
    expect(html).not.toContain('/read/private')
    expect(html).not.toContain('userbook-')
    expect(html).toContain('href="/read/frankenstein"')
  })

  it('asks for the reading data alongside the visibility check, not after it (profile latency, 10 Oct 2026)', async () => {
    const world = everyoneWorld()
    world.read(B, -1, 30, 'frankenstein')
    const events: string[] = []
    const getCardById = world.getCardById.bind(world)
    world.getCardById = (async (...args: Parameters<typeof getCardById>) => {
      events.push('card-start')
      await new Promise(resolve => setTimeout(resolve, 20))
      events.push('card-end')
      return getCardById(...args)
    }) as typeof world.getCardById
    const base = deps(world)
    const data = await json(await api(world, '/api/social/profile/bea', A, {}, {
      ledger: async id => { events.push('ledger'); return base.ledger!(id) },
      position: async id => { events.push('position'); return base.position!(id) },
    }))
    expect(data.profile.readingNow.map((book: { title: string }) => book.title)).toEqual(['Frankenstein'])
    expect(events.indexOf('ledger')).toBeLessThan(events.indexOf('card-end'))
    expect(events.indexOf('position')).toBeLessThan(events.indexOf('card-end'))
  })

  it('never matched for "Also reading your books"; added public-domain books are shown normally', async () => {
    const world = everyoneWorld()
    world.read(A, -1, 30, 'private'); world.read(A, -1, 30, OWN)
    world.read(B, -2, 30, 'private'); world.read(C, -2, 30, OWN)
    const none = await json(await api(world, '/api/social/find', A, {}, { catalogue: async () => withPd() }))
    expect(none.alsoReading).toEqual([])
    expect(JSON.stringify(none)).not.toMatch(/userbook-|private book/)
    world.read(A, -1, 30, PD.id); world.read(D, -2, 30, PD.id)
    const find = await json(await api(world, '/api/social/find', A, {}, { catalogue: async () => withPd() }))
    expect(find.alsoReading).toEqual([expect.objectContaining({ name: 'Dora', book: 'Walden' })])
    world.befriend(A, D)
    // The board names no book at all.
    const friends = await json(await api(world, '/api/social/board?tab=friends', A, {}, { catalogue: async () => withPd() }))
    expect(friends.entries.map((e: { name: string }) => e.name)).toContain('Dora')
    expect(JSON.stringify(friends)).not.toContain('Walden')
  })

  it('the catalogue includes added public-domain books, never anything else', () => {
    const map = withAddedBooks(CATALOGUE as never, [PD, { id: OWN, title: 'My diary' }, { id: 'frankenstein', title: 'Not this' }, null])
    expect(map.get(PD.id)?.title).toBe('Walden')
    expect(map.has(OWN)).toBe(false)
    expect(map.get('frankenstein')?.title).toBe('Frankenstein')
    expect(withAddedBooks(CATALOGUE as never, undefined).size).toBe(CATALOGUE.size)
  })
})

describe('reports and the admin view', () => {
  it('a report is stored once; the admin view lists it; only site admins get in', async () => {
    const world = everyoneWorld()
    const first = await json(await api(world, '/api/social/report', B, { method: 'POST', body: JSON.stringify({ handle: 'carl', reason: 'name' }) }))
    expect(first).toEqual({ ok: true, duplicate: false })
    expect((await json(await api(world, '/api/social/report', B, { method: 'POST', body: JSON.stringify({ handle: 'carl', reason: 'name' }) }))).duplicate).toBe(true)
    expect((await api(world, '/api/social/report', B, { method: 'POST', body: JSON.stringify({ handle: 'carl', reason: 'rude' }) })).status).toBe(422)
    expect((await api(world, '/api/admin/social', B)).status).toBe(403)
    const admin = await json(await api(world, '/api/admin/social', A))
    expect(admin.reports).toEqual([expect.objectContaining({ reason: 'name', handle: 'carl', profile: expect.objectContaining({ name: 'Carl' }) })])
    await api(world, '/api/admin/social/report', A, { method: 'POST', body: JSON.stringify({ id: 1, resolution: 'renamed' }) })
    expect((await json(await api(world, '/api/admin/social', A))).reports).toEqual([])
  })

  // Changed on request (19 Oct 2026): a Friends profile is findable, so a signed-in non-friend can report it;
  // a hidden one still answers like Only me.
  it('a report answers alike for a hidden Friends, an Only me and a missing profile; a findable Friends profile and a follower of any visibility can be reported', async () => {
    const world = new World()
    world.add(B); world.add(C, { visibility: 'friends' }); world.profiles.get(C)!.hidden_at = '2026-10-10T00:00:00Z'; world.add(D, { visibility: 'only_me' }); world.add(E, { visibility: 'only_me' })
    world.follows.push([E, B])
    const report = (handle: string) => api(world, '/api/social/report', B, { method: 'POST', body: JSON.stringify({ handle, reason: 'name' }) })
    const unseen = await Promise.all(['carl', 'dora', 'nobody'].map(async handle => { const r = await report(handle); return [r.status, await r.text()] }))
    expect(unseen).toEqual([unseen[2], unseen[2], [404, unseen[2][1]]])
    expect(await json(await report('erik'))).toEqual({ ok: true, duplicate: false })
    world.profiles.get(C)!.hidden_at = null
    expect(await json(await report('carl'))).toEqual({ ok: true, duplicate: false })
    expect(world.reports.map(r => [r.reported, r.handle])).toEqual([[E, 'erik'], [C, 'carl']])
  })

  // Anders, 19 Oct 2026: uploads are stored approved and show to others at once; the admin page lists them to remove.
  it('an uploaded picture shows to others at once, in profiles and Find; the admin page lists it and can remove it', async () => {
    const world = everyoneWorld()
    const objects = new Map<string, Uint8Array>()
    const bucket = {
      put: async (key: string, value: Uint8Array) => { objects.set(key, value) },
      get: async (key: string) => objects.has(key) ? { body: objects.get(key), httpMetadata: { contentType: 'image/jpeg' } } : null,
      delete: async (key: string) => { objects.delete(key) },
    }
    const env = { ...on, SOCIAL_PHOTO_UPLOADS: '1', USER_BOOKS: bucket }
    const sof = [0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x00, 0x02, 0x00, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]
    const sos = [0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x12, 0x34, 0xff, 0xd9]
    const jpeg = new Uint8Array([0xff, 0xd8, ...sof, ...sos])
    const verifyUser = async (request: Request) => { const token = request.headers.get('authorization')?.slice(7); return token ? { id: token, email: `${token}@readers.tinct.app` } : null }
    const upload = await handleProfiles(new Request('https://tinct.app/api/profile/image?slot=picture', { method: 'POST', headers: { authorization: `Bearer ${B}` }, body: jpeg as BodyInit }), env as never, { store: world, verifyUser })
    expect(upload.status).toBe(200)
    expect(world.profiles.get(B)!.picture_review).toBe('approved')
    const token = world.profiles.get(B)!.picture_value
    const url = `/api/profile/image?user=${B}&slot=picture&v=${token}`
    // The public card carries it straight away, so others see it.
    expect((await world.getCardById(B))?.picture_kind).toBe('upload')
    expect((await json(await api(world, '/api/social/profile/bea', C))).profile.picture.src).toBe(url)
    expect((await json(await api(world, '/api/social/find?q=bea', C))).results[0].picture.src).toBe(url)
    const image = await handleProfiles(new Request(`https://tinct.app${url}`, { headers: { authorization: `Bearer ${C}` } }), env as never, { store: world, verifyUser })
    expect(image.status).toBe(200)
    // Nothing waits for review; the admin page lists recent photos with Remove.
    const admin = await json(await api(world, '/api/admin/social', A))
    expect(admin.pending).toEqual([])
    expect(admin.recent.map((row: { handle: string }) => row.handle)).toEqual(['bea'])
    expect(admin.recent[0].picture.url).toBe(`/api/admin/social/image?user=${B}&slot=picture&v=${token}`)
    await api(world, '/api/admin/social/profile', A, { method: 'POST', body: JSON.stringify({ userId: B, resetPicture: true }) })
    expect((await json(await api(world, '/api/social/profile/bea', C))).profile.picture.src).toBeNull()
    expect((await json(await api(world, '/api/admin/social', A))).recent).toEqual([])
  })

  it('a photo still pending from before 19 Oct: approving shows it to others; declining keeps the initial; rename and hide', async () => {
    const world = everyoneWorld()
    Object.assign(world.profiles.get(B)!, { picture_kind: 'upload', picture_value: 'abcdef0123', picture_review: 'pending' })
    const before = (await json(await api(world, '/api/social/profile/bea', C))).profile
    expect(before.picture.src).toBeNull()
    const queue = await json(await api(world, '/api/admin/social', A))
    expect(queue.pending.map((row: { handle: string }) => row.handle)).toEqual(['bea'])
    expect(queue.pending[0].picture.url).toBe(`/api/admin/social/image?user=${B}&slot=picture&v=abcdef0123`)
    await api(world, '/api/admin/social/review', A, { method: 'POST', body: JSON.stringify({ userId: B, slot: 'picture', decision: 'approve' }) })
    const after = (await json(await api(world, '/api/social/profile/bea', C))).profile
    expect(after.picture.src).toBe(`/api/profile/image?user=${B}&slot=picture&v=abcdef0123`)
    await api(world, '/api/admin/social/review', A, { method: 'POST', body: JSON.stringify({ userId: B, slot: 'picture', decision: 'decline' }) })
    expect((await json(await api(world, '/api/social/profile/bea', C))).profile.picture.src).toBeNull()
    const renamed = await api(world, '/api/admin/social/profile', A, { method: 'POST', body: JSON.stringify({ userId: B, name: 'B. Reader', handle: 'breader' }) })
    expect(renamed.status).toBe(200)
    expect((await api(world, '/api/social/profile/breader', C)).status).toBe(200)
    expect((await api(world, '/api/admin/social/profile', A, { method: 'POST', body: JSON.stringify({ userId: B, handle: 'admin' }) })).status).toBe(422)
    await api(world, '/api/admin/social/profile', A, { method: 'POST', body: JSON.stringify({ userId: B, hidden: true }) })
    expect((await api(world, '/api/social/profile/breader', C)).status).toBe(404)
    world.read(B, 0, 60)
    expect(names(await board(world, C, 'everyone'))).not.toContain('B. Reader')
  })
})

describe('the Everyone threshold and internal accounts (Anders, 8 Oct 2026)', () => {
  const uuid = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`
  /** `count` more Everyone readers on the leaderboard, each with an hour this week. */
  function addReaders(world: World, from: number, count: number, internal = false): string[] {
    const added: string[] = []
    for (let n = from; n < from + count; n++) {
      const id = uuid(n)
      NAMES[id] = `Reader ${n}`
      world.add(id, { handle: `reader${n}` })
      if (internal) world.internal.add(id)
      world.read(id, 0, 60)
      added.push(id)
    }
    return added
  }
  const strict = { everyoneMinReaders: undefined }
  const get = (world: World, path: string, as: string, init: RequestInit = {}) => api(world, path, as, init, strict)

  it('no real readers: no Everyone board and no tab; the first opens it on its own (no release)', async () => {
    const world = new World()
    world.add(A, { on_leaderboard: false })
    const closed = await get(world, '/api/social/board?tab=everyone', A)
    expect(closed.status).toBe(404)
    expect(await closed.json()).toEqual({ error: 'Not found', everyoneOpen: false })
    const friends = await json(await get(world, '/api/social/board?tab=friends', A))
    expect(friends.everyoneOpen).toBe(false)
    expect((await json(await get(world, '/api/social/find', A))).everyoneOpen).toBe(false)

    addReaders(world, 1, 1)
    // The count is reused briefly, then asked again (and the hourly rebuild has run).
    world.now = NOW + 6 * 60_000
    world.refreshedAt = null
    const open = await get(world, '/api/social/board?tab=everyone', A)
    expect(open.status).toBe(200)
    const data = await open.json() as Record<string, any>
    expect(data.everyoneOpen).toBe(true)
    expect(data.entries).toHaveLength(2)
    expect((await json(await get(world, '/api/social/board?tab=friends', A))).everyoneOpen).toBe(true)
  })

  it('internal and test accounts never count toward the threshold', async () => {
    const world = new World()
    world.add(A, { on_leaderboard: false })
    addReaders(world, 100, 5, true)
    expect((await get(world, '/api/social/board?tab=everyone', A)).status).toBe(404)
    // Readers who would not appear on Everyone do not count either.
    const friendsOnly = addReaders(world, 200, 2)
    world.profiles.get(friendsOnly[0])!.visibility = 'friends'
    world.profiles.get(friendsOnly[1])!.on_leaderboard = false
    world.now = NOW + 6 * 60_000
    expect((await get(world, '/api/social/board?tab=everyone', A)).status).toBe(404)
  })

  it('internal readers who chose Everyone appear on the Everyone board (20 Oct 2026); test accounts never do; mutual friends see both on Friends (19 Oct 2026)', async () => {
    const world = new World()
    world.add(A)
    addReaders(world, 1, 10)
    const [staff] = addReaders(world, 100, 1, true)
    addReaders(world, 101, 1, true)
    const [qa] = addReaders(world, 102, 1, true)
    world.tests.add(qa)
    // An internal account that chose Friends stays off Everyone like anyone else.
    const [quiet] = addReaders(world, 103, 1, true)
    world.profiles.get(quiet)!.visibility = 'friends'
    world.befriend(A, staff)
    world.befriend(A, qa)
    world.befriend(A, uuid(1))
    const everyone = await json(await get(world, '/api/social/board?tab=everyone', A))
    expect(everyone.entries).toHaveLength(13)
    expect(names(everyone)).toContain('Reader 100')
    expect(names(everyone)).toContain('Reader 101')
    expect(names(everyone)).not.toContain('Reader 102')
    expect(names(everyone)).not.toContain('Reader 103')
    const friends = await json(await get(world, '/api/social/board?tab=friends', A))
    expect(names(friends)).toEqual(['Reader 1', 'Reader 100', 'Reader 102', 'You'])
    expect(friends.friends).toBe(3)
    // An internal account that is not a friend stays off Friends.
    expect(names(friends)).not.toContain('Reader 101')
    const rank = await json(await get(world, '/api/social/rank', A))
    expect(rank).toMatchObject({ total: 4 })
    // And the internal friend sees the viewer back.
    const theirs = await json(await get(world, '/api/social/board?tab=friends', staff))
    expect(names(theirs)).toContain(NAMES[A])
    // Whether an internal account is a test account cannot be told: it stays off Everyone.
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(world, 'testAccounts').mockRejectedValueOnce(new Error('profiles 503'))
    const unknown = await json(await get(world, '/api/social/board?tab=everyone', A))
    expect(names(unknown)).not.toContain('Reader 100')
    expect(unknown.entries).toHaveLength(11)
  })

  it('internal readers alone never open the Everyone board, even shown on it', async () => {
    const world = new World()
    world.add(A, { on_leaderboard: false })
    addReaders(world, 300, 2, true)
    expect((await get(world, '/api/social/board?tab=everyone', A)).status).toBe(404)
    addReaders(world, 310, 1)
    world.now = NOW + 6 * 60_000
    const open = await json(await get(world, '/api/social/board?tab=everyone', A))
    expect(names(open)).toEqual(expect.arrayContaining(['Reader 300', 'Reader 301', 'Reader 310']))
  })

  it('the Friends board is unaffected below the threshold', async () => {
    const world = everyoneWorld()
    // Below the threshold: nobody shows on Everyone (all Friends profiles).
    for (const id of [A, B, C, D, E]) world.profiles.get(id)!.visibility = 'friends'
    world.befriend(A, B); world.befriend(A, C)
    world.read(B, 0, 90); world.read(C, 0, 30); world.read(A, 0, 60)
    const response = await get(world, '/api/social/board?tab=friends', A)
    expect(response.status).toBe(200)
    const data = await response.json() as Record<string, any>
    expect(data.everyoneOpen).toBe(false)
    expect(names(data)).toEqual(['Bea', 'You', 'Carl'])
    expect(await json(await get(world, '/api/social/rank', A))).toEqual({ rank: 2, total: 3, seconds: 3600 })
  })

  it('the count is cheap: reused for a few minutes; a failed count keeps Everyone closed and is not kept', async () => {
    const world = new World()
    world.add(A)
    addReaders(world, 1, 10)
    for (let i = 0; i < 3; i++) expect((await get(world, '/api/social/board?tab=friends', A)).status).toBe(200)
    expect(world.countCalls).toBe(1)
    world.now = NOW + 6 * 60_000
    vi.spyOn(world, 'everyoneReaderCount').mockRejectedValueOnce(new Error('column public_profile_cards.internal does not exist'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect((await get(world, '/api/social/board?tab=everyone', A)).status).toBe(404)
    expect((await get(world, '/api/social/board?tab=everyone', A)).status).toBe(200)
  })

  it('an internal account is shown on Friends and on Everyone (20 Oct 2026); a test account is told it is not shown on Everyone', async () => {
    const world = new World()
    world.add(A)
    world.internal.add(A)
    world.read(A, 0, 45)
    const data = await json(await get(world, '/api/social/board?tab=friends', A))
    expect(names(data)).toEqual(['You'])
    expect(data.meShown).toBe(true)
    expect(data.friends).toBe(0)
    addReaders(world, 1, 1)
    // The Everyone count is reused for a few minutes.
    world.now = NOW + 6 * 60_000
    const everyone = await json(await get(world, '/api/social/board?tab=everyone', A))
    expect(names(everyone)).toContain('You')
    expect(everyone.meShown).toBe(true)
    world.tests.add(A)
    const test = await json(await get(world, '/api/social/board?tab=everyone', A))
    expect(names(test)).toContain('You')
    expect(test.meShown).toBe(false)
    expect(names(await json(await get(world, '/api/social/board?tab=everyone', uuid(1))))).not.toContain(NAMES[A])
  })

  it('a profile read or saved by an internal device, or with a test address, flags the account; real readers are never flagged', async () => {
    const world = new World()
    const profile = (id: string, email: string, headers: Record<string, string> = {}, method = 'GET') => handleProfiles(
      new Request('https://tinct.app/api/profile', { method, headers: { authorization: `Bearer ${id}`, 'content-type': 'application/json', ...headers }, body: method === 'POST' ? '{}' : undefined }),
      on as never, { store: world, verifyUser: async () => ({ id, email }) },
    )
    expect((await profile(A, 'anders@fastmail.com')).status).toBe(200)
    expect((await profile(B, 'bea@gmail.com', { 'x-tinct-check': '1' })).status).toBe(200)
    expect((await profile(C, 'qa-carl@example.com', {}, 'POST')).status).toBe(200)
    expect((await profile(D, 'dora@gmail.com', { 'x-tinct-check': '0' }, 'POST')).status).toBe(200)
    expect([...world.internal].sort()).toEqual([B, C])
  })

  it('the Supabase store: one exact count; before the SQL has run, cards come without the flag and the count fails', async () => {
    const seen: string[] = []
    let migrated = true
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      seen.push(url)
      if (url.includes('internal') && !migrated) return new Response('{"code":"42703","message":"column public_profile_cards.internal does not exist"}', { status: 400 })
      if (url.includes('internal=is.false')) {
        expect((init?.headers as Record<string, string>).Prefer).toBe('count=exact')
        return new Response('[{"id":"x"}]', { headers: { 'content-range': '0-0/12' } })
      }
      return new Response('[]')
    }))
    const store = supabaseSocialStore({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' } as never)
    expect(await store.everyoneReaderCount()).toBe(12)
    expect(seen[0]).toContain('public_profile_cards?visibility=eq.everyone&on_leaderboard=is.true&show_time=is.true&internal=is.false')
    await store.cardsByIds([A])
    expect(seen[seen.length - 1]).toContain(',internal')
    migrated = false
    await expect(store.everyoneReaderCount()).rejects.toThrow()
    expect(await store.cardsByIds([A])).toEqual([])
    expect(seen[seen.length - 1]).not.toContain('internal')
  })

  it('the Supabase store: following and followers in one request, split by direction', async () => {
    const seen: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      seen.push(String(input))
      return Response.json([{ follower: A, followed: B }, { follower: C, followed: A }, { follower: A, followed: C }])
    }))
    const store = supabaseSocialStore({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' } as never)
    expect(await store.followsEitherWay!(A)).toEqual({ following: [B, C], followers: [C] })
    expect(seen).toEqual([`https://example.supabase.co/rest/v1/follows?or=(follower.eq.${A},followed.eq.${A})&select=follower,followed&limit=4000`])
  })

  it('the Supabase store: the live 7 days by the (user_id, day) index, 50 readers a request, never a cut-off list; test accounts by flag or address', async () => {
    const seen: string[] = []
    let full = false
    let migrated = true
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      seen.push(url)
      if (url.includes('/reading_time?')) {
        const row = { user_id: A, day: '2026-10-14', book_id: 'frankenstein', read_seconds: 60, listen_seconds: 0 }
        return Response.json(full ? Array.from({ length: 1000 }, () => row) : [row])
      }
      if (url.includes('/profiles?')) {
        if (url.includes('is_test') && !migrated) return new Response('{"code":"42703","message":"column profiles.is_test does not exist"}', { status: 400 })
        return Response.json([{ id: A, email: 'a@readers.tinct.app', is_test: migrated ? true : undefined }, { id: B, email: 'qa-x@test.tinct.app' }, { id: C, email: 'c@gmail.com', is_test: false }])
      }
      return new Response('[]')
    }))
    const store = supabaseSocialStore({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' } as never)
    const many = Array.from({ length: 120 }, (_, n) => `bbbbbbbb-bbbb-4bbb-8bbb-${String(n).padStart(12, '0')}`)
    expect(await store.weekLedger(many, '2026-10-07')).toHaveLength(3)
    expect(seen).toHaveLength(3)
    for (const url of seen) {
      expect(url).toMatch(/\/rest\/v1\/reading_time\?user_id=in\.\([^)]+\)&day=gte\.2026-10-07&book_id=neq\._earlier&select=user_id,day,book_id,read_seconds,listen_seconds&limit=1000$/)
      expect(url.split('in.(')[1].split(')')[0].split(',').length).toBeLessThanOrEqual(50)
    }
    full = true
    await expect(store.weekLedger([A], '2026-10-07')).rejects.toThrow(/cut off/)
    expect([...await store.testAccounts([A, B, C])].sort()).toEqual([A, B])
    migrated = false
    expect([...await store.testAccounts([A, B, C])]).toEqual([B])
    expect(seen[seen.length - 1]).toContain('select=id,email')
    expect(seen[seen.length - 1]).not.toContain('is_test')
  })

  it('the Supabase store: Find asks the card view for Friends and Everyone profiles, the card columns only (19 Oct 2026)', async () => {
    const seen: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => { seen.push(String(input)); return new Response('[]') }))
    const store = supabaseSocialStore({ SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' } as never)
    await store.searchReaders({ kind: 'name', text: 'bea' }, 20)
    await store.searchReaders({ kind: 'handle', handle: 'bea' }, 20)
    for (const url of seen) {
      expect(url).toContain('/rest/v1/public_profile_cards?visibility=in.(friends,everyone)&')
      expect(url).not.toContain('reader_profiles')
      expect(url).toContain('select=id,handle,display_name,picture_kind,picture_value,visibility,show_reading,show_time,on_leaderboard')
    }
    expect(seen[1]).toContain('handle=eq.bea')
  })

  it('a failed flag never stops the profile', async () => {
    const world = new World()
    vi.spyOn(world, 'markInternal').mockRejectedValue(new Error('reader_profiles 400'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const response = await handleProfiles(new Request('https://tinct.app/api/profile', { headers: { authorization: `Bearer ${A}` } }), on as never, { store: world, verifyUser: async () => ({ id: A, email: 'qa@example.com' }) })
    expect(response.status).toBe(200)
  })
})

describe('the public profile page', () => {
  it('is Worker-rendered, noindex, with the banner; a signed-in visitor gets a page their script fills in', async () => {
    const world = everyoneWorld()
    Object.assign(world.profiles.get(B)!, { picture_kind: 'set', picture_value: 'stoic', background_kind: 'set', background_value: 'stoic' })
    world.read(B, 0, 70, 'frankenstein')
    const page = await serveProfilePage(new Request('https://tinct.app/@bea'), on as never, deps(world), 'bea')
    expect(page.status).toBe(200)
    expect(page.headers.get('X-Robots-Tag')).toContain('noindex')
    const html = await page.text()
    expect(html).toContain('<meta name="robots" content="noindex, nofollow, noarchive">')
    expect(html).toContain('room-meditations-phone.jpg')
    expect(html).toContain('Bea')
    expect(html).toContain('tinct.app/@bea')
    expect(html).toContain('1 h 10 m')
    expect(html).toContain('Report')
    expect(html).not.toContain('@readers.tinct.app')
    const signedIn = await serveProfilePage(new Request('https://tinct.app/@bea', { headers: { cookie: 'tinct_auth=1' } }), on as never, deps(world), 'bea')
    const shell = await signedIn.text()
    expect(shell).toContain('data-state="loading"')
    expect(shell).not.toContain('1 h 10 m')
    world.profiles.get(B)!.visibility = 'only_me'
    const hidden = await serveProfilePage(new Request('https://tinct.app/@bea'), on as never, deps(world), 'bea')
    expect(hidden.status).toBe(404)
    expect(await hidden.text()).not.toContain('Bea')
  })
})

describe('the reading card', () => {
  it('"Finished {book} · {hours}" links to the public profile, else to the book', async () => {
    const world = everyoneWorld()
    world.read(A, -3, 200, 'frankenstein'); world.read(A, -1, 180, 'frankenstein')
    const renderCard = vi.fn(async () => new Uint8Array([137, 80, 78, 71]))
    // Not finished (three chapters, or the last chapter alone): the card names the book, never "Finished".
    const partway = await api(world, '/api/social/card', A, { method: 'POST', body: JSON.stringify({ bookId: 'frankenstein' }) }, { renderCard, position: async () => ({ finished: { frankenstein: [1, 2, 3] } }) as never })
    expect(decodeURIComponent(partway.headers.get('X-Card-Line')!)).toBe('Frankenstein · 6 h 20 m')
    expect(renderCard).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Frankenstein', finished: false }))
    await api(world, '/api/social/card', A, { method: 'POST', body: JSON.stringify({ bookId: 'frankenstein' }) }, { renderCard, position: async () => ({ finished: { frankenstein: [24] } }) as never })
    expect(renderCard).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Frankenstein', finished: false }))
    const finished ={ position: async () => ({ finished: { frankenstein: Array.from({ length: 24 }, (_, i) => i + 1) } }) as never }
    const card = await api(world, '/api/social/card', A, { method: 'POST', body: JSON.stringify({ bookId: 'frankenstein' }) }, { renderCard, ...finished })
    expect(card.headers.get('Content-Type')).toBe('image/png')
    expect(card.headers.get('X-Card-Link')).toBe('https://tinct.app/@anders')
    expect(decodeURIComponent(card.headers.get('X-Card-Line')!)).toBe('Finished Frankenstein · 6 h 20 m')
    expect(renderCard).toHaveBeenCalledWith(expect.objectContaining({ title: 'Frankenstein', duration: '6 h 20 m', link: 'https://tinct.app/@anders', finished: true }))
    world.profiles.get(A)!.visibility = 'only_me'
    const book = await api(world, '/api/social/card', A, { method: 'POST', body: JSON.stringify({ bookId: 'frankenstein' }) }, { renderCard, ...finished })
    expect(book.headers.get('X-Card-Link')).toBe('https://tinct.app/read/frankenstein')
  })

  it('an added book links to its readable /read/<slug>, on the card and on a profile (Anders, 9 Dec 2026)', async () => {
    const PD = { id: 'pd-pg-99999', slug: 'the-river-house', title: 'The River House', author: 'Ann Example', wordCount: 1000, art: null, readingStructure: { chapters: [{ number: 1, title: 'One' }, { number: 2, title: 'Two' }] } }
    const catalogue = async () => new Map<string, unknown>([...CATALOGUE, [PD.id, PD]]) as never
    const world = everyoneWorld()
    world.profiles.get(A)!.visibility = 'only_me'
    world.read(A, -1, 30, PD.id)
    const renderCard = vi.fn(async () => new Uint8Array([137, 80, 78, 71]))
    const card = await api(world, '/api/social/card', A, { method: 'POST', body: JSON.stringify({ bookId: PD.id }) }, { renderCard, catalogue })
    expect(card.headers.get('X-Card-Link')).toBe('https://tinct.app/read/the-river-house')
    world.read(B, -1, 30, PD.id); world.read(B, -1, 30, 'frankenstein')
    const page = await serveProfilePage(new Request('https://tinct.app/@bea'), on as never, { ...deps(world), catalogue }, 'bea')
    const html = await page.text()
    expect(html).toContain('href="/read/the-river-house"')
    expect(html).not.toContain(`/read/${PD.id}`)
    expect(html).toContain('href="/read/frankenstein"')
  })
})

describe('the leaderboard answers fast (Anders, 15 Oct 2026: "takes too long to load")', () => {
  /** Every store read waits `ms`, like a Supabase round trip from the Worker. */
  function slow(world: World, ms: number, calls: string[]): World {
    return new Proxy(world, {
      get(target, key, receiver) {
        const value = Reflect.get(target, key, receiver)
        if (typeof value !== 'function' || ['add', 'read', 'befriend', 'card', 'cards'].includes(String(key))) return value
        return async (...args: unknown[]) => {
          calls.push(String(key))
          await new Promise(resolve => setTimeout(resolve, ms))
          return value.apply(target, args)
        }
      },
    })
  }

  /** How long `work` takes on vitest's fake clock: the store's waits alone, never this machine's load. */
  async function onFakeClock<T>(work: () => Promise<T>): Promise<{ value: T; elapsed: number }> {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    try {
      const started = Date.now()
      let done = false
      const running = work().finally(() => { done = true })
      while (!done) await vi.advanceTimersByTimeAsync(1)
      return { value: await running, elapsed: Date.now() - started }
    } finally {
      vi.useRealTimers()
    }
  }

  it('the Friends board is two store round trips after sign-in (was six), with the same rows', async () => {
    const ms = Number(process.env.BOARD_RTT_MS) || 40
    const world = everyoneWorld()
    world.befriend(A, B); world.befriend(A, C)
    world.read(B, 0, 60); world.read(C, 0, 30); world.read(A, 0, 10)
    await world.refreshBoard()
    const expected = await board(world, A, 'friends')
    const calls: string[] = []
    const store = slow(world, ms, calls)
    const { value: response, elapsed } = await onFakeClock(() => handleSocial(new Request('https://tinct.app/api/social/board?tab=friends', { headers: { authorization: `Bearer ${A}` } }), on as never, { ...deps(world), profiles: store, social: store }))
    if (process.env.BOARD_RTT_MS) process.stderr.write(`board: ${elapsed} ms at ${ms} ms per store round trip; reads: ${calls.join(', ')}\n`)
    expect(await response.json()).toEqual(expected)
    // The Everyone count (cached per isolate) runs beside the board; at most three waits in a row.
    expect(elapsed).toBeLessThan(ms * 3.5)
  })

  it('the same reader again in this isolate: one store round trip (the guess), the same rows (21 Oct 2026)', async () => {
    const ms = Number(process.env.BOARD_RTT_MS) || 40
    const world = everyoneWorld()
    world.befriend(A, B); world.befriend(A, C)
    world.read(B, 0, 60); world.read(C, 0, 30); world.read(A, 0, 10)
    const expected = await board(world, A, 'friends')
    const calls: string[] = []
    const store = slow(world, ms, calls)
    const ask = () => handleSocial(new Request('https://tinct.app/api/social/board?tab=friends', { headers: { authorization: `Bearer ${A}` } }), on as never, { ...deps(world), profiles: store, social: store })
    await onFakeClock(ask)
    calls.length = 0
    const { value: response, elapsed } = await onFakeClock(ask)
    if (process.env.BOARD_RTT_MS) process.stderr.write(`board (guessed): ${elapsed} ms at ${ms} ms per store round trip; reads: ${calls.join(', ')}\n`)
    expect(await response.json()).toEqual(expected)
    // One wait, not two.
    expect(elapsed).toBeLessThan(ms * 1.5)
  })

  it('the guess never shows a reader the fresh read does not: unfollowed, blocked, and a new friend all as without it', async () => {
    const world = everyoneWorld()
    world.befriend(A, B); world.befriend(A, C)
    world.read(B, 0, 60); world.read(C, 0, 30); world.read(D, 0, 20)
    expect(names(await board(world, A, 'friends'))).toEqual(['Bea', 'Carl', 'You'])
    await world.unfollow(C, A)
    await world.block(B, A)
    world.befriend(A, D)
    const after = await board(world, A, 'friends')
    expect(names(after)).toEqual(['Dora', 'You'])
    expect(after.friends).toBe(1)
    // And a reader who leaves the leaderboard is gone at once, guessed or not.
    world.profiles.get(D)!.on_leaderboard = false
    expect(names(await board(world, A, 'friends'))).toEqual(['You'])
  })

  it('tab=default is the board the cards open on, in one request: Everyone without a friend while open, else Friends', async () => {
    const world = everyoneWorld()
    world.read(B, 0, 60); world.read(C, 0, 30)
    const lonely = await json(await api(world, '/api/social/board?tab=default', A))
    expect(lonely.tab).toBe('everyone')
    expect(lonely).toEqual({ ...await board(world, A, 'everyone') })
    world.befriend(A, C)
    const friendly = await json(await api(world, '/api/social/board?tab=default', A))
    expect(friendly.tab).toBe('friends')
    expect(names(friendly)).toEqual(['Carl', 'You'])
    // Everyone closed: Friends, as before.
    const closed = new World()
    closed.add(A, { visibility: 'friends' })
    const quiet = await json(await api(closed, '/api/social/board?tab=default', A, {}, { everyoneMinReaders: 5 }))
    expect(quiet).toMatchObject({ tab: 'friends', everyoneOpen: false })
  })

  it('Server-Timing on the board and the rank says where the time went, and names no reader', async () => {
    const world = everyoneWorld()
    world.befriend(A, B)
    world.read(B, 0, 60)
    for (const path of ['/api/social/board?tab=friends', '/api/social/board?tab=everyone', '/api/social/board?tab=default', '/api/social/rank']) {
      const response = await api(world, path, A)
      expect(response.status).toBe(200)
      const timing = response.headers.get('Server-Timing') ?? ''
      for (const phase of ['auth', 'circle', 'own', 'cards', 'ledger', 'total']) expect(timing).toMatch(new RegExp(`(^|, )${phase};dur=\\d+`))
      expect(timing).toMatch(/guess;desc="(hit|miss|partial)"/)
      for (const id of [A, B]) expect(timing).not.toContain(id)
      expect(timing).not.toMatch(/Bea|Anders/i)
    }
    // Other social routes carry none.
    expect((await api(world, '/api/social/find', A)).headers.get('Server-Timing')).toBeNull()
  })

  it('when the live read fails, a stale cache is rebuilt before its seconds are read, as before', async () => {
    const world = everyoneWorld()
    world.befriend(A, B)
    world.read(B, 0, 60)
    expect(world.refreshedAt).toBeNull()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(world, 'weekLedger').mockRejectedValueOnce(new Error('week ledger cut off'))
    const data = await board(world, A, 'friends')
    expect(world.refreshes).toBe(1)
    expect(data.entries.map((entry: { name: string; seconds: number }) => [entry.name, entry.seconds])).toEqual([['Bea', 3600], ['You', 0]])
  })
})

describe('social only for profiles set up before 24 Nov 2026 (Anders: option B)', () => {
  /** E joined after 24 Nov: a profile made silently, Only me, off the board, never set up. */
  function withNewcomer(): World {
    const world = everyoneWorld()
    world.add(E, { visibility: 'only_me', on_leaderboard: false, auto_created: true, set_up_at: null })
    return world
  }

  it('a reader without social gets no board, rank, Find, blocked list or profile page', async () => {
    const world = withNewcomer()
    world.read(A, 0, 60); world.read(E, 0, 60)
    for (const path of ['/api/social/board?tab=friends', '/api/social/board?tab=everyone', '/api/social/board?tab=default', '/api/social/rank', '/api/social/find', '/api/social/find?q=anders', '/api/social/find?only=following-you', '/api/social/blocked']) {
      const res = await api(world, path, E)
      expect(res.status, path).toBe(403)
      expect(JSON.stringify(await res.json())).not.toMatch(/Anders|Bea|Carl|Dora/)
    }
    // Profiles, their own included: Not found, as for Only me.
    for (const handle of ['anders', 'erik']) expect((await api(world, `/api/social/profile/${handle}`, E)).status).toBe(404)
  })

  it('a reader without social cannot follow, unfollow, remove, block, unblock or report, and nothing is written', async () => {
    const world = withNewcomer()
    for (const action of ['follow', 'unfollow', 'remove-follower', 'block']) {
      expect((await api(world, `/api/social/${action}`, E, { method: 'POST', body: JSON.stringify({ handle: 'anders' }) })).status).toBe(403)
    }
    expect((await api(world, '/api/social/unblock', E, { method: 'POST', body: JSON.stringify({ id: A }) })).status).toBe(403)
    expect((await api(world, '/api/social/report', E, { method: 'POST', body: JSON.stringify({ handle: 'anders', reason: 'spam' }) })).status).toBe(403)
    expect(world.follows.filter(([f]) => f === E)).toEqual([])
    expect(world.blocks).toEqual([])
    expect(world.reports).toEqual([])
  })

  it('an account without social appears on no board, in no search and in no one\'s Following you, even as an old follower', async () => {
    const world = withNewcomer()
    // E followed Anders before 24 Nov 2026.
    world.follows.push([E, A])
    world.read(E, 0, 500); world.read(A, 0, 60)
    for (const tab of ['friends', 'everyone'] as const) expect(names(await board(world, A, tab))).not.toContain('Erik')
    expect((await json(await api(world, '/api/social/find?q=erik', A))).results).toEqual([])
    const find = await json(await api(world, '/api/social/find', A))
    expect(JSON.stringify(find.followingYou)).not.toContain('erik')
    expect(JSON.stringify(await json(await api(world, '/api/social/find?only=following-you', A)))).not.toContain('erik')
    expect((await api(world, '/api/social/profile/erik', A)).status).toBe(404)
  })

  it('the reading card stays, names no one and links to the book', async () => {
    const world = withNewcomer()
    // Even a row that somehow says Everyone: no social, no profile link.
    world.profiles.get(E)!.visibility = 'everyone'
    world.read(E, -1, 90, 'frankenstein')
    const renderCard = vi.fn(async () => new Uint8Array([137, 80, 78, 71]))
    const card = await api(world, '/api/social/card', E, { method: 'POST', body: JSON.stringify({ bookId: 'frankenstein' }) }, { renderCard })
    expect(card.status).toBe(200)
    expect(card.headers.get('X-Card-Link')).toBe('https://tinct.app/read/frankenstein')
    expect(renderCard).toHaveBeenCalledWith(expect.objectContaining({ link: 'https://tinct.app/read/frankenstein' }))
  })

  it('readers who set up a profile keep everything', async () => {
    const world = withNewcomer()
    world.befriend(A, B); world.read(A, 0, 60); world.read(B, 0, 30)
    expect((await api(world, '/api/social/board?tab=friends', A)).status).toBe(200)
    expect(names(await board(world, A, 'friends'))).toEqual(['You', 'Bea'])
    expect((await api(world, '/api/social/profile/bea', A)).status).toBe(200)
    expect((await api(world, '/api/social/follow', A, { method: 'POST', body: JSON.stringify({ handle: 'carl' }) })).status).toBe(200)
  })
})
