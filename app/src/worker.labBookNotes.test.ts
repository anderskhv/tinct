/**
 * A whole biblical book's Primer and Summary on /api/lab-chapter-notes (`scope: "book:<name>"`; Anders, 16 Dec
 * 2026): scope parsing, the cache key, the book's chapters and prompt, truncation of a long book, single flight
 * (in this isolate and across isolates by the pending marker) and the same usage accounting as a chapter Primer.
 * The model is always a stub.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { anthropicCostUsd } from './worker/lib/aiUsage'
import { COMPANION_MODEL } from './companionModel'
import { BOOK_NOTES_PROMPT_VERSIONS, CHAPTER_NOTES_PROMPT_VERSIONS, bookScopeName, bookScopeSlug, chapterNotesCacheKey } from './chapterNotes'
import { resetBookRetrievalCache, type ChapterText } from './worker/lib/bookRetrieval'
import { BOOK_NOTES_MAX_PASSAGE_CHARS, BOOK_NOTES_MAX_TOKENS, BOOK_NOTES_PENDING_MS, BOOK_NOTES_SYSTEM, bookNotesPassage, collectionBook, pendingLive, resetBookNotesInflight } from './worker/lib/bookNotes'
import { BOOK_SUMMARY_MAX_TOKENS, BOOK_SUMMARY_SYSTEM } from './worker/lib/bookSummary'
import { handleLabChapterNotes, parseChapterNotesRequest } from './worker/routes/labChapterNotes'
import type { SharedCardStore } from './worker/lib/sharedAiCards'
import type { RecapCache } from './worker/routes/labRecap'

// A small Bible: Ephesians 1–6, Philippians 7–10, Colossians 11–14, 1 Thessalonians 15–19.
const BOOKS: Array<[string, number, number]> = [['Ephesians', 1, 6], ['Philippians', 7, 10], ['Colossians', 11, 14], ['1 Thessalonians', 15, 19]]
const chapters: Record<number, ChapterText> = {}
for (const [name, from, to] of BOOKS) for (let n = from; n <= to; n++) {
  chapters[n] = { number: n, title: `${name} ${n - from + 1}`, paragraphs: [`¹ ${name} ${n - from + 1} opens here.`, `² The rest of ${name} ${n - from + 1}.`] }
}
const sections = [{ title: 'New Testament', sections: [{ title: 'Pauline Epistles', sections: BOOKS.map(([title, from, to]) => ({ title, chapters: Array.from({ length: to - from + 1 }, (_, i) => from + i) })) }] }]
const fetched: string[] = []
function fakeAssets() {
  return { fetch: async (request: Request) => {
    const path = new URL(request.url).pathname
    fetched.push(path)
    if (path.endsWith('/manifest.json')) return Response.json({ chapters: Object.values(chapters).map(c => ({ number: c.number, title: c.title, path: `ch${String(c.number).padStart(4, '0')}.json` })), sections })
    const match = /ch(\d{4})\.json$/.exec(path)
    const chapter = match ? chapters[Number(match[1])] : undefined
    return chapter ? Response.json(chapter) : new Response('not found', { status: 404 })
  } }
}
function fakeCache(): RecapCache & { entries: Map<string, string> } {
  const entries = new Map<string, string>()
  return { entries, match: async (r: Request) => { const b = entries.get(r.url); return b === undefined ? undefined : new Response(b) }, put: async (r: Request, res: Response) => { entries.set(r.url, await res.text()) } }
}
function memoryStore(): SharedCardStore & { objects: Map<string, unknown>; puts: string[]; deletes: string[] } {
  const objects = new Map<string, unknown>()
  const puts: string[] = [], deletes: string[] = []
  return {
    objects, puts, deletes,
    get: async path => objects.has(path) ? structuredClone(objects.get(path)) : null,
    put: async (path, value) => { puts.push(path); objects.set(path, structuredClone(value)) },
    update: async () => {},
    delete: async path => { deletes.push(path); objects.delete(path) },
  }
}
function ctx() { const pending: Promise<unknown>[] = []; return { ctx: { waitUntil: (p: Promise<unknown>) => { pending.push(p) } } as unknown as ExecutionContext, pending } }
const post = (body: unknown) => new Request('https://tinct.app/api/lab-chapter-notes', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' } })
const primerJson = JSON.stringify({ beats: [{ title: 'In the Bible', text: 'A letter of Paul to Colossae.' }, { title: "How it's built", text: 'Chapters 1–2 teach; chapters 3–4 exhort.' }, { title: 'Watch for', text: 'The word fullness.' }] })
const anthropic = (text = primerJson) => vi.fn(async () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 4000, output_tokens: 300 } }))
const env = { ANTHROPIC_API_KEY: 'k', ASSETS: fakeAssets() }
const allow = async () => true, spend = async () => ({ release: async () => {}, settle: async () => {} })
const colossians = { bookId: 'bible', editionKey: 'kjv-en', chapterNumber: 11, kind: 'primer', bookTitle: 'The Bible', scope: 'book:Colossians' }
const userOf = (payload: Record<string, unknown>) => (payload.messages as Array<{ content: string }>)[0].content
afterEach(() => { resetBookRetrievalCache(); resetBookNotesInflight(); fetched.length = 0 })

describe('book scope: parsing and the cache key', () => {
  it('takes `book:<name>` for the Bible\'s Primer and summary only', () => {
    expect(parseChapterNotesRequest(colossians)).toMatchObject({ scope: 'book:Colossians', kind: 'primer', chapterNumber: 11 })
    expect(parseChapterNotesRequest({ ...colossians, kind: 'end' })).toMatchObject({ scope: 'book:Colossians', kind: 'end' })
    expect(parseChapterNotesRequest({ ...colossians, scope: 'book:1 Corinthians' })).toMatchObject({ scope: 'book:1 Corinthians' })
    expect(parseChapterNotesRequest({ ...colossians, scope: 'book:Esther (Greek)' })).toMatchObject({ scope: 'book:Esther (Greek)' })
    // "So far" has no book scope; nor has a book that is not a collection; nor a malformed scope.
    expect(parseChapterNotesRequest({ ...colossians, kind: 'sofar', paragraphIndex: 0 })).toBeNull()
    expect(parseChapterNotesRequest({ ...colossians, bookId: 'moby-dick' })).toBeNull()
    for (const scope of ['book:', 'book: Colossians', 'chapter:Colossians', 'book:../../etc', 'book:a/b', `book:${'x'.repeat(61)}`, 7]) {
      expect(parseChapterNotesRequest({ ...colossians, scope })).toBeNull()
    }
    // No scope: the chapter's request, as before.
    expect(parseChapterNotesRequest({ ...colossians, scope: undefined })).not.toHaveProperty('scope')
    expect(bookScopeName('book:Song of Solomon')).toBe('Song of Solomon')
  })

  it('keys a book\'s card by edition, book, kind and language, never by chapter; a chapter keeps its key', () => {
    const key = chapterNotesCacheKey({ ...colossians, kind: 'primer' })
    expect(key).toBe(`${BOOK_NOTES_PROMPT_VERSIONS.primer}/bible/kjv-en/book-colossians/primer/all`)
    expect(chapterNotesCacheKey({ ...colossians, kind: 'primer', chapterNumber: 13 })).toBe(key)
    expect(chapterNotesCacheKey({ ...colossians, kind: 'end' })).toBe(`${BOOK_NOTES_PROMPT_VERSIONS.end}/bible/kjv-en/book-colossians/end/all`)
    expect(chapterNotesCacheKey({ ...colossians, kind: 'primer', editionKey: 'bsb-en' })).not.toBe(key)
    expect(chapterNotesCacheKey({ ...colossians, kind: 'primer', ai: { replyLanguage: 'da' } })).toMatch(/\/reply-da$/)
    expect(chapterNotesCacheKey({ ...colossians, kind: 'primer', scope: undefined })).toBe(`${CHAPTER_NOTES_PROMPT_VERSIONS.primer}/bible/kjv-en/11/primer/all`)
    expect(bookScopeSlug('1 Corinthians')).toBe('book-1-corinthians')
    expect(bookScopeSlug('Esther (Greek)')).toBe('book-esther-greek')
  })
})

describe('book scope: the book, its prompt and a long book', () => {
  it('finds the book in the edition\'s tree with its place among the books around it', () => {
    const index = { chapters: Object.values(chapters).map(c => ({ number: c.number, title: c.title })), sections }
    expect(collectionBook(index, 'Colossians')).toEqual({
      name: 'Colossians', chapters: [11, 12, 13, 14], path: ['New Testament', 'Pauline Epistles'], position: 3, total: 4,
      before: ['Ephesians', 'Philippians'], after: ['1 Thessalonians'],
    })
    expect(collectionBook(index, 'Pauline Epistles')).toBeNull()
    expect(collectionBook(index, 'Hezekiah')).toBeNull()
  })

  it('a short book goes whole; a long one is its headings, opening and close within the chapter Primer\'s budget', () => {
    const short = bookNotesPassage([chapters[11], chapters[12]])
    expect(short.whole).toBe(true)
    expect(short.text).toContain('Colossians 2\n¹ Colossians 2 opens here.')
    // Psalms: 150 psalms of ~1 400 characters.
    const psalms: ChapterText[] = Array.from({ length: 150 }, (_, i) => ({ number: i + 1, title: `Psalms ${i + 1}`, paragraphs: [`¹ PSALM-${i + 1}-OPENING Blessed is the man who walks.`, ...Array.from({ length: 20 }, () => 'and the waters roar and the hills are glad and the people sing aloud. ')] }))
    const long = bookNotesPassage(psalms)
    expect(long.whole).toBe(false)
    expect(long.text.length).toBeLessThanOrEqual(BOOK_NOTES_MAX_PASSAGE_CHARS)
    expect(long.text.length).toBeGreaterThan(BOOK_NOTES_MAX_PASSAGE_CHARS * 0.9)
    // Every psalm's heading is there, with its opening words; the book's opening and its last psalm's close too.
    for (const n of [1, 75, 150]) expect(long.text).toContain(`Psalms ${n}: ¹ PSALM-${n}-OPENING`)
    expect(long.text).toContain('THE OPENING')
    expect(long.text).toContain('THE CLOSE (the end of its last chapter)')
    expect(long.text.trimEnd().endsWith('sing aloud.')).toBe(true)
  })

  it('a book\'s Primer: the chapter Primer\'s model and effort, its own prompt, the book\'s chapters only', async () => {
    const fetchAnthropic = anthropic()
    const response = await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache: null, store: null, fetchAnthropic, holdGuestSpend: spend })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ kind: 'primer', scope: 'book:Colossians', chapterNumber: 11, source: 'model', beats: [{ title: 'In the Bible' }, { title: "How it's built" }, { title: 'Watch for' }] })
    const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    expect(payload).toMatchObject({ model: COMPANION_MODEL, max_tokens: BOOK_NOTES_MAX_TOKENS.primer, output_config: { effort: 'low' }, system: BOOK_NOTES_SYSTEM.primer })
    const user = userOf(payload)
    expect(user).toContain('WHERE THIS BOOK SITS: Colossians is book 3 of 4 in The Bible, in "New Testament › Pauline Epistles".')
    expect(user).toContain('The books around it, in order: Ephesians, Philippians, [Colossians], 1 Thessalonians.')
    expect(user).toContain('It has 4 chapters (Colossians 1 to Colossians 4).')
    for (let n = 1; n <= 4; n++) expect(user).toContain(`¹ Colossians ${n} opens here.`)
    expect(user).not.toMatch(/Philippians \d opens|Thessalonians \d opens/)
    // The summary is the whole-book Summary (worker.labBookSummary.test.ts): its own prompt, the same model.
    const end = anthropic()
    await handleLabChapterNotes(post({ ...colossians, kind: 'end' }), env, ctx().ctx, allow, { cache: null, store: null, fetchAnthropic: end, holdGuestSpend: spend })
    expect((end.mock.calls[0] as unknown as [Record<string, unknown>])[0]).toMatchObject({ model: COMPANION_MODEL, system: BOOK_SUMMARY_SYSTEM, max_tokens: BOOK_SUMMARY_MAX_TOKENS })
  })

  it('refuses a book the edition has not got, and a chapter outside the book', async () => {
    const fetchAnthropic = anthropic()
    expect((await handleLabChapterNotes(post({ ...colossians, scope: 'book:Hebrews' }), env, ctx().ctx, allow, { cache: null, store: null, fetchAnthropic, holdGuestSpend: spend })).status).toBe(400)
    expect((await handleLabChapterNotes(post({ ...colossians, chapterNumber: 7 }), env, ctx().ctx, allow, { cache: null, store: null, fetchAnthropic, holdGuestSpend: spend })).status).toBe(400)
    expect(fetchAnthropic).not.toHaveBeenCalled()
  })
})

describe('book scope: written once, served to everyone', () => {
  it('the second click is a cache hit; the store serves a datacenter whose cache missed', async () => {
    const cache = fakeCache(), store = memoryStore(), fetchAnthropic = anthropic()
    const first = ctx()
    expect(await (await handleLabChapterNotes(post(colossians), env, first.ctx, allow, { cache, store, fetchAnthropic, holdGuestSpend: spend })).json()).toMatchObject({ source: 'model' })
    await Promise.all(first.pending)
    const path = `ai-cards/chapter-notes/${BOOK_NOTES_PROMPT_VERSIONS.primer}/bible/kjv-en/book-colossians/primer/all.json`
    expect(store.objects.get(path)).toMatchObject({ beats: [{ title: 'In the Bible' }, {}, {}] })
    // The pending marker was written before the text was read, and is gone once the card is stored.
    expect(store.puts[0]).toBe(`ai-cards/chapter-notes-pending/${BOOK_NOTES_PROMPT_VERSIONS.primer}/bible/kjv-en/book-colossians/primer/all.json`)
    expect(store.deletes).toEqual([store.puts[0]])
    expect([...store.objects.keys()]).toEqual([path])
    expect(await (await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache, store, fetchAnthropic, holdGuestSpend: spend })).json()).toMatchObject({ source: 'cache' })
    expect(await (await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache: fakeCache(), store, fetchAnthropic, holdGuestSpend: spend })).json()).toMatchObject({ source: 'store' })
    expect(fetchAnthropic).toHaveBeenCalledTimes(1)
  })

  it('concurrent first clicks in one isolate make one card and charge one reader', async () => {
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const fetchAnthropic = vi.fn(async () => { await gate; return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: primerJson }], usage: { input_tokens: 4000, output_tokens: 300 } }) })
    const hold = vi.fn(spend)
    const store = memoryStore()
    const clicks = Array.from({ length: 5 }, () => handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache: fakeCache(), store, fetchAnthropic, holdGuestSpend: hold }))
    await new Promise(resolve => setTimeout(resolve, 20))
    release()
    const answers = await Promise.all(clicks.map(async click => { const r = await click; return { status: r.status, body: await r.json() as { source?: string } } }))
    expect(answers.every(answer => answer.status === 200)).toBe(true)
    expect(answers.filter(answer => answer.body.source === 'model')).toHaveLength(1)
    expect(fetchAnthropic).toHaveBeenCalledTimes(1)
    expect(hold).toHaveBeenCalledTimes(1)
  })

  it('another isolate\'s live marker means "ask again shortly" (202), never a second generation; a stale one is ignored', async () => {
    const store = memoryStore(), fetchAnthropic = anthropic()
    const pendingPath = `ai-cards/chapter-notes-pending/${BOOK_NOTES_PROMPT_VERSIONS.primer}/bible/kjv-en/book-colossians/primer/all.json`
    store.objects.set(pendingPath, { pendingSince: Date.now() - 1_000 })
    const waiting = await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache: null, store, fetchAnthropic, holdGuestSpend: spend })
    expect(waiting.status).toBe(202)
    expect(await waiting.json()).toMatchObject({ pending: true, scope: 'book:Colossians' })
    expect(fetchAnthropic).not.toHaveBeenCalled()
    store.objects.set(pendingPath, { pendingSince: Date.now() - BOOK_NOTES_PENDING_MS - 1 })
    expect(pendingLive(store.objects.get(pendingPath))).toBe(false)
    expect((await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache: null, store, fetchAnthropic, holdGuestSpend: spend })).status).toBe(200)
    expect(fetchAnthropic).toHaveBeenCalledTimes(1)
  })

  it('a failed generation takes its marker away and caches nothing, so the next click can make the card', async () => {
    const store = memoryStore(), cache = fakeCache(), c = ctx()
    const failed = await handleLabChapterNotes(post(colossians), env, c.ctx, allow, { cache, store, fetchAnthropic: anthropic('no JSON here'), holdGuestSpend: spend })
    expect(failed.status).toBe(502)
    await Promise.all(c.pending)
    expect(store.objects.size).toBe(0)
    expect(cache.entries.size).toBe(0)
    expect((await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache, store, fetchAnthropic: anthropic(), holdGuestSpend: spend })).status).toBe(200)
  })

  it('a reader\'s own instructions keep the card out of the shared store (and out of the marker)', async () => {
    const store = memoryStore(), c = ctx()
    await handleLabChapterNotes(post({ ...colossians, ai: { instructions: ['Write like a sailor.'] } }), env, c.ctx, allow, { cache: null, store, fetchAnthropic: anthropic(), holdGuestSpend: spend })
    await Promise.all(c.pending)
    expect(store.puts).toEqual([])
  })
})

describe('book scope: the same accounting as a Primer click', () => {
  it('a guest holds on the ceiling, settled to the metered cost; a refused hold is a calm 503 with no model call', async () => {
    const settled: number[] = []
    const hold = vi.fn(async () => ({ release: async () => { settled.push(0) }, settle: async (actual: number) => { settled.push(actual) } }))
    const ok = ctx()
    expect((await handleLabChapterNotes(post(colossians), env, ok.ctx, allow, { cache: null, store: null, fetchAnthropic: anthropic(), holdGuestSpend: hold })).status).toBe(200)
    await Promise.all(ok.pending)
    expect(settled).toEqual([anthropicCostUsd(COMPANION_MODEL, { input_tokens: 4000, output_tokens: 300 }) * 1_000_000])
    const fetchAnthropic = anthropic()
    const refused = await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache: null, store: null, fetchAnthropic, holdGuestSpend: async () => null })
    expect(refused.status).toBe(503)
    expect(fetchAnthropic).not.toHaveBeenCalled()
  })

  it('a signed-in reader draws on their allowance (402 at zero, no model call), never the guest ceiling', async () => {
    const hold = vi.fn(spend), fetchAnthropic = anthropic(), store = memoryStore(), c = ctx()
    const used = await handleLabChapterNotes(post(colossians), env, c.ctx, allow, { cache: null, store, fetchAnthropic, holdGuestSpend: hold, resolveUser: async () => 'user-1', allowsAi: async () => false })
    expect(used.status).toBe(402)
    await Promise.all(c.pending)
    expect(store.objects.size).toBe(0)
    expect(fetchAnthropic).not.toHaveBeenCalled()
    expect((await handleLabChapterNotes(post(colossians), env, ctx().ctx, allow, { cache: null, store: null, fetchAnthropic, holdGuestSpend: hold, resolveUser: async () => 'user-1', allowsAi: async () => true })).status).toBe(200)
    expect(hold).not.toHaveBeenCalled()
  })

  it('generation is rate-limited per address; cached cards are not', async () => {
    const cache = fakeCache(), c = ctx()
    await handleLabChapterNotes(post(colossians), env, c.ctx, allow, { cache, store: null, fetchAnthropic: anthropic(), holdGuestSpend: spend })
    await Promise.all(c.pending)
    const limits = vi.fn(async (key: string) => !key.startsWith('lab-chapter-notes-model:'))
    expect((await handleLabChapterNotes(post(colossians), env, ctx().ctx, limits, { cache, store: null, fetchAnthropic: anthropic(), holdGuestSpend: spend })).status).toBe(200)
    expect((await handleLabChapterNotes(post({ ...colossians, kind: 'end' }), env, ctx().ctx, limits, { cache, store: null, fetchAnthropic: anthropic(), holdGuestSpend: spend })).status).toBe(429)
  })
})
