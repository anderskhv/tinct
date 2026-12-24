/**
 * Coming back from Stripe Checkout (Anders, 24 Dec 2026): the reader returns to
 * the page they left, with the card they bought from open over it and one
 * quiet line. The Worker builds the return addresses; the page reads the
 * outcome once and removes it from the address.
 *
 * Pure apart from consumePaymentReturn; shared by the Worker and the page.
 */
import { CARD_PARAM, cardUrl, type CardName } from './cardRoutes'

export const PAYMENT_PARAM = 'payment'
export type PaymentReturn = 'success' | 'cancelled'

/**
 * The two return addresses. `returnTo` comes from the client, so it is only
 * ever a place on our own site: cardUrl keeps a library or reader path and its
 * query, and answers /library for anything else (another origin, `//host`, a
 * backslash, any other page).
 */
export function checkoutReturnUrls(origin: string, card: CardName, returnTo?: string | null): Record<PaymentReturn, string> {
  const at = (outcome: PaymentReturn) => {
    const url = new URL(cardUrl(card, returnTo ?? null), origin)
    url.searchParams.set(PAYMENT_PARAM, outcome)
    return url.toString()
  }
  return { success: at('success'), cancelled: at('cancelled') }
}

/** The page a purchase starts from, as the checkout request names it. */
export function checkoutReturnTo(): string {
  try {
    const url = new URL(location.href)
    url.searchParams.delete(PAYMENT_PARAM)
    url.searchParams.delete(CARD_PARAM)
    return `${url.pathname}${url.search}`
  } catch {
    return '/library'
  }
}

/** The outcome in the page's address, removed from it without a reload, so a refresh or a shared link never repeats it. */
export function consumePaymentReturn(): PaymentReturn | null {
  try {
    const url = new URL(location.href)
    const outcome = url.searchParams.get(PAYMENT_PARAM)
    if (outcome === null) return null
    url.searchParams.delete(PAYMENT_PARAM)
    history.replaceState(history.state, '', `${url.pathname}${url.search}${url.hash}`)
    return outcome === 'success' || outcome === 'cancelled' ? outcome : null
  } catch {
    return null
  }
}
