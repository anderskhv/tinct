/**
 * The store switch: one build-time flag for app-store builds of the native apps.
 *
 * Off (the website, and every build that does not set it): nothing here changes anything.
 * On (`VITE_STORE_BUILD=1` at build time): no price, purchase button or web purchase link is shown;
 * where one would be, the reader sees "Not included in your account". The purchase calls themselves
 * refuse before any request (startPremiumCheckout, startTopUpCheckout, startModernCheckout,
 * openBillingPortal), so a surface this file's callers missed still cannot start a purchase.
 *
 * The flag only hides what is sold; Premium a reader already has keeps working everywhere.
 */
// `?.`: a bundle without Vite's import.meta.env (a Worker test, a plain esbuild) reads it as off.
export const STORE_BUILD: boolean = import.meta.env?.VITE_STORE_BUILD === '1'

/** Shown where a price, a purchase button or a purchase link would be. */
export const NOT_INCLUDED_IN_ACCOUNT = 'Not included in your account'

/** Thrown (or answered) by a purchase call in a store build. */
export const NOT_INCLUDED_CODE = 'not_included'

export class PurchaseNotIncludedError extends Error {
  readonly code = NOT_INCLUDED_CODE
  constructor() { super(NOT_INCLUDED_IN_ACCOUNT) }
}

/** Whether this build may show prices and start purchases. `store` is a test seam. */
export function purchasesOffered(store: boolean = STORE_BUILD): boolean {
  return !store
}
