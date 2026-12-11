import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  REFERRAL_COOKIE,
  creditPayingInviter,
  handleReferralClaim,
  handleReferralLink,
  normalizeReferralCode,
  readReferralCookie,
  referralCreditCents,
  referralLanding,
} from './worker/routes/referrals'
import { buildAnalyticsRows } from './worker/routes/events'

const INVITEE = '22222222-2222-4222-8222-222222222222'
const INVITER = '11111111-1111-4111-8111-111111111111'
const REFERRAL = '33333333-3333-4333-8333-333333333333'
const env = { REFERRALS: '1', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-role', STRIPE_SECRET_KEY: 'sk_test_123' }
const verify = async () => ({ id: INVITEE, email: 'new@example.invalid' })
const allow = async () => true
const NOW = new Date('2026-12-11T12:00:00Z')

type Call = { url: string; method: string; body: string; headers: Headers }

function stub(routes: (call: Call) => Response | undefined) {
  const calls: Call[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), method: init?.method ?? 'GET', body: String(init?.body ?? ''), headers: new Headers(init?.headers) }
    calls.push(call)
    return routes(call) ?? Response.json({ error: 'unexpected' }, { status: 500 })
  }))
  return calls
}

function claimRequest(body: unknown = {}, cookie?: string) {
  return new Request('https://tinct.app/api/referral/claim', {
    method: 'POST',
    headers: { Authorization: 'Bearer token', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  })
}

/** The Supabase side of a claim: the inviter's profile, the invitee's, and claim_referral's answer. */
function supabaseRoutes(claim: Record<string, unknown>, extra: (call: Call) => Response | undefined = () => undefined) {
  return (call: Call) => {
    if (call.url.includes('/rest/v1/profiles?referral_code=eq.')) return Response.json([{ id: INVITER, subscription_status: null, subscription_period_end: null, created_at: '2026-11-20T09:00:00Z', period_start: null }])
    if (call.url.includes(`/rest/v1/profiles?id=eq.${INVITEE}`)) return Response.json([{ subscription_status: null, subscription_period_end: null, created_at: '2026-12-11T11:55:00Z', period_start: null }])
    if (call.url.endsWith('/rpc/claim_referral')) return Response.json(claim)
    return extra(call)
  }
}

afterEach(() => { vi.unstubAllGlobals() })

describe('invite codes and links', () => {
  it('accepts only the shape the database makes', () => {
    expect(normalizeReferralCode(' AB2CD3EF ')).toBe('ab2cd3ef')
    for (const bad of ['ab2cd3e', 'ab2cd3efg', 'abcdefgi', 'abcdefg1', 'abcdefgo', 't.co', null, 12345678]) expect(normalizeReferralCode(bad)).toBeNull()
    expect(readReferralCookie(new Request('https://tinct.app/', { headers: { Cookie: `tinct_auth=1; ${REFERRAL_COOKIE}=ab2cd3ef` } }))).toBe('ab2cd3ef')
    expect(readReferralCookie(new Request('https://tinct.app/', { headers: { Cookie: `${REFERRAL_COOKIE}=<script>` } }))).toBeNull()
  })

  it('/?ref= keeps a good code in a cookie and drops it from the address; off, it does nothing', () => {
    const request = new Request('https://tinct.app/?ref=AB2CD3EF&utm_source=x')
    const response = referralLanding(request, new URL(request.url), env)!
    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe('/?utm_source=x')
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(response.headers.get('Set-Cookie')).toBe('tinct_ref=ab2cd3ef; Path=/; Max-Age=2592000; SameSite=Lax; Secure')
    const bad = new Request('https://tinct.app/?ref=facebook.com')
    const dropped = referralLanding(bad, new URL(bad.url), env)!
    expect(dropped.headers.get('Location')).toBe('/')
    expect(dropped.headers.get('Set-Cookie')).toBeNull()
    expect(referralLanding(request, new URL(request.url), { REFERRALS: '0' })).toBeNull()
    expect(referralLanding(new Request('https://tinct.app/'), new URL('https://tinct.app/'), env)).toBeNull()
  })

  it('credits a paying inviter 3 months of their own plan', () => {
    expect(referralCreditCents({ unit_amount: 500, currency: 'USD', recurring: { interval: 'month', interval_count: 1 } })).toEqual({ cents: 1500, currency: 'usd' })
    expect(referralCreditCents({ unit_amount: 5000, currency: 'usd', recurring: { interval: 'year', interval_count: 1 } })).toEqual({ cents: 1250, currency: 'usd' })
    expect(referralCreditCents({ unit_amount: 1200, currency: 'usd', recurring: { interval: 'month', interval_count: 3 } })).toEqual({ cents: 1200, currency: 'usd' })
    for (const bad of [null, {}, { unit_amount: 500, currency: 'usd' }, { unit_amount: 500, currency: 'usd', recurring: { interval: 'week' } }, { unit_amount: 0, currency: 'usd', recurring: { interval: 'month' } }]) {
      expect(referralCreditCents(bad)).toBeNull()
    }
  })
})

describe('GET /api/referral', () => {
  it('answers 404 while referrals are off', async () => {
    const response = await handleReferralLink(new Request('https://tinct.app/api/referral'), { ...env, REFERRALS: undefined }, verify)
    expect(response.status).toBe(404)
  })

  it('makes the code once and answers the link, uncached', async () => {
    const calls = stub(call => (call.url.endsWith('/rpc/ensure_referral_code') ? Response.json('ab2cd3ef') : undefined))
    const response = await handleReferralLink(new Request('https://tinct.app/api/referral', { headers: { Authorization: 'Bearer t' } }), env, verify)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ code: 'ab2cd3ef', link: 'https://tinct.app/?ref=ab2cd3ef', months: 3 })
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(JSON.parse(calls[0].body)).toEqual({ p_user: INVITEE })
  })

  it('needs a signed-in reader', async () => {
    const response = await handleReferralLink(new Request('https://tinct.app/api/referral'), env, async () => null)
    expect(response.status).toBe(401)
  })
})

describe('POST /api/referral/claim', () => {
  it('answers 404 while referrals are off, and asks nothing', async () => {
    const calls = stub(() => undefined)
    const response = await handleReferralClaim(claimRequest({ code: 'ab2cd3ef' }), { ...env, REFERRALS: '0' }, undefined, verify, allow, NOW)
    expect(response.status).toBe(404)
    expect(calls).toHaveLength(0)
  })

  it('without a code does nothing and clears the cookie', async () => {
    const calls = stub(() => undefined)
    const response = await handleReferralClaim(claimRequest(), env, undefined, verify, allow, NOW)
    expect(await response.json()).toEqual({ outcome: 'no_code' })
    expect(response.headers.get('Set-Cookie')).toContain('tinct_ref=; Path=/; Max-Age=0')
    expect(calls).toHaveLength(0)
  })

  it('is rate limited per reader', async () => {
    const response = await handleReferralClaim(claimRequest({ code: 'ab2cd3ef' }), env, undefined, verify, async () => false, NOW)
    expect(response.status).toBe(429)
  })

  it('passes the readers\' trial ends to the database, which decides, and logs referral_signup with the attribution', async () => {
    const waits: Promise<unknown>[] = []
    const calls = stub(supabaseRoutes(
      { outcome: 'rewarded', referral_id: REFERRAL, inviter_reward: 'premium', invitee_premium_until: '2027-04-10T11:55:00Z' },
      call => (call.url.endsWith('/rest/v1/analytics_events') ? new Response(null, { status: 201 }) : undefined),
    ))
    const attribution = { first_touch: { utm_source: 'newsletter', landing_path: '/?utm_source=newsletter' }, last_touch: null }
    const response = await handleReferralClaim(claimRequest({ attribution }, `${REFERRAL_COOKIE}=ab2cd3ef`), env, { waitUntil: p => { waits.push(p) } }, verify, allow, NOW)
    await Promise.all(waits)
    expect(await response.json()).toEqual({ outcome: 'rewarded', premium_until: '2027-04-10T11:55:00Z', months: 3 })
    expect(response.headers.get('Set-Cookie')).toContain('Max-Age=0')
    const claim = calls.find(call => call.url.endsWith('/rpc/claim_referral'))!
    // Both trials run to the extension's end (4 Jan 2027), so both readers' 3 months start there.
    expect(JSON.parse(claim.body)).toEqual({ p_invitee: INVITEE, p_code: 'ab2cd3ef', p_invitee_floor: '2027-01-10T11:55:00.000Z', p_inviter_floor: '2027-01-04T00:00:00.000Z' })
    const event = calls.find(call => call.url.endsWith('/rest/v1/analytics_events'))!
    const [row] = JSON.parse(event.body)
    expect(row.user_id).toBe(INVITEE)
    expect(row.payload).toMatchObject({ type: 'referral_signup', code: 'ab2cd3ef', inviter_reward: 'premium', months: 3, surface: 'server', attribution: { first_touch: { utm_source: 'newsletter' } } })
    expect(calls.some(call => call.url.startsWith('https://api.stripe.com'))).toBe(false)
  })

  it('reports a refusal from the database without logging a referral', async () => {
    for (const outcome of ['self', 'already', 'not_new', 'unknown_code']) {
      const calls = stub(supabaseRoutes({ outcome }))
      const response = await handleReferralClaim(claimRequest({ code: 'ab2cd3ef' }), env, undefined, verify, allow, NOW)
      expect(await response.json()).toEqual({ outcome })
      expect(calls.some(call => call.url.includes('analytics_events'))).toBe(false)
    }
  })

  it('credits a paying inviter on Stripe, once per referral', async () => {
    const calls = stub(supabaseRoutes(
      { outcome: 'rewarded', referral_id: REFERRAL, inviter_reward: 'stripe_credit', invitee_premium_until: '2027-04-10T11:55:00Z', stripe_customer_id: 'cus_ABC123' },
      call => {
        if (call.url.startsWith('https://api.stripe.com/v1/subscriptions?customer=cus_ABC123')) return Response.json({ data: [{ status: 'canceled' }, { status: 'active', items: { data: [{ price: { unit_amount: 500, currency: 'usd', recurring: { interval: 'month', interval_count: 1 } } }] } }] })
        if (call.url === 'https://api.stripe.com/v1/customers/cus_ABC123/balance_transactions') return Response.json({ id: 'cbtxn_1' })
        if (call.url.startsWith(`https://example.supabase.co/rest/v1/referrals?id=eq.${REFERRAL}`)) return new Response(null, { status: 204 })
        if (call.url.endsWith('/rest/v1/analytics_events')) return new Response(null, { status: 201 })
        return undefined
      },
    ))
    const response = await handleReferralClaim(claimRequest({ code: 'ab2cd3ef' }), env, undefined, verify, allow, NOW)
    expect((await response.json()).outcome).toBe('rewarded')
    const credit = calls.find(call => call.url.endsWith('/balance_transactions'))!
    expect(credit.method).toBe('POST')
    expect(new URLSearchParams(credit.body).get('amount')).toBe('-1500')
    expect(new URLSearchParams(credit.body).get('currency')).toBe('usd')
    expect(credit.headers.get('Idempotency-Key')).toBe(`tinct-referral-${REFERRAL}`)
    const saved = calls.find(call => call.url.includes('/rest/v1/referrals?id=eq.'))!
    expect(JSON.parse(saved.body)).toEqual({ stripe_credit_status: 'done', stripe_credit_cents: 1500, stripe_balance_transaction: 'cbtxn_1' })
    expect(calls.some(call => call.url.endsWith('/rpc/referral_credit_fallback'))).toBe(false)
  })

  it('gives a paying inviter the 3 months of Premium when Stripe cannot credit', async () => {
    const calls = stub(supabaseRoutes(
      { outcome: 'rewarded', referral_id: REFERRAL, inviter_reward: 'stripe_credit', stripe_customer_id: 'cus_ABC123' },
      call => {
        if (call.url.startsWith('https://api.stripe.com/v1/subscriptions')) return Response.json({ error: { message: 'down' } }, { status: 500 })
        if (call.url.endsWith('/rpc/referral_credit_fallback')) return Response.json('2027-04-04T00:00:00Z')
        return undefined
      },
    ))
    await handleReferralClaim(claimRequest({ code: 'ab2cd3ef' }), env, undefined, verify, allow, NOW)
    const fallback = calls.find(call => call.url.endsWith('/rpc/referral_credit_fallback'))!
    expect(JSON.parse(fallback.body).p_referral).toBe(REFERRAL)
    expect(calls.some(call => call.url.endsWith('/balance_transactions'))).toBe(false)
  })

  it('never credits without a key or with a malformed customer', async () => {
    const calls = stub(() => undefined)
    expect(await creditPayingInviter({ ...env, STRIPE_SECRET_KEY: undefined }, 'cus_ABC123', REFERRAL)).toBe(false)
    expect(await creditPayingInviter(env, 'cus_ABC123&x=1', REFERRAL)).toBe(false)
    expect(calls).toHaveLength(0)
  })
})

describe('referral_signup is the Worker\'s own event', () => {
  it('is dropped from a browser batch', () => {
    const batch = { deviceId: 'device-12345678', sessionId: 'session-12345678', events: [{ name: 'referral_signup', props: { code: 'ab2cd3ef' } }] }
    expect(buildAnalyticsRows(batch, 'ua', null)).toBeNull()
    expect(buildAnalyticsRows(batch, 'ua', null, { server: true })?.[0].payload.type).toBe('referral_signup')
  })
})

describe('the wiring', () => {
  it('routes both paths, catches /?ref= before the edge cache, and ships switched off', () => {
    const worker = readFileSync(new URL('./worker.ts', import.meta.url), 'utf8')
    expect(worker).toContain('case REFERRAL_PATH: return handleReferralLink(')
    expect(worker).toContain('case REFERRAL_CLAIM_PATH: return handleReferralClaim(')
    expect(worker.indexOf('referralLanding(request, url, env)')).toBeLessThan(worker.indexOf('withEdgeHtmlCache(request'))
    const config = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
    expect(config).toMatch(/"REFERRALS": "0"/)
  })

  it('has its database check and keeps the guards in the database', () => {
    const check = readFileSync(new URL('../scripts/check-referrals-sql.sh', import.meta.url), 'utf8')
    expect(check).toContain('supabase/migrations/20261211_referrals.sql')
    const sql = readFileSync(new URL('../supabase/migrations/20261211_referrals.sql', import.meta.url), 'utf8')
    expect(sql).toContain('invitee_id uuid not null unique')
    expect(sql).toContain("c_cap constant int := 10;")
    expect(sql).toContain("c_new_account constant interval := interval '24 hours';")
    expect(sql).toMatch(/revoke all on function public\.claim_referral\(uuid, text, timestamptz, timestamptz\) from public, anon, authenticated;/)
  })

  it('keeps the privacy notice true: the invite cookie and who invited whom', () => {
    const privacy = readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8')
    expect(privacy).toContain('tinct_ref')
    expect(privacy).toContain('id="invitations"')
  })
})
