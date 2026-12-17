/**
 * Stripe REST access for the Worker, pinned to one API version.
 *
 * The account and the webhook endpoint run on 2025-08-27.basil. Every call
 * the Worker makes to api.stripe.com sends the same version, so the objects
 * it reads back have the same shape as the objects the webhook delivers
 * (Anders, 16 Dec 2026).
 */
export const STRIPE_API_VERSION = '2025-08-27.basil'

const STRIPE_API_BASE = 'https://api.stripe.com/v1/'

/** Auth and version headers for a Stripe REST call; `extra` adds e.g. Content-Type or Idempotency-Key. */
export function stripeHeaders(secretKey: string | undefined, extra: Record<string, string> = {}): Record<string, string> {
  return {
    Authorization: `Basic ${btoa(`${secretKey ?? ''}:`)}`,
    'Stripe-Version': STRIPE_API_VERSION,
    ...extra,
  }
}

/** A request to the Stripe REST API (`path` is relative to /v1/, e.g. `subscriptions/sub_x`). */
export function stripeRequest(
  secretKey: string | undefined,
  path: string,
  init: { method?: string; body?: string; headers?: Record<string, string> } = {},
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const extra: Record<string, string> = { ...(init.body !== undefined ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...init.headers }
  return fetchImpl(`${STRIPE_API_BASE}${path.replace(/^\/+/, '')}`, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    headers: stripeHeaders(secretKey, extra),
    ...(init.body !== undefined ? { body: init.body } : {}),
  })
}

const validTimestamp = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null

/**
 * The end of a subscription's current billing period, in Unix seconds, or null.
 *
 * From API version 2025-03-31.basil on, Stripe moved `current_period_end` off
 * the subscription and onto each subscription item. This reads the first
 * item and falls back to the older top-level field.
 */
export function periodEnd(sub: unknown): number | null {
  if (!sub || typeof sub !== 'object') return null
  const s = sub as { current_period_end?: unknown; items?: { data?: Array<{ current_period_end?: unknown } | null> } | null }
  return validTimestamp(s.items?.data?.[0]?.current_period_end) ?? validTimestamp(s.current_period_end)
}

/** `periodEnd` as an ISO timestamp, or null when the period end is unknown. */
export function periodEndIso(sub: unknown): string | null {
  const end = periodEnd(sub)
  return end === null ? null : new Date(end * 1000).toISOString()
}
