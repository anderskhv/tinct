/**
 * Invite links in the browser (backlog item A; the Worker side is
 * worker/routes/referrals.ts).
 *
 * The invite link `tinct.app/?ref=CODE` leaves the code in the first-party
 * `tinct_ref` cookie (the Worker sets it and drops `ref` from the address).
 * When a new account is made, the sign-in page sends it once
 * (claimPendingReferral); the Worker and the database decide whether anyone is
 * rewarded, and the cookie is cleared whatever the answer.
 */
import { apiUrl } from '../utils/apiUrl'
import { readAttributionPayload } from '../utils/attribution'

export const REFERRAL_COOKIE = 'tinct_ref'
const CODE = /^[a-hjkmnp-z2-9]{8}$/

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** The code an invite link left on this browser, if any. */
export function pendingReferralCode(cookie: string = typeof document === 'undefined' ? '' : document.cookie): string | null {
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name !== REFERRAL_COOKIE) continue
    const code = rest.join('=').trim().toLowerCase()
    return CODE.test(code) ? code : null
  }
  return null
}

export function clearPendingReferral(): void {
  try { document.cookie = `${REFERRAL_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax; Secure` } catch { /* nothing to clear */ }
}

export type ReferralClaimOutcome = 'rewarded' | 'none' | 'failed'

/**
 * For a new account only (labSignIn.ts completeSignIn). Does nothing without a
 * pending code. Bounded: a slow answer never holds up the sign-in for more than
 * `timeoutMs`. Never throws.
 */
export async function claimPendingReferral(token: string, options: { fetchImpl?: FetchLike; cookie?: string; timeoutMs?: number } = {}): Promise<ReferralClaimOutcome> {
  const code = pendingReferralCode(options.cookie)
  if (!code || !token) return 'none'
  const controller = typeof AbortController === 'undefined' ? null : new AbortController()
  const timer = controller ? setTimeout(() => controller.abort(), options.timeoutMs ?? 4000) : null
  try {
    const response = await (options.fetchImpl ?? fetch)(apiUrl('/api/referral/claim'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, attribution: readAttributionPayload() }),
      ...(controller ? { signal: controller.signal } : {}),
    })
    const data = await response.json().catch(() => ({})) as { outcome?: unknown }
    // Any answer the Worker gave is final for this device; only a lost request keeps the code.
    if (response.status !== 429 && response.status < 500) clearPendingReferral()
    return response.ok && data.outcome === 'rewarded' ? 'rewarded' : response.ok ? 'none' : 'failed'
  } catch {
    return 'failed'
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** The reader's own invite link, or null (off, signed out, or unavailable). Never throws. */
export async function fetchReferralLink(token: string, fetchImpl: FetchLike = fetch): Promise<string | null> {
  try {
    const response = await fetchImpl(apiUrl('/api/referral'), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
    if (!response.ok) return null
    const data = await response.json() as { link?: unknown }
    return typeof data.link === 'string' && /^https:\/\/tinct\.app\/\?ref=[a-hjkmnp-z2-9]{8}$/.test(data.link) ? data.link : null
  } catch {
    return null
  }
}
