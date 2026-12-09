import { afterEach, describe, expect, it, vi } from 'vitest'
import { RECAP_FAST_MODEL } from './companionModel'
import { CHAPTER_NOTES_PROMPT_VERSIONS, chapterNotesCacheKey } from './chapterNotes'
import { CATCH_UP_PROMPT_VERSION, catchUpBookKey, catchUpCacheKey } from './catchUp'
import { recapCacheKey } from './recapSummary'
import { resetBookRetrievalCache, type ChapterText } from './worker/lib/bookRetrieval'
import { chapterNotesShareable, r2SharedCardStore, sharedCardPath, sharedCardStore, type SharedCardStore } from './worker/lib/sharedAiCards'
import { handleLabChapterNotes } from './worker/routes/labChapterNotes'
import { handleLabCatchUp, parseStoredCatchUpRequest } from './worker/routes/labCatchUp'
import { handleLabRecap, type RecapCache } from './worker/routes/labRecap'
import { fakeUserBooksBucket } from './worker/fakeUserBooksBucket'

/**
 * The durable shared store (worker/lib/sharedAiCards.ts): edge cache → R2 → model, a new card written to both, the
 * same key as the edge cache, and nothing personal in it. The model and R2 are stubbed; nothing leaves the process.
 */

/** A two-part novel: Part 1 = ch 1–2, Part 2 = ch 3–4. */
const chapters: Record<number, ChapterText> = {
  1: { number: 1, title: 'Part 1, Chapter 1', paragraphs: ['Anna arrives at the station.', 'The snow is falling.', 'A guard is killed.'] },
  2: { number: 2, title: 'Part 1, Chapter 2', paragraphs: ['Levin mows the field.'] },
  3: { number: 3, title: 'Part 2, Chapter 1', paragraphs: ['The races begin.'] },
  4: { number: 4, title: 'Part 2, Chapter 2', paragraphs: ['Vronsky falls from his horse.'] },
}
function fakeAssets() {
  return { fetch: async (request: Request) => {
    const path = new URL(request.url).pathname
    if (path.startsWith('/data/catch-up/')) return new Response('not found', { status: 404 })
    if (path.endsWith('/manifest.json')) return Response.json({ chapters: Object.values(chapters).map(c => ({ number: c.number, title: c.title, path: `ch${String(c.number).padStart(4, '0')}.json` })) })
    const match = /ch(\d{4})\.json$/.exec(path)
    const chapter = match ? chapters[Number(match[1])] : undefined
    return chapter ? Response.json(chapter) : new Response('not found', { status: 404 })
  } }
}
/** One datacenter's edge cache: a new one is another datacenter, or this one after eviction. */
function fakeCache(): RecapCache & { entries: Map<string, string> } {
  const entries = new Map<string, string>()
  return { entries, match: async (r: Request) => { const b = entries.get(r.url); return b === undefined ? undefined : new Response(b) }, put: async (r: Request, res: Response) => { entries.set(r.url, await res.text()) } }
}
function memoryStore(): SharedCardStore & { objects: Map<string, unknown>; gets: string[] } {
  const objects = new Map<string, unknown>(), gets: string[] = []
  const get = async (path: string) => { gets.push(path); return objects.has(path) ? structuredClone(objects.get(path)) : null }
  return {
    objects, gets, get,
    put: async (path, value) => { objects.set(path, structuredClone(value)) },
    update: async (path, change) => { const next = change(objects.has(path) ? structuredClone(objects.get(path)) : null); if (next !== null) objects.set(path, structuredClone(next)) },
  }
}
function context() {
  const pending: Promise<unknown>[] = []
  return { ctx: { waitUntil: (p: Promise<unknown>) => { pending.push(p) } } as unknown as ExecutionContext, settle: () => Promise.all(pending) }
}
const post = (route: string, body: unknown) => new Request(`https://tinct.app${route}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' } })
const beatsJson = JSON.stringify({ beats: [{ title: 'Arrival', text: 'Anna arrives at the station.' }, { title: 'Snow', text: 'The snow falls on the platform.' }] })
const notesModel = () => vi.fn(async () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: beatsJson }], usage: { input_tokens: 500, output_tokens: 60 } }))
const entryModel = (summary: string) => vi.fn(async () => Response.json({ model: RECAP_FAST_MODEL, stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'toolu_1', name: 'write_entry', input: { nothing_to_summarise: false, summary } }], usage: { input_tokens: 300, output_tokens: 30 } }))
const recapModel = (text: string) => vi.fn(async () => Response.json({ model: 'claude-sonnet-5', stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 700, output_tokens: 120 } }))
const env = { ANTHROPIC_API_KEY: 'k', ASSETS: fakeAssets() }
const allow = async () => true
/** A granted guest-ceiling hold (lib/aiSpend.ts), settled or released by the route. */
const hold = async () => ({ release: async () => {}, settle: async () => {} })
afterEach(() => resetBookRetrievalCache())

describe('the shared store', () => {
  it('keeps a card under ai-cards/<route>/<the edge cache key>.json, so a prompt-version bump retires it', () => {
    const key = chapterNotesCacheKey({ bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 3, kind: 'end' })
    expect(sharedCardPath('chapter-notes', key)).toBe(`ai-cards/chapter-notes/${CHAPTER_NOTES_PROMPT_VERSIONS.end}/bible/kjv-en/3/end/all.json`)
    // Six or more segments: the public audio route (at most four) can never serve one.
    expect(sharedCardPath('catch-up', catchUpCacheKey({ bookId: 'b', editionKey: 'e', unitId: 'ch-1' })).split('/').length).toBeGreaterThan(4)
  })

  it('round-trips JSON through an R2 bucket, and is absent without AUDIO_BUCKET', async () => {
    const { bucket } = fakeUserBooksBucket()
    const store = r2SharedCardStore(bucket)
    await store.put('ai-cards/x.json', { beats: [{ title: 'A', text: 'B.' }] })
    expect(await store.get('ai-cards/x.json')).toEqual({ beats: [{ title: 'A', text: 'B.' }] })
    expect(await store.get('ai-cards/missing.json')).toBeNull()
    expect(sharedCardStore({})).toBeNull()
    expect(sharedCardStore({ AUDIO_BUCKET: bucket })).not.toBeNull()
  })

  it('shares cards with a shared length or language, never ones with the reader\'s own instructions', () => {
    expect(chapterNotesShareable(undefined)).toBe(true)
    expect(chapterNotesShareable({ length: 'standard', row: 'summary' })).toBe(true)
    expect(chapterNotesShareable({ replyLanguage: 'da' })).toBe(true)
    expect(chapterNotesShareable({ length: 'brief', instructions: ['Write like a pirate.'] })).toBe(false)
  })
})

describe('chapter notes: edge cache → shared store → model', () => {
  const body = { bookId: 'anna', editionKey: 'original-en', chapterNumber: 1, kind: 'end', ai: { length: 'standard', row: 'summary' } }

  it('a card written in one datacenter is served from the store in another, with no model call, and refills its edge cache', async () => {
    const store = memoryStore(), model = notesModel()
    const first = context()
    const made = await handleLabChapterNotes(post('/api/lab-chapter-notes', body), env, first.ctx, allow, { cache: fakeCache(), store, fetchAnthropic: model, holdGuestSpend: hold })
    expect(await made.json()).toMatchObject({ source: 'model' })
    await first.settle()
    const key = chapterNotesCacheKey({ ...body, kind: 'end', through: null, ai: { length: 'standard', row: 'summary' } })
    expect([...store.objects.keys()]).toEqual([sharedCardPath('chapter-notes', key)])
    expect(store.objects.get(sharedCardPath('chapter-notes', key))).toEqual({ beats: JSON.parse(beatsJson).beats })

    const elsewhere = fakeCache(), second = context()
    const reserve = vi.fn(hold)
    const served = await handleLabChapterNotes(post('/api/lab-chapter-notes', body), env, second.ctx, allow, { cache: elsewhere, store, fetchAnthropic: model, holdGuestSpend: reserve })
    expect(await served.json()).toMatchObject({ source: 'store', beats: JSON.parse(beatsJson).beats })
    expect(model).toHaveBeenCalledTimes(1)
    // Stored cards cost nothing: no reservation against the daily ceiling.
    expect(reserve).not.toHaveBeenCalled()
    await second.settle()
    expect([...elsewhere.entries.keys()][0]).toContain(`/__lab-chapter-notes/${key}`)
  })

  it('an edge-cache hit never reads the store', async () => {
    const store = memoryStore(), cache = fakeCache(), model = notesModel(), first = context()
    await handleLabChapterNotes(post('/api/lab-chapter-notes', body), env, first.ctx, allow, { cache, store, fetchAnthropic: model, holdGuestSpend: hold })
    await first.settle()
    store.gets.length = 0
    const again = await handleLabChapterNotes(post('/api/lab-chapter-notes', body), env, context().ctx, allow, { cache, store, fetchAnthropic: model, holdGuestSpend: hold })
    expect(await again.json()).toMatchObject({ source: 'cache' })
    expect(store.gets).toEqual([])
  })

  it('a card with the reader\'s own instructions is neither read from nor written to the shared store', async () => {
    const store = memoryStore(), model = notesModel(), first = context()
    const personal = { ...body, ai: { length: 'standard', row: 'summary', instructions: ['Mention the trains.'] } }
    await handleLabChapterNotes(post('/api/lab-chapter-notes', personal), env, first.ctx, allow, { cache: null, store, fetchAnthropic: model, holdGuestSpend: hold })
    await first.settle()
    expect(store.objects.size).toBe(0)
    expect(store.gets).toEqual([])
  })

  it('a store that fails is a miss: the card is still written and returned', async () => {
    const broken: SharedCardStore = { get: async () => { throw new Error('r2 down') }, put: async () => { throw new Error('r2 down') }, update: async () => { throw new Error('r2 down') } }
    const first = context()
    const response = await handleLabChapterNotes(post('/api/lab-chapter-notes', body), env, first.ctx, allow, { cache: null, store: broken, fetchAnthropic: notesModel(), holdGuestSpend: hold })
    expect(response.status).toBe(200)
    await expect(first.settle()).resolves.toBeDefined()
  })

  it('a stored card that is not a card is skipped and replaced', async () => {
    const store = memoryStore(), model = notesModel(), first = context()
    const key = chapterNotesCacheKey({ ...body, kind: 'end', through: null, ai: { length: 'standard', row: 'summary' } })
    store.objects.set(sharedCardPath('chapter-notes', key), { beats: 'nonsense' })
    const response = await handleLabChapterNotes(post('/api/lab-chapter-notes', body), env, first.ctx, allow, { cache: null, store, fetchAnthropic: model, holdGuestSpend: hold })
    expect(await response.json()).toMatchObject({ source: 'model' })
    await first.settle()
    expect(store.objects.get(sharedCardPath('chapter-notes', key))).toEqual({ beats: JSON.parse(beatsJson).beats })
  })

  it('the default store is the Worker\'s AUDIO_BUCKET', async () => {
    const { bucket } = fakeUserBooksBucket(), first = context()
    await handleLabChapterNotes(post('/api/lab-chapter-notes', body), { ...env, AUDIO_BUCKET: bucket }, first.ctx, allow, { cache: null, fetchAnthropic: notesModel(), holdGuestSpend: hold })
    await first.settle()
    const key = chapterNotesCacheKey({ ...body, kind: 'end', through: null, ai: { length: 'standard', row: 'summary' } })
    expect(await bucket.head(sharedCardPath('chapter-notes', key))).not.toBeNull()
  })
})

describe('catch-up and the whole book\'s Summary', () => {
  const unit = { bookId: 'anna', editionKey: 'original-en', unitId: 'ch-1', bookTitle: 'Anna Karenina' }
  const summary = 'Anna arrives at the station in the snow.'

  it('an entry written once is served from the store to every later reader, at no cost', async () => {
    const store = memoryStore(), model = entryModel(summary), first = context()
    const made = await handleLabCatchUp(post('/api/lab-catch-up', unit), env, first.ctx, allow, { cache: fakeCache(), store, fetchAnthropic: model, holdGuestSpend: hold })
    expect(await made.json()).toMatchObject({ source: 'model', summary })
    await first.settle()
    const path = sharedCardPath('catch-up', catchUpCacheKey({ ...unit, throughChapter: null }))
    expect(path).toContain(`/${CATCH_UP_PROMPT_VERSION}/anna/original-en/ch-1/end`)
    expect(store.objects.get(path)).toEqual({ summary })
    const reserve = vi.fn(hold)
    const served = await handleLabCatchUp(post('/api/lab-catch-up', unit), env, context().ctx, allow, { cache: fakeCache(), store, fetchAnthropic: model, holdGuestSpend: reserve })
    expect(await served.json()).toMatchObject({ source: 'store', summary })
    expect(model).toHaveBeenCalledTimes(1)
    expect(reserve).not.toHaveBeenCalled()
  })

  it('a new entry also goes into the book\'s file, which the whole book\'s Summary reads in one request', async () => {
    const store = memoryStore(), first = context()
    await handleLabCatchUp(post('/api/lab-catch-up', unit), env, first.ctx, allow, { cache: null, store, fetchAnthropic: entryModel(summary), holdGuestSpend: hold })
    await first.settle()
    const bookPath = sharedCardPath('catch-up-book', catchUpBookKey(unit))
    expect(bookPath).toBe(`ai-cards/catch-up-book/${CATCH_UP_PROMPT_VERSION}/anna/original-en/book.json`)
    expect(store.objects.get(bookPath)).toEqual({ version: CATCH_UP_PROMPT_VERSION, entries: { 'ch-1': summary } })
    // A part-way entry (throughChapter) is never in the book's file.
    const partway = context()
    await handleLabCatchUp(post('/api/lab-catch-up', { ...unit, unitId: 'part-part-1', throughChapter: 1 }), env, partway.ctx, allow, { cache: null, store, fetchAnthropic: entryModel('Anna arrives.'), holdGuestSpend: hold })
    await partway.settle()
    expect(Object.keys((store.objects.get(bookPath) as { entries: object }).entries)).toEqual(['ch-1'])
  })

  it('the stored lookup is one read of the book\'s file: every written entry, no model, no spend', async () => {
    const store = memoryStore(), model = entryModel(summary), reserve = vi.fn(hold)
    store.objects.set(sharedCardPath('catch-up-book', catchUpBookKey(unit)), { version: CATCH_UP_PROMPT_VERSION, entries: {
      'part-part-1': 'Part one, stored.', 'ch-4': 'Chapter four, stored.',
      // chs-2-3 crosses from Part 1 into Part 2; nope is no unit: neither is ever served.
      'chs-2-3': 'Across a part.', nope: 'Unknown.',
    } })
    const response = await handleLabCatchUp(post('/api/lab-catch-up', { bookId: 'anna', editionKey: 'original-en', bookTitle: 'Anna Karenina', stored: true }),
      env, context().ctx, allow, { cache: fakeCache(), store, fetchAnthropic: model, holdGuestSpend: reserve })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ entries: { 'part-part-1': 'Part one, stored.', 'ch-4': 'Chapter four, stored.' }, version: CATCH_UP_PROMPT_VERSION })
    expect(store.gets).toEqual([sharedCardPath('catch-up-book', catchUpBookKey(unit))])
    expect(model).not.toHaveBeenCalled()
    expect(reserve).not.toHaveBeenCalled()
  })

  it('a book\'s file from an older prompt version is never served', async () => {
    const store = memoryStore()
    store.objects.set(sharedCardPath('catch-up-book', catchUpBookKey(unit)), { version: 'catch-up-v0', entries: { 'ch-1': 'Old.' } })
    const response = await handleLabCatchUp(post('/api/lab-catch-up', { bookId: 'anna', editionKey: 'original-en', stored: true }), env, context().ctx, allow, { cache: null, store, holdGuestSpend: hold })
    expect((await response.json() as { entries: object }).entries).toEqual({})
  })

  it('an entry served from its own object goes back into the book\'s file if the file lost it', async () => {
    const store = memoryStore(), served = context()
    store.objects.set(sharedCardPath('catch-up', catchUpCacheKey({ ...unit, throughChapter: null })), { summary })
    await handleLabCatchUp(post('/api/lab-catch-up', unit), env, served.ctx, allow, { cache: null, store, holdGuestSpend: hold })
    await served.settle()
    expect(store.objects.get(sharedCardPath('catch-up-book', catchUpBookKey(unit)))).toEqual({ version: CATCH_UP_PROMPT_VERSION, entries: { 'ch-1': summary } })
  })

  it('the stored lookup keeps the reader\'s place: nothing at or after it', async () => {
    const store = memoryStore()
    store.objects.set(sharedCardPath('catch-up-book', catchUpBookKey(unit)), { version: CATCH_UP_PROMPT_VERSION, entries: { 'ch-1': 'Chapter one, stored.', 'ch-4': 'Chapter four, stored.' } })
    const response = await handleLabCatchUp(post('/api/lab-catch-up', { bookId: 'anna', editionKey: 'original-en', stored: true, placeChapter: 3 }),
      env, context().ctx, allow, { cache: null, store, holdGuestSpend: hold })
    expect((await response.json() as { entries: Record<string, string> }).entries).toEqual({ 'ch-1': 'Chapter one, stored.' })
  })

  it('the stored lookup is validated', () => {
    const base = { bookId: 'anna', editionKey: 'original-en', stored: true }
    expect(parseStoredCatchUpRequest(base)).toEqual({ bookId: 'anna', editionKey: 'original-en', bookTitle: null, placeChapter: null })
    expect(parseStoredCatchUpRequest({ ...base, bookId: '../x' })).toBeNull()
    expect(parseStoredCatchUpRequest({ ...base, placeChapter: 0 })).toBeNull()
    expect(parseStoredCatchUpRequest({ ...base, stored: false })).toBeNull()
  })

  it('the R2 update holds to the version it read, and retries when another writer got there first', async () => {
    const { bucket } = fakeUserBooksBucket()
    const store = r2SharedCardStore(bucket)
    await store.put('ai-cards/book.json', { entries: { a: '1' } })
    let raced = false
    await store.update('ai-cards/book.json', current => {
      const entries = (current as { entries: Record<string, string> }).entries
      // Another writer adds b between this read and this write, once.
      if (!raced) { raced = true; void bucket.put('ai-cards/book.json', JSON.stringify({ entries: { ...entries, b: '2' } })) }
      return { entries: { ...entries, c: '3' } }
    })
    expect(await store.get('ai-cards/book.json')).toEqual({ entries: { a: '1', b: '2', c: '3' } })
  })
})

describe('library recap', () => {
  const place = { bookId: 'anna', editionKey: 'original-en', chapterNumber: 1, paragraphIndex: 1, bookTitle: 'Anna Karenina' }
  const text = 'Anna arrives at the station on a cold evening while the snow falls over the platform and the crowd waits for the train from Petersburg to come in.'

  it('a summary written once is served from the store in another datacenter', async () => {
    const store = memoryStore(), model = recapModel(text), first = context()
    const made = await handleLabRecap(post('/api/lab-recap', place), env, first.ctx, allow, { cache: fakeCache(), store, fetchAnthropic: model, holdGuestSpend: hold })
    expect(made.status).toBe(200)
    expect(await made.json()).toMatchObject({ cached: false, summary: text })
    await first.settle()
    const key = recapCacheKey({ ...place, paragraphCount: chapters[1].paragraphs.length, completed: false, previousChapterNumber: null })
    expect(store.objects.has(sharedCardPath('recap', key))).toBe(true)
    const held = vi.fn(hold)
    const served = await handleLabRecap(post('/api/lab-recap', place), env, context().ctx, allow, { cache: fakeCache(), store, fetchAnthropic: model, holdGuestSpend: held })
    expect(await served.json()).toMatchObject({ cached: true, summary: text })
    expect(model).toHaveBeenCalledTimes(1)
    expect(held).not.toHaveBeenCalled()
  })
})
