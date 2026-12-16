// An Ask opens blank and is its own conversation; Chat keeps the whole thread (Anders, 1 Dec 2026).
import { describe, expect, it } from 'vitest'
import { freshAskConversation, freshAskTurns } from './readingChatTurns'
import { cleanOpenSpace } from './LabAskPane'
import type { LabAskTurn } from './labAsk'

const turn = (id: string, role: 'user' | 'assistant', timestamp: number, conversationId: string | null, bookId = 'bible'): LabAskTurn =>
  ({ id, role, content: id, source: 'typed', timestamp, conversationId, bookId }) as LabAskTurn

const earlier = [turn('marry-q', 'user', 100, null), turn('marry-a', 'assistant', 101, null)]

describe('a fresh Ask', () => {
  it('shows nothing from before it opened', () => {
    expect(freshAskTurns(earlier, { bookId: 'bible', since: 200 })).toEqual([])
  })

  it('shows its own question and answer, and follow-ups in the same conversation', () => {
    const turns = [...earlier, turn('flee-q', 'user', 210, 'conv_1'), turn('flee-a', 'assistant', 211, 'conv_1'), turn('flee-q2', 'user', 300, 'conv_1')]
    expect(freshAskConversation(turns, { bookId: 'bible', since: 200 })).toBe('conv_1')
    expect(freshAskTurns(turns, { bookId: 'bible', since: 200 }).map(t => t.id)).toEqual(['flee-q', 'flee-a', 'flee-q2'])
  })

  it('a question in another book is not this Ask', () => {
    const turns = [turn('other', 'user', 250, 'conv_x', 'hamlet')]
    expect(freshAskConversation(turns, { bookId: 'bible', since: 200 })).toBeNull()
  })
})

describe('Chat opens on blank space', () => {
  it('is at least a screen high, so earlier messages start out of view while the sheet slides up', () => {
    expect(cleanOpenSpace(120, 844)).toBe(844)
    expect(cleanOpenSpace(900, 844)).toBe(900)
  })
})
