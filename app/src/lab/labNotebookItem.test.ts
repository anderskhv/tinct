import { describe, expect, it } from 'vitest'
import type { ChatConversation, ChatMessage } from '../types'
import { contentsQuestion, searchContents } from './labContents'
import { isAppWrittenTurn, notebookAiItem } from './labNotebookItem'

// Owner ruling 10 Dec 2026: notes & highlights never shows a prompt the app wrote; every item says what it is.

const message = (role: 'user' | 'assistant', content: string, extra: Partial<ChatMessage> = {}): ChatMessage =>
  ({ id: role + content.length, role, content, timestamp: 1, ...extra })
const chat = (messages: ChatMessage[], card?: ChatConversation['card']): ChatConversation =>
  ({ id: 'c', bookId: 'moby-dick', chapterNumber: 1, startTimestamp: 1, endTimestamp: 2, messages, preview: messages[0]?.content.slice(0, 80) ?? '', ...(card ? { card } : {}) })
const PROMPT = 'I’ve just finished reading Loomings. Give me a concise, grounded reflection on what I should take from it.'

describe('notebookAiItem', () => {
  it('names a card by its kind and never shows its stored question', () => {
    const item = notebookAiItem(chat([message('user', 'Explain this passage.'), message('assistant', 'The narrator means…')],
      { id: 'x', kind: 'explain', chapterNumber: 1, text: 'Call me Ishmael.', at: 1, u: 1 }))
    expect(item).toEqual({ kind: 'explain', passage: 'Call me Ishmael.', answer: 'The narrator means…' })
  })
  it('keeps an Ask card’s question: the reader typed it', () => {
    const item = notebookAiItem(chat([message('user', 'moses?'), message('assistant', 'Moses is not named here…')],
      { id: 'x', kind: 'ask', chapterNumber: 1, text: 'a passage', at: 1, u: 1 }))
    expect(item).toMatchObject({ kind: 'ask', question: 'moses?', answer: 'Moses is not named here…' })
  })
  it('hides an instruction stored as a recap card’s first turn', () => {
    const item = notebookAiItem(chat([message('user', 'You are Tinct’s reading companion. Recap it for them…'), message('assistant', 'Ishmael goes to sea.')],
      { id: 'x', kind: 'recap', chapterNumber: 1, at: 1, u: 1 }))
    expect(item).toEqual({ kind: 'summary', answer: 'Ishmael goes to sea.' })
  })
  it('names a chapter action by what it did', () => {
    const action = { kind: 'discuss' as const, bookId: 'moby-dick', editionKey: 'original-en', chapterNumber: 1, chapterLabel: 'Loomings', targetChapterNumber: 1, targetChapterLabel: 'Loomings' }
    expect(notebookAiItem(chat([message('user', 'Recap this chapter.', { chapterAction: action }), message('assistant', 'A recap.')])))
      .toEqual({ kind: 'summary', answer: 'A recap.' })
  })
  it('never shows an older chapter-end prompt; it is a summary', () => {
    const conversation = chat([message('user', PROMPT), message('assistant', 'Ishmael’s restlessness…')])
    expect(notebookAiItem(conversation)).toEqual({ kind: 'summary', answer: 'Ishmael’s restlessness…' })
    expect(contentsQuestion(conversation)).toBe('Ishmael’s restlessness…')
    expect(isAppWrittenTurn(PROMPT)).toBe(true)
  })
  it('keeps a chat question the reader typed', () => {
    const conversation = chat([message('user', 'Why does he go to sea?'), message('assistant', 'Because…')])
    expect(notebookAiItem(conversation)).toEqual({ kind: 'chat', question: 'Why does he go to sea?', answer: 'Because…' })
    expect(contentsQuestion(conversation)).toBe('Why does he go to sea?')
  })
  it('search never finds a conversation by the app’s prompt', () => {
    const conversation = chat([message('user', PROMPT), message('assistant', 'Ishmael’s restlessness…')])
    expect(searchContents('grounded reflection', [], null, [conversation], []).chats).toHaveLength(0)
    expect(searchContents('restlessness', [], null, [conversation], []).chats).toHaveLength(1)
  })
  it('unwraps structured Define JSON (definition, person, place) into readable prose', () => {
    const def = chat(
      [message('assistant', JSON.stringify({ kind: 'definition', definition: 'Noun. A long wandering journey. Here, it describes his search.' }))],
      { id: 'd1', kind: 'define', chapterNumber: 1, text: 'odyssey', at: 1, u: 1 },
    )
    expect(notebookAiItem(def)).toEqual({
      kind: 'define',
      passage: 'odyssey',
      answer: 'Noun. A long wandering journey. Here, it describes his search.',
    })
    const person = chat(
      [message('assistant', JSON.stringify({ kind: 'person', name: 'Ishmael', importance: 'major', subtitle: 'The narrator.', body: 'A young sailor joining the Pequod.' }))],
      { id: 'd2', kind: 'define', chapterNumber: 1, text: 'Ishmael', at: 1, u: 1 },
    )
    expect(notebookAiItem(person).answer).toBe('The narrator. A young sailor joining the Pequod.')
    const place = chat(
      [message('assistant', JSON.stringify({ kind: 'place', name: 'Nantucket', description: 'A whaling island off Massachusetts.' }))],
      { id: 'd3', kind: 'define', chapterNumber: 1, text: 'Nantucket', at: 1, u: 1 },
    )
    expect(notebookAiItem(place).answer).toBe('A whaling island off Massachusetts.')
    expect(searchContents('definition', [], null, [def], []).chats).toHaveLength(0)
    expect(searchContents('wandering', [], null, [def], []).chats).toHaveLength(1)
  })
  it('unwraps structured Primer and Quiz JSON and hides empty JSON envelopes', () => {
    const primer = chat(
      [message('assistant', JSON.stringify({ kind: 'textbook', role: 'In Moby-Dick', gist: 'Introduces Ishmael and why he goes to sea.', sections: [{ title: 'Watch for', items: [{ text: 'Water imagery', cite: '{p. 1}' }] }] }))],
      { id: 'p1', kind: 'primer', chapterNumber: 1, at: 1, u: 1 },
    )
    expect(notebookAiItem(primer)).toEqual({ kind: 'primer', answer: 'Introduces Ishmael and why he goes to sea.' })
    const quiz = chat(
      [message('assistant', JSON.stringify({ questions: [{ q: 'Why does Ishmael go to sea?', answer: 'To cure his melancholy.' }] }))],
      { id: 'q1', kind: 'quiz', chapterNumber: 1, at: 1, u: 1 },
    )
    expect(notebookAiItem(quiz)).toEqual({ kind: 'quiz', answer: 'Why does Ishmael go to sea?' })
    const opaque = chat(
      [message('assistant', '{"unknown":123}')],
      { id: 'o1', kind: 'explain', chapterNumber: 1, text: 'passage', at: 1, u: 1 },
    )
    expect(notebookAiItem(opaque)).toEqual({ kind: 'explain', passage: 'passage' })
  })
})
