import type { ChatConversation } from '../../../types'
import type { LabHighlight } from '../../labHighlights'
import { isCardTombstone } from '../../labChatHistory'
import { isAppWrittenTurn, notebookAiItem } from '../../labNotebookItem'
import { notePlainText } from '../../notes/noteMarkdown'

type Moment = { kind: 'question' | 'note' | 'passage' | 'card'; chapter: number; text: string; at: number }

/** A short, literal reading record. Never use a generated answer, chat preview,
 * summary, deleted item or request prepared by the app as the reader's words.
 * Only the private view renders excerpts. Nothing here is written or sent. */
export function finishRecap(bookId: string, chats: readonly ChatConversation[], marks: readonly LabHighlight[]) {
  const moments: Moment[] = []
  const seen = new Set<string>()
  let questions = 0, cards = 0
  for (const chat of chats) {
    if (chat.bookId !== bookId || isCardTombstone(chat) || seen.has(chat.id)) continue
    seen.add(chat.id)
    const turns = chat.messages.filter(message => message.role === 'user')
    const first = notebookAiItem(chat)
    if (chat.card && !first.question && chat.messages.some(m => m.role === 'assistant' && m.isComplete !== false && m.content.trim())) {
      cards++
      if (first.passage) moments.push({ kind: 'card', chapter: chat.chapterNumber, text: first.passage, at: chat.card.at })
    }
    for (const [i, turn] of turns.entries()) {
      if (turn.bookId !== bookId || turn.chapterAction || turn.chapterDivider || turn.refreshAction || turn.shownExplanation) continue
      const text = i === 0 ? first.question : turn.content.trim()
      if (!text || text === chat.card?.text?.trim() || isAppWrittenTurn(text)) continue
      questions++
      moments.push({ kind: 'question', chapter: turn.chapterNumber ?? chat.chapterNumber, text, at: turn.timestamp })
    }
  }
  for (const mark of marks) {
    if (mark.bookId !== bookId) continue
    const note = mark.note?.trim()
    const text = note ? notePlainText(note) : (mark.groupText || mark.text)?.trim()
    if (text) moments.push({ kind: note ? 'note' : 'passage', chapter: mark.chapterNumber, text, at: mark.updatedAt ?? 0 })
  }
  // Prefer one example of each kind, then fill any remaining space in reading order.
  moments.sort((a, b) => b.at - a.at)
  const selected: Moment[] = []
  for (const distinct of [true, false]) {
    for (const item of moments) {
      if (selected.length === 3) break
      if (selected.some(other => other.text === item.text || (distinct && other.kind === item.kind))) continue
      selected.push(item)
    }
  }
  return { questions, cards, moments: selected.sort((a, b) => a.chapter - b.chapter || a.at - b.at) }
}
