import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGuestSpendHolder, type GuestAiSpendEnv } from './worker/lib/aiSpend'
import { anthropicCostUsd } from './worker/lib/aiUsage'
import { COMPANION_MODEL, RECAP_FAST_MODEL } from './companionModel'
import { RECAP_BRIEF_VERSION, RECAP_PROMPT_VERSION } from './recapSummary'
import type { ChapterText } from './worker/lib/bookRetrieval'
import {
  RECAP_MAX_PASSAGE_CHARS,
  RECAP_MAX_TOKENS,
  RECAP_BRIEF_MAX_TOKENS,
  RECAP_RATE_LIMIT_PER_MINUTE,
  buildRecapPassage,
  elidePassage,
  handleLabRecap,
  parseRecapRequest,
  type RecapCache,
} from './worker/routes/labRecap'

/** Six-paragraph chapter shaped like KJV Proverbs 17, plus its predecessor. */
const proverbs17: ChapterText = {
  number: 645,
  title: 'Proverbs 17',
  paragraphs: [
    '¹ Better is a dry morsel, and quietness therewith, than an house full of sacrifices with strife.',
    '² A wise servant shall have rule over a son that causeth shame.',
    '³ The fining pot is for silver, and the furnace for gold: but the LORD trieth the hearts.',
    '⁴ A wicked doer giveth heed to false lips.',
    '⁵ Whoso mocketh the poor reproacheth his Maker.',
    '⁶ Children\'s children are the crown of old men.',
  ],
}
const proverbs16: ChapterText = { number: 644, title: 'Proverbs 16', paragraphs: ['¹ The preparations of the heart in man.', '² All the ways of a man are clean in his own eyes.'] }

function fakeAssets(chapters: Record<number, ChapterText>) {
  return {
    fetch: async (request: Request) => {
      const path = new URL(request.url).pathname
      if (path.endsWith('/manifest.json')) {
        return Response.json({ chapters: Object.values(chapters).map(chapter => ({ number: chapter.number, title: chapter.title, path: `ch${String(chapter.number).padStart(4, '0')}.json` })) })
      }
      const match = /ch(\d{4})\.json$/.exec(path)
      const chapter = match ? chapters[Number(match[1])] : undefined
      return chapter ? Response.json(chapter) : new Response('not found', { status: 404 })
    },
  }
}

function fakeCache(): RecapCache & { entries: Map<string, string> } {
  const entries = new Map<string, string>()
  return {
    entries,
    match: async (request: Request) => {
      const body = entries.get(request.url)
      return body === undefined ? undefined : new Response(body, { headers: { 'Content-Type': 'application/json' } })
    },
    put: async (request: Request, response: Response) => { entries.set(request.url, await response.text()) },
  }
}

function makeContext() {
  const pending: Promise<unknown>[] = []
  return { ctx: { waitUntil: (promise: Promise<unknown>) => { pending.push(promise) } } as unknown as ExecutionContext, pending }
}

function recapRequest(body: unknown, init: RequestInit = {}) {
  return new Request('https://tinct.app/api/lab-recap', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7', ...(init.headers || {}) },
    ...init,
  })
}

function anthropicOk(text: string, usage = { input_tokens: 700, output_tokens: 120 }) {
  return vi.fn(async () => Response.json({ model: COMPANION_MODEL, stop_reason: 'end_turn', content: [{ type: 'text', text }], usage }))
}

const env = { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: fakeAssets({ 645: proverbs17, 644: proverbs16 }) }
const allow = async () => true
const place = { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 645, paragraphIndex: 3, bookTitle: 'The Bible' }

const spend = async () => ({ release: async () => {}, settle: async () => {} })

describe('parseRecapRequest', () => {
  it('accepts a well-formed place and normalises the optional fields', () => {
    expect(parseRecapRequest(place)).toEqual({ ...place, completed: false, previousChapterNumber: null, brief: false })
    expect(parseRecapRequest({ ...place, brief: true })).toMatchObject({ brief: true })
    expect(parseRecapRequest({ ...place, completed: true, previousChapterNumber: 644, bookTitle: '  The Bible  ' })).toMatchObject({ completed: true, previousChapterNumber: 644, bookTitle: 'The Bible' })
  })

  it('rejects malformed places and ignores a previous chapter that is not the one before', () => {
    expect(parseRecapRequest(null)).toBeNull()
    expect(parseRecapRequest({ ...place, bookId: '../etc' })).toBeNull()
    expect(parseRecapRequest({ ...place, chapterNumber: 0 })).toBeNull()
    expect(parseRecapRequest({ ...place, paragraphIndex: -1 })).toBeNull()
    expect(parseRecapRequest({ ...place, paragraphIndex: 2.5 })).toBeNull()
    expect(parseRecapRequest({ ...place, previousChapterNumber: 600 })).toMatchObject({ previousChapterNumber: null })
    expect(parseRecapRequest({ ...place, bookTitle: 'x'.repeat(500) })!.bookTitle).toHaveLength(120)
  })
})

describe('buildRecapPassage', () => {
  it('cuts the chapter at the reader\'s paragraph and never includes what lies beyond', () => {
    const passage = buildRecapPassage({ chapter: proverbs17, throughParagraph: 2, previous: null })
    expect(passage).toContain('Proverbs 17')
    expect(passage).toContain('trieth the hearts')
    expect(passage).not.toContain('false lips')
    expect(passage).not.toContain('crown of old men')
  })

  it('prepends the whole previous chapter when in scope', () => {
    const passage = buildRecapPassage({ chapter: proverbs17, throughParagraph: 0, previous: proverbs16 })
    expect(passage.indexOf('Proverbs 16')).toBeLessThan(passage.indexOf('Proverbs 17'))
    expect(passage).toContain('clean in his own eyes')
    expect(passage).toContain('dry morsel')
    expect(passage).not.toContain('wise servant')
  })

  it('elides the middle of an over-long passage, keeping the opening and the most recent part', () => {
    const text = `${'a'.repeat(10_000)}MIDDLE${'z'.repeat(10_000)}`
    const elided = elidePassage(text)
    expect(elided.length).toBeLessThanOrEqual(RECAP_MAX_PASSAGE_CHARS)
    expect(elided.startsWith('aaaa')).toBe(true)
    expect(elided.endsWith('zzzz')).toBe(true)
    expect(elided).not.toContain('MIDDLE')
    expect(elided).toContain('left out')
  })
})

describe('POST /api/lab-recap', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('rejects non-POST, missing config and malformed bodies before any upstream call', async () => {
    const { ctx } = makeContext()
    const fetchAnthropic = vi.fn()
    expect((await handleLabRecap(new Request('https://tinct.app/api/lab-recap'), env, ctx, allow, { holdGuestSpend: spend,  cache: null, fetchAnthropic })).status).toBe(405)
    expect((await handleLabRecap(recapRequest(place), { ASSETS: env.ASSETS }, ctx, allow, { holdGuestSpend: spend,  cache: null, fetchAnthropic })).status).toBe(503)
    expect((await handleLabRecap(recapRequest({ ...place, paragraphIndex: 'three' }), env, ctx, allow, { holdGuestSpend: spend,  cache: null, fetchAnthropic })).status).toBe(400)
    expect((await handleLabRecap(new Request('https://tinct.app/api/lab-recap', { method: 'POST', body: '{nope' }), env, ctx, allow, { holdGuestSpend: spend,  cache: null, fetchAnthropic })).status).toBe(400)
    expect(fetchAnthropic).not.toHaveBeenCalled()
  })

  it('rate-limits by IP with the recap ceiling', async () => {
    const { ctx } = makeContext()
    const rateLimit = vi.fn(async () => false)
    const response = await handleLabRecap(recapRequest(place), env, ctx, rateLimit, { holdGuestSpend: spend,  cache: null, fetchAnthropic: vi.fn() })
    expect(response.status).toBe(429)
    expect(rateLimit).toHaveBeenCalledWith('lab-recap:203.0.113.7', undefined, RECAP_RATE_LIMIT_PER_MINUTE)
  })

  it('returns 404 when the edition has no such chapter', async () => {
    const { ctx } = makeContext()
    const response = await handleLabRecap(recapRequest({ ...place, chapterNumber: 9000 }), env, ctx, allow, { holdGuestSpend: spend,  cache: null, fetchAnthropic: vi.fn() })
    expect(response.status).toBe(404)
  })

  it('summarises the chapter through the reader\'s paragraph with the companion model at low effort', async () => {
    const { ctx, pending } = makeContext()
    const cache = fakeCache()
    const fetchAnthropic = anthropicOk('The proverbs so far prize a quiet home over a house full of strife, a wise servant over a shameful son, and the LORD\'s testing of hearts over the refining of silver and gold.')
    const response = await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache, fetchAnthropic })
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data).toEqual({
      summary: expect.stringMatching(/^The proverbs so far/),
      coverage: { chapterNumber: 645, throughParagraph: 3, paragraphCount: 6, complete: false, fromChapterNumber: null },
      model: COMPANION_MODEL,
      version: RECAP_PROMPT_VERSION,
      cached: false,
    })
    expect(fetchAnthropic).toHaveBeenCalledTimes(1)
    const [payload, apiKey] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>, string]
    expect(apiKey).toBe('anthropic-key')
    expect(payload.model).toBe(COMPANION_MODEL)
    expect(payload.max_tokens).toBe(RECAP_MAX_TOKENS)
    expect(payload.output_config).toEqual({ effort: 'low' })
    expect(payload).not.toHaveProperty('thinking')
    expect(payload).not.toHaveProperty('temperature')
    expect(String(payload.system)).toMatch(/Do not go beyond it/)
    const user = (payload.messages as Array<{ role: string; content: string }>)[0]
    expect(user.role).toBe('user')
    expect(user.content).toContain('The Bible, Proverbs 17')
    expect(user.content).toContain('stopped part-way through Proverbs 17')
    expect(user.content).toContain('false lips')
    expect(user.content).not.toContain('mocketh the poor')
    await Promise.all(pending)
    expect(cache.entries.size).toBe(1)
    expect([...cache.entries.keys()][0]).toBe(`https://tinct.app/__lab-recap/${RECAP_PROMPT_VERSION}/bible/kjv-en/645/645/3`)
  })

  it('a brief request (Catch me up) uses the fast model, a 40-word prompt and its own cache key', async () => {
    const { ctx, pending } = makeContext()
    const cache = fakeCache()
    const fetchAnthropic = anthropicOk('The proverbs so far prize a quiet home over strife.')
    const response = await handleLabRecap(recapRequest({ ...place, brief: true }), env, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
    expect(response.status).toBe(200)
    const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>, string]
    expect(payload.model).toBe(RECAP_FAST_MODEL)
    expect(payload.max_tokens).toBe(RECAP_BRIEF_MAX_TOKENS)
    // The small model (1 Jan 2027): effort low, thinking off, the entry tool named.
    expect(payload).toMatchObject({ output_config: { effort: 'low' }, thinking: { type: 'disabled' }, tool_choice: { type: 'tool', name: 'write_entry' } })
    expect(String(payload.system)).toMatch(/at most 40 words/)
    expect(String(payload.system)).toMatch(/Do not go beyond it/)
    await Promise.all(pending)
    expect([...cache.entries.keys()][0]).toBe(`https://tinct.app/__lab-recap/${RECAP_BRIEF_VERSION}/${RECAP_PROMPT_VERSION}/bible/kjv-en/645/645/3`)
  })

  describe('Catch me up: a chapter with nothing read but its heading (Frankenstein, Letter 4)', () => {
    const narrative = 'So strange an accident has happened to us that I cannot forbear recording it, although it is very probable that you will see me before these papers can come into your possession.'
    const letter4: ChapterText = {
      number: 4,
      title: 'Letter 4',
      paragraphs: ['_To Mrs. Saville, England._', 'August 5th, 17—.', ...Array.from({ length: 37 }, () => narrative)],
    }
    const frankensteinEnv = { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: fakeAssets({ 4: letter4 }) }
    const atStart = { bookId: 'frankenstein', editionKey: 'original-en', chapterNumber: 4, paragraphIndex: 1, bookTitle: 'Frankenstein', brief: true }
    const complaint = 'I need to see the actual content of Letter 4 to write an accurate summary. The passage provided only shows the heading "Letter 4" and the salutation "To Mrs. Saville, England." but contains no narrative or content beyond that. Could you provide the full text of the passage where the reader stopped?'
    const toolAnswer = (input: Record<string, unknown>) => vi.fn(async () => Response.json({
      model: RECAP_FAST_MODEL, stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'toolu_1', name: 'write_entry', input }], usage: { input_tokens: 400, output_tokens: 30 },
    }))

    it('answers an empty entry without a model call or a cache write when only the heading lines are covered', async () => {
      const { ctx, pending } = makeContext()
      const cache = fakeCache()
      const fetchAnthropic = vi.fn()
      // Paragraph 4 of a 39-paragraph chapter is bucketed down to paragraph 0: still only the address line.
      for (const paragraphIndex of [0, 1, 4]) {
        const response = await handleLabRecap(recapRequest({ ...atStart, paragraphIndex }), frankensteinEnv, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
        expect(response.status).toBe(200)
        expect(await response.json()).toMatchObject({ summary: '', empty: true, coverage: { chapterNumber: 4, complete: false } })
      }
      await Promise.all(pending)
      expect(fetchAnthropic).not.toHaveBeenCalled()
      expect(cache.entries.size).toBe(0)
    })

    it('asks for a structured entry once there is narrative, and shows the summary field', async () => {
      const { ctx, pending } = makeContext()
      const cache = fakeCache()
      const fetchAnthropic = toolAnswer({ nothing_to_summarise: false, summary: 'Walton records a strange accident in the ice.' })
      const response = await handleLabRecap(recapRequest({ ...atStart, paragraphIndex: 5 }), frankensteinEnv, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
      expect(await response.json()).toMatchObject({ summary: 'Walton records a strange accident in the ice.', cached: false })
      const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
      expect(payload.tool_choice).toEqual({ type: 'tool', name: 'write_entry' })
      expect((payload.tools as Array<{ name: string; input_schema: { required: string[] } }>)[0]).toMatchObject({ name: 'write_entry', input_schema: { required: ['nothing_to_summarise', 'summary'] } })
      expect(String(payload.system)).toMatch(/nothing_to_summarise to true/)
      expect(String(payload.system)).toMatch(/Never ask for more text/)
      await Promise.all(pending)
      expect(cache.entries.size).toBe(1)
    })

    it('returns an empty entry, uncached, when the model says there is nothing to summarise', async () => {
      const { ctx, pending } = makeContext()
      const cache = fakeCache()
      for (const fetchAnthropic of [toolAnswer({ nothing_to_summarise: true, summary: '' }), toolAnswer({ nothing_to_summarise: false, summary: complaint }), anthropicOk(complaint)]) {
        const response = await handleLabRecap(recapRequest({ ...atStart, paragraphIndex: 5 }), frankensteinEnv, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
        expect(response.status).toBe(200)
        const data = await response.json() as { summary: string; empty?: boolean }
        expect(data).toMatchObject({ summary: '', empty: true })
        expect(fetchAnthropic).toHaveBeenCalledOnce()
      }
      await Promise.all(pending)
      expect(cache.entries.size).toBe(0)
    })

    it('a cut-off structured answer is a failure, not an entry', async () => {
      const { ctx } = makeContext()
      const cutOff = vi.fn(async () => Response.json({ stop_reason: 'max_tokens', content: [{ type: 'tool_use', name: 'write_entry', input: { summary: 'Walton rec' } }] }))
      expect((await handleLabRecap(recapRequest({ ...atStart, paragraphIndex: 5 }), frankensteinEnv, ctx, allow, { holdGuestSpend: spend, cache: null, fetchAnthropic: cutOff })).status).toBe(502)
    })

    it('skips a cached complaint and replaces it with a real summary', async () => {
      const { ctx, pending } = makeContext()
      const cache = fakeCache()
      const key = `https://tinct.app/__lab-recap/${RECAP_BRIEF_VERSION}/${RECAP_PROMPT_VERSION}/frankenstein/original-en/4/4/5`
      cache.entries.set(key, JSON.stringify({ summary: complaint, coverage: {}, model: 'x', version: RECAP_PROMPT_VERSION, cached: false }))
      const fetchAnthropic = toolAnswer({ nothing_to_summarise: false, summary: 'Walton records a strange accident in the ice.' })
      const response = await handleLabRecap(recapRequest({ ...atStart, paragraphIndex: 5 }), frankensteinEnv, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
      expect(await response.json()).toMatchObject({ summary: 'Walton records a strange accident in the ice.', cached: false })
      expect(fetchAnthropic).toHaveBeenCalledOnce()
      await Promise.all(pending)
      expect(JSON.parse(cache.entries.get(key)!)).toMatchObject({ summary: 'Walton records a strange accident in the ice.' })
    })

    it('the full "so far" never shows or caches a reply about the passage, and keeps its free-text call', async () => {
      const { ctx, pending } = makeContext()
      const cache = fakeCache()
      const fetchAnthropic = anthropicOk(complaint)
      const response = await handleLabRecap(recapRequest({ ...atStart, brief: false, paragraphIndex: 1 }), frankensteinEnv, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
      expect(await response.json()).toMatchObject({ summary: '', empty: true })
      const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
      expect(payload).not.toHaveProperty('tools')
      expect(payload.output_config).toEqual({ effort: 'low' })
      await Promise.all(pending)
      expect(cache.entries.size).toBe(0)
    })
  })

  it('serves a cached summary without calling the model', async () => {
    const { ctx, pending } = makeContext()
    const cache = fakeCache()
    const first = anthropicOk('First summary.')
    await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache, fetchAnthropic: first })
    await Promise.all(pending)
    const second = vi.fn()
    const response = await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache, fetchAnthropic: second })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ summary: 'First summary.', cached: true })
    expect(second).not.toHaveBeenCalled()
  })

  it('covers the whole chapter when finished and the previous chapter when asked', async () => {
    const { ctx } = makeContext()
    const fetchAnthropic = anthropicOk('Both chapters so far.')
    const response = await handleLabRecap(recapRequest({ ...place, paragraphIndex: 0, chapterNumber: 645, previousChapterNumber: 644 }), env, ctx, allow, { holdGuestSpend: spend,  cache: null, fetchAnthropic })
    expect(await response.json()).toMatchObject({ coverage: { chapterNumber: 645, throughParagraph: 0, complete: false, fromChapterNumber: 644 } })
    const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    const content = (payload.messages as Array<{ content: string }>)[0].content
    expect(content).toContain('Proverbs 16')
    expect(content).toContain('clean in his own eyes')
    expect(content).toContain('dry morsel')
    expect(content).not.toContain('wise servant')
    expect(content).toContain('same sitting')

    const finished = await handleLabRecap(recapRequest({ ...place, paragraphIndex: 1, completed: true }), env, ctx, allow, { holdGuestSpend: spend,  cache: null, fetchAnthropic: anthropicOk('All of it.') })
    expect(await finished.json()).toMatchObject({ coverage: { throughParagraph: 5, complete: true, fromChapterNumber: null } })
  })

  it('reports upstream failures, refusals and empty answers as 502 without caching', async () => {
    const { ctx, pending } = makeContext()
    const cache = fakeCache()
    const failing = vi.fn(async () => Response.json({ error: 'overloaded' }, { status: 529 }))
    expect((await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache, fetchAnthropic: failing })).status).toBe(502)
    const refusing = vi.fn(async () => Response.json({ stop_reason: 'refusal', content: [{ type: 'text', text: 'no' }] }))
    expect((await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache, fetchAnthropic: refusing })).status).toBe(502)
    const empty = vi.fn(async () => Response.json({ stop_reason: 'end_turn', content: [] }))
    expect((await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache, fetchAnthropic: empty })).status).toBe(502)
    const throwing = vi.fn(async () => { throw new Error('network') })
    expect((await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache, fetchAnthropic: throwing })).status).toBe(502)
    await Promise.all(pending)
    expect(cache.entries.size).toBe(0)
  })

  it('never reaches api.anthropic.com from tests: the default transport is only used when no fake is injected', async () => {
    const globalFetch = vi.fn(async () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'via global fetch' }] }))
    vi.stubGlobal('fetch', globalFetch)
    const { ctx } = makeContext()
    const response = await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend: spend,  cache: null })
    expect(await response.json()).toMatchObject({ summary: 'via global fetch' })
    const [url, init] = globalFetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('anthropic-key')
  })
})

it('uses a prepared account recap without a model call, but never one beyond the current place',async()=>{
 const {ctx}=makeContext(), fetchAnthropic=anthropicOk('Fresh current passage.')
 const payload={summary:'Prepared passage.',model:'mock',version:RECAP_PROMPT_VERSION,cached:false,coverage:{chapterNumber:645,throughParagraph:3,paragraphCount:6,complete:false,fromChapterNumber:null}}
 const prepared=vi.fn(async()=>payload)
 const response=await handleLabRecap(recapRequest(place),env,ctx,allow,{ holdGuestSpend: spend, cache: null,fetchAnthropic,prepared})
 expect(await response.json()).toMatchObject({summary:'Prepared passage.',cached:true})
 expect(fetchAnthropic).not.toHaveBeenCalled()
 await handleLabRecap(recapRequest({...place,paragraphIndex:1}),env,ctx,allow,{ holdGuestSpend: spend, cache: null,fetchAnthropic,prepared})
 expect(fetchAnthropic).toHaveBeenCalledOnce()
})

describe('signed-out AI ceiling', () => {
  it('answers calmly without a model call when the ceiling is spent or unavailable', async () => {
    const { ctx } = makeContext()
    const fetchAnthropic = vi.fn()
    for (const holdGuestSpend of [async () => null, undefined]) {
      const response = await handleLabRecap(recapRequest(place), env, ctx, allow, { holdGuestSpend, cache: null, fetchAnthropic })
      expect(response.status).toBe(503)
      expect(await response.json()).toMatchObject({ error: { type: 'ai_resting' } })
    }
    expect(fetchAnthropic).not.toHaveBeenCalled()
  })

  // Real-cost settlement (9 Dec 2026): the hold keeps only what the call really cost.
  function coordinator() {
    const released: number[] = []
    let reserved = 0
    const ns = { getByName: () => ({
      reserve: async (_day: string, units: number) => { reserved += units; return true },
      release: async (_day: string, units: number) => { released.push(units) },
    }) }
    return { env: { ...env, USAGE_COORDINATOR: ns } as typeof env & GuestAiSpendEnv, released, reserved: () => reserved }
  }

  it('settles a finished call to its metered cost: the estimate minus the real cost goes back', async () => {
    const { ctx, pending } = makeContext()
    const day = coordinator()
    const usage = { input_tokens: 700, output_tokens: 120 }
    const response = await handleLabRecap(recapRequest(place), day.env, ctx, allow, { holdGuestSpend: createGuestSpendHolder(day.env), cache: null, fetchAnthropic: anthropicOk('So far, a proverb.', usage) })
    expect(response.status).toBe(200)
    await Promise.all(pending)
    const actual = Math.ceil(anthropicCostUsd(COMPANION_MODEL, usage) * 1_000_000)
    expect(day.released).toEqual([day.reserved() - actual])
  })

  it('gives the whole hold back when the call fails before any usage', async () => {
    const { ctx, pending } = makeContext()
    const day = coordinator()
    const failing = vi.fn(async () => { throw new Error('network') })
    expect((await handleLabRecap(recapRequest(place), day.env, ctx, allow, { holdGuestSpend: createGuestSpendHolder(day.env), cache: null, fetchAnthropic: failing })).status).toBe(502)
    await Promise.all(pending)
    expect(day.released).toEqual([day.reserved()])
  })

  it('names the cause: a full day, no ceiling to check, a provider budget or a provider rate limit', async () => {
    const { ctx } = makeContext()
    const cause = async (deps: Parameters<typeof handleLabRecap>[4]) => ((await (await handleLabRecap(recapRequest(place), env, ctx, allow, { cache: null, ...deps })).json()) as { error: { cause: string } }).error.cause
    expect(await cause({ holdGuestSpend: async (_units, onRefused) => { onRefused?.('guest_ceiling'); return null }, fetchAnthropic: vi.fn() })).toBe('guest_ceiling')
    expect(await cause({ holdGuestSpend: createGuestSpendHolder({}), fetchAnthropic: vi.fn() })).toBe('ceiling_unavailable')
    expect(await cause({ holdGuestSpend: async () => { throw new Error('coordinator') }, fetchAnthropic: vi.fn() })).toBe('ceiling_unavailable')
    expect(await cause({ holdGuestSpend: spend, fetchAnthropic: vi.fn(async () => new Response('{}', { status: 402 })) })).toBe('provider_budget')
    expect(await cause({ holdGuestSpend: spend, fetchAnthropic: vi.fn(async () => new Response('{}', { status: 429 })) })).toBe('provider_rate_limit')
  })
})

describe('the "so far" summary in the reader\'s language (Danish step 1, 1 Dec 2026)', () => {
  const danishEnv = { ANTHROPIC_API_KEY: 'anthropic-key', ASSETS: fakeAssets({ 645: proverbs17, 644: proverbs16 }) }
  const danishPlace = { bookId: 'apology', editionKey: 'modern-da', chapterNumber: 645, paragraphIndex: 3, bookTitle: 'Forsvarstalen' }

  it('a Danish edition is summarised in Danish (brief and full), under its own key; English is unchanged', async () => {
    const { ctx, pending } = makeContext()
    const cache = fakeCache()
    const fetchAnthropic = anthropicOk('Sokrates taler.')
    await handleLabRecap(recapRequest(danishPlace), danishEnv, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
    await handleLabRecap(recapRequest({ ...danishPlace, editionKey: 'modern-en' }), danishEnv, ctx, allow, { holdGuestSpend: spend, cache, fetchAnthropic })
    const [danish] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    const [english] = fetchAnthropic.mock.calls[1] as unknown as [Record<string, unknown>]
    expect(String(danish.system)).toContain('one paragraph of plain declarative Danish in the present tense')
    expect(String(danish.system)).toContain('Reply language: Danish.')
    expect(String(english.system)).toContain('plain declarative English')
    expect(String(english.system)).not.toContain('Reply language:')
    await Promise.all(pending)
    const keys = [...cache.entries.keys()]
    expect(keys[0]).toMatch(new RegExp(`/__lab-recap/${RECAP_PROMPT_VERSION}/apology/modern-da/645/645/\\d+/reply-da$`))
    expect(keys[1]).toMatch(new RegExp(`/__lab-recap/${RECAP_PROMPT_VERSION}/apology/modern-en/645/645/\\d+$`))
  })

  it('Sprog rides in ai.replyLanguage; a summary in another language never takes a prepared (English) recap', async () => {
    expect(parseRecapRequest({ ...place, ai: { replyLanguage: 'da' } })).toMatchObject({ replyLanguage: 'da' })
    expect(parseRecapRequest({ ...place, ai: { replyLanguage: 'fr' } })).not.toHaveProperty('replyLanguage')
    const { ctx } = makeContext()
    const fetchAnthropic = anthropicOk('Ordsprog om visdom.')
    const payload = { summary: 'Prepared passage.', model: 'mock', version: RECAP_PROMPT_VERSION, cached: false, coverage: { chapterNumber: 645, throughParagraph: 3, paragraphCount: 6, complete: false, fromChapterNumber: null } }
    const prepared = vi.fn(async () => payload)
    const response = await handleLabRecap(recapRequest({ ...place, ai: { replyLanguage: 'da' } }), env, ctx, allow, { holdGuestSpend: spend, cache: null, fetchAnthropic, prepared })
    expect(await response.json()).toMatchObject({ summary: 'Ordsprog om visdom.' })
    expect(prepared).not.toHaveBeenCalled()
    const [sent] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    expect(String(sent.system)).toContain('Reply language: Danish.')
  })
})
