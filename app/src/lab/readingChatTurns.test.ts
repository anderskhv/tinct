import { expect, it } from 'vitest'
import { catalogueCardConversation } from './sharedReader/sharedReaderCards'
import { turnsFromConversations } from './labChatHistory'
import { readingChatTurns, readingChatFocusTurn } from './readingChatTurns'

it('keeps standalone AI and quizzes in Notebook, then includes an entire discussed card without changing storage', () => {
  const rows = (['explain', 'simplify', 'quiz', 'ask'] as const).map(kind => catalogueCardConversation({
    source: { kind: 'catalogue', bookId: 'bible' }, id: kind, kind, chapterNumber: 1,
    text: 'Exact source words', turns: [{ role: 'assistant', content: `${kind} answer` }], at: 1000, u: 1000,
  })!)
  const turns = turnsFromConversations(rows)
  const before = JSON.stringify(rows)
  expect(readingChatTurns(turns, rows).map(turn => turn.conversationId)).toEqual(['mc_ask', 'mc_ask'])
  const followup = { id: 'follow', role: 'user' as const, content: 'Why?', source: 'typed' as const, conversationId: 'mc_explain', timestamp: 2000 }
  expect(readingChatTurns([...turns, followup], rows).map(turn => turn.id)).toEqual(['mc_ask:0', 'mc_explain:0', 'mc_ask:1', 'mc_explain:1', 'follow'])
  expect(JSON.stringify(rows)).toBe(before)
})

it('focuses the follow-up instead of the synthetic Explain prompt during handoff and reopening', () => {
  const saved = catalogueCardConversation({
    source: { kind: 'catalogue', bookId: 'bible' }, id: 'explain', kind: 'explain', chapterNumber: 1047,
    text: 'Scriptures, concerning his Son', turns: [{ role: 'assistant', content: 'A long explanation.' }], at: 1000, u: 1000,
  })!
  const turns = turnsFromConversations([saved])
  const followup = { id: 'follow', role: 'user' as const, content: 'What does promised mean?', source: 'typed' as const, conversationId: saved.id, timestamp: 2000 }
  expect(readingChatFocusTurn([...turns, followup], saved)).toBe('follow')
  expect(readingChatFocusTurn([...turns, followup, { ...followup, id: 'other', conversationId: 'another' }], saved)).toBe('follow')
  expect(readingChatFocusTurn([], { ...saved, messages: [...saved.messages, { id: 'follow', role: 'user', content: followup.content }] })).toBe('follow')
  expect(readingChatFocusTurn(turns, null)).toBeUndefined()
})

// "there's still some json stuff in chat" (Anders, 18 Dec 2026, Colossians 3): a Define card followed up in Chat showed
// its answer as written (a ```json fence, braces, keys) under "Explain this passage.".
const FENCED = '```json\n{"kind":"definition","definition":"Noun. Intense anger. Here, God\'s righteous anger."}\n```'
const turn = (id: string, role: 'user' | 'assistant', content: string, extra: Record<string, unknown> = {}) => ({ id, role, content, source: 'typed' as const, timestamp: Number(id.replace(/\D/g, '')) || 1, ...extra })

it('reads a Define answer as its prose: whole, fenced, cut short at the fence, a person and a place', async () => {
  const { lookupAnswerText } = await import('./readingChatTurns')
  expect(lookupAnswerText(FENCED)).toBe("Noun. Intense anger. Here, God's righteous anger.")
  expect(lookupAnswerText('{"kind":"definition","definition":"Noun. Rage."}')).toBe('Noun. Rage.')
  for (const tail of ['\n`', '\n``', '', '\n```\n`']) expect(lookupAnswerText(`\`\`\`json\n{"kind":"definition","definition":"Noun. Rage."}${tail}`)).toBe('Noun. Rage.')
  expect(lookupAnswerText('{"kind":"person","name":"Joanna","importance":"minor","subtitle":"One of the women at the tomb","body":"Named among those who found it empty."}'))
    .toBe('Joanna: One of the women at the tomb\n\nNamed among those who found it empty.')
  expect(lookupAnswerText('{"kind":"place","name":"Galilee","description":"The northern region where Jesus taught."}')).toBe('Galilee: The northern region where Jesus taught.')
  // Not a Define answer: prose, prose that opens with a brace, other JSON.
  for (const prose of ['God’s wrath is judgement.', '{braces} open this sentence.', '{"gist":"A summary"}', '```js\nconst a = 1\n```']) expect(lookupAnswerText(prose)).toBeNull()
})

it('a Define handed to Chat reads as "Define “wrath”." over its definition, also for turns stored before the fix', () => {
  const stored = [
    turn('t1', 'user', 'Explain this passage.', { highlightedText: 'wrath', shownExplanation: true }),
    turn('t2', 'assistant', FENCED, { shownExplanation: true }),
    turn('t3', 'user', 'Isnt this wrath by me the reader?', { highlightedText: 'wrath' }),
    turn('t4', 'assistant', '"The wrath of God" (v.6) is God’s judgement.'),
  ]
  const shown = readingChatTurns(stored, [])
  expect(shown.map(item => item.content)).toEqual(['Define “wrath”.', "Noun. Intense anger. Here, God's righteous anger.", 'Isnt this wrath by me the reader?', '"The wrath of God" (v.6) is God’s judgement.'])
  expect(shown.map(item => item.id)).toEqual(['t1', 't2', 't3', 't4'])
  expect(shown.map(item => item.content).join('\n')).not.toMatch(/`|"kind"|[{}]/)
  // What is stored is not rewritten, and an Explain handed to Chat keeps its line.
  expect(stored[1].content).toBe(FENCED)
  const explained = [turn('e1', 'user', 'Explain this passage.', { highlightedText: 'anger, wrath, malice', shownExplanation: true }), turn('e2', 'assistant', 'Paul lists what to put away.', { shownExplanation: true })]
  expect(readingChatTurns(explained, [])).toEqual(explained)
})

it('a discussed Define card joins Chat with its definition as prose, not its JSON', () => {
  const card = catalogueCardConversation({
    source: { kind: 'catalogue', bookId: 'bible' }, id: 'define', kind: 'define', chapterNumber: 1110,
    text: 'wrath', turns: [{ role: 'assistant', content: FENCED }, { role: 'user', content: 'Whose wrath?' }, { role: 'assistant', content: 'The reader’s own.' }], at: 1000, u: 1000,
  })!
  const shown = readingChatTurns(turnsFromConversations([card]), [card]).map(item => item.content)
  expect(shown).toEqual(['Define “wrath”.', "Noun. Intense anger. Here, God's righteous anger.", 'Whose wrath?', 'The reader’s own.'])
})
