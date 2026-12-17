import { describe, expect, it, vi } from 'vitest'
import { periodEnd, periodEndIso, STRIPE_API_VERSION, stripeHeaders, stripeRequest } from './stripe'

describe('periodEnd (Stripe API 2025-08-27.basil)', () => {
  const end = 1799971200 // 2027-01-15T00:00:00Z

  it('reads the period end from the first subscription item', () => {
    expect(periodEnd({ items: { data: [{ current_period_end: end }] } })).toBe(end)
    expect(periodEndIso({ items: { data: [{ current_period_end: end }] } })).toBe('2027-01-15T00:00:00.000Z')
  })

  it('prefers the item over a stale top-level field', () => {
    expect(periodEnd({ current_period_end: end - 100, items: { data: [{ current_period_end: end }] } })).toBe(end)
  })

  it('falls back to the legacy top-level field', () => {
    expect(periodEnd({ current_period_end: end })).toBe(end)
    expect(periodEnd({ current_period_end: end, items: { data: [] } })).toBe(end)
    expect(periodEnd({ current_period_end: end, items: { data: [{ id: 'si_test' }] } })).toBe(end)
  })

  it('is null when no period end is known, never NaN or a throw', () => {
    for (const sub of [null, undefined, 'sub', 42, {}, { items: null }, { items: { data: null } }, { items: { data: [null] } }, { current_period_end: null }, { current_period_end: 'soon' }, { current_period_end: 0 }, { current_period_end: Number.NaN }]) {
      expect(periodEnd(sub)).toBeNull()
      expect(periodEndIso(sub)).toBeNull()
    }
  })
})

describe('Stripe requests', () => {
  it('pins the API version the account and webhook use', () => {
    expect(STRIPE_API_VERSION).toBe('2025-08-27.basil')
    expect(stripeHeaders('sk_test_x', { 'Idempotency-Key': 'k' })).toEqual({ Authorization: `Basic ${btoa('sk_test_x:')}`, 'Stripe-Version': '2025-08-27.basil', 'Idempotency-Key': 'k' })
  })

  it('sends the version, auth and form encoding on a POST, and the version on a GET', async () => {
    const fetchImpl = vi.fn(async () => Response.json({})) as unknown as typeof fetch
    await stripeRequest('sk_test_x', 'subscriptions/sub_test', { body: 'cancel_at_period_end=true' }, fetchImpl)
    await stripeRequest('sk_test_x', '/customers/cus_test', { method: 'DELETE' }, fetchImpl)
    await stripeRequest('sk_test_x', 'subscriptions?customer=cus_test&limit=1', {}, fetchImpl)
    const calls = (fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls
    expect(calls.map(([url, init]) => `${init.method} ${url}`)).toEqual([
      'POST https://api.stripe.com/v1/subscriptions/sub_test',
      'DELETE https://api.stripe.com/v1/customers/cus_test',
      'GET https://api.stripe.com/v1/subscriptions?customer=cus_test&limit=1',
    ])
    for (const [, init] of calls) expect(new Headers(init.headers).get('Stripe-Version')).toBe('2025-08-27.basil')
    expect(new Headers(calls[0][1].headers).get('Content-Type')).toBe('application/x-www-form-urlencoded')
    expect(calls[0][1].body).toBe('cancel_at_period_end=true')
    expect(new Headers(calls[2][1].headers).has('Content-Type')).toBe(false)
  })
})
