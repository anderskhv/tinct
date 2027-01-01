import { afterEach, describe, expect, it, vi } from 'vitest'
import { anthropicCostUsd } from './worker/lib/aiUsage'
import { COMPANION_MODEL, RECAP_FAST_MODEL } from './companionModel'
import { CHAPTER_NOTES_PROMPT_VERSIONS, chapterNotesCacheKey, clipBeatText, parseChapterNotesBeats } from './chapterNotes'
import { resetBookRetrievalCache, type ChapterText } from './worker/lib/bookRetrieval'
import { CHAPTER_NOTES_MAX_TOKENS, CHAPTER_NOTES_MODEL, CHAPTER_NOTES_SYSTEM, CHAPTER_PLACE_MAX_TITLES, chapterPlace, handleLabChapterNotes, parseChapterNotesRequest } from './worker/routes/labChapterNotes'
import type { RecapCache } from './worker/routes/labRecap'

const chapters: Record<number, ChapterText> = {
  1: { number: 1, title: 'Chapter 1', paragraphs: ['Victor studies.', 'He works for two years.'] },
  2: { number: 2, title: 'Chapter 2', paragraphs: ['The creature wakes.', 'Victor flees.', 'Clerval arrives.', 'A LATER SECRET.'] },
}
function fakeAssets() {
  return { fetch: async (request: Request) => {
    const path = new URL(request.url).pathname
    if (path.endsWith('/manifest.json')) return Response.json({ chapters: Object.values(chapters).map(c => ({ number: c.number, title: c.title, path: `ch${String(c.number).padStart(4, '0')}.json` })) })
    const match = /ch(\d{4})\.json$/.exec(path)
    const chapter = match ? chapters[Number(match[1])] : undefined
    return chapter ? Response.json(chapter) : new Response('not found', { status: 404 })
  } }
}
function fakeCache(): RecapCache & { entries: Map<string, string> } {
  const entries = new Map<string, string>()
  return { entries, match: async (r: Request) => { const b = entries.get(r.url); return b === undefined ? undefined : new Response(b) }, put: async (r: Request, res: Response) => { entries.set(r.url, await res.text()) } }
}
function ctx() { const pending: Promise<unknown>[] = []; return { ctx: { waitUntil: (p: Promise<unknown>) => { pending.push(p) } } as unknown as ExecutionContext, pending } }
const post = (body: unknown) => new Request('https://tinct.app/api/lab-chapter-notes', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' } })
const beatsJson = JSON.stringify({ beats: [{ title: 'The creature wakes', text: 'Victor sees it stir.' }, { title: 'Flight', text: 'He runs from the room.' }] })
const anthropic = (text = beatsJson) => vi.fn(async () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 500, output_tokens: 60 } }))
const env = { ANTHROPIC_API_KEY: 'k', ASSETS: fakeAssets() }
const allow = async () => true, spend = async () => ({ release: async () => {}, settle: async () => {} })
afterEach(() => resetBookRetrievalCache())

describe('POST /api/lab-chapter-notes', () => {
  it('parses a bounded request; "so far" needs a paragraph', () => {
    expect(parseChapterNotesRequest({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' })).toMatchObject({ kind: 'end', paragraphIndex: 0 })
    expect(parseChapterNotesRequest({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'sofar' })).toBeNull()
    expect(parseChapterNotesRequest({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'other' })).toBeNull()
  })

  it('"so far" covers the chapter only through the reader\'s paragraph, with the fast model, then serves the cache', async () => {
    const cache = fakeCache(); const fetchAnthropic = anthropic(); const { ctx: c, pending } = ctx()
    const response = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'sofar', paragraphIndex: 1 }), env, c, allow, { cache, fetchAnthropic, holdGuestSpend: spend })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ kind: 'sofar', source: 'model', beats: [{ title: 'The creature wakes' }, { title: 'Flight' }] })
    const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    expect(payload).toMatchObject({ model: RECAP_FAST_MODEL, max_tokens: CHAPTER_NOTES_MAX_TOKENS.sofar })
    // The small model (1 Jan 2027): effort low with thinking off, so the bound is all answer.
    expect(payload).toMatchObject({ output_config: { effort: 'low' }, thinking: { type: 'disabled' } })
    for (const key of ['temperature', 'top_p', 'top_k', 'tool_choice']) expect(payload).not.toHaveProperty(key)
    const user = (payload.messages as Array<{ content: string }>)[0].content
    expect(user).toContain('Victor flees.')
    expect(user).not.toContain('A LATER SECRET')
    await Promise.all(pending)
    expect([...cache.entries.keys()][0]).toContain(`/__lab-chapter-notes/${CHAPTER_NOTES_PROMPT_VERSIONS.sofar}/frank/original-en/2/sofar/`)
    const again = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'sofar', paragraphIndex: 1 }), env, ctx().ctx, allow, { cache, fetchAnthropic, holdGuestSpend: spend })
    expect(await again.json()).toMatchObject({ source: 'cache' })
    expect(fetchAnthropic).toHaveBeenCalledTimes(1)
  })

  it('a primer sees the previous chapter as read and the coming one as not to be revealed', async () => {
    const fetchAnthropic = anthropic()
    await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'primer' }), env, ctx().ctx, allow, { cache: null, fetchAnthropic, holdGuestSpend: spend })
    const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    const user = (payload.messages as Array<{ content: string }>)[0].content
    expect(user).toContain('PREVIOUS CHAPTER (what the reader has read)')
    expect(user).toContain('Victor studies.')
    expect(user).toContain('never reveal its events')
    expect(String(payload.system)).toMatch(/spoiler-free/)
    expect(payload).toMatchObject({ model: COMPANION_MODEL, max_tokens: CHAPTER_NOTES_MAX_TOKENS.primer, output_config: { effort: 'low' } })
  })

  it('a primer (v4) says what the chapter does for its book, how it is built and what to watch for; a story stays spoiler-free', () => {
    const primer = CHAPTER_NOTES_SYSTEM.primer
    expect(primer).toMatch(/what this chapter does for the book it belongs to, how the chapter is built, and what to watch for\. It is not a recap\./)
    expect(primer).toMatch(/Give exactly three beats, in this order\. Never more than three beats\./)
    // The Bible's "book" is Luke, never the whole Bible.
    expect(primer).toMatch(/for a collection such as the Bible it is the single book the chapter belongs to \(Luke, not the whole Bible\)/)
    expect(primer).toContain('"In Luke" or "In Frankenstein"')
    expect(primer).toMatch(/at most one short sentence, at most 15 words, on where things stand, taken from the PREVIOUS chapter/)
    // Grounded: the chapter list, the two chapters, and general knowledge of a known work; never a guess.
    expect(primer).toMatch(/the chapter list under WHERE THIS CHAPTER SITS, the previous chapter and the coming chapter/)
    expect(primer).toMatch(/Never guess at chapters you have not been given/)
    expect(primer).toMatch(/titled "How it's built" and lays the chapter out as two to four parts, in order/)
    expect(primer).toMatch(/give its range when the text carries numbers \(verses, sections, numbered paragraphs\)/)
    expect(primer).toMatch(/titled "Watch for" and gives one or two concrete things to notice while reading/)
    expect(primer).toContain('{"beats":[{"title":"In …","text":"…"},{"title":"How it\'s built","text":"…"},{"title":"Watch for","text":"…"}]}')
    expect(primer).toMatch(/For a story \(a novel, a play, a narrative poem\) stay strictly spoiler-free: never state or hint at any event, outcome, turn, decision or discovery in the coming chapter or later ones/)
    expect(primer).toContain('"Watch the borrowed umbrella Anna leaves by the door", never "The umbrella\'s importance is revealed"')
    expect(primer).toMatch(/Scripture, history, philosophy, essays, laws, letters, proverbs, poems and other non-fiction have no surprise to protect/)
    expect(primer).toMatch(/Never use the verbs list, record, document, establish, detail, reveal or examine/)
    expect(primer).toMatch(/Do not invent meaning, motives or symbolism/)
    expect(primer).toMatch(/when unsure of a name or number, leave it out\./)
    expect(primer).toMatch(/no morals or aphorisms, no "we" or "us" in the text/)
    expect(primer).not.toMatch(/"Where we are"/)
  })

  it('a primer is told where the chapter sits: its own book in a collection (Luke, not the Bible), else the whole chapter list', async () => {
    const bible = {
      chapters: [...Array.from({ length: 3 }, (_, i) => ({ number: i + 1, title: `Mark ${i + 14}` })), ...Array.from({ length: 24 }, (_, i) => ({ number: i + 4, title: `Luke ${i + 1}` })), { number: 28, title: 'John 1' }],
      sections: [{ title: 'New Testament', sections: [{ title: 'The Gospels', sections: [{ title: 'Mark', chapters: [1, 2, 3] }, { title: 'Luke', chapters: Array.from({ length: 24 }, (_, i) => i + 4) }, { title: 'John', chapters: [28] }] }] }],
    }
    const luke = chapterPlace(bible, 17, 'The Bible', 'bible')
    expect(luke).toContain('WHERE THIS CHAPTER SITS: the book is Luke (a book of The Bible). The coming chapter is number 14 of 24 in it.')
    expect(luke).toContain('> Luke 14  (the coming chapter)')
    expect(luke).toContain('  Luke 24')
    expect(luke).not.toMatch(/Mark|John/)
    // Any other book: the whole list; its sections are parts of the book, never the book (even nested ones).
    const novel = { chapters: [1, 2, 3, 4].map(number => ({ number, title: `Chapter ${number}` })) }
    expect(chapterPlace(novel, 2, 'Frankenstein')).toContain('the book is Frankenstein. The coming chapter is number 2 of 4 in it.')
    const parts = chapterPlace({ ...novel, sections: [{ title: 'Volume I', chapters: [1, 2] }, { title: 'Volume II', chapters: [3, 4] }] }, 3, 'Frankenstein')
    expect(parts).toContain('the book is Frankenstein. The coming chapter is number 3 of 4 in it. It is in the part "Volume II".')
    expect(chapterPlace({ ...novel, sections: [{ title: 'Volume 1', sections: [{ title: 'Part 1', chapters: [1, 2] }, { title: 'Part 2', chapters: [3, 4] }] }] }, 3, 'Democracy in America', 'democracy-in-america'))
      .toContain('the book is Democracy in America. The coming chapter is number 3 of 4 in it. It is in the part "Volume 1 › Part 2".')
    expect(chapterPlace(novel, 2, null)).toContain('the book is this book.')
    // A long book shows the titles nearest the chapter, and says so.
    const long = { chapters: Array.from({ length: 200 }, (_, i) => ({ number: i + 1, title: `Chapter ${i + 1}` })) }
    const middle = chapterPlace(long, 100, 'Long')
    expect(middle).toContain(`(${CHAPTER_PLACE_MAX_TITLES} of 200 shown)`)
    expect(middle.split('\n').filter(line => /Chapter \d+/.test(line))).toHaveLength(CHAPTER_PLACE_MAX_TITLES)
    expect(middle).toContain('> Chapter 100  (the coming chapter)')
    // The request carries it before the two chapters, titles only.
    const fetchAnthropic = anthropic()
    await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'primer', bookTitle: 'Frankenstein' }), env, ctx().ctx, allow, { cache: null, fetchAnthropic, holdGuestSpend: spend })
    const user = ((fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>])[0].messages as Array<{ content: string }>)[0].content
    expect(user).toMatch(/WHERE THIS CHAPTER SITS: the book is Frankenstein\. The coming chapter is number 2 of \d+ in it\./)
    expect(user.indexOf('WHERE THIS CHAPTER SITS')).toBeLessThan(user.indexOf('PREVIOUS CHAPTER'))
    // "In brief" is told nothing of the kind.
    const end = anthropic()
    await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache: null, fetchAnthropic: end, holdGuestSpend: spend })
    expect((((end.mock.calls[0] as unknown as [Record<string, unknown>])[0].messages as Array<{ content: string }>)[0].content)).not.toContain('WHERE THIS CHAPTER SITS')
  })

  it('the sheet takes a three-beat primer as it comes (and an older two-beat one)', () => {
    const three = { beats: [{ title: 'In Frankenstein', text: 'The story moves from Geneva to Ingolstadt.' }, { title: "How it's built", text: 'A journey, then a first lecture.' }, { title: 'Watch for', text: 'Watch Clerval at the coach.' }] }
    expect(parseChapterNotesBeats(three)).toEqual(three.beats)
    expect(parseChapterNotesBeats({ beats: three.beats.slice(1) })).toEqual(three.beats.slice(1))
  })

  it('malformed model output is a 502, never cached; no spend reservation is a calm 503', async () => {
    const cache = fakeCache()
    const bad = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache, fetchAnthropic: anthropic('Here is a summary without JSON.'), holdGuestSpend: spend })
    expect(bad.status).toBe(502)
    expect(cache.entries.size).toBe(0)
    const resting = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache, fetchAnthropic: anthropic(), holdGuestSpend: async () => null })
    expect(resting.status).toBe(503)
  })

  it('"in brief" asks each beat for what happens plus one text-grounded observation, in the same JSON shape', () => {
    const end = CHAPTER_NOTES_SYSTEM.end
    expect(end).toContain('{"beats":[{"title":"…","text":"…"}]}')
    expect(end).toMatch(/Give three or four beats, in order/)
    expect(end).toMatch(/Never more than four beats\./)
    expect(end).toMatch(/Never a generic label such as "Priests Listed", "Records Kept"/)
    expect(end).toMatch(/The first says what happens\. The second points out one specific thing in the text a reader would not get from a table of contents/)
    expect(end).toMatch(/telling detail, a surprising number or name, a tension, an irony, something left out/)
    expect(end).toMatch(/echo of something earlier/)
    expect(end).toMatch(/Do not invent facts, motives or symbolism/)
    expect(end).toMatch(/State only facts the text gives; when unsure of a name or number, leave it out\./)
    expect(end).toMatch(/Never use the verbs list, record, document, establish or detail/)
    expect(end).toMatch(/For genealogies, rolls and other lists, the interesting thing is in the specifics/)
    expect(end).toMatch(/Nothing from later chapters/)
    expect(end).toMatch(/no morals or aphorisms, no "we" or "us"/)
    expect(end).toMatch(/not X but Y/)
    // The example is invented, from no real book, so it cannot leak into a card.
    expect(end).toMatch(/Example beat \(from a different book, for tone only\)/)
    expect(end).not.toMatch(/Nehemiah|Jerusalem|Choirs/)
    // The bland-summary rule belongs to "so far" only.
    expect(end).not.toMatch(/no interpretation/)
    expect(CHAPTER_NOTES_SYSTEM.sofar).toMatch(/No praise, no interpretation/)
    // The example beat itself fits the parser's bounds untouched.
    const example = JSON.parse(end.slice(end.lastIndexOf('{"title"'), end.lastIndexOf('}') + 1))
    expect(example.title).toBe('The Letter in the Drawer')
    expect(parseChapterNotesBeats({ beats: [example] })).toEqual([example])
  })

  it('In brief and Primer use the companion Sonnet model, "so far" stays on the fast model', async () => {
    expect(CHAPTER_NOTES_MODEL).toEqual({ sofar: RECAP_FAST_MODEL, end: COMPANION_MODEL, primer: COMPANION_MODEL })
    const fetchAnthropic = anthropic()
    await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache: null, fetchAnthropic, holdGuestSpend: spend })
    const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    expect(payload).toMatchObject({ model: COMPANION_MODEL, max_tokens: CHAPTER_NOTES_MAX_TOKENS.end, output_config: { effort: 'low' } })
    expect(CHAPTER_NOTES_MAX_TOKENS.end).toBeGreaterThanOrEqual(CHAPTER_NOTES_MAX_TOKENS.sofar)
  })

  it('never cuts a beat mid-word: a long beat keeps whole sentences (the Primer read "muttered self-a", 14 Oct)', () => {
    const primer = "A nameless young man slips past his landlady and walks through stifling Petersburg heat toward a destination he keeps circling in his thoughts. The chapter follows him on foot and into a pawnbroker's apartment, ending in a tavern where he tries to steady himself. It is a close, interior chapter, full of muttered self-accusation and calculation."
    expect(parseChapterNotesBeats({ beats: [{ title: 'A Young Man\'s Fearful Errand', text: primer }] })![0].text).toBe(primer)
    const long = `${'One full sentence here. '.repeat(40)}The last one is cut`
    const clipped = clipBeatText(long)
    expect(clipped.length).toBeLessThanOrEqual(700)
    expect(clipped.endsWith('here.')).toBe(true)
    const noStops = 'word '.repeat(200).trim()
    expect(clipBeatText(noStops)).toMatch(/word…$/)
    expect(clipBeatText('Short and whole.')).toBe('Short and whole.')
  })

  it('new prompts are new cache versions: old In brief cards and older primers are never served', async () => {
    expect(CHAPTER_NOTES_PROMPT_VERSIONS).toEqual({ sofar: 'notes-v2', end: 'notes-v4', primer: 'notes-v5' })
    const base = { bookId: 'bible', editionKey: 'original-en', chapterNumber: 12 }
    expect(chapterNotesCacheKey({ ...base, kind: 'end' })).toBe('notes-v4/bible/original-en/12/end/all')
    expect(chapterNotesCacheKey({ ...base, kind: 'primer' })).toBe('notes-v5/bible/original-en/12/primer/all')
    const threeBeatPrimer = JSON.stringify({ beats: [{ title: 'Where we are', text: 'a' }, { title: 'Watch for', text: 'b' }, { title: 'And', text: 'c' }] })
    for (const [kind, old] of [['end', ['notes-v1', 'notes-v2', 'notes-v3']], ['primer', ['notes-v1', 'notes-v2', 'notes-v3', 'notes-v4']]] as const) {
      const cache = fakeCache(); const fetchAnthropic = anthropic(); const { ctx: c, pending } = ctx()
      for (const version of old) cache.entries.set(`https://tinct.app/__lab-chapter-notes/${version}/frank/original-en/2/${kind}/all`, kind === 'primer' ? threeBeatPrimer : beatsJson)
      const response = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind }), env, c, allow, { cache, fetchAnthropic, holdGuestSpend: spend })
      expect(await response.json()).toMatchObject({ kind, source: 'model', beats: JSON.parse(beatsJson).beats })
      const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
      expect(payload.system).toBe(CHAPTER_NOTES_SYSTEM[kind])
      await Promise.all(pending)
      expect(cache.entries.has(`https://tinct.app/__lab-chapter-notes/${CHAPTER_NOTES_PROMPT_VERSIONS[kind]}/frank/original-en/2/${kind}/all`)).toBe(true)
    }
  })

  it('bounds beats: at most four, each title and text trimmed and non-empty', () => {
    expect(parseChapterNotesBeats({ beats: [{ title: ' A ', text: ' b ' }, { title: '', text: 'x' }, 1, { title: 'C', text: 'd' }, { title: 'E', text: 'f' }, { title: 'G', text: 'h' }, { title: 'I', text: 'j' }] }))
      .toEqual([{ title: 'A', text: 'b' }, { title: 'C', text: 'd' }, { title: 'E', text: 'f' }, { title: 'G', text: 'h' }])
    expect(parseChapterNotesBeats({ beats: [] })).toBeNull()
  })

  describe('default upstream (global fetch mocked; no provider is called)', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
    const ok = () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: beatsJson }], usage: { input_tokens: 500, output_tokens: 60 } })
    const providerError = (status: number, type: string) => Response.json({ type: 'error', error: { type, message: 'x' } }, { status, headers: { 'retry-after': '0' } })

    it('retries one transient provider error instead of answering a silent 502 (QA 15 Oct, 02:04Z)', async () => {
      const fetcher = vi.fn().mockResolvedValueOnce(providerError(529, 'overloaded_error')).mockResolvedValueOnce(ok())
      vi.stubGlobal('fetch', fetcher)
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      const response = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache: null, holdGuestSpend: spend })
      expect(response.status).toBe(200)
      expect(fetcher).toHaveBeenCalledTimes(2)
      expect(String(fetcher.mock.calls[0][0])).toBe('https://api.anthropic.com/v1/messages')
    })

    it('logs a lasting failure without content, and a provider rate limit stays the calm resting state', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => providerError(500, 'api_error')))
      const failed = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache: null, holdGuestSpend: spend })
      expect(failed.status).toBe(502)
      const lines = warn.mock.calls.map(([line]) => String(line))
      expect(lines.some(line => line.includes('"event":"chapter_notes_failed"') && line.includes('"reason":"upstream"'))).toBe(true)
      expect(lines.join('\n')).not.toContain('Victor')
      vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => providerError(429, 'rate_limit_error')))
      const resting = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache: null, holdGuestSpend: spend })
      expect(resting.status).toBe(503)
      expect(((await resting.json()) as { error: { type: string } }).error.type).toBe('ai_resting')
    })
  })
})

describe('chapter notes in the reader\'s language (Danish step 1, 1 Dec 2026)', () => {
  it('a Danish edition\'s card is written in Danish and kept under its own key; English keeps its old key and prompt', async () => {
    const cache = fakeCache(); const fetchAnthropic = anthropic(); const { ctx: c, pending } = ctx()
    await handleLabChapterNotes(post({ bookId: 'apology', editionKey: 'modern-da', chapterNumber: 2, kind: 'end' }), env, c, allow, { cache, fetchAnthropic, holdGuestSpend: spend })
    await handleLabChapterNotes(post({ bookId: 'apology', editionKey: 'modern-en', chapterNumber: 2, kind: 'end' }), env, c, allow, { cache, fetchAnthropic, holdGuestSpend: spend })
    const [danish] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    const [english] = fetchAnthropic.mock.calls[1] as unknown as [Record<string, unknown>]
    expect(String(danish.system)).toContain('Reply language: Danish.')
    expect(english.system).toBe(CHAPTER_NOTES_SYSTEM.end)
    await Promise.all(pending)
    const keys = [...cache.entries.keys()]
    expect(keys).toContain(`https://tinct.app/__lab-chapter-notes/${CHAPTER_NOTES_PROMPT_VERSIONS.end}/apology/modern-da/2/end/all/reply-da`)
    expect(keys).toContain(`https://tinct.app/__lab-chapter-notes/${CHAPTER_NOTES_PROMPT_VERSIONS.end}/apology/modern-en/2/end/all`)
  })

  it('never serves a Danish edition\'s card cached before (no language rule) or the other language\'s card', async () => {
    const cache = fakeCache(); const fetchAnthropic = anthropic()
    // What the old Worker cached for the Danish edition, made with no language rule.
    cache.entries.set(`https://tinct.app/__lab-chapter-notes/${CHAPTER_NOTES_PROMPT_VERSIONS.end}/apology/modern-da/2/end/all`, beatsJson)
    const response = await handleLabChapterNotes(post({ bookId: 'apology', editionKey: 'modern-da', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache, fetchAnthropic, holdGuestSpend: spend })
    expect(await response.json()).toMatchObject({ source: 'model' })
    expect(chapterNotesCacheKey({ bookId: 'apology', editionKey: 'modern-en', chapterNumber: 2, kind: 'end', ai: { replyLanguage: 'da' } })).toMatch(/\/reply-da$/)
    expect(chapterNotesCacheKey({ bookId: 'apology', editionKey: 'modern-da', chapterNumber: 2, kind: 'end', ai: { replyLanguage: 'en' } })).toMatch(/\/reply-en$/)
    // A choice that matches the book shares the book's card.
    expect(chapterNotesCacheKey({ bookId: 'apology', editionKey: 'modern-da', chapterNumber: 2, kind: 'end', ai: { replyLanguage: 'da' } }))
      .toBe(chapterNotesCacheKey({ bookId: 'apology', editionKey: 'modern-da', chapterNumber: 2, kind: 'end' }))
  })

  it('Dansk on an English book writes the card in Danish', async () => {
    const fetchAnthropic = anthropic()
    await handleLabChapterNotes(post({ bookId: 'apology', editionKey: 'modern-en', chapterNumber: 2, kind: 'primer', ai: { replyLanguage: 'da' } }), env, ctx().ctx, allow, { cache: null, fetchAnthropic, holdGuestSpend: spend })
    const [payload] = fetchAnthropic.mock.calls[0] as unknown as [Record<string, unknown>]
    expect(String(payload.system)).toContain('Reply language: Danish.')
    expect(String(payload.system).startsWith(CHAPTER_NOTES_SYSTEM.primer)).toBe(true)
  })
})

describe('signed-out ceiling: real-cost settlement (9 Dec 2026)', () => {
  it('settles the hold to the metered cost, gives it all back on a failure, and names a provider limit', async () => {
    const settled: number[] = []
    const hold = vi.fn(async () => ({ release: async () => { settled.push(0) }, settle: async (actual: number) => { settled.push(actual) } }))
    const usage = { input_tokens: 500, output_tokens: 60 }
    const ok = ctx()
    expect((await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ok.ctx, allow, { cache: null, fetchAnthropic: anthropic(), holdGuestSpend: hold })).status).toBe(200)
    await Promise.all(ok.pending)
    expect(settled).toEqual([anthropicCostUsd(CHAPTER_NOTES_MODEL.end, usage) * 1_000_000])
    settled.length = 0
    const failed = ctx()
    const limited = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, failed.ctx, allow, { cache: null, fetchAnthropic: vi.fn(async () => new Response('{}', { status: 429 })), holdGuestSpend: hold })
    expect(limited.status).toBe(503)
    expect(await limited.json()).toMatchObject({ error: { type: 'ai_resting', cause: 'provider_rate_limit' } })
    await Promise.all(failed.pending)
    expect(settled).toEqual([0])
  })

  it('keeps the transport\'s own resting cause (a provider budget)', async () => {
    const resting = vi.fn(async () => Response.json({ type: 'error', error: { type: 'ai_resting', message: 'x', cause: 'provider_budget' } }, { status: 503 }))
    const response = await handleLabChapterNotes(post({ bookId: 'frank', editionKey: 'original-en', chapterNumber: 2, kind: 'end' }), env, ctx().ctx, allow, { cache: null, fetchAnthropic: resting, holdGuestSpend: spend })
    expect(await response.json()).toMatchObject({ error: { cause: 'provider_budget' } })
  })
})
