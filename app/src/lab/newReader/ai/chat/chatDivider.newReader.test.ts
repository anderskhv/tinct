import { describe, expect, it } from 'vitest'
import { nrChatChapterTitle } from './NrChatPanel'

describe('a chat divider names the chapter as the page does (Anders, 18 Dec 2026)', () => {
  it('the Bible: the chapter’s name alone, never its running number ("Chapter 1110 — Colossians 3")', () => {
    expect(nrChatChapterTitle(1110, 'Colossians 3', 'bible')).toBe('Colossians 3')
    expect(nrChatChapterTitle(1, 'Genesis 1', 'bible')).toBe('Genesis 1')
  })
  it('any other book keeps its number before its name, and a name that carries the number stands alone', () => {
    expect(nrChatChapterTitle(1, 'Loomings', 'moby-dick')).toBe('Chapter 1 — Loomings')
    expect(nrChatChapterTitle(1, 'Chapter 1 — Loomings', 'moby-dick')).toBe('Chapter 1 — Loomings')
    expect(nrChatChapterTitle(4, '', 'moby-dick')).toBe('Chapter 4')
    expect(nrChatChapterTitle(4, '')).toBe('Chapter 4')
  })
})
