// @vitest-environment jsdom
/**
 * The store switch (src/utils/storeBuild.ts). Off, which is every website build, nothing changes:
 * the purchase calls go out as before and the account cards offer what they offered. On
 * (VITE_STORE_BUILD=1, app-store builds only), no purchase call is made and every place that sold
 * something says "Not included in your account".
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

const okCheckout = () => vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ url: 'https://checkout.stripe.com/c/pay/x' }))

type CardsModules = {
  views: typeof import('../cards/cardViews')
  stack: typeof import('../cards/cardStack')
  copy: typeof import('../cards/cardsCopy')
  store: typeof import('./storeBuild')
}

async function loadCards(): Promise<CardsModules> {
  return {
    views: await import('../cards/cardViews'),
    stack: await import('../cards/cardStack'),
    copy: await import('../cards/cardsCopy'),
    store: await import('./storeBuild'),
  }
}

const session = { token: 'tok', userId: '11111111-1111-4111-8111-111111111111', email: 'reader@example.com', accountName: 'Reader' }
const allowance = (used: number) => ({
  usedFraction: used, monthUsedFraction: used, topUpLeftFraction: null, state: used >= 1 ? 'used_up' : used >= 0.8 ? 'low' : 'ok',
  resetsAt: '2026-11-13T12:00:00.000Z', hasTopUp: false, hasAllowance: true, topUps: ['chat_pack_200', 'top_up_10'],
})

/** One card on a fresh stack; the text and test ids of what it shows. */
function show(m: CardsModules, which: 'you' | 'account', data: Record<string, unknown>) {
  document.body.innerHTML = ''
  let stack: InstanceType<CardsModules['stack']['CardStack']> | null = null
  const env = {
    session, social: true, changed: () => stack?.refreshLive(), reloadFind: () => {}, signOut: async () => {}, resetPassword: async () => '', navigate: vi.fn(),
    data: { profile: null, reading: null, allowance: null, plan: 'premium', intervals: [], rank: null, find: null, findBadge: 0, ...data },
  } as unknown as Parameters<CardsModules['views']['accountCard']>[0]
  stack = new m.stack.CardStack({ dark: false })
  stack.push(which === 'you' ? m.views.youCard(env) : m.views.accountCard(env))
  const top = document.querySelector<HTMLElement>('.tc-card:not(.is-under)')!
  const ids = [...top.querySelectorAll<HTMLElement>('[data-testid]')].map(node => node.dataset.testid)
  const text = top.textContent || ''
  stack.closeAll()
  return { ids, text }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  document.body.innerHTML = ''
})

describe('store switch off (the website)', () => {
  it('is off unless the build sets VITE_STORE_BUILD=1', async () => {
    const store = await import('./storeBuild')
    expect(store.STORE_BUILD).toBe(false)
    expect(store.purchasesOffered()).toBe(true)
    expect(store.purchasesOffered(true)).toBe(false)
  })

  it('sends every purchase call exactly as before', async () => {
    const { startPremiumCheckout } = await import('../lab/labPremiumOffer')
    const { startTopUpCheckout } = await import('../lab/labAiAllowance')
    const { startModernCheckout } = await import('../lab/labModernEditionApi')
    const { openBillingPortal } = await import('../cards/cardsApi')
    const premium = okCheckout(), topUp = okCheckout(), modern = okCheckout(), portal = okCheckout()
    expect(await startPremiumCheckout('tok', 'month', premium)).toBe('https://checkout.stripe.com/c/pay/x')
    expect(premium.mock.calls[0][0]).toBe('/api/create-checkout')
    expect(await startTopUpCheckout('tok', 'chat_pack_200', topUp)).toBe('https://checkout.stripe.com/c/pay/x')
    expect(topUp.mock.calls[0][0]).toBe('/api/create-checkout')
    expect(await startModernCheckout('moby-dick', 1, 'tok', modern)).toBe('https://checkout.stripe.com/c/pay/x')
    expect(modern).toHaveBeenCalledTimes(1)
    expect(await openBillingPortal('tok', portal as unknown as typeof fetch)).toBe('https://checkout.stripe.com/c/pay/x')
    expect(portal.mock.calls[0][0]).toBe('/api/create-portal')
  })

  it('keeps Talk’s pricing answer word for word', async () => {
    const { tinctPricingFact } = await import('../voice/tinctTools')
    expect(tinctPricingFact()).toBe(tinctPricingFact(true, false))
    expect(tinctPricingFact(true, false)).toContain('Premium is $5 per month')
  })

  it('the account cards still offer plans, prices, Manage and top-ups, and never say "Not included"', async () => {
    const m = await loadCards()
    const free = show(m, 'account', { plan: 'free', intervals: ['month', 'year'] })
    expect(free.ids).toEqual(expect.arrayContaining(['account-plan-month', 'account-plan-year']))
    expect(free.text).toContain(m.copy.CARDS_COPY.monthlyPrice)
    const paying = show(m, 'account', { plan: 'premium', billing: true })
    expect(paying.ids).toContain('account-manage')
    const topUp = show(m, 'you', { plan: 'premium', allowance: allowance(0.62) })
    expect(topUp.ids).toContain('you-top-up')
    const getPremium = show(m, 'you', { plan: 'free', intervals: ['month', 'year'], allowance: allowance(0.92) })
    expect(getPremium.ids).toContain('you-get-premium')
    for (const shown of [free, paying, topUp, getPremium]) expect(shown.text).not.toContain(m.store.NOT_INCLUDED_IN_ACCOUNT)
  })
})

describe('store switch on (app-store builds)', () => {
  const storeBuild = () => { vi.stubEnv('VITE_STORE_BUILD', '1'); vi.resetModules() }

  it('starts no purchase and opens no billing page: no request is made', async () => {
    storeBuild()
    expect((await import('./storeBuild')).STORE_BUILD).toBe(true)
    const { startPremiumCheckout } = await import('../lab/labPremiumOffer')
    const { startTopUpCheckout } = await import('../lab/labAiAllowance')
    const { startModernCheckout } = await import('../lab/labModernEditionApi')
    const { openBillingPortal } = await import('../cards/cardsApi')
    const fetchImpl = okCheckout()
    await expect(startPremiumCheckout('tok', 'year', fetchImpl)).rejects.toMatchObject({ code: 'not_included' })
    expect(await startTopUpCheckout('tok', 'top_up_10', fetchImpl)).toBeNull()
    await expect(startModernCheckout('moby-dick', 1, 'tok', fetchImpl)).rejects.toMatchObject({ code: 'not_included' })
    expect(await openBillingPortal('tok', fetchImpl as unknown as typeof fetch)).toBeNull()
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('Talk names no price', async () => {
    storeBuild()
    const { tinctPricingFact } = await import('../voice/tinctTools')
    expect(tinctPricingFact()).not.toMatch(/\$|per month|per year/)
    expect(tinctPricingFact()).toContain('not included')
  })

  it('the account cards show "Not included in your account" where a plan, price, Manage or top-up was', async () => {
    storeBuild()
    const m = await loadCards()
    const NOT = m.store.NOT_INCLUDED_IN_ACCOUNT
    const free = show(m, 'account', { plan: 'free', intervals: ['month', 'year'] })
    expect(free.ids).not.toEqual(expect.arrayContaining(['account-plan-month']))
    expect(free.ids).not.toContain('account-plan-year')
    expect(free.ids).toContain('account-not-included')
    expect(free.text).toContain(NOT)
    expect(free.text).not.toMatch(/\$\d/)
    const paying = show(m, 'account', { plan: 'premium', billing: true })
    expect(paying.ids).not.toContain('account-manage')
    expect(paying.text).toContain(m.copy.CARDS_COPY.premiumAccount)
    const topUp = show(m, 'you', { plan: 'premium', allowance: allowance(0.62) })
    expect(topUp.ids).not.toContain('you-top-up')
    expect(topUp.ids).toContain('you-not-included')
    expect(topUp.text).not.toMatch(/\$\d/)
    const getPremium = show(m, 'you', { plan: 'free', intervals: ['month', 'year'], allowance: allowance(0.92) })
    expect(getPremium.ids).not.toContain('you-get-premium')
    expect(getPremium.text).toContain(NOT)
  })
})
