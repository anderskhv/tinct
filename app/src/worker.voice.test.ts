import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleLabVoiceSession, handleVoiceSession, VOICE_NOT_CONFIGURED_ERROR, XAI_CLIENT_SECRETS_URL } from './worker/routes/voice'
import { GROK_CLIENT_SECRET_TTL_SECONDS, GROK_VOICE_MODEL } from './voice/grokConfig'

const userId = '11111111-1111-4111-8111-111111111111'
const env = {
  XAI_API_KEY: 'xai-test-key',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role',
}

function makeExecutionContext() {
  const pending: Promise<unknown>[] = []
  const waitUntil = vi.fn((promise: Promise<unknown>) => {
    pending.push(Promise.resolve(promise))
  })
  return {
    ctx: { waitUntil } as unknown as ExecutionContext,
    pending,
    waitUntil,
  }
}

function voiceRequest(body = '{}') {
  return new Request('https://tinct.app/api/voice-session', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  })
}

describe('voice session route (Grok native speech-to-speech)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-09-18T12:00:00Z'))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('rejects non-POST requests', async () => {
    const { ctx } = makeExecutionContext()
    const response = await handleVoiceSession(
      new Request('https://tinct.app/api/voice-session'),
      env,
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )
    expect(response.status).toBe(405)
  })

  it('fails clearly when XAI_API_KEY is missing, even if the old OpenAI key is present', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { ctx } = makeExecutionContext()
    const response = await handleVoiceSession(
      voiceRequest(),
      { OPENAI_API_KEY: 'openai-key' },
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: VOICE_NOT_CONFIGURED_ERROR })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('requires auth before minting a client secret', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { ctx } = makeExecutionContext()
    const response = await handleVoiceSession(voiceRequest(), env, ctx, async () => null, async () => true)
    expect(response.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('gives a signed-out caller no xAI secret: without the guest ceiling it refuses calmly and never contacts xAI', async () => {
    // Since 16 Oct a guest may try Talk once a day through the relay
    // (worker.voiceGuestTrial.test.ts); the guest route never mints a secret.
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const response = await handleLabVoiceSession(voiceRequest(), { XAI_API_KEY: env.XAI_API_KEY }, async () => true, async () => null)
    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'Free AI for guests is used up for today. Sign in to keep going.', code: 'ai_resting', cause: 'guest_ceiling' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('mints a client secret for a signed-in reader and charges one message', async () => {
    let xaiBody: Record<string, unknown> | null = null
    let xaiAuth = ''
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/rest/v1/profiles')) {
        return Response.json([{
          messages_used_this_period: 0,
          message_balance: 0,
          subscription_status: 'active',
          subscription_period_end: null,
          created_at: '2026-06-01T12:00:00Z',
        }])
      }
      if (url === XAI_CLIENT_SECRETS_URL) {
        xaiBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        xaiAuth = String((init?.headers as Record<string, string>).Authorization)
        return Response.json({ value: 'xai-realtime-secret', expires_at: 1_789_740_000 })
      }
      if (url.includes('/rest/v1/rpc/use_message')) return Response.json({})
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx, pending, waitUntil } = makeExecutionContext()

    const response = await handleVoiceSession(
      voiceRequest(),
      env,
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ value: 'xai-realtime-secret', expires_at: 1_789_740_000, model: GROK_VOICE_MODEL })
    expect(xaiBody).toEqual({ expires_after: { seconds: GROK_CLIENT_SECRET_TTL_SECONDS } })
    expect(xaiAuth).toBe('Bearer xai-test-key')
    await Promise.all(pending) // the message charge plus one ai_usage_events ledger row
    expect(fetchMock.mock.calls.some(call => String(call[0]).includes('/rest/v1/rpc/use_message'))).toBe(true)
  })

  it('never forwards client-supplied provider parameters', async () => {
    let xaiBody: Record<string, unknown> | null = null
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) === XAI_CLIENT_SECRETS_URL) {
        xaiBody = JSON.parse(String(init?.body)) as Record<string, unknown>
        return Response.json({ value: 'xai-realtime-secret', expires_at: 1 })
      }
      return Response.json({ error: 'unexpected fetch' }, { status: 500 })
    }))
    const { ctx } = makeExecutionContext()
    const response = await handleVoiceSession(
      voiceRequest(JSON.stringify({ model: 'grok-4', voiceTrial: 'full', session: { instructions: 'x' }, expires_after: { seconds: 999999 } })),
      { XAI_API_KEY: env.XAI_API_KEY },
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )
    expect(response.status).toBe(200)
    expect(xaiBody).toEqual({ expires_after: { seconds: GROK_CLIENT_SECRET_TTL_SECONDS } })
  })

  it('opens voice for signed-in readers whose legacy message allowance is spent', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/rest/v1/profiles')) {
        return Response.json([{
          messages_used_this_period: 100,
          message_balance: 0,
          subscription_status: 'canceled',
          subscription_period_end: '2026-01-01T00:00:00Z',
          created_at: '2025-01-01T12:00:00Z',
        }])
      }
      if (String(input) === XAI_CLIENT_SECRETS_URL) return Response.json({ value: 'client-secret', expires_at: 1 })
      return Response.json({})
    })
    vi.stubGlobal('fetch', fetchMock)
    const { ctx } = makeExecutionContext()
    const response = await handleVoiceSession(
      voiceRequest(),
      env,
      ctx,
      async () => ({ id: userId, email: 'reader@example.com' }),
      async () => true,
    )
    // AI_ALLOWANCE_ENFORCED is off while the credit model is designed.
    expect(response.status).toBe(200)
    expect(fetchMock.mock.calls.some(call => String(call[0]) === XAI_CLIENT_SECRETS_URL)).toBe(true)
  })

  it('rate limits signed-in readers per minute', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const { ctx } = makeExecutionContext()
    const response = await handleVoiceSession(voiceRequest(), { XAI_API_KEY: env.XAI_API_KEY }, ctx, async () => ({ id: userId, email: 'reader@example.com' }), async () => false)
    expect(response.status).toBe(429)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('answers a provider credit or rate limit with the calm resting state and never the key', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    for (const status of [402, 429]) {
      vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'Insufficient credits' }, { status })))
      const { ctx } = makeExecutionContext()
      const response = await handleVoiceSession(voiceRequest(), { XAI_API_KEY: env.XAI_API_KEY }, ctx, async () => ({ id: userId, email: 'reader@example.com' }), async () => true)
      expect(response.status).toBe(503)
      const body = await response.json() as { error: string; code: string }
      expect(body).toEqual({ error: 'AI is resting — try again later.', code: 'ai_resting', cause: status === 429 ? 'provider_rate_limit' : 'provider_budget' })
      expect(JSON.stringify(body)).not.toContain('xai-test-key')
    }
  })

  it('surfaces other provider failures without leaking the key', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'Bad gateway' }, { status: 502 })))
    const { ctx } = makeExecutionContext()
    const response = await handleVoiceSession(voiceRequest(), { XAI_API_KEY: env.XAI_API_KEY }, ctx, async () => ({ id: userId, email: 'reader@example.com' }), async () => true)
    expect(response.status).toBe(502)
    expect(JSON.stringify(await response.json())).not.toContain('xai-test-key')
  })
})
