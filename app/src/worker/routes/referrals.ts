/**
 * Referral codes (backlog item A, 11 Dec 2026).
 *
 *   GET  /api/referral         the signed-in reader's invite link (the code is made on first ask)
 *   POST /api/referral/claim   a new account made through a link: both readers get 3 months of Premium
 *   GET  /?ref=CODE            the invite link itself: remembers the code (seo.ts, referralLanding below)
 *
 * Off unless the REFERRALS var is "1", which Anders sets once
 * app/supabase/migrations/20261211_referrals.sql has run; off, the routes answer
 * 404 and `/?ref=` is ignored.
 *
 * Every rule that decides a reward is in the database (public.claim_referral):
 * one reward per new account, only accounts under a day old, no self-referral,
 * at most 10 rewarded referrals per inviter per calendar month. The Worker only
 * passes when each reader's trial ends (so the 3 months start after it) and,
 * for an inviter who already pays, makes the Stripe credit.
 *
 * Premium by referral is profiles.referral_premium_until, read with the other
 * entitlement columns (lib/aiAllowance.ts premiumSource 'referral'). It is not a
 * subscription. A paying inviter instead gets a Stripe customer balance credit
 * worth 3 months of their own plan: their subscription, its period and its
 * webhooks stay exactly as they are, and Stripe takes the credit off their next
 * invoices. If the credit cannot be made, the inviter gets the 3 months of
 * Premium instead (public.referral_credit_fallback), once.
 */
import { jsonResponse } from '../lib/responses'
import { isValidUUID } from '../lib/security'
import { supabaseGet, supabaseRpc, supabaseUpdate, type SupabaseEnv } from '../lib/supabase'
import { fetchEntitlementProfile, trialEndsAt, type AllowanceProfile } from '../lib/aiAllowance'
import { isCheckRequest, recordServerEvent } from './events'

export type ReferralEnv = SupabaseEnv & {
  /** "1" turns referrals on (after 20261211_referrals.sql has run). */
  REFERRALS?: string
  STRIPE_SECRET_KEY?: string
  RATE_LIMIT?: KVNamespace
}

type VerifyUser = (env: ReferralEnv, request: Request) => Promise<{ id: string; email?: string } | null>
type CheckRateLimit = (key: string, kv?: KVNamespace, maxRequests?: number) => Promise<boolean>
type WaitUntil = { waitUntil(promise: Promise<unknown>): void }

export const REFERRAL_PATH = '/api/referral'
export const REFERRAL_CLAIM_PATH = '/api/referral/claim'
/** The cookie that keeps an invite link's code until the new account is made (privacy.html, Invitations). */
export const REFERRAL_COOKIE = 'tinct_ref'
export const REFERRAL_COOKIE_MAX_AGE = 30 * 24 * 60 * 60
/** The shape public.ensure_referral_code makes: 8 of a-z and 2-9 without i, l, o, 0 and 1. */
export const REFERRAL_CODE = /^[a-hjkmnp-z2-9]{8}$/
/** Months of Premium (or of a paying inviter's plan, as credit) per reward. The database applies the same. */
export const REFERRAL_MONTHS = 3
const CLAIMS_PER_MINUTE = 10

export function referralsOn(env: { REFERRALS?: string }): boolean {
  return env.REFERRALS === '1'
}

export function normalizeReferralCode(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const code = value.trim().toLowerCase()
  return REFERRAL_CODE.test(code) ? code : null
}

export function referralLink(code: string): string {
  return `https://tinct.app/?ref=${code}`
}

export function referralCookie(code: string): string {
  return `${REFERRAL_COOKIE}=${code}; Path=/; Max-Age=${REFERRAL_COOKIE_MAX_AGE}; SameSite=Lax; Secure`
}

export function clearReferralCookie(): string {
  return `${REFERRAL_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure`
}

export function readReferralCookie(request: Request): string | null {
  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === REFERRAL_COOKIE) return normalizeReferralCode(rest.join('='))
  }
  return null
}

/**
 * GET /?ref=CODE: remember a well-formed code in a first-party cookie and
 * redirect to the same page without it (the home page stays one cacheable
 * address). A malformed code is dropped without a cookie. Null when the request
 * is not an invite link or referrals are off.
 */
export function referralLanding(request: Request, url: URL, env: { REFERRALS?: string }): Response | null {
  if (!referralsOn(env) || (request.method !== 'GET' && request.method !== 'HEAD') || !url.searchParams.has('ref')) return null
  const code = normalizeReferralCode(url.searchParams.get('ref'))
  const destination = new URL(url.toString())
  destination.searchParams.delete('ref')
  const headers = new Headers({ Location: destination.pathname + destination.search, 'Cache-Control': 'no-store' })
  if (code) headers.append('Set-Cookie', referralCookie(code))
  return new Response(null, { status: 302, headers })
}

/** A Stripe price, as the subscription lists it. */
export interface StripePrice {
  unit_amount?: number | null
  currency?: string | null
  recurring?: { interval?: string | null; interval_count?: number | null } | null
}

/**
 * The credit for a paying inviter: REFERRAL_MONTHS months of their own plan,
 * in the plan's currency and smallest unit (a $5 monthly plan: 1500; a $50
 * yearly plan: 1250). Null for a price it cannot read (the fallback then gives
 * the months of Premium instead).
 */
export function referralCreditCents(price: StripePrice | null | undefined): { cents: number; currency: string } | null {
  const amount = price?.unit_amount
  const currency = price?.currency
  const interval = price?.recurring?.interval
  const count = price?.recurring?.interval_count ?? 1
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || typeof currency !== 'string' || !currency) return null
  if (!Number.isInteger(count) || count < 1) return null
  const months = interval === 'month' ? count : interval === 'year' ? count * 12 : null
  if (!months) return null
  const cents = Math.round((amount * REFERRAL_MONTHS) / months)
  return cents > 0 && cents <= 100_000 ? { cents, currency: currency.toLowerCase() } : null
}

const PAYING_STATUSES = new Set(['active', 'trialing', 'past_due'])

async function stripe(env: ReferralEnv, path: string, init: { method?: string; body?: URLSearchParams; idempotencyKey?: string } = {}): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const headers: Record<string, string> = { Authorization: `Basic ${btoa(env.STRIPE_SECRET_KEY + ':')}` }
  if (init.body) headers['Content-Type'] = 'application/x-www-form-urlencoded'
  if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method: init.method ?? 'GET', headers, body: init.body?.toString() })
  const data = await res.json().catch(() => ({})) as Record<string, unknown>
  return { ok: res.ok && !data.error, data }
}

/**
 * The paying inviter's credit: a negative customer balance transaction, keyed
 * by the referral so a retry never credits twice. Returns false when it could
 * not be made (no key, no paying subscription, an unreadable price, Stripe
 * refused); the caller then falls back to the months of Premium.
 */
export async function creditPayingInviter(env: ReferralEnv, customerId: string, referralId: string): Promise<boolean> {
  if (!env.STRIPE_SECRET_KEY || !/^cus_[A-Za-z0-9]+$/.test(customerId) || !isValidUUID(referralId)) return false
  try {
    const list = await stripe(env, `subscriptions?customer=${customerId}&status=all&limit=10`)
    if (!list.ok) return false
    const subs = (list.data.data as Array<{ status?: string; items?: { data?: Array<{ price?: StripePrice }> } }> | undefined) ?? []
    const sub = subs.find(item => PAYING_STATUSES.has(String(item.status)))
    const credit = referralCreditCents(sub?.items?.data?.[0]?.price)
    if (!credit) return false
    const body = new URLSearchParams()
    body.set('amount', String(-credit.cents))
    body.set('currency', credit.currency)
    body.set('description', `Tinct invite: ${REFERRAL_MONTHS} months of Premium`)
    body.set('metadata[referral_id]', referralId)
    const made = await stripe(env, `customers/${customerId}/balance_transactions`, { method: 'POST', body, idempotencyKey: `tinct-referral-${referralId}` })
    if (!made.ok || typeof made.data.id !== 'string') return false
    await supabaseUpdate(env, 'referrals', referralId, { stripe_credit_status: 'done', stripe_credit_cents: credit.cents, stripe_balance_transaction: made.data.id })
    return true
  } catch {
    return false
  }
}

async function readProfile(env: ReferralEnv, path: string): Promise<AllowanceProfile & { id?: string } | null> {
  try {
    const res = await supabaseGet(env, path)
    if (!res.ok) return null
    return ((await res.json()) as Array<AllowanceProfile & { id?: string }>)[0] ?? null
  } catch {
    return null
  }
}

/** When a reader's trial ends, if it has not yet: the database starts their 3 months there. */
function trialFloor(profile: AllowanceProfile | null, now: Date): string | null {
  const end = profile ? trialEndsAt(profile, now) : null
  return end && end.getTime() > now.getTime() ? end.toISOString() : null
}

/** GET /api/referral: the reader's invite link, made the first time they ask. */
export async function handleReferralLink(request: Request, env: ReferralEnv, verifyUser: VerifyUser): Promise<Response> {
  if (!referralsOn(env)) return jsonResponse({ error: 'Not found' }, 404, request)
  if (request.method !== 'GET') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return jsonResponse({ error: 'Service unavailable' }, 503, request)
  const user = await verifyUser(env, request)
  if (!user) return jsonResponse({ error: 'Authentication required' }, 401, request)
  if (!isValidUUID(user.id)) return jsonResponse({ error: 'Invalid user' }, 400, request)
  const res = await supabaseRpc(env, 'ensure_referral_code', { p_user: user.id })
  if (!res.ok) return jsonResponse({ error: 'Service unavailable' }, 503, request)
  const code = normalizeReferralCode(await res.json().catch(() => null))
  if (!code) return jsonResponse({ error: 'Service unavailable' }, 503, request)
  const response = jsonResponse({ code, link: referralLink(code), months: REFERRAL_MONTHS }, 200, request)
  response.headers.set('Cache-Control', 'no-store')
  return response
}

type ClaimResult = {
  outcome?: string
  referral_id?: string
  inviter_reward?: 'premium' | 'stripe_credit' | 'capped'
  invitee_premium_until?: string
  stripe_customer_id?: string | null
}

/**
 * POST /api/referral/claim, sent once by the sign-in page for a new account
 * (labSignIn.ts). The code comes from the body or the invite cookie; the answer
 * always clears the cookie, so a code is tried once per device.
 */
export async function handleReferralClaim(
  request: Request,
  env: ReferralEnv,
  ctx: WaitUntil | undefined,
  verifyUser: VerifyUser,
  checkRateLimit: CheckRateLimit,
  now: Date = new Date(),
): Promise<Response> {
  if (!referralsOn(env)) return jsonResponse({ error: 'Not found' }, 404, request)
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405, request)
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return jsonResponse({ error: 'Service unavailable' }, 503, request)
  const reply = (data: Record<string, unknown>, status = 200) => {
    const response = jsonResponse(data, status, request)
    response.headers.append('Set-Cookie', clearReferralCookie())
    response.headers.set('Cache-Control', 'no-store')
    return response
  }
  const user = await verifyUser(env, request)
  if (!user) return jsonResponse({ error: 'Authentication required' }, 401, request)
  if (!isValidUUID(user.id)) return jsonResponse({ error: 'Invalid user' }, 400, request)
  if (!await checkRateLimit(`referral-claim:${user.id}`, env.RATE_LIMIT, CLAIMS_PER_MINUTE)) {
    return jsonResponse({ error: 'Too many requests' }, 429, request)
  }

  let body: { code?: unknown; attribution?: unknown } = {}
  try {
    const parsed = await request.json()
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed as typeof body
  } catch { /* no body: the cookie alone */ }
  const code = normalizeReferralCode(body.code) ?? readReferralCookie(request)
  if (!code) return reply({ outcome: 'no_code' })

  // Each reader's trial end, so the months start after it. The rules themselves are the database's.
  const [inviter, invitee] = await Promise.all([
    readProfile(env, `profiles?referral_code=eq.${code}&select=id,subscription_status,subscription_period_end,created_at,period_start&limit=1`),
    fetchEntitlementProfile(env, user.id).then(async res => (res.ok ? ((await res.json()) as AllowanceProfile[])[0] ?? null : null)).catch(() => null),
  ])
  if (!inviter) return reply({ outcome: 'unknown_code' })

  const claimRes = await supabaseRpc(env, 'claim_referral', {
    p_invitee: user.id,
    p_code: code,
    p_invitee_floor: trialFloor(invitee, now),
    p_inviter_floor: trialFloor(inviter, now),
  })
  if (!claimRes.ok) return reply({ error: 'Service unavailable' }, 503)
  const result = await claimRes.json().catch(() => null) as ClaimResult | null
  if (!result || result.outcome !== 'rewarded' || !result.referral_id) return reply({ outcome: result?.outcome ?? 'unknown' })

  let inviterReward = result.inviter_reward ?? 'premium'
  if (inviterReward === 'stripe_credit') {
    const credited = result.stripe_customer_id ? await creditPayingInviter(env, result.stripe_customer_id, result.referral_id) : false
    if (!credited) {
      await supabaseRpc(env, 'referral_credit_fallback', { p_referral: result.referral_id, p_inviter_floor: trialFloor(inviter, now) }).catch(() => null)
      inviterReward = 'premium'
      console.warn(JSON.stringify({ event: 'referral_credit_fallback' }))
    }
  }

  recordServerEvent(env, ctx, {
    name: 'referral_signup',
    userId: user.id,
    props: { code, inviter_reward: inviterReward, months: REFERRAL_MONTHS },
    attribution: body.attribution,
    internal: isCheckRequest(request),
  })
  return reply({ outcome: 'rewarded', premium_until: result.invitee_premium_until ?? null, months: REFERRAL_MONTHS })
}
