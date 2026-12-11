import { afterEach, describe, expect, it, vi } from 'vitest'
import { claimPendingReferral, fetchReferralLink, pendingReferralCode } from './labReferral'

afterEach(() => { vi.unstubAllGlobals() })

describe('invite links in the browser', () => {
  it('reads only a well-formed code from the tinct_ref cookie', () => {
    expect(pendingReferralCode('tinct_auth=1; tinct_ref=ab2cd3ef')).toBe('ab2cd3ef')
    expect(pendingReferralCode('tinct_ref=AB2CD3EF')).toBe('ab2cd3ef')
    expect(pendingReferralCode('tinct_ref=t.co')).toBeNull()
    expect(pendingReferralCode('other=ab2cd3ef')).toBeNull()
    expect(pendingReferralCode('')).toBeNull()
  })

  it('sends nothing without a pending code', async () => {
    const fetchImpl = vi.fn()
    expect(await claimPendingReferral('token', { fetchImpl, cookie: '' })).toBe('none')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('sends the code once with the reader\'s token and attribution', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => Response.json({ outcome: 'rewarded', months: 3 }))
    expect(await claimPendingReferral('token', { fetchImpl, cookie: 'tinct_ref=ab2cd3ef' })).toBe('rewarded')
    const [url, init] = fetchImpl.mock.calls[0]
    expect(url).toBe('/api/referral/claim')
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token')
    expect(JSON.parse(String(init?.body))).toMatchObject({ code: 'ab2cd3ef', attribution: { first_touch: null, last_touch: null } })
  })

  it('never throws, and answers none for a refusal', async () => {
    expect(await claimPendingReferral('token', { fetchImpl: async () => Response.json({ outcome: 'not_new' }), cookie: 'tinct_ref=ab2cd3ef' })).toBe('none')
    expect(await claimPendingReferral('token', { fetchImpl: async () => { throw new Error('offline') }, cookie: 'tinct_ref=ab2cd3ef' })).toBe('failed')
  })

  it('accepts only a tinct.app invite link from the Worker', async () => {
    expect(await fetchReferralLink('t', async () => Response.json({ link: 'https://tinct.app/?ref=ab2cd3ef' }))).toBe('https://tinct.app/?ref=ab2cd3ef')
    expect(await fetchReferralLink('t', async () => Response.json({ link: 'https://evil.example/?ref=ab2cd3ef' }))).toBeNull()
    expect(await fetchReferralLink('t', async () => Response.json({ error: 'Not found' }, { status: 404 }))).toBeNull()
  })
})
