/**
 * The Premium choice on the account page (/sign-in?mode=account): monthly or
 * yearly. The page names only the interval; the Worker maps it to its own
 * Stripe price (STRIPE_PRICE_PREMIUM / STRIPE_PRICE_PREMIUM_YEARLY) and says
 * which intervals are on sale in /api/subscription-info `intervals`. A plan
 * the Worker does not list is not shown.
 */
import { PurchaseNotIncludedError, STORE_BUILD } from '../utils/storeBuild'
import { apiUrl } from '../utils/apiUrl'
import { readAttributionPayload } from '../utils/attribution'
import { checkoutReturnTo } from '../cards/paymentReturn'

export type PremiumInterval = 'month' | 'year'

export type SubscriptionInfo = {
  premium?: boolean
  /** Premium for life by grant (Worker: lib/aiAllowance.ts hasLifetimeGrant): never offered a plan. */
  lifetime?: boolean
  first_month_free_until?: string | null
  /** When the free month ended, for a reader on Free since (Worker: billing.ts). */
  first_month_ended_at?: string | null
  /** The first charge: scheduled already, or when it would fall if this reader in the free month bought a plan now. */
  billing_starts_at?: string | null
  subscription_status?: string | null
  subscription_period_end?: string | null
  intervals?: unknown
  /** The Stripe subscription, when the account has one (null for Premium by grant). */
  stripe?: { status?: string } | null
}

/**
 * The intervals to offer this reader, or none. A reader who is paying (or
 * whose cancelled plan still runs, or whose payment is being retried) is not
 * offered a second subscription; they manage the one they have. Premium for
 * life by grant is never offered one either. In the free month the plans are
 * offered (the Worker names its end only while no subscription is in force).
 */
export function premiumOfferIntervals(info: SubscriptionInfo | null, now = Date.now()): PremiumInterval[] {
  if (!info || info.lifetime === true) return []
  const status = info.subscription_status ?? null
  if (status === 'active' || status === 'trialing' || status === 'past_due') return []
  const freeMonth = Date.parse(info.first_month_free_until ?? '') > now
  if (!freeMonth && status === 'canceled' && info.subscription_period_end && new Date(info.subscription_period_end).getTime() > now) return []
  const listed = Array.isArray(info.intervals) ? info.intervals : []
  return (['month', 'year'] as const).filter(interval => listed.includes(interval))
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export async function fetchSubscriptionInfo(token: string, fetchImpl: FetchLike = fetch): Promise<SubscriptionInfo | null> {
  try {
    const response = await fetchImpl(apiUrl('/api/subscription-info'), { headers: { Authorization: `Bearer ${token}` } })
    if (!response.ok) return null
    return await response.json() as SubscriptionInfo
  } catch {
    return null
  }
}

/** Starts Stripe Checkout for the chosen interval; resolves to the Checkout URL. */
export async function startPremiumCheckout(token: string, interval: PremiumInterval, fetchImpl: FetchLike = fetch): Promise<string> {
  if (STORE_BUILD) throw new PurchaseNotIncludedError()
  const response = await fetchImpl(apiUrl('/api/create-checkout'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ type: 'subscription', interval, attribution: readAttributionPayload(), return_to: checkoutReturnTo() }),
  })
  const data = await response.json().catch(() => ({})) as { url?: unknown }
  if (!response.ok || typeof data.url !== 'string' || !data.url.startsWith('https://')) throw new Error('checkout')
  return data.url
}
