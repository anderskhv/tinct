/**
 * The sign-up sheet's reading-email consent (Anders, 2 Dec 2026): one unticked line above
 * "Continue with Google", so it reads as part of both ways in.
 *
 * Recorded as before the one-step sheet (sign-up v2, 14 Oct 2026, labSignIn.ts and
 * social/signUpSteps.ts until #692/#897), and only for a NEW account:
 *  - Email code: the choice rides in the new auth user's metadata (`email_opt_in`,
 *    `email_opt_in_at`, `email_consent_version`) via signInWithOtp's `data`, which Supabase
 *    applies only when it creates the user. The `on_auth_user_created_consent` trigger
 *    (supabase/migrations/20261002_privacy_consent.sql) copies it onto the profile.
 *  - Google (and the email code too): the choice is kept in sessionStorage across the round
 *    trip, and once the new account exists it is saved with POST /api/profile
 *    `{ consent: { optIn, version } }`, which sets profiles.email_opt_in, email_opt_in_at and
 *    email_consent_version (worker/routes/profiles.ts).
 * A returning reader who ticks it at sign-in changes nothing (as before: consent was asked only
 * when creating an account); Settings' "Reading emails" switch is their way in.
 */
import { EMAIL_CONSENT_VERSION } from '../social/profileRules'
import { saveProfile } from '../social/socialClient'

/**
 * The line on the sheet (Anders, 2 Dec 2026): EMAIL_CONSENT_TEXT's meaning, reading progress and ideas for
 * what to read next, short enough for one line at 390 px on the dark and e-ink sheets (285 px of 296).
 */
export const SIGNUP_CONSENT_TEXT = 'Email me about my reading and next books'
/** Stored with the consent: the same version as the Settings line, whose meaning this line shares. */
export const SIGNUP_CONSENT_VERSION = EMAIL_CONSENT_VERSION
/** Same key as the earlier sign-up steps used. */
export const SIGNUP_CONSENT_KEY = 'tinct:signup-consent'

export interface SignupConsent { optIn: boolean; version: string }

/** Keep the box's state for the account about to be made (survives the Google round trip). */
export function rememberSignupConsent(optIn: boolean, storage: Pick<Storage, 'setItem'> | null = safeSession()): void {
  try {
    storage?.setItem(SIGNUP_CONSENT_KEY, JSON.stringify({ optIn, version: SIGNUP_CONSENT_VERSION }))
  } catch { /* private mode: Settings has the same switch */ }
}

/** Read and forget the kept choice (once per sign-in). */
export function takeSignupConsent(storage: Pick<Storage, 'getItem' | 'removeItem'> | null = safeSession()): SignupConsent | null {
  try {
    const value = JSON.parse(storage?.getItem(SIGNUP_CONSENT_KEY) || 'null')
    storage?.removeItem(SIGNUP_CONSENT_KEY)
    return value && typeof value.optIn === 'boolean' && typeof value.version === 'string' ? { optIn: value.optIn, version: value.version } : null
  } catch {
    return null
  }
}

/** The new auth user's metadata for an email-code sign-up; nothing when the box is not ticked. */
export function signupConsentMetadata(optIn: boolean, now: Date = new Date()): Record<string, unknown> | undefined {
  return optIn ? { email_opt_in: true, email_opt_in_at: now.toISOString(), email_consent_version: SIGNUP_CONSENT_VERSION } : undefined
}

/**
 * Save a ticked consent for a new account. Bounded, so the reader is never held on the sheet:
 * the email path is already on the profile through the sign-up trigger.
 */
export async function recordSignupConsent(token: string, consent: SignupConsent | null, save: typeof saveProfile = saveProfile, waitMs = 5_000): Promise<boolean> {
  if (!consent?.optIn) return false
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), waitMs) })
  try {
    return await Promise.race([save(token, { consent }).then(result => result.ok), timeout])
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

function safeSession(): Storage | null {
  try { return typeof sessionStorage === 'undefined' ? null : sessionStorage } catch { return null }
}
