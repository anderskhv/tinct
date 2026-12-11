/**
 * AI allowance: Premium (and the 30-day trial) includes a monthly allowance
 * measured in real AI cost, plus top-up credit that carries over (Anders,
 * 2026-10-05). Readers never see a currency: the Worker sends only the
 * fraction used, a state and the reset time.
 *
 * Spend is the cost ledger (ai_usage_events, see aiUsage.ts) summed since the
 * period start, narration and dictation excluded. Top-up credit is drawn only by spend beyond
 * the period's allowance; the database settles that atomically
 * (ai_allowance_settle in app/supabase/migrations/20261005_ai_allowance.sql).
 *
 * At zero, the reader keeps reading and listening; only the paid AI features
 * stop. Explain and Define are never blocked, but their cost counts.
 */
import { AI_ALLOWANCE_ENFORCED } from '../../aiAllowanceSwitch'
import type { AiFeature } from './aiUsage'
import { supabaseGet, supabaseRpc, type SupabaseEnv } from './supabase'

/**
 * Master switch, defined once in src/aiAllowanceSwitch.ts (shared with the
 * reader bundle and the build scripts). Off: nothing is gated, nothing extra
 * is read or written, and the client shows no usage bar. The migrations
 * 20261005_ai_allowance.sql (run by Anders) and
 * 20261007_ai_allowance_never_charged.sql must have run before it is turned on.
 */
export { AI_ALLOWANCE_ENFORCED }

/**
 * Monthly AI allowance for Premium (monthly and yearly plans) and the trial,
 * in US dollars of our real AI cost. Approved by Anders, 2026-10-06.
 */
export const PREMIUM_AI_ALLOWANCE_USD = 3.00

/**
 * The top-ups on sale: checkout type -> price and AI credit, in US dollars.
 * Approved by Anders, 2026-10-06: the $5 pack gives $3.50, the $10 pack $7.50.
 * `chat_pack_200` is the existing $5 Stripe price (STRIPE_PRICE_CHAT_200);
 * `top_up_10` is the $10 price (STRIPE_PRICE_TOP_UP_10, or STRIPE_PRICE_TOPUP_10), offered only once
 * that secret is set. The $3 `chat_pack_100` is no longer sold.
 */
export const TOP_UPS = Object.freeze({
  chat_pack_200: Object.freeze({ priceCents: 500, creditUsd: 3.50 }),
  top_up_10: Object.freeze({ priceCents: 1000, creditUsd: 7.50 }),
})

export type TopUpType = keyof typeof TOP_UPS

/** Top-ups in the order the usage bar offers them. */
export const TOP_UP_TYPES: readonly TopUpType[] = Object.freeze(['chat_pack_200', 'top_up_10'] as const)

/** Credit per checkout type, in US dollars of AI cost. */
export const TOP_UP_CREDIT_USD: Readonly<Record<TopUpType, number>> = Object.freeze({
  chat_pack_200: TOP_UPS.chat_pack_200.creditUsd,
  top_up_10: TOP_UPS.top_up_10.creditUsd,
})

export function isTopUpType(type: unknown): type is TopUpType {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(TOP_UPS, type)
}

export const TRIAL_DAYS = 30
/** At or above this fraction used, the bar reads "low". */
export const ALLOWANCE_LOW_FRACTION = 0.8

/** The body of every refusal for a paid feature at zero (HTTP 402). */
export const ALLOWANCE_USED_ERROR = 'allowance_used'
export const allowanceUsedBody = () => ({ error: ALLOWANCE_USED_ERROR })

const MICROS_PER_USD = 1_000_000
const DAY_MS = 86_400_000

export function usdToMicros(usd: number): number {
  return Math.round(Math.max(0, usd) * MICROS_PER_USD)
}

export function topUpCreditMicros(type: unknown): number | null {
  return isTopUpType(type) ? usdToMicros(TOP_UP_CREDIT_USD[type]) : null
}

// ===== Period math =====

export interface AllowanceProfile {
  subscription_status: string | null
  subscription_period_end: string | null
  created_at: string | null
  period_start?: string | null
  /**
   * Premium for life without Stripe (Anders, 26 Nov 2026: the launch promise
   * to the first 30 readers). The grant's name, e.g. 'launch-2026-11', and
   * when it was given. Set only by SQL Anders runs
   * (app/supabase/migrations/20261126_premium_grant.sql); absent before that
   * migration has run.
   */
  premium_grant?: string | null
  premium_granted_at?: string | null
  /**
   * Premium by referral (11 Dec 2026): until this time, after the trial.
   * Set only by public.claim_referral (app/supabase/migrations/20261211_referrals.sql);
   * absent before that migration has run.
   */
  referral_premium_until?: string | null
}

export type PeriodKind = 'subscription' | 'grant' | 'trial' | 'referral' | 'standard'

export interface AllowancePeriod {
  kind: PeriodKind
  start: Date
  end: Date
  allowanceMicros: number
}

const validDate = (value: string | null | undefined): Date | null => {
  if (!value) return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}

/** Calendar months in UTC; a day past the target month's end clamps to its last day (Jan 31 + 1 = Feb 28/29). */
export function addMonthsUtc(date: Date, months: number): Date {
  const result = new Date(date.getTime())
  const day = result.getUTCDate()
  result.setUTCDate(1)
  result.setUTCMonth(result.getUTCMonth() + months)
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate()
  result.setUTCDate(Math.min(day, lastDay))
  return result
}

/**
 * The window of whole calendar months counted from `anchor`, backwards or
 * forwards, that contains `now`. Every boundary is computed from the anchor
 * itself, so a day clamped in a short month never drifts the next one.
 */
export function monthWindowAround(anchor: Date, now: Date): { start: Date; end: Date } {
  let months = (now.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + (now.getUTCMonth() - anchor.getUTCMonth())
  if (addMonthsUtc(anchor, months).getTime() > now.getTime()) months -= 1
  else if (addMonthsUtc(anchor, months + 1).getTime() <= now.getTime()) months += 1
  return { start: addMonthsUtc(anchor, months), end: addMonthsUtc(anchor, months + 1) }
}

/** The monthly window, anchored at `anchor`, that contains `now` (the first one while `now` is before it). */
function monthlyWindow(anchor: Date, now: Date): { start: Date; end: Date } {
  if (now.getTime() < anchor.getTime()) return { start: anchor, end: addMonthsUtc(anchor, 1) }
  return monthWindowAround(anchor, now)
}

/**
 * Subscribed = active, or canceled but paid through a period that has not
 * ended. Other statuses (past_due, unpaid) are standard accounts, as before.
 */
export function isSubscribed(profile: AllowanceProfile, now: Date): boolean {
  if (profile.subscription_status === 'active') return true
  const end = validDate(profile.subscription_period_end)
  return profile.subscription_status === 'canceled' && !!end && end.getTime() > now.getTime()
}

/**
 * Premium for life by grant (Anders, 26 Nov 2026): a named grant and the time
 * it was given, both set. It never ends while the account exists. A grant is
 * never a paying subscription: billing, metrics and Stripe ignore it.
 */
export function hasLifetimeGrant(profile: { premium_grant?: unknown; premium_granted_at?: unknown } | null | undefined): boolean {
  if (!profile || typeof profile.premium_grant !== 'string' || !profile.premium_grant.trim()) return false
  return typeof profile.premium_granted_at === 'string' && validDate(profile.premium_granted_at) !== null
}

/**
 * Where an account's Premium comes from, in the order entitlement is decided:
 *  - 'subscription': a Stripe subscription (isSubscribed), which also covers
 *    the one-off first-month grant of Oct 2026 that was written into the
 *    subscription columns. A paying subscription wins over a lifetime grant,
 *    so its billing period and its Stripe controls stay as they are.
 *  - 'grant': Premium for life by grant (hasLifetimeGrant).
 *  - 'trial': the 30-day trial and its extension (trialEndsAt).
 *  - 'referral': months from an invite link (referralPremiumEndsAt); they
 *    start when the trial ends (public.claim_referral), so the trial comes first.
 *  - null: a standard account.
 * Every entitlement check (hasPremiumAccess, premiumTier, billingPeriod) goes
 * through here, so a grant gives exactly what Premium gives.
 */
export type PremiumSource = 'subscription' | 'grant' | 'trial' | 'referral' | null

export function premiumSource(profile: AllowanceProfile, now: Date): PremiumSource {
  if (isSubscribed(profile, now)) return 'subscription'
  if (hasLifetimeGrant(profile)) return 'grant'
  const end = trialEndsAt(profile, now)
  if (end && now.getTime() < end.getTime()) return 'trial'
  const referralEnd = referralPremiumEndsAt(profile)
  return referralEnd && now.getTime() < referralEnd.getTime() ? 'referral' : null
}

/** When Premium by referral ends (null: none). Not a subscription: Stripe and the conversion events never see it. */
export function referralPremiumEndsAt(profile: Pick<AllowanceProfile, 'referral_premium_until'>): Date | null {
  return validDate(profile.referral_premium_until)
}

/**
 * The trial reset (Anders, 15 Oct 2026: "reset all accounts with a free
 * account"). From this moment every free account's trial starts at
 * max(created_at, TRIAL_RESET_AT): an account created earlier gets a fresh
 * 30-day trial with the trial allowance from here, and its spend before it no
 * longer counts (the period start moves, and the settlement sums only from the
 * start). Accounts created after it are unchanged. Before this moment the trial
 * runs from created_at, exactly as it did. UTC midnight on the day of the
 * decision, so the fresh month is whole and starts on a date Anders can read.
 * Subscribed accounts never use the trial window (billingPeriod).
 */
export const TRIAL_RESET_AT = new Date('2026-10-15T00:00:00Z')

/** When the account's trial starts: sign-up, or the reset for an older account once the reset has come. */
export function trialStartsAt(profile: AllowanceProfile, now: Date): Date | null {
  const created = validDate(profile.created_at)
  if (!created) return null
  const resetReached = now.getTime() >= TRIAL_RESET_AT.getTime()
  return resetReached && created.getTime() < TRIAL_RESET_AT.getTime() ? TRIAL_RESET_AT : created
}

/**
 * Premium extended for every account (Anders, 9 Nov 2026: "extend the premium
 * for next 8 weeks"). From PREMIUM_EXTENSION_FROM, a free account's trial runs
 * at least until PREMIUM_EXTENDED_UNTIL; a trial that would end later anyway
 * (an account created from 5 Dec 2026) is unchanged. Before the decision the
 * trial ends exactly as it did. While extended, the AI allowance renews monthly
 * from the account's sign-up trial end (billingPeriod), as Premium's does.
 */
export const PREMIUM_EXTENSION_FROM = new Date('2026-11-09T00:00:00Z')
export const PREMIUM_EXTENDED_UNTIL = new Date('2027-01-04T00:00:00Z')

/** The 30-day trial's end before any extension. */
export function signUpTrialEndsAt(profile: AllowanceProfile, now: Date): Date | null {
  const start = trialStartsAt(profile, now)
  return start ? new Date(start.getTime() + TRIAL_DAYS * DAY_MS) : null
}

export function trialEndsAt(profile: AllowanceProfile, now: Date): Date | null {
  const end = signUpTrialEndsAt(profile, now)
  if (!end) return null
  return now.getTime() >= PREMIUM_EXTENSION_FROM.getTime() && end.getTime() < PREMIUM_EXTENDED_UNTIL.getTime() ? PREMIUM_EXTENDED_UNTIL : end
}

/**
 * Premium features that are not AI, such as adding books (a catalogue import or
 * an own PDF/EPUB upload; Anders, 2026-10-07): subscribed, or within the
 * account's 30-day trial. Books already added stay readable regardless.
 */
export function hasPremiumAccess(profile: AllowanceProfile, now: Date): boolean {
  return premiumSource(profile, now) !== null
}

/** The profile columns every entitlement check reads. */
export const ENTITLEMENT_COLUMNS = 'subscription_status,subscription_period_end,created_at,period_start'
/** The lifetime grant's columns (20261126_premium_grant.sql). */
export const PREMIUM_GRANT_COLUMNS = 'premium_grant,premium_granted_at'
/** Premium by referral (20261211_referrals.sql). */
export const REFERRAL_PREMIUM_COLUMNS = 'referral_premium_until'

/**
 * Reads one profile's entitlement columns (plus `extra`), the grant's and the
 * referral's included. Before 20261126_premium_grant.sql or
 * 20261211_referrals.sql has run PostgREST refuses the unknown columns with a
 * 400; the read is then made again without the newest ones, so every account
 * keeps exactly the entitlement it had (no grant or referral exists yet).
 */
export async function fetchEntitlementProfile(env: SupabaseEnv, userId: string, extra = ''): Promise<Response> {
  const columns = [ENTITLEMENT_COLUMNS, extra].filter(Boolean).join(',')
  const res = await supabaseGet(env, `profiles?id=eq.${userId}&select=${columns},${PREMIUM_GRANT_COLUMNS},${REFERRAL_PREMIUM_COLUMNS}`)
  if (res.status !== 400) return res
  const withGrant = await supabaseGet(env, `profiles?id=eq.${userId}&select=${columns},${PREMIUM_GRANT_COLUMNS}`)
  if (withGrant.status !== 400) return withGrant
  return supabaseGet(env, `profiles?id=eq.${userId}&select=${columns}`)
}

/** `hasPremiumAccess` for an account, from its profile; null when the profile cannot be read. Never throws. */
export async function loadPremiumAccess(env: SupabaseEnv, userId: string, now: Date = new Date()): Promise<boolean | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  try {
    const res = await fetchEntitlementProfile(env, userId)
    if (!res.ok) return null
    const profile = ((await res.json()) as AllowanceProfile[])?.[0]
    return profile ? hasPremiumAccess(profile, now) : null
  } catch {
    return null
  }
}

/**
 * Which kind of Premium access an account has: Premium (a paid subscription
 * or a lifetime grant), the 30-day trial, or none. Features with a smaller
 * trial ceiling (OCR of scanned PDFs: lib/ownOcr.ts) tell the two apart with it.
 */
export type PremiumTier = 'premium' | 'trial' | 'none'

export function premiumTier(profile: AllowanceProfile, now: Date): PremiumTier {
  const source = premiumSource(profile, now)
  return source === 'subscription' || source === 'grant' || source === 'referral' ? 'premium' : source === 'trial' ? 'trial' : 'none'
}

/** `premiumTier` for an account, from its profile; null when the profile cannot be read. Never throws. */
export async function loadPremiumTier(env: SupabaseEnv, userId: string, now: Date = new Date()): Promise<PremiumTier | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  try {
    const res = await fetchEntitlementProfile(env, userId)
    if (!res.ok) return null
    const profile = ((await res.json()) as AllowanceProfile[])?.[0]
    return profile ? premiumTier(profile, now) : null
  } catch {
    return null
  }
}

/**
 * The reader's current billing period and its allowance.
 *  - Subscription, monthly or yearly: the calendar month, counted from
 *    Stripe's period end, that contains now. Stripe keeps the period end on
 *    the subscription's start day and time, so this is a monthly reset
 *    anchored to the subscription start: for a monthly plan it is exactly
 *    the billing period, and a yearly plan resets every month (Anders,
 *    2026-10-06) instead of once a year. An active subscription whose stored
 *    end has passed (a missed webhook) keeps rolling forward month by month.
 *  - Trial (30 days from trialStartsAt: sign-up, or TRIAL_RESET_AT for an
 *    older account): one window, so a trial never spans two allowances. The
 *    subscription branch above reads created_at directly, never the reset.
 *  - Lifetime grant (and no paying subscription): Premium's allowance, in
 *    calendar months counted from premium_granted_at, for good.
 *  - Referral (after the trial): Premium's allowance, in calendar months
 *    counted back from referral_premium_until.
 *  - Standard: monthly windows from the trial's end, with no allowance; only
 *    top-up credit can pay for paid features.
 */
/** A 30-day canceled grant records its exact start in the existing period_start.
 * This also respects an identically dated canceled monthly subscription: its
 * real start is the correct boundary, rather than a calendar-month estimate. */
export function firstMonthGrantWindow(profile: AllowanceProfile): { start: Date; end: Date } | null {
  const start = validDate(profile.period_start), end = validDate(profile.subscription_period_end)
  return profile.subscription_status === 'canceled' && start && end && end.getTime() - start.getTime() === TRIAL_DAYS * DAY_MS
    ? { start, end } : null
}

export function billingPeriod(profile: AllowanceProfile, now: Date, allowanceUsd = PREMIUM_AI_ALLOWANCE_USD): AllowancePeriod {
  const allowanceMicros = usdToMicros(allowanceUsd)
  const periodEnd = validDate(profile.subscription_period_end)
  if (isSubscribed(profile, now)) {
    const grant = firstMonthGrantWindow(profile)
    if (grant && now >= grant.start) return { kind: 'subscription', ...grant, allowanceMicros }
    if (periodEnd) return { kind: 'subscription', ...monthWindowAround(periodEnd, now), allowanceMicros }
    // Active with no known period end: calendar months from the account's creation.
    const anchor = validDate(profile.created_at) ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    return { kind: 'subscription', ...monthlyWindow(anchor, now), allowanceMicros }
  }
  if (hasLifetimeGrant(profile)) {
    return { kind: 'grant', ...monthlyWindow(validDate(profile.premium_granted_at)!, now), allowanceMicros }
  }
  const trialStart = trialStartsAt(profile, now)
  const signUpEnd = signUpTrialEndsAt(profile, now)
  const trialEnd = trialEndsAt(profile, now)
  if (trialStart && signUpEnd && now.getTime() < signUpEnd.getTime()) {
    return { kind: 'trial', start: trialStart, end: signUpEnd, allowanceMicros }
  }
  // The extension (PREMIUM_EXTENDED_UNTIL): monthly windows from the sign-up
  // trial's end, the last one cut at the extension's end.
  if (signUpEnd && trialEnd && now.getTime() < trialEnd.getTime()) {
    const window = monthlyWindow(signUpEnd, now)
    return { kind: 'trial', start: window.start, end: window.end.getTime() > trialEnd.getTime() ? trialEnd : window.end, allowanceMicros }
  }
  // Premium by referral: Premium's allowance in calendar months counted back
  // from its end (so the last window ends with it), never reaching back into
  // the trial (spend there was the trial's).
  const referralEnd = referralPremiumEndsAt(profile)
  if (referralEnd && now.getTime() < referralEnd.getTime()) {
    const window = monthWindowAround(referralEnd, now)
    const start = trialEnd && trialEnd.getTime() > window.start.getTime() && trialEnd.getTime() <= now.getTime() ? trialEnd : window.start
    return { kind: 'referral', start, end: window.end, allowanceMicros }
  }
  const anchor = trialEnd ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  return { kind: 'standard', ...monthlyWindow(anchor, now), allowanceMicros: 0 }
}

// ===== State =====

export type AllowanceState = 'ok' | 'low' | 'used_up'

/** What the reader may see. No currency, no amounts. */
export interface AllowanceView {
  usedFraction: number
  /** This period's allowance alone: min(spend, allowance) / allowance (1 when there is no allowance). */
  monthUsedFraction: number
  /**
   * The top-up credit left of the credit there was this period (left + drawn);
   * null unless top-up credit is left now. The ledger's "drawn" also counts
   * overflow that was forgiven because there was no credit to draw (a free
   * account's Explain after its trial), so with no credit left it cannot tell a
   * spent top-up from one never bought: no bar then (15 Oct 2026).
   */
  topUpLeftFraction: number | null
  state: AllowanceState
  /** When this period's allowance renews; null for a standard account, which has none. */
  resetsAt: string | null
  hasTopUp: boolean
  /** This period includes an allowance (Premium, or the trial); false for a standard account, whose month is not "used". */
  hasAllowance: boolean
  /** Tinct's own internal or test account (loadInternalAccount): never gated. Never sent to the client. */
  internal?: boolean
}

export interface AllowanceLedger {
  allowanceMicros: number
  /** Spend this period (narration excluded). */
  spendMicros: number
  /** Top-up credit left after settlement. */
  creditMicros: number
  /** Top-up credit already drawn this period. */
  drawnMicros: number
}

const nonNegative = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0)

/**
 * The bar covers this period's allowance plus the credit drawn this period
 * and the credit still left. Settlement has already moved overflow from
 * credit to drawn, so what remains is the unused allowance plus the credit.
 */
export function allowanceView(ledger: AllowanceLedger, resetsAt: Date | null): AllowanceView {
  const allowance = nonNegative(ledger.allowanceMicros)
  const spend = nonNegative(ledger.spendMicros)
  const credit = nonNegative(ledger.creditMicros)
  const drawn = nonNegative(ledger.drawnMicros)
  const remaining = Math.max(0, allowance - spend) + credit
  const total = allowance + drawn + credit
  const usedFraction = total > 0 ? Math.min(1, Math.max(0, (total - remaining) / total)) : 1
  const state: AllowanceState = remaining <= 0 ? 'used_up' : usedFraction >= ALLOWANCE_LOW_FRACTION ? 'low' : 'ok'
  const round = (value: number) => Math.round(value * 1000) / 1000
  const topUpTotal = credit + drawn
  return {
    usedFraction: round(usedFraction),
    monthUsedFraction: allowance > 0 ? round(Math.min(spend, allowance) / allowance) : 1,
    topUpLeftFraction: credit > 0 && topUpTotal > 0 ? round(credit / topUpTotal) : null,
    state,
    resetsAt: resetsAt ? resetsAt.toISOString() : null,
    hasTopUp: credit > 0,
    hasAllowance: allowance > 0,
  }
}

// ===== Gate =====

/**
 * Chat dictation (xAI speech-to-text), metered as 'dictation' once that
 * branch lands; named here so it is never gated or charged.
 */
export type GatedAiFeature = AiFeature | 'dictation'

/**
 * Never charged (Anders, 2026-10-06): their cost stays out of the allowance.
 * Narration (generating and listening), chat dictation and recognising the
 * text of a scanned own PDF ('ocr', which has its own page and dollar
 * ceilings: lib/ownOcr.ts), and writing a paid Modern English edition
 * ('modern_edition', Tinct's own cost, bought once by Stripe and recorded with
 * no reader on the row: lib/modernBudget.ts). The SQL spend sum excludes
 * exactly these (ai_spend_micros in 20261010_ai_usage_modern_edition.sql; a
 * test keeps the two equal).
 */
export const NEVER_CHARGED_AI_FEATURES: readonly GatedAiFeature[] = Object.freeze(['narration_listen', 'narration_generate', 'dictation', 'ocr', 'modern_edition', 'explain_speculative'] as const)

/**
 * Never blocked: the never-charged features, plus Explain and Define (metered
 * as 'explain'), whose cost still counts toward the bar.
 */
const FREE_AI_FEATURES: ReadonlySet<GatedAiFeature> = new Set<GatedAiFeature>(['explain', ...NEVER_CHARGED_AI_FEATURES])

export function isPaidAiFeature(feature: GatedAiFeature): boolean {
  return !FREE_AI_FEATURES.has(feature)
}

/**
 * Switch off: always allowed. On: paid features are refused at zero, except
 * for an internal or test account. An unreadable allowance (null) fails open,
 * like the message model did.
 */
export function allowsAiFeature(enforced: boolean, feature: GatedAiFeature, view: AllowanceView | null): boolean {
  if (!enforced || !isPaidAiFeature(feature) || !view || view.internal) return true
  return view.state !== 'used_up'
}

// ===== I/O =====

export interface AllowanceGate {
  readonly enforced: boolean
  /** The reader's settled allowance, or null when it cannot be read. Never throws. */
  load(userId: string): Promise<AllowanceView | null>
}

type SettleRow = { spend_micros: number | string; credit_micros: number | string; drawn_micros: number | string }

// ===== Internal and test accounts =====

const INTERNAL_CACHE_MS = 5 * 60_000
const internalCache = new Map<string, { at: number; internal: boolean }>()

/**
 * Tinct's own internal and test accounts (reader_profiles.internal; see
 * 20261009_leaderboard_internal.sql) are never gated by the allowance or the
 * per-reader chat rate limit (Anders, 15 Oct 2026). Their spend is still
 * logged. Read only when a check would refuse. Cached per isolate for five minutes; an unreadable flag (no profile
 * row, the column missing, an error) is false and is not cached.
 */
export async function loadInternalAccount(env: SupabaseEnv, userId: string, now: number = Date.now()): Promise<boolean> {
  const hit = internalCache.get(userId)
  if (hit && now - hit.at < INTERNAL_CACHE_MS) return hit.internal
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return false
  try {
    const res = await supabaseGet(env, `reader_profiles?id=eq.${userId}&select=internal`)
    if (!res.ok) return false
    const internal = ((await res.json()) as { internal?: unknown }[])?.[0]?.internal === true
    if (internalCache.size > 5_000) internalCache.clear()
    internalCache.set(userId, { at: now, internal })
    return internal
  } catch {
    return false
  }
}

/** For tests. */
export function clearInternalAccountCache(): void {
  internalCache.clear()
}

export async function loadAllowanceView(env: SupabaseEnv, userId: string, now: Date = new Date()): Promise<AllowanceView | null> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return null
  try {
    const profileRes = await fetchEntitlementProfile(env, userId)
    if (!profileRes.ok) return null
    const profile = ((await profileRes.json()) as AllowanceProfile[])?.[0]
    if (!profile) return null
    const period = billingPeriod(profile, now)
    const settleRes = await supabaseRpc(env, 'ai_allowance_settle', {
      p_user: userId,
      p_period_start: period.start.toISOString(),
      p_allowance_micros: period.allowanceMicros,
    })
    if (!settleRes.ok) return null
    const row = ((await settleRes.json()) as SettleRow[])?.[0]
    if (!row) return null
    const view = allowanceView({
      allowanceMicros: period.allowanceMicros,
      spendMicros: Number(row.spend_micros),
      creditMicros: Number(row.credit_micros),
      drawnMicros: Number(row.drawn_micros),
    }, period.allowanceMicros > 0 ? period.end : null)
    // Read only when it would matter: a used-up allowance.
    return view.state === 'used_up' && await loadInternalAccount(env, userId, now.getTime()) ? { ...view, internal: true } : view
  } catch {
    return null
  }
}

export function createAllowanceGate(env: SupabaseEnv, enforced: boolean = AI_ALLOWANCE_ENFORCED): AllowanceGate {
  return {
    enforced,
    load: userId => (enforced ? loadAllowanceView(env, userId) : Promise.resolve(null)),
  }
}

/**
 * For routes that also serve signed-out readers (recap, chapter notes, Catch
 * me up): false only when the switch is on, the request carries a reader, and
 * that reader's allowance is used up. Signed-out readers stay under the daily
 * guest ceiling instead.
 */
export async function requestAllowsAiFeature(
  gate: AllowanceGate,
  resolveUser: ((request: Request) => Promise<string | null>) | undefined,
  request: Request,
  feature: AiFeature,
): Promise<boolean> {
  if (!gate.enforced || !isPaidAiFeature(feature) || !resolveUser) return true
  const userId = await resolveUser(request).catch(() => null)
  if (!userId) return true
  return allowsAiFeature(true, feature, await gate.load(userId))
}
