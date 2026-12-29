import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_LAB_PREFS } from './labPrefs'
import {
  applyNarrationPilotFlag,
  ensureNarration,
  ensureOwnNarration,
  NARRATION_ENSURE_TIMEOUT_MS,
  fetchNarrationPilotInfo,
  narrationFailureMessage,
  narrationPilotApplies,
  narrationPilotFlag,
  readerNarrationVoices,
  resolveNarrationVoice,
  NarrationEnsureError,
  LISTEN_TRIAL_USED_CODE,
} from './labNarration'
import { listenTrialUsedToday } from './labListenTrial'
import { narrationTextForParagraph, sha256Hex } from '../narration/narrationCore'

afterEach(() => vi.unstubAllGlobals())

describe('narration pilot flag and prefs', () => {
  it('reads the query flag and applies it to prefs without touching anything else', () => {
    expect(narrationPilotFlag('?narration=fish')).toBe('fish')
    expect(narrationPilotFlag('narration=FISH&chrome=v2')).toBe('fish')
    expect(narrationPilotFlag('?narration=off')).toBe('off')
    expect(narrationPilotFlag('?narration=0')).toBe('off')
    expect(narrationPilotFlag('?chrome=v2')).toBeNull()
    expect(narrationPilotFlag(undefined)).toBeNull()
    const on = applyNarrationPilotFlag(DEFAULT_LAB_PREFS, 'fish')
    expect(on).toMatchObject({ narrationProvider: 'fish', primaryEdition: DEFAULT_LAB_PREFS.primaryEdition })
    expect(applyNarrationPilotFlag(on, 'fish')).toBe(on)
    expect(applyNarrationPilotFlag(on, 'off').narrationProvider).toBeNull()
    expect(applyNarrationPilotFlag(DEFAULT_LAB_PREFS, null)).toBe(DEFAULT_LAB_PREFS)
  })

  it('uses on-demand narration for English except retained female Bella originals', () => {
    const on = { ...DEFAULT_LAB_PREFS, narrationProvider: 'fish' as const }
    expect(narrationPilotApplies(on, 'odyssey', 'original-en', 1)).toBe(true)
    expect(narrationPilotApplies(on, 'odyssey', 'modern-en', 1)).toBe(true)
    expect(narrationPilotApplies(on, 'odyssey', 'modern-da', 1)).toBe(false)
    expect(narrationPilotApplies(on, 'odyssey', 'original-en', 2)).toBe(true)
    expect(narrationPilotApplies(on, 'bible', 'kjv-en', 1)).toBe(true)
    expect(narrationPilotApplies(on, 'ulysses', 'original-en', 1)).toBe(true)
    expect(narrationPilotApplies({ ...DEFAULT_LAB_PREFS, voicePersona: 'female', voicePersonaChosen: true }, 'frankenstein', 'original-en', 1)).toBe(false)
    // Helios is the default: no retained female original is picked for a reader who never chose.
    expect(narrationPilotApplies(DEFAULT_LAB_PREFS, 'frankenstein', 'original-en', 1)).toBe(true)
  })

  it('resolves the shared persona without provider details', () => {
    const voices = [{ key: 'f', label: 'Female', persona: 'female' as const }, { key: 'm', label: 'Male', persona: 'male' as const }]
    expect(resolveNarrationVoice({ ...DEFAULT_LAB_PREFS, voicePersona: 'female', voicePersonaChosen: true }, voices)).toBe('f')
    expect(resolveNarrationVoice(DEFAULT_LAB_PREFS, voices)).toBe('m')
    expect(resolveNarrationVoice(DEFAULT_LAB_PREFS, [])).toBeNull()
    // Helios not offered: the first offered voice narrates, never "unavailable".
    expect(resolveNarrationVoice(DEFAULT_LAB_PREFS, [{ key: 'f', label: 'Ara', persona: 'female' as const }])).toBe('f')
  })
})

describe('Grok production routing', () => {
  it('uses Grok for retained English originals and keeps optional voices separate from Talk', () => {
    expect(narrationPilotApplies(DEFAULT_LAB_PREFS,'frankenstein','original-en',1,'grok')).toBe(true)
    expect(narrationPilotApplies(DEFAULT_LAB_PREFS,'pride-and-prejudice','modern-da',1,'grok')).toBe(false)
    const prefs = {...DEFAULT_LAB_PREFS,audiobookVoice:'orion' as const}
    const voices = [{key:'f',label:'Ara',persona:'female' as const},{key:'m',label:'Helios',persona:'male' as const},{key:'orion',label:'Orion',persona:'male' as const},{key:'eve',label:'Eve',persona:'female' as const}]
    expect(resolveNarrationVoice(prefs,voices)).toBe('orion')
    expect(prefs.voicePersona).toBe(DEFAULT_LAB_PREFS.voicePersona)
  })
  it('narrates a signed-out reader in Ara or Helios, matching a stored Orion or Eve, without changing the choice', () => {
    const voices = [{key:'f',label:'Ara',persona:'female' as const},{key:'m',label:'Helios',persona:'male' as const},{key:'orion',label:'Orion',persona:'male' as const},{key:'eve',label:'Eve',persona:'female' as const}]
    const orion = {...DEFAULT_LAB_PREFS,voicePersona:'female' as const,voicePersonaChosen:true,audiobookVoice:'orion' as const}
    const eve = {...DEFAULT_LAB_PREFS,voicePersona:'male' as const,voicePersonaChosen:true,audiobookVoice:'eve' as const}
    expect(resolveNarrationVoice(orion,voices,{signedIn:false})).toBe('m')
    expect(resolveNarrationVoice(eve,voices,{signedIn:false})).toBe('f')
    expect(orion.audiobookVoice).toBe('orion')
    expect(eve.audiobookVoice).toBe('eve')
    // Signed in (and by default), the stored voice plays.
    expect(resolveNarrationVoice(orion,voices,{signedIn:true})).toBe('orion')
    expect(resolveNarrationVoice(eve,voices)).toBe('eve')
    // Ara and Helios are unchanged for guests.
    expect(resolveNarrationVoice({...DEFAULT_LAB_PREFS,voicePersona:'female',voicePersonaChosen:true},voices,{signedIn:false})).toBe('f')
    expect(resolveNarrationVoice(DEFAULT_LAB_PREFS,voices,{signedIn:false})).toBe('m')
    expect(readerNarrationVoices(voices,false).map(voice => voice.key)).toEqual(['f','m'])
    expect(readerNarrationVoices(voices,true)).toBe(voices)
  })
  it('fails closed to Grok when configuration cannot load', async () => {
    const offline = (async()=>{throw new TypeError('offline')}) as typeof fetch
    expect(await fetchNarrationPilotInfo(offline)).toMatchObject({enabled:false,provider:'grok',voices:[]})
  })
})
describe('narration API client', () => {
  it('sends the displayed text hash with a bearer token and maps the answer', async () => {
    const paragraph = 'Tell me, O _Muse_, of that\ningenious hero.'
    const textHash = await sha256Hex(narrationTextForParagraph(paragraph))
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body))
      expect(body).toEqual({ bookId: 'odyssey', editionKey: 'original-en', chapter: 1, voice: 'a', paragraphs: [{ index: 0, textHash }], mode: 'next' })
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token-1')
      return Response.json({ paragraphs: [{ paragraph: 0, status: 'ready', textHash, chunkCount: 1, readyChunks: 1, chunks: [{ index: 0, wordFrom: 0, wordTo: 8, ready: true, url: '/api/audio-file?path=x', duration: 3, words: null, timingsUsable: false, hash: 'h' }], duration: 3, words: null, timingsUsable: false, source: 'cache' }] })
    }) as unknown as typeof fetch
    const results = await ensureNarration(
      { bookId: 'odyssey', editionKey: 'original-en', chapter: 1, voice: 'a', paragraphs: [{ index: 0, text: paragraph }] },
      { authToken: 'token-1', fetchImpl },
    )
    expect(results[0]).toMatchObject({ status: 'ready', paragraph: 0 })
    expect(fetchImpl).toHaveBeenCalledWith('/api/narration/ensure', expect.objectContaining({ method: 'POST' }))
  })

  it('omits the text hash when prefetching a paragraph whose text it has not loaded', async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body))
      expect(body.paragraphs).toEqual([{ index: 0 }, { index: 1 }])
      expect(body.mode).toBe('all')
      return Response.json({ paragraphs: [] })
    }) as unknown as typeof fetch
    await ensureNarration({ bookId: 'odyssey', editionKey: 'original-en', chapter: 2, voice: 'a', paragraphs: [{ index: 0 }, { index: 1 }], mode: 'all' }, { fetchImpl })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('turns HTTP failures into typed errors and passes aborts through', async () => {
    const request = { bookId: 'odyssey', editionKey: 'original-en', chapter: 1, voice: 'a', paragraphs: [{ index: 0, text: 'x' }] }
    for (const [status, code] of [[401, 'unauthenticated'], [503, 'not_configured'], [429, 'rate_limited'], [500, 'http']] as const) {
      const fetchImpl = (async () => new Response('', { status })) as unknown as typeof fetch
      await expect(ensureNarration(request, { fetchImpl })).rejects.toMatchObject({ code })
    }
    const unavailable = vi.fn(async () => Response.json({ reason: 'rate_limit_unavailable' }, { status: 503 }))
    await expect(ensureNarration(request, { fetchImpl: unavailable })).rejects.toMatchObject({ code: 'http', status: 503 })
    expect(unavailable).toHaveBeenCalledTimes(1)
    const abort = (async () => { throw new DOMException('aborted', 'AbortError') }) as unknown as typeof fetch
    const cancelled = new AbortController()
    cancelled.abort()
    await expect(ensureNarration(request, { fetchImpl: abort, signal: cancelled.signal })).rejects.toHaveProperty('name', 'AbortError')
    // The same failure without a reader cancellation is a timeout, reported as a network error.
    await expect(ensureNarration(request, { fetchImpl: abort })).rejects.toMatchObject({ code: 'network', message: 'timeout' })
    const offline = (async () => { throw new TypeError('Failed to fetch') }) as unknown as typeof fetch
    await expect(ensureNarration(request, { fetchImpl: offline })).rejects.toBeInstanceOf(NarrationEnsureError)
  })

  it('marks this device\'s listening trial used when the Worker says so, and asks for an account either way', async () => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value) } })
    const request = { bookId: 'odyssey', editionKey: 'original-en', chapter: 1, voice: 'f', paragraphs: [{ index: 0, text: 'x' }] }
    const missing = (async () => Response.json({ error: 'Sign in to prepare narration' }, { status: 401 })) as unknown as typeof fetch
    await expect(ensureNarration(request, { fetchImpl: missing })).rejects.toMatchObject({ code: 'unauthenticated' })
    expect(listenTrialUsedToday()).toBe(false)
    const used = (async () => Response.json({ error: 'Sign in to prepare narration', code: LISTEN_TRIAL_USED_CODE }, { status: 401 })) as unknown as typeof fetch
    await expect(ensureNarration(request, { fetchImpl: used })).rejects.toMatchObject({ code: 'unauthenticated' })
    expect(listenTrialUsedToday()).toBe(true)
  })

  it('reports a Modern English chapter still in its original text as modern_pending, with its own copy', async () => {
    const request = { bookId: 'pd-pg-135', editionKey: 'modern-en', chapter: 3, voice: 'a', paragraphs: [{ index: 0, text: 'x' }] }
    const pending = (async () => Response.json({ error: 'Modern English text not ready', reason: 'modern_pending' }, { status: 409 })) as unknown as typeof fetch
    await expect(ensureNarration(request, { fetchImpl: pending })).rejects.toMatchObject({ code: 'modern_pending', status: 409 })
    const otherConflict = (async () => new Response('', { status: 409 })) as unknown as typeof fetch
    await expect(ensureNarration(request, { fetchImpl: otherConflict })).rejects.toMatchObject({ code: 'http', status: 409 })
    expect(narrationFailureMessage('modern_pending')).toMatch(/Modern English/)
  })

  it('reads the pilot info defensively', async () => {
    const ok = (async () => Response.json({ enabled: true, provider: 'fish', model: 's2.1-pro', voices: [{ key: 'a', label: 'Nathan' }, { bad: true }] })) as unknown as typeof fetch
    expect(await fetchNarrationPilotInfo(ok)).toEqual({ enabled: true, reason: undefined, provider: 'fish', model: 's2.1-pro', voices: [{ key: 'a', label: 'Nathan' }] })
    const down = (async () => new Response('', { status: 500 })) as unknown as typeof fetch
    expect(await fetchNarrationPilotInfo(down)).toMatchObject({ enabled: false, reason: 'http_500', voices: [] })
    const offline = (async () => { throw new TypeError('x') }) as unknown as typeof fetch
    expect(await fetchNarrationPilotInfo(offline)).toMatchObject({ enabled: false, reason: 'network' })
  })

  it('has reader-facing copy for every failure reason', () => {
    for (const reason of ['budget_exhausted', 'provider_unavailable', 'provider_auth', 'not_configured', 'unauthenticated', 'text_mismatch', 'validation_failed', 'rate_limited', 'playback', undefined]) {
      expect(narrationFailureMessage(reason).length).toBeGreaterThan(10)
    }
  })
})

it('sends a bounded book-transition identity and hash, never arbitrary spoken text', async () => {
  const text = 'You have completed Ezra. Next book: Nehemiah.'
  const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body))
    expect(body).toMatchObject({ kind: 'book-transition', bookId: 'bible', chapter: 413, nextChapter: 414,
      paragraphs: [{ index: 0, textHash: await sha256Hex(narrationTextForParagraph(text)) }] })
    expect(JSON.stringify(body)).not.toContain('You have completed')
    return Response.json({ paragraphs: [] })
  }) as unknown as typeof fetch
  await ensureNarration({ kind: 'book-transition', bookId: 'bible', editionKey: 'web-en', chapter: 413,
    nextChapter: 414, voice: 'f', paragraphs: [{ index: 0, text }] }, { fetchImpl })
})

it('finishes voice configuration when the response stalls, without leaving loading active', async () => {
  vi.useFakeTimers()
  try {
    const fetchImpl = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    }))
    const pending = fetchNarrationPilotInfo(fetchImpl)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await pending).toMatchObject({ enabled: false, reason: 'timeout', voices: [] })
    expect((await pending).loading).not.toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  } finally { vi.useRealTimers() }
})

describe.each([['library', ensureNarration], ['own book', ensureOwnNarration]] as const)('one request, start to end (%s)', (_name, ask) => {
  afterEach(() => { vi.useRealTimers() })
  const request = { bookId: 'pinocchio', editionKey: 'modern-da', chapter: 29, bookHex: '0'.repeat(24), voice: 'f', paragraphs: [{ index: 0, text: 'A group of words.' }] }
  /** The headers come at once, the answer itself never does. */
  const stuckBody = () => vi.fn(async (_url: unknown, _init?: RequestInit) => ({ status: 200, ok: true, json: () => new Promise(() => {}) }))
  const send = (fetchImpl: ReturnType<typeof stuckBody>, signal?: AbortSignal) => ask(request as never, { authToken: 'token', signal, fetchImpl: fetchImpl as never })
  it('cancelled already: never sent', async () => {
    const fetchImpl = stuckBody()
    await expect(send(fetchImpl, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })
  it('cancelled while the answer is being read: ends, and so does the request', async () => {
    const fetchImpl = stuckBody(), reader = new AbortController()
    const answer = send(fetchImpl, reader.signal)
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalled())
    reader.abort()
    await expect(answer).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetchImpl.mock.calls[0][1]!.signal!.aborted).toBe(true)
  })
  it('the deadline holds while the answer is being read', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const fetchImpl = stuckBody()
    const answer = send(fetchImpl).catch((error: unknown) => error)
    while (!fetchImpl.mock.calls.length) await new Promise(setImmediate)
    await vi.advanceTimersByTimeAsync(NARRATION_ENSURE_TIMEOUT_MS)
    expect(await answer).toMatchObject({ code: 'network', message: 'timeout' })
    expect(fetchImpl.mock.calls[0][1]!.signal!.aborted).toBe(true)
  })
})
it('cancelled while its words are being hashed: never sent', async () => {
  const fetchImpl = vi.fn(), reader = new AbortController()
  const answer = ensureNarration({ bookId: 'pinocchio', editionKey: 'modern-da', chapter: 29, voice: 'f', paragraphs: [{ index: 0, text: 'A group of words.' }] }, { signal: reader.signal, fetchImpl: fetchImpl as never })
  reader.abort()
  await expect(answer).rejects.toMatchObject({ name: 'AbortError' })
  expect(fetchImpl).not.toHaveBeenCalled()
})
