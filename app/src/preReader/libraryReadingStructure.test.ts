import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { serializePreReaderCatalogue } from './catalogue'
import { addLibraryReadingStructures, publishedWordCount } from './libraryReadingStructure'

describe('Library 2 published reading structures', () => {
  const catalogue = addLibraryReadingStructures(
    serializePreReaderCatalogue(),
    path.resolve(process.cwd(), 'public'),
  )

  it('gives every published book an honest, non-Danish structure', () => {
    // 113 with The Master and Margarita (2026-11-05).
    // 114 with Pinocchio (2026-11-10).
    // 122 with the eight young-reader books (2026-11-20); 126 with four Shakespeare titles (2026-11-30).
    // 127 with The Adventures of Sherlock Holmes (2026-11-30).
    // 128 with Dead Souls (2026-12-30).
    expect(catalogue.books).toHaveLength(128)
    for (const book of catalogue.books) {
      expect(book.readingStructure.editionKey).toBeTruthy()
      expect(book.editions.find(edition => edition.key === book.readingStructure.editionKey)?.language).not.toBe('da')
      expect(book.readingStructure.chapters.length).toBeGreaterThan(0)
      expect(book.readingStructure.totalParagraphs).toBe(
        book.readingStructure.chapters.reduce((sum, chapter) => sum + chapter.paragraphCount, 0),
      )
    }
  })

  it('says which editions ship as chapter shards, so nothing has to probe for a manifest', () => {
    for (const book of catalogue.books) {
      for (const edition of book.editions) expect(typeof edition.chapterShards).toBe('boolean')
    }
    const shards = (bookId: string, editionKey: string) =>
      catalogue.books.find(book => book.id === bookId)!.editions.find(edition => edition.key === editionKey)!.chapterShards
    // Sharded: the manifest exists and the runtime may fetch it.
    expect(shards('bible', 'kjv-en')).toBe(true)
    expect(shards('war-and-peace', 'original-en')).toBe(true)
    expect(shards('odyssey', 'modern-en')).toBe(true)
    // Whole-book JSON: fetching a manifest here is exactly the 404 we removed.
    expect(shards('iliad', 'original-en')).toBe(false)
    expect(shards('iliad', 'modern-en')).toBe(false)
    expect(shards('the-republic', 'original-en')).toBe(false)
    expect(shards('pride-and-prejudice', 'modern-en')).toBe(false)
  })

  it('uses published word counts for full novels and sharded epics', () => {
    for (const id of ['divine-comedy','frankenstein','niels-lyhne','war-and-peace']) {
      const book=catalogue.books.find(book=>book.id===id)!
      const words=publishedWordCount(path.resolve(process.cwd(),'public'),id,book.readingStructure.editionKey)
      expect(words).toBeGreaterThan(10000)
      expect(book.wordCount).toBe(words)
      console.log('PUBLISHED_WORD_COUNT',id,book.readingStructure.editionKey,words)
    }
  })

  it('publishes separate measured counts and structures for available editions', () => {
    const book=catalogue.books.find(book=>book.id==='frankenstein')!
    const original=book.editions.find(edition=>edition.key==='original-en')!
    const modern=book.editions.find(edition=>edition.key==='modern-en')!
    expect(original.wordCount).toBeGreaterThan(70000)
    expect(modern.wordCount).toBeGreaterThan(60000)
    expect(original.wordCount).not.toBe(modern.wordCount)
    expect(original.readingStructure?.editionKey).toBe('original-en')
    expect(modern.readingStructure?.editionKey).toBe('modern-en')
    // Frankenstein's Danish is offered since 2026-11-18 and measured; a withdrawn Danish edition is not.
    expect(book.editions.find(edition=>edition.language==='da')?.wordCount).toBeGreaterThan(60000)
    const withdrawn=catalogue.books.find(book=>book.id==='pride-and-prejudice')!
    expect(withdrawn.editions.find(edition=>edition.language==='da')?.wordCount).toBeNull()
  })

  it('uses the real chapter extent instead of a chapter-local page percentage', () => {
    const bible = catalogue.books.find(book => book.id === 'bible')!
    const odyssey = catalogue.books.find(book => book.id === 'odyssey')!
    expect(bible.readingStructure.chapters).toHaveLength(1189)
    expect(bible.readingStructure.chapters[0].title).toBe('Genesis 1')
    expect(odyssey.readingStructure.chapters).toHaveLength(24)
  })
})
