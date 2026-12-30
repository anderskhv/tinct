// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReaderLanguageContext } from '../../../../i18n/useReaderCopy'
import { readerTextFor } from '../../../../i18n/readerCopy'
import { LabChatError } from '../../../labCompanion'
import { LAB_AI_ACTIONS_KEY } from '../../../labAccountPrompt'
import type { AiAllowance } from '../../../labAiAllowance'
import type { LabChapter } from '../../../labSource'
import { resetCatchUpMemory } from '../../../labCatchUp'
import {
  NrAiFailureLine,
  NrAllowanceBlock,
  NrCatchUp,
  NrGuestLimitLine,
  NrKeptOnDeviceLine,
  NrWait,
  nrAiNotice,
  nrAllowanceDate,
  nrAllowanceUsedUp, nrAllowanceNote,
  nrCatchUpEntryLabel,
  nrCatchUpPlace,
  nrGuestLimitHrefs,
  nrGuestLimited,
  nrKeepQuestion,
  nrNoticeWords,
  nrTakeKeptQuestion,
} from '.'

const en = readerTextFor('en')
const da = readerTextFor('da')
const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
/** Text as a browser's innerText reads blocks and flex items: one space between the children (jsdom has no layout). */
const blocks = (element: Element | null) => [...(element?.children ?? [])].map(text).filter(Boolean).join(' ')

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

// DESIGN-RULES.md 12.1, 12.2; INTERACTION.md R-182–R-184, R-188; the frames' copy (assertion files of F252–F286).
describe('a failed answer says one quiet line, in production’s words (rule 12.2)', () => {
  const words = (input: Parameters<typeof nrAiNotice>[0]) => {
    const notice = nrAiNotice(input)
    return { kind: notice.kind, words: nrNoticeWords(en, notice), retry: notice.retry }
  }

  it('a card that got a 500 could not be loaded; chat says it was interrupted (F252, F256)', () => {
    expect(words({ error: new LabChatError('http_500'), surface: 'card', action: 'explain' }))
      .toEqual({ kind: 'ai-error', words: 'The answer could not be loaded. Please try again.', retry: true })
    expect(words({ error: new Error('network'), surface: 'card', action: 'explain' }).kind).toBe('ai-error')
    expect(words({ error: new LabChatError('http_500'), surface: 'chat', action: 'chat' }))
      .toEqual({ kind: 'ai-interrupted', words: 'The answer was interrupted. Please try again.', retry: true })
  })

  it('a stream that broke off is interrupted (F254); busy and overloaded keep production’s two lines (F253, F257)', () => {
    expect(words({ error: new LabChatError(), surface: 'card', action: 'ask' }).words).toBe('The answer was interrupted. Please try again.')
    expect(words({ error: new LabChatError('overloaded_error'), surface: 'card', action: 'ask' }))
      .toEqual({ kind: 'ai-busy', words: 'The answer service is busy. Please try again shortly.', retry: true })
    expect(words({ error: new LabChatError('rate_limit_error'), surface: 'chat', action: 'chat' }))
      .toEqual({ kind: 'ai-busy', words: 'Chat is busy. Please try again in a minute.', retry: true })
  })

  it('each English line is production’s LabChatError message, letter for letter', () => {
    for (const type of ['rate_limit_error', 'overloaded_error', 'authentication_error', 'interrupted', 'ai_resting']) {
      expect(nrNoticeWords(en, nrAiNotice({ error: new LabChatError(type), surface: 'chat', action: 'chat' }))).toBe(new LabChatError(type).message)
    }
  })

  it('offline: the action’s own line, no retry (N-37; F268, F269)', () => {
    expect(words({ error: null, surface: 'card', action: 'explain', online: false }))
      .toEqual({ kind: 'offline', words: 'Explain needs a connection. You can keep reading.', retry: false })
    expect(words({ error: null, surface: 'chat', action: 'chat', online: false }).words).toBe('Chat needs a connection. You can keep reading.')
    expect(words({ error: null, surface: 'card', action: 'counterpoint', online: false }).words).toBe('Counterpoint needs a connection. You can keep reading.')
    expect(nrNoticeWords(da, nrAiNotice({ error: null, surface: 'card', action: 'explain', online: false }))).toBe('Forklaring kræver forbindelse. Du kan læse videre.')
  })

  it('the guest limit and the allowance win over any error', () => {
    expect(nrAiNotice({ error: new LabChatError('http_429'), surface: 'card', action: 'ask', guestLimited: true }).kind).toBe('guest-limit')
    expect(nrAiNotice({ error: new LabChatError('http_402'), surface: 'card', action: 'summary', allowanceUsedUp: true }))
      .toMatchObject({ kind: 'allowance', retry: false })
    expect(nrAiNotice({ error: new LabChatError('allowance_used'), surface: 'chat', action: 'chat' }).kind).toBe('allowance')
  })

  it('renders as the frames read it: "… · try again", italic text and a link (F252)', () => {
    const retry = vi.fn()
    render(<NrAiFailureLine notice={nrAiNotice({ error: null, surface: 'card', action: 'explain' })} onRetry={retry} />)
    const line = screen.getByTestId('nr-notice')
    expect(line.getAttribute('data-notice')).toBe('ai-error')
    expect(text(line)).toBe('The answer could not be loaded. Please try again. · Try again')
    // The words are italic; in a card the last one is held with the link (F254, F255), so read every italic run.
    expect([...line.querySelectorAll('i')].map(run => run.textContent).join('')).toBe('The answer could not be loaded. Please try again.')
    fireEvent.click(screen.getByTestId('nr-notice-retry'))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('offers no "try again" offline', () => {
    render(<NrAiFailureLine notice={nrAiNotice({ error: null, surface: 'card', action: 'explain', online: false })} onRetry={() => {}} />)
    expect(screen.queryByTestId('nr-notice-retry')).toBeNull()
    expect(text(screen.getByTestId('nr-notice'))).toBe('Explain needs a connection. You can keep reading.')
  })

  it('kept on this device only: "Retry saving · Copy" (N-36; F255)', () => {
    const save = vi.fn(), copy = vi.fn()
    render(<NrKeptOnDeviceLine onRetrySaving={save} onCopy={copy} />)
    expect(text(screen.getByTestId('nr-notice'))).toBe('Kept on this device only: it could not be saved to your account. · Retry saving · Copy')
    fireEvent.click(screen.getByTestId('nr-notice-retry-saving'))
    fireEvent.click(screen.getByTestId('nr-notice-copy'))
    expect(save).toHaveBeenCalledOnce()
    expect(copy).toHaveBeenCalledOnce()
  })
})

// DESIGN-RULES.md 12.3; NEW-BEHAVIOUR.md N-34; INTERACTION.md R-185; F275–F278.
describe('a guest’s eleventh AI action keeps the question', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear() })

  it('uses production’s gate: ten actions, then the line (labAccountPrompt.ts)', () => {
    localStorage.setItem(LAB_AI_ACTIONS_KEY, '9')
    expect(nrGuestLimited(false)).toBe(false)
    localStorage.setItem(LAB_AI_ACTIONS_KEY, '10')
    expect(nrGuestLimited(false)).toBe(true)
    expect(nrGuestLimited(true)).toBe(false)
    // Deciding counts nothing.
    expect(localStorage.getItem(LAB_AI_ACTIONS_KEY)).toBe('10')
  })

  it('keeps the typed question across sign-in and gives it back once', () => {
    nrKeepQuestion('card-1', 'What magic does he mean?')
    expect(sessionStorage.getItem('tinct:nr-kept-question:card-1')).toBe('What magic does he mean?')
    expect(nrTakeKeptQuestion('card-1')).toBe('What magic does he mean?')
    expect(nrTakeKeptQuestion('card-1')).toBeNull()
  })

  it('reads "Create a free account to keep using AI. Your question is kept. · Create one · Sign in" (F278)', () => {
    const hrefs = nrGuestLimitHrefs('/reader?book=moby-dick')
    expect(hrefs.create).toBe('/sign-in?mode=create&returnTo=%2Freader%3Fbook%3Dmoby-dick')
    expect(hrefs.signIn).toBe('/sign-in?returnTo=%2Freader%3Fbook%3Dmoby-dick')
    render(<NrGuestLimitLine createHref={hrefs.create} signInHref={hrefs.signIn} place="chat" />)
    const line = screen.getByTestId('nr-notice')
    expect(line.getAttribute('data-notice')).toBe('guest-limit')
    expect(text(line)).toBe('Create a free account to keep using AI. Your question is kept. · Create one · Sign in')
    expect(screen.getByTestId('nr-notice-create').getAttribute('href')).toBe(hrefs.create)
  })
})

const allowance = (patch: Partial<AiAllowance>): AiAllowance => ({
  usedFraction: 0.9, monthUsedFraction: 0.9, topUpLeftFraction: null, state: 'low', resetsAt: '2027-01-01T00:00:00Z',
  hasTopUp: false, hasAllowance: true, topUps: ['chat_pack_200', 'top_up_10'], ...patch,
})

// DESIGN-RULES.md 12.4; NEW-BEHAVIOUR.md N-35; INTERACTION.md R-187; F281–F286.
describe('the allowance shows only when it matters', () => {
  it('prints the reset day as the frames do, in either language', () => {
    expect(nrAllowanceDate('2027-01-01T00:00:00Z')).toBe('1 January')
    expect(nrAllowanceDate('2027-01-01T00:00:00Z', 'da')).toBe('1. januar')
    expect(nrAllowanceDate(null)).toBeNull()
    expect(nrAllowanceNote(en, allowance({}))).toBe('Running low. Resets 1 January')
    expect(nrAllowanceNote(en, allowance({ state: 'used_up', usedFraction: 1 }))).toBe('Resets 1 January')
  })

  it('nothing above the low level; a row when low (F281, F284)', () => {
    const { container, rerender } = render(<NrAllowanceBlock allowance={allowance({ state: 'ok', usedFraction: 0.3 })} />)
    expect(container.innerHTML).toBe('')
    rerender(<NrAllowanceBlock allowance={null} />)
    expect(container.innerHTML).toBe('')
    rerender(<NrAllowanceBlock allowance={allowance({})} />)
    expect(blocks(screen.getByTestId('nr-ai-use'))).toBe('AI use Running low. Resets 1 January')
    expect((screen.getByTestId('nr-ai-use').querySelector('i') as HTMLElement).style.width).toBe('90%')
    expect(screen.queryByTestId('nr-top-up')).toBeNull()
    expect(screen.queryByTestId('nr-notice')).toBeNull()
  })

  it('used up: the full bar, the paused line, "Top up $5 $10" (F282, F285)', () => {
    render(<NrAllowanceBlock allowance={allowance({ state: 'used_up', usedFraction: 1 })} />)
    expect(blocks(screen.getByTestId('nr-ai-use'))).toBe('AI use Resets 1 January')
    expect(text(screen.getByTestId('nr-notice'))).toBe('AI features are paused until 1 January. Reading and listening carry on.')
    expect(screen.getByTestId('nr-notice').getAttribute('data-notice')).toBe('allowance')
    expect(blocks(screen.getByTestId('nr-top-up'))).toBe('Top up $5 $10')
  })

  it('a pill opens production’s checkout with the same request the account cards send, and nothing else', async () => {
    const calls: Array<{ url: string; body: unknown }> = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) })
      return new Response(JSON.stringify({ url: 'https://checkout.stripe.com/c/pay/test' }), { status: 200 })
    })
    const navigate = vi.fn()
    render(<NrAllowanceBlock allowance={allowance({ state: 'used_up', usedFraction: 1 })} getToken={() => 'token'} navigate={navigate} />)
    await act(async () => { fireEvent.click(screen.getAllByTestId('nr-top-up-pill')[1]) })
    expect(calls).toEqual([{ url: '/api/create-checkout', body: { type: 'top_up_10', return_to: '/' } }])
    expect(navigate).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/test')
  })

  it('a guest has no allowance row', () => {
    // On Free there is no month to spend: nothing shows and the question field stays (24 Dec 2026).
    expect(nrAllowanceUsedUp(allowance({ state: 'used_up', hasAllowance: false }))).toBe(false)
    expect(nrAllowanceUsedUp(allowance({ state: 'used_up' }))).toBe(true)
    const { container } = render(<NrAllowanceBlock allowance={allowance({ state: 'used_up', hasAllowance: false })} />)
    expect(container.innerHTML).toBe('')
  })
})

// MOTION.md M-28.
describe('waiting shows three dots, then one status line', () => {
  it('adds production’s "Still looking, back in a moment." once the answer is late', () => {
    vi.useFakeTimers()
    render(<NrWait />)
    expect(screen.getAllByTestId('nr-wait-dots')).toHaveLength(1)
    expect(screen.queryByTestId('nr-wait-line')).toBeNull()
    act(() => { vi.advanceTimersByTime(6_000) })
    expect(screen.getByTestId('nr-wait-line').textContent).toBe('Still looking, back in a moment.')
  })

  it('a status line of production’s replaces it', () => {
    render(<NrWait line="Reading Jeremiah 32…" stillLookingAfterMs={0} />)
    expect(screen.getAllByTestId('nr-wait-line').map(node => node.textContent)).toEqual(['Reading Jeremiah 32…'])
  })
})

const MOBY: LabChapter[] = [
  { number: 1, title: 'Chapter 1 — Loomings' },
  { number: 2, title: 'Chapter 2 — The Carpet-Bag' },
  { number: 3, title: 'Chapter 3 — The Spouter-Inn' },
  { number: 4, title: 'Chapter 4 — The Counterpane' },
] as unknown as LabChapter[]

// NEW-BEHAVIOUR.md N-33; ERRATA F186, F192; F181, F182, F186, F187, F191, F192.
describe('catch me up is a timeline ending at "you are here"', () => {
  beforeEach(() => resetCatchUpMemory())

  it('labels entries and the place as the frames do', () => {
    expect(nrCatchUpEntryLabel('Chapter 1 — Loomings')).toBe('Chapter 1 · Loomings')
    expect(nrCatchUpEntryLabel('Chapter 1 — Loomings – Chapter 3 — The Spouter-Inn')).toBe('Chapter 1 · Loomings – Chapter 3 · The Spouter-Inn')
    expect(nrCatchUpPlace(en, 'Chapter 1 — Loomings', 0)).toBe('Chapter 1 — Loomings, at the start')
    expect(nrCatchUpPlace(en, 'Chapter 1 — Loomings', 14)).toBe('Chapter 1 — Loomings, 14% in')
    expect(nrCatchUpPlace(da, 'Chapter 4 — The Counterpane', 34)).toBe('Chapter 4 — The Counterpane, 34 % inde')
  })

  it('in chapter 1 there is only "you are here", and nothing is asked for (F181, F191)', () => {
    vi.stubGlobal('fetch', () => { throw new Error('no request expected') })
    render(<NrCatchUp bookId="moby-dick" editionKey="original-en" chapters={MOBY} chapterNumber={1} chapterTitle="Chapter 1 — Loomings"
      paragraphIndex={0} completed={false} chapterPercent={0} placement="phone" />)
    const entries = screen.getAllByTestId('nr-catch-up-entry')
    expect(entries).toHaveLength(1)
    expect(entries[0].getAttribute('data-here')).toBe('true')
    expect(blocks(entries[0])).toBe('You are here Chapter 1 — Loomings, at the start')
  })

  it('recaps a converted book privately, only through the paragraph being read', async () => {
    const hex = 'ab'.repeat(12)
    const chapters = [
      { number: 1, title: 'One', paragraphs: ['The harbour.'] },
      { number: 2, title: 'Two', paragraphs: ['A ship.', 'It leaves.', 'The ending.'] },
    ]
    const requests: string[] = []
    const posts: unknown[] = []
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      requests.push(url)
      if (init.method === 'GET') return Response.json({ steps: [], current: null })
      posts.push(JSON.parse(String(init.body)))
      return Response.json({ recap: posts.length === 1 ? 'At the harbour.' : 'The ship left the harbour.' })
    })
    render(<NrCatchUp bookId={`userbook-${hex}`} editionKey="own-en" chapters={chapters} chapterNumber={2} chapterTitle="Two"
      own={{ hex, chapters, title: 'So far' }} readToken={async () => 'test'} paragraphIndex={1} completed={false} chapterPercent={50} placement="panel" />)
    await screen.findByText('The ship left the harbour.')
    expect(requests).toEqual([`/api/own-catch-up?book=${hex}&through=2`, '/api/own-catch-up', '/api/own-catch-up'])
    expect(posts[1]).toMatchObject({ book: hex, chapter: 2, text: 'A ship.\n\nIt leaves.', through: 1, previous: 'At the harbour.' })
    expect(screen.getAllByTestId('nr-catch-up-entry').map(blocks)).toEqual(['So far The ship left the harbour.', 'You are here Two, 50% in'])
  })

  it('in chapter 4 asks production’s route for each earlier chapter and folds all but the latest on the spread (F187)', async () => {
    const asked: number[][] = []
    const summaries: Record<number, string> = { 1: 'Ishmael goes to sea.', 2: 'He reaches New Bedford.', 3: 'At the Spouter-Inn he meets Queequeg.' }
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      expect(url).toBe('/api/lab-catch-up')
      const body = JSON.parse(String(init.body)) as { unitId: string; placeChapter: number }
      expect(body.placeChapter).toBe(4)
      const chapter = Number(/^ch-(\d+)$/.exec(body.unitId)?.[1])
      asked.push([chapter])
      return new Response(JSON.stringify({ summary: summaries[chapter], unitId: body.unitId, chapters: [chapter], complete: true }), { status: 200 })
    })
    render(<NrCatchUp bookId="moby-dick" editionKey="original-en" chapters={MOBY} chapterNumber={4} chapterTitle="Chapter 4 — The Counterpane"
      paragraphIndex={3} completed={false} chapterPercent={34} placement="panel" />)
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(asked.flat().sort()).toEqual([1, 2, 3])
    const entries = screen.getAllByTestId('nr-catch-up-entry')
    expect(entries.map(blocks)).toEqual([
      'Chapter 1 · Loomings Ishmael goes to sea.',
      'Chapter 2 · The Carpet-Bag He reaches New Bedford.',
      'Chapter 3 · The Spouter-Inn At the Spouter-Inn he meets Queequeg.',
      'You are here Chapter 4 — The Counterpane, 34% in',
    ])
    expect(entries.map(entry => entry.getAttribute('data-folded'))).toEqual(['true', 'true', null, null])
    fireEvent.click(entries[0].querySelector('button')!)
    expect(entries[0].getAttribute('data-folded')).toBe('false')
  })

  it('the margin card folds nothing (F182)', async () => {
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as { unitId: string }
      const chapter = Number(/^ch-(\d+)$/.exec(body.unitId)?.[1])
      return new Response(JSON.stringify({ summary: `Chapter ${chapter} in short.`, chapters: [chapter] }), { status: 200 })
    })
    render(<NrCatchUp bookId="moby-dick" editionKey="original-en" chapters={MOBY} chapterNumber={4} chapterTitle="Chapter 4 — The Counterpane"
      paragraphIndex={3} completed={false} chapterPercent={34} placement="margin" />)
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(screen.getAllByTestId('nr-catch-up-entry').every(entry => !entry.hasAttribute('data-folded'))).toBe(true)
  })

  it('speaks Danish with Sprog = Danish', () => {
    render(<ReaderLanguageContext.Provider value="da">
      <NrCatchUp bookId="moby-dick" editionKey="original-en" chapters={MOBY} chapterNumber={1} chapterTitle="Chapter 1 — Loomings"
        paragraphIndex={0} completed={false} chapterPercent={0} placement="panel" />
    </ReaderLanguageContext.Provider>)
    expect(blocks(screen.getByTestId('nr-catch-up-entry'))).toBe('Du er her Chapter 1 — Loomings, ved begyndelsen')
  })
})
