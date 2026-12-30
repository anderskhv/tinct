import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  availablePremiumIntervals,
  CHECKOUT_TERMS_MESSAGE,
  handleBalance,
  handleCancelSubscription,
  handleCreateCheckout,
  handleCreatePortal,
  handleSubscriptionInfo,
  handleWebhook,
  logCheckoutRefusal,
  premiumPriceFor,
} from './worker/routes/billing'

const stripeEnv = {
  STRIPE_SECRET_KEY: 'sk_test_123',
  STRIPE_WEBHOOK_SECRET: 'whsec_123',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role',
}

describe('billing routes', () => {
  it('returns the anonymous starter balance', async () => {
    const response = await handleBalance(
      new Request('https://tinct.app/api/balance'),
      {},
      async () => null,
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ token_balance_cents: 200, total_tokens_used: 0 })
  })

  it('rejects non-GET balance requests', async () => {
    const response = await handleBalance(
      new Request('https://tinct.app/api/balance', { method: 'POST' }),
      {},
      async () => null,
    )

    expect(response.status).toBe(405)
    expect(await response.json()).toEqual({ error: 'Method not allowed' })
  })

  it('requires Stripe configuration before checkout auth work', async () => {
    let verifyCalls = 0
    const response = await handleCreateCheckout(
      new Request('https://tinct.app/api/create-checkout', { method: 'POST' }),
      {},
      async () => {
        verifyCalls += 1
        return null
      },
    )

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Service unavailable' })
    expect(verifyCalls).toBe(0)
  })

  it('requires auth for checkout, portal, cancellation, and subscription info', async () => {
    const verifyUser = async () => null
    const [checkout, portal, cancellation, subscription] = await Promise.all([
      handleCreateCheckout(new Request('https://tinct.app/api/create-checkout', { method: 'POST' }), stripeEnv, verifyUser),
      handleCreatePortal(new Request('https://tinct.app/api/create-portal', { method: 'POST' }), stripeEnv, verifyUser),
      handleCancelSubscription(new Request('https://tinct.app/api/cancel-subscription', { method: 'POST' }), stripeEnv, verifyUser),
      handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), stripeEnv, verifyUser),
    ])

    expect(checkout.status).toBe(401)
    expect(portal.status).toBe(401)
    expect(cancellation.status).toBe(401)
    expect(subscription.status).toBe(401)
  })

  describe('Stripe Tax at checkout', () => {
    afterEach(() => vi.unstubAllGlobals())
    const checkoutParams = async (env: Record<string, string>) => {
      let sent = new URLSearchParams()
      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/rest/v1/profiles')) return Response.json([{ stripe_customer_id: 'cus_1' }])
        if (url === 'https://api.stripe.com/v1/checkout/sessions') { sent = new URLSearchParams(String(init?.body)); return Response.json({ url: 'https://checkout.stripe.com/x' }) }
        return Response.json({})
      }))
      const response = await handleCreateCheckout(
        new Request('https://tinct.app/api/create-checkout', { method: 'POST', body: JSON.stringify({ type: 'subscription' }), headers: { 'content-type': 'application/json' } }),
        { ...stripeEnv, STRIPE_PRICE_PREMIUM: 'price_5', ...env },
        async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'reader@example.com' }),
      )
      expect(response.status).toBe(200)
      return sent
    }

    it('stays off until it is switched on', async () => {
      const sent = await checkoutParams({})
      expect(sent.get('line_items[0][price]')).toBe('price_5')
      expect(sent.has('automatic_tax[enabled]')).toBe(false)
    })

    it('asks Stripe to work out the tax when switched on', async () => {
      const sent = await checkoutParams({ STRIPE_AUTOMATIC_TAX: 'on' })
      expect(sent.get('automatic_tax[enabled]')).toBe('true')
      expect(sent.get('customer_update[address]')).toBe('auto')
    })
  })

  describe('terms consent at checkout (EU right of withdrawal)', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
    const reader = async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'reader@example.com' })
    const env = {
      ...stripeEnv,
      STRIPE_PRICE_PREMIUM: 'price_month', STRIPE_PRICE_PREMIUM_YEARLY: 'price_year',
      STRIPE_PRICE_CHAT_100: 'price_3', STRIPE_PRICE_CHAT_200: 'price_5', STRIPE_PRICE_TOP_UP_10: 'price_10',
    }
    const checkout = async (body: unknown, allowanceOn: boolean, stripeReply = () => Response.json({ url: 'https://checkout.stripe.com/x' })) => {
      const sent: URLSearchParams[] = []
      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/rest/v1/profiles')) return Response.json([{ stripe_customer_id: 'cus_1' }])
        if (url === 'https://api.stripe.com/v1/checkout/sessions') { sent.push(new URLSearchParams(String(init?.body))); return stripeReply() }
        return Response.json({})
      }))
      const response = await handleCreateCheckout(
        new Request('https://tinct.app/api/create-checkout', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
        env, reader, undefined, allowanceOn,
      )
      return { response, sent }
    }

    it('keeps the line short, linked to the terms, and within Stripe\'s 1200 characters', () => {
      expect(CHECKOUT_TERMS_MESSAGE).toBe('I agree to the [Terms](https://tinct.app/terms). Tinct starts right away, so I lose the 14-day right to cancel for what I have already used.')
      expect(CHECKOUT_TERMS_MESSAGE.length).toBeLessThanOrEqual(1200)
    })

    it.each([
      ['monthly Premium', { type: 'subscription' }, false],
      ['yearly Premium', { type: 'subscription', interval: 'year' }, false],
      ['the $3 message pack', { type: 'chat_pack_100' }, false],
      ['the $5 message pack', { type: 'chat_pack_200' }, false],
      ['the $5 AI top-up', { type: 'chat_pack_200' }, true],
      ['the $10 AI top-up', { type: 'top_up_10' }, true],
    ])('requires the terms checkbox and the withdrawal line for %s', async (_kind, body, allowanceOn) => {
      const { response, sent } = await checkout(body, allowanceOn)
      expect(response.status).toBe(200)
      expect(sent).toHaveLength(1)
      expect(sent[0].get('consent_collection[terms_of_service]')).toBe('required')
      expect(sent[0].get('custom_text[terms_of_service_acceptance][message]')).toBe(CHECKOUT_TERMS_MESSAGE)
      expect(String(sent[0])).toContain('consent_collection%5Bterms_of_service%5D=required')
    })

    it('logs a refusal over the terms setup by name, and keeps the consent rather than retrying without it', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
      const refusal = 'You cannot collect consent to your terms of service unless a URL is set in the Stripe Dashboard.'
      const { response, sent } = await checkout({ type: 'subscription' }, false, () => Response.json({ error: { message: refusal } }, { status: 400 }))
      expect(response.status).toBe(400)
      expect(sent).toHaveLength(1)
      expect(errors).toHaveBeenCalledWith(expect.stringContaining('terms consent'), refusal)
    })

    it('logs any other refusal as a plain failure', () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
      logCheckoutRefusal('subscription', 'No such price')
      expect(errors).toHaveBeenCalledWith(expect.stringContaining('creation failed'), 'No such price')
    })
  })

  describe('Premium interval: monthly or yearly', () => {
    afterEach(() => vi.unstubAllGlobals())
    const reader = async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'reader@example.com' })
    const prices = { STRIPE_PRICE_PREMIUM: 'price_month', STRIPE_PRICE_PREMIUM_YEARLY: 'price_year' }
    const checkout = async (body: unknown, env: Record<string, string> = prices) => {
      const stripeCalls: URLSearchParams[] = []
      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/rest/v1/profiles')) return Response.json([{ stripe_customer_id: 'cus_1' }])
        if (url === 'https://api.stripe.com/v1/checkout/sessions') { stripeCalls.push(new URLSearchParams(String(init?.body))); return Response.json({ url: 'https://checkout.stripe.com/x' }) }
        return Response.json({})
      }))
      const response = await handleCreateCheckout(
        new Request('https://tinct.app/api/create-checkout', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
        { ...stripeEnv, ...env },
        reader,
      )
      return { response, sent: stripeCalls[0] ?? null, stripeCalls: stripeCalls.length }
    }

    it('maps each interval to its own Worker secret', () => {
      expect(premiumPriceFor(prices, 'month')).toBe('price_month')
      expect(premiumPriceFor(prices, 'year')).toBe('price_year')
      expect(premiumPriceFor({ STRIPE_PRICE_PREMIUM: 'price_month' }, 'year')).toBeNull()
      expect(availablePremiumIntervals(prices)).toEqual(['month', 'year'])
      expect(availablePremiumIntervals({ STRIPE_PRICE_PREMIUM: 'price_month' })).toEqual(['month'])
      expect(availablePremiumIntervals({})).toEqual([])
    })

    it('charges the monthly price when no interval is named (older pages)', async () => {
      const { response, sent } = await checkout({ type: 'subscription' })
      expect(response.status).toBe(200)
      expect(sent?.get('line_items[0][price]')).toBe('price_month')
      expect(sent?.get('metadata[interval]')).toBe('month')
    })

    it('charges the yearly price for interval "year", as the same Premium subscription', async () => {
      const month = (await checkout({ type: 'subscription', interval: 'month' })).sent!
      const year = (await checkout({ type: 'subscription', interval: 'year' })).sent!
      expect(month.get('line_items[0][price]')).toBe('price_month')
      expect(year.get('line_items[0][price]')).toBe('price_year')
      expect(year.get('mode')).toBe('subscription')
      expect(year.get('metadata[type]')).toBe('subscription')
      expect(year.get('metadata[interval]')).toBe('year')
      expect(year.get('subscription_data[metadata][supabase_user_id]')).toBe('11111111-1111-4111-8111-111111111111')
      expect(year.get('subscription_data[metadata][interval]')).toBe('year')
      // Same trial handling for both: none at Checkout (the 30-day trial runs from account creation).
      expect(year.has('subscription_data[trial_period_days]')).toBe(false)
      expect(month.has('subscription_data[trial_period_days]')).toBe(false)
      // Apart from the price and the interval label, the two Checkout requests are identical.
      const rest = (params: URLSearchParams) => [...params].filter(([key]) => key !== 'line_items[0][price]' && !key.endsWith('[interval]'))
      expect(rest(year)).toEqual(rest(month))
    })

    it('applies the Stripe Tax switch to yearly exactly as to monthly', async () => {
      const taxed = { ...prices, STRIPE_AUTOMATIC_TAX: 'on' }
      for (const interval of ['month', 'year']) {
        const { sent } = await checkout({ type: 'subscription', interval }, taxed)
        expect(sent?.get('automatic_tax[enabled]')).toBe('true')
        expect(sent?.get('customer_update[address]')).toBe('auto')
      }
      const untaxed = (await checkout({ type: 'subscription', interval: 'year' })).sent!
      expect(untaxed.has('automatic_tax[enabled]')).toBe(false)
    })

    it('refuses the yearly plan cleanly when its secret is missing, and monthly still works', async () => {
      const onlyMonthly = { STRIPE_PRICE_PREMIUM: 'price_month' }
      const year = await checkout({ type: 'subscription', interval: 'year' }, onlyMonthly)
      expect(year.response.status).toBe(400)
      expect(await year.response.json()).toEqual({ error: 'The yearly plan is not available' })
      expect(year.stripeCalls).toBe(0)
      const month = await checkout({ type: 'subscription', interval: 'month' }, onlyMonthly)
      expect(month.response.status).toBe(200)
      expect(month.sent?.get('line_items[0][price]')).toBe('price_month')
    })

    it.each([
      [{ type: 'subscription', price: 'price_attacker' }],
      [{ type: 'subscription', priceId: 'price_attacker' }],
      [{ type: 'subscription', interval: 'year', price_id: 'price_attacker' }],
      [{ type: 'subscription', line_items: [{ price: 'price_attacker', quantity: 1 }] }],
      [{ type: 'subscription', interval: 'price_attacker' }],
      [{ type: 'subscription', interval: 'week' }],
      [{ type: 'chat_pack_100', interval: 'year' }],
      [['subscription']],
      ['subscription'],
    ])('rejects a client-supplied price or unknown field: %j', async body => {
      const { response, stripeCalls } = await checkout(body)
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'Invalid checkout request' })
      expect(stripeCalls).toBe(0)
    })

    it('lists the intervals on sale in subscription info', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => Response.json([{ subscription_status: null, stripe_customer_id: null }])))
      const info = async (env: Record<string, string>) => (await handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), { ...stripeEnv, ...env }, reader)).json() as Promise<{ intervals: string[] }>
      expect((await info(prices)).intervals).toEqual(['month', 'year'])
      expect((await info({ STRIPE_PRICE_PREMIUM: 'price_month' })).intervals).toEqual(['month'])
    })
  })

  describe('webhooks for a yearly subscription', () => {
    afterEach(() => vi.unstubAllGlobals())
    const userId = '11111111-1111-4111-8111-111111111111'
    const yearEnd = Math.floor(Date.UTC(2027, 9, 6) / 1000)
    const sign = async (payload: string) => {
      const timestamp = Math.floor(Date.now() / 1000)
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(stripeEnv.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`))
      return `t=${timestamp},v1=${[...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')}`
    }
    const deliver = async (event: unknown, previousPeriodEnd: string | null = null) => {
      const patches: Record<string, unknown>[] = []
      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/rest/v1/profiles') && init?.method === 'PATCH') { patches.push(JSON.parse(String(init.body))); return Response.json([{ id: userId }]) }
        if (url.includes('/rest/v1/profiles')) return Response.json([{ subscription_period_end: previousPeriodEnd }])
        if (url.startsWith('https://api.stripe.com/v1/subscriptions/sub_year')) return Response.json({ id: 'sub_year', items: { data: [{ current_period_end: yearEnd }] } })
        return Response.json({}, { status: 201 })
      }))
      const payload = JSON.stringify(event)
      const response = await handleWebhook(new Request('https://tinct.app/api/webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': await sign(payload) } }), stripeEnv)
      return { response, patches }
    }

    it('activates Premium on checkout.session.completed and records the year-long period', async () => {
      const { response, patches } = await deliver({
        type: 'checkout.session.completed',
        data: { object: { id: 'cs_1', customer: 'cus_1', subscription: 'sub_year', metadata: { type: 'subscription', interval: 'year', supabase_user_id: userId } } },
      })
      expect(response.status).toBe(200)
      expect(patches[0]).toMatchObject({ subscription_status: 'active', stripe_customer_id: 'cus_1', messages_used_this_period: 0, subscription_period_end: '2027-10-06T00:00:00.000Z' })
      expect(patches).toHaveLength(1)
    })

    it('handles renewal, cancellation and failed payment as for monthly', async () => {
      const renewed = await deliver({
        type: 'customer.subscription.updated',
        data: { object: { id: 'sub_year', status: 'active', items: { data: [{ current_period_end: yearEnd }] }, metadata: { supabase_user_id: userId, interval: 'year' } } },
      }, '2026-10-06T00:00:00.000Z')
      expect(renewed.response.status).toBe(200)
      expect(renewed.patches[0]).toMatchObject({ subscription_status: 'active', subscription_period_end: '2027-10-06T00:00:00.000Z', messages_used_this_period: 0 })

      const deleted = await deliver({ type: 'customer.subscription.deleted', data: { object: { id: 'sub_year', metadata: { supabase_user_id: userId, interval: 'year' } } } })
      expect(deleted.patches).toEqual([{ subscription_status: 'canceled' }])

      const failed = await deliver({ type: 'invoice.payment_failed', data: { object: { id: 'in_1', metadata: { supabase_user_id: userId, interval: 'year' } } } })
      expect(failed.patches).toEqual([{ subscription_status: 'past_due' }])
    })
  })

  it('rejects non-POST webhooks', async () => {
    const response = await handleWebhook(new Request('https://tinct.app/api/webhook'), stripeEnv)

    expect(response.status).toBe(405)
    expect(await response.json()).toEqual({ error: 'Method not allowed' })
  })

  it('rejects webhooks when Stripe/Supabase config is missing', async () => {
    const response = await handleWebhook(
      new Request('https://tinct.app/api/webhook', { method: 'POST' }),
      {},
    )

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Service unavailable' })
  })

  it('rejects webhooks with missing signatures', async () => {
    const response = await handleWebhook(
      new Request('https://tinct.app/api/webhook', { method: 'POST', body: '{}' }),
      stripeEnv,
    )

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'Invalid signature' })
  })
})

describe('first month Premium labels', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  const now = new Date('2026-10-26T12:00:00Z')
  const user = async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'synthetic@example.com' })
  async function info(profile: Record<string, unknown>, receipt?: object) {
    vi.useFakeTimers(); vi.setSystemTime(now)
    vi.stubGlobal('fetch', vi.fn(async input => Response.json(String(input).includes('user_data?') ? receipt ? [{ value: receipt }] : [] : [profile])))
    return (await handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), { ...stripeEnv, STRIPE_SECRET_KEY: '' }, user)).json()
  }
  it('reports the actual trial as Premium with its expiry, even without a subscription', async () => {
    expect(await info({ created_at: now.toISOString(), subscription_status: null })).toMatchObject({ premium: true, first_month_free_until: '2026-11-25T12:00:00.000Z' })
  })
  it('labels a recorded grant, but cannot create access from the label receipt', async () => {
    const receipt = { startsAt: now.toISOString(), expiresAt: '2026-11-25T12:00:00.000Z' }
    const profile = { created_at: '2026-01-01T00:00:00Z', subscription_status: 'canceled', period_start: receipt.startsAt, subscription_period_end: receipt.expiresAt }
    expect(await info(profile, receipt)).toMatchObject({ premium: true, first_month_free_until: receipt.expiresAt })
    expect(await info(profile)).toMatchObject({ premium: true, first_month_free_until: null })
    // The grant is over, but the reset trial (to 14 Nov) still gives Premium: that end is named, not the grant's.
    expect(await info({ ...profile, subscription_period_end: '2026-10-01T00:00:00Z' }, receipt)).toMatchObject({ premium: true, first_month_free_until: '2026-11-14T00:00:00.000Z' })
  })
  it('says when the free month ended, only to a reader on Free who had no plan after it', async () => {
    const at = async (when: string, profile: Record<string, unknown>) => {
      vi.useFakeTimers(); vi.setSystemTime(new Date(when))
      vi.stubGlobal('fetch', vi.fn(async input => Response.json(String(input).includes('user_data?') ? [] : [profile])))
      return (await handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), { ...stripeEnv, STRIPE_SECRET_KEY: '' }, user)).json()
    }
    const early = { created_at: '2026-11-20T09:00:00Z', subscription_status: null }
    expect(await at('2027-01-03T12:00:00Z', early)).toMatchObject({ premium: true, first_month_ended_at: null })
    expect(await at('2027-01-05T12:00:00Z', early)).toMatchObject({ premium: false, first_month_free_until: null, first_month_ended_at: '2027-01-05T10:00:00.000Z' })
    expect(await at('2027-02-01T12:00:00Z', { created_at: '2026-12-24T09:00:00Z', subscription_status: null })).toMatchObject({ first_month_ended_at: '2027-01-23T09:00:00.000Z' })
    expect(await at('2027-04-05T12:00:00Z', { ...early, subscription_status: 'canceled', period_start: '2027-03-01T00:00:00Z', subscription_period_end: '2027-04-01T00:00:00Z' })).toMatchObject({ premium: false, first_month_ended_at: null })
    expect(await at('2027-01-05T12:00:00Z', { ...early, subscription_status: 'active' })).toMatchObject({ premium: true, first_month_ended_at: null })
  })
  it('does not label an active paying account as a free month', async () => {
    expect(await info({ created_at: now.toISOString(), subscription_status: 'active' })).toMatchObject({ premium: true, first_month_free_until: null })
  })
})

describe('Premium for life by grant (launch readers, 26 Nov 2026)', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  const now = new Date('2026-12-10T12:00:00Z')
  const user = async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'synthetic@example.com' })
  const granted = { created_at: '2026-11-25T09:00:00Z', subscription_status: null, subscription_period_end: null, premium_grant: 'launch-2026-11', premium_granted_at: '2026-11-26T10:00:00Z' }
  const stripeList = (status: string, end: string) => ({ data: [{ id: 'sub_1', status, items: { data: [{ current_period_end: Date.parse(end) / 1000 }] }, cancel_at_period_end: false }] })
  async function info(profile: Record<string, unknown>, stripe?: object) {
    vi.useFakeTimers(); vi.setSystemTime(now)
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async input => {
      const url = String(input)
      urls.push(url)
      if (url.startsWith('https://api.stripe.com/')) return Response.json(stripe ?? { data: [] })
      return Response.json(url.includes('user_data?') ? [] : [profile])
    }))
    const env = stripe ? stripeEnv : { ...stripeEnv, STRIPE_SECRET_KEY: '' }
    const body = await (await handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), { ...env, STRIPE_PRICE_PREMIUM: 'price_m', STRIPE_PRICE_PREMIUM_YEARLY: 'price_y' }, user)).json()
    return { body, urls }
  }

  it('is Premium for life: no trial end, no plans on sale, nothing in Stripe to manage', async () => {
    const { body, urls } = await info(granted)
    expect(body).toMatchObject({ premium: true, lifetime: true, first_month_free_until: null, subscription_status: null, stripe: null, intervals: [] })
    expect(urls.some(url => url.includes('/rest/v1/profiles?') && url.includes('premium_grant,premium_granted_at'))).toBe(true)
    // Never echoes the grant's own fields.
    expect(body).not.toHaveProperty('premium_grant')
  })

  it('hides a past, ended Stripe subscription from a grant account (no Manage)', async () => {
    const { body } = await info({ ...granted, stripe_customer_id: 'cus_1', subscription_status: 'canceled', subscription_period_end: '2026-11-01T00:00:00Z' }, stripeList('canceled', '2026-11-01T00:00:00Z'))
    expect(body).toMatchObject({ premium: true, lifetime: true, stripe: null, intervals: [] })
  })

  it('keeps a live Stripe subscription on a grant account manageable', async () => {
    const { body } = await info({ ...granted, stripe_customer_id: 'cus_1', subscription_status: 'active', subscription_period_end: '2026-12-20T00:00:00Z' }, stripeList('active', '2026-12-20T00:00:00Z'))
    expect(body).toMatchObject({ premium: true, lifetime: true, stripe: { status: 'active', currentPeriodEnd: '2026-12-20T00:00:00.000Z' }, intervals: [] })
  })

  it('leaves an account without a grant exactly as before', async () => {
    const { body } = await info({ created_at: '2026-11-25T09:00:00Z', subscription_status: null })
    expect(body).toMatchObject({ premium: true, lifetime: false, first_month_free_until: '2027-01-05T10:00:00.000Z', intervals: ['month', 'year'] })
  })

  it('reads the profile without the grant columns before their migration has run', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now)
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async input => {
      const url = String(input)
      urls.push(url)
      if (url.includes('premium_grant')) return Response.json({ code: '42703', message: 'column profiles.premium_grant does not exist' }, { status: 400 })
      return Response.json(url.includes('user_data?') ? [] : [{ created_at: '2026-11-25T09:00:00Z', subscription_status: null }])
    }))
    const body = await (await handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), { ...stripeEnv, STRIPE_SECRET_KEY: '' }, user)).json()
    expect(body).toMatchObject({ premium: true, lifetime: false, first_month_free_until: '2027-01-05T10:00:00.000Z' })
    expect(urls.filter(url => url.includes('/rest/v1/profiles?'))).toHaveLength(2)
  })
})

/**
 * The account and webhook run on Stripe API 2025-08-27.basil, where a
 * subscription's current_period_end lives on its items, not on the
 * subscription (Anders, 16 Dec 2026). Every mock here uses that shape; one
 * legacy-shape case keeps the top-level fallback covered.
 */
describe('Stripe API 2025-08-27.basil: period end on subscription items', () => {
  afterEach(() => vi.unstubAllGlobals())
  const userId = '22222222-2222-4222-8222-222222222222'
  const user = async () => ({ id: userId, email: 'synthetic@example.com' })
  const nextEnd = Math.floor(Date.UTC(2027, 0, 15) / 1000)
  const nextEndIso = '2027-01-15T00:00:00.000Z'
  const basilSub = (end: number) => ({ id: 'sub_test', object: 'subscription', status: 'active', cancel_at_period_end: false, items: { object: 'list', data: [{ id: 'si_test', current_period_end: end, current_period_start: end - 31 * 86400 }] } })

  type Call = { url: string; method: string; headers: Headers; body: string | null }
  const stubFetch = (stripeReply: (url: string, method: string) => unknown, profileRow: Record<string, unknown> = {}) => {
    const calls: Call[] = []
    const patches: Record<string, unknown>[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      calls.push({ url, method, headers: new Headers(init?.headers), body: init?.body == null ? null : String(init.body) })
      if (url.includes('/rest/v1/profiles') && method === 'PATCH') { patches.push(JSON.parse(String(init?.body))); return Response.json([{ id: userId }]) }
      if (url.includes('/rest/v1/')) return Response.json(url.includes('user_data?') ? [] : [{ stripe_customer_id: 'cus_test', ...profileRow }])
      if (url.startsWith('https://api.stripe.com/')) return Response.json(stripeReply(url, method))
      return Response.json({}, { status: 201 })
    }))
    return { calls, patches, stripeCalls: () => calls.filter(call => call.url.startsWith('https://api.stripe.com/')) }
  }
  const sign = async (payload: string) => {
    const timestamp = Math.floor(Date.now() / 1000)
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(stripeEnv.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`))
    return `t=${timestamp},v1=${[...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('')}`
  }
  const webhook = async (event: unknown) => {
    const payload = JSON.stringify(event)
    return handleWebhook(new Request('https://tinct.app/api/webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': await sign(payload) } }), stripeEnv)
  }
  const updated = (object: Record<string, unknown>) => ({ type: 'customer.subscription.updated', data: { object: { ...object, metadata: { supabase_user_id: userId } } } })
  const cancel = () => handleCancelSubscription(new Request('https://tinct.app/api/cancel-subscription', { method: 'POST' }), stripeEnv, user)

  it('saves subscription_period_end from the subscription items at checkout', async () => {
    const t = stubFetch(() => basilSub(nextEnd))
    const response = await webhook({ type: 'checkout.session.completed', data: { object: { id: 'cs_test', customer: 'cus_test', subscription: 'sub_test', metadata: { type: 'subscription', supabase_user_id: userId } } } })
    expect(response.status).toBe(200)
    expect(t.patches[0]).toMatchObject({ subscription_status: 'active', subscription_period_end: nextEndIso })
  })

  it('resets messages_used_this_period and saves the new period end on renewal', async () => {
    const t = stubFetch(() => ({}), { subscription_period_end: '2026-12-15T00:00:00.000Z' })
    const response = await webhook(updated(basilSub(nextEnd)))
    expect(response.status).toBe(200)
    expect(t.patches).toHaveLength(1)
    expect(t.patches[0]).toMatchObject({ subscription_status: 'active', subscription_period_end: nextEndIso, messages_used_this_period: 0 })
    expect(typeof t.patches[0].period_start).toBe('string')
  })

  it('saves the period end on the first update when none is stored yet, and resets the count', async () => {
    const t = stubFetch(() => ({}), { subscription_period_end: null })
    await webhook(updated(basilSub(nextEnd)))
    expect(t.patches[0]).toMatchObject({ subscription_period_end: nextEndIso, messages_used_this_period: 0 })
  })

  it('does not reset the count when the period has not advanced', async () => {
    const t = stubFetch(() => ({}), { subscription_period_end: nextEndIso })
    await webhook(updated(basilSub(nextEnd)))
    expect(t.patches[0]).toEqual({ subscription_status: 'active', subscription_period_end: nextEndIso })
  })

  it('still reads a legacy top-level current_period_end (older API versions)', async () => {
    const t = stubFetch(() => ({}), { subscription_period_end: '2026-12-15T00:00:00.000Z' })
    await webhook(updated({ id: 'sub_test', status: 'active', current_period_end: nextEnd }))
    expect(t.patches[0]).toMatchObject({ subscription_period_end: nextEndIso, messages_used_this_period: 0 })
  })

  it('cancels with the period end read from the items', async () => {
    const t = stubFetch((_url, method) => method === 'POST' ? { ...basilSub(nextEnd), cancel_at_period_end: true } : { data: [{ id: 'sub_test', status: 'active' }] })
    const response = await cancel()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ canceled: true, access_until: nextEndIso })
    expect(t.patches).toEqual([{ subscription_status: 'canceled', subscription_period_end: nextEndIso }])
  })

  it('cancels without throwing when Stripe gives no period end anywhere, and still updates the profile', async () => {
    const t = stubFetch((_url, method) => method === 'POST' ? { id: 'sub_test', status: 'active', cancel_at_period_end: true, items: { data: [{ id: 'si_test' }] } } : { data: [{ id: 'sub_test', status: 'active' }] })
    const response = await cancel()
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ canceled: true, access_until: null })
    expect(t.patches).toEqual([{ subscription_status: 'canceled' }])
  })

  it('sends Stripe-Version 2025-08-27.basil on every Stripe call', async () => {
    const t = stubFetch((url, method) => {
      if (url.includes('/subscriptions?')) return { data: [basilSub(nextEnd)] }
      if (url.endsWith('/billing_portal/sessions')) return { url: 'https://billing.stripe.com/x' }
      if (url.endsWith('/checkout/sessions')) return { url: 'https://checkout.stripe.com/x' }
      return method === 'POST' ? { ...basilSub(nextEnd), cancel_at_period_end: true } : basilSub(nextEnd)
    })
    const checkoutEnv = { ...stripeEnv, STRIPE_PRICE_PREMIUM: 'price_5' }
    await handleCreateCheckout(new Request('https://tinct.app/api/create-checkout', { method: 'POST', body: JSON.stringify({ type: 'subscription' }), headers: { 'content-type': 'application/json' } }), checkoutEnv, user)
    await handleCreatePortal(new Request('https://tinct.app/api/create-portal', { method: 'POST' }), stripeEnv, user)
    await cancel()
    const info = await (await handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), stripeEnv, user)).json() as { stripe?: { currentPeriodEnd?: string } }
    await webhook({ type: 'checkout.session.completed', data: { object: { id: 'cs_test', customer: 'cus_test', subscription: 'sub_test', metadata: { type: 'subscription', supabase_user_id: userId } } } })

    const stripeCalls = t.stripeCalls()
    expect(stripeCalls.map(call => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      'POST /v1/checkout/sessions',
      'POST /v1/billing_portal/sessions',
      'GET /v1/subscriptions',
      'POST /v1/subscriptions/sub_test',
      'GET /v1/subscriptions',
      'GET /v1/subscriptions/sub_test',
    ])
    for (const call of stripeCalls) {
      expect(call.headers.get('Stripe-Version')).toBe('2025-08-27.basil')
      expect(call.headers.get('Authorization')).toBe(`Basic ${btoa(`${stripeEnv.STRIPE_SECRET_KEY}:`)}`)
    }
    expect(info.stripe?.currentPeriodEnd).toBe(nextEndIso)
  })
})

/** Buying in the free month (Anders, 24 Dec 2026): nothing charged at Checkout, every free day kept. */
describe('billing starts when free Premium ends', () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  const id = '33333333-3333-4333-8333-333333333333'
  const user = async () => ({ id, email: 'synthetic@example.com' })
  const now = new Date('2026-12-24T12:00:00Z')
  const prices = { STRIPE_PRICE_PREMIUM: 'price_m', STRIPE_PRICE_PREMIUM_YEARLY: 'price_y' }
  type Reply = { profile: Record<string, unknown> | null; subs?: unknown[]; at?: Date }
  function stub({ profile, subs = [], at = now }: Reply) {
    vi.useFakeTimers(); vi.setSystemTime(at)
    const sent: URLSearchParams[] = []
    const posts: string[] = []
    const patches: Record<string, unknown>[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === 'https://api.stripe.com/v1/checkout/sessions') { sent.push(new URLSearchParams(String(init?.body))); return Response.json({ url: 'https://checkout.stripe.com/x' }) }
      if (url.startsWith('https://api.stripe.com/v1/subscriptions?')) return Response.json({ data: subs })
      if (url.startsWith('https://api.stripe.com/')) { posts.push(url); return Response.json({ ...(subs[0] as object), cancel_at_period_end: true }) }
      if (init?.method === 'PATCH') { patches.push(JSON.parse(String(init.body))); return Response.json([{ id }]) }
      if (url.includes('user_data?')) return Response.json([])
      if (url.includes('/profiles?')) return profile ? Response.json([{ stripe_customer_id: 'cus_1', ...profile }]) : new Response('down', { status: 500 })
      return Response.json({}, { status: 201 })
    }))
    return { sent, posts, patches }
  }
  const checkout = async (reply: Reply, body: Record<string, unknown> = {}, origin = 'https://tinct.app') => {
    const calls = stub(reply)
    const response = await handleCreateCheckout(new Request('https://tinct.app/api/create-checkout', { method: 'POST', headers: { origin }, body: JSON.stringify({ type: 'subscription', ...body }) }), { ...stripeEnv, ...prices }, user)
    return { response, sent: calls.sent }
  }
  const info = async (reply: Reply) => {
    stub(reply)
    return (await handleSubscriptionInfo(new Request('https://tinct.app/api/subscription-info'), { ...stripeEnv, ...prices }, user)).json() as Promise<Record<string, unknown>>
  }
  const trialEnd = (sent: URLSearchParams[]) => { const value = sent[0]?.get('subscription_data[trial_end]'); return value ? new Date(Number(value) * 1000).toISOString() : null }

  it.each([
    ['extended to 5 January', { created_at: '2026-09-01T10:00:00Z', subscription_status: null }, '2027-01-05T10:00:00.000Z'],
    ['extended, after the October grant', { created_at: '2026-09-01T10:00:00Z', subscription_status: 'canceled', period_start: '2026-10-26T12:00:00Z', subscription_period_end: '2026-11-25T12:00:00Z' }, '2027-01-05T10:00:00.000Z'],
    ['a sign-up month ending later', { created_at: '2026-12-20T10:00:00Z', subscription_status: null }, '2027-01-19T10:00:00.000Z'],
    ['a sign-up with a fraction of a second, never cut', { created_at: '2026-12-20T10:00:00.400Z', subscription_status: null }, '2027-01-19T10:00:01.000Z'],
  ])('%s: the first charge is set for that day, and the card names the same day', async (_state, profile, end) => {
    for (const interval of ['month', 'year']) {
      const { response, sent } = await checkout({ profile }, { interval })
      expect(response.status).toBe(200)
      expect(trialEnd(sent)).toBe(end)
    }
    const shown = await info({ profile })
    expect(shown).toMatchObject({ premium: true, billing_starts_at: end, intervals: ['month', 'year'] })
    expect(shown.first_month_free_until).toBeTruthy()
  })

  it('in the last two days: Stripe\'s 48 hours, and the card shows that later day', async () => {
    const at = new Date('2027-01-04T06:00:00Z')
    const profile = { created_at: '2026-09-01T10:00:00Z', subscription_status: null }
    const { sent } = await checkout({ profile, at })
    expect(trialEnd(sent)).toBe('2027-01-06T06:10:00.000Z')
    expect(await info({ profile, at })).toMatchObject({ first_month_free_until: '2027-01-05T10:00:00.000Z', billing_starts_at: '2027-01-06T06:10:00.000Z' })
  })

  it('after the free time, or an ended plan: charged at Checkout as before', async () => {
    const at = new Date('2027-02-01T12:00:00Z')
    for (const profile of [
      { created_at: '2026-09-01T10:00:00Z', subscription_status: null },
      { created_at: '2026-09-01T10:00:00Z', subscription_status: 'canceled', subscription_period_end: '2027-01-15T00:00:00Z' },
    ]) {
      const { response, sent } = await checkout({ profile, at })
      expect(response.status).toBe(200)
      expect(trialEnd(sent)).toBeNull()
      expect(await info({ profile, at })).toMatchObject({ premium: false, first_month_free_until: null, billing_starts_at: null })
    }
  })

  it.each([
    ['subscribed', { subscription_status: 'active' }],
    ['a payment being retried', { subscription_status: 'past_due' }],
    ['Premium for life', { subscription_status: null, premium_grant: 'launch-2026-11', premium_granted_at: '2026-11-26T10:00:00Z' }],
  ])('%s: refused, never a second subscription', async (_state, profile) => {
    const { response, sent } = await checkout({ profile: { created_at: '2026-09-01T10:00:00Z', ...profile } })
    expect(response.status).toBe(409)
    expect(sent).toHaveLength(0)
  })

  it('refuses rather than charging early when the account cannot be read', async () => {
    const { response, sent } = await checkout({ profile: null })
    expect(response.status).toBe(503)
    expect(sent).toHaveLength(0)
  })

  const scheduled = { id: 'sub_t', status: 'trialing', cancel_at_period_end: false, items: { data: [{ current_period_end: Date.parse('2027-01-04T00:00:00Z') / 1000 }] } }

  it('after buying: Premium, the scheduled day, no free-month label', async () => {
    const profile = { created_at: '2026-09-01T10:00:00Z', subscription_status: 'active', subscription_period_end: '2027-01-04T00:00:00Z' }
    expect(await info({ profile, subs: [scheduled] })).toMatchObject({ premium: true, first_month_free_until: null, billing_starts_at: '2027-01-04T00:00:00.000Z', stripe: { status: 'trialing' } })
  })

  it('a scheduled subscription can be cancelled before its first charge, and Premium stays to the free end', async () => {
    const profile = { created_at: '2026-09-01T10:00:00Z', subscription_status: 'active', subscription_period_end: '2027-01-04T00:00:00Z' }
    const calls = stub({ profile, subs: [scheduled] })
    const response = await handleCancelSubscription(new Request('https://tinct.app/api/cancel-subscription', { method: 'POST' }), stripeEnv, user)
    expect(response.status).toBe(200)
    expect(calls.posts).toEqual(['https://api.stripe.com/v1/subscriptions/sub_t'])
    expect(calls.patches).toEqual([{ subscription_status: 'canceled', subscription_period_end: '2027-01-04T00:00:00.000Z' }])
    // Gone from Stripe: the free time that is left is free Premium again, not a paid plan, to 5 January.
    expect(await info({ profile: { ...profile, subscription_status: 'canceled' } })).toMatchObject({ premium: true, first_month_free_until: '2027-01-05T10:00:00.000Z' })
  })

  it('the webhook stores a waiting first charge as active, so Premium never lapses', async () => {
    const calls = stub({ profile: { subscription_period_end: null } })
    const payload = JSON.stringify({ type: 'customer.subscription.updated', data: { object: { ...scheduled, metadata: { supabase_user_id: id } } } })
    const timestamp = Math.floor(Date.now() / 1000)
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(stripeEnv.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const mac = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`)))].map(b => b.toString(16).padStart(2, '0')).join('')
    const response = await handleWebhook(new Request('https://tinct.app/api/webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${timestamp},v1=${mac}` } }), stripeEnv)
    expect(response.status).toBe(200)
    expect(calls.patches[0]).toMatchObject({ subscription_status: 'active', subscription_period_end: '2027-01-04T00:00:00.000Z' })
  })

  it.each([
    ['/reader?book=emma&view=both', '/reader?book=emma&view=both&card=account'],
    ['/library', '/library?card=account'],
    ['https://evil.example/reader', '/library?card=account'],
    ['//evil.example/reader', '/library?card=account'],
    ['/\\evil.example', '/library?card=account'],
    ['/\t/evil.example/reader', '/reader?card=account'],
    ['/api/webhook', '/library?card=account'],
    [undefined, '/library?card=account'],
  ])('returns to our own page only: %s', async (return_to, expected) => {
    const profile = { created_at: '2026-12-20T10:00:00Z', subscription_status: null }
    const { sent } = await checkout({ profile }, return_to === undefined ? {} : { return_to }, 'https://evil.example')
    expect(sent[0].get('success_url')).toBe(`https://tinct.app${expected}&payment=success`)
    expect(sent[0].get('cancel_url')).toBe(`https://tinct.app${expected}&payment=cancelled`)
  })
})

/** A write that did not land must reach Stripe as a failure, so it delivers the event again (24 Dec 2026). */
describe('webhook: failed profile updates are retried, replays are harmless', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
  const userId = '44444444-4444-4444-8444-444444444444'
  const end = Math.floor(Date.UTC(2027, 0, 15) / 1000)
  const nowSeconds = () => Math.floor(Date.now() / 1000)
  const saved = () => Response.json([{ id: userId }])
  const live = (status: string, extra: Record<string, unknown> = {}) => () => Response.json({ id: 'sub_1', status, items: { data: [{ current_period_end: end }] }, ...extra })
  const run = async (event: Record<string, unknown>, reply: { patch?: () => Response; subscription?: () => Response; paid?: boolean; profileRead?: () => Response } = {}) => {
    const patches: Record<string, unknown>[] = []
    const logs: string[] = []
    vi.spyOn(console, 'error').mockImplementation(line => { logs.push(String(line)) })
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles') && init?.method === 'PATCH') { patches.push(JSON.parse(String(init.body))); return (reply.patch ?? saved)() }
      if (url.includes('/rest/v1/profiles')) return (reply.profileRead ?? (() => Response.json([{ subscription_period_end: null }])))()
      if (url.includes('/rest/v1/payments?')) return Response.json(reply.paid ? [{ stripe_session_id: 'cs_1' }] : [])
      if (url.includes('/v1/subscriptions/')) return (reply.subscription ?? live('active'))()
      return Response.json({}, { status: 201 })
    }))
    const payload = JSON.stringify({ id: 'evt_1', created: nowSeconds(), ...event })
    const timestamp = nowSeconds()
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(stripeEnv.STRIPE_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    const mac = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${payload}`)))].map(b => b.toString(16).padStart(2, '0')).join('')
    const response = await handleWebhook(new Request('https://tinct.app/api/webhook', { method: 'POST', body: payload, headers: { 'stripe-signature': `t=${timestamp},v1=${mac}` } }), stripeEnv)
    return { status: response.status, patches, logs }
  }
  const metadata = { supabase_user_id: userId }
  const EVENTS = {
    checkout: { type: 'checkout.session.completed', data: { object: { id: 'cs_1', customer: 'cus_1', subscription: 'sub_1', metadata: { ...metadata, type: 'subscription' } } } },
    updated: { type: 'customer.subscription.updated', data: { object: { id: 'sub_1', status: 'active', items: { data: [{ current_period_end: end }] }, metadata } } },
    deleted: { type: 'customer.subscription.deleted', data: { object: { id: 'sub_1', metadata } } },
    // The invoice as API 2025-08-27.basil sends it: its own metadata is empty.
    failed: { type: 'invoice.payment_failed', data: { object: { id: 'in_1', metadata: {}, parent: { type: 'subscription_details', subscription_details: { metadata, subscription: 'sub_1' } } } } },
  }
  const overdue = { subscription: live('past_due') }

  it.each(Object.entries(EVENTS))('%s: a refused write answers 500 and logs the cause without personal data', async (_name, event) => {
    const result = await run(event, { ...overdue, patch: () => Response.json({ code: '42501', message: `denied for ${userId} reader@example.com` }, { status: 403 }) })
    expect(result.status).toBe(500)
    expect(JSON.parse(result.logs[0])).toEqual({ message: 'stripe webhook step failed', event: 'evt_1', type: event.type, step: 'profile_update', status: 403, code: '42501' })
    expect(result.logs.join()).not.toMatch(new RegExp(`${userId}|@|cus_1`))
  })

  it.each([['checkout', 500], ['updated', 500], ['failed', 500], ['deleted', 200]] as const)('%s: a write that matched no account answers %i', async (name, status) => {
    const result = await run(EVENTS[name], { ...overdue, patch: () => Response.json([]) })
    expect(result.status).toBe(status)
    expect(JSON.parse(result.logs[0])).toMatchObject({ step: 'profile_update', status: 'no_row' })
  })

  it.each(['checkout', 'updated', 'deleted'] as const)('%s: an unreachable database answers 500', async name => {
    expect((await run(EVENTS[name], { patch: () => { throw new Error('network') } })).status).toBe(500)
  })

  it('writes nothing and asks again when the purchased subscription or the profile cannot be read', async () => {
    const down = () => new Response('{}', { status: 503 })
    expect(await run(EVENTS.checkout, { subscription: down })).toMatchObject({ status: 500, patches: [] })
    expect(await run(EVENTS.failed, { subscription: down })).toMatchObject({ status: 500, patches: [] })
    expect(await run(EVENTS.updated, { profileRead: down })).toMatchObject({ status: 500, patches: [] })
  })

  it('a replayed purchase does not restart the period or its count', async () => {
    const first = await run(EVENTS.checkout)
    expect(first.patches[0]).toMatchObject({ subscription_status: 'active', messages_used_this_period: 0 })
    const again = await run(EVENTS.checkout, { paid: true })
    expect(again.status).toBe(200)
    expect(again.patches).toEqual([{ subscription_status: 'active', stripe_customer_id: 'cus_1', subscription_period_end: '2027-01-15T00:00:00.000Z' }])
  })

  it('a late delivery never brings back a plan that has ended since', async () => {
    const created = nowSeconds() - 86400
    const ended = { subscription: live('canceled') }
    expect((await run({ ...EVENTS.checkout, created }, ended)).patches[0]).toMatchObject({ subscription_status: 'canceled', period_start: new Date(created * 1000).toISOString() })
    expect((await run({ ...EVENTS.updated, created }, ended)).patches[0]).toMatchObject({ subscription_status: 'canceled' })
  })

  it('a failed invoice finds the account in its subscription details', async () => {
    expect(await run(EVENTS.failed, overdue)).toMatchObject({ status: 200, patches: [{ subscription_status: 'past_due' }] })
  })

  it.each(['incomplete', 'active', 'canceled'])('a failed invoice changes nothing while Stripe has the subscription as %s', async status => {
    expect(await run(EVENTS.failed, { subscription: live(status) })).toMatchObject({ status: 200, patches: [] })
  })
})
