import { editionHold, isBookTemporarilyHeld } from './editionAvailability'
import { describe, expect, it } from 'vitest'
import { BOOKS, getBook } from './bookRegistry'
import { defaultCompareEditionKey, defaultPrimaryEditionKey, humanPrimaryEditionKey, isMachineMadeOriginal, savedPlaceFallbackEditionKey } from './editionDefaults'
import { PRE_READER_CATALOGUE } from '../preReader/catalogue'
import { continueHandoff } from '../preReader/continueHandoff'

const defaults = (id: string) => {
  const book = getBook(id)!
  const primary = defaultPrimaryEditionKey(id, book.editions)
  return { primary, compare: defaultCompareEditionKey(id, book.editions, primary, book.year) }
}

describe('default editions (Anders, 16 Dec 2026: the original; replaces 2026-09-25)', () => {
  it('uses approved defaults only where an edition remains available', () => {
    for (const book of BOOKS) {
      const overrides: Record<string, string | undefined> = { bible: 'bsb-en' }
      // A book held whole has no available edition, so it has no default.
      // The original is the default; a book with no human English original reads Modern English.
      const original = book.editions.some(e => e.key === 'original-en' && !editionHold(book.id, e.key) && !isMachineMadeOriginal(book.id, e.key))
      const expected = isBookTemporarilyHeld(book.id) ? undefined : book.id in overrides ? overrides[book.id] : original ? 'original-en' : 'modern-en'
      expect(defaultPrimaryEditionKey(book.id, book.editions), book.id).toBe(expected)
    }
  })

  it('reads the original and compares with Tinct Modern English (16 Dec 2026)', () => {
    expect(defaults('pride-and-prejudice')).toEqual({ primary: 'original-en', compare: 'modern-en' })
    expect(defaults('romeo-and-juliet')).toEqual({ primary: 'original-en', compare: 'modern-en' })
    // A translated work: the classic English translation (Butler's Odyssey), never the Greek.
    expect(defaults('odyssey')).toEqual({ primary: 'original-en', compare: 'modern-en' })
  })

  it('a reader in Modern English still compares recent English works with their original', () => {
    const book = getBook('pride-and-prejudice')!
    expect(defaultCompareEditionKey(book.id, book.editions, 'modern-en', book.year)).toBe('original-en')
  })

  it('four Shakespeare titles: the original, Compare in Modern English, Danish offered (30 Nov; default 16 Dec 2026)', () => {
    for (const id of ['henry-iv-part-1', 'richard-ii', 'two-gentlemen-of-verona', 'sonnets']) {
      expect(defaults(id), id).toEqual({ primary: 'original-en', compare: 'modern-en' })
      const book = PRE_READER_CATALOGUE.booksById.get(id)!
      expect(book.defaultEditionKey, id).toBe('original-en')
      expect(book.defaultCompareEditionKey, id).toBe('modern-en')
      expect(book.editions.map(edition => edition.key).sort(), id).toEqual(['modern-da', 'modern-en', 'original-en'])
    }
  })

  it('the eight young-reader books: the English original, Compare in Tinct Modern English (20 Nov; default 16 Dec 2026)', () => {
    for (const id of ['odyssey-for-boys-and-girls', 'iliad-for-boys-and-girls', 'merry-adventures-of-robin-hood', 'wonder-book-and-tanglewood-tales', 'beautiful-stories-from-shakespeare', 'wind-in-the-willows', 'story-of-king-arthur-and-his-knights', 'the-secret-garden']) {
      expect(defaults(id), id).toEqual({ primary: 'original-en', compare: 'modern-en' })
      const book = PRE_READER_CATALOGUE.booksById.get(id)!
      expect(book.defaultEditionKey, id).toBe('original-en')
      expect(book.defaultCompareEditionKey, id).toBe('modern-en')
    }
  })

  it('compares translated and older works with the easiest human translation', () => {
    const odyssey = getBook('odyssey')!
    expect(defaultCompareEditionKey('odyssey', odyssey.editions, 'modern-en', odyssey.year)).toBe('original-en')
    // WEB is rated easier than KJV; BSB is the main edition.
    expect(defaults('bible')).toEqual({ primary: 'bsb-en', compare: 'web-en' })
  })

  it('prefers the easiest rated human translation when a work has several', () => {
    const editions = [
      { key: 'modern-en', style: 'modern', language: 'en' },
      { key: 'kjv-en', style: 'kjv', language: 'en' },
      { key: 'web-en', style: 'web', language: 'en' },
    ] as const
    expect(defaultCompareEditionKey('bible', editions, 'modern-en', -1400)).toBe('web-en')
  })

  it('keeps every default where the 30 Dec 2026 ratings filled the last gaps', () => {
    // These ratings feed the easiest-translation choice. The newly rated books have one human English edition each,
    // and the Bible's BSB and WEBC were rated Medium, the rank an unrated edition already had.
    const rated = ['to-the-lighthouse', 'alice-in-wonderland', 'wuthering-heights', 'middlemarch', 'sense-and-sensibility',
      'grimms-fairy-tales', 'arabian-nights', 'odyssey-for-boys-and-girls', 'iliad-for-boys-and-girls',
      'merry-adventures-of-robin-hood', 'wonder-book-and-tanglewood-tales', 'beautiful-stories-from-shakespeare',
      'wind-in-the-willows', 'story-of-king-arthur-and-his-knights', 'the-secret-garden']
    for (const id of rated) {
      expect(defaults(id), id).toEqual({ primary: 'original-en', compare: 'modern-en' })
      expect(humanPrimaryEditionKey(id, getBook(id)!.editions), id).toBe('original-en')
    }
    for (const id of ['the-sovereign-child', 'lords-of-the-cosmos', 'bold-conjectures-volume-1', 'bold-conjectures-volume-2', 'the-farthest-reaches']) {
      expect(defaults(id), id).toEqual({ primary: 'original-en', compare: undefined })
      expect(humanPrimaryEditionKey(id, getBook(id)!.editions), id).toBe('original-en')
    }
    const bible = getBook('bible')!
    expect(defaults('bible')).toEqual({ primary: 'bsb-en', compare: 'web-en' })
    expect(humanPrimaryEditionKey('bible', bible.editions)).toBe('bsb-en')
    expect(defaultCompareEditionKey('bible', bible.editions, 'kjv-en', bible.year)).toBe('bsb-en')
    expect(defaultCompareEditionKey('bible', bible.editions, 'bsb-en', bible.year)).toBe('web-en')
    expect(defaultCompareEditionKey('bible', bible.editions, 'web-en', bible.year)).toBe('bsb-en')
  })

  it('never picks the main edition or an unaligned edition to compare', () => {
    const editions = [
      { key: 'modern-en', style: 'modern', language: 'en', aligned: true },
      { key: 'original-en', style: 'original', language: 'en', aligned: false },
    ] as const
    expect(defaultCompareEditionKey('x', editions, 'modern-en', 1900)).toBeUndefined()
  })

  it('Fear and Trembling: Tinct Modern English, no default Compare, never the machine-made original', () => {
    expect(defaults('fear-and-trembling')).toEqual({ primary: 'modern-en', compare: undefined })
    const book = PRE_READER_CATALOGUE.booksById.get('fear-and-trembling')!
    expect(book.defaultEditionKey).toBe('modern-en')
    expect(book.defaultCompareEditionKey).toBeNull()
    // A saved row without an edition keeps the old default only when it is human-made.
    expect(savedPlaceFallbackEditionKey('fear-and-trembling', getBook('fear-and-trembling')!.editions)).toBe('modern-en')
    expect(continueHandoff({ bookId: 'fear-and-trembling', editionKey: null, chapterNumber: 1, chapterLabel: 'Preface', pageIndex: 0, paragraphIndex: 0, wordIndex: 0, paragraphCount: null, source: 'memory', at: 1 })?.primaryEditionKey).toBe('modern-en')
    expect(savedPlaceFallbackEditionKey('crito', getBook('crito')!.editions)).toBe('original-en')
  })

  it('Pinocchio: Tinct Modern English, Compare in the Italian original (10 Nov 2026)', () => {
    // No human English translation is offered, so Collodi's Italian is the first comparable edition.
    expect(defaults('pinocchio')).toEqual({ primary: 'modern-en', compare: 'original-it' })
    const editions = getBook('pinocchio')!.editions
    expect(humanPrimaryEditionKey('pinocchio', editions)).toBe('modern-en')
    expect(savedPlaceFallbackEditionKey('pinocchio', editions)).toBe('modern-en')
    const book = PRE_READER_CATALOGUE.booksById.get('pinocchio')!
    expect(book.defaultEditionKey).toBe('modern-en')
    expect(book.defaultCompareEditionKey).toBe('original-it')
  })

  it('The Master and Margarita: Tinct Modern English, Compare in the Russian original (Anders, 5 Nov 2026)', () => {
    // No human English translation may be used, so the Russian original is the first comparable edition.
    expect(defaults('master-and-margarita')).toEqual({ primary: 'modern-en', compare: 'original-ru' })
    const editions = getBook('master-and-margarita')!.editions
    expect(humanPrimaryEditionKey('master-and-margarita', editions)).toBe('modern-en')
    expect(savedPlaceFallbackEditionKey('master-and-margarita', editions)).toBe('modern-en')
    const book = PRE_READER_CATALOGUE.booksById.get('master-and-margarita')!
    expect(book.defaultEditionKey).toBe('modern-en')
    expect(book.defaultCompareEditionKey).toBe('original-ru')
  })

  it('knows of exactly one machine-made "original" English edition', () => {
    const machine = BOOKS.flatMap(book => book.editions.filter(e => isMachineMadeOriginal(book.id, e.key)).map(e => `${book.id}/${e.key}`))
    expect(machine).toEqual(['fear-and-trembling/original-en'])
    for (const book of BOOKS) {
      const primary = defaultPrimaryEditionKey(book.id, book.editions)
      const compare = defaultCompareEditionKey(book.id, book.editions, primary, book.year)
      expect([primary, compare].some(key => key && isMachineMadeOriginal(book.id, key)), book.id).toBe(false)
    }
  })
})
