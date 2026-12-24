import type { ChatConversation } from '../types'
import type { LabAskTurn } from './labAsk'
import { parseContextualLookup, parsePartialContextualLookup } from '../components/reader/contextualLookup'

/** The question a Define card answers, as Chat shows it (marginPreviewCards.cardQuestion's wording). */
export const defineQuestion = (word: string) => `Define “${word.replace(/\s+/g, ' ').trim().slice(0, 80)}”.`
/** What keepExplanation writes over a card's answer handed to Chat or Talk. */
export const SHOWN_EXPLANATION_QUESTION = 'Explain this passage.'

/**
 * A Define answer as prose, or null when `raw` is not one. Define's answer is a JSON object (a definition, a person
 * or a place; sometimes inside a Markdown fence) that only its card knows how to draw. Chat showed it as written:
 * a fence, braces and keys (Anders, 18 Dec 2026, "there's still some json stuff in chat").
 */
export function lookupAnswerText(raw: string): string | null {
  const text = raw.trim()
  if (!/^(?:\{|`{3})/.test(text)) return null
  const lookup = parseContextualLookup(text) ?? parsePartialContextualLookup(text)
  if (!lookup) return null
  if (lookup.kind === 'definition') return lookup.definition.trim() || null
  if (lookup.kind === 'place') return [lookup.name.trim(), lookup.description.trim()].filter(Boolean).join(': ') || null
  return [[lookup.name.trim(), lookup.subtitle.trim()].filter(Boolean).join(': '), lookup.body.trim()].filter(Boolean).join('\n\n') || null
}

/**
 * Chat's turns as it reads them: a Define answer as its prose, and the line over a Define handed to Chat as
 * "Define “wrath”." (it was saved as "Explain this passage."). Turns already stored are read the same way.
 */
export function readableLookupTurns(turns: LabAskTurn[]): LabAskTurn[] {
  let changed = false
  const out = [...turns]
  turns.forEach((turn, index) => {
    const prose = turn.role === 'assistant' ? lookupAnswerText(turn.content) : null
    if (prose === null) return
    changed = true
    out[index] = { ...turn, content: prose }
    const asked = turns[index - 1]
    if (asked?.role === 'user' && asked.shownExplanation && asked.content === SHOWN_EXPLANATION_QUESTION && asked.highlightedText?.trim()) {
      out[index - 1] = { ...asked, content: defineQuestion(asked.highlightedText) }
    }
  })
  return changed ? out : turns
}

/** Presentation only: saved cards remain in Notebook, but join Chat only when discussed. */
export function readingChatTurns(turns: LabAskTurn[], conversations: ChatConversation[]): LabAskTurn[] {
  const hidden = new Set<string>()
  for (const row of conversations) {
    if (!row.card) continue
    if (row.card.kind === 'quiz') { hidden.add(row.id); continue }
    if (row.card.kind === 'ask') continue
    const firstAnswer = row.messages.findIndex(message => message.role === 'assistant')
    const seedIds = new Set(row.messages.slice(0, firstAnswer + 1).map(message => message.id))
    const discussed = row.messages.slice(firstAnswer + 1).some(message => message.role === 'user')
      || turns.some(turn => turn.conversationId === row.id && turn.role === 'user' && !seedIds.has(turn.id))
    if (!discussed) hidden.add(row.id)
  }
  // Legacy keepExplanation turns are created only by an explicit Chat/Talk handoff.
  return readableLookupTurns(turns.filter(turn => !hidden.has(turn.conversationId ?? '')))
}

/** Prefer the latest question already in the live thread over a pre-send saved snapshot. */
export function readingChatFocusTurn(turns: LabAskTurn[], conversation: ChatConversation | null): string | undefined {
  if (!conversation) return undefined
  return [...turns].reverse().find(turn => turn.conversationId === conversation.id && turn.role === 'user')?.id
    ?? [...conversation.messages].reverse().find(message => message.role === 'user')?.id
}

/** An Ask opened at `since` in `bookId`: it shows only its own conversation (Anders, 1 Dec 2026: "an Ask should be blank"). */
export interface FreshAsk { bookId: string; since: number }

/** The conversation an Ask started: the one its first question went into. */
export function freshAskConversation(turns: LabAskTurn[], fresh: FreshAsk): string | null {
  return turns.find(turn => turn.role === 'user' && turn.bookId === fresh.bookId && (turn.timestamp ?? 0) >= fresh.since && turn.conversationId)?.conversationId ?? null
}

/** What an Ask shows: its own conversation, nothing from before it opened. Earlier chat is only in Chat. */
export function freshAskTurns(turns: LabAskTurn[], fresh: FreshAsk): LabAskTurn[] {
  const conversation = freshAskConversation(turns, fresh)
  return turns.filter(turn => conversation ? turn.conversationId === conversation : (turn.timestamp ?? 0) >= fresh.since)
}
