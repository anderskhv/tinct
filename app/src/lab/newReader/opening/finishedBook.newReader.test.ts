import { describe, expect, it } from 'vitest'
import type { ChatConversation } from '../../../types'
import { recommend, hasReaderQuestion } from './finishedBook'
import { readerHandoffFromUrlParams } from '../../labReaderHandoff'
import { PRE_READER_CATALOGUE } from '../../../preReader/catalogue'
describe('a single next read', () => {
  it('only offers reflection on the reader’s own questions for this book', () => {
    const chat = { bookId: 'frankenstein', messages: [{ role: 'user', content: 'Why did he leave?' }] } as ChatConversation
    expect(hasReaderQuestion([chat], 'frankenstein')).toBe(true)
    expect(hasReaderQuestion([chat], 'moby-dick')).toBe(false)
    expect(hasReaderQuestion([{ ...chat, card: { id: 'm', at: 1, u: 1, chapterNumber: 1, kind: 'explain' } }], 'frankenstein')).toBe(false)
    expect(hasReaderQuestion([{ ...chat, card: { id: 'm', at: 1, u: 1, chapterNumber: 1, kind: 'ask', gone: true } }], 'frankenstein')).toBe(false)
  })
  it('lets the account resume its own place on a second device', () => {
    const suggestion = recommend('frankenstein', new Set(), 'en')!
    expect(suggestion.bookId).toBe('jekyll-and-hyde')
    expect(readerHandoffFromUrlParams(new URLSearchParams({ book: suggestion.bookId }))).toMatchObject({ bookId: 'jekyll-and-hyde', resumeLatest: true })
  })
  it('skips previously opened books even when finishing again', () => {
    const opened = new Set(['jekyll-and-hyde'])
    expect(recommend('frankenstein', opened, 'en')?.bookId).toBe('paradise-lost')
    opened.add('paradise-lost')
    expect(recommend('frankenstein', opened, 'en')?.bookId).toBe('notes-from-underground')
  })
  it('leaves out the invitation when there is no suitable book', () => {
    expect(recommend('frankenstein', new Set(['jekyll-and-hyde','paradise-lost','notes-from-underground']), 'en')).toBeNull()
    expect(recommend('unknown', new Set(), 'en')).toBeNull()
    expect(recommend('moby-dick', new Set(), 'en')).toBeNull()
    expect(recommend('frankenstein', new Set(['jekyll-and-hyde']), 'da')).toBeNull()
  })
  it('uses the owner’s shelf, never removed, hidden or previously interacted-with books', () => {
    const shelf = new Map([
      ['notes-from-underground', { saved: true, at: 4 }],
      ['jekyll-and-hyde', { saved: false, at: 7 }],
    ])
    expect(recommend('frankenstein', new Set(), 'en', { shelf })?.bookId).toBe('notes-from-underground')
    const interactions = new Set(['notes-from-underground'])
    expect(recommend('frankenstein', new Set(), 'en', { shelf, interactions })?.bookId).toBe('paradise-lost')
    expect(recommend('frankenstein', new Set(), 'en', {
      shelf: new Map([['jekyll-and-hyde', { saved: true, tableHidden: true, at: 1 }]]),
    })?.bookId).toBe('paradise-lost')
  })
  it('prefers a familiar author without using a private note as the reason', () => {
    const interactions = new Set(['brothers-karamazov'])
    const pick = recommend('frankenstein', new Set(), 'en', { interactions })
    expect(pick?.bookId).toBe('notes-from-underground')
    expect(pick?.reason).toBe(recommend('frankenstein', new Set(['jekyll-and-hyde','paradise-lost']), 'en')?.reason)
  })
  it('uses an existing catalogue line where no reviewed pairing is available', () => {
    const shelf = new Map([['frankenstein', { saved: true, at: 5 }]])
    const pick = recommend('moby-dick', new Set(), 'en', { shelf })
    expect(pick).toMatchObject({ bookId: 'frankenstein', reason: PRE_READER_CATALOGUE.booksById.get('frankenstein')!.blurb })
  })
})
