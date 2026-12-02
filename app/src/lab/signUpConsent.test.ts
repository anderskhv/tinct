import { describe, expect, it, vi } from 'vitest'
import { EMAIL_CONSENT_VERSION } from '../social/profileRules'
import { SIGNUP_CONSENT_KEY, SIGNUP_CONSENT_TEXT, SIGNUP_CONSENT_VERSION, recordSignupConsent, rememberSignupConsent, signupConsentMetadata, takeSignupConsent } from './signUpConsent'

function memory() {
  const map = new Map<string, string>()
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) }, removeItem: (k: string) => { map.delete(k) } }
}

describe('sign-up email consent', () => {
  it('Anders\'s line, under the version used before (2 Dec 2026)', () => {
    expect(SIGNUP_CONSENT_TEXT).toBe('Email me about my reading and next books')
    expect(SIGNUP_CONSENT_VERSION).toBe(EMAIL_CONSENT_VERSION)
    expect(SIGNUP_CONSENT_VERSION).toBe('2026-10-07')
  })

  it('keeps the choice once, under the earlier key', () => {
    const store = memory()
    rememberSignupConsent(true, store)
    expect(JSON.parse(store.getItem(SIGNUP_CONSENT_KEY)!)).toEqual({ optIn: true, version: '2026-10-07' })
    expect(takeSignupConsent(store)).toEqual({ optIn: true, version: '2026-10-07' })
    expect(takeSignupConsent(store)).toBeNull()
    store.setItem(SIGNUP_CONSENT_KEY, '{"optIn":"yes"}')
    expect(takeSignupConsent(store)).toBeNull()
  })

  it('metadata only when ticked', () => {
    expect(signupConsentMetadata(false)).toBeUndefined()
    expect(signupConsentMetadata(true, new Date('2026-12-02T10:00:00Z'))).toEqual({ email_opt_in: true, email_opt_in_at: '2026-12-02T10:00:00.000Z', email_consent_version: '2026-10-07' })
  })

  it('saves only a ticked consent, and never waits past its bound', async () => {
    const save = vi.fn(async () => ({ ok: true as const, profile: {} as never }))
    expect(await recordSignupConsent('t', null, save)).toBe(false)
    expect(await recordSignupConsent('t', { optIn: false, version: '2026-10-07' }, save)).toBe(false)
    expect(save).not.toHaveBeenCalled()
    expect(await recordSignupConsent('t', { optIn: true, version: '2026-10-07' }, save)).toBe(true)
    expect(save).toHaveBeenCalledExactlyOnceWith('t', { consent: { optIn: true, version: '2026-10-07' } })
    const never = vi.fn(() => new Promise<never>(() => {}))
    expect(await recordSignupConsent('t', { optIn: true, version: '2026-10-07' }, never, 10)).toBe(false)
  })
})
