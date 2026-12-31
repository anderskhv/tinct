import { describe, expect, it } from 'vitest'
import { editionDifficulty, readerEditionLabel } from './editionDifficulty'
import type { Edition } from '../types'
import { BOOKS } from '../data/bookRegistry'
const edition = (key: string, label = key) => ({ key, label } as Edition)
describe('edition reading guidance', () => {
  it('distinguishes versions within a book and never guesses for an unreviewed edition', () => {
    expect(editionDifficulty('bible', edition('kjv-en'))).toBe('Hard')
    expect(editionDifficulty('bible', edition('web-en'))).toBe('Medium')
    expect(editionDifficulty('bible', edition('new-translation'))).toBeUndefined()
    expect(editionDifficulty('unknown-book', edition('original-en'))).toBeUndefined()
  })
  it('always names and marks the modern English adaptation consistently', () => {
    expect(editionDifficulty('unknown-book', edition('modern-en'))).toBe('Easy')
    expect(readerEditionLabel(edition('modern-en', 'Modern English'))).toBe('Modern translation')
    expect(readerEditionLabel(edition('original-en', 'Original (1922)'))).toBe('Original (1922)')
  })
  it('rates Moderne dansk as the book\'s Modern English, never an original Danish (Anders, 30 Dec 2026)', () => {
    const modernDa = { key: 'modern-da', label: 'Moderne Dansk', language: 'da', style: 'modern' } as Edition
    const originalDa = { key: 'original-da', label: 'Original (1843)', language: 'da', style: 'original' } as Edition
    for (const book of ['jungle-book', 'fear-and-trembling', 'pinocchio', 'unknown-book']) {
      expect(editionDifficulty(book, modernDa)).toBe(editionDifficulty(book, edition('modern-en')))
    }
    expect(editionDifficulty('fear-and-trembling', originalDa)).toBe('Hard')
    expect(editionDifficulty('unknown-book', originalDa)).toBeUndefined()
    // Any later AI modernisation is rated the same way, by its style.
    expect(editionDifficulty('pinocchio', { key: 'modern-it', label: 'Italiano moderno', language: 'it', style: 'modern' } as Edition)).toBe('Easy')
  })
})

// Anders, 30 Dec 2026: "what's not AI written is normally also difficulty tagged … lets make sure it all is". Every
// registered edition resolves to a rating; Tinct's AI editions by Modern English's. The last 22 gaps were reviewed the
// same day (editionDifficulty.ts), so there are no exceptions: a new edition without a rating fails here.
describe('every registered edition is rated', () => {
  it('rates every edition in every language, originals and AI editions alike, with no exceptions', () => {
    const unrated: string[] = []
    for (const book of BOOKS) for (const each of book.editions) {
      const rating = editionDifficulty(book.id, each)
      if (!rating) unrated.push(book.id + ':' + each.key)
      if (each.style === 'modern') expect(rating, book.id + ':' + each.key).toBe(editionDifficulty(book.id, edition('modern-en')))
    }
    expect(unrated).toEqual([])
  })
  it('rates the originals in other languages from their own review', () => {
    for (const book of BOOKS) for (const each of book.editions) {
      if (each.style === 'original' && each.language !== 'en') expect(editionDifficulty(book.id, each), book.id + ':' + each.key).toBeDefined()
    }
  })
})
