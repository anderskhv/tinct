import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getBook } from './bookRegistry'
import { defaultCompareEditionKey, defaultPrimaryEditionKey } from './editionDefaults'
import { OFFERED_DANISH_EDITIONS } from './editionAvailability'
import { DANISH_TITLES } from './danishTitles'
import { originalLanguage } from './originalLanguages'
import { PRE_READER_CATALOGUE } from '../preReader/catalogue'

// Dead Souls is published from its content package (books/wip/dead-souls), with Anders's
// decisions of 30 Dec 2026 applied there before publication (STATUS.md, "Integration").
// The live editions are the package files byte for byte, aligned paragraph for paragraph.
const EDITIONS = ['original-en', 'modern-en', 'modern-da'] as const
type Edition = { sections: { title: string; chapters: number[] }[]; chapters: { number: number; title: string; paragraphs: string[] }[] }
const bytes = (path: string) => readFileSync(resolve(__dirname, path))
const live = (edition: string): Edition => JSON.parse(bytes(`../../public/data/editions/dead-souls-${edition}.json`).toString())
const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex')

describe('Dead Souls, published 30 Dec 2026', () => {
  it('publishes the package bytes', () => {
    for (const edition of EDITIONS) {
      const published = bytes(`../../public/data/editions/dead-souls-${edition}.json`)
      expect(published.equals(bytes(`../../../books/wip/dead-souls/editions/dead-souls-${edition}.json`)), edition).toBe(true)
    }
    // Garnett's text is the source and stays as printed (the accepted content hash).
    expect(sha(bytes('../../public/data/editions/dead-souls-original-en.json'))).toBe('f65894f8209839047902df151d8056edc8e57e496f77c44fa5ddf1577d140467')
  })

  it('keeps the three editions aligned: 16 chapters, Part One 1-11 and Part Two 12-16', () => {
    const [original, modern, danish] = EDITIONS.map(live)
    expect(modern.chapters.map(c => c.number)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1))
    for (const other of [original, danish]) {
      expect(other.chapters.map(c => [c.number, c.paragraphs.length])).toEqual(modern.chapters.map(c => [c.number, c.paragraphs.length]))
      expect(other.sections.map(s => s.chapters)).toEqual(modern.sections.map(s => s.chapters))
    }
    expect(modern.sections.map(s => s.chapters)).toEqual([[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16]])
  })

  it("carries Anders's text decisions", () => {
    const [original, modern, danish] = EDITIONS.map(live)
    // Part One ch. 10 ¶8: the journal is Son of the Fatherland; Garnett's printed "Sun" stays in her edition.
    expect(modern.chapters[9].paragraphs[8]).toContain('the Son of the Fatherland')
    expect(original.chapters[9].paragraphs[8]).toContain('the Sun of the Fatherland')
    // Part One ch. 4 ¶274: the scene is scandalous, not alluring, in Modern English and in Danish.
    expect(modern.chapters[3].paragraphs[274]).toContain('so scandalous a scene')
    expect(danish.chapters[3].paragraphs[274]).toContain('en så skandaløs scene')
  })

  it('reads Garnett with Compare in Modern English (the 16 Dec 2026 default policy), and offers the Danish edition', () => {
    const book = getBook('dead-souls')!
    expect(book.editions.map(e => [e.key, e.language, e.aligned])).toEqual([['original-en', 'en', true], ['modern-en', 'en', true], ['modern-da', 'da', true]])
    expect(book.editions.find(e => e.key === 'original-en')).toMatchObject({ label: 'Garnett (1922)', translator: 'Constance Garnett', year: 1922 })
    expect(book.editions.find(e => e.key === 'modern-da')?.hasAudio).toBe(false)
    const primary = defaultPrimaryEditionKey(book.id, book.editions)
    expect(primary).toBe('original-en')
    expect(defaultCompareEditionKey(book.id, book.editions, primary, book.year)).toBe('modern-en')
    // A reader who opens it in Modern English compares with Garnett.
    expect(defaultCompareEditionKey(book.id, book.editions, 'modern-en', book.year)).toBe('original-en')
    const listed = PRE_READER_CATALOGUE.booksById.get('dead-souls')!
    expect(listed.defaultEditionKey).toBe('original-en')
    expect(listed.defaultCompareEditionKey).toBe('modern-en')
    expect(OFFERED_DANISH_EDITIONS.has('dead-souls/modern-da')).toBe(true)
    expect(DANISH_TITLES['dead-souls']).toEqual({ titles: ['Døde sjæle'], source: 'established' })
    expect(originalLanguage('dead-souls')).toBe('ru')
  })
})
