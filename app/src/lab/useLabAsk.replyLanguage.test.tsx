// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useLabAsk, type UseLabAskOptions } from './useLabAsk'
import { writeAiSettings, readReplyLanguageChoice, replyLanguageAi, writeReplyLanguageChoice, withAiPrefs } from './labAiPrefs'
import { defaultAiSettings } from '../aiSettings'
import { companionReplyLanguage, parseCompanionRequest } from '../companion/companionRequest'
import { fetchCatchUpEntry, catchUpMemoryKey } from './labCatchUp'
import { chapterNotesKey } from './labChapterNotes'
import { buildLabTalkPrompt } from './labDirectVoice'
import { resolveReplyLanguage } from '../companion/replyLanguage'
import { DANISH, ENGLISH } from '../i18n/languages'
import type { CatchUpEntry } from '../catchUp'

// All AI is mocked: fetch is stubbed in every test; nothing leaves the process.
vi.mock('../data/editionLoader', () => ({ loadEditionWindow: vi.fn() }))
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ session: null, likelyAuthenticated: false }) }))
vi.mock('../hooks/useVoiceSession', () => ({
  useVoiceSession: () => ({ state: 'idle', activity: 'idle', connection: 'idle', isActive: false, stop: vi.fn(), setAssistantPace: vi.fn() }),
}))
vi.mock('../utils/analytics', () => ({ trackEvent: vi.fn() }))

const paragraphs = ['Jeg ved ikke, hvilket indtryk mine anklagere har gjort på jer, athenere.']
const base: UseLabAskOptions = {
  bookId: 'apology', editionKey: 'modern-da', bookTitle: 'Forsvarstalen', bookAuthor: 'Platon',
  chapterLabel: 'Forsvaret', chapterNumber: 1, paragraphs, paragraphIndex: 0,
  signedIn: true, authToken: 'fixture', userId: null, voiceToolAdapter: {} as UseLabAskOptions['voiceToolAdapter'],
}
const answer = () => new Response('event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Et svar."}}\n\nevent: message_stop\ndata: {"type":"message_stop"}\n\n', { headers: { 'Content-Type': 'text/event-stream' } })

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); vi.clearAllMocks() })

/** The companion request an Explain sends, as the Worker parses it. */
async function explainBody(options: Partial<UseLabAskOptions>, editionKey: string): Promise<Record<string, unknown>> {
  const fetcher = vi.fn().mockImplementation(async () => answer())
  vi.stubGlobal('fetch', fetcher)
  const { result } = renderHook(() => useLabAsk({ ...base, ...options }))
  await result.current.explainSelection({ text: 'hvilket indtryk', editionKey, paragraphs, paragraphIndex: 0 }, vi.fn())
  return JSON.parse(String(fetcher.mock.calls[0][1].body)).companion as Record<string, unknown>
}

it('a Danish edition request carries da, an English one en (Explain, Følg bogen)', async () => {
  const danish = await explainBody({}, 'modern-da')
  expect(danish.context).toMatchObject({ bookId: 'apology', editionKey: 'modern-da' })
  // Følg bogen sends nothing of its own: the Worker takes the language from the edition on its allowlist.
  expect(danish).not.toHaveProperty('ai.replyLanguage')
  expect(companionReplyLanguage(parseCompanionRequest(danish)!)?.code).toBe('da')
  cleanup()
  const english = await explainBody({ editionKey: 'modern-en' }, 'modern-en')
  expect(english.context).toMatchObject({ bookId: 'apology', editionKey: 'modern-en' })
  expect(companionReplyLanguage(parseCompanionRequest(english)!)?.code).toBe('en')
})

it('the reader\'s Sprog rides in ai.replyLanguage on every request, and Følg bogen removes it', async () => {
  expect(readReplyLanguageChoice()).toBe('book')
  writeReplyLanguageChoice('da')
  expect(readReplyLanguageChoice()).toBe('da')
  const english = await explainBody({ editionKey: 'modern-en' }, 'modern-en')
  expect(english.ai).toMatchObject({ replyLanguage: 'da' })
  expect(companionReplyLanguage(parseCompanionRequest(english)!)).toEqual({ code: 'da', edition: 'en', chosen: true })
  expect(withAiPrefs({ intent: 'ask' })).toMatchObject({ ai: { replyLanguage: 'da' } })
  expect(replyLanguageAi()).toEqual({ replyLanguage: 'da' })
  writeReplyLanguageChoice('book')
  expect(replyLanguageAi()).toBeUndefined()
  expect(readReplyLanguageChoice()).toBe('book')
  // The rest of the settings are kept when Sprog changes.
  writeAiSettings({ ...defaultAiSettings(), instructions: 'Keep it plain.' })
  writeReplyLanguageChoice('en')
  expect(JSON.parse(localStorage.getItem('tinct:ai-settings')!).settings).toMatchObject({ instructions: 'Keep it plain.', replyLanguage: 'en' })
})

it('Catch me up sends Sprog with each entry and keeps each language\'s entries apart in its memory', async () => {
  const entry: CatchUpEntry = { key: 'part-part-1', kind: 'unit', title: 'Part 1', chapters: [1, 2], request: { bookId: 'apology', editionKey: 'modern-en', unitId: 'part-part-1' } } as CatchUpEntry
  const bodies: unknown[] = []
  const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => { bodies.push(JSON.parse(String(init.body))); return { ok: true, status: 200, json: async () => ({ summary: 'Anna ankommer.', chapters: [1, 2] }) } })
  const english = catchUpMemoryKey(entry)
  writeReplyLanguageChoice('da')
  expect(catchUpMemoryKey(entry)).toBe(`${english}/reply-da`)
  await fetchCatchUpEntry(entry, { fetchImpl })
  expect(bodies[0]).toMatchObject({ bookId: 'apology', editionKey: 'modern-en', ai: { replyLanguage: 'da' } })
  writeReplyLanguageChoice('book')
  await fetchCatchUpEntry(entry, { fetchImpl })
  expect(bodies[1]).not.toHaveProperty('ai')
})

it('the device\'s chapter-notes key carries the resolved language, as the Worker\'s does', () => {
  const card = { bookId: 'apology', editionKey: 'modern-da', chapterNumber: 1, kind: 'end' as const }
  expect(chapterNotesKey(card)).toMatch(/\/reply-da$/)
  expect(chapterNotesKey({ ...card, editionKey: 'modern-en' })).not.toMatch(/reply-/)
  expect(chapterNotesKey({ ...card, editionKey: 'modern-en', ai: { replyLanguage: 'da' } })).toMatch(/\/reply-da$/)
})

it('Talk speaks the reply language: the line after Tinct\'s prompt, none for English by default', () => {
  const context = { bookTitle: 'Forsvarstalen', bookAuthor: 'Platon', chapterLabel: 'Forsvaret', chapterNumber: 1, paragraphs, paragraphIndex: 0, bookId: 'apology', editionKey: 'modern-da' }
  const danish = buildLabTalkPrompt(context, [], null, resolveReplyLanguage('apology', 'modern-da'))
  expect(danish.instructions).toContain(DANISH.ai.talk)
  const english = buildLabTalkPrompt({ ...context, editionKey: 'modern-en' }, [], null, resolveReplyLanguage('apology', 'modern-en'))
  expect(english.instructions).toBeUndefined()
  const chosen = buildLabTalkPrompt(context, [], null, resolveReplyLanguage('apology', 'modern-da', 'en'))
  expect(chosen.instructions).toContain(ENGLISH.ai.talk)
})
