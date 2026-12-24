// @vitest-environment jsdom
/**
 * "Kept on this device only" (NEW-BEHAVIOUR N-36, INTERACTION R-116, frame F255): a card the device stored whose
 * account commit failed is flagged until a commit holds it; "retry saving" sends the same write at once. The flag is
 * read only by the new reader; the commit's timing (the 20-second window) is production's and unchanged.
 */
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatConversation } from '../types'
import type { LabChatCloudCommitResult } from './labChatHistory'

const account = vi.hoisted(() => ({
  read: vi.fn(async () => null),
  commit: vi.fn(async (_bookId: string, _rows: ChatConversation[], _rev: number | null): Promise<LabChatCloudCommitResult> =>
    ({ applied: false, conflict: false, row: null })),
}))
vi.mock('./labChatHistory', async importOriginal => ({
  ...await importOriginal<typeof import('./labChatHistory')>(),
  createLabChatHistoryCloud: () => account,
  migrateLegacyLabChatHistoryCloud: async () => {},
}))
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ session: null, likelyAuthenticated: false }) }))
vi.mock('../hooks/useVoiceSession', () => ({
  useVoiceSession: () => ({ state: 'idle', activity: 'idle', connection: 'idle', isActive: false, stop: vi.fn(), setAssistantPace: vi.fn() }),
}))
vi.mock('../utils/analytics', () => ({ trackEvent: vi.fn() }))

import { useLabAsk, type UseLabAskOptions } from './useLabAsk'
import type { SharedReaderCard } from './sharedReader/sharedReaderCards'
import { LAB_CHAT_COMMIT_COALESCE_MS } from './labChatHistory'

const options: UseLabAskOptions = {
  bookId: 'bible', bookTitle: 'The Bible', bookAuthor: 'Various', editionKey: 'web-en',
  chapterLabel: 'Sirach 1', chapterNumber: 900, paragraphs: ['All wisdom comes from the Lord.'],
  paragraphIndex: 0, userId: 'synthetic-reader', sharedReader: true,
  voiceToolAdapter: {} as UseLabAskOptions['voiceToolAdapter'],
}
const card: SharedReaderCard = {
  source: { kind: 'catalogue', bookId: 'bible' }, id: 'react_1000', kind: 'explain',
  chapterNumber: 900, text: 'All wisdom comes from the Lord.',
  anchor: { editionKey: 'web-en', chapterNumber: 900, paragraphIndex: 0, fromWord: 0, endParagraphIndex: 0, toWord: 7 },
  turns: [{ role: 'assistant', content: 'This synthetic answer explains the source of wisdom.' }], at: 1000, u: 1001,
}

beforeEach(() => {
  account.read.mockReset().mockResolvedValue(null)
  account.commit.mockReset().mockRejectedValue(new Error('commit_user_data 500'))
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear() })

it('flags a stored card once its account commit fails, and clears it when the retry is held', async () => {
  const { result } = renderHook(() => useLabAsk(options))
  await vi.waitFor(() => expect(result.current.historyStatus).toBe('ready'))
  vi.useFakeTimers()
  act(() => { expect(result.current.saveCard(card)).toBe(true) })
  expect(result.current.cardAccountFailed(card.id)).toBe(false)
  // Production's window: nothing is committed, and nothing said, before it ends.
  await act(async () => { await vi.advanceTimersByTimeAsync(LAB_CHAT_COMMIT_COALESCE_MS - 1) })
  expect(account.commit).not.toHaveBeenCalled()
  expect(result.current.cardAccountFailed(card.id)).toBe(false)
  await act(async () => { await vi.advanceTimersByTimeAsync(1) })
  expect(account.commit).toHaveBeenCalledTimes(1)
  expect(result.current.cardAccountFailed(card.id)).toBe(true)
  expect(result.current.cardAccountFailed('react_other')).toBe(false)

  account.commit.mockImplementation(async (_bookId, rows) => ({ applied: true, conflict: false, row: { conversations: rows, rev: 1 } }))
  await act(async () => {
    result.current.retryCardAccountSave(card.id)
    await vi.advanceTimersByTimeAsync(0)
  })
  expect(account.commit).toHaveBeenCalledTimes(2)
  expect(account.commit.mock.calls[1][1].some(row => row.card?.id === card.id)).toBe(true)
  expect(result.current.cardAccountFailed(card.id)).toBe(false)
})

it('never flags a card for a signed-out reader (no account write)', async () => {
  const { result } = renderHook(() => useLabAsk({ ...options, userId: null }))
  vi.useFakeTimers()
  act(() => { expect(result.current.saveCard(card)).toBe(true) })
  await act(async () => { await vi.advanceTimersByTimeAsync(LAB_CHAT_COMMIT_COALESCE_MS * 2) })
  expect(account.commit).not.toHaveBeenCalled()
  expect(result.current.cardAccountFailed(card.id)).toBe(false)
})
