import { expect, it } from 'vitest'
import type { ChatConversation, ChatMessage } from '../../../types'
import type { LabHighlight } from '../../labHighlights'
import { PRE_READER_CATALOGUE } from '../../../preReader/catalogue'
import { recommend } from './finishedBook'
import { finishRecap } from './finishRecap'

const bookId = 'moby-dick'
function message(id: string, content: string, role: ChatMessage['role'] = 'user'): ChatMessage {
  return { id, bookId, content, timestamp: 100, role }
}
function thread(id: string, ...messages: ChatMessage[]): ChatConversation {
  return { id, bookId, chapterNumber: 1, startTimestamp: 100, endTimestamp: 100, messages, preview: 'Never use preview text.' }
}
const mark: LabHighlight = {
  id: 'm', bookId, chapterNumber: 2, color: 'gold', updatedAt: 99,
  paragraphIndex: 1, fromWord: 0, endParagraphIndex: 1, toWord: 3, text: 'Call me Ishmael.',
}

it('recalls a follow-up, a formatted note and a passage without turning prompts or answers into questions', () => {
  const chat = thread('one', message('a', 'Explain this passage'), message('b', 'A reply', 'assistant'), message('c', 'Why the sea?'))
  chat.card = { kind: 'explain', chapterNumber: 1, id: 'x', u: 12, at: 12 }
  const recap = finishRecap(bookId, [chat, chat], [mark, { ...mark, id: 'n', chapterNumber: 3, note: '**Look** again.' }])
  expect(recap.questions).toBe(1)
  expect(recap.cards).toBe(1)
  expect(recap.moments.map(item => item.text)).toEqual(['Why the sea?', 'Call me Ishmael.', 'Look again.'])
})

it('rejects hidden prompts, tombstones, other books, dividers and generated text', () => {
  const chat = thread('one', message('1', 'Give me a primer'), message('2', 'A reply', 'assistant'),
    { ...message('3', 'Other book'), bookId: 'odyssey' }, { ...message('4', 'Divider'), chapterDivider: 2 })
  const deleted = { ...thread('deleted', message('z', 'Gone?')), card: { id: 'x', at: 1, u: 2, kind: 'ask', chapterNumber: 1, gone: true as const } }
  expect(finishRecap(bookId, [chat, deleted, { ...thread('other', message('5', 'Other?')), bookId: 'odyssey' }],
    [{ ...mark, bookId: 'odyssey' }])).toEqual({ questions: 0, cards: 0, moments: [] })
})

it('keeps the interaction count even when selecting just three distinct excerpts', () => {
  const result = finishRecap(bookId, [thread('one', ...['a', 'b', 'c', 'd'].map(id => message(id, id)))], [])
  expect(result.questions).toBe(4)
  expect(result.moments).toHaveLength(3)
})

it('uses live editorial choices beyond Frankenstein and the author’s catalogue for unpaired titles', () => {
  expect(recommend('odyssey', new Set(), 'en')?.bookId).toBe('iliad')
  expect(recommend('jekyll-and-hyde', new Set(), 'en')?.bookId).toBe('frankenstein')
  const fallback = recommend('poetics', new Set(), 'en')!
  const book = PRE_READER_CATALOGUE.booksById.get(fallback.bookId)!
  expect(book.author).toBe('Aristotle')
  expect(fallback.reason).toBe(book.blurb)
  expect(recommend('moby-dick', new Set(), 'en')).toBeNull()
})
