import type { ChatConversation } from '../types'
import { parseContextualLookup, parsePartialContextualLookup } from '../components/reader/contextualLookup'
import { parsePrimer } from '../companion/primerParse'

/**
 * What a saved AI item is, for notes & highlights and search (owner ruling 10 Dec 2026: "we should never state prompts
 * there, but the categories should be clear. So summary, Ask, Explain, etc."). A card's kind names it; a chapter action
 * (recap, primer, prepare) names it; anything else is a chat. The words the app sent for the reader (a card's stored
 * question, a chapter action's message, an instruction) are never shown: only a question the reader typed is, and
 * only as an Ask or a Chat.
 */
export type NotebookAiKind = 'summary' | 'primer' | 'catchup' | 'explain' | 'simplify' | 'define' | 'evaluate'
  | 'counterpoint' | 'quiz' | 'ask' | 'related' | 'chat'

export interface NotebookAiItem {
  kind: NotebookAiKind
  /** The passage the item was asked about, when it has one. */
  passage?: string
  /** The reader's own words: an Ask's or a chat's first question. Never a prompt the app wrote. */
  question?: string
  /** The answer (the first assistant reply with text). */
  answer?: string
}

const CARD_KIND: Record<string, NotebookAiKind> = {
  explain: 'explain', figure: 'explain', simplify: 'simplify', define: 'define', factcheck: 'evaluate', evaluate: 'evaluate',
  counterpoint: 'counterpoint', quiz: 'quiz', ask: 'ask', primer: 'primer', recap: 'summary', summary: 'summary',
  catchup: 'catchup', related: 'related',
}
const ACTION_KIND: Record<string, NotebookAiKind> = { discuss: 'summary', preview: 'primer', prepare: 'primer' }

/** The note a stored chapter action carries after its message (labChapterChat.chapterChatHistoryContent). */
const ASSOCIATION = /\n*\[Stored chapter association[\s\S]*$/

/**
 * Words the app itself has sent as a user turn, now or in earlier versions: the chapter actions' messages, the cards'
 * stored questions, and the instructions some older chapter-end and recap requests stored as the first turn
 * ("I've just finished reading … Give me a concise, grounded reflection …", "You are Tinct's reading companion …").
 */
/** labChapterChat.CHAPTER_CHAT_MESSAGES are among these, written out so this module loads nothing else. */
const APP_WORDS = /^(?:I[’']ve just finished reading|I have just finished reading|You are Tinct|Recap this chapter|Recap\b|Give me a primer|Prepare me for the next chapter|Catch me up|Before you start|Explain this (?:passage|figure)|Simplify this passage|Evaluate this passage|Fact-check this passage|Give a counterpoint|Quiz me|Define “|What does this relate to elsewhere|About this passage|Please answer\.)/i
const APP_KINDS: Array<[RegExp, NotebookAiKind]> = [
  [/^(?:I[’']ve|I have) just finished reading|^Recap\b|^You are Tinct/i, 'summary'],
  [/^Give me a primer|^Prepare me for the next chapter|^Before you start/i, 'primer'],
  [/^Catch me up/i, 'catchup'],
]

const JSON_OPEN = /^(?:\{|\[|```)/
const FENCED_JSON = /^```(?:json)?\s*([\s\S]*?)\s*```$/i
const PROSE_KEYS = ['definition', 'gist', 'summary', 'feedback', 'answer', 'description', 'body', 'text', 'thesis', 'subtitle', 'name'] as const

function lookupText(lookup: ReturnType<typeof parseContextualLookup> | ReturnType<typeof parsePartialContextualLookup>): string {
  if (!lookup) return ''
  if (lookup.kind === 'definition') return lookup.definition.trim()
  if (lookup.kind === 'place') return lookup.description.trim() || lookup.name.trim()
  return [lookup.subtitle, lookup.body].filter(Boolean).join(' ').trim() || lookup.name.trim()
}

/**
 * Readable prose for a stored assistant reply. Cards such as Define and Primer keep their structured JSON in storage
 * so the card view can render their full layout, but Notebook rows, search and exports must never show raw JSON.
 */
export function notebookAnswerText(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed || !JSON_OPEN.test(trimmed)) return trimmed

  const lookup = parseContextualLookup(trimmed) ?? parsePartialContextualLookup(trimmed)
  if (lookup) {
    const text = lookupText(lookup)
    if (text) return text
  }

  const primer = parsePrimer(trimmed)
  if (primer) {
    const first = primer.sections[0]?.items[0]
    const fallback = first
      ? ('term' in first ? (first.meaning ? `${first.term}: ${first.meaning}` : first.term) : first.text.replace(/\s*\{[^}]*\}\s*/g, ' ').trim())
      : ''
    return primer.gist || fallback
  }

  const candidate = FENCED_JSON.exec(trimmed)?.[1]?.trim() ?? trimmed
  if (candidate.startsWith('{') || candidate.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(candidate)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>
        if (Array.isArray(record.questions)) {
          if (typeof record.thesis === 'string' && record.thesis.trim()) return record.thesis.trim()
          if (Array.isArray(record.ideas) && typeof record.ideas[0] === 'string' && record.ideas[0].trim()) return record.ideas[0].trim()
          const firstQ = record.questions.find((q): q is { q: string } => Boolean(q && typeof q === 'object' && typeof (q as { q?: unknown }).q === 'string' && (q as { q: string }).q.trim()))
          if (firstQ) return firstQ.q.trim()
        }
        for (const key of PROSE_KEYS) {
          const value = record[key]
          if (typeof value === 'string' && value.trim()) return value.trim()
        }
      }
      return ''
    } catch {
      // Not valid JSON (e.g. a normal reply starting with "[Note]" or a code fence): keep as-is.
    }
  }
  return trimmed
}

/** Whether a user turn's text was written by the app, not typed by the reader. */
export function isAppWrittenTurn(content: string): boolean {
  const text = content.replace(ASSOCIATION, '').trim()
  return !text || APP_WORDS.test(text) || ASSOCIATION.test(content)
}

export function notebookAiItem(chat: ChatConversation): NotebookAiItem {
  const rawAnswer = chat.messages.find(message => message.role === 'assistant' && message.content.trim())?.content.trim()
  const answer = rawAnswer ? notebookAnswerText(rawAnswer) || undefined : undefined
  const firstUser = chat.messages.find(message => message.role === 'user')
  const card = chat.card
  if (card) {
    const kind = CARD_KIND[card.kind] ?? 'explain'
    // Only an Ask card's first turn is the reader's own (marginPreviewCards.cardShownMessages).
    // A turn that only repeats the passage is not a question (older Ask cards stored the passage as their first turn).
    const typed = kind === 'ask' && firstUser && !isAppWrittenTurn(firstUser.content) && firstUser.content.trim() !== card.text?.trim()
      ? firstUser.content.trim() : undefined
    return { kind, ...(card.text?.trim() ? { passage: card.text.trim() } : {}), ...(typed ? { question: typed } : {}), ...(answer ? { answer } : {}) }
  }
  const action = chat.messages.find(message => message.chapterAction)?.chapterAction
  if (action) return { kind: ACTION_KIND[action.kind] ?? 'summary', ...(answer ? { answer } : {}) }
  const passage = firstUser?.highlightedText?.trim()
  if (firstUser && isAppWrittenTurn(firstUser.content)) {
    const text = firstUser.content.trim()
    const kind = APP_KINDS.find(([pattern]) => pattern.test(text))?.[1] ?? (passage ? 'explain' : 'summary')
    return { kind, ...(passage ? { passage } : {}), ...(answer ? { answer } : {}) }
  }
  const question = firstUser?.content.trim()
  return { kind: passage ? 'ask' : 'chat', ...(passage ? { passage } : {}), ...(question ? { question } : {}), ...(answer ? { answer } : {}) }
}

/**
 * The words a list shows for a saved AI item when it has room for one line: the reader's question, else the answer's
 * opening. Never the app's prompt.
 */
export function notebookAiLine(chat: ChatConversation): string {
  const item = notebookAiItem(chat)
  return item.question || item.answer || ''
}
