import { NARRATION_LEASE_MS, NARRATION_WRITE_LEASE_MS } from './worker/lib/narrationLease'
import { createRateLimiter } from './worker/lib/rateLimit'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { narrationCostUsd } from './worker/lib/aiUsage'
import { handleNarration, narrationConfig, synthesizeWithGoogle, synthesizeWithGrok, type NarrationDeps, type NarrationEnv } from './worker/routes/narration'
import { handleAudioFile } from './worker/routes/audio'
import { DEFAULT_NARRATION_SETTINGS, NARRATION_CACHE_VERSION, chunkNarrationText, narrationBlobKeys, narrationCacheIdentity, narrationMapKey, narrationTextForParagraph, sha256Hex } from './narration/narrationCore'
import { fishTimestampSseFor, syntheticMp3 } from './narration/narrationTestFixtures'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

class FakeR2 {
  store = new Map<string, Uint8Array>()
  async get(key: string) {
    const value = this.store.get(key)
    if (!value) return null
    return {
      key,
      size: value.length,
      body: value,
      json: async () => JSON.parse(decoder.decode(value)),
      arrayBuffer: async () => value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength),
    }
  }
  async head(key: string) {
    const value = this.store.get(key)
    return value ? { key, size: value.length } : null
  }
  async put(key: string, value: Uint8Array | string) {
    this.store.set(key, typeof value === 'string' ? encoder.encode(value) : value)
  }
  async list(options: { prefix: string }) {
    return { objects: Array.from(this.store.keys()).filter(key => key.startsWith(options.prefix)).map(key => ({ key })) }
  }
  async delete(key: string) { this.store.delete(key) }
}

class FakeKV {
  store = new Map<string, string>()
  async get(key: string, type?: string) {
    const value = this.store.get(key)
    if (value == null) return null
    return type === 'json' ? JSON.parse(value) : value
  }
  async put(key: string, value: string) { this.store.set(key, value) }
  async delete(key: string) { this.store.delete(key) }
}

const PARAGRAPHS = [
  'Tell me, O Muse, of that ingenious hero who travelled far and wide\nafter he had sacked the famous town of Troy.',
  'So now all who escaped death in battle or by shipwreck had got safely\nhome except Ulysses.',
  '“But there! It rests with heaven to determine whether he is to return,\nand take his revenge in his own house or no.”',
  // Bible-style verse markers: printed, never spoken.
  '¹ In the beginning God created the heaven and the earth. ² And the earth was without form, and void.',
  // Long enough for three sentence groups at the 300-character ceiling.
  'Now Neptune had gone off to the Ethiopians, who are at the world’s end, and lie in two halves, the one looking West and the other East. '
  + 'He had gone there to accept a hecatomb of sheep and oxen, and was enjoying himself at his festival; but the other gods met in the house of Olympian Jove, and the sire of gods and men spoke first. '
  + 'At that moment he was thinking of Aegisthus, who had been killed by Agamemnon’s son Orestes; so he said to the other gods what follows, and they listened with attention.',
]

interface Harness {
  env: NarrationEnv & { AUDIO_BUCKET: FakeR2; RATE_LIMIT: FakeKV }
  deps: NarrationDeps
  fish: { calls: Array<{ url: string; body: string; model: string | null }>; respond: (call: { url: string; attempt: number }) => Response | Promise<Response> }
  paragraphs: string[]
  clock: { now: number }
  ctx: ExecutionContext & { waited: Promise<unknown>[] }
}

function makeHarness(overrides: Partial<NarrationEnv> = {}, options: { user?: { id: string; email: string } | null; admin?: boolean; rateLimited?: boolean } = {}): Harness {
  const bucket = new FakeR2()
  const kv = new FakeKV()
  const paragraphs = [...PARAGRAPHS]
  const clock = { now: Date.UTC(2026, 8, 18, 12, 0, 0) }
  const fish: Harness['fish'] = {
    calls: [],
    respond: ({ url, body }: { url: string; body?: string; attempt: number }) => {
      const text = body ? (JSON.parse(body) as { text: string }).text : ''
      if (url.endsWith('/v1/tts/stream/with-timestamp')) {
        return new Response(fishTimestampSseFor(text), { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
      }
      return new Response(syntheticMp3(200), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } })
    },
  }
  const attemptsByUrl = new Map<string, number>()
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const attempt = (attemptsByUrl.get(url) || 0) + 1
    attemptsByUrl.set(url, attempt)
    const headers = new Headers(init?.headers)
    fish.calls.push({ url, body: String(init?.body ?? ''), model: headers.get('model') })
    return fish.respond({ url, body: String(init?.body ?? ''), attempt } as never)
  }) as typeof fetch
  const env = {
    NARRATION_PILOT: '1',
    FISH_AUDIO_API_KEY: 'test-key',
    NARRATION_VOICE_A_ID: 'voice-a-id',
    NARRATION_VOICE_A_LABEL: 'Nathan',
    NARRATION_VOICE_B_ID: 'voice-b-id',
    NARRATION_VOICE_B_LABEL: 'Abby',
    NARRATION_ADMIN_TOKEN: 'warm-token-0123456789abcdef',
    NARRATION_FISH_BASE_URL: 'https://fish.test',
    AUDIO_BUCKET: bucket as unknown as R2Bucket & FakeR2,
    RATE_LIMIT: kv as unknown as KVNamespace & FakeKV,
    // A guest's listening trial always has time left here; worker.narrationListenTrial.test.ts covers its limit.
    USAGE_COORDINATOR: { getByName: () => ({ hitUnits: async () => true }) } as unknown as NarrationEnv['USAGE_COORDINATOR'],
    ASSETS: {
      fetch: async (request: Request) => {
        const url = new URL(request.url)
        if (url.pathname === '/data/editions/odyssey-original-en.json' || url.pathname === '/data/editions/odyssey-modern-en.json') {
          return Response.json({ chapters: [{ number: 1, title: 'Book 1', paragraphs }, { number: 2, title: 'Book 2', paragraphs: ['Second.'] }] })
        }
        return new Response('Not found', { status: 404 })
      },
    },
    ...overrides,
  } as Harness['env']
  const ctx = { waited: [] as Promise<unknown>[], waitUntil(promise: Promise<unknown>) { this.waited.push(promise) }, passThroughOnException() {} } as Harness['ctx']
  const deps: NarrationDeps = {
    verifyUser: async () => (options.user === undefined ? { id: 'user-1', email: 'reader@example.com' } : options.user),
    verifySiteAdmin: async () => options.admin === true,
    checkRateLimit: async () => options.rateLimited !== true,
    fetchImpl,
    now: () => clock.now,
    sleep: async (ms: number) => { clock.now += ms },
  }
  return { env, deps, fish, paragraphs, clock, ctx }
}

async function ensure(h: Harness, body: Record<string, unknown>, headers: Record<string, string> = {}, route = 'ensure') {
  const request = new Request(`https://tinct.app/api/narration/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://tinct.app', ...headers },
    body: JSON.stringify({ bookId: 'odyssey', editionKey: 'original-en', chapter: 1, voice: 'a', mode: 'all', ...body }),
  })
  const response = await handleNarration(request, h.env, h.ctx, h.deps)
  await Promise.all(h.ctx.waited)
  return { status: response.status, json: await response.json() as Record<string, unknown> & { paragraphs: Array<Record<string, unknown>> } }
}

async function chapter(h: Harness, query = 'bookId=odyssey&editionKey=original-en&chapter=1&voice=a') {
  const response = await handleNarration(new Request(`https://tinct.app/api/narration/chapter?${query}`), h.env, h.ctx, h.deps)
  return { status: response.status, json: await response.json() as { paragraphs: Array<Record<string, unknown>> } }
}

async function textHashOf(paragraph: string): Promise<string> {
  return sha256Hex(narrationTextForParagraph(paragraph))
}


type Result = Record<string, unknown> & { chunks?: Array<Record<string, unknown>> }

describe('narration config and voices', () => {
  it('reports the pilot as off, unconfigured, or ready without leaking secrets', async () => {
    const off = makeHarness({ NARRATION_PILOT: '0' })
    expect(narrationConfig(off.env)).toMatchObject({ enabled: false, reason: 'pilot_off' })
    const noKey = makeHarness({ FISH_AUDIO_API_KEY: '' })
    expect(narrationConfig(noKey.env)).toMatchObject({ enabled: false, reason: 'missing_api_key' })
    const ready = makeHarness()
    const response = await handleNarration(new Request('https://tinct.app/api/narration/voices'), ready.env, ready.ctx, ready.deps)
    const json = await response.json() as Record<string, unknown>
    expect(json).toMatchObject({ enabled: true, provider: 'fish', model: 's2.1-pro', cacheVersion: 2, chunker: 1 })
    expect(json.voices).toEqual([
      { key: 'a', label: 'Nathan', cacheIdentity: expect.stringMatching(/^[a-f0-9]{64}$/) },
      { key: 'b', label: 'Abby', cacheIdentity: expect.stringMatching(/^[a-f0-9]{64}$/) },
    ])
    const text = JSON.stringify(json)
    expect(text).not.toContain('test-key')
    expect(text).not.toContain('voice-a-id')
    expect(text).not.toContain('warm-token')
  })

  it('resolves production personas to the approved exact Google voices', () => {
    const config = narrationConfig({
      NARRATION_PILOT: '1', NARRATION_PROVIDER: 'google', GOOGLE_TTS_API_KEY: 'secret', AUDIO_BUCKET: {} as R2Bucket,
    })
    expect(config).toMatchObject({ enabled: true, provider: 'google', model: 'google-tts-v1beta1' })
    expect(config.voices).toEqual([
      { key: 'f', id: 'en-US-Wavenet-F', label: 'Female', persona: 'female' },
      { key: 'm', id: 'en-US-Wavenet-J', label: 'Male', persona: 'male' },
    ])
  })
})

describe('Google SSML timing synthesis', () => {
  it('marks every token and returns ordered token segments', async () => {
    const audio = syntheticMp3(200)
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { input: { ssml: string }; voice: { name: string }; enableTimePointing: string[] }
      expect(body.voice.name).toBe('en-US-Wavenet-F')
      expect(body.enableTimePointing).toEqual(['SSML_MARK'])
      expect(body.input.ssml).toContain('<mark name="w0"/>Hello,')
      expect(body.input.ssml).toContain('<mark name="w1"/>world!')
      return Response.json({
        audioContent: Buffer.from(audio).toString('base64'),
        timepoints: [{ markName: 'w0', timeSeconds: 0.1 }, { markName: 'w1', timeSeconds: 0.7 }],
      })
    }) as unknown as typeof fetch
    const result = await synthesizeWithGoogle({
      apiKey: 'not-logged', baseUrl: 'https://google.test', voiceId: 'en-US-Wavenet-F', text: 'Hello, world!',
      fetchImpl, sleep: async () => {}, now: () => 100,
    })
    expect(result.timingsSource).toBe('ssml-mark')
    expect(result.segments.map(segment => segment.text)).toEqual(['Hello,', 'world!'])
    expect(result.segments[1].end).toBeGreaterThan(result.segments[1].start)
  })
})

describe('POST /api/narration/ensure', () => {
  it('returns unavailable, not rate exceeded, when the coordinator fails; never generates', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const h = makeHarness()
    const hit = vi.fn().mockRejectedValue(Object.assign(new Error('private IP and key'), { retryable: true }))
    h.deps.checkRateLimit = createRateLimiter({ USAGE_COORDINATOR: { getByName: () => ({ hit }) } as any }, { throwOnUnavailable: true })
    const response = await ensure(h, { paragraphs: [{ index: 0 }] })
    expect(response.status).toBe(503)
    expect(response.json.reason).toBe('rate_limit_unavailable')
    expect(hit).toHaveBeenCalledTimes(1)
    expect(h.fish.calls).toHaveLength(0)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"retryable":true'))
    expect(JSON.stringify(warn.mock.calls)).not.toContain('private IP and key')
    warn.mockRestore()
  })

  it('requires configuration, a signed-in reader, and the narration scope', async () => {
    const off = makeHarness({ FISH_AUDIO_API_KEY: '' })
    expect((await ensure(off, {})).status).toBe(503)
    const anonymous = makeHarness({}, { user: null })
    expect((await ensure(anonymous, { paragraphs: [{ index: 0 }] })).status).toBe(401)
    const h = makeHarness()
    expect((await ensure(h, { paragraphs: [{ index: 0 }], editionKey: 'modern-da' })).status).toBe(503)
    expect((await ensure(h, { paragraphs: [{ index: 0 }], bookId: 'ulysses' })).status).toBe(404)
    expect((await ensure(h, { paragraphs: [{ index: 0 }], voice: 'z' })).status).toBe(400)
    expect((await ensure(h, { paragraphs: [] })).status).toBe(400)
    expect((await ensure(h, { paragraphs: [{ index: 0 }, { index: 1 }, { index: 2 }, { index: 0 }] })).status).toBe(400)
    const limited = makeHarness({}, { rateLimited: true })
    expect((await ensure(limited, { paragraphs: [{ index: 0 }] })).status).toBe(429)
    expect(h.fish.calls.length).toBe(0)
  })

  it('generates a short paragraph as one chunk, publishes audio + meta + map, then serves from cache', async () => {
    const h = makeHarness()
    const first = await ensure(h, { paragraphs: [{ index: 0, textHash: await textHashOf(PARAGRAPHS[0]) }] })
    expect(first.status).toBe(200)
    const entry = first.json.paragraphs[0] as Result
    expect(entry).toMatchObject({ paragraph: 0, status: 'ready', chunkCount: 1, readyChunks: 1, timingsUsable: true, source: 'generated', timingsSource: 'with-timestamp' })
    const chunk = entry.chunks![0]
    expect(chunk).toMatchObject({ index: 0, ready: true, wordFrom: 0, timingsUsable: true })
    expect(chunk.url).toMatch(/^\/api\/audio-file\?path=narration%2Ffish%2Fblob%2F[0-9a-f]{64}\.mp3$/)
    const words = entry.words as Array<{ text: string; start: number; end: number }>
    expect(words.map(word => word.text)).toEqual(narrationTextForParagraph(PARAGRAPHS[0]).split(' '))
    expect(h.fish.calls.length).toBe(1)
    expect(h.fish.calls[0].model).toBe('s2.1-pro')
    expect(JSON.parse(h.fish.calls[0].body)).toMatchObject({ reference_id: 'voice-a-id', text: narrationTextForParagraph(PARAGRAPHS[0]), format: 'mp3' })

    const mapKey = narrationMapKey('odyssey', 'original-en', 1, 'a', 0)
    const map = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!))
    expect(map).toMatchObject({ version: 2, chunker: 1, chunkCount: 1, complete: true, textHash: entry.textHash })
    expect(h.env.AUDIO_BUCKET.store.has(`narration/fish/blob/${chunk.hash}.mp3`)).toBe(true)
    expect(h.env.AUDIO_BUCKET.store.has(`narration/fish/blob/${chunk.hash}.json`)).toBe(true)

    const second = await ensure(h, { paragraphs: [{ index: 0 }] })
    expect(second.json.paragraphs[0]).toMatchObject({ status: 'ready', readyChunks: 1, duration: entry.duration })
    expect(h.fish.calls.length).toBe(1)

    const audio = await handleAudioFile(new Request(`https://tinct.app${chunk.url}`, { headers: { range: 'bytes=0-99' } }), h.env as never)
    expect(audio.status).toBe(206)
    expect(audio.headers.get('Content-Type')).toBe('audio/mpeg')

    const usage = await h.env.RATE_LIMIT.get('narration:usage:reader-day:2026-09-18', 'json') as Record<string, number>
    expect(usage).toMatchObject({ generated: 1, cacheHits: 1, requests: 2 })
    expect(usage.bytes).toBeGreaterThan(0)
  })

  it("generates one sentence group per call in 'next' mode and reports the growing prefix", async () => {
    const h = makeHarness()
    const chunks = chunkNarrationText(PARAGRAPHS[4])
    expect(chunks.length).toBeGreaterThanOrEqual(3)
    const first = (await ensure(h, { paragraphs: [{ index: 4 }], mode: 'next' })).json.paragraphs[0] as Result
    expect(first).toMatchObject({ status: 'partial', chunkCount: chunks.length, readyChunks: 1, words: null })
    expect(first.chunks![0]).toMatchObject({ ready: true, wordFrom: 0, wordTo: chunks[0].wordTo })
    expect(first.chunks![1]).toMatchObject({ ready: false })
    expect(h.fish.calls.length).toBe(1)
    expect(JSON.parse(h.fish.calls[0].body).text).toBe(chunks[0].text)

    const second = (await ensure(h, { paragraphs: [{ index: 4 }], mode: 'next' })).json.paragraphs[0] as Result
    expect(second).toMatchObject({ readyChunks: 2 })
    expect(h.fish.calls.length).toBe(2)
    expect(JSON.parse(h.fish.calls[1].body).text).toBe(chunks[1].text)

    let last = second
    for (let guard = 0; guard < 8 && last.status !== 'ready'; guard += 1) {
      last = (await ensure(h, { paragraphs: [{ index: 4 }], mode: 'next' })).json.paragraphs[0] as Result
    }
    expect(last).toMatchObject({ status: 'ready', readyChunks: chunks.length, timingsUsable: true })
    const words = last.words as Array<{ text: string; start: number }>
    expect(words.map(word => word.text)).toEqual(narrationTextForParagraph(PARAGRAPHS[4]).split(' '))
    for (let i = 1; i < words.length; i += 1) expect(words[i].start).toBeGreaterThanOrEqual(words[i - 1].start)
    expect(h.fish.calls.length).toBe(chunks.length)
    // 'next' with everything ready generates nothing.
    await ensure(h, { paragraphs: [{ index: 4 }], mode: 'next' })
    expect(h.fish.calls.length).toBe(chunks.length)
  })

  it("'all' mode finishes every missing chunk of every requested paragraph", async () => {
    const h = makeHarness()
    const result = await ensure(h, { paragraphs: [{ index: 4 }, { index: 1 }], mode: 'all' })
    expect(result.json.paragraphs[0]).toMatchObject({ paragraph: 4, status: 'ready' })
    expect(result.json.paragraphs[1]).toMatchObject({ paragraph: 1, status: 'ready' })
    expect(h.fish.calls.length).toBe(chunkNarrationText(PARAGRAPHS[4]).length + 1)
  })

  it('never plays stale narration: a changed paragraph is stale and regenerated', async () => {
    const h = makeHarness()
    const before = (await ensure(h, { paragraphs: [{ index: 1 }] })).json.paragraphs[0] as Result
    expect(before.status).toBe('ready')

    h.paragraphs[1] = 'So now all who escaped death in battle or by shipwreck had got safely home except Odysseus.'
    const listing = await chapter(h)
    expect(listing.json.paragraphs[1]).toMatchObject({ paragraph: 1, status: 'stale' })
    expect(listing.json.paragraphs[0]).toMatchObject({ paragraph: 0, status: 'missing' })

    const after = (await ensure(h, { paragraphs: [{ index: 1 }] })).json.paragraphs[0] as Result
    expect(after).toMatchObject({ status: 'ready', source: 'generated' })
    expect(after.textHash).not.toBe(before.textHash)
    expect(after.chunks![0].hash).not.toBe(before.chunks![0].hash)
    expect(h.fish.calls.length).toBe(2)
    expect((await chapter(h)).json.paragraphs[1]).toMatchObject({ status: 'ready' })
  })

  it('regenerates only an edited chunk and reuses unchanged chunks', async () => {
    const h = makeHarness()
    const initial = await ensure(h, { paragraphs: [{ index: 4 }], mode: 'all' })
    expect(initial.json.paragraphs[0].status).toBe('ready')
    const calls = h.fish.calls.length
    expect(calls).toBeGreaterThanOrEqual(3)
    h.paragraphs[4] = h.paragraphs[4].replace('sheep and oxen', 'goats and oxen')
    const changed = await ensure(h, { paragraphs: [{ index: 4 }], mode: 'all' })
    expect(changed.json.paragraphs[0].status).toBe('ready')
    expect(h.fish.calls.length - calls).toBe(1)
    expect(changed.json.paragraphs[0].probed).toBe(2)
  })

  it('refuses to generate for text the reader does not have (text hash mismatch)', async () => {
    const h = makeHarness()
    const result = await ensure(h, { paragraphs: [{ index: 0, textHash: 'deadbeef' }] })
    expect(result.json.paragraphs[0]).toMatchObject({ status: 'text_mismatch' })
    expect(h.fish.calls.length).toBe(0)
  })

  it('gives a different voice or model its own recordings', async () => {
    const h = makeHarness()
    const a = (await ensure(h, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    const b = (await ensure(h, { paragraphs: [{ index: 0 }], voice: 'b' })).json.paragraphs[0] as Result
    expect(b.status).toBe('ready')
    expect(b.chunks![0].hash).not.toBe(a.chunks![0].hash)
    expect(JSON.parse(h.fish.calls[1].body).reference_id).toBe('voice-b-id')

    const other = makeHarness({ NARRATION_MODEL: 's1' })
    other.env.AUDIO_BUCKET = h.env.AUDIO_BUCKET
    const c = (await ensure(other, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    expect(c).toMatchObject({ status: 'ready', source: 'generated' })
    expect(c.chunks![0].hash).not.toBe(a.chunks![0].hash)
    expect(other.fish.calls[0].model).toBe('s1')
  })

  it('deduplicates concurrent requests: a locked chunk waits for the recording instead of generating', async () => {
    const h = makeHarness()
    const text = narrationTextForParagraph(PARAGRAPHS[0])
    const { narrationCacheIdentity, DEFAULT_NARRATION_SETTINGS } = await import('./narration/narrationCore')
    const identity = await narrationCacheIdentity({ provider: 'fish', model: 's2.1-pro', voiceId: 'voice-a-id', text, settings: DEFAULT_NARRATION_SETTINGS })
    await h.env.RATE_LIMIT.put(`narration:lock:${identity.hash}`, JSON.stringify({ at: h.clock.now }))

    const pending = await ensure(h, { paragraphs: [{ index: 0 }] })
    expect(pending.json.paragraphs[0]).toMatchObject({ status: 'pending', readyChunks: 0, retryAfterMs: 1500 })
    expect(h.fish.calls.length).toBe(0)

    const other = makeHarness()
    other.env.AUDIO_BUCKET = h.env.AUDIO_BUCKET
    other.env.RATE_LIMIT = new FakeKV() as never
    let published = false
    h.deps.sleep = async (ms: number) => {
      h.clock.now += ms
      if (!published) { published = true; await ensure(other, { paragraphs: [{ index: 0 }] }) }
    }
    const waited = await ensure(h, { paragraphs: [{ index: 0 }] })
    expect(waited.json.paragraphs[0]).toMatchObject({ status: 'ready', waited: true })
    expect(h.fish.calls.length).toBe(0)
    expect(other.fish.calls.length).toBe(1)
  })

  it('stops at the spending ceiling without calling the provider', async () => {
    const h = makeHarness({ NARRATION_DAILY_BYTES: '150' })
    await h.env.RATE_LIMIT.put('narration:usage:reader-day:2026-09-18', JSON.stringify({ bytes: 100, requests: 1, generated: 1, failed: 0, cacheHits: 0, providerMs: 0 }))
    const result = await ensure(h, { paragraphs: [{ index: 0 }] })
    expect(result.json.paragraphs[0]).toMatchObject({ status: 'failed', reason: 'budget_exhausted' })
    expect(result.json.paragraphs[0].retryAfterMs).toBeGreaterThan(0)
    expect(h.fish.calls.length).toBe(0)
  })

  it('keeps the readers\' day apart from the warm runs\' day', async () => {
    // A warm run that used its whole day must not stop readers (Anders, 19 Nov 2026).
    const reader = makeHarness({ NARRATION_DAILY_BYTES: '150' })
    await reader.env.RATE_LIMIT.put('narration:usage:warm-day:2026-09-18', JSON.stringify({ bytes: 5000, requests: 9, generated: 9, failed: 0, cacheHits: 0, providerMs: 0 }))
    const read = await ensure(reader, { paragraphs: [{ index: 0 }] })
    expect(read.json.paragraphs[0]).toMatchObject({ status: 'ready' })
    expect(reader.fish.calls.length).toBe(1)
    const readerDay = await reader.env.RATE_LIMIT.get('narration:usage:reader-day:2026-09-18', 'json') as Record<string, number>
    expect(readerDay.bytes).toBeGreaterThan(0)
    expect(await reader.env.RATE_LIMIT.get('narration:usage:month:2026-09', 'json')).toMatchObject({ bytes: readerDay.bytes })
  })

  it('retries overloads a bounded number of times and opens the breaker after repeated failures', async () => {
    const h = makeHarness()
    let overloads = 2
    const respond = h.fish.respond
    h.fish.respond = (call) => {
      if (overloads > 0) { overloads -= 1; return new Response('busy', { status: 503 }) }
      return respond(call)
    }
    const recovered = await ensure(h, { paragraphs: [{ index: 0 }] })
    expect(recovered.json.paragraphs[0]).toMatchObject({ status: 'ready', attempts: 3 })
    expect(h.fish.calls.length).toBe(3)

    const down = makeHarness()
    down.fish.respond = () => new Response('busy', { status: 503 })
    for (let round = 0; round < 3; round += 1) {
      const result = await ensure(down, { paragraphs: [{ index: 1 }] })
      expect(result.json.paragraphs[0]).toMatchObject({ status: 'failed', reason: 'provider_unavailable' })
    }
    expect(down.fish.calls.length).toBe(9)
    const fast = await ensure(down, { paragraphs: [{ index: 1 }] })
    expect(fast.json.paragraphs[0]).toMatchObject({ status: 'failed', reason: 'provider_unavailable' })
    expect(down.fish.calls.length).toBe(9)
    expect(down.env.AUDIO_BUCKET.store.size).toBe(0)
  })

  it('does not retry authentication or payment failures and publishes nothing', async () => {
    const h = makeHarness()
    h.fish.respond = () => new Response('nope', { status: 402 })
    const result = await ensure(h, { paragraphs: [{ index: 0 }, { index: 1 }] })
    expect(result.json.paragraphs[0]).toMatchObject({ status: 'failed', reason: 'provider_payment' })
    expect(result.json.paragraphs.length).toBe(1)
    expect(h.fish.calls.length).toBe(1)
    expect(h.env.AUDIO_BUCKET.store.size).toBe(0)
  })

  it('refuses to publish audio that fails validation, keeping any earlier chunks', async () => {
    const h = makeHarness()
    let calls = 0
    const respond = h.fish.respond
    h.fish.respond = (call) => {
      calls += 1
      if (calls === 2) return new Response(`data: ${JSON.stringify({ audio_base64: Buffer.from(new Uint8Array(2000)).toString('base64'), chunk_seq: 0, chunk_audio_offset_sec: 0, alignment: { audio_duration: 5, segments: [] } })}\n\n`, { status: 200 })
      return respond(call)
    }
    const result = (await ensure(h, { paragraphs: [{ index: 4 }] })).json.paragraphs[0] as Result
    expect(result).toMatchObject({ status: 'partial', readyChunks: 1 })
    expect((result.failure as Record<string, unknown>).reason).toBe('validation_failed')
    expect(String((result.failure as Record<string, unknown>).detail)).toContain('audio_not_mp3')
    const map = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(narrationMapKey('odyssey', 'original-en', 1, 'a', 4))!))
    expect(map.chunks.length).toBe(1)
    expect(map.complete).toBe(false)
  })

  it('rejects plain synthesis when timestamps are unavailable', async () => {
    const h = makeHarness()
    const respond = h.fish.respond
    h.fish.respond = (call) => (call.url.endsWith('/with-timestamp') ? new Response('missing', { status: 404 }) : respond(call))
    const result = (await ensure(h, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    expect(result).toMatchObject({ status: 'failed', reason: 'validation_failed' })
    expect(String(result.detail)).toContain('timings_incomplete')
    expect(h.fish.calls.map(call => call.url)).toEqual(['https://fish.test/v1/tts/stream/with-timestamp', 'https://fish.test/v1/tts'])
  })

  it('rejects provider segments below the word timing threshold', async () => {
    const h = makeHarness()
    h.fish.respond = ({ body }: { body?: string }) => {
      const text = (JSON.parse(body || '{}') as { text: string }).text
      return new Response(fishTimestampSseFor(text, { dropEvery: 4 }), { status: 200 })
    }
    const result = (await ensure(h, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    expect(result).toMatchObject({ status: 'failed', reason: 'validation_failed' })
    expect(String(result.detail)).toContain('timings_incomplete')
  })
})

describe('production Google narration', () => {
  it('cold-generates then shares the warm cache for both approved personas', async () => {
    const h = makeHarness({
      NARRATION_PROVIDER: 'google', GOOGLE_TTS_API_KEY: 'google-secret', NARRATION_GOOGLE_BASE_URL: 'https://google.test',
    })
    h.fish.respond = ({ body }) => {
      const request = JSON.parse(body || '{}') as { input: { ssml: string } }
      const marks = [...request.input.ssml.matchAll(/<mark name="w(\d+)"\/>/g)]
      return Response.json({
        audioContent: Buffer.from(syntheticMp3(240)).toString('base64'),
        timepoints: marks.map((match, index) => ({ markName: `w${match[1]}`, timeSeconds: index * 0.25 })),
      })
    }
    const female = await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
    expect(female.json.paragraphs[0]).toMatchObject({ status: 'ready', timingsUsable: true })
    expect(JSON.parse(h.fish.calls[0].body).voice.name).toBe('en-US-Wavenet-F')
    const coldCalls = h.fish.calls.length
    const warm = await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
    expect(warm.json.paragraphs[0]).toMatchObject({ status: 'ready' })
    expect(h.fish.calls.length).toBe(coldCalls)
    const male = await ensure(h, { voice: 'm', paragraphs: [{ index: 0 }] })
    expect(male.json.paragraphs[0]).toMatchObject({ status: 'ready', timingsUsable: true })
    expect(JSON.parse(h.fish.calls.at(-1)!.body).voice.name).toBe('en-US-Wavenet-J')
  })

  it('exempts Anders from speculative preparation and leaves retained Bella untouched', async () => {
    const h = makeHarness({
      NARRATION_PROVIDER: 'google', GOOGLE_TTS_API_KEY: 'google-secret', NARRATION_GOOGLE_BASE_URL: 'https://google.test',
    }, { user: { id: 'anders', email: 'ahvelplund@fastmail.com' } })
    const anders = await handleNarration(new Request('https://tinct.app/api/narration/prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookId: 'odyssey', editionKey: 'modern-en', chapter: 1, voice: 'f', paragraphs: [{ index: 0 }], mode: 'all', targetSeconds: 45 }),
    }), h.env, h.ctx, h.deps)
    expect(anders.status).toBe(204)
    expect(h.fish.calls).toHaveLength(0)

    const other = makeHarness({ NARRATION_PROVIDER: 'google', GOOGLE_TTS_API_KEY: 'google-secret' })
    const bella = await handleNarration(new Request('https://tinct.app/api/narration/prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookId: 'frankenstein', editionKey: 'original-en', chapter: 1, voice: 'f', paragraphs: [{ index: 0 }], mode: 'all', targetSeconds: 45 }),
    }), other.env, other.ctx, other.deps)
    expect(bella.status).toBe(204)
    expect(other.fish.calls).toHaveLength(0)
  })
})

describe('verse markers and cache identity', () => {
  it('sends the narrator only spoken words and times one word per spoken token', async () => {
    const h = makeHarness()
    const result = (await ensure(h, { paragraphs: [{ index: 3, textHash: await textHashOf(PARAGRAPHS[3]) }] })).json.paragraphs[0] as Result
    expect(result.status).toBe('ready')
    const sent = JSON.parse(h.fish.calls[0].body).text as string
    expect(sent).not.toMatch(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/)
    expect(sent.startsWith('In the beginning')).toBe(true)
    const words = result.chunks![0].words as Array<{ text: string }>
    expect(words.length).toBe(sent.split(' ').length)
    expect(words.map(w => w.text)).not.toContain('¹')
    // The reader re-inserts the silent markers by position.
    const { alignTimedWordsToText } = await import('./lab/labFollow')
    const aligned = alignTimedWordsToText(narrationTextForParagraph(PARAGRAPHS[3]), words as never)
    expect(aligned?.length).toBe(narrationTextForParagraph(PARAGRAPHS[3]).split(' ').length)
    expect(aligned?.[0]).toMatchObject({ text: '¹', start: aligned?.[1].start })
  })

  it('treats a listed recording whose identity no longer matches as missing', async () => {
    const h = makeHarness()
    await ensure(h, { paragraphs: [{ index: 0 }] })
    // A different model is a different identity: the recording on disk is not
    // the one today's settings would produce, however the map lists it.
    h.env.NARRATION_MODEL = 's2.1-pro-next'
    expect((await chapter(h)).json.paragraphs[0]).toMatchObject({ status: 'stale' })
    const again = (await ensure(h, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    expect(again).toMatchObject({ status: 'ready', source: 'generated' })
    expect(h.fish.calls.length).toBe(2)
    expect(h.fish.calls[1].model).toBe('s2.1-pro-next')
  })
})

describe('POST /api/narration/warm', () => {
  it('rejects a bad token before revealing configuration and lists chapters without the public throttle', async () => {
    const off = makeHarness({ NARRATION_PILOT: '0' }, { user: null })
    expect((await ensure(off, { paragraphs: [{ index: 0 }] }, { 'x-narration-admin': 'wrong' }, 'warm')).status).toBe(403)
    const limited = makeHarness({}, { rateLimited: true })
    const response = await handleNarration(new Request('https://tinct.app/api/narration/chapter?bookId=odyssey&editionKey=original-en&chapter=1&voice=a', { headers: { 'x-narration-admin': 'warm-token-0123456789abcdef' } }), limited.env, limited.ctx, limited.deps)
    expect(response.status).toBe(200)
  })

  it('needs the admin token, not a reader, and generates like ensure', async () => {
    const anonymous = makeHarness({}, { user: null })
    expect((await ensure(anonymous, { paragraphs: [{ index: 0 }] }, {}, 'warm')).status).toBe(403)
    expect((await ensure(anonymous, { paragraphs: [{ index: 0 }] }, { 'x-narration-admin': 'wrong' }, 'warm')).status).toBe(403)
    const warmed = await ensure(anonymous, { paragraphs: [{ index: 0 }, { index: 1 }] }, { 'x-narration-admin': 'warm-token-0123456789abcdef' }, 'warm')
    expect(warmed.status).toBe(200)
    expect(warmed.json.paragraphs.map(item => item.status)).toEqual(['ready', 'ready'])
    const unconfigured = makeHarness({ NARRATION_ADMIN_TOKEN: '' }, { user: null })
    expect((await ensure(unconfigured, { paragraphs: [{ index: 0 }] }, { 'x-narration-admin': '' }, 'warm')).status).toBe(403)
  })
})

describe('publish safety', () => {
  it('serves narration audio publicly but never its metadata JSON', async () => {
    const h = makeHarness()
    const entry = (await ensure(h, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    const hash = entry.chunks![0].hash
    const meta = await handleAudioFile(new Request(`https://tinct.app/api/audio-file?path=narration%2Ffish%2Fblob%2F${hash}.json`), h.env as never)
    expect(meta.status).toBe(400)
    const audio = await handleAudioFile(new Request(`https://tinct.app${entry.chunks![0].url}`), h.env as never)
    expect(audio.status).toBe(200)
  })

  it('releases only the lock it took', async () => {
    const h = makeHarness()
    const text = narrationTextForParagraph(PARAGRAPHS[2])
    const { narrationCacheIdentity, DEFAULT_NARRATION_SETTINGS } = await import('./narration/narrationCore')
    const identity = await narrationCacheIdentity({ provider: 'fish', model: 's2.1-pro', voiceId: 'voice-a-id', text, settings: DEFAULT_NARRATION_SETTINGS })
    const lockKey = `narration:lock:${identity.hash}`
    const respond = h.fish.respond
    h.fish.respond = async (call) => {
      await h.env.RATE_LIMIT.put(lockKey, JSON.stringify({ token: 'someone-else', at: 1 }))
      return respond(call)
    }
    const result = await ensure(h, { paragraphs: [{ index: 2 }] })
    expect(result.json.paragraphs[0].status).toBe('ready')
    expect(await h.env.RATE_LIMIT.get(lockKey)).not.toBeNull()
  })

  it('does not open the breaker on our own storage failures', async () => {
    const h = makeHarness()
    h.env.AUDIO_BUCKET.put = async () => { throw new Error('r2 down') }
    for (let round = 0; round < 3; round += 1) {
      const result = await ensure(h, { paragraphs: [{ index: 0 }] })
      expect(result.json.paragraphs[0]).toMatchObject({ status: 'failed', reason: 'storage_failed' })
    }
    expect(await h.env.RATE_LIMIT.get('narration:breaker')).toBeNull()
    expect(h.fish.calls.length).toBe(3)
  })

  it('rate limits the public chapter listing', async () => {
    const limited = makeHarness({}, { rateLimited: true })
    expect((await chapter(limited)).status).toBe(429)
  })
})

describe('GET /api/narration/usage', () => {
  it('is admin-only and reports counters and ceilings', async () => {
    const reader = makeHarness()
    expect((await handleNarration(new Request('https://tinct.app/api/narration/usage'), reader.env, reader.ctx, reader.deps)).status).toBe(403)
    const admin = makeHarness({}, { admin: true })
    await ensure(admin, { paragraphs: [{ index: 0 }] })
    const response = await handleNarration(new Request('https://tinct.app/api/narration/usage'), admin.env, admin.ctx, admin.deps)
    const json = await response.json() as Record<string, unknown>
    expect(json).toMatchObject({ enabled: true, ceilings: { dailyBytes: 2000000, monthlyBytes: 10000000 } })
    expect((json.day as Record<string, number>).generated).toBe(1)
    expect(JSON.stringify(json)).not.toContain('test-key')
  })
})

describe('GET /api/narration/chapter', () => {
  it('validates scope, lists nothing when unconfigured, and reports chunk progress', async () => {
    const h = makeHarness()
    expect((await chapter(h, 'bookId=odyssey&editionKey=original-en&chapter=1&voice=zz')).status).toBe(400)
    expect((await chapter(h, 'bookId=odyssey&editionKey=modern-da&chapter=1&voice=a')).status).toBe(503)
    const off = makeHarness({ NARRATION_PILOT: '0' })
    const listing = await chapter(off)
    expect(listing.status).toBe(200)
    expect(listing.json.paragraphs).toEqual([])
    await ensure(h, { paragraphs: [{ index: 4 }], mode: 'next' })
    const progress = await chapter(h)
    expect(progress.json.paragraphs[4]).toMatchObject({ status: 'partial', readyChunks: 1 })
    expect(progress.json.paragraphs[0]).toMatchObject({ status: 'missing', chunkCount: 1 })
  })
})

describe('narration cache integrity under interference', () => {
  it('regenerates only a torn chunk and keeps the chunks after it listed', async () => {
    const h = makeHarness()
    const warmed = await ensure(h, { paragraphs: [{ index: 4 }], mode: 'all' })
    expect(warmed.json.paragraphs[0].readyChunks).toBe(3)
    const callsAfterWarm = h.fish.calls.length
    const mapKey = narrationMapKey('odyssey', 'original-en', 1, 'a', 4)
    const entry = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!)) as { chunks: Array<{ hash: string }> }
    // Tear chunk 1: a different rendering lands under its key, so meta and audio disagree.
    h.env.AUDIO_BUCKET.store.set(narrationBlobKeys(entry.chunks[1].hash).audio, syntheticMp3(90))
    // The listing reports the map (one read per paragraph); the torn chunk
    // is only found by the ensure path, which validates before playing.
    const listing = await chapter(h)
    expect(listing.json.paragraphs[4]).toMatchObject({ readyChunks: 3, listedOnly: true })
    const repaired = await ensure(h, { paragraphs: [{ index: 4 }], mode: 'next' })
    expect(repaired.json.paragraphs[0].readyChunks).toBe(3)
    expect(h.fish.calls.length - callsAfterWarm).toBe(1)
    const after = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!)) as { chunks: unknown[]; complete: boolean }
    expect(after.chunks).toHaveLength(3)
    expect(after.complete).toBe(true)
  })

  it('rejects an incomplete recording another generator publishes during synthesis', async () => {
    const h = makeHarness()
    const text = chunkNarrationText(narrationTextForParagraph(PARAGRAPHS[0]))[0].text
    const textHash = await textHashOf(PARAGRAPHS[0])
    const config = narrationConfig(h.env)
    const identity = await narrationCacheIdentity({ provider: 'fish', model: config.model, voiceId: 'voice-a-id', text, settings: config.settings })
    const keys = narrationBlobKeys(identity.hash)
    const theirs = syntheticMp3(150)
    const original = h.fish.respond
    h.fish.respond = async (call) => {
      // While we synthesise, a competitor publishes a valid recording of the same chunk.
      await h.env.AUDIO_BUCKET.put(keys.audio, theirs)
      await h.env.AUDIO_BUCKET.put(keys.meta, JSON.stringify({
        version: NARRATION_CACHE_VERSION, provider: 'fish', model: config.model, voiceId: 'voice-a-id', voiceKey: 'a', settings: config.settings,
        hash: identity.hash, textHash, text, bookId: 'odyssey', editionKey: 'original-en', chapter: 1, paragraphIndex: 0,
        chunkIndex: 0, chunkCount: 1, wordFrom: 0, wordTo: text.split(' ').length, createdAt: '2026-09-19T00:00:00.000Z',
        audioBytes: theirs.length, textBytes: 1, duration: 3.9, measuredDuration: 3.9, words: null,
        alignment: { expectedWords: 0, heardWords: 0, matchedWords: 0, matchRatio: 0, lastMatchedWord: -1 }, timingsUsable: false, providerSegments: [], generationMs: 1,
      }))
      h.fish.respond = original
      return original(call)
    }
    const result = await ensure(h, { paragraphs: [{ index: 0 }] })
    expect(result.json.paragraphs[0].status).toBe('ready')
    expect(result.json.paragraphs[0].raced).toBeUndefined()
    expect(result.json.paragraphs[0].duration).not.toBe(3.9)
    expect(h.env.AUDIO_BUCKET.store.get(keys.audio)!.length).not.toBe(theirs.length)
  })
})

describe('narration recordings are found by identity, not only by the map', () => {
  it('adopts an existing recording the map does not list without calling the provider, and repairs the map', async () => {
    const h = makeHarness()
    const warmed = await ensure(h, { paragraphs: [{ index: 0 }], mode: 'all' })
    expect(warmed.json.paragraphs[0].status).toBe('ready')
    const calls = h.fish.calls.length
    const mapKey = narrationMapKey('odyssey', 'original-en', 1, 'a', 0)
    const entry = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!)) as Record<string, unknown> & { chunks: unknown[] }
    // The map lags its last write: it lists nothing although the recording exists.
    await h.env.AUDIO_BUCKET.put(mapKey, JSON.stringify({ ...entry, chunks: [], complete: false }))
    const again = await ensure(h, { paragraphs: [{ index: 0 }], mode: 'next' })
    expect(again.json.paragraphs[0]).toMatchObject({ status: 'ready', readyChunks: 1, probed: 1 })
    expect(h.fish.calls.length).toBe(calls)
    const repaired = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!)) as { chunks: unknown[]; complete: boolean }
    expect(repaired.chunks).toHaveLength(1)
    expect(repaired.complete).toBe(true)
  })
})

describe('Grok narration rollout', () => {
  function grokHarness() {
    const held = new Map<string, string>()
    const reservations: number[] = []
    const h = makeHarness({ NARRATION_PROVIDER: 'grok', XAI_API_KEY: 'grok-test',
      NARRATION_COORDINATOR: { getByName: (name: string) => ({
        claim: async (token: string) => { if (held.has(name) && held.get(name) !== token) return false; held.set(name, token); return true },
        renew: async (token: string) => held.get(name) === token,
        release: async (token: string) => { if (held.get(name) === token) held.delete(name) },
        // One reservation per chunk against the shared month (each pool's own day is reserved alongside it).
        reserve: async (_day: string, bytes: number) => { if (name.startsWith('budget:')) reservations.push(bytes); return true },
        usage: async () => [],
      }) } as unknown as DurableObjectNamespace,
    })
    h.fish.respond = (({ body }: { body: string }) => {
      const text = JSON.parse(body).text
      const duration = 5.224
      const chars = Array.from(text) as string[]
      return Response.json({ audio: btoa(String.fromCharCode(...syntheticMp3(200))), duration,
        audio_timestamps: { graph_chars: chars, graph_times: chars.map((_, i) => [i * duration / chars.length, (i + 1) * duration / chars.length]) } })
    }) as typeof h.fish.respond
    return { h, reservations }
  }
  function bibleHarness() {
    const result = grokHarness()
    result.h.env.ASSETS = { fetch: async () => Response.json({ chapters: [
      { number: 412, title: 'Ezra 9', paragraphs: ['The previous chapter.'] },
      { number: 413, title: 'Ezra 10', paragraphs: ['The accepted final paragraph.'] },
      { number: 414, title: 'Nehemiah 1', paragraphs: ['The next book begins.'] },
      { number: 426, title: 'Nehemiah 13', paragraphs: ['The final chapter.'] },
      { number: 1190, title: 'Tobit 1', paragraphs: ['A Catholic book.'] },
    ] }) }
    return result
  }
  const boundary = { bookId: 'bible', editionKey: 'web-en', chapter: 413, voice: 'f',
    kind: 'book-transition', nextChapter: 414, paragraphs: [{ index: 0 }] }
  it('derives the announcement on the server and keeps it out of source maps', async () => {
    const { h, reservations } = bibleHarness()
    await ensure(h, { ...boundary, kind: undefined })
    const sourceMap = narrationMapKey('bible', 'web-en', 413, 'f', 0, 'grok')
    const before = h.env.AUDIO_BUCKET.store.get(sourceMap)!.slice()
    const result = await ensure(h, { ...boundary, text: 'Do not trust client words' })
    expect(result.json.paragraphs[0].status).toBe('ready')
    expect(JSON.parse(h.fish.calls[1].body).text).toBe('You have completed Ezra. Next book: Nehemiah.')
    expect(h.env.AUDIO_BUCKET.store.get(sourceMap)).toEqual(before)
    expect(h.env.AUDIO_BUCKET.store.has('narration/grok/announcements/v1/bible/web-en/ch413/f/to414.json')).toBe(true)
    await ensure(h, boundary)
    expect(h.fish.calls).toHaveLength(2)
    expect(reservations).toHaveLength(2)
    await ensure(h, { ...boundary, voice: 'm' })
    expect(h.fish.calls).toHaveLength(3)
    expect(JSON.parse(h.fish.calls[2].body).voice_id).not.toBe(JSON.parse(h.fish.calls[1].body).voice_id)
  })
  it('requires the exact adjacent book and text hash before spending', async () => {
    const { h } = bibleHarness()
    for (const scope of [
      { chapter: 412, nextChapter: 413 }, { nextChapter: 1190 },
      { chapter: 1190, nextChapter: 414 }, { bookId: 'odyssey' },
    ]) expect((await ensure(h, { ...boundary, ...scope })).status).toBe(404)
    const mismatch = await ensure(h, { ...boundary, paragraphs: [{ index: 0, textHash: 'stale' }] })
    expect(mismatch.json.paragraphs[0].status).toBe('text_mismatch')
    expect((await ensure(h, { ...boundary, nextChapter: undefined })).status).toBe(400)
    expect(h.fish.calls).toHaveLength(0)
  })
  it('respects Catholic ordering, and a guest within the listening trial gets the cue made once', async () => {
    const { h } = bibleHarness()
    const catholic = { ...boundary, editionKey: 'webc-en', chapter: 426, nextChapter: 1190 }
    // Guests may have narration made within today's trial (Anders, 25 Nov 2026).
    h.deps.verifyUser = async () => null
    expect((await ensure(h, catholic)).json.paragraphs[0].status).toBe('ready')
    expect(JSON.parse(h.fish.calls[0].body).text).toBe('You have completed Nehemiah. Next book: Tobit.')
    h.deps.verifyUser = async () => ({ id: 'signed-in', email: 'reader@example.com' })
    expect((await ensure(h, catholic)).json.paragraphs[0].status).toBe('ready')
    h.deps.verifyUser = async () => null
    expect((await ensure(h, catholic)).status).toBe(200)
    expect(h.fish.calls).toHaveLength(1)
  })
  describe('chapter announcements', () => {
    function novelHarness() {
      const result = grokHarness()
      result.h.env.ASSETS = { fetch: async (request: Request) => {
        const path = new URL(request.url).pathname
        if (path === '/data/editions/moby-dick-original-en.json') {
          return Response.json({ chapters: [
            { number: 1, title: 'CHAPTER I. LOOMINGS.', paragraphs: ['Call me Ishmael.'] },
            { number: 2, title: 'Chapter 2 — The Carpet-Bag', paragraphs: ['THE CARPET-BAG. I stuffed a shirt or two into my old carpet-bag.'] },
          ] })
        }
        if (path === '/data/editions/anna-karenina-modern-en.json' || path === '/data/editions/war-and-peace-modern-en.json') {
          return Response.json({ chapters: [{ number: 1, title: 'Chapter 1', paragraphs: ['Happy families are all alike.'] }] })
        }
        if (path === '/data/editions/bible-web-en.json') {
          return Response.json({ chapters: [{ number: 50, title: 'Genesis 50', paragraphs: ['End.'] }, { number: 51, title: 'Exodus 1', paragraphs: ['Now these are the names.'] }] })
        }
        return new Response('Not found', { status: 404 })
      } }
      return result
    }
    const announce = { bookId: 'moby-dick', editionKey: 'original-en', chapter: 1, voice: 'f', mode: 'next', kind: 'chapter-announcement', paragraphs: [{ index: 0 }] }
    it('builds its words on the server from the chapter list, and keeps them out of the chapter’s own maps', async () => {
      const { h } = novelHarness()
      const result = await ensure(h, { ...announce, text: 'Say something else' })
      expect(result.status).toBe(200)
      expect(result.json.paragraphs[0]).toMatchObject({ paragraph: 0, status: 'ready', chunkCount: 1 })
      expect(JSON.parse(h.fish.calls[0].body).text).toBe('Chapter 1. Loomings.')
      expect(h.env.AUDIO_BUCKET.store.has(narrationMapKey('moby-dick', 'original-en', 1, 'f', 0, 'grok'))).toBe(false)
      expect([...h.env.AUDIO_BUCKET.store.keys()].some(key => key.startsWith('narration/grok/announcements/chapter/v1/en/f/'))).toBe(true)
      // The text already says the title: only the number.
      await ensure(h, { ...announce, chapter: 2 })
      expect(JSON.parse(h.fish.calls[1].body).text).toBe('Chapter 2.')
    })
    it('makes identical words once per language and voice, whichever book', async () => {
      const { h, reservations } = novelHarness()
      expect((await ensure(h, { ...announce, bookId: 'anna-karenina', editionKey: 'modern-en' })).json.paragraphs[0].status).toBe('ready')
      expect((await ensure(h, { ...announce, bookId: 'war-and-peace', editionKey: 'modern-en' })).json.paragraphs[0].status).toBe('ready')
      expect(h.fish.calls).toHaveLength(1)
      expect(reservations).toHaveLength(1)
      await ensure(h, { ...announce, bookId: 'war-and-peace', editionKey: 'modern-en', voice: 'm' })
      expect(h.fish.calls).toHaveLength(2)
    })
    it('says "Exodus 1." in the Bible when jumped to, and only "Chapter 1." after the between-books line', async () => {
      const { h } = novelHarness()
      await ensure(h, { ...announce, bookId: 'bible', editionKey: 'web-en', chapter: 51 })
      expect(JSON.parse(h.fish.calls[0].body).text).toBe('Exodus 1.')
      await ensure(h, { ...announce, bookId: 'bible', editionKey: 'web-en', chapter: 51, after: 'book-transition' })
      expect(JSON.parse(h.fish.calls[1].body).text).toBe('Chapter 1.')
      expect((await ensure(h, { ...announce, bookId: 'bible', editionKey: 'web-en', chapter: 51, after: 'Say this' })).status).toBe(400)
      expect(h.fish.calls).toHaveLength(2)
    })
    it('takes no words, and no other paragraph, from the request', async () => {
      const { h } = novelHarness()
      expect((await ensure(h, { ...announce, paragraphs: [{ index: 1 }] })).status).toBe(400)
      expect((await ensure(h, { ...announce, paragraphs: [{ index: 0 }, { index: 1 }] })).status).toBe(400)
      expect((await ensure(h, { ...announce, chapter: 9 })).status).toBe(404)
      expect((await ensure(h, { ...announce, kind: 'free-text' })).status).toBe(400)
      expect(h.fish.calls).toHaveLength(0)
    })
  })
  // Design change (Anders, 2026-11-06, after a Grok sample in Danish): the offered
  // Danish editions are narrated in Danish. Until then they were text-only and
  // the Worker refused them; these pin the new contract instead.
  describe('Danish narration of the offered Danish editions', () => {
    const DANISH = ['»Ja, selvfølgelig, hvis det er fint i morgen,« sagde fru Ramsay. »Men du må stå op med lærken,« tilføjede hun.']
    function danishHarness(provider: 'grok' | 'fish' = 'grok') {
      const result = grokHarness()
      if (provider === 'fish') { result.h.env.NARRATION_PROVIDER = 'fish' }
      result.h.env.ASSETS = { fetch: async (request: Request) => {
        const path = new URL(request.url).pathname
        // The same characters in both editions: only the language tells them apart.
        if (path === '/data/editions/to-the-lighthouse-modern-da.json' || path === '/data/editions/to-the-lighthouse-modern-en.json'
          || path === '/data/editions/frankenstein-modern-da.json') {
          return Response.json({ chapters: [{ number: 1, title: '1', paragraphs: DANISH }] })
        }
        return new Response('Not found', { status: 404 })
      } }
      return result
    }
    const lighthouse = { bookId: 'to-the-lighthouse', chapter: 1, voice: 'f', mode: 'all', paragraphs: [{ index: 0 }] }
    it('sends language "da" to Grok for a Danish edition and "en" for an English one', async () => {
      const { h } = danishHarness()
      const da = await ensure(h, { ...lighthouse, editionKey: 'modern-da' })
      expect(da.status).toBe(200)
      expect(da.json.paragraphs[0].status).toBe('ready')
      const daCalls = h.fish.calls.length
      expect(daCalls).toBeGreaterThan(0)
      for (const call of h.fish.calls) expect(JSON.parse(call.body).language).toBe('da')
      await ensure(h, { ...lighthouse, editionKey: 'modern-en' })
      const enCalls = h.fish.calls.slice(daCalls)
      expect(enCalls.length).toBeGreaterThan(0)
      for (const call of enCalls) expect(JSON.parse(call.body).language).toBe('en')
    })
    it('derives the language from the edition, never from the request', async () => {
      const { h } = danishHarness()
      await ensure(h, { ...lighthouse, editionKey: 'modern-da', language: 'en' })
      await ensure(h, { ...lighthouse, editionKey: 'modern-en', language: 'da' })
      expect(h.fish.calls.map(call => JSON.parse(call.body).language)).toEqual(['da', 'en'])
    })
    it('never lets Danish and English share a recording, even for the same characters', async () => {
      const { h } = danishHarness()
      const da = await ensure(h, { ...lighthouse, editionKey: 'modern-da' })
      const en = await ensure(h, { ...lighthouse, editionKey: 'modern-en' })
      // Each edition paid for its own recording: nothing was adopted across languages.
      expect(h.fish.calls).toHaveLength(2)
      const daHash = String((da.json.paragraphs[0] as Result).chunks![0].hash)
      const enHash = String((en.json.paragraphs[0] as Result).chunks![0].hash)
      expect(daHash).toMatch(/^[a-f0-9]{64}$/)
      expect(daHash).not.toBe(enHash)
      const daMeta = await (await h.env.AUDIO_BUCKET.get(narrationBlobKeys(daHash, 'grok').meta))!.json()
      const enMeta = await (await h.env.AUDIO_BUCKET.get(narrationBlobKeys(enHash, 'grok').meta))!.json()
      expect(daMeta).toMatchObject({ language: 'da', editionKey: 'modern-da', text: enMeta.text })
      expect(enMeta.language).toBeUndefined()
      // A second Danish request is a cache hit.
      await ensure(h, { ...lighthouse, editionKey: 'modern-da' })
      expect(h.fish.calls).toHaveLength(2)
    })
    it('lists a Danish chapter like an English one', async () => {
      const { h } = danishHarness()
      await ensure(h, { ...lighthouse, editionKey: 'modern-da' })
      const listing = await chapter(h, 'bookId=to-the-lighthouse&editionKey=modern-da&chapter=1&voice=f')
      expect(listing.status).toBe(200)
      expect(listing.json.paragraphs[0]).toMatchObject({ status: 'ready' })
    })
    it('narrates only offered Danish editions, and only with Grok', async () => {
      const { h } = danishHarness()
      expect((await ensure(h, { ...lighthouse, bookId: 'pride-and-prejudice', editionKey: 'modern-da' })).status).not.toBe(200)
      const fish = danishHarness('fish').h
      expect((await ensure(fish, { ...lighthouse, editionKey: 'modern-da', voice: 'a' })).status).toBe(403)
      expect(h.fish.calls).toHaveLength(0)
      expect(fish.fish.calls).toHaveLength(0)
    })
  })
  it('offers only the four approved voices and keeps provider identities separate', () => {
    const { h } = grokHarness()
    expect(narrationConfig(h.env).voices.map(v => v.id)).toEqual(['ara','helios','orion','eve'])
  })
  it('does not generate through the legacy opening preparation route', async () => {
    const { h } = grokHarness()
    const res = await handleNarration(new Request('https://tinct.app/api/narration/prepare', {method:'POST'}), h.env, h.ctx, h.deps)
    expect(res.status).toBe(204)
    expect(h.fish.calls).toHaveLength(0)
  })
  it('generates only a seek target, reuses it across editions, and preserves sparse maps', async () => {
    const { h, reservations } = grokHarness()
    const last = chunkNarrationText(PARAGRAPHS[4]).length - 1
    const first = await ensure(h, { voice:'f', mode:'next', paragraphs:[{index:4,fromChunk:last}] })
    expect(first.json.generated).toBe(1)
    const chunks = (first.json.paragraphs[0] as Result).chunks!
    expect(chunks.filter(c=>c.ready).map(c=>c.index)).toEqual([last])
    expect(h.fish.calls).toHaveLength(1)
    await ensure(h, { voice:'f', editionKey:'modern-en', mode:'next', paragraphs:[{index:4,fromChunk:last}] })
    expect(h.fish.calls).toHaveLength(1)
    await ensure(h, { voice:'f', mode:'next', paragraphs:[{index:4,fromChunk:0}] })
    const mapKey = narrationMapKey('odyssey','original-en',1,'f',4,'grok')
    const map = await (await h.env.AUDIO_BUCKET.get(mapKey))!.json()
    expect(map.chunks.map((c:{index:number})=>c.index)).toEqual([0,last])
    expect(reservations).toHaveLength(2)
  })
  it('cache-only reads never synthesize missing chunks', async () => {
    const { h } = grokHarness()
    const res = await ensure(h, {voice:'f',mode:'cache',paragraphs:[{index:4}]})
    expect(res.json.generated).toBe(0)
    expect(h.fish.calls).toHaveLength(0)
    expect(res.json.paragraphs[0].status).toBe('pending')
  })
  it('serves a guest cached playback and, within the listening trial, makes what is missing once for everyone', async () => {
    const { h } = grokHarness()
    await ensure(h, {voice:'f',paragraphs:[{index:0}]})
    h.deps.verifyUser = async () => null
    const cached = await ensure(h, {voice:'f',paragraphs:[{index:0}]})
    expect(cached.status).toBe(200)
    expect(cached.json.generated).toBe(0)
    expect(cached.json.paragraphs[0].status).toBe('ready')
    const made = await ensure(h, {voice:'f',paragraphs:[{index:1}]})
    expect(made.status).toBe(200)
    expect(made.json.generated).toBe(1)
    expect(h.fish.calls).toHaveLength(2)
    // Into the shared cache: a signed-in reader gets it free.
    h.deps.verifyUser = async () => ({ id: 'signed-in', email: 'reader@example.com' })
    expect((await ensure(h, {voice:'f',paragraphs:[{index:1}]})).json.generated).toBe(0)
    expect(h.fish.calls).toHaveLength(2)
  })
  it('serves guests Ara and Helios only; Orion and Eve need an account even when cached', async () => {
    const { h } = grokHarness()
    for (const voice of ['f', 'm', 'orion', 'eve']) await ensure(h, {voice,paragraphs:[{index:0}]})
    const made = h.fish.calls.length
    h.deps.verifyUser = async () => null
    for (const voice of ['f', 'm']) {
      const cached = await ensure(h, {voice,paragraphs:[{index:0}]})
      expect(cached.status).toBe(200)
      expect(cached.json.paragraphs[0].status).toBe('ready')
    }
    for (const voice of ['orion', 'eve']) {
      const refused = await ensure(h, {voice,paragraphs:[{index:0}]})
      expect(refused.status).toBe(401)
      expect(refused.json).toMatchObject({ error: 'Sign in to prepare narration', reason: 'account_voice' })
    }
    // Signed in, every voice still plays from the cache.
    h.deps.verifyUser = async () => ({ id: 'signed-in', email: 'reader@example.com' })
    for (const voice of ['orion', 'eve']) expect((await ensure(h, {voice,paragraphs:[{index:0}]})).json.paragraphs[0].status).toBe('ready')
    expect(h.fish.calls).toHaveLength(made)
  })
  describe('cost ledger', () => {
    const READER = '11111111-1111-4111-8111-111111111111'
    const ledgerEnv = { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'service-role' }
    function ledgerRows() {
      const rows: Array<Record<string, unknown>> = []
      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).endsWith('/rest/v1/ai_usage_events')) { rows.push(JSON.parse(String(init?.body))); return new Response(null, { status: 201 }) }
        return new Response('unexpected', { status: 500 })
      }))
      return rows
    }
    afterEach(() => { vi.unstubAllGlobals() })

    it('records the characters sent to the provider per generated chunk, then a free cache-hit row', async () => {
      const rows = ledgerRows()
      const { h } = grokHarness()
      Object.assign(h.env, ledgerEnv)
      h.deps.verifyUser = async () => ({ id: READER, email: 'reader@example.com' })
      const first = await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
      expect(first.json.generated).toBeGreaterThan(0)
      const sent = h.fish.calls.map(call => (JSON.parse(call.body) as { text: string }).text.length)
      const generated = rows.filter(row => row.cache_hit === false)
      expect(generated.map(row => row.chars)).toEqual(sent)
      expect(generated[0]).toMatchObject({ feature: 'narration_generate', provider: 'xai', user_id: READER, guest_key: null, book_id: 'odyssey', model: 'grok-tts-v1' })
      expect(generated[0].cost_usd).toBe(narrationCostUsd(sent[0]))
      expect(JSON.stringify(rows)).not.toContain('Muse')

      const before = rows.length
      const again = await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
      expect(again.json.generated).toBe(0)
      expect(rows.slice(before)).toHaveLength(1)
      expect(rows[before]).toMatchObject({ feature: 'narration_generate', cache_hit: true, cost_usd: 0, user_id: READER })
      expect(rows[before].chars).toBe(sent.reduce((sum, n) => sum + n, 0))
    })

    it('attributes a signed-out cached read to the hashed key and admin pre-warming to "warm"', async () => {
      const rows = ledgerRows()
      const { h } = grokHarness()
      Object.assign(h.env, ledgerEnv)
      h.deps.verifyUser = async () => ({ id: READER, email: 'reader@example.com' })
      await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] }, { 'x-narration-admin': 'warm-token-0123456789abcdef' }, 'warm')
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.every(row => row.guest_key === 'warm' && row.user_id === null)).toBe(true)
      rows.length = 0
      h.deps.verifyUser = async () => null
      const cached = await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
      expect(cached.status).toBe(200)
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ cache_hit: true, user_id: null })
      expect(String(rows[0].guest_key)).toMatch(/^[0-9a-f]{20}$/)
    })

    it('records listened seconds per book from a reader or a signed-out device, capped per report', async () => {
      const rows = ledgerRows()
      const { h } = grokHarness()
      Object.assign(h.env, ledgerEnv)
      h.deps.verifyUser = async () => ({ id: READER, email: 'reader@example.com' })
      const listen = async (body: unknown) => {
        const response = await handleNarration(new Request('https://tinct.app/api/narration/listen', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer t' }, body: JSON.stringify(body) }), h.env, h.ctx, h.deps)
        await Promise.all(h.ctx.waited)
        return response.status
      }
      expect(await listen({ bookId: 'odyssey', seconds: 60 })).toBe(204)
      expect(rows[0]).toMatchObject({ feature: 'narration_listen', seconds: 60, book_id: 'odyssey', user_id: READER, cost_usd: 0 })
      expect(await listen({ bookId: 'odyssey', seconds: 99_999 })).toBe(204)
      expect(rows[1].seconds).toBe(300)
      expect(await listen({ bookId: 'odyssey', seconds: 0 })).toBe(400)
      expect(await listen({ bookId: 'odyssey', seconds: 'x' })).toBe(400)
      h.deps.verifyUser = async () => null
      expect(await listen({ bookId: '../x', seconds: 30 })).toBe(204)
      expect(rows[2]).toMatchObject({ user_id: null, book_id: null, seconds: 30 })
      expect(rows).toHaveLength(3)
    })
  })

  it('makes a guest\'s uncached seek within the trial, one group at a time', async () => {
    const { h } = grokHarness()
    const last = chunkNarrationText(PARAGRAPHS[4]).length - 1
    await ensure(h,{voice:'f',mode:'next',paragraphs:[{index:4,fromChunk:last}]})
    h.deps.verifyUser=async()=>null
    expect((await ensure(h,{voice:'f',paragraphs:[{index:4,fromChunk:last}]})).status).toBe(200)
    const seek = await ensure(h,{voice:'f',mode:'next',paragraphs:[{index:4,fromChunk:0}]})
    expect(seek.status).toBe(200)
    expect(seek.json.generated).toBe(1)
    expect(h.fish.calls).toHaveLength(2)
  })
  it('rejects withdrawn editions before looking up audio', async () => {
    const { h } = grokHarness()
    expect((await ensure(h, {bookId:'bible',editionKey:'modern-en',voice:'f',paragraphs:[{index:0}]})).status).toBe(403)
    expect(h.fish.calls).toHaveLength(0)
  })
  it('finishes and keeps a recording whose reader has gone, and holds its group no longer than one try needs', async () => {
    const { h } = grokHarness()
    const claims: unknown[][] = []
    const inner = h.env.NARRATION_COORDINATOR!
    h.env.NARRATION_COORDINATOR = { getByName: (name: string) => {
      const one = inner.getByName(name) as unknown as Record<'claim' | 'renew', (token: string) => Promise<boolean>>
      return { ...one,
        claim: (...args: [string, number]) => { claims.push(args); return one.claim(args[0]) },
        renew: (...args: [string, number]) => { claims.push(args); return one.renew(args[0]) } }
    } } as unknown as DurableObjectNamespace
    const answer = ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
    // Cloudflare stops a request whose client is gone unless it is waited for: so before anything is paid for.
    const paidWhenHeld: number[] = []
    const waitUntil = h.ctx.waitUntil.bind(h.ctx)
    h.ctx.waitUntil = promise => { paidWhenHeld.push(h.fish.calls.length); waitUntil(promise) }
    await vi.waitFor(() => expect(paidWhenHeld[0]).toBe(0))
    await h.ctx.waited[0]
    expect(h.fish.calls).toHaveLength(1)
    expect([...h.env.AUDIO_BUCKET.store.keys()].some(key => key.endsWith('.mp3'))).toBe(true)
    // Once to hold it, once more before the try, and once paid for long enough to write it.
    expect(claims.map(args => args[1])).toEqual([NARRATION_LEASE_MS, NARRATION_LEASE_MS, NARRATION_WRITE_LEASE_MS])
    expect(new Set(claims.map(args => args[0])).size).toBe(1)
    expect((await answer).status).toBe(200)
  })
  it('never pays for a group another maker took during a long reservation, and gives the reservation back', async () => {
    const { h, reservations } = grokHarness()
    const refunds: string[] = []
    const inner = h.env.NARRATION_COORDINATOR!
    h.env.NARRATION_COORDINATOR = { getByName: (name: string) => ({ ...inner.getByName(name),
      renew: async () => false, refund: async () => { refunds.push(name.split(':')[0]) } }) } as unknown as DurableObjectNamespace
    const answer = await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
    expect(h.fish.calls).toHaveLength(0)
    expect(reservations).toHaveLength(1)
    expect(refunds.sort()).toEqual(['budget', 'budget-reader-day'])
    // The reader waits for the other maker's recording: no failure is shown.
    expect(answer.json.paragraphs[0]).toMatchObject({ status: 'pending', retryAfterMs: 1000 })
    expect(answer.json.paragraphs[0].failure).toBeUndefined()
  })
  it.each(['still making it', 'done and gone'])('pays once when a second maker takes the group before the first has paid (%s)', async (second) => {
    const { h, reservations } = grokHarness()
    const refunded: number[] = []
    const inner = h.env.NARRATION_COORDINATOR!
    let holder: string | null = null
    let late = true
    h.env.NARRATION_COORDINATOR = { getByName: (name: string) => name.startsWith('chunk:') ? {
      claim: async (token: string) => { if (holder !== null && holder !== token) return false; holder = token; return true },
      renew: async (token: string) => {
        if (late) {
          // The first maker's reservation outlived its lease: a second one came, made the recording and paid.
          late = false
          holder = null
          await ensure({ ...h, ctx: { ...h.ctx, waited: [] } }, { voice: 'f', paragraphs: [{ index: 0 }] })
          if (second === 'still making it') holder = 'second'
        }
        return holder === token
      },
      release: async (token: string) => { if (holder === token) holder = null },
    } : { ...inner.getByName(name), refund: async (_day: string, bytes: number) => { if (name.startsWith('budget:')) refunded.push(bytes) } } } as unknown as DurableObjectNamespace
    await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
    expect(h.fish.calls).toHaveLength(1)
    expect(reservations).toHaveLength(2)
    expect(refunded).toEqual([reservations[0]])
    const again = await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }] })
    expect(again.json.paragraphs[0].status).toBe('ready')
    expect(h.fish.calls).toHaveLength(1)
  })
  it.each([['a slow write', 46_000, 1], ['a coordinator that fails before paying', 0, 0]] as const)('%s: never paid for twice, and no reservation left behind', async (_what, writeMs, paid) => {
    const { h: w } = grokHarness()
    const inner = w.env.NARRATION_COORDINATOR!
    const debits: Record<string, number> = {}
    let lease: { token: string; until: number } | null = null
    w.env.NARRATION_COORDINATOR = { getByName: (name: string) => {
      const reserve = async (_day: string, bytes: number) => { debits[name] = (debits[name] ?? 0) + bytes; return true }
      return { ...inner.getByName(name), reserve, reserveMonth: reserve,
        refund: async (_day: string, bytes: number) => { debits[name] -= bytes },
        claim: async (token: string, ms: number) => { if (lease && lease.until > w.clock.now && lease.token !== token) return false; lease = { token, until: w.clock.now + ms }; return true },
        renew: async (token: string, ms: number) => { if (!paid) throw new Error('unavailable'); if (lease?.token !== token) return false; lease.until = w.clock.now + ms; return true },
        release: async (token: string) => { if (lease?.token === token) lease = null } }
    } } as unknown as DurableObjectNamespace
    const store = w.env.AUDIO_BUCKET as unknown as { put: (...args: unknown[]) => Promise<unknown> }
    const put = store.put.bind(store)
    let writing = false
    store.put = async (...args) => {
      if (!writing) {
        // A second reader comes while the first one's recording is still being written.
        writing = true
        w.clock.now += writeMs
        await ensure({ ...w, ctx: { ...w.ctx, waited: [] } } as typeof w, { voice: 'f', paragraphs: [{ index: 0 }] })
      }
      return put(...args)
    }
    const answer = await ensure(w, { voice: 'f', paragraphs: [{ index: 0 }] })
    expect(w.fish.calls).toHaveLength(paid)
    expect(answer.json.paragraphs[0].status).toBe(paid ? 'ready' : 'pending')
    if (!paid) expect(Object.values(debits)).toEqual([0, 0])
  })
  it('fails closed without the coordinator and never spends', async () => {
    const { h } = grokHarness(); h.env.NARRATION_COORDINATOR = undefined
    const res = await ensure(h, {voice:'f',paragraphs:[{index:0}]})
    expect(res.status).toBe(503); expect(h.fish.calls).toHaveLength(0)
  })
  it('reserves each retry and stops before a rejected spending reservation', async () => {
    const reserve = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    const fetchImpl = vi.fn().mockResolvedValue(new Response('', {status:503}))
    await expect(synthesizeWithGrok({apiKey:'test',baseUrl:'https://grok.test',voiceId:'ara',text:'A passage.',
      settings:narrationConfig(makeHarness().env).settings,fetchImpl,now:()=>0,sleep:async()=>{},reserve
    })).rejects.toMatchObject({code:'budget_exhausted'})
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })
})

describe('narration replay configuration identity', () => {
  it('changes for voice/model/provider changes without exposing provider voice IDs', async () => {
    async function identity(overrides: Partial<NarrationEnv>) {
      const h = makeHarness(overrides)
      const response = await handleNarration(new Request('https://tinct.app/api/narration/voices'), h.env, h.ctx, h.deps)
      const body = await response.json() as { voices: Array<{ cacheIdentity: string }> }
      expect(h.fish.calls).toHaveLength(0)
      return body.voices[0].cacheIdentity
    }
    const base = await identity({})
    expect(await identity({})).toBe(base)
    expect(await identity({ NARRATION_VOICE_A_ID: 'replacement' })).not.toBe(base)
    expect(await identity({ NARRATION_MODEL: 'replacement' })).not.toBe(base)
    expect(await identity({ NARRATION_PROVIDER: 'grok', XAI_API_KEY: 'mock' })).not.toBe(base)
  })
})

describe('recordings made before the dash rules keep playing', () => {
  // Frankenstein, Letter 1: the opening line every guest hears first. Under
  // the dash rules "17—." is read "17.", so this chunk's spoken text (and
  // blob identity) differs from the one it was recorded under.
  const SHORT_DASHED = 'St. Petersburgh, Dec. 11th, 17—. You will rejoice to hear it.'
  const DASHED = 'St. Petersburgh, Dec. 11th, 17—. You will rejoice to hear that no disaster has accompanied the commencement of an enterprise which you have regarded with such evil forebodings.'

  /**
   * Turn the recordings ensure just made into the ones made before the dash
   * rules: same audio and timings, addressed by (and describing) the spoken
   * text of that time. This is the state of R2 for every dashed chunk.
   */
  async function rewindToPreDashRules(h: Harness, index: number, voiceId = 'voice-a-id', voiceKey = 'a', model = 's2.1-pro', provider: 'fish' | 'grok' = 'fish') {
    const mapKey = narrationMapKey('odyssey', 'original-en', 1, voiceKey, index, provider)
    const map = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!)) as { chunks: Array<{ index: number; hash: string }> }
    const chunks = chunkNarrationText(h.paragraphs[index])
    const rewound: string[] = []
    for (const listed of map.chunks) {
      const chunk = chunks[listed.index]
      if (chunk.legacyText === undefined) continue
      const legacy = (await narrationCacheIdentity({ provider, model, voiceId, text: chunk.legacyText, settings: DEFAULT_NARRATION_SETTINGS })).hash
      const from = narrationBlobKeys(listed.hash, provider)
      const to = narrationBlobKeys(legacy, provider)
      const meta = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(from.meta)!))
      h.env.AUDIO_BUCKET.store.set(to.audio, h.env.AUDIO_BUCKET.store.get(from.audio)!)
      h.env.AUDIO_BUCKET.store.set(to.meta, encoder.encode(JSON.stringify({ ...meta, hash: legacy, text: chunk.legacyText })))
      h.env.AUDIO_BUCKET.store.delete(from.audio)
      h.env.AUDIO_BUCKET.store.delete(from.meta)
      listed.hash = legacy
      rewound.push(legacy)
    }
    h.env.AUDIO_BUCKET.store.set(mapKey, encoder.encode(JSON.stringify(map)))
    return rewound
  }

  it('lists and serves the pre-rules recording of a dashed chunk without calling the provider', async () => {
    const h = makeHarness()
    h.paragraphs[0] = DASHED
    expect((await ensure(h, { paragraphs: [{ index: 0 }], mode: 'all' })).json.paragraphs[0].status).toBe('ready')
    const [legacy] = await rewindToPreDashRules(h, 0)
    expect(legacy).toMatch(/^[0-9a-f]{64}$/)
    const calls = h.fish.calls.length

    // The public listing (what a guest sees) still reports the paragraph ready.
    const listing = (await chapter(h)).json.paragraphs[0] as Result
    expect(listing).toMatchObject({ status: 'ready', readyChunks: 1 })
    expect(listing.chunks![0]).toMatchObject({ ready: true, hash: legacy })

    const served = (await ensure(h, { paragraphs: [{ index: 0, textHash: await textHashOf(DASHED) }] })).json.paragraphs[0] as Result
    expect(served).toMatchObject({ status: 'ready', readyChunks: 1, timingsUsable: true })
    expect(served.chunks![0]).toMatchObject({ ready: true, hash: legacy })
    expect(String(served.chunks![0].url)).toContain(legacy)
    // The old recording's own word timings, as it always played.
    const meta = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(narrationBlobKeys(legacy).meta)!)) as { words: unknown[] }
    expect(served.words).toEqual(meta.words)
    expect(h.fish.calls.length).toBe(calls)
  })

  it('finds the pre-rules recording by identity when the map does not list it, and keeps it listed', async () => {
    const h = makeHarness()
    h.paragraphs[0] = DASHED
    await ensure(h, { paragraphs: [{ index: 0 }], mode: 'all' })
    const [legacy] = await rewindToPreDashRules(h, 0)
    const calls = h.fish.calls.length
    const mapKey = narrationMapKey('odyssey', 'original-en', 1, 'a', 0)
    const entry = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!)) as Record<string, unknown>
    await h.env.AUDIO_BUCKET.put(mapKey, JSON.stringify({ ...entry, chunks: [], complete: false }))

    const again = (await ensure(h, { paragraphs: [{ index: 0 }], mode: 'next' })).json.paragraphs[0] as Result
    expect(again).toMatchObject({ status: 'ready', probed: 1 })
    expect(again.chunks![0].hash).toBe(legacy)
    expect(h.fish.calls.length).toBe(calls)
    const repaired = JSON.parse(decoder.decode(h.env.AUDIO_BUCKET.store.get(mapKey)!)) as { chunks: Array<{ hash: string }>; complete: boolean }
    expect(repaired).toMatchObject({ complete: true, chunks: [{ hash: legacy }] })
  })

  it('leaves dash-free chunks on their one identity', async () => {
    const h = makeHarness()
    const first = (await ensure(h, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    expect(chunkNarrationText(PARAGRAPHS[0])[0].legacyText).toBeUndefined()
    expect(await rewindToPreDashRules(h, 0)).toEqual([])
    const again = (await ensure(h, { paragraphs: [{ index: 0 }] })).json.paragraphs[0] as Result
    expect(again.chunks![0].hash).toBe(first.chunks![0].hash)
    expect(h.fish.calls.length).toBe(1)
  })

  it('never lends a pre-rules recording to genuinely edited words', async () => {
    const h = makeHarness()
    h.paragraphs[0] = DASHED
    await ensure(h, { paragraphs: [{ index: 0 }], mode: 'all' })
    const [legacy] = await rewindToPreDashRules(h, 0)
    const calls = h.fish.calls.length

    // Same dashes, one word changed: a different paragraph as far as audio goes.
    h.paragraphs[0] = DASHED.replace('evil forebodings', 'grave forebodings')
    expect((await chapter(h)).json.paragraphs[0]).toMatchObject({ status: 'stale' })
    const edited = (await ensure(h, { paragraphs: [{ index: 0 }], mode: 'all' })).json.paragraphs[0] as Result
    expect(edited).toMatchObject({ status: 'ready', source: 'generated' })
    expect(edited.chunks![0].hash).not.toBe(legacy)
    expect(h.fish.calls.length).toBe(calls + 1)
    // New recordings are made from today's spoken text: no dash reaches the provider.
    expect(JSON.parse(h.fish.calls[calls].body).text).toContain('17. You will rejoice')
  })

  it('lets a signed-out reader play the pre-rules recording (cache-only)', async () => {
    const h = makeHarness({ NARRATION_PROVIDER: 'grok', XAI_API_KEY: 'grok-test',
      NARRATION_COORDINATOR: { getByName: () => ({ claim: async () => true, renew: async () => true, release: async () => {}, reserve: async () => true, usage: async () => [] }) } as unknown as DurableObjectNamespace,
    })
    h.fish.respond = (({ body }: { body: string }) => {
      const chars = Array.from(JSON.parse(body).text as string)
      const duration = 5.224
      return Response.json({ audio: btoa(String.fromCharCode(...syntheticMp3(200))), duration,
        audio_timestamps: { graph_chars: chars, graph_times: chars.map((_, i) => [i * duration / chars.length, (i + 1) * duration / chars.length]) } })
    }) as typeof h.fish.respond
    h.paragraphs[0] = SHORT_DASHED
    expect((await ensure(h, { voice: 'f', paragraphs: [{ index: 0 }], mode: 'all' })).json.paragraphs[0].status).toBe('ready')
    const [legacy] = await rewindToPreDashRules(h, 0, 'ara', 'f', 'grok-tts-v1', 'grok')
    const calls = h.fish.calls.length
    h.deps.verifyUser = async () => null
    const guest = await ensure(h, { voice: 'f', paragraphs: [{ index: 0, textHash: await textHashOf(SHORT_DASHED) }] })
    expect(guest.status).toBe(200)
    expect(guest.json.generated).toBe(0)
    expect(guest.json.paragraphs[0]).toMatchObject({ status: 'ready' })
    expect((guest.json.paragraphs[0] as Result).chunks![0].hash).toBe(legacy)
    expect(h.fish.calls.length).toBe(calls)
  })
})
