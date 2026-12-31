import fs from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from './worker'
import { handleScheduled, legacyTrialRecipient, LIFECYCLE_TEST_GATE, sendEmail } from './worker/routes/emails'
import { handleEmailLink, isEmailLinkRequest } from './worker/routes/emailLinks'
import { handleAdminAnnounceEmail } from './worker/routes/adminAnnounce'
import { confirmUrl, signLink, unsubscribeHeaders, unsubscribeUrl } from './worker/lifecycle/links'
import { announceSwitchesOn, runAnnouncementCron, runLifecycleCron } from './worker/lifecycle/runtime'

const SECRET = 'link-secret'
const UID = '55555555-5555-4555-8555-555555555555'
const BASE = { SUPABASE_URL: 'https://db.example', SUPABASE_SERVICE_ROLE_KEY: 'service', BREVO_API_KEY: 'brevo' }
const ctx = { waitUntil: () => undefined } as unknown as ExecutionContext
/**
 * A token with one character of its signature changed. A middle one: the 32-byte signature's last base64url character
 * carries four bits of it and two padding bits, so 'A' (000000) changed to 'B' (000001) decodes to the same bytes and the
 * token stays valid (31 Dec 2026: the stay-free test failed one run in sixteen, whenever its timed token ended in 'A').
 */
function tamperSignature(token: string): string {
  const at = token.lastIndexOf('.') + 1 + 20
  return token.slice(0, at) + (token[at] === 'A' ? 'B' : 'A') + token.slice(at + 1)
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('one-click unsubscribe', () => {
  it('builds Gmail/Yahoo header values from the signed link', async () => {
    const url = await unsubscribeUrl(SECRET, UID)
    expect(url).toMatch(/^https:\/\/tinct\.app\/unsubscribe\?t=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
    expect(unsubscribeHeaders(url)).toEqual({
      'List-Unsubscribe': `<${url}>, <mailto:contact@tinct.app?subject=unsubscribe>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    })
  })

  it('POST (the one click) switches reading emails off at once and records the opt-out', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => { calls.push({ url: String(url), init }); return json([{ id: UID }]) }))
    const url = await unsubscribeUrl(SECRET, UID)
    const response = await handleEmailLink(new Request(url, { method: 'POST', body: 'List-Unsubscribe=One-Click', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), { ...BASE, EMAIL_LINK_SECRET: SECRET })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('You’re unsubscribed')
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe(`https://db.example/rest/v1/profiles?id=eq.${UID}`)
    expect(calls[0].init?.method).toBe('PATCH')
    const body = JSON.parse(String(calls[0].init?.body))
    expect(body.email_opt_in).toBe(false)
    expect(Date.parse(body.email_opt_out_at)).toBeGreaterThan(0)
  })

  it('GET answers with a page that posts itself (one click for people, nothing for link scanners)', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const url = await unsubscribeUrl(SECRET, UID)
    const response = await handleEmailLink(new Request(url), { ...BASE, EMAIL_LINK_SECRET: SECRET })
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get('X-Robots-Tag')).toContain('noindex')
    expect(html).toContain('<form method="post"')
    expect(html).toContain("document.getElementById('stop').submit()")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a tampered or foreign-purpose token and writes nothing', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const url = new URL(await unsubscribeUrl(SECRET, UID))
    const tampered = tamperSignature(url.searchParams.get('t')!)
    for (const token of [tampered, await signLink('other-secret', { p: 'u', u: UID }), await signLink(SECRET, { p: 'c', u: UID, e: 'x', x: Date.now() + 1e6 })]) {
      const response = await handleEmailLink(new Request(`https://tinct.app/unsubscribe?t=${token}`, { method: 'POST' }), { ...BASE, EMAIL_LINK_SECRET: SECRET })
      expect(response.status).toBe(400)
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('is not handled at all without the link secret (behaviour as before)', () => {
    expect(isEmailLinkRequest(new URL('https://tinct.app/unsubscribe?t=x'), {})).toBe(false)
    expect(isEmailLinkRequest(new URL('https://tinct.app/unsubscribe'), { EMAIL_LINK_SECRET: SECRET })).toBe(false)
    expect(isEmailLinkRequest(new URL('https://tinct.app/unsubscribe?t=x'), { EMAIL_LINK_SECRET: SECRET })).toBe(true)
  })
})

describe('one-click confirm', () => {
  it('sets email_confirmed_at for the address the link was sent to, once', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), init })
      if (!init?.method) return json([{ id: UID, email: 'tinct4@fastmail.com', email_confirmed_at: null }])
      return json([{ id: UID }])
    }))
    const response = await handleEmailLink(new Request(await confirmUrl(SECRET, UID, 'Tinct4@fastmail.com'), { method: 'POST' }), { ...BASE, EMAIL_LINK_SECRET: SECRET })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('Your email is confirmed')
    expect(calls[1].url).toBe(`https://db.example/rest/v1/profiles?id=eq.${UID}&email_confirmed_at=is.null`)
    expect(Object.keys(JSON.parse(String(calls[1].init?.body)))).toEqual(['email_confirmed_at'])
  })

  it('GET answers with a page that posts itself, so link scanners confirm nobody', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const response = await handleEmailLink(new Request(await confirmUrl(SECRET, UID, 'tinct4@fastmail.com')), { ...BASE, EMAIL_LINK_SECRET: SECRET })
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(html).toContain('<form method="post" action="/confirm?t=')
    expect(html).toContain("document.getElementById('confirm').submit()")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses a link for an address the account no longer has, or an expired one', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json([{ id: UID, email: 'new@fastmail.com', email_confirmed_at: null }])))
    const changed = await handleEmailLink(new Request(await confirmUrl(SECRET, UID, 'tinct4@fastmail.com'), { method: 'POST' }), { ...BASE, EMAIL_LINK_SECRET: SECRET })
    expect(changed.status).toBe(400)
    const expired = await handleEmailLink(new Request(await confirmUrl(SECRET, UID, 'new@fastmail.com', Date.now() - 31 * 86_400_000), { method: 'POST' }), { ...BASE, EMAIL_LINK_SECRET: SECRET })
    expect(expired.status).toBe(400)
  })
})

describe('Brevo payload', () => {
  it('carries the text part and the unsubscribe headers when given, and nothing new otherwise', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)
    await sendEmail(BASE, 'tinct1@fastmail.com', 'S', '<p>h</p>', { senderName: 'Anders at Tinct', text: 'h', headers: { 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })
    await sendEmail(BASE, 'tinct1@fastmail.com', 'S', '<p>h</p>')
    const [withParts, plain] = fetchMock.mock.calls.map(call => JSON.parse(String((call as unknown as [string, RequestInit])[1].body)))
    expect(withParts).toMatchObject({ sender: { name: 'Anders at Tinct', email: 'contact@tinct.app' }, textContent: 'h', headers: { 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } })
    expect(plain).toEqual({ sender: { name: 'Tinct', email: 'contact@tinct.app' }, to: [{ email: 'tinct1@fastmail.com' }], subject: 'S', htmlContent: '<p>h</p>' })
  })
})

describe('LIFECYCLE_EMAILS switch', () => {
  it('off: the cron does nothing new, and the 09:00 job still sends the legacy emails', async () => {
    const fetchMock = vi.fn(async () => json([]))
    vi.stubGlobal('fetch', fetchMock)
    await runLifecycleCron({ ...BASE, LIFECYCLE_EMAILS: '0' }, Date.now())
    await runLifecycleCron({ ...BASE }, Date.now())
    expect(fetchMock).not.toHaveBeenCalled()
    await handleScheduled({ ...BASE })
    expect(fetchMock.mock.calls.some(call => String((call as unknown[])[0]).includes('/rest/v1/profiles?'))).toBe(true)
  })

  it('on: the 09:00 job leaves the legacy trial-day emails to the engine but keeps the anomaly alert', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => { urls.push(String(url)); return json([]) }))
    await handleScheduled({ ...BASE, LIFECYCLE_EMAILS: '1' })
    expect(urls.some(url => url.includes('/rest/v1/profiles?'))).toBe(false)
    expect(urls.some(url => url.includes('/rpc/issue_anomalies'))).toBe(true)
  })

  it('on: the sweep reads only the test aliases\' profiles and sends through the gate', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(String(url))
      if (String(url).includes('/rest/v1/profiles?')) return json([{ id: UID, email: 'stranger@example.com', created_at: new Date().toISOString() }])
      return json([])
    }))
    await runLifecycleCron({ ...BASE, LIFECYCLE_EMAILS: '1', EMAIL_LINK_SECRET: SECRET }, Date.parse('2026-10-14T08:02:00Z'))
    const profileQueries = urls.filter(url => url.includes('/rest/v1/profiles?'))
    expect(profileQueries).toHaveLength(2) // welcome + hourly sweep
    for (const url of profileQueries) expect(decodeURIComponent(url)).toContain('or=(email.ilike.tinct*@fastmail.com,email.eq.ahvelplund@fastmail.com)')
    expect(urls.some(url => url.includes('brevo'))).toBe(false)
    expect(urls.some(url => url.includes('email_log'))).toBe(false)
  })

  it('the announcement route is absent while off and admin-only while on', async () => {
    const off = await worker.fetch(new Request('https://tinct.app/api/admin/announce-email', { method: 'POST', body: '{}' }), { ASSETS: { fetch: async () => new Response('nf', { status: 404 }) } } as never, ctx)
    expect(off.status).not.toBe(403)
    const notAdmin = await handleAdminAnnounceEmail(new Request('https://tinct.app/api/admin/announce-email', { method: 'POST', body: JSON.stringify({ campaign: 'add-any-book' }) }), { ...BASE, LIFECYCLE_EMAILS: '1' }, async () => false)
    expect(notAdmin.status).toBe(403)
    vi.stubGlobal('fetch', vi.fn(async () => json([{ id: UID, email: 'tinct2@fastmail.com', created_at: new Date().toISOString() }])))
    const bad = await handleAdminAnnounceEmail(new Request('https://tinct.app/api/admin/announce-email', { method: 'POST', body: JSON.stringify({ campaign: 'x', omitFeatures: ['nope'] }) }), { ...BASE, LIFECYCLE_EMAILS: '1' }, async () => true)
    expect(bad.status).toBe(400)
    const undated = await handleAdminAnnounceEmail(new Request('https://tinct.app/api/admin/announce-email', { method: 'POST', body: JSON.stringify({ campaign: 'add-any-book' }) }), { ...BASE, LIFECYCLE_EMAILS: '1' }, async () => true)
    expect(undated.status).toBe(400)
    const dry = await handleAdminAnnounceEmail(new Request('https://tinct.app/api/admin/announce-email', { method: 'POST', body: JSON.stringify({ campaign: 'add-any-book', omitFeatures: ['search'], dryRun: true }) }), { ...BASE, LIFECYCLE_EMAILS: '1' }, async () => true)
    const preview = await dry.json() as { recipients: number; html: string; text: string }
    expect(preview.recipients).toBe(1)
    expect(preview.html).not.toContain('Better search')
    expect(preview.text).not.toMatch(/\{\{/)
  })

  it('without the secret, /unsubscribe falls through to the site exactly as before', async () => {
    const seen: string[] = []
    const response = await worker.fetch(new Request('https://tinct.app/unsubscribe?t=abc'), { ASSETS: { fetch: async (request: Request) => { seen.push(new URL(request.url).pathname); return new Response('asset', { status: 404 }) } } } as never, ctx)
    expect(response.headers.get('X-Robots-Tag') ?? '').not.toContain('nofollow')
    expect(seen.length).toBeGreaterThan(0)
  })
})

describe('announcement switches (new-design-2026-12)', () => {
  const NOW_DEC = Date.parse('2026-12-30T14:00:00Z')
  const OWNER = '11111111-1111-4111-8111-111111111111'
  const READER = '22222222-2222-4222-8222-222222222222'
  const ownerRow = { id: OWNER, email: 'owner@inbox.dk', created_at: '2026-09-01T00:00:00Z' }
  const readerRow = { id: READER, email: 'reader@inbox.dk', created_at: '2026-10-01T00:00:00Z' }
  const ENV = { ...BASE, EMAIL_LINK_SECRET: SECRET }

  /** A fake Supabase + Brevo: site_admins, profiles, an email_log that remembers, and an outbox. */
  function fakeBackend(admins: string[], profiles: Array<Record<string, unknown>>) {
    const outbox: Array<Record<string, unknown>> = []
    const log: Array<Record<string, unknown>> = []
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      const url = String(input)
      urls.push(url)
      if (url.startsWith('https://api.brevo.com/')) { outbox.push(JSON.parse(String(init?.body))); return json({ messageId: 'x' }, 201) }
      if (url.includes('/rest/v1/site_admins')) return json(admins.map(user_id => ({ user_id })))
      if (url.includes('/rest/v1/profiles?id=eq.')) return json(profiles.filter(p => url.includes(`id=eq.${p.id}`)))
      if (url.includes('/rest/v1/profiles?')) return json(profiles)
      if (url.includes('/rest/v1/email_log?user_id=eq.')) return json(log.filter(row => url.includes(`user_id=eq.${row.user_id}`)))
      if (url.includes('/rest/v1/email_log?dedupe_key=eq.')) return json(log.filter(row => url.includes(`dedupe_key=eq.${encodeURIComponent(String(row.dedupe_key))}`)).map(row => ({ user_id: row.user_id })))
      if (url.includes('/rest/v1/email_log?on_conflict')) {
        const row = JSON.parse(String(init?.body))
        if (log.some(entry => entry.user_id === row.user_id && entry.dedupe_key === row.dedupe_key)) return json([])
        log.push({ ...row, sent_at: new Date(NOW_DEC).toISOString() })
        return json([row])
      }
      return json([])
    }))
    return { outbox, log, urls }
  }

  it('are off by default: nothing is read or sent', async () => {
    const { urls } = fakeBackend([OWNER], [ownerRow, readerRow])
    expect(announceSwitchesOn({})).toBe(false)
    await runAnnouncementCron(ENV, () => NOW_DEC)
    expect(urls).toEqual([])
  })

  it('owner test: one email, to the single site admin only, through Brevo with the unsubscribe link, Reply-To and headers; once', async () => {
    const { outbox, urls } = fakeBackend([OWNER], [ownerRow, readerRow])
    const env = { ...ENV, LIFECYCLE_OWNER_TEST: 'new-design-2026-12' }
    await runAnnouncementCron(env, () => NOW_DEC)
    await runAnnouncementCron(env, () => NOW_DEC)
    expect(outbox).toHaveLength(1)
    const sent = outbox[0] as { to: Array<{ email: string }>; sender: { name: string; email: string }; replyTo: { email: string }; subject: string; htmlContent: string; textContent: string; headers: Record<string, string> }
    expect(sent.to).toEqual([{ email: 'owner@inbox.dk' }])
    expect(sent.sender).toEqual({ name: 'Anders Hvelplund', email: 'contact@tinct.app' })
    expect(sent.replyTo).toEqual({ email: 'owner@inbox.dk' })
    expect(sent.subject).toBe('Tinct has a brand new design')
    expect(sent.htmlContent).toContain('https://tinct.app/email/new-design-2026-12.jpg')
    expect(sent.textContent).toMatch(/I won’t send any more: https:\/\/tinct\.app\/unsubscribe\?t=/)
    expect(sent.headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click')
    // The owner test never reads every profile.
    expect(urls.some(url => url.includes('/rest/v1/profiles?select='))).toBe(false)
  })

  it('owner test: with no or several site admins nothing is sent (it can never fan out)', async () => {
    for (const admins of [[], [OWNER, READER]]) {
      const { outbox } = fakeBackend(admins, [ownerRow, readerRow])
      await runAnnouncementCron({ ...ENV, LIFECYCLE_OWNER_TEST: 'new-design-2026-12' }, () => NOW_DEC)
      expect(outbox).toEqual([])
    }
  })

  it('real send: nothing unless the template is also allowlisted; then every account once, the owner\'s test counting as theirs', async () => {
    let backend = fakeBackend([OWNER], [ownerRow, readerRow])
    await runAnnouncementCron({ ...ENV, LIFECYCLE_ANNOUNCE: 'new-design-2026-12' }, () => NOW_DEC)
    expect(backend.outbox).toEqual([])
    expect(backend.urls.some(url => url.includes('/rest/v1/profiles?select='))).toBe(false)

    backend = fakeBackend([OWNER], [ownerRow, readerRow, { id: '33333333-3333-4333-8333-333333333333', email: 'gone@inbox.dk', created_at: '2026-10-02T00:00:00Z', email_opt_out_at: '2026-11-01T00:00:00Z' }])
    const env = { ...ENV, LIFECYCLE_OWNER_TEST: 'new-design-2026-12' }
    await runAnnouncementCron(env, () => NOW_DEC)
    expect(backend.outbox).toHaveLength(1)
    await runAnnouncementCron({ ...env, LIFECYCLE_ANNOUNCE: 'new-design-2026-12', LIFECYCLE_ALLOWED_TEMPLATES: 'new-design-2026-12,trial-ending' }, () => NOW_DEC)
    expect(backend.outbox.map(mail => (mail.to as Array<{ email: string }>)[0].email)).toEqual(['owner@inbox.dk', 'reader@inbox.dk'])
  })

  it('end to end: the emailed unsubscribe link, opened in the Worker, writes nothing on GET; the one click unsubscribes and the next send skips the reader', async () => {
    const backend = fakeBackend([OWNER], [ownerRow, readerRow])
    const env = { ...ENV, LIFECYCLE_OWNER_TEST: 'new-design-2026-12' }
    await runAnnouncementCron(env, () => NOW_DEC)
    const link = /https:\/\/tinct\.app\/unsubscribe\?t=[A-Za-z0-9_.-]+/.exec(String(backend.outbox[0].textContent))![0]
    expect((backend.outbox[0].headers as Record<string, string>)['List-Unsubscribe']).toContain(`<${link}>`)
    const calls = (method: string) => (vi.mocked(fetch).mock.calls as Array<[string, RequestInit?]>).filter(([url, init]) => String(url).includes('/rest/v1/profiles?id=eq.') && (init?.method ?? 'GET') === method)
    const assets = { ASSETS: { fetch: async () => new Response('nf', { status: 404 }) } }
    const get = await worker.fetch(new Request(link), { ...env, ...assets } as never, ctx)
    expect(get.status).toBe(200)
    expect(await get.text()).toContain('<form method="post"')
    expect(calls('PATCH')).toHaveLength(0)
    const post = await worker.fetch(new Request(link, { method: 'POST', body: 'List-Unsubscribe=One-Click', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), { ...env, ...assets } as never, ctx)
    expect(post.status).toBe(200)
    expect(await post.text()).toContain('You’re unsubscribed')
    const [[url, init]] = calls('PATCH')
    expect(url).toContain(`id=eq.${OWNER}`)
    const patch = JSON.parse(String(init!.body))
    expect(patch.email_opt_in).toBe(false)
    // The profile now carries the opt-out: the real send leaves this reader out.
    const { announcementRecipients } = await import('./worker/lifecycle/engine')
    expect(announcementRecipients([{ ...ownerRow, ...patch }]).excluded).toEqual({ unsubscribed: 1 })
  })

  it('the legacy 09:00 trial-day emails never reach a real reader through the allowlist', async () => {
    const { lifecycleTemplateAllowed, LEGACY_TRIAL_TEMPLATE } = await import('./worker/routes/emails')
    expect(lifecycleTemplateAllowed({ LIFECYCLE_ALLOWED_TEMPLATES: 'new-design-2026-12,trial-ending' }, LEGACY_TRIAL_TEMPLATE, 'reader@inbox.dk')).toBe(false)
    expect(lifecycleTemplateAllowed({}, 'welcome', 'reader@inbox.dk')).toBe(false)
    expect(lifecycleTemplateAllowed({}, 'welcome', 'tinct3@fastmail.com')).toBe(true)
  })
})

describe('Stay on Free (/stay-free, from the trial-ending notice)', () => {
  const NOW_JAN = Date.parse('2027-01-02T12:00:00Z')
  const USER = '66666666-6666-4666-8666-666666666666'
  const account = { id: USER, email: 'reader@inbox.dk', created_at: '2026-09-01T10:00:00Z', subscription_status: null }
  const ENV = { ...BASE, EMAIL_LINK_SECRET: SECRET }

  function backend(profile: Record<string, unknown> = account) {
    const writes: Array<{ url: string; body: Record<string, unknown> }> = []
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      const url = String(input)
      if ((init?.method ?? 'GET') !== 'GET') { writes.push({ url, body: JSON.parse(String(init?.body)) }); return new Response(null, { status: 201 }) }
      if (url.includes('/rest/v1/profiles?id=eq.')) return json([profile])
      return json([])
    }))
    return writes
  }

  it('the link is signed, personal and expires', async () => {
    const { stayFreeUrl, verifyLink: verify } = await import('./worker/lifecycle/links')
    const url = new URL(await stayFreeUrl(SECRET, USER, NOW_JAN))
    expect(url.pathname).toBe('/stay-free')
    const token = url.searchParams.get('t')!
    expect(await verify(SECRET, token, 's', NOW_JAN)).toMatchObject({ p: 's', u: USER })
    expect(await verify(SECRET, token, 'u', NOW_JAN)).toBeNull() // not an unsubscribe link
    expect(await verify(SECRET, token, 's', NOW_JAN + 61 * 24 * 3600 * 1000)).toBeNull()
    expect(isEmailLinkRequest(url, ENV)).toBe(true)
  })

  it('opening the link (GET, as a mail scanner does) records nothing and shows one confirm button', async () => {
    const writes = backend()
    const { stayFreeUrl } = await import('./worker/lifecycle/links')
    const link = await stayFreeUrl(SECRET, USER)
    const response = await handleEmailLink(new Request(link), ENV)
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(writes).toEqual([])
    expect(html).toContain('<form method="post"')
    expect(html).toContain('<button type="submit" class="tui-btn tui-btn--primary">Stay on Free</button>')
    expect(html).toContain('Keep Premium')
    expect(html).not.toContain('<script')
    expect(html).toMatch(/You keep Premium until \d+ January/)
    expect(response.headers.get('X-Robots-Tag')).toContain('noindex')
  })

  it('confirming (POST) saves the choice once in the send log and says Premium stays until the end', async () => {
    const writes = backend()
    const { stayFreeUrl } = await import('./worker/lifecycle/links')
    const link = await stayFreeUrl(SECRET, USER)
    const response = await handleEmailLink(new Request(link, { method: 'POST' }), ENV)
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).toContain('You’re staying on Free')
    expect(html).toMatch(/You keep Premium until \d+ January\. After that you continue on Free, and nothing is charged\./)
    expect(writes).toHaveLength(1)
    expect(writes[0].url).toContain('/rest/v1/email_log?on_conflict=user_id,dedupe_key')
    expect(writes[0].body).toMatchObject({ user_id: USER, template: 'stay-free', dedupe_key: 'stay-free:-' })
  })

  it('a tampered or foreign link records nothing; a subscriber is told they have Premium', async () => {
    let writes = backend()
    const { stayFreeUrl } = await import('./worker/lifecycle/links')
    const link = new URL(await stayFreeUrl(SECRET, USER))
    link.searchParams.set('t', tamperSignature(link.searchParams.get('t')!))
    expect((await handleEmailLink(new Request(link, { method: 'POST' }), ENV)).status).toBe(400)
    const unsub = await unsubscribeUrl(SECRET, USER)
    expect((await handleEmailLink(new Request(unsub.replace('/unsubscribe', '/stay-free'), { method: 'POST' }), ENV)).status).toBe(400)
    expect(writes).toEqual([])
    for (const premium of [{ subscription_status: 'active' }, { premium_grant: 'launch-2026-11', premium_granted_at: '2026-11-26T10:00:00Z' }]) {
      writes = backend({ ...account, ...premium })
      const paid = await handleEmailLink(new Request(await stayFreeUrl(SECRET, USER), { method: 'POST' }), ENV)
      expect(await paid.text()).toContain('You have Premium')
      expect(writes).toEqual([])
    }
  })
})

describe('legacy 09:00 trial-day emails', () => {
  it('while gated reach test addresses only; with the gate off never a test account, and a reader only if listed (nobody lists it)', () => {
    const env = { LIFECYCLE_ALLOWED_TEMPLATES: 'new-design-2026-12,trial-ending' }
    const tests = [{ email: 'tinct3@fastmail.com' }, { email: 'qa-x-1@test.tinct.app' }, { email: 'someone@inbox.dk', is_test: true }]
    const reader = { email: 'reader@inbox.dk', is_test: false }
    expect(legacyTrialRecipient(env, tests[0], true)).toBe(true)
    expect(legacyTrialRecipient(env, reader, true)).toBe(false)
    for (const test of tests) expect(legacyTrialRecipient(env, test, false)).toBe(false)
    expect(legacyTrialRecipient(env, reader, false)).toBe(false)
    expect(legacyTrialRecipient({ LIFECYCLE_ALLOWED_TEMPLATES: 'legacy-trial-day' }, reader, false)).toBe(true)
  })
})

describe('owner test of the trial-ending notice', () => {
  it('sends the owner one real trial-ending email with their own values and a working Stay on Free link; once', async () => {
    const OWNER = '11111111-1111-4111-8111-111111111111'
    const at = Date.parse('2026-12-30T15:00:00Z')
    const outbox: Array<Record<string, unknown>> = []
    const log: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      const url = String(input)
      if (url.startsWith('https://api.brevo.com/')) { outbox.push(JSON.parse(String(init?.body))); return json({}, 201) }
      if (url.includes('/rest/v1/site_admins')) return json([{ user_id: OWNER }])
      if (url.includes('/rest/v1/profiles?id=eq.')) return json([{ id: OWNER, email: 'owner@inbox.dk', created_at: '2026-09-01T10:00:00Z', premium_grant: 'launch', premium_granted_at: '2026-11-26T10:00:00Z' }])
      if (url.includes('/rest/v1/email_log?user_id=eq.')) return json(log)
      if (url.includes('/rest/v1/email_log?on_conflict')) { const row = JSON.parse(String(init?.body)); if (log.some(r => r.dedupe_key === row.dedupe_key)) return json([]); log.push(row); return json([row]) }
      return json([])
    }))
    const env = { ...BASE, EMAIL_LINK_SECRET: SECRET, LIFECYCLE_OWNER_TEST: 'trial-ending' }
    await runAnnouncementCron(env, () => at)
    await runAnnouncementCron(env, () => at)
    expect(outbox).toHaveLength(1)
    const mail = outbox[0] as { to: Array<{ email: string }>; subject: string; textContent: string; replyTo: { email: string } }
    expect(mail.to).toEqual([{ email: 'owner@inbox.dk' }])
    expect(mail.replyTo).toEqual({ email: 'owner@inbox.dk' })
    expect(mail.subject).toBe('Your free Premium ends on 5 January')
    expect(mail.textContent).toMatch(/Stay on Free: https:\/\/tinct\.app\/stay-free\?t=/)
    expect(log.map(row => row.dedupe_key)).toEqual(['owner-test:trial-ending'])
  })

  it('with the production switches (wrangler.jsonc), sends exactly one email: trial-ending to the single admin; the logged new-design test and every reader get nothing', async () => {
    const wrangler = fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
    // Production's own vars (top level): env.staging repeats them with no owner test (stagingRehearsal.test.ts).
    const production: Record<string, string> = JSON.parse(wrangler.replace(/^\s*\/\/.*$/gm, '')).vars
    const vars = Object.fromEntries(Object.entries(production).filter(([name]) => name.startsWith('LIFECYCLE_')))
    expect(vars).toMatchObject({ LIFECYCLE_EMAILS: '0', LIFECYCLE_TRIAL_NOTICES: '0', LIFECYCLE_ALLOWED_TEMPLATES: '', LIFECYCLE_ANNOUNCE: '' })
    expect(vars.LIFECYCLE_OWNER_TEST.split(',').map((v: string) => v.trim())).toContain('trial-ending')
    expect(LIFECYCLE_TEST_GATE).toBe(true)
    const OWNER = '11111111-1111-4111-8111-111111111111'
    const at = Date.parse('2026-12-30T17:00:00Z')
    const outbox: Array<{ to: Array<{ email: string }>; subject: string }> = []
    // The owner's new-design test went out earlier, so its key is already logged.
    const log: Array<Record<string, unknown>> = [{ user_id: OWNER, template: 'new-design-2026-12', book_id: null, dedupe_key: 'announce:new-design-2026-12', sent_at: '2026-12-30T12:00:00Z', meta: {} }]
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      const url = String(input)
      urls.push(url)
      if (url.startsWith('https://api.brevo.com/')) { outbox.push(JSON.parse(String(init?.body))); return json({}, 201) }
      if (url.includes('/rest/v1/site_admins')) return json([{ user_id: OWNER }])
      if (url.includes('/rest/v1/profiles?id=eq.')) return json([{ id: OWNER, email: 'owner@inbox.dk', created_at: '2026-09-01T10:00:00Z' }])
      if (url.includes('/rest/v1/email_log?dedupe_key=eq.')) { const key = decodeURIComponent(/dedupe_key=eq\.([^&]+)/.exec(url)![1]); return json(log.filter(r => r.dedupe_key === key).map(r => ({ user_id: r.user_id }))) }
      if (url.includes('/rest/v1/email_log?user_id=eq.')) return json(log)
      if (url.includes('/rest/v1/email_log?on_conflict')) { const row = JSON.parse(String(init?.body)); if (log.some(r => r.dedupe_key === row.dedupe_key)) return json([]); log.push(row); return json([row]) }
      return json([])
    }))
    const env = { ...BASE, ...vars, EMAIL_LINK_SECRET: SECRET }
    for (let run = 0; run < 3; run++) await runAnnouncementCron(env, () => at + run * 10 * 60_000)
    expect(outbox).toHaveLength(1)
    expect(outbox[0].to).toEqual([{ email: 'owner@inbox.dk' }])
    expect(outbox[0].subject).toBe('Your free Premium ends on 5 January')
    // Nobody else's profile is read: only the single admin's row.
    expect(urls.filter(url => url.includes('/rest/v1/profiles')).every(url => url.includes(`profiles?id=eq.${OWNER}`))).toBe(true)
  })
})
