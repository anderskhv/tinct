// @vitest-environment jsdom

/**
 * The new reader says "Kept on this device only" under a card whose account commit failed (NEW-BEHAVIOUR N-36,
 * INTERACTION R-116, frame F255). The writer reports such a commit through `onCommitFailed`; reporting changes nothing
 * about what is written or when (the coalescing window, the retained copy, the retry on the next push).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatConversation, ChatMessage } from '../types'
import {
  LAB_CHAT_COMMIT_COALESCE_MS,
  appendLabChatTurn,
  createLabChatCloudWriter,
  type LabChatHistoryCloud,
} from './labChatHistory'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  localStorage.clear()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function message(id: string, patch: Partial<ChatMessage> = {}): ChatMessage {
  return { id, role: 'user', content: `Turn ${id}`, timestamp: 1_790_000_000_000, isComplete: true, source: 'text', ...patch }
}

function flakyRow() {
  const state = { value: null as ChatConversation[] | null, rev: 0, failing: true }
  const commits: ChatConversation[][] = []
  const cloud: LabChatHistoryCloud = {
    async read() { return state.value ? { conversations: state.value, rev: state.rev } : null },
    async commit(_bookId, conversations) {
      commits.push(JSON.parse(JSON.stringify(conversations)))
      if (state.failing) throw new Error('commit_user_data 500')
      state.value = JSON.parse(JSON.stringify(conversations))
      state.rev += 1
      return { applied: true, conflict: false, row: { conversations: state.value as ChatConversation[], rev: state.rev } }
    },
  }
  return { cloud, state, commits }
}

const ids = (conversations: ChatConversation[]) => conversations.flatMap(c => c.messages.map(m => m.id))

describe('a commit the account did not take', () => {
  it('is reported with the value it carried, after the same window, and a later push still sends it', async () => {
    const { cloud, state, commits } = flakyRow()
    const failed: string[][] = []
    const held: string[][] = []
    const writer = createLabChatCloudWriter(cloud, new Map(), {
      coalesceMs: LAB_CHAT_COMMIT_COALESCE_MS,
      onCommitFailed: (_bookId, conversations) => failed.push(ids(conversations)),
      onCloudHolds: (_bookId, conversations) => held.push(ids(conversations)),
    })
    const first = appendLabChatTurn('bible', message('a1', { role: 'assistant' }), 497, 0)
    writer.push('bible', first)
    await vi.advanceTimersByTimeAsync(LAB_CHAT_COMMIT_COALESCE_MS - 1)
    expect(commits).toHaveLength(0)
    expect(failed).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(commits).toHaveLength(1)
    expect(failed).toEqual([['a1']])
    expect(writer.isDirty()).toBe(true)

    // "retry saving": the same write, now; the account takes it this time.
    state.failing = false
    writer.push('bible', first, { now: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(commits).toHaveLength(2)
    expect(held).toEqual([['a1']])
    expect(failed).toEqual([['a1']])
  })

  it('a commit that is taken reports nothing failed', async () => {
    const { cloud, state } = flakyRow()
    state.failing = false
    const onCommitFailed = vi.fn()
    const writer = createLabChatCloudWriter(cloud, new Map(), { coalesceMs: LAB_CHAT_COMMIT_COALESCE_MS, onCommitFailed })
    writer.push('bible', appendLabChatTurn('bible', message('q1'), 497, 0))
    await vi.advanceTimersByTimeAsync(LAB_CHAT_COMMIT_COALESCE_MS)
    expect(onCommitFailed).not.toHaveBeenCalled()
  })
})
