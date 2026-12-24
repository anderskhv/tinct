import { describe, expect, it } from 'vitest'
import { bookHasCharacters } from './labBookCharacters'
import { LIBRARY_BOOK_META, getLibraryMeta } from '../data/libraryTaxonomy'

describe('the Character gallery is for books with characters (Anders, 18 Dec 2026)', () => {
  const has = (id: string) => bookHasCharacters(getLibraryMeta(id))
  it('a treatise has none: Poetics, the Ethics, On Liberty, The Art of War', () => {
    for (const id of ['poetics', 'nicomachean-ethics', 'on-liberty', 'wealth-of-nations', 'the-art-of-war']) expect(has(id), id).toBe(false)
  })
  it('novels, plays, epics, stories, histories and scripture have them', () => {
    for (const id of ['moby-dick', 'hamlet', 'odyssey', 'grimms-fairy-tales', 'the-histories', 'bible', 'frederick-douglass']) expect(has(id), id).toBe(true)
  })
  it('Plato\'s dialogues are conversations between named people', () => {
    for (const id of ['apology', 'crito', 'phaedo', 'symposium', 'phaedrus', 'the-republic']) expect(has(id), id).toBe(true)
  })
  it('a book the library has not classified keeps the gallery its introduction names people for', () => {
    expect(bookHasCharacters(undefined)).toBe(true)
    expect(bookHasCharacters(null)).toBe(true)
    expect(has('pd-pg-105')).toBe(true)
  })
  it('every form in the library is either argument or story', () => {
    const forms = new Set(LIBRARY_BOOK_META.map(book => book.form))
    expect([...forms].sort()).toEqual(['drama', 'epic', 'history', 'memoir', 'novel', 'philosophy', 'political', 'scripture', 'short-stories', 'strategy'])
  })
})
