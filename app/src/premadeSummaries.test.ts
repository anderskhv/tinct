import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHAPTER_NOTES_PROMPT_VERSIONS } from './chapterNotes'
import { CATCH_UP_PROMPT_VERSION } from './catchUp'
import { PREMADE_SUMMARIES_FORMAT, parsePremadeSummaries, premadeChapterCard, premadeServes, premadeSummariesPath, premadeSummaryEntry, type PremadeSummariesFile } from './premadeSummaries'
import { resetBookRetrievalCache, type ChapterText } from './worker/lib/bookRetrieval'
import { loadPremadeSummaries, resetPremadeSummariesMemo } from './worker/lib/premadeSummaries'
import { handleLabChapterNotes } from './worker/routes/labChapterNotes'
import { handleLabCatchUp } from './worker/routes/labCatchUp'

/** Pre-made summaries (premadeSummaries.ts): written in the conversation, shipped as a file, served first. */

const chapters: Record<number, ChapterText> = {
  1: { number: 1, title: 'Chapter 1', paragraphs: ['Victor studies.', 'He works for two years.'] },
  2: { number: 2, title: 'Chapter 2', paragraphs: ['The creature wakes.', 'Victor flees.'] },
}
const endBeats = [{ title: 'Victor at Ingolstadt', text: 'Victor studies chemistry for two years. He stops writing home.' }, { title: 'The Spark', text: 'He finds the secret of life. He tells no one how.' }, { title: 'The Work Begins', text: 'He gathers his materials. The room at the top of the house is his alone.' }]
const primerBeats = [{ title: 'In Frankenstein', text: 'The opening.' }, { title: "How it's built", text: 'One part.' }, { title: 'Watch for', text: 'The letters.' }]
function file(overrides: Partial<PremadeSummariesFile> = {}): PremadeSummariesFile {
  return {
    format: PREMADE_SUMMARIES_FORMAT, bookId: 'frank', editionKey: 'original-en', language: 'en', length: 'standard',
    promptVersions: { end: CHAPTER_NOTES_PROMPT_VERSIONS.end, primer: CHAPTER_NOTES_PROMPT_VERSIONS.primer, summary: CATCH_UP_PROMPT_VERSION },
    chapters: { 1: { end: { beats: endBeats }, primer: { beats: primerBeats } } },
    summary: { 'ch-1': 'Victor studies for two years and finds the secret of life.' },
    ...overrides,
  }
}
function fakeAssets(summaries: unknown = file()) {
  const fetched: string[] = []
  return { fetched, fetch: async (request: Request) => {
    const path = new URL(request.url).pathname
    fetched.push(path)
    if (path === '/data/summaries/frank-original-en.json') return summaries ? Response.json(summaries) : new Response('not found', { status: 404 })
    if (path.endsWith('/manifest.json')) return Response.json({ chapters: Object.values(chapters).map(c => ({ number: c.number, title: c.title, path: `ch${String(c.number).padStart(4, '0')}.json` })) })
    const match = /ch(\d{4})\.json$/.exec(path)
    const chapter = match ? chapters[Number(match[1])] : undefined
    return chapter ? Response.json(chapter) : new Response('not found', { status: 404 })
  } }
}
const ctx = { waitUntil: () => {} } as unknown as ExecutionContext
const allow = async () => true
/** A granted guest-ceiling hold (lib/aiSpend.ts), settled or released by the route. */
const hold = async () => ({ release: async () => {}, settle: async () => {} })
const post = (route: string, body: unknown) => new Request(`https://tinct.app${route}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' } })
const standard = { length: 'standard', row: 'summary' }
afterEach(() => { resetBookRetrievalCache(); resetPremadeSummariesMemo() })

describe('pre-made summaries file', () => {
  it('lives at /data/summaries/<book>-<edition>[-<lang>].json', () => {
    expect(premadeSummariesPath('bible', 'kjv-en', { code: 'en', edition: 'en' })).toBe('/data/summaries/bible-kjv-en.json')
    expect(premadeSummariesPath('bible', 'kjv-en', { code: 'da', edition: 'en' })).toBe('/data/summaries/bible-kjv-en-da.json')
  })

  it('answers only the default request: Standard length, nothing of the reader\'s own', () => {
    expect(premadeServes({ length: 'standard', row: 'summary' })).toBe(true)
    expect(premadeServes(undefined)).toBe(false)
    expect(premadeServes({ length: 'detailed', row: 'summary' })).toBe(false)
    expect(premadeServes({ length: 'brief', row: 'summary' })).toBe(false)
    expect(premadeServes({ length: 'standard', row: 'summary', instructions: ['Be funny.'] })).toBe(false)
  })

  it('is ours only for its book, edition and language; a kind written for another prompt version is never served', () => {
    const expect_ = { bookId: 'frank', editionKey: 'original-en', language: 'en' }
    expect(parsePremadeSummaries(file(), expect_)).not.toBeNull()
    expect(parsePremadeSummaries(file({ language: 'da' }), expect_)).toBeNull()
    expect(parsePremadeSummaries({ ...file(), format: 'other' }, expect_)).toBeNull()
    expect(parsePremadeSummaries({ ...file(), length: 'brief' }, expect_)).toBeNull()
    expect(premadeChapterCard(file(), 1, 'end')).toEqual(endBeats)
    expect(premadeChapterCard(file(), 2, 'end')).toBeNull()
    expect(premadeChapterCard(file({ promptVersions: { end: 'notes-v1' } }), 1, 'end')).toBeNull()
    expect(premadeSummaryEntry(file(), 'ch-1')).toMatch(/^Victor studies/)
    expect(premadeSummaryEntry(file({ promptVersions: { summary: 'catch-up-v1' } }), 'ch-1')).toBeNull()
  })

  it('is fetched once per isolate, a missing file included', async () => {
    const assets = fakeAssets(null)
    await loadPremadeSummaries(assets, 'https://tinct.app', 'frank', 'original-en', { code: 'en', edition: 'en' })
    await loadPremadeSummaries(assets, 'https://tinct.app', 'frank', 'original-en', { code: 'en', edition: 'en' })
    expect(assets.fetched).toEqual(['/data/summaries/frank-original-en.json'])
  })
})

describe('served first', () => {
  it('a chapter\'s in brief and Primer come from the file: no text fetched, no cache, no store, no model', async () => {
    const assets = fakeAssets(), model = vi.fn(), held = vi.fn(hold), store = { get: vi.fn(), put: vi.fn(), update: vi.fn() }, cache = { match: vi.fn(), put: vi.fn() }
    for (const [kind, beats] of [['end', endBeats], ['primer', primerBeats]] as const) {
      const response = await handleLabChapterNotes(post('/api/lab-chapter-notes', { bookId: 'frank', editionKey: 'original-en', chapterNumber: 1, kind, ai: standard }), { ANTHROPIC_API_KEY: 'k', ASSETS: assets }, ctx, allow, { cache, store, fetchAnthropic: model, holdGuestSpend: held })
      expect(await response.json()).toEqual({ beats, kind, chapterNumber: 1, through: null, source: 'static' })
    }
    expect(assets.fetched).toEqual(['/data/summaries/frank-original-en.json'])
    expect(model).not.toHaveBeenCalled()
    expect(store.get).not.toHaveBeenCalled()
    expect(cache.match).not.toHaveBeenCalled()
    // Pre-made cards cost nothing: no hold on the guest ceiling.
    expect(held).not.toHaveBeenCalled()
  })

  it('Detailed, a reader\'s own instructions and a chapter the file lacks still generate', async () => {
    const beatsJson = JSON.stringify({ beats: [{ title: 'Made Now', text: 'A generated card.' }] })
    const model = vi.fn(async () => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: beatsJson }], usage: { input_tokens: 1, output_tokens: 1 } }))
    const env = { ANTHROPIC_API_KEY: 'k', ASSETS: fakeAssets() }
    for (const body of [
      { chapterNumber: 1, ai: { length: 'detailed', row: 'summary' } },
      { chapterNumber: 1, ai: { ...standard, instructions: ['Mention Elizabeth.'] } },
      { chapterNumber: 2, ai: standard },
    ]) {
      const response = await handleLabChapterNotes(post('/api/lab-chapter-notes', { bookId: 'frank', editionKey: 'original-en', kind: 'end', ...body }), env, ctx, allow, { cache: null, store: null, fetchAnthropic: model, holdGuestSpend: hold })
      expect(await response.json()).toMatchObject({ source: 'model' })
    }
    expect(model).toHaveBeenCalledTimes(3)
  })

  it('the whole book\'s Summary: an entry from the file, alone and in the one stored lookup', async () => {
    const env = { ANTHROPIC_API_KEY: 'k', ASSETS: fakeAssets() }, held = vi.fn(hold)
    const one = await handleLabCatchUp(post('/api/lab-catch-up', { bookId: 'frank', editionKey: 'original-en', unitId: 'ch-1' }), env, ctx, allow, { cache: null, store: null, holdGuestSpend: held })
    expect(await one.json()).toMatchObject({ source: 'static', summary: file().summary!['ch-1'] })
    const all = await handleLabCatchUp(post('/api/lab-catch-up', { bookId: 'frank', editionKey: 'original-en', stored: true }), env, ctx, allow, { cache: null, store: null, holdGuestSpend: held })
    expect(await all.json()).toEqual({ entries: { 'ch-1': file().summary!['ch-1'] }, version: CATCH_UP_PROMPT_VERSION })
    expect(held).not.toHaveBeenCalled()
  })
})
