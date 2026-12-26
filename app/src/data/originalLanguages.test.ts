import { describe, expect, it } from 'vitest'
import { BOOKS } from './bookRegistry'
import { editionLanguageLine, editionNameAboveLanguage, originalLanguage } from './originalLanguages'

const line = (book: string, key: string, lang = 'en') => editionLanguageLine(book, BOOKS.find(item => item.id === book)!.editions.find(item => item.key === key)!, lang)

describe('the language of a version (Anders, 26 Dec 2026)', () => {
  it('names the language, and what it was translated from', () => {
    expect(line('divine-comedy', 'original-en')).toBe('English, from Italian')
    expect(line('fear-and-trembling', 'original-da')).toBe('Danish, the original')
    expect(line('fear-and-trembling', 'original-en')).toBe('English, from Danish')
    expect(line('fear-and-trembling', 'original-en', 'da')).toBe('Engelsk, fra dansk')
    expect(line('moby-dick', 'original-en')).toBe('English, the original')
    expect(line('moby-dick', 'modern-da')).toBe('Danish')
    expect(line('moby-dick', 'modern-en')).toBeNull()
    expect(line('arabian-nights', 'original-en')).toBe('English')
    expect(editionLanguageLine('pd-123', { key: 'original-en', style: 'original', language: 'en' }, 'en')).toBe('English')
  })

  it('agrees with the library: a translator means another original language, a stored original names it', () => {
    for (const book of BOOKS) for (const edition of book.editions) {
      if (book.id === 'bible') continue
      if (edition.translator) expect(originalLanguage(book.id), book.id).not.toBe('en')
      if (edition.key.startsWith('original-') && edition.language !== 'en') expect(originalLanguage(book.id), book.id).toBe(edition.language)
      if (/^Original \(\d/.test(edition.label)) expect(originalLanguage(book.id), book.id).toBe(edition.language)
    }
  })

  it('does not call a translation an original', () => {
    expect(editionNameAboveLanguage('Original · English', 'en')).toBe('Translation')
    expect(editionNameAboveLanguage('Original · 1843 · Dansk', 'en')).toBe('Original · 1843')
  })
})
