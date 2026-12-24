import { describe, expect, it } from 'vitest'
import { contentsWordMatcher, searchContents } from './labContents'
import type { EditionData } from '../types'

// Owner ruling 11 Dec 2026: the new reader's search matches whole words, word starts only while no whole word exists,
// never inside a word ("hell" found "C·hell·uh" and "Hell·enists").
describe('contentsWordMatcher', () => {
  const texts = ['Bedeiah, Chelluh,', 'The Hellenists murmured', 'the gates of hell shall not prevail']
  it('finds whole words, not the inside or the start of a longer word', () => {
    const at = contentsWordMatcher('hell', () => texts)
    expect(texts.map(at)).toEqual([-1, -1, texts[2].indexOf('hell')])
  })
  it('takes a whole word with its English endings', () => {
    const at = contentsWordMatcher('whale', () => ['the whales spouted', "the whale's jaw", 'a whaleman'])
    expect(['the whales spouted', "the whale's jaw", 'a whaleman'].map(at)).toEqual([4, 4, -1])
  })
  it('falls back to word starts when the query is no whole word anywhere', () => {
    const at = contentsWordMatcher('Hellen', () => texts)
    expect(texts.map(at)).toEqual([-1, 4, -1])
  })
  it('matches regardless of case and of characters that mean something in a pattern', () => {
    expect(contentsWordMatcher('GATES', () => texts)(texts[2])).toBe(4)
    expect(contentsWordMatcher('(1)', () => ['see (1) here'])('see (1) here')).toBe(4)
  })
})

describe('searchContents with words', () => {
  it('lists only the passages where the word stands as a word', () => {
    const data = { chapters: [{ number: 1, title: 'Ezra 10', paragraphs: texts() }] } as unknown as EditionData
    const found = searchContents('hell', [{ number: 1, title: 'Ezra 10' } as never], data, [], [], { words: true })
    expect(found.passages.map(place => place.paragraphIndex)).toEqual([2])
    expect(found.at?.('in hell.')).toBe(3)
  })
  function texts() { return ['Bedeiah, Chelluh,', 'The Hellenists murmured', 'the gates of hell'] }
})
